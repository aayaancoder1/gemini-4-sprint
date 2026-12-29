#!/usr/bin/env bash
# verify.sh — the one gate. Nothing merges without this passing clean.
# Run by hydrogen-verifier only. Never by the agent that wrote the code under test.
set -euo pipefail

FAIL=0
say_fail() { echo "FAIL: $1"; FAIL=1; }
say_pass() { echo "PASS: $1"; }

echo "== 1. No hardcoded triage/risk strings =="
if grep -rniE "(risk_flag|triage_result|recommendation)\s*=\s*['\"]" src/ 2>/dev/null | grep -v "test"; then
  say_fail "possible hardcoded triage output found — must come from a live Gemini call"
else
  say_pass "no hardcoded triage strings"
fi

echo "== 2. Gemini API call path is real, not stubbed =="
if grep -rn "generativelanguage.googleapis.com\|GoogleGenerativeAI\|genai\." src/ 2>/dev/null | grep -qv "// TODO\|# TODO"; then
  say_pass "live Gemini call path found"
else
  say_fail "no live Gemini API call found in src/ — stub or missing"
fi

echo "== 3. Input validation on vitals fields =="
for field in "bp" "weight" "gestational" "symptom"; do
  if grep -rniq "$field" src/ 2>/dev/null; then
    if grep -rniE "$field.*(required|validate|schema)" src/ 2>/dev/null >/dev/null; then
      say_pass "validation present for $field"
    else
      say_fail "no validation found for field: $field"
    fi
  fi
done

echo "== 4. Tests exist for branching triage logic =="
if find . -path ./node_modules -prune -o -iname "*triage*test*" -print 2>/dev/null | grep -q .; then
  say_pass "triage test file found"
else
  say_fail "no test file found for triage logic (Ponytail rule: branching + safety-relevant code needs a test)"
fi

echo "== 5. Cloud Run health check endpoint =="
if grep -rniq "app.get('/health'\|@app.route(\"/health\"\|/healthz" src/ 2>/dev/null; then
  say_pass "health check endpoint found"
else
  echo "SKIP: health check not yet required (only gates T6 deploy step)"
fi

echo "== 6. No plaintext passwords in src/ =="
if grep -rniE --exclude="*.test.js" "(password\s*=\s*['\"]|type\s*=\s*['\"]password['\"])" src/ 2>/dev/null || grep -rniE "\bpassword\b\s+(TEXT|VARCHAR|CHAR)" src/db/schema.sql 2>/dev/null; then
  say_fail "plaintext password or password input/column found in src/"
else
  say_pass "no plaintext passwords or password columns/inputs in src/"
fi

echo "== 7. Live role-gating and Postgres visit PATCH persistence =="
if node scripts/verify_t10.mjs; then
  say_pass "live role-gating and Postgres visit PATCH persistence verified"
else
  say_fail "live role-gating or Postgres visit PATCH persistence check failed"
fi

echo ""
if [ "$FAIL" -eq 1 ]; then
  echo "=== VERIFY: BLOCKED — fix failures above before this task can be marked verified ==="
  exit 1
else
  echo "=== VERIFY: CLEAN ==="
  exit 0
fi
