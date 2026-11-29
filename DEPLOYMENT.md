# CONFIDEX — Production Deployment & Release Validation Guide

> **Academic Prototype Boundary Notice:** CONFIDEX executes genuine backend risk scoring, policy evaluation, incident management, audit logging, and WebSocket event streaming. Endpoint actions such as `BLOCK_SIMULATION` represent **simulated DLP policy enforcement**, not kernel-level OS filesystem blocking.

---

## 1. System Architecture & Hosting Matrix

CONFIDEX uses a decoupled architecture engineered to preserve persistent bidirectional WebSocket telemetry:

```
[ Browser Client (HTTPS / WSS) ]
       │
       ├── Static SPA + Assets ──────────────────► [ Vercel Edge CDN ] (apps/web + vercel.json)
       │
       ├── REST API (HTTPS) ─────────────────────► [ Persistent FastAPI Service ] (Render / Railway / Docker)
       │                                                  │
       └── Live Feed (WSS /ws/security-events) ──────────►├── PostgreSQL 16 (Pooled + Alembic)
                                                          ├── Policy & 7-Factor Risk Engines
                                                          └── JWT + RBAC + Audit Middleware
```

| Layer | Component | Hosting Target | Configuration File | Rationale |
| :--- | :--- | :--- | :--- | :--- |
| **Frontend** | React 19 + Vite SPA | **Vercel** | [`apps/web/vercel.json`](apps/web/vercel.json) | Global CDN, SPA history rewrites to `/index.html`, HTTP security headers. |
| **Backend** | FastAPI + Uvicorn + WS | **Render** / Railway / Docker | [`render.yaml`](render.yaml) / [`docker/api.Dockerfile`](docker/api.Dockerfile) | WebSocket `/ws/security-events` requires a long-lived stateful process (serverless functions terminate TCP sockets). |
| **Database** | PostgreSQL 16 | Managed PostgreSQL (Render / Neon / RDS) | [`apps/api/alembic`](apps/api/alembic) | ACID persistence, SQLAlchemy connection pooling (`pool_pre_ping=True`), schema versioning via Alembic. |

---

## 2. Authoritative Environment Variable Reference

### A. Backend Variables (`apps/api`)

Every variable below is verified directly against `apps/api/app/` source code. See [`apps/api/.env.example`](apps/api/.env.example).

| Variable | Required in Prod | Default (Dev) | Verified Source Reference | Purpose |
| :--- | :---: | :--- | :--- | :--- |
| `ENVIRONMENT` | **Yes** (`production`) | `development` | `app/core/security.py`, `app/seed.py` | Activates startup secret/CORS checks and **blocks all demo accounts & demo seeding**. |
| `DATABASE_URL` | **Yes** (PostgreSQL) | `sqlite:///./confidex.db` | `app/core/database.py`, `alembic/env.py` | Connection string. Automatically normalizes `postgres://` to `postgresql://`. |
| `JWT_SECRET` | **Yes** (>= 32 chars) | Dev key (rejected in prod) | `app/core/security.py` | HS256 signing key. Startup aborts in production if unset, < 32 chars, or default/placeholder. |
| `CORS_ORIGINS` | **Yes** (no `*`) | `http://localhost:5173,...` | `app/main.py` | Comma-separated exact HTTPS origins (e.g., `https://<your-vercel-domain>`). Trailing `/` stripped automatically. |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Optional | `1440` (24h) | `app/core/security.py` | JWT lifetime in minutes. |
| `DB_POOL_SIZE` | Optional | `10` | `app/core/database.py` | Persistent PostgreSQL pool size. |
| `DB_MAX_OVERFLOW` | Optional | `20` | `app/core/database.py` | Overflow connections above `DB_POOL_SIZE`. |
| `DB_POOL_TIMEOUT` | Optional | `30` | `app/core/database.py` | Seconds to wait before pool timeout. |
| `DB_POOL_RECYCLE` | Optional | `1800` | `app/core/database.py` | Recycle interval (seconds) for idle DB connections. |
| `RATE_LIMIT_LOGIN_MAX` | Optional | `20` | `app/main.py` | Max `/api/auth/login` attempts per 60s window per client IP. |
| `LOG_LEVEL` | Optional | `INFO` | `app/main.py` | Server logging verbosity. |
| `APP_NAME` | Optional | `CONFIDEX API` | `app/main.py` | FastAPI OpenAPI title. |
| `APP_VERSION` | Optional | `1.0.0` | `app/main.py` | FastAPI API version string. |
| `BOOTSTRAP_ADMIN_EMAIL` | First-boot only | *(unset)* | `app/seed.py` | Non-demo Admin email created by `python -m app.seed --production-bootstrap`. |
| `BOOTSTRAP_ADMIN_PASSWORD` | First-boot only | *(unset)* | `app/seed.py` | Strong Admin password (>= 12 chars, non-demo) for initial bootstrap. |
| `AGENT_INGEST_KEY` | Optional | *(unset)* | `app/core/security.py` | Optional `X-Agent-Key` secret for headless telemetry posting to `POST /api/events`. |

### B. Frontend Variables (`apps/web`)

Canonical variable names verified in [`apps/web/src/lib/api.ts`](apps/web/src/lib/api.ts):
- **`VITE_API_BASE`** *(Canonical)* — **Use this exact name.** Note: `VITE_API_BASE_URL` is **not** read by the frontend and must not be used.
- **`VITE_WS_BASE`** *(Canonical)* — **Use this exact name.**

| Variable | Required in Prod | Default (Local Dev) | Production Format |
| :--- | :---: | :--- | :--- |
| `VITE_API_BASE` | **Yes** | `http://localhost:8000/api` | `https://<your-backend-domain>/api` |
| `VITE_WS_BASE` | **Yes** | `ws://localhost:8000/ws/security-events` | `wss://<your-backend-domain>/ws/security-events` |
| `VITE_DEMO_MODE` | No (dev-only) | Enabled only when `import.meta.env.DEV` | Automatically stripped from production builds (`dist/`) at compile time. |

---

## 3. Vercel Frontend Deployment (`apps/web`)

[`apps/web/vercel.json`](apps/web/vercel.json) is pre-configured with Vite detection, SPA fallback rewrites, and HTTP security headers:

- **Framework Preset:** `Vite`
- **Root Directory:** `apps/web`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Environment Variables (Vercel Project Settings):**
  - `VITE_API_BASE` = `https://<your-backend-domain>/api`
  - `VITE_WS_BASE` = `wss://<your-backend-domain>/ws/security-events`

**SPA Routing & Security Headers Verification:**
- Direct visits or browser refreshes on client routes (`/dashboard`, `/incidents/<id>`, `/policies`, `/simulation`) rewrite cleanly to `/index.html`, while static files under `/assets/*` are served directly from the filesystem.
- Vercel responses enforce `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `X-XSS-Protection: 1; mode=block`, and `Referrer-Policy: strict-origin-when-cross-origin`.

---

## 4. Backend Hosting & PostgreSQL Deployment

### Option A: Render Blueprint (`render.yaml`)

1. Connect the GitHub repository in Render (**New -> Blueprint**), targeting [`render.yaml`](render.yaml).
2. Configure the promptable environment variable:
   - `CORS_ORIGINS`: `https://<your-vercel-domain>`
3. Render automatically provisions:
   - Managed PostgreSQL database (`confidex-db`) wired into `DATABASE_URL`
   - Cryptographically generated `JWT_SECRET`
   - `ENVIRONMENT=production`
   - Start sequence:
     ```bash
     python -m alembic upgrade head && \
     python -m app.seed --production-bootstrap && \
     uvicorn app.main:app --host 0.0.0.0 --port $PORT --proxy-headers --forwarded-allow-ips="*"
     ```
4. Once live, provision your initial production administrator by setting `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD` (>= 12 chars, non-demo), and `BOOTSTRAP_ADMIN_NAME` temporarily in Render env vars and restarting once. **Immediately remove `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD` from host environment variables after initial administrator creation.**

### Option B: Docker Compose (Self-Hosted Preview / Local Container Stack)

```bash
docker-compose up -d --build
```
- Local compose sets `ENVIRONMENT=development` on `api` so zero-setup local container testing works immediately.
- For hardened production container deployments using [`docker/api.Dockerfile`](docker/api.Dockerfile), set `ENVIRONMENT=production`, supply a strong `JWT_SECRET`, point `DATABASE_URL` at managed PostgreSQL, and restrict `CORS_ORIGINS` to your exact HTTPS origin.

---

## 5. Production Authentication & Demo Credential Lockout

When `ENVIRONMENT=production`:
1. **Startup Fail-Fast (`validate_production_security`):** FastAPI refuses to boot if `JWT_SECRET` is missing, shorter than 32 characters, or matches default development/placeholder strings, or if `CORS_ORIGINS` is empty or contains wildcard `*`.
2. **Demo Accounts Blocked:** Pre-seeded academic accounts (`admin@confidex.soc`, `analyst@confidex.soc`, `viewer@confidex.soc`) and default demo passwords (`Admin@123`, `Analyst@123`, `Viewer@123`, `Employee@123`) are rejected with **HTTP `403 Forbidden`** on `/api/auth/login` and `/api/auth/register`, and rejected on token/WebSocket validation.
3. **Demo Seeding Refused:** Executing `python -m app.seed` raises a `RuntimeError` in production; only `python -m app.seed --production-bootstrap` runs safely.
4. **Frontend Bundle Stripping:** Vite/Rollup dead-code eliminates 1-click demo autofill buttons and hardcoded credentials from the compiled production bundle (`npm run build`).
5. **Admin Registration Locked:** Public `/api/auth/register` rejects `role="ADMIN"` requests with HTTP `403`.

---

## 6. Production Smoke-Test Instructions

After deploying both tiers, verify release health using exact target URLs:

```bash
# Replace placeholders with your actual deployed domains
API_URL="https://<your-backend-domain>"
WS_URL="wss://<your-backend-domain>/ws/security-events"
WEB_ORIGIN="https://<your-vercel-domain>"

# 1. Health & Database Readiness
curl -fsS "$API_URL/api/health"
# Expected: {"status":"ok","service":"confidex-api"}

curl -fsS "$API_URL/api/health/ready"
# Expected: {"status":"ready","database":"connected"}

# 2. CORS Preflight Verification
curl -i -s -X OPTIONS "$API_URL/api/auth/login" \
  -H "Origin: $WEB_ORIGIN" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: Authorization,Content-Type" | grep -i "access-control-allow-origin"
# Expected: access-control-allow-origin: https://<your-vercel-domain>

# 3. Demo Credential Lockout Verification (must return HTTP 403)
curl -i -s -X POST "$API_URL/api/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@confidex.soc","password":"Admin@123"}' | head -n 1
# Expected: HTTP/1.1 403 Forbidden (or HTTP/2 403)

# 4. Production Admin Login + Token Acquisition
TOKEN=$(curl -fsS -X POST "$API_URL/api/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"<your-prod-admin-email>","password":"<your-prod-admin-password>"}' \
  | python -c "import sys,json; print(json.load(sys.stdin)['access_token'])")

# 5. Authenticated WebSocket Connectivity Verification
python -c "
from websockets.sync.client import connect
# Unauthenticated must fail:
try:
    with connect('$WS_URL') as ws: ws.recv()
    raise AssertionError('Unauthenticated WS should not connect')
except Exception:
    print('Unauthenticated WS rejected OK')

# Authenticated must echo pong:
with connect('$WS_URL?token=$TOKEN') as ws:
    ws.send('ping')
    assert ws.recv() == 'pong'
    print('Authenticated WSS OK')
"

# 6. Vercel SPA Deep-Link Routing Check
curl -s -o /dev/null -w "%{http_code}\n" "$WEB_ORIGIN/incidents"
# Expected: 200
```

---

## 7. Pre-Release Deployment Checklist

- [ ] Merge reviewed changes to `main` (never force-push).
- [ ] Provision managed PostgreSQL database and obtain `DATABASE_URL`.
- [ ] Deploy backend (`apps/api`) on persistent host (`render.yaml` or Docker) with `ENVIRONMENT=production` and generated >= 32-char `JWT_SECRET`.
- [ ] Run Alembic schema migration (`python -m alembic upgrade head`) and bootstrap non-demo policies/admin (`python -m app.seed --production-bootstrap`), then **immediately delete `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD` from runtime environment variables**.
- [ ] Deploy frontend (`apps/web`) on Vercel with `VITE_API_BASE` and `VITE_WS_BASE` pointing to the live HTTPS/WSS backend.
- [ ] Set backend `CORS_ORIGINS` to the exact Vercel frontend origin URL (no trailing slash, no wildcard `*`), then trigger backend restart/reload.
- [ ] Run all 6 smoke tests above against live endpoints and verify Live Monitoring displays `Connected` status in browser DevTools.
