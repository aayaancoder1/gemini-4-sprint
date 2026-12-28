/**
 * WHO, ACOG, and IOM clinical maternal health threshold definitions
 * used as structured prompt context for Gemini triage.
 */

export const MATERNAL_THRESHOLDS = {
  ACOG_BLOOD_PRESSURE: {
    normotensive: { systolicMax: 119, diastolicMax: 79, label: "Normotensive (<120/80 mmHg)" },
    elevated: { systolicMin: 120, systolicMax: 129, diastolicMax: 79, label: "Elevated (120-129/<80 mmHg)" },
    stage1Hypertension: { systolicMin: 130, systolicMax: 139, diastolicMin: 80, diastolicMax: 89, label: "Stage 1 HTN (130-139/80-89 mmHg)" },
    gestationalHtnOrPreeclampsia: { systolicMin: 140, diastolicMin: 90, label: "Hypertensive range (>=140/90 mmHg; preeclampsia evaluation if >=20 wks)" },
    severeHypertension: { systolicMin: 160, diastolicMin: 110, label: "Severe-range HTN (>=160/110 mmHg; urgent emergency escalation)" },
  },
  WHO_DANGER_SIGNS: {
    preeclampsiaSymptoms: [
      "severe headache",
      "visual disturbances",
      "blurred vision",
      "epigastric or right upper quadrant pain",
      "sudden facial or hand edema",
      "persistent nausea or vomiting",
    ],
    criticalEmergencySymptoms: [
      "vaginal bleeding",
      "convulsions or seizures",
      "loss of consciousness",
      "severe difficulty breathing",
      "decreased or absent fetal movement",
      "high fever (>=38.0 C)",
      "water breaking before 37 weeks",
    ],
  },
  IOM_GESTATIONAL_WEIGHT_GAIN: {
    underweightBmiUnder18_5: { totalKg: [12.5, 18.0], weeklyRateKg2nd3rdTrimester: [0.44, 0.58] },
    normalBmi18_5To24_9: { totalKg: [11.5, 16.0], weeklyRateKg2nd3rdTrimester: [0.35, 0.50] },
    overweightBmi25To29_9: { totalKg: [7.0, 11.5], weeklyRateKg2nd3rdTrimester: [0.23, 0.33] },
    obeseBmi30Plus: { totalKg: [5.0, 9.0], weeklyRateKg2nd3rdTrimester: [0.17, 0.27] },
    rapidGainWarningKgPerWeek: 1.0,
  },
  WHO_ACOG_GESTATIONAL_MILESTONES: {
    preeclampsiaOnsetWeek: 20,
    pretermMaxExclusive: 37,
    earlyTermRange: [37, 38],
    fullTermRange: [39, 40],
    lateTermWeek: 41,
    postTermMin: 42,
  },
};

export const VALID_RISK_FLAGS = Object.freeze(["LOW", "MODERATE", "HIGH", "CRITICAL"]);

const BP_PATTERN = /^\s*(\d{2,3})\s*\/\s*(\d{2,3})\s*$/;

/**
 * Validates maternal vitals input before sending it to Gemini.
 * Throws an Error with all validation failures joined when invalid.
 */
export function validateVitals(vitals) {
  const errors = [];
  if (!vitals || typeof vitals !== "object") {
    throw new Error("vitals payload is required and must be an object");
  }

  // bp validation (required)
  const bpRaw = typeof vitals.bp === "string" ? vitals.bp.trim() : "";
  const bpMatch = bpRaw.match(BP_PATTERN);
  if (!bpRaw) {
    errors.push("bp is required (expected 'systolic/diastolic' mmHg, e.g. '120/80')");
  } else if (!bpMatch) {
    errors.push("bp must match 'systolic/diastolic' format (e.g. '120/80')");
  } else {
    const systolic = Number(bpMatch[1]);
    const diastolic = Number(bpMatch[2]);
    if (systolic < 50 || systolic > 260 || diastolic < 30 || diastolic > 180 || systolic <= diastolic) {
      errors.push("bp values are out of physiologically valid range (systolic > diastolic, 50-260 / 30-180 mmHg)");
    }
  }

  // weight validation (required, kg)
  const weightKg = Number(vitals.weight_kg ?? vitals.weight);
  if (vitals.weight_kg === undefined && vitals.weight === undefined) {
    errors.push("weight is required (in kg)");
  } else if (!Number.isFinite(weightKg) || weightKg < 25 || weightKg > 250) {
    errors.push("weight must be a finite number between 25 and 250 kg");
  }

  // gestational_week validation (required)
  const gestationalWeek = Number(vitals.gestational_week);
  if (vitals.gestational_week === undefined || vitals.gestational_week === null || vitals.gestational_week === "") {
    errors.push("gestational_week is required (integer 1-45)");
  } else if (!Number.isFinite(gestationalWeek) || gestationalWeek < 1 || gestationalWeek > 45) {
    errors.push("gestational_week must be a finite number between 1 and 45");
  }

  // symptoms validation (required field; array or string allowed, empty list permitted for asymptomatic patients)
  const rawSymptoms = vitals.symptoms;
  let normalizedSymptoms = [];
  if (Array.isArray(rawSymptoms)) {
    normalizedSymptoms = rawSymptoms
      .map((s) => String(s ?? "").trim())
      .filter(Boolean);
  } else if (typeof rawSymptoms === "string") {
    normalizedSymptoms = rawSymptoms
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  } else {
    errors.push("symptoms is required (array of strings or comma-separated string; use [] if none)");
  }

  if (errors.length > 0) {
    throw new Error(`Invalid vitals: ${errors.join("; ")}`);
  }

  const normalized = {
    bp: `${Number(bpMatch[1])}/${Number(bpMatch[2])}`,
    systolic: Number(bpMatch[1]),
    diastolic: Number(bpMatch[2]),
    weight_kg: weightKg,
    gestational_week: gestationalWeek,
    symptoms: normalizedSymptoms,
  };

  if (vitals.pre_pregnancy_bmi !== undefined && vitals.pre_pregnancy_bmi !== null && vitals.pre_pregnancy_bmi !== "") {
    const bmi = Number(vitals.pre_pregnancy_bmi);
    if (!Number.isFinite(bmi) || bmi < 10 || bmi > 70) {
      throw new Error("Invalid vitals: pre_pregnancy_bmi must be a finite number between 10 and 70");
    }
    normalized.pre_pregnancy_bmi = bmi;
  }

  if (vitals.weekly_weight_gain_kg !== undefined && vitals.weekly_weight_gain_kg !== null && vitals.weekly_weight_gain_kg !== "") {
    const weeklyGain = Number(vitals.weekly_weight_gain_kg);
    if (!Number.isFinite(weeklyGain) || weeklyGain < -10 || weeklyGain > 10) {
      throw new Error("Invalid vitals: weekly_weight_gain_kg must be a finite number between -10 and 10");
    }
    normalized.weekly_weight_gain_kg = weeklyGain;
  }

  return normalized;
}

/**
 * Formats WHO/ACOG/IOM thresholds into compact prompt text for Gemini.
 */
export function buildThresholdContext() {
  const { ACOG_BLOOD_PRESSURE, WHO_DANGER_SIGNS, IOM_GESTATIONAL_WEIGHT_GAIN, WHO_ACOG_GESTATIONAL_MILESTONES } =
    MATERNAL_THRESHOLDS;

  return [
    "ACOG Blood Pressure Thresholds:",
    `- ${ACOG_BLOOD_PRESSURE.normotensive.label}`,
    `- ${ACOG_BLOOD_PRESSURE.elevated.label}`,
    `- ${ACOG_BLOOD_PRESSURE.stage1Hypertension.label}`,
    `- ${ACOG_BLOOD_PRESSURE.gestationalHtnOrPreeclampsia.label}`,
    `- ${ACOG_BLOOD_PRESSURE.severeHypertension.label}`,
    "",
    "WHO Maternal Danger Signs:",
    `- Preeclampsia-spectrum symptoms: ${WHO_DANGER_SIGNS.preeclampsiaSymptoms.join(", ")}`,
    `- Critical emergency symptoms: ${WHO_DANGER_SIGNS.criticalEmergencySymptoms.join(", ")}`,
    "",
    "IOM Gestational Weight Gain Guidelines (2nd/3rd trimester total kg | weekly rate kg/wk):",
    `- Underweight (BMI <18.5): ${IOM_GESTATIONAL_WEIGHT_GAIN.underweightBmiUnder18_5.totalKg.join("-")} kg | ${IOM_GESTATIONAL_WEIGHT_GAIN.underweightBmiUnder18_5.weeklyRateKg2nd3rdTrimester.join("-")} kg/wk`,
    `- Normal (BMI 18.5-24.9): ${IOM_GESTATIONAL_WEIGHT_GAIN.normalBmi18_5To24_9.totalKg.join("-")} kg | ${IOM_GESTATIONAL_WEIGHT_GAIN.normalBmi18_5To24_9.weeklyRateKg2nd3rdTrimester.join("-")} kg/wk`,
    `- Overweight (BMI 25.0-29.9): ${IOM_GESTATIONAL_WEIGHT_GAIN.overweightBmi25To29_9.totalKg.join("-")} kg | ${IOM_GESTATIONAL_WEIGHT_GAIN.overweightBmi25To29_9.weeklyRateKg2nd3rdTrimester.join("-")} kg/wk`,
    `- Obese (BMI >=30.0): ${IOM_GESTATIONAL_WEIGHT_GAIN.obeseBmi30Plus.totalKg.join("-")} kg | ${IOM_GESTATIONAL_WEIGHT_GAIN.obeseBmi30Plus.weeklyRateKg2nd3rdTrimester.join("-")} kg/wk`,
    `- Rapid gain flag (fluid retention / preeclampsia concern): >= ${IOM_GESTATIONAL_WEIGHT_GAIN.rapidGainWarningKgPerWeek} kg/wk`,
    "",
    "WHO/ACOG Gestational Milestones:",
    `- Preeclampsia onset threshold: >= ${WHO_ACOG_GESTATIONAL_MILESTONES.preeclampsiaOnsetWeek} weeks (prior HTN <20 weeks suggests chronic HTN)`,
    `- Preterm: < ${WHO_ACOG_GESTATIONAL_MILESTONES.pretermMaxExclusive} weeks; Early term: 37-38; Full term: 39-40; Late term: 41; Post-term: >= 42 weeks`,
  ].join("\n");
}
