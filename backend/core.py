"""Shared database, user and authentication pieces used by every backend module."""

import hashlib
import os
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import Depends, Header, HTTPException
from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, create_engine
from sqlalchemy.orm import DeclarativeBase, Session, mapped_column, sessionmaker


DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./shilposhikha.db")
DEMO_MODE = os.getenv("SHILPO_DEMO_MODE", "false").lower() == "true"
if DATABASE_URL.startswith("sqlite"):
    engine_options = {"connect_args": {"check_same_thread": False}}
elif DATABASE_URL.startswith("mysql"):
    # Bangla text needs 4-byte UTF-8 on the connection as well as in the tables (see init_db).
    engine_options = {"connect_args": {"charset": "utf8mb4"}}
else:
    engine_options = {}
engine = create_engine(DATABASE_URL, pool_pre_ping=True, **engine_options)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "users"

    id = mapped_column(Integer, primary_key=True)
    name = mapped_column(String(120), nullable=False)
    email = mapped_column(String(190), unique=True, index=True, nullable=False)
    password_hash = mapped_column(String(256), nullable=False)
    role = mapped_column(String(24), nullable=False)
    phone = mapped_column(String(40), default="")
    location = mapped_column(String(120), default="")
    verified = mapped_column(Boolean, default=False, nullable=False)


class UserSession(Base):
    __tablename__ = "user_sessions"

    id = mapped_column(Integer, primary_key=True)
    user_id = mapped_column(ForeignKey("users.id"), nullable=False)
    token_hash = mapped_column(String(64), unique=True, index=True, nullable=False)
    expires_at = mapped_column(DateTime, nullable=False)


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 240000)
    return f"{salt}${digest.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        salt, expected = stored_hash.split("$", 1)
    except ValueError:
        return False
    actual = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 240000).hex()
    return secrets.compare_digest(actual, expected)


def issue_session(db: Session, user: User) -> str:
    token = secrets.token_urlsafe(32)
    token_hash = hashlib.sha256(token.encode()).hexdigest()
    expires_at = utc_now() + timedelta(days=30)
    db.add(UserSession(user_id=user.id, token_hash=token_hash, expires_at=expires_at))
    db.commit()
    return token


def resolve_user(db: Session, authorization: str | None, x_user_id: int | None, demo_mode: bool = DEMO_MODE) -> User:
    if authorization:
        scheme, _, token = authorization.partition(" ")
        if scheme.lower() != "bearer" or not token:
            raise HTTPException(status_code=401, detail="A valid bearer token is required.")
        token_hash = hashlib.sha256(token.encode()).hexdigest()
        session = db.query(UserSession).filter_by(token_hash=token_hash).first()
        if not session:
            raise HTTPException(status_code=401, detail="Session is invalid or expired.")
        expires_at = session.expires_at
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if expires_at <= utc_now():
            db.delete(session)
            db.commit()
            raise HTTPException(status_code=401, detail="Session is invalid or expired.")
        user = db.get(User, session.user_id)
        if user:
            return user
        raise HTTPException(status_code=401, detail="Session user no longer exists.")
    if demo_mode and x_user_id is not None:
        user = db.get(User, x_user_id)
        if user:
            return user
    raise HTTPException(status_code=401, detail="Sign in to continue.")


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def user_payload(user: User) -> dict:
    return {
        "id": user.id,
        "name": user.name,
        "email": user.email,
        "role": user.role,
        "phone": user.phone,
        "location": user.location,
        "verified": user.verified,
    }


def current_user(
    authorization: str | None = Header(default=None),
    x_user_id: int | None = Header(default=None, alias="X-User-Id"),
    db: Session = Depends(get_db),
) -> User:
    return resolve_user(db, authorization, x_user_id)


def admin_user(user: User = Depends(current_user)) -> User:
    if user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin approval is required.")
    return user
