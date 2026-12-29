-- MatriRaksha Copilot — Phase 2 Postgres schema (idempotent DDL).
-- No user passwords stored here: role login uses HMAC-signed cookies (see T8).

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('asha', 'doctor', 'district_head')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS patients (
  id TEXT PRIMARY KEY,
  patient_name TEXT NOT NULL,
  vitals JSONB NOT NULL,
  triage_result JSONB NOT NULL,
  created_by_asha_id TEXT NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS visits (
  id TEXT PRIMARY KEY,
  patient_id TEXT NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  asha_id TEXT NOT NULL REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'visited')),
  visited_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_patients_created_by_asha ON patients(created_by_asha_id);
CREATE INDEX IF NOT EXISTS idx_visits_patient_id ON visits(patient_id);
CREATE INDEX IF NOT EXISTS idx_visits_asha_status ON visits(asha_id, status);
