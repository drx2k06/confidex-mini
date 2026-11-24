import os
import time
import logging
from collections import defaultdict
from contextlib import asynccontextmanager
from typing import Optional, Dict, List

from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Query, Depends, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from app.core.database import Base, engine, get_db
from app.core.security import authenticate_ws_token
from app.core.ws_manager import manager
from app.api.routes import router as api_router
from app.models import models  # noqa: F401


# Configure logger
logger = logging.getLogger("confidex.api")
logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"))


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Ensure database schema and indexes are initialized on startup
    Base.metadata.create_all(bind=engine)
    logger.info("CONFIDEX database engine initialized.")
    yield
    # Dispose connection pools on shutdown
    engine.dispose()
    logger.info("CONFIDEX database connection pools disposed.")


app = FastAPI(
    title="CONFIDEX API",
    description="Context-Aware Confidential Data Protection and Real-Time Data Exfiltration Alerting",
    version="1.0.0",
    lifespan=lifespan,
)

cors_env = os.getenv(
    "CORS_ORIGINS",
    "http://localhost:5173,http://localhost:3000,http://localhost:8080,http://127.0.0.1:5173,http://127.0.0.1:8080"
)
origins = [o.strip() for o in cors_env.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins if origins else ["*"],
    allow_credentials=True,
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
            await websocket.receive_text()  # Keep-alive heartbeat
    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception:
        manager.disconnect(websocket)
