# plan.md — MatriRaksha Copilot build

**Orchestrator:** Gemini 4 Neon (reasoning-heavy, fast — coordinates, never writes app code itself)
**Workers:** Gemini 4 Helium ×2 (parallel subagent model — generation, per Google's own model card)
**Reviewer/Verifier:** Gemini 4 Hydrogen (used specifically for review passes, kept separate from the
agent that wrote the code under review — this separation is the one non-negotiable rule below)

Model note: all three are real, shipped Gemini 4 tiers (Hydrogen → Neon → Helium, in that release
order; Helium is the newest and is the one Google's own announcement says "supports parallel
subagents" — that's why it's the worker tier here, not Neon).

Discipline this build runs on:
- **Ponytail** (skills/ponytail/SKILL.md) governs HOW code gets written — lowest-rung-that-works,
  reuse before building, no code without a reason, a test for every risky path.
- **pstack-style verification gate** (scripts/verify.sh) governs WHAT gets trusted — nothing merges
  without a clean run of this gate. This is "the inverse trust pyramid": the gate is the ground
  truth, not a reviewer's prose opinion and not the writer's own say-so.

---

## RPI loop (Research → Plan → Implement), run once per task below

1. **Research** — the assigned Helium subagent reads the relevant existing code/area file before
   writing anything. No task starts implementation without this step logged in status/*.json.
2. **Plan** — Helium writes a 3–6 line plan into its status file (`current_plan`) before touching
   files. Neon reads this before unblocking the next dependent task.
3. **Implement** — Ponytail discipline applies: cheapest rung that satisfies the task, test any
   branch/loop/parser/money/security logic, `shortcut:` comment for anything deliberately deferred.
4. **Verify** — Hydrogen runs scripts/verify.sh against the diff. Anything that fails blocks merge,
   full stop — no "looks fine to me" override from Neon or from the agent that wrote it.
5. **Report** — the finishing agent writes a final status block (see status/schema.json) with
   what shipped, what was skipped, and what verify.sh said.

---

## Task graph (parallel where no dependency arrow)

```
T1 (Helium-A): Gemini API wrapper — structured prompt encoding WHO/ACOG/IOM thresholds
T2 (Helium-B): Input form (vitals: BP, weight, gestational week, symptoms)         [no dep on T1]
T3 (Helium-A): Triage output component (risk flag + explanation + action)          <- depends on T1
T4 (Helium-B): Referral priority queue/ranking view                                <- depends on T2
T5 (Hydrogen): Full verify pass — api key handling, input validation, no hardcoded
               triage logic, Cloud Run health check endpoint present
T6 (Neon):     Cloud Run deploy config (Dockerfile/service.yaml) + live URL check

### Phase 2 — Multi-role patient tracking system (T7–T10)
T7 (Helium-A): Postgres schema + connection layer (patients, users, visits; local Docker
               Postgres via docker-compose.yml; migrations + 5-6 sample patient seed;
               reuses risk_thresholds.js and gemini_client.js untouched)           [no dep on T8]
T8 (Helium-B): Simple role-based login (users-table dropdown + HMAC signed cookie;
               explicit shortcut: comment, no OAuth/passwords)                     [no dep on T7]
T9 (Helium-A): Three server-rendered role views (/asha, /doctor, /district) +
               extend ReferralQueue ranking with risk-level filter                 <- depends on T7, T8
T10 (Hydrogen): Full verify pass — existing verify.sh checks + no plaintext
               passwords + route role-gating (/asha cannot view /district) +
               DB persistence check after visit PATCH                              <- depends on T9
```

T1 and T2 run in parallel (no shared files). T3 waits on T1, T4 waits on T2 — Neon only unblocks
T3/T4 once the respective status file says `"phase": "verified"`, not merely `"done"`.
Similarly, T7 and T8 run in parallel (no shared files); T9 waits on both T7 and T8; T10 runs after T9.

## Non-negotiables (from the sprint rules, restated so no agent "simplifies" them away)
- No static mockup. Every Helium task must produce something that actually calls Gemini, not a
  canned response — Hydrogen's verify pass explicitly greps for hardcoded triage strings and fails
  the gate if it finds one.
- Own API key, real calls — cost is expected, don't cache around it to fake "no cost."
- Must deploy to Cloud Run with a working public URL before this plan is marked complete.

## Status file contract
Every agent writes to `status/<agent-id>.json` on every phase change (see status/schema.json).
The dashboard (dashboard.html) polls these files and renders live — it does not run any agent
logic itself, it only reads.
