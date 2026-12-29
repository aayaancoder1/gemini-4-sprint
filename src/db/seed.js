// Idempotent seed script for initial MatriRaksha Copilot DB fixtures.
// NOTE: Seed records are initial demo/database fixtures only; all runtime triage evaluations
// execute live through src/lib/gemini_client.js (never hardcoded or mocked in request handlers).
// Run directly via: node src/db/seed.js

import { pathToFileURL } from 'node:url';

import { closePool, getPool } from './connection.js';
import { runMigrations } from './migrate.js';

export const SEED_USERS = Object.freeze([
  { id: 'asha-anita', name: 'Anita Devi', role: 'asha' },
  { id: 'asha-kavita', name: 'Kavita Verma', role: 'asha' },
  { id: 'asha-meera', name: 'Meera Nair', role: 'asha' },
  { id: 'doc-sharma', name: 'Dr. Priya Sharma', role: 'doctor' },
  { id: 'dh-patel', name: 'Rajesh Patel', role: 'district_head' },
]);

export const SEED_PATIENTS = Object.freeze([
  {
    id: 'pat-101',
    patient_name: 'Sunita Kumari',
    created_by_asha_id: 'asha-anita',
    visit: { id: 'vis-101', status: 'pending', visited_at: null },
    vitals: {
      bp: '166/114',
      systolic: 166,
      diastolic: 114,
      weight: 78,
      weight_kg: 78,
      gestational: 34,
      gestational_week: 34,
      symptom: 'severe headache, blurred vision',
      symptoms: ['severe headache', 'blurred vision'],
    },
    triage_result: {
      risk_flag: 'CRITICAL',
      urgency_score: 10,
      explanation: 'Severe-range hypertension (>=160/110 mmHg) at 34 weeks with preeclampsia-spectrum neurologic symptoms.',
      recommended_action: 'Immediate emergency obstetric referral and urgent antihypertensive evaluation.',
      triggered_guidelines: ['ACOG-BP', 'WHO-DANGER', 'WHO-GA'],
      evaluated_at: '2026-12-28T06:15:00Z',
    },
  },
  {
    id: 'pat-102',
    patient_name: 'Rekha Yadav',
    created_by_asha_id: 'asha-anita',
    visit: { id: 'vis-102', status: 'visited', visited_at: '2026-12-28T09:30:00Z' },
    vitals: {
      bp: '146/94',
      systolic: 146,
      diastolic: 94,
      weight: 72.5,
      weight_kg: 72.5,
      gestational: 31,
      gestational_week: 31,
      symptom: 'sudden facial swelling',
      symptoms: ['sudden facial swelling'],
    },
    triage_result: {
      risk_flag: 'HIGH',
      urgency_score: 8,
      explanation: 'Hypertensive-range BP (>=140/90 mmHg) after 20 weeks with sudden edema suggests preeclampsia risk.',
      recommended_action: 'Same-day physician evaluation with urine protein and repeat BP monitoring.',
      triggered_guidelines: ['ACOG-BP', 'WHO-DANGER', 'WHO-GA'],
      evaluated_at: '2026-12-28T06:45:00Z',
    },
  },
  {
    id: 'pat-103',
    patient_name: 'Lakshmi Bai',
    created_by_asha_id: 'asha-kavita',
    visit: { id: 'vis-103', status: 'pending', visited_at: null },
    vitals: {
      bp: '142/92',
      systolic: 142,
      diastolic: 92,
      weight: 69,
      weight_kg: 69,
      gestational: 36,
      gestational_week: 36,
      symptom: 'epigastric pain',
      symptoms: ['epigastric pain'],
    },
    triage_result: {
      risk_flag: 'HIGH',
      urgency_score: 8,
      explanation: 'Elevated BP (>=140/90 mmHg) with epigastric pain at 36 weeks raises concern for preeclampsia with severe features.',
      recommended_action: 'Expedited hospital referral for labs and maternal-fetal monitoring.',
      triggered_guidelines: ['ACOG-BP', 'WHO-DANGER'],
      evaluated_at: '2026-12-28T07:10:00Z',
    },
  },
  {
    id: 'pat-104',
    patient_name: 'Pooja Singh',
    created_by_asha_id: 'asha-kavita',
    visit: { id: 'vis-104', status: 'pending', visited_at: null },
    vitals: {
      bp: '132/84',
      systolic: 132,
      diastolic: 84,
      weight: 74,
      weight_kg: 74,
      gestational: 28,
      gestational_week: 28,
      symptom: 'mild ankle swelling',
      symptoms: ['mild ankle swelling'],
    },
    triage_result: {
      risk_flag: 'MODERATE',
      urgency_score: 5,
      explanation: 'Stage 1 hypertension range (130-139/80-89 mmHg) at 28 weeks warrants closer follow-up.',
      recommended_action: 'Repeat BP within 48 hours and review weekly weight gain trajectory.',
      triggered_guidelines: ['ACOG-BP', 'IOM-GWG'],
      evaluated_at: '2026-12-28T07:40:00Z',
    },
  },
  {
    id: 'pat-105',
    patient_name: 'Geeta Sharma',
    created_by_asha_id: 'asha-meera',
    visit: { id: 'vis-105', status: 'visited', visited_at: '2026-12-28T10:15:00Z' },
    vitals: {
      bp: '124/78',
      systolic: 124,
      diastolic: 78,
      weight: 66,
      weight_kg: 66,
      gestational: 24,
      gestational_week: 24,
      symptom: 'mild fatigue',
      symptoms: ['mild fatigue'],
    },
    triage_result: {
      risk_flag: 'MODERATE',
      urgency_score: 4,
      explanation: 'Elevated systolic BP (120-129/<80 mmHg) with mild fatigue; no critical danger signs.',
      recommended_action: 'Continue routine check-in and repeat BP at next scheduled antenatal visit.',
      triggered_guidelines: ['ACOG-BP'],
      evaluated_at: '2026-12-28T08:00:00Z',
    },
  },
  {
    id: 'pat-106',
    patient_name: 'Asha Rani',
    created_by_asha_id: 'asha-meera',
    visit: { id: 'vis-106', status: 'visited', visited_at: '2026-12-28T11:00:00Z' },
    vitals: {
      bp: '114/72',
      systolic: 114,
      diastolic: 72,
      weight: 61,
      weight_kg: 61,
      gestational: 22,
      gestational_week: 22,
      symptom: 'none',
      symptoms: [],
    },
    triage_result: {
      risk_flag: 'LOW',
      urgency_score: 2,
      explanation: 'Normotensive BP (<120/80 mmHg) with no reported WHO danger signs at 22 weeks.',
      recommended_action: 'Maintain routine antenatal care schedule.',
      triggered_guidelines: [],
      evaluated_at: '2026-12-28T08:20:00Z',
    },
  },
]);

export async function runSeed(pool = getPool()) {
  let usersSeeded = 0;
  let patientsSeeded = 0;
  let visitsSeeded = 0;

  for (const user of SEED_USERS) {
    const res = await pool.query(
      `INSERT INTO users (id, name, role)
       VALUES ($1, $2, $3)
       ON CONFLICT (id) DO NOTHING`,
      [user.id, user.name, user.role]
    );
    usersSeeded += res.rowCount ?? 0;
  }

  for (const patient of SEED_PATIENTS) {
    const patRes = await pool.query(
      `INSERT INTO patients (id, patient_name, vitals, triage_result, created_by_asha_id)
       VALUES ($1, $2, $3::jsonb, $4::jsonb, $5)
       ON CONFLICT (id) DO NOTHING`,
      [
        patient.id,
        patient.patient_name,
        JSON.stringify(patient.vitals),
        JSON.stringify(patient.triage_result),
        patient.created_by_asha_id,
      ]
    );
    patientsSeeded += patRes.rowCount ?? 0;

    const visitRes = await pool.query(
      `INSERT INTO visits (id, patient_id, asha_id, status, visited_at)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (id) DO NOTHING`,
      [
        patient.visit.id,
        patient.id,
        patient.created_by_asha_id,
        patient.visit.status,
        patient.visit.visited_at,
      ]
    );
    visitsSeeded += visitRes.rowCount ?? 0;
  }

  return { usersSeeded, patientsSeeded, visitsSeeded };
}

const isMainModule =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  try {
    await runMigrations();
    const result = await runSeed();
    console.log('Seed completed:', result);
  } finally {
    await closePool();
  }
}
