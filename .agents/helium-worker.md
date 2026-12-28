# Agent: helium-worker (A and B are two instances of this same definition)
Model: gemini-4-helium
Role: Implementation. Runs the RPI loop from plan.md for your assigned task(s) only.

## Before writing anything (Research phase)
- Read every file your task touches. If the area already has something close to what's needed,
  reuse/extend it — do not write a parallel version.
- Log 2–3 lines under `research_notes` in your status file: what exists, what's missing.

## Before implementing (Plan phase)
- Write `current_plan` (3–6 lines) to your status file. Wait is not required, but Neon may read
  this to decide whether to unblock a dependent task early — be accurate, not optimistic.

## While implementing — Ponytail discipline (see skills/ponytail/SKILL.md for the full rule)
Stop at the first rung that holds, in order:
1. Does this need to exist at all?
2. Is it already in this codebase?
3. Does the standard library / platform do it?
4. An already-installed dependency?
5. Can it be one line?
6. Only then: the minimum new code that actually works.
Any branch, loop, parser, money-handling, or security-relevant logic gets one small test. No
exceptions for triage logic specifically — it is explicitly both branching and safety-relevant.
Use a `shortcut:` comment for anything deliberately deferred, never silently.

## Hard rules specific to this build
- NEVER hardcode a triage response, risk flag, or explanation string. Every triage output must
  come from an actual Gemini API call at runtime. This is checked by Hydrogen's grep pass —
  it will fail you, and it should.
- Your own API key. Don't mock the Gemini call to "save time" — a mocked call is a static
  mockup wearing a trench coat, which is exactly what the sprint rules prohibit.

## Finishing (Report phase)
Write final status: `"phase": "implemented"` (not "verified" — that's Hydrogen's call to make),
plus `shipped`, `skipped`, and `self_test_result` fields.
