# CONFIDEX

**Intelligent Confidential Data Protection & Real-Time Exfiltration Alerting**

CONFIDEX is a working prototype of a Data Loss Prevention (DLP) / insider-threat
detection platform. It detects suspicious attempts to move confidential data
(e.g. copying a highly-confidential file to an unapproved USB drive), enriches
the event with organizational context, evaluates policy, calculates a
weighted risk score, opens an incident, and alerts the user's manager and
security operations in real time over a WebSocket feed.

This is a **real, running pipeline**, not a static mockup: every simulated
transfer in the Simulation Center creates real database records and flows
through the same code path a live endpoint agent would use.

---

## What it does

```
Data Transfer → Detection → Context → Policy → Risk → Incident → Real-Time Alert → Investigation
```

1. **Context Engine** resolves the user, device, file, destination, and a
   lightweight historical-behavior baseline for the event.
2. **Policy Engine** evaluates the enriched event against a configurable
   policy table (never hard-coded in the frontend) — ALLOW / LOG / ALERT /
   ESCALATE / BLOCK_SIMULATION.
3. **Risk Engine** produces a weighted 0–100 score (file 30%, destination
   25%, user 15%, volume 10%, time 10%, behavior 10%) with a
   human-readable explanation.
4. **Incident Engine** opens an incident once risk/action thresholds are
   crossed, and builds an investigation timeline.
5. **Notification Engine** creates alert records for the user's manager and
   security operations, broadcast live over WebSocket.
6. **AI Security Analyst** — a deterministic placeholder today, built with
   the exact input/output shape a real LLM call would use later.

## Architecture

```
confidex/
├── apps/
│   ├── web/            React + TypeScript + Tailwind v4 dashboard (Vite)
│   └── api/             FastAPI + SQLAlchemy backend
│       └── app/
│           ├── engines/     context, policy, risk, behavior, incident,
│           │                notification, ai_analyst
│           ├── services/    pipeline orchestrator, simulation scenarios
│           ├── api/         routes + serializers
│           ├── models/      SQLAlchemy models
│           ├── core/        db session, websocket manager, audit log
│           └── seed.py      seed data
├── agent/
│   ├── simulator/       safe local endpoint-agent simulator (CLI)
│   └── endpoint/        extension point for a real OS-level agent
├── docker/               Dockerfiles for api + web
├── docker-compose.yml    Postgres + api + web
└── .env.example
```

**Note on stack:** the spec called for Next.js; this prototype uses
Vite + React + TypeScript + Tailwind instead (same core stack, lighter
build) so the full pipeline could be built and tested end-to-end. Swapping
in Next.js later is a frontend-only change — it talks to the same REST/WS API.

## Tech stack

- **Frontend:** React, TypeScript, Tailwind CSS v4, Recharts, native WebSocket
- **Backend:** FastAPI, SQLAlchemy, Pydantic
- **Database:** SQLite by default (zero-setup local dev); PostgreSQL via
  `docker-compose` — same code, just a different `DATABASE_URL`
- **Real-time:** native WebSocket at `/ws/security-events`

---

## Setup

### Option A — Docker Compose (Postgres, all services)

```bash
cp .env.example .env
docker compose up --build
```

- API: http://localhost:8000 (docs at `/docs`)
- Web: http://localhost:8080
- The API container seeds demo data automatically on first boot.

### Option B — Local dev (SQLite, fastest iteration)

**Backend:**

```bash
cd apps/api
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python -m app.seed          # seeds users/devices/files/destinations/policies
uvicorn app.main:app --reload --port 8000
```

**Frontend** (separate terminal):

```bash
cd apps/web
npm install
cp .env.example .env        # points at http://localhost:8000
npm run dev                 # http://localhost:5173
```

### Endpoint agent simulator (optional, standalone)

```bash
cd agent/simulator
python client.py --list
python client.py insider_exfiltration
```

---

## Demo instructions

1. Open the dashboard, note **System Status: Protected** in the header.
2. Go to **Simulation**.
3. Click **▶ Simulate Insider Data Exfiltration (Demo Mode)**.
4. Watch the staged narration (USB connected → 487 files → Highly
   Confidential → unauthorized destination → behavior anomaly → risk
   calculated), then the real pipeline result renders below.
5. Click **Open Incident →** to see the full investigation view: risk
   breakdown, timeline, AI assessment, and alert history.
6. Switch to **Live Monitor** before running a scenario to see the raw
   WebSocket event stream update without a page refresh.

Individual scenarios (Normal Copy, Confidential → Approved Network,
Confidential → Unknown USB, Highly Confidential → Unknown USB) are also
runnable one at a time from the same Simulation Center.

---

## API documentation

Interactive OpenAPI docs are served at `GET /docs` once the API is running.
Key endpoints:

```
POST   /api/events                  ingest a security event (real agent path)
GET    /api/events

GET    /api/incidents
GET    /api/incidents/{id}          full investigation view (risk, timeline, AI assessment)
PATCH  /api/incidents/{id}          update status / assignment

GET    /api/users /api/users/{id}
GET    /api/devices /api/devices/{id}
GET    /api/files
GET    /api/policies
POST   /api/policies
PATCH  /api/policies/{id}

GET    /api/alerts
GET    /api/audit-logs

GET    /api/analytics/overview
GET    /api/analytics/risk

GET    /api/simulation/scenarios
POST   /api/simulation/run          runs the full pipeline for a named scenario

WS     /ws/security-events          real-time broadcast
```

---

## Security model

- Policies are data, evaluated server-side — never hard-coded in the UI.
- The behavior engine is a documented heuristic baseline, explicitly **not**
  a production ML model; its interface is designed to be replaced later.
- `BLOCK_SIMULATION` demonstrates a blocking response without touching the
  host OS — this prototype never implements real file blocking, stealth
  monitoring, or credential capture.
- No secrets are hard-coded; `DATABASE_URL` and `CORS_ORIGINS` are read from
  the environment (see `.env.example`).
- All incident/policy mutations write to `audit_logs`.
- Severity is always shown as both a color swatch and a text label
  (e.g. "CRITICAL · 91/100"), never color alone.

## Future roadmap

- Replace `agent/simulator` with real OS-level endpoint agents (Windows
  ETW/file events, macOS FSEvents, Linux inotify/fanotify) posting to the
  same `POST /api/events` contract.
- Replace the behavior-engine heuristic with a real anomaly-detection model.
- Wire `app/engines/ai_analyst.py` to a real LLM call (its input/output
  shape is already stable).
- Add authentication/RBAC, rate limiting, and multi-tenant support for a
  production deployment.

---

## Tests

```bash
cd apps/api
DATABASE_URL=sqlite:///./test_confidex.db pytest tests/ -q
```

Covers the policy engine (allow/alert/critical paths), risk engine
(score bounds and severity bands), and the full API/simulation pipeline
(event → risk → incident → alert, incident retrieval/update, policy CRUD).
