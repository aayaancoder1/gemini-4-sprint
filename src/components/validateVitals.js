// Pure ESM validation for maternal vitals input (T2).
// Clinical bounds only catch impossible/typo entries; triage decisions come from Gemini at runtime.

export const VITALS_BOUNDS = Object.freeze({
  bpSystolic: { min: 60, max: 260 },
  bpDiastolic: { min: 30, max: 160 },
  weightKg: { min: 25, max: 250 },
  gestationalWeek: { min: 1, max: 45 },
  symptomMaxLength: 500,
});

const BP_PATTERN = /^\s*(\d{2,3})\s*\/\s*(\d{2,3})\s*$/;

export function validateBp(rawBp) {
  const value = typeof rawBp === 'string' ? rawBp.trim() : '';
  if (!value) {
    return { valid: false, error: 'Blood pressure (bp) is required in systolic/diastolic format (e.g. 120/80).' };
  }
  const match = BP_PATTERN.exec(value);
  if (!match) {
    return { valid: false, error: 'Blood pressure (bp) must use systolic/diastolic format (e.g. 120/80).' };
  }
  const systolic = Number(match[1]);
  const diastolic = Number(match[2]);
  const { bpSystolic, bpDiastolic } = VITALS_BOUNDS;
  if (systolic < bpSystolic.min || systolic > bpSystolic.max) {
    return { valid: false, error: `Systolic BP must be between ${bpSystolic.min} and ${bpSystolic.max} mmHg.` };
  }
  if (diastolic < bpDiastolic.min || diastolic > bpDiastolic.max) {
    return { valid: false, error: `Diastolic BP must be between ${bpDiastolic.min} and ${bpDiastolic.max} mmHg.` };
  }
  if (systolic <= diastolic) {
    return { valid: false, error: 'Systolic BP must be higher than diastolic BP.' };
  }
  return { valid: true, value: `${systolic}/${diastolic}`, systolic, diastolic };
}

export function validateWeight(rawWeight) {
  if (rawWeight === null || rawWeight === undefined || String(rawWeight).trim() === '') {
    return { valid: false, error: 'Weight (weight) is required in kg.' };
  }
  const weight = Number(rawWeight);
  const { weightKg } = VITALS_BOUNDS;
  if (!Number.isFinite(weight)) {
    return { valid: false, error: 'Weight (weight) must be a valid number in kg.' };
  }
  if (weight < weightKg.min || weight > weightKg.max) {
    return { valid: false, error: `Weight must be between ${weightKg.min} and ${weightKg.max} kg.` };
  }
  return { valid: true, value: weight };
}

export function validateGestational(rawWeek) {
  if (rawWeek === null || rawWeek === undefined || String(rawWeek).trim() === '') {
    return { valid: false, error: 'Gestational week (gestational) is required.' };
  }
  const week = Number(rawWeek);
  const { gestationalWeek } = VITALS_BOUNDS;
  if (!Number.isInteger(week)) {
    return { valid: false, error: 'Gestational week must be a whole number.' };
  }
  if (week < gestationalWeek.min || week > gestationalWeek.max) {
    return { valid: false, error: `Gestational week must be between ${gestationalWeek.min} and ${gestationalWeek.max}.` };
  }
  return { valid: true, value: week };
}

export function validateSymptom(rawSymptom) {
  const value = typeof rawSymptom === 'string' ? rawSymptom.trim() : '';
  if (!value) {
    return { valid: false, error: 'Symptoms (symptom) field is required (enter "none" if asymptomatic).' };
  }
  if (value.length > VITALS_BOUNDS.symptomMaxLength) {
    return { valid: false, error: `Symptoms must be ${VITALS_BOUNDS.symptomMaxLength} characters or fewer.` };
  }
  return { valid: true, value };
}

export function validateVitals(input = {}) {
  const bpResult = validateBp(input.bp);
  const weightResult = validateWeight(input.weight);
  const gestationalResult = validateGestational(input.gestational);
  const symptomResult = validateSymptom(input.symptom);

  const errors = {};
  if (!bpResult.valid) errors.bp = bpResult.error;
  if (!weightResult.valid) errors.weight = weightResult.error;
  if (!gestationalResult.valid) errors.gestational = gestationalResult.error;
  if (!symptomResult.valid) errors.symptom = symptomResult.error;

  const valid = Object.keys(errors).length === 0;
  if (!valid) {
    return { valid: false, errors, value: null };
  }

  return {
    valid: true,
    errors: {},
    value: {
      bp: bpResult.value,
      systolic: bpResult.systolic,
      diastolic: bpResult.diastolic,
      weight: weightResult.value,
      gestational: gestationalResult.value,
      symptom: symptomResult.value,
    },
  };
}
