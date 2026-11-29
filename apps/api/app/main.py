import os
import time
import logging
from collections import defaultdict
from contextlib import asynccontextmanager
from typing import Optional, Dict, List

from dotenv import load_dotenv
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Query, Depends, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from app.core.database import Base, engine, get_db, DATABASE_URL, check_db_connection
from app.core.security import authenticate_ws_token, validate_production_security, is_production
from app.core.ws_manager import manager
from app.api.routes import router as api_router
from app.models import models  # noqa: F401

load_dotenv()

# Configure logger
logger = logging.getLogger("confidex.api")
logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"))

APP_NAME = os.getenv("APP_NAME", "CONFIDEX API").strip() or "CONFIDEX API"
APP_VERSION = os.getenv("APP_VERSION", "1.0.0").strip() or "1.0.0"

_default_dev_cors = (
    "http://localhost:5173,http://localhost:3000,http://localhost:8080,"
    "http://127.0.0.1:5173,http://127.0.0.1:8080"
)
cors_env = os.getenv("CORS_ORIGINS", "" if is_production() else _default_dev_cors)
origins = [o.strip().rstrip("/") for o in cors_env.split(",") if o.strip()]
has_wildcard = "*" in origins


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Enforce mandatory security checks in production before serving traffic
    validate_production_security(origins, DATABASE_URL)

    # Ensure database schema and indexes are initialized on startup
    Base.metadata.create_all(bind=engine)
    logger.info("CONFIDEX API initialized (env=%s, db_connected=%s).",
                os.getenv("ENVIRONMENT", "development"), check_db_connection())
    yield
    # Dispose connection pools on shutdown
    engine.dispose()
    logger.info("CONFIDEX database connection pools disposed.")


app = FastAPI(
    title=APP_NAME,
    description="Context-Aware Confidential Data Protection and Real-Time Data Exfiltration Alerting",
    version=APP_VERSION,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=not has_wildcard,
    allow_methods=["*"],
    allow_headers=["*"],
)


# In-memory sliding window rate limiter for brute-force protection
LOGIN_ATTEMPTS: Dict[str, List[float]] = defaultdict(list)
RATE_LIMIT_LOGIN_MAX = int(os.getenv("RATE_LIMIT_LOGIN_MAX", "20"))
RATE_LIMIT_WINDOW_SECONDS = 60


@app.middleware("http")
async def security_and_rate_limit_middleware(request: Request, call_next):
    # Rate limit check on /api/auth/login
    if request.url.path == "/api/auth/login" and request.method == "POST":
        client_ip = request.client.host if request.client else "unknown"
        now = time.time()
        # Clean timestamps older than window
        timestamps = [t for t in LOGIN_ATTEMPTS[client_ip] if now - t < RATE_LIMIT_WINDOW_SECONDS]
        if len(timestamps) >= RATE_LIMIT_LOGIN_MAX:
            return JSONResponse(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                content={"detail": "Too many login attempts. Please wait 60 seconds before retrying."},
            )
        timestamps.append(now)
        LOGIN_ATTEMPTS[client_ip] = timestamps

    response = await call_next(request)

    # Production Security Headers
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-XSS-Protection"] = "1; mode=block"
    response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"

    return response


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.error(f"Unhandled server error on {request.method} {request.url.path}: {exc}", exc_info=True)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "Internal server error. Incident logged for security review."},
    )


@app.get("/api/health")
def health():
    return {"status": "ok", "service": "confidex-api"}


@app.get("/api/health/ready")
def readiness():
    if not check_db_connection():
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={"status": "unavailable", "database": "disconnected"},
        )
    return {"status": "ready", "database": "connected"}


app.include_router(api_router, prefix="/api")


@app.websocket("/ws/security-events")
async def security_events_ws(
    websocket: WebSocket,
    token: Optional[str] = Query(None),
    db: Session = Depends(get_db)
):
    # Authenticate WebSocket client
    user = authenticate_ws_token(token, db)
    if not user:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION, reason="Unauthorized or invalid token")
        return

    await manager.connect(websocket)
    try:
        while True:
            msg = await websocket.receive_text()
            if msg == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception:
        manager.disconnect(websocket)
