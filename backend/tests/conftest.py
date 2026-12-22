"""Needs an empty Postgres server; see README. Uses made-up data only."""
import os
import tempfile
from datetime import date

import psycopg
import pytest

SERVER = os.environ.get("TEST_SERVER", "postgresql://postgres:test@127.0.0.1:55432")
NAME = os.environ.get("TEST_NAME", "card_pytest")
ADDRESS = SERVER.split("@")[1]
CODE = "correct-horse-42"
os.environ.update(
    DATABASE_URL=f"{SERVER}/{NAME}", EXPENSE_DATABASE_URL=f"postgresql://{NAME}_reader:reader@{ADDRESS}/{NAME}_expenses",
    ACCESS_CODE=CODE, IMAGE_DIR=tempfile.mkdtemp(), FRONTEND_DIR=tempfile.mkdtemp(), COOKIE_SECURE="true",
    TRUST_PROXY="false", DEMO="false", TIMEZONE="UTC")

EXPENSES = f"""
CREATE TABLE owners (id int primary key, name text, code text);
CREATE TABLE categories (id int primary key, name text);
CREATE TABLE expenses (id int primary key, item text, price numeric(14,0), category_id int, date date, owner_id int);
INSERT INTO owners VALUES (1, 'Me', 'SECRET'), (2, 'Family', 'SECRET2');
INSERT INTO categories VALUES (1, 'Electronics'), (2, 'Food'), (3, 'Home');
INSERT INTO expenses VALUES
  (1, 'Keywell keyboard', 1240000, 1, '2026-03-12', 1), (2, 'Fried rice', 28000, 2, '2026-12-21', 1),
  (3, 'Toothbrush pack', 100000, 3, '2026-05-02', 1), (4, 'Family keyboard', 300000, 1, '2026-06-01', 2),
  (5, '100% cotton_towel', 90000, 3, '2026-07-01', 1);
CREATE VIEW card_expenses AS SELECT e.id, e.item, e.price, e.date, c.name AS category
  FROM expenses e JOIN categories c ON c.id = e.category_id WHERE e.owner_id = 1;
GRANT SELECT ON card_expenses TO {NAME}_reader;
"""


def admin(database="postgres"):
    return psycopg.connect(f"{SERVER}/{database}", autocommit=True)


with admin() as db:
    db.execute(f"DROP DATABASE IF EXISTS {NAME} WITH (FORCE)")
    db.execute(f"DROP DATABASE IF EXISTS {NAME}_expenses WITH (FORCE)")
    db.execute(f"DROP ROLE IF EXISTS {NAME}_reader")
    db.execute(f"CREATE ROLE {NAME}_reader LOGIN PASSWORD 'reader'")
    db.execute(f"CREATE DATABASE {NAME}")
    db.execute(f"CREATE DATABASE {NAME}_expenses")
with admin(f"{NAME}_expenses") as db:
    db.execute(EXPENSES)

from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import text

command.upgrade(Config("alembic.ini"), "head")

import main
from app import auth, config, items
from app.database import engine
from app.routers import items as item_routes
from app.routers import settings as setting_routes

TODAY = date(2026, 12, 23)


@pytest.fixture(autouse=True)
def clean(monkeypatch):
    with engine.begin() as db:
        db.execute(text("TRUNCATE collections, items, copies, item_images, labels, item_labels, sessions, settings RESTART IDENTITY"))
    auth._wrong.clear()
    for place in (config, items, item_routes, setting_routes):
        monkeypatch.setattr(place, "today", lambda: TODAY)


@pytest.fixture
def visitor():
    with TestClient(main.app, base_url="https://testserver") as client:
        yield client


@pytest.fixture
def me(visitor):
    assert visitor.post("/api/auth/login", json={"code": CODE}).status_code == 204
    visitor.pc = visitor.post("/api/collections", json={"name": "PC", "fields": ["Brand"]}).json()["id"]
    return visitor


@pytest.fixture
def add(me):
    def make(name="Thing", purchase=None, **more):
        answer = me.post("/api/items", json={"name": name, "collection_id": me.pc, "purchase": purchase or {}, **more})
        assert answer.status_code == 201, answer.text
        return answer.json()
    return make
