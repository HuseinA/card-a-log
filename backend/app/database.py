from fastapi import Depends, Request
from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import settings


def driver(url: str) -> str:
    """Accept the usual postgresql:// address and use the psycopg driver."""
    return url.replace("postgresql://", "postgresql+psycopg://", 1)


engine = create_engine(driver(settings.database_url), pool_pre_ping=True)
SessionLocal = sessionmaker(engine, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def get_db():
    with SessionLocal() as db:
        yield db


def one_change_at_a_time(request: Request, db: Session = Depends(get_db)):
    """Two devices can save at the same moment. The second waits until the first is saved."""
    if request.method != "GET":
        db.execute(text("select pg_advisory_xact_lock(1)"))
