import test from "node:test";
import assert from "node:assert/strict";

import {
  MATERNAL_THRESHOLDS,
  buildThresholdContext,
  validateVitals,
} from "./risk_thresholds.js";
import {
  buildTriagePrompt,
  parseTriageResponse,
  triagePatient,
} from "./gemini_client.js";

test("MATERNAL_THRESHOLDS and buildThresholdContext include WHO, ACOG, and IOM criteria", () => {
  assert.ok(MATERNAL_THRESHOLDS.ACOG_BLOOD_PRESSURE.severeHypertension.systolicMin === 160);
  assert.ok(MATERNAL_THRESHOLDS.WHO_DANGER_SIGNS.criticalEmergencySymptoms.length > 0);
  assert.ok(MATERNAL_THRESHOLDS.IOM_GESTATIONAL_WEIGHT_GAIN.rapidGainWarningKgPerWeek === 1.0);

  const context = buildThresholdContext();
  assert.match(context, /ACOG Blood Pressure Thresholds/);
  assert.match(context, /WHO Maternal Danger Signs/);
  assert.match(context, /IOM Gestational Weight Gain/);
  assert.match(context, /160\/110/);
});

test("validateVitals accepts valid payload and normalizes fields", () => {
  const result = validateVitals({
    bp: " 148 / 94 ",
    weight_kg: 72.5,
    gestational_week: 32,
    symptoms: ["severe headache", " blurred vision "],
    pre_pregnancy_bmi: 23.4,
    weekly_weight_gain_kg: 1.2,
  });

  assert.equal(result.bp, "148/94");
  assert.equal(result.systolic, 148);
  assert.equal(result.diastolic, 94);
  assert.equal(result.weight_kg, 72.5);
  assert.equal(result.gestational_week, 32);
  assert.deepEqual(result.symptoms, ["severe headache", "blurred vision"]);
  assert.equal(result.pre_pregnancy_bmi, 23.4);
  assert.equal(result.weekly_weight_gain_kg, 1.2);
});

test("validateVitals accepts comma-separated symptoms and weight alias", () => {
  const result = validateVitals({
    bp: "118/76",
    weight: 65,
    gestational_week: 24,
    symptoms: "mild fatigue, ankle swelling",
  });

  assert.equal(result.weight_kg, 65);
  assert.deepEqual(result.symptoms, ["mild fatigue", "ankle swelling"]);
});

test("validateVitals rejects missing or out-of-range vitals", () => {
  assert.throws(() => validateVitals(null), /vitals payload is required/);
  assert.throws(
    () => validateVitals({ bp: "invalid", weight_kg: 60, gestational_week: 20, symptoms: [] }),
    /systolic\/diastolic/
  );
  assert.throws(
    () => validateVitals({ bp: "80/120", weight_kg: 60, gestational_week: 20, symptoms: [] }),
    /physiologically valid/
  );
  assert.throws(
    () => validateVitals({ bp: "120/80", weight_kg: 10, gestational_week: 20, symptoms: [] }),
    /weight must be a finite number/
  );
  assert.throws(
    () => validateVitals({ bp: "120/80", weight_kg: 65, gestational_week: 50, symptoms: [] }),
    /gestational_week must be a finite number/
  );
  assert.throws(
    () => validateVitals({ bp: "120/80", weight_kg: 65, gestational_week: 20 }),
    /symptoms is required/
  );
});

test("buildTriagePrompt embeds vitals and clinical threshold sections", () => {
  const prompt = buildTriagePrompt({
    bp: "162/112",
    weight_kg: 81,
    gestational_week: 34,
    symptoms: ["severe headache"],
  });

  assert.match(prompt, /162\/112 mmHg/);
  assert.match(prompt, /81 kg/);
  assert.match(prompt, /Gestational Week: 34/);
  assert.match(prompt, /severe headache/);
  assert.match(prompt, /ACOG Blood Pressure Thresholds/);
  assert.match(prompt, /REQUIRED JSON OUTPUT SCHEMA/);
});

test("parseTriageResponse parses valid JSON including markdown code fences", () => {
  const modelPayload = {
    risk_flag: "high",
    urgency_score: 8,
    explanation: "BP exceeds 140/90 at 32 weeks with danger symptoms.",
    recommended_action: "Immediate obstetric evaluation.",
    triggered_guidelines: ["ACOG-BP", "WHO-DANGER"],
  };

  const parsed = parseTriageResponse({
    candidates: [
      {
        content: {
          parts: [{ text: "```json\n" + JSON.stringify(modelPayload) + "\n```" }],
        },
      },
    ],
  });

  assert.equal(parsed.risk_flag, "HIGH");
  assert.equal(parsed.urgency_score, 8);
  assert.deepEqual(parsed.triggered_guidelines, ["ACOG-BP", "WHO-DANGER"]);
});

test("parseTriageResponse rejects missing candidates, invalid JSON, and invalid schema fields", () => {
  assert.throws(
    () => parseTriageResponse({ promptFeedback: { blockReason: "SAFETY" } }),
    /blocked: SAFETY/
  );
  assert.throws(() => parseTriageResponse({ candidates: [] }), /no candidates/);
  assert.throws(
    () => parseTriageResponse({ candidates: [{ content: { parts: [{ text: "not-json" }] } }] }),
    /Failed to parse Gemini JSON/
  );
  assert.throws(
    () =>
      parseTriageResponse({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    risk_flag: "UNKNOWN",
                    urgency_score: 5,
                    explanation: "x",
                    recommended_action: "y",
                  }),
                },
              ],
            },
          },
        ],
      }),
    /Invalid or missing risk_flag/
  );
  assert.throws(
    () =>
      parseTriageResponse({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    risk_flag: "LOW",
                    urgency_score: 11,
                    explanation: "x",
                    recommended_action: "y",
                  }),
                },
              ],
            },
          },
        ],
      }),
    /Invalid urgency_score/
  );
});

test("triagePatient throws when GEMINI_API_KEY is missing", async () => {
  const prev = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    await assert.rejects(
      () =>
        triagePatient({
          bp: "120/80",
          weight_kg: 68,
          gestational_week: 28,
          symptoms: [],
        }),
      /GEMINI_API_KEY environment variable is required/
    );
  } finally {
    if (prev !== undefined) process.env.GEMINI_API_KEY = prev;
  }
});

test("triagePatient sends structured request to Gemini endpoint and parses response", async () => {
  let capturedUrl = "";
  let capturedBody = null;

  const stubFetch = async (url, init) => {
    capturedUrl = url;
    capturedBody = JSON.parse(init.body);
    return {
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    risk_flag: "MODERATE",
                    urgency_score: 5,
                    explanation: "Borderline BP elevation requiring follow-up.",
                    recommended_action: "Repeat BP within 4 hours and monitor symptoms.",
                    triggered_guidelines: ["ACOG-BP"],
                  }),
                },
              ],
            },
          },
        ],
      }),
    };
  };

  const result = await triagePatient(
    {
      bp: "136/86",
      weight_kg: 74,
      gestational_week: 29,
      symptoms: [],
    },
    { apiKey: "test-key-123", model: "gemini-2.5-flash", fetchImpl: stubFetch }
  );

  assert.match(capturedUrl, /generativelanguage\.googleapis\.com\/v1beta\/models\/gemini-2\.5-flash:generateContent\?key=test-key-123/);
  assert.equal(capturedBody.generationConfig.responseMimeType, "application/json");
  assert.equal(result.risk_flag, "MODERATE");
  assert.equal(result.urgency_score, 5);
  assert.equal(result.model, "gemini-2.5-flash");
  assert.equal(result.vitals.bp, "136/86");
});

test("triagePatient surfaces non-2xx API failures", async () => {
  const failingFetch = async () => ({
    ok: false,
    status: 403,
    statusText: "Forbidden",
    text: async () => "API key invalid",
  });

  await assert.rejects(
    () =>
      triagePatient(
        {
          bp: "120/80",
          weight_kg: 68,
          gestational_week: 28,
          symptoms: [],
        },
        { apiKey: "bad-key", fetchImpl: failingFetch }
      ),
    /HTTP 403: API key invalid/
  );
});
