// Parameterized Postgres repository for MatriRaksha Copilot (T7).
// Reuses existing vitals and triage_result JSON shapes without modifying T1 modules.

import crypto from 'node:crypto';

const VALID_VISIT_STATUSES = Object.freeze(['pending', 'visited']);

export function createRepository(pool) {
  if (!pool || typeof pool.query !== 'function') {
    throw new Error('createRepository requires a Postgres pool with query().');
  }

  return {
    async listUsers() {
      const { rows } = await pool.query(
        'SELECT id, name, role, created_at FROM users ORDER BY role ASC, name ASC'
      );
      return rows;
    },

    async getUserById(id) {
      if (!id) return null;
      const { rows } = await pool.query(
        'SELECT id, name, role, created_at FROM users WHERE id = $1',
        [id]
      );
      return rows[0] ?? null;
    },

    async createPatientWithVisit({ id, patient_name, vitals, triage_result, created_by_asha_id }) {
      if (!patient_name || !vitals || !triage_result || !created_by_asha_id) {
        throw new Error('patient_name, vitals, triage_result, and created_by_asha_id are required.');
      }

      const patientId = id || `pat-${crypto.randomUUID()}`;
      const visitId = `vis-${crypto.randomUUID()}`;
      const client = typeof pool.connect === 'function' ? await pool.connect() : pool;
      const hasClientRelease = client !== pool && typeof client.release === 'function';

      try {
        await client.query('BEGIN');
        const patRes = await client.query(
          `INSERT INTO patients (id, patient_name, vitals, triage_result, created_by_asha_id)
           VALUES ($1, $2, $3::jsonb, $4::jsonb, $5)
           RETURNING id, patient_name, vitals, triage_result, created_by_asha_id, created_at`,
          [
            patientId,
            String(patient_name).trim(),
            JSON.stringify(vitals),
            JSON.stringify(triage_result),
            created_by_asha_id,
          ]
        );
        const visitRes = await client.query(
          `INSERT INTO visits (id, patient_id, asha_id, status, visited_at)
           VALUES ($1, $2, $3, 'pending', NULL)
           RETURNING id, patient_id, asha_id, status, visited_at`,
          [visitId, patientId, created_by_asha_id]
        );
        await client.query('COMMIT');

        return {
          patient: patRes.rows[0],
          visit: visitRes.rows[0],
        };
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
      } finally {
        if (hasClientRelease) {
          client.release();
        }
      }
    },

    async listPatients({ ashaId, riskFlags } = {}) {
      const conditions = [];
      const params = [];

      if (ashaId) {
        params.push(ashaId);
        conditions.push(`p.created_by_asha_id = $${params.length}`);
      }

      if (Array.isArray(riskFlags) && riskFlags.length > 0) {
        const normalizedFlags = riskFlags
          .map((flag) => String(flag ?? '').trim().toUpperCase())
          .filter(Boolean);
        if (normalizedFlags.length > 0) {
          params.push(normalizedFlags);
          conditions.push(`UPPER(p.triage_result->>'risk_flag') = ANY($${params.length}::text[])`);
        }
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const { rows } = await pool.query(
        `SELECT
           p.id,
           p.patient_name,
           p.vitals,
           p.triage_result,
           p.created_by_asha_id,
           p.created_at,
           u.name AS asha_name,
           v.id AS visit_id,
           v.status AS visit_status,
           v.visited_at
         FROM patients p
         JOIN users u ON u.id = p.created_by_asha_id
         LEFT JOIN visits v ON v.patient_id = p.id
         ${whereClause}
         ORDER BY p.created_at DESC, p.id ASC`,
        params
      );
      return rows;
    },

    async getPatientById(id) {
      if (!id) return null;
      const { rows } = await pool.query(
        `SELECT
           p.id,
           p.patient_name,
           p.vitals,
           p.triage_result,
           p.created_by_asha_id,
           p.created_at,
           u.name AS asha_name,
           v.id AS visit_id,
           v.status AS visit_status,
           v.visited_at
         FROM patients p
         JOIN users u ON u.id = p.created_by_asha_id
         LEFT JOIN visits v ON v.patient_id = p.id
         WHERE p.id = $1`,
        [id]
      );
      return rows[0] ?? null;
    },

    async getVisitByPatientId(patientId) {
      if (!patientId) return null;
      const { rows } = await pool.query(
        'SELECT id, patient_id, asha_id, status, visited_at FROM visits WHERE patient_id = $1',
        [patientId]
      );
      return rows[0] ?? null;
    },

    async updateVisitStatus({ visitId, patientId, status, ashaId }) {
      const normalizedStatus = typeof status === 'string' ? status.trim().toLowerCase() : '';
      if (!VALID_VISIT_STATUSES.includes(normalizedStatus)) {
        throw new Error(`Invalid visit status: '${status}'. Must be one of: ${VALID_VISIT_STATUSES.join(', ')}`);
      }
      if (!visitId && !patientId) {
        throw new Error('Either visitId or patientId is required to update visit status.');
      }

      const conditions = [];
      const params = [normalizedStatus];

      if (visitId) {
        params.push(visitId);
        conditions.push(`id = $${params.length}`);
      } else {
        params.push(patientId);
        conditions.push(`patient_id = $${params.length}`);
      }

      if (ashaId) {
        params.push(ashaId);
        conditions.push(`asha_id = $${params.length}`);
      }

      const { rows } = await pool.query(
        `UPDATE visits
         SET status = $1,
             visited_at = CASE WHEN $1 = 'visited' THEN NOW() ELSE NULL END
         WHERE ${conditions.join(' AND ')}
         RETURNING id, patient_id, asha_id, status, visited_at`,
        params
      );
      return rows[0] ?? null;
    },

    async getDistrictAggregates() {
      const [totalRes, riskRes, statusRes, ashaRes] = await Promise.all([
        pool.query('SELECT COUNT(*)::int AS total_patients FROM patients'),
        pool.query(
          `SELECT UPPER(COALESCE(triage_result->>'risk_flag', 'UNKNOWN')) AS risk_flag,
                  COUNT(*)::int AS count
           FROM patients
           GROUP BY 1
           ORDER BY 1 ASC`
        ),
        pool.query(
          `SELECT status, COUNT(*)::int AS count
           FROM visits
           GROUP BY status
           ORDER BY status ASC`
        ),
        pool.query(
          `SELECT
             u.id AS asha_id,
             u.name AS asha_name,
             COUNT(p.id)::int AS patient_count,
             COUNT(v.id) FILTER (WHERE v.status = 'visited')::int AS visited_count,
             COUNT(v.id) FILTER (WHERE v.status = 'pending')::int AS pending_count
           FROM users u
           LEFT JOIN patients p ON p.created_by_asha_id = u.id
           LEFT JOIN visits v ON v.patient_id = p.id
           WHERE u.role = 'asha'
           GROUP BY u.id, u.name
           ORDER BY u.name ASC`
        ),
      ]);

      const by_risk_level = {};
      for (const row of riskRes.rows) {
        by_risk_level[row.risk_flag] = row.count;
      }

      const by_visit_status = { pending: 0, visited: 0 };
      for (const row of statusRes.rows) {
        by_visit_status[row.status] = row.count;
      }

      return {
        total_patients: totalRes.rows[0]?.total_patients ?? 0,
        by_risk_level,
        by_visit_status,
        by_asha_worker: ashaRes.rows,
      };
    },
  };
}
