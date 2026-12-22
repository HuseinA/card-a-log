"""Reads the expense database. It never writes to it.

The database user should only be allowed to read the card_expenses view (see
README). The connection is also opened read-only, as a second lock.
"""
from sqlalchemy import create_engine, text
from sqlalchemy.exc import SQLAlchemyError

from app.config import settings
from app.database import driver

VIEW = "card_expenses"

engine = create_engine(
    driver(settings.expense_database_url), pool_pre_ping=True, pool_size=2,
    connect_args={"connect_timeout": 3,
                  "options": "-c default_transaction_read_only=on -c statement_timeout=5000"},
) if settings.expense_database_url else None


class Unavailable(Exception):
    pass


def _read(sql: str, **values) -> list[dict]:
    if engine is None:
        raise Unavailable("No expense database is set")
    try:
        with engine.connect() as db:
            return [dict(row) for row in db.execute(text(sql), values).mappings()]
    except SQLAlchemyError as error:
        raise Unavailable("The expense database can't be reached") from error


def search(words: str, hidden: list[str], limit: int = 200) -> list[dict]:
    safe = words.strip().replace("\\", "\\\\").replace("%", r"\%").replace("_", r"\_")
    return _read(f"""
        SELECT id, item, price, date, category FROM {VIEW}
        WHERE item ILIKE :words AND NOT (category = ANY(:hidden))
        ORDER BY date DESC, id DESC LIMIT :limit
    """, words=f"%{safe}%", hidden=hidden, limit=limit)


def get(expense_id: int) -> dict | None:
    rows = _read(f"SELECT id, item, price, date, category FROM {VIEW} WHERE id = :id", id=expense_id)
    return rows[0] if rows else None


def categories() -> list[str]:
    return [row["category"] for row in _read(f"SELECT DISTINCT category FROM {VIEW} ORDER BY category")]
