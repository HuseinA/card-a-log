"""One personal code, then a cookie that remembers the device."""
import hashlib
import hmac
import secrets
import time
from datetime import datetime, timedelta, timezone

from fastapi import Depends, HTTPException, Request, Response
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models import LoginSession, Setting

COOKIE = "card_session"
MIN_CODE = 8
MAX_WRONG, WINDOW = 10, 15 * 60
_wrong: dict[str, list[float]] = {}   # in memory, so a restart clears it


# --- the code ---

def _scrypt(code: str, salt: bytes) -> str:
    return hashlib.scrypt(code.strip().encode(), salt=salt, n=2**14, r=8, p=1).hex()


def save_code(db: Session, code: str):
    if len(code.strip()) < MIN_CODE:
        raise ValueError(f"The code needs at least {MIN_CODE} characters")
    salt = secrets.token_bytes(16)
    db.merge(Setting(key="access_code", value={"salt": salt.hex(), "hash": _scrypt(code, salt)}))


def code_is_right(db: Session, code: str) -> bool:
    saved = db.get(Setting, "access_code")
    return bool(saved) and hmac.compare_digest(_scrypt(code, bytes.fromhex(saved.value["salt"])), saved.value["hash"])


def first_code(db: Session):
    """On the first start, take the code from the settings file."""
    if db.get(Setting, "access_code"):
        return
    if not settings.access_code:
        raise RuntimeError("Set ACCESS_CODE for the first start")
    save_code(db, settings.access_code)
    db.commit()


# --- wrong codes ---

def visitor(request: Request) -> str:
    # Only believe the header when our own proxy sets it
    proxy = request.headers.get("x-real-ip") if settings.trust_proxy else None
    return proxy or (request.client.host if request.client else "unknown")


def _recent(who: str) -> list[float]:
    return [t for t in _wrong.get(who, []) if t > time.monotonic() - WINDOW]


def check_not_blocked(who: str):
    if len(_recent(who)) >= MAX_WRONG:
        raise HTTPException(429, "Too many wrong codes. Try again in 15 minutes.")


def add_wrong(who: str):
    if len(_wrong) > 1000:
        for old in [k for k in _wrong if not _recent(k)]:
            del _wrong[old]
    _wrong[who] = _recent(who) + [time.monotonic()]


def forget_wrong(who: str):
    _wrong.pop(who, None)


# --- the cookie ---

def _hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _now() -> datetime:
    return datetime.now(timezone.utc)


def set_cookie(response: Response, token: str):
    response.set_cookie(COOKIE, token, max_age=settings.session_days * 86400, path="/api",
                        httponly=True, secure=settings.cookie_secure, samesite="lax")


def clear_cookie(response: Response):
    response.delete_cookie(COOKIE, path="/api", httponly=True, secure=settings.cookie_secure, samesite="lax")


def start_session(db: Session, response: Response, device: str | None):
    token = secrets.token_urlsafe(32)
    db.execute(delete(LoginSession).where(LoginSession.expires_at < _now()))
    db.add(LoginSession(token_hash=_hash(token), device=(device or "")[:200] or None, last_used=_now(),
                        expires_at=_now() + timedelta(days=settings.session_days)))
    db.commit()
    set_cookie(response, token)


def end_session(db: Session, request: Request):
    db.execute(delete(LoginSession).where(LoginSession.token_hash == _hash(request.cookies.get(COOKIE, ""))))
    db.commit()


def end_other_sessions(db: Session, session_id: int):
    db.execute(delete(LoginSession).where(LoginSession.id != session_id))


def require_login(request: Request, response: Response, db: Session = Depends(get_db)) -> LoginSession:
    """Runs before every /api route except the few in main.py's public list."""
    token = request.cookies.get(COOKIE)
    found = token and db.scalar(select(LoginSession).where(
        LoginSession.token_hash == _hash(token), LoginSession.expires_at > _now()))
    if not found:
        raise HTTPException(401, "Please log in")
    if _now() - found.last_used > timedelta(days=1):
        found.last_used = _now()
        found.expires_at = _now() + timedelta(days=settings.session_days)
        db.commit()
        set_cookie(response, token)
    return found
