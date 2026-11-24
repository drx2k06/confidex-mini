# CONFIDEX — Production Deployment & DevSecOps Guide

## 1. System Architecture Overview

CONFIDEX is architected as a decoupled, micro-tier Security Operations Center (SOC) platform:

```
[ Web Browser Client ]
        |
        +--- HTTPS (REST API) ----------------> [ FastAPI Backend ]
        |                                             |
        +--- WSS (Persistent Real-Time Stream) ------> |
                                                      +---> [ PostgreSQL DB (Pool / Alembic) ]
                                                      +---> [ Policy & 7-Factor Risk Engines ]
                                                      +---> [ SOC Audit Log & Incident Bus ]
```

### Hosting Strategy Matrix

| Tier | Component | Recommended Host | Architectural Rationale |
| :--- | :--- | :--- | :--- |
| **Frontend** | React Vite SPA | **Vercel** / Cloudflare Pages | Instant global CDN distribution, edge caching, atomic deployments, SPA rewrite fallback via `vercel.json`. |
| **Backend** | FastAPI Engine | **Render** / **Railway** / **Fly.io** / **Docker** | **Critical:** WebSockets require persistent, stateful TCP connections. Serverless functions (AWS Lambda, Vercel Serverless) terminate after seconds and are incompatible with continuous SOC telemetry feeds. |
| **Database** | PostgreSQL 16 | **Neon** / **Supabase** / **Render Postgres** | ACID compliance, connection pooling (`pool_pre_ping=True`, `pool_size=10`), schema migrations via Alembic. |

---

## 2. Environment Configuration

### A. Backend Variables (`apps/api/.env`)

```ini
APP_NAME=CONFIDEX
APP_VERSION=1.0.0
ENVIRONMENT=production
LOG_LEVEL=INFO

# Database Configuration (PostgreSQL in production, SQLite in local dev)
DATABASE_URL=postgresql+psycopg2://confidex_user:strong_db_password@postgres-host:5432/confidex_db
DB_POOL_SIZE=10
DB_MAX_OVERFLOW=20
DB_POOL_TIMEOUT=30
DB_POOL_RECYCLE=1800

# Authentication & Cryptography (Generate with: python -c "import secrets; print(secrets.token_hex(32))")
JWT_SECRET=b63c7e0c4a4e1d7f3e8f8021c97a229a1d478cf338dfa25b1f3c30668615b3a4
ACCESS_TOKEN_EXPIRE_MINUTES=1440

# Security & CORS (Comma-separated exact origins)
CORS_ORIGINS=https://confidex.vercel.app,http://localhost:5173
RATE_LIMIT_LOGIN_MAX=20
```

### B. Frontend Variables (`apps/web/.env`)

```ini
# Production REST API
VITE_API_BASE=https://confidex-api.onrender.com/api

# Production Real-Time WebSocket Feed
VITE_WS_BASE=wss://confidex-api.onrender.com/ws/security-events
```

---

## 3. Step-by-Step Deployment Workflows

### Option 1: Vercel Frontend + Render Backend (Recommended Production Setup)

#### Step 1: Deploy Backend on Render / Railway
1. Create a **Web Service** pointing to your repository.
2. Set Root Directory: `apps/api`.
3. Select Environment: `Python 3.12`.
4. Build Command:
   ```bash
   pip install --no-cache-dir -r requirements.txt
   ```
5. Start Command:
   ```bash
   python -m app.seed && uvicorn app.main:app --host 0.0.0.0 --port $PORT
   ```
6. Attach a **PostgreSQL** instance and set the `DATABASE_URL` environment variable.
7. Configure `JWT_SECRET` and set `CORS_ORIGINS` to include your Vercel URL.
8. Verify deployment via:
   ```bash
   curl -s https://<your-render-url>/api/health
   # Response: {"status":"ok","service":"confidex-api"}
   ```

#### Step 2: Deploy Frontend on Vercel
1. In Vercel, click **New Project** and import the repository.
2. In Project Settings:
   - **Root Directory:** Click Edit and select `apps/web`.
   - **Framework Preset:** `Vite`.
   - **Build Command:** `npm run build`.
   - **Output Directory:** `dist`.
3. Add Environment Variables:
   - `VITE_API_BASE`: `https://<your-render-url>/api`
   - `VITE_WS_BASE`: `wss://<your-render-url>/ws/security-events`
4. Deploy. The bundled `apps/web/vercel.json` automatically enforces:
   - Single Page App (SPA) fallback routing so URLs like `/incidents/INC-8492` or `/policies` load directly without 404 errors.
   - Production security headers: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `X-XSS-Protection: 1; mode=block`, `Referrer-Policy: strict-origin-when-cross-origin`.

---

### Option 2: Full Docker Compose Deployment (Self-Hosted / On-Premise)

Run the entire platform including PostgreSQL, API, and Nginx-powered SPA with a single command:

```bash
docker-compose up -d --build
```

Services initialized:
- **`db`**: PostgreSQL 16 Alpine on port `5432`.
- **`api`**: FastAPI Backend on port `8000`.
- **`web`**: Nginx SPA Reverse Proxy on port `8080`.

Access the platform at: `http://localhost:8080`

Default Initial Credentials:
- **Administrator:** `admin@confidex.soc` / `Admin@123`
- **Security Analyst:** `analyst@confidex.soc` / `Analyst@123`
- **Viewer:** `viewer@confidex.soc` / `Viewer@123`

---

## 4. Database Migrations (Alembic)

CONFIDEX includes pre-configured Alembic schema versioning in `apps/api/alembic`.

### Run Migrations to Latest Schema:
```bash
cd apps/api
python -m alembic upgrade head
```

### Create a New Migration After Schema Changes:
```bash
cd apps/api
python -m alembic revision --autogenerate -m "describe_schema_change"
```

### Seed or Reset Telemetry Assets:
```bash
cd apps/api
python -m app.seed
```

---

## 5. Security & Access Control Hardening

### Role-Based Access Control (RBAC) Matrix

| Operation | ADMIN | SECURITY_ANALYST | VIEWER |
| :--- | :---: | :---: | :---: |
| View SOC Dashboard & Metrics | ✅ | ✅ | ✅ |
| View Live Monitoring Feed | ✅ | ✅ | ✅ |
| View Incident Queue & Details | ✅ | ✅ | ✅ |
| View Policies, Assets, Analytics | ✅ | ✅ | ✅ |
| Export CSV Security Reports | ✅ | ✅ | ✅ |
| Transition Incident Lifecycle | ✅ | ✅ | ❌ |
| Append Analyst Journal Notes | ✅ | ✅ | ❌ |
| Update Device Trust Status | ✅ | ✅ | ❌ |
| Run Simulation Scenarios | ✅ | ✅ | ❌ |
| Create, Edit, Delete DLP Policies | ✅ | ❌ | ❌ |
| Provision User Accounts & Roles | ✅ | ❌ | ❌ |
| View Append-Only Audit Trail | ✅ | ✅ | ❌ |

### API Security Defenses Implemented
1. **Password Hashing:** PBKDF2-HMAC-SHA256 with 100,000 rounds and unique 16-byte random salt per user.
2. **JWT Token Authentication:** Cryptographically signed HS256 tokens with configurable expiration (default 24 hours).
3. **WebSocket Gatekeeper:** Real-time stream rejects unauthenticated connections with WebSocket code `1008` (Policy Violation).
4. **Brute-Force Rate Limiting:** Sliding-window rate limiter on `/api/auth/login` (default max 20 attempts per 60s per client IP).
5. **Strict CORS Whitelist:** Configurable allowed origins; rejects cross-origin credentials from unlisted origins.
6. **Information Disclosure Prevention:** Generic internal server error messages without leaking stack traces or database errors.
7. **Strict Input Validation:** Pydantic V2 schemas enforcing boundaries, email validation, and string sanitization.

---

## 6. Verification and Health Checks

### Run Automated Backend Test Suite:
```bash
cd apps/api
python -m pytest tests -v
```
*Expected Result:* 22/22 tests passing covering Policy Engine, 7-Factor Risk Engine, Auth, RBAC permissions, WebSocket Gatekeeper, and Security Headers.

### Run Frontend Production Build:
```bash
cd apps/web
npm run build
```
*Expected Result:* Clean compilation of TypeScript and Vite bundle into `apps/web/dist/`.

### Health Check Endpoint:
```bash
GET /api/health
```
Returns HTTP 200:
```json
{
  "status": "ok",
  "service": "confidex-api"
}
```
