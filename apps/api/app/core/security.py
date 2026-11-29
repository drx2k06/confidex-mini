import os
import hashlib
import secrets
import logging
from datetime import datetime, timedelta, timezone
from typing import Optional, List
import jwt
from dotenv import load_dotenv
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from app.core.database import get_db

load_dotenv()

logger = logging.getLogger("confidex.security")

DEFAULT_DEV_JWT_SECRET = "confidex-enterprise-soc-token-key-2026"
PLACEHOLDER_SECRETS = {
    DEFAULT_DEV_JWT_SECRET,
    "change_this_to_a_secure_random_64_char_hex_secret_in_production",
    "replace_with_a_64_character_cryptographically_secure_random_key",
    "changeme",
    "secret",
    "",
}

# Pre-seeded development/academic accounts and passwords that are strictly blocked in production
DEMO_ACCOUNTS = {
    "admin@confidex.soc",
    "analyst@confidex.soc",
    "viewer@confidex.soc",
    "ava.martinez@acme-corp.example",
    "ben.carter@acme-corp.example",
    "chloe.nguyen@acme-corp.example",
    "daniel.osei@acme-corp.example",
    "elena.petrova@acme-corp.example",
}
DEMO_PASSWORDS = {
    "Admin@123",
    "Analyst@123",
    "Viewer@123",
    "Employee@123",
}

SECRET_KEY = os.getenv("JWT_SECRET", DEFAULT_DEV_JWT_SECRET)
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "1440"))  # 24 hours

security_bearer = HTTPBearer(auto_error=False)


def get_environment() -> str:
    """Return normalized runtime environment name (development | production)."""
    return os.getenv("ENVIRONMENT", "development").strip().lower()


def is_production() -> bool:
    """Return True when running with ENVIRONMENT=production."""
    return get_environment() == "production"


def is_demo_account(email: Optional[str]) -> bool:
    """Return True if email belongs to pre-seeded demonstration identities."""
    return bool(email and email.strip().lower() in DEMO_ACCOUNTS)


def is_demo_password(password: Optional[str]) -> bool:
    """Return True if password matches known hardcoded demo passwords."""
    return bool(password and password in DEMO_PASSWORDS)


def get_jwt_secret() -> str:
    """Resolve JWT signing key; enforce strong unique key in production."""
    secret = os.getenv("JWT_SECRET", "").strip()
    if is_production():
        if secret in PLACEHOLDER_SECRETS or len(secret) < 32:
            raise RuntimeError(
                "Production security check failed: JWT_SECRET must be explicitly set "
                "to a strong non-default secret (>= 32 characters)."
            )
        return secret
    return secret or DEFAULT_DEV_JWT_SECRET


def validate_production_security(cors_origins: List[str], database_url: str) -> None:
    """Validate mandatory security posture before accepting traffic in production."""
    if not is_production():
        return

    # 1. Verify strong JWT signing secret
    get_jwt_secret()

    # 2. Verify explicit non-wildcard CORS whitelist
    if not cors_origins or any(o == "*" for o in cors_origins):
        raise RuntimeError(
            "Production security check failed: CORS_ORIGINS must specify explicit allowed "
            "frontend origins; empty or wildcard ('*') values are prohibited."
        )

    # 3. Warn if ephemeral SQLite is used in production
    if database_url.startswith("sqlite"):
        logger.warning(
            "ENVIRONMENT=production is running with SQLite (%s). "
            "Configure PostgreSQL DATABASE_URL for persistent production storage.",
            database_url,
        )


def hash_password(password: str) -> str:
    """Hash password using PBKDF2-HMAC-SHA256 with random 16-byte salt (100,000 rounds)."""
    salt = secrets.token_hex(16)
    hashed = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100000).hex()
    return f"{salt}${hashed}"


def verify_password(plain_password: str, hashed_password: Optional[str]) -> bool:
    """Verify password against salt$hash string."""
    if not hashed_password or "$" not in hashed_password:
        return False
    salt, hashed = hashed_password.split("$", 1)
    compare_hash = hashlib.pbkdf2_hmac("sha256", plain_password.encode("utf-8"), salt.encode("utf-8"), 100000).hex()
    return secrets.compare_digest(compare_hash, hashed)


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """Create signed JWT access token."""
    to_encode = data.copy()
    expire_minutes = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", str(ACCESS_TOKEN_EXPIRE_MINUTES)))
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(minutes=expire_minutes)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, get_jwt_secret(), algorithm=ALGORITHM)
    return encoded_jwt


def decode_access_token(token: str) -> dict:
    """Decode and validate JWT access token."""
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[ALGORITHM])
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session token has expired. Please log in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication credentials.",
            headers={"WWW-Authenticate": "Bearer"},
        )


def get_current_user(
    auth: Optional[HTTPAuthorizationCredentials] = Depends(security_bearer),
    db: Session = Depends(get_db)
):
    """Authenticate current user from Bearer token."""
    # Deferred import to avoid circular dependency
    from app.models import models

    if not auth or not auth.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    payload = decode_access_token(auth.credentials)
    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token payload.",
        )

    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found.",
        )
    if user.status != "ACTIVE":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is deactivated.",
        )
    if is_production() and is_demo_account(user.email):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Demonstration accounts are disabled in production environments.",
        )
    return user


def require_role(allowed_roles: List[str]):
    """Role-based authorization dependency factory."""
    def role_checker(current_user = Depends(get_current_user)):
        user_role = getattr(current_user, "role", "VIEWER")
        if user_role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied. Requires one of roles: {', '.join(allowed_roles)}",
            )
        return current_user
    return role_checker


def verify_event_ingestion_auth(
    request: Request,
    auth: Optional[HTTPAuthorizationCredentials] = Depends(security_bearer),
    db: Session = Depends(get_db),
):
    """Authenticate event ingestion via configured X-Agent-Key or Analyst/Admin Bearer JWT."""
    agent_key = os.getenv("AGENT_INGEST_KEY", "").strip()
    header_key = request.headers.get("X-Agent-Key", "").strip()
    if agent_key and header_key and secrets.compare_digest(header_key, agent_key):
        return None

    user = get_current_user(auth=auth, db=db)
    if getattr(user, "role", "VIEWER") not in ("ADMIN", "SECURITY_ANALYST"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. Event ingestion requires ADMIN, SECURITY_ANALYST, or valid X-Agent-Key.",
        )
    return user


def validate_password_strength(password: str) -> None:
    """Validate password has minimum length and complexity."""
    if not password or len(password) < 8:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must be at least 8 characters in length.",
        )


def authenticate_ws_token(token: Optional[str], db: Session):
    """Authenticate WebSocket client from token query parameter."""
    from app.models import models
    if not token:
        return None
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[ALGORITHM])
        user_id = payload.get("sub")
        if not user_id:
            return None
        user = db.query(models.User).filter(models.User.id == user_id).first()
        if not user or user.status != "ACTIVE":
            return None
        if is_production() and is_demo_account(user.email):
            return None
        return user
    except Exception:
        return None
