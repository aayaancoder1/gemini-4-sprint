/**
 * MatriRaksha Copilot — Gemini API client for maternal triage.
 * Uses native fetch directly against generativelanguage.googleapis.com (no extra HTTP deps).
 *
 * shortcut: no caching layer or retry/backoff yet — sprint rules require live Gemini calls;
 * revisit retry logic if transient 429/503 responses appear in load testing.
 */

import { VALID_RISK_FLAGS, buildThresholdContext, validateVitals } from "./risk_thresholds.js";

const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";

/**
 * Builds the structured triage prompt encoding WHO/ACOG/IOM thresholds and patient vitals.
 */
export function buildTriagePrompt(vitals) {
  const clean = validateVitals(vitals);
  const thresholds = buildThresholdContext();

  const patientLines = [
    `- Blood Pressure: ${clean.bp} mmHg`,
    `- Weight: ${clean.weight_kg} kg`,
    `- Gestational Week: ${clean.gestational_week}`,
    `- Reported Symptoms: ${clean.symptoms.length > 0 ? clean.symptoms.join(", ") : "none reported"}`,
  ];

  if (clean.pre_pregnancy_bmi !== undefined) {
    patientLines.push(`- Pre-pregnancy BMI: ${clean.pre_pregnancy_bmi}`);
  }
  if (clean.weekly_weight_gain_kg !== undefined) {
    patientLines.push(`- Weekly Weight Gain: ${clean.weekly_weight_gain_kg} kg/wk`);
  }

  return [
    "You are MatriRaksha Copilot, a clinical maternal health triage assistant.",
    "Evaluate the patient's vitals and symptoms strictly against the WHO, ACOG, and IOM clinical thresholds below.",
    "Respond ONLY with a single valid JSON object matching the required schema. Do not include markdown fences or extra prose.",
    "",
    "=== CLINICAL THRESHOLDS ===",
    thresholds,
    "",
    "=== PATIENT VITALS ===",
    patientLines.join("\n"),
    "",
    "=== REQUIRED JSON OUTPUT SCHEMA ===",
    JSON.stringify(
      {
        risk_flag: "One of: LOW | MODERATE | HIGH | CRITICAL",
        urgency_score: "Integer 1 (routine) to 10 (immediate emergency)",
        explanation: "Concise clinical rationale referencing the specific vitals/symptoms and threshold(s) met",
        recommended_action: "Concrete next clinical/referral step appropriate for the assigned risk_flag",
        triggered_guidelines: ["Array of guideline tags triggered, e.g. 'ACOG-BP', 'WHO-DANGER', 'IOM-GWG', 'WHO-GA'"],
      },
      null,
      2
    ),
  ].join("\n");
}

/**
 * Parses and validates the structured JSON triage response returned by Gemini.
 * Never returns fallback or default clinical values.
 */
export function parseTriageResponse(apiResponse) {
  const candidate = apiResponse?.candidates?.[0];
  if (!candidate) {
    const blockReason = apiResponse?.promptFeedback?.blockReason;
    throw new Error(
      blockReason
        ? `Gemini returned no candidates (blocked: ${blockReason})`
        : "Gemini returned no candidates in response"
    );
  }

  const rawText = candidate?.content?.parts?.find((part) => typeof part?.text === "string")?.text;
  if (!rawText || !rawText.trim()) {
    throw new Error(`Gemini returned empty content (finishReason: ${candidate.finishReason ?? "unknown"})`);
  }

  const stripped = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");

  let parsed;
  try {
    parsed = JSON.parse(stripped);
  } catch (err) {
    throw new Error(`Failed to parse Gemini JSON triage output: ${err.message}`);
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Gemini triage output must be a JSON object");
  }

  const flag = typeof parsed.risk_flag === "string" ? parsed.risk_flag.trim().toUpperCase() : "";
  if (!VALID_RISK_FLAGS.includes(flag)) {
    throw new Error(`Invalid or missing risk_flag from Gemini: '${parsed.risk_flag}'`);
  }

  if (typeof parsed.explanation !== "string" || !parsed.explanation.trim()) {
    throw new Error("Gemini triage output missing non-empty explanation");
  }

  if (typeof parsed.recommended_action !== "string" || !parsed.recommended_action.trim()) {
    throw new Error("Gemini triage output missing non-empty recommended_action");
  }

  const urgencyScore = Number(parsed.urgency_score);
  if (!Number.isInteger(urgencyScore) || urgencyScore < 1 || urgencyScore > 10) {
    throw new Error(`Invalid urgency_score from Gemini: '${parsed.urgency_score}' (expected integer 1-10)`);
  }

  const triggeredGuidelines = Array.isArray(parsed.triggered_guidelines)
    ? parsed.triggered_guidelines.map((g) => String(g).trim()).filter(Boolean)
    : [];

  return {
    risk_flag: flag,
    urgency_score: urgencyScore,
    explanation: parsed.explanation.trim(),
    recommended_action: parsed.recommended_action.trim(),
    triggered_guidelines: triggeredGuidelines,
  };
}

/**
 * Calls the live Gemini API to triage a maternal health patient.
 * Throws if GEMINI_API_KEY is missing, vitals are invalid, HTTP fails, or output is malformed.
 */
export async function triagePatient(vitals, options = {}) {
  const apiKey = (options.apiKey ?? process.env.GEMINI_API_KEY ?? "").trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY environment variable is required for live triage calls");
  }

  const cleanVitals = validateVitals(vitals);
  const prompt = buildTriagePrompt(cleanVitals);
  const model = options.model ?? process.env.GEMINI_MODEL ?? DEFAULT_MODEL;
  const fetchFn = options.fetchImpl ?? globalThis.fetch;

  if (typeof fetchFn !== "function") {
    throw new Error("No fetch implementation available in this runtime");
  }

  const endpoint = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const response = await fetchFn(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: "application/json",
      },
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text().catch(() => "");
    throw new Error(`Gemini API request failed with HTTP ${response.status}: ${errorBody || response.statusText}`);
  }

  const rawJson = await response.json();
  const result = parseTriageResponse(rawJson);

  return {
    ...result,
    model,
    vitals: cleanVitals,
    evaluated_at: new Date().toISOString(),
  };
}
