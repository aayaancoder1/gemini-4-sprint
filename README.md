# MatriRaksha Copilot

MatriRaksha Copilot is a web app that helps India's ASHA community health workers flag high-risk pregnancies during antenatal checkups and prioritize follow-up visits. Every checkup is evaluated live by the Gemini API against WHO, ACOG, and IOM clinical thresholds and tracked across ASHA, doctor, and district dashboards.

## Live Demo

- **App:** https://matriraksha-copilot.onrender.com
- **Role Login:** https://matriraksha-copilot.onrender.com/login *(pick any seeded ASHA worker, doctor, or district officer — no password required; free-tier cold start may take ~30s)*

## The Problem & Who It's For

ASHA workers record blood pressure, weight, gestational week, and symptoms during home visits, but have no real-time clinical tool to spot which mothers need urgent referral first. Doctors and district officers also lack a shared view of pending high-risk visits. Built for ASHA workers, primary health doctors, and district health officers.

## Objectives

- Evaluate maternal vitals live against WHO, ACOG, and IOM thresholds with no hardcoded triage outputs.
- Rank escalated cases by risk level and urgency so limited follow-up capacity reaches critical mothers first.
- Persist assessments and home-visit status in PostgreSQL behind role-gated views.

## Impact & Metrics

- **1.1M** ASHA workers form India's frontline antenatal care layer ([PubMed 31138271](https://pubmed.ncbi.nlm.nih.gov/31138271/)).
- **97 maternal deaths per 100,000 live births** in India, 2020 ([WHO/UNICEF/UNFPA](https://www.unfpa.org/data/maternal-mortality)), reaching **366 per 100,000** in high-burden UP districts with **29.6%** ANC coverage ([Prinja et al., 2018](https://resource-allocation.biomedcentral.com/articles/10.1186/s12962-018-0110-2)).
- **56 per 1,000** perinatal mortality rate in Uttar Pradesh ([PMC7901073](https://pmc.ncbi.nlm.nih.gov/articles/PMC7901073/)).
- **58.1%** of mothers in India received 4+ ANC visits (NFHS-5, [MIT Solve](https://solve.mit.edu/solutions/62877)); ASHA exposure drives a **+17%** rise in ANC visits at a **1:1,350** worker-to-population ratio ([CHW Central](https://chwcentral.org/)).

## How It Works

An ASHA worker logs blood pressure, weight, gestational week, and symptoms, which the server validates and sends to Gemini with WHO danger signs, ACOG blood pressure tiers, and IOM weight-gain guidelines. Gemini returns a risk flag (`LOW`, `MODERATE`, `HIGH`, or `CRITICAL`), urgency score (`1–10`), clinical explanation, and next action, saved to PostgreSQL. Three role-gated views share this database: `/asha` for assigned mothers and visit toggles, `/doctor` for elevated referrals ranked by urgency, and `/district` for district risk counts and ASHA workload balance.

## Tech Stack

- **Server:** Node.js (ESM, `node:http`, `node:crypto`)
- **AI Triage:** Google Gemini API (`gemini-3.5-flash-lite`)
- **Database:** PostgreSQL (`pg`)
- **Hosting:** Render (Web Service + Managed PostgreSQL)

## Screenshots

### ASHA Worker Workspace (`/asha`)
![ASHA Worker Workspace](screenshots/asha-dashboard.png)

### Doctor Escalation Queue (`/doctor`)
![Doctor Escalation Queue](screenshots/doctor-dashboard.png)

### District Head Overview (`/district`)
![District Head Overview](screenshots/district-dashboard.png)

## Run Locally

```bash
# 1. Install dependencies
npm install

# 2. Set your Gemini API key
echo "GEMINI_API_KEY=your_gemini_api_key_here" > .env

# 3. Start local PostgreSQL (Docker)
docker compose up -d

# 4. Run database migrations and seed sample users & patients
npm run db:migrate
npm run db:seed

# 5. Start the app (http://localhost:8080)
npm start

# Optional: run unit tests
npm test
```
