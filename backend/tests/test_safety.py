import io

import psycopg
import pytest
from fastapi.routing import APIRoute
from PIL import Image
from sqlalchemy import text

import main
from app import expenses, images
from app.config import settings
from app.database import engine
from tests.conftest import CODE

PUBLIC = {("POST", "/api/auth/login"), ("POST", "/api/auth/logout"), ("GET", "/api/health")}


def picture(size=(900, 600), kind="JPEG", **more):
    out = io.BytesIO()
    Image.new("RGB", size, "#c23e1b").save(out, kind, **more)
    return out.getvalue()


def upload(me, item, *files):
    return me.post(f"/api/items/{item['id']}/images", files=[("files", (f"{i}.jpg", f)) for i, f in enumerate(files)])


# --- login ---

def test_every_api_route_needs_a_login(visitor):
    urls = [("GET", "/items"), ("POST", "/items"), ("GET", "/items/1"), ("PATCH", "/items/1"), ("DELETE", "/items/1"),
            ("POST", "/items/1/purchases"), ("PUT", "/items/1/purchase"), ("POST", "/items/1/purchase/copy-again"),
            ("POST", "/items/1/replace"), ("POST", "/items/1/change"), ("DELETE", "/items/1/change"), ("PATCH", "/copies/1"),
            ("POST", "/items/1/images"), ("PATCH", "/images/1"), ("DELETE", "/images/1"), ("GET", "/images/1/full"),
            ("GET", "/collections"), ("POST", "/collections"), ("PATCH", "/collections/1"), ("DELETE", "/collections/1"),
            ("GET", "/settings"), ("PATCH", "/settings"), ("GET", "/expenses"), ("POST", "/auth/code")]
    for method, url in urls:
        assert visitor.request(method, f"/api{url}").status_code == 401, (method, url)
    # A route added later must be added to the list above too
    assert sum(len(r.methods) for router in main.LOCKED for r in router.routes if isinstance(r, APIRoute)) == len(urls)


def test_public_routes(visitor):
    assert visitor.get("/api/health").json() == {"status": "ok"}
    assert visitor.get("/api/nothing").status_code == 404
    assert visitor.get("/openapi.json").status_code == 404 and visitor.get("/docs").status_code == 404


def test_cookie_is_safe_and_only_a_hash_is_stored(visitor):
    cookie = visitor.post("/api/auth/login", json={"code": CODE}).headers["set-cookie"]
    assert all(word in cookie for word in ("HttpOnly", "Secure", "SameSite=lax", "Path=/api"))
    with engine.connect() as db:
        stored = db.execute(text("SELECT token_hash FROM sessions")).scalar() + str(db.execute(text("SELECT value FROM settings")).all())
    assert visitor.cookies["card_session"] not in stored and CODE not in stored


def test_logout_ends_the_session(me):
    token = me.cookies["card_session"]
    me.post("/api/auth/logout")
    assert me.get("/api/items", headers={"cookie": f"card_session={token}"}).status_code == 401


def test_wrong_codes_are_blocked_even_with_a_faked_address(visitor):
    for i in range(10):
        assert visitor.post("/api/auth/login", json={"code": "wrong"}, headers={"x-real-ip": f"1.1.1.{i}"}).status_code == 401
    assert visitor.post("/api/auth/login", json={"code": CODE}).status_code == 429


def test_change_code_logs_out_other_devices(me):
    other = me.cookies["card_session"]
    me.cookies.clear()
    me.post("/api/auth/login", json={"code": CODE})
    def change(current, new):
        return me.post("/api/auth/code", json={"current": current, "new": new}).status_code
    assert change("wrong", "a-new-long-code") == 422 and change(CODE, "short") == 422
    assert change(CODE, "a-new-long-code") == 204 and me.get("/api/items").status_code == 200
    me.cookies.clear()
    assert me.get("/api/items", headers={"cookie": f"card_session={other}"}).status_code == 401
    assert me.post("/api/auth/login", json={"code": CODE}).status_code == 401
    assert me.post("/api/auth/login", json={"code": "a-new-long-code"}).status_code == 204


# --- expenses ---

def test_search_shows_only_my_expenses_and_hides_categories(me, add):
    def names(q=""):
        return [e["item"] for e in me.get("/api/expenses", params={"q": q}).json()["expenses"]]
    assert names("keyboard") == ["Keywell keyboard"]
    assert "Fried rice" in names()
    me.patch("/api/settings", json={"hidden_categories": ["Food"]})
    assert "Fried rice" not in names()
    assert names("100%") == names("n_t") == ["100% cotton_towel"], "% and _ are ordinary letters"
    add("Board", {"expense_id": 1})
    assert me.get("/api/expenses", params={"q": "keywell"}).json()["expenses"][0]["already_added"]


def test_copy_again_takes_the_corrected_expense(me, add):
    item = add("Brush", {"expense_id": 3, "buy_date": "2026-01-01", "price": 1, "quantity": 3})
    done = me.post(f"/api/items/{item['id']}/purchase/copy-again").json()["purchase"]
    assert (done["buy_date"], done["price"], done["quantity"]) == ("2026-05-02", 100000, 3)
    gone = add("Gone", {"expense_id": 4, "price": 7})   # belongs to someone else, so it can't be seen
    assert me.post(f"/api/items/{gone['id']}/purchase/copy-again").status_code == 404
    assert me.get(f"/api/items/{gone['id']}").json()["purchase"]["price"] == 7


@pytest.mark.parametrize("sql", [
    "UPDATE card_expenses SET price = 0", "DELETE FROM card_expenses", "INSERT INTO expenses VALUES (9)",
    "UPDATE expenses SET price = 0", "DROP VIEW card_expenses", "SELECT * FROM expenses", "SELECT * FROM owners"])
def test_card_can_never_change_an_expense_or_see_more(sql):
    """Even when the read-only connection setting is switched off."""
    with psycopg.connect(settings.expense_database_url) as db:
        with pytest.raises(psycopg.Error) as error:
            db.execute(sql)
        assert error.value.sqlstate in ("42501", "55000")   # not allowed, or a view that can't be changed


def test_our_own_connection_is_read_only():
    with expenses.engine.connect() as db:
        assert db.execute(text("SHOW default_transaction_read_only")).scalar() == "on"


def test_works_without_the_expense_database(me, add, monkeypatch):
    monkeypatch.setattr(expenses, "engine", None)
    assert me.get("/api/expenses").json()["available"] is False
    assert me.get("/api/settings").json()["expense_search"] is False
    item = add("Board", {"expense_id": 1, "price": 5})
    assert me.post(f"/api/items/{item['id']}/purchase/copy-again").status_code == 503


# --- images ---

def test_images(me, add):
    item = add()
    exif = Image.Exif()
    exif[0x8825] = {1: "S", 2: (6.0, 12.0, 0.0)}   # a GPS location
    exif[0x0112] = 6                                # turned a quarter
    first = upload(me, item, picture(exif=exif), picture(kind="PNG")).json()["images"]
    assert [i["is_main"] for i in first] == [True, False]
    got = me.get(f"/api/images/{first[0]['id']}/full")
    opened = Image.open(io.BytesIO(got.content))
    assert opened.format == "WEBP" and opened.size == (600, 900) and not opened.getexif()
    assert max(Image.open(io.BytesIO(me.get(f"/api/images/{first[0]['id']}/card").content)).size) == 720
    assert "private" in got.headers["cache-control"]
    assert me.patch(f"/api/images/{first[1]['id']}", json={"is_main": True}).json()["main_image"] == first[1]["id"]
    assert me.delete(f"/api/images/{first[1]['id']}").json()["main_image"] == first[0]["id"]


def test_choose_which_part_of_a_photo_shows(me, add):
    photo = upload(me, add(), picture((900, 600))).json()["images"][0]
    assert (photo["ratio"], photo["zoom"], photo["x"], photo["y"]) == (1.5, 1, 0.5, 0.5)
    url = f"/api/images/{photo['id']}"
    after = me.patch(url, json={"zoom": 1.75, "x": 0, "y": 1}).json()["images"][0]
    assert (after["zoom"], after["x"], after["y"], after["is_main"]) == (1.75, 0, 1, True)
    for bad in ({"zoom": 0}, {"zoom": 99}, {"x": -0.1}, {"y": 1.1}, {"zoom": "NaN"}):
        assert me.patch(url, json=bad).status_code == 422, bad


def test_photos_from_the_first_version_are_updated(me, add):
    from alembic import command
    from alembic.config import Config
    item = add()
    before = upload(me, item, picture((900, 600)), picture((600, 900))).json()["images"]
    with engine.connect() as db:
        names = db.execute(text("SELECT filename FROM item_images ORDER BY id")).scalars().all()
    for name in names:   # as version 0.1.0 left them
        images.path(name, "small").parent.mkdir(exist_ok=True)
        images.path(name, "card").rename(images.path(name, "small"))
    engine.dispose()
    command.downgrade(Config("alembic.ini"), "0001")
    command.upgrade(Config("alembic.ini"), "head")
    engine.dispose()
    assert me.get(f"/api/items/{item['id']}").json()["images"] == before
    assert me.get(f"/api/images/{before[0]['id']}/card").status_code == 200
    assert not images.path(names[0], "small").exists()


def test_files_go_when_the_item_goes(me, add):
    item = add()
    upload(me, item, picture())
    folder = images.path("x").parent
    assert len(list(folder.iterdir())) >= 1
    before = len(list(folder.iterdir()))
    me.delete(f"/api/items/{item['id']}")
    assert len(list(folder.iterdir())) == before - 1


def test_bad_images_are_refused_and_nothing_is_kept(me, add):
    item = add()
    folder = images.path("x").parent
    folder.mkdir(parents=True, exist_ok=True)
    before = len(list(folder.iterdir()))
    for bad in (b"<svg onload=alert(1)>", b"", picture()[:300], picture((9000, 9000), "PNG")):
        assert upload(me, item, picture(), bad).status_code == 422
    assert len(list(folder.iterdir())) == before and me.get(f"/api/items/{item['id']}").json()["images"] == []


def test_huge_requests_are_refused_early(visitor):
    big = {"content-length": str(2 * 1024 * 1024)}
    assert visitor.post("/api/auth/login", content=b"x", headers=big).status_code == 413
    assert visitor.post("/api/items/1/images", content=b"x", headers=big).status_code == 413, "uploads need a cookie"


# --- pages ---

def test_pages_and_files(visitor, tmp_path, monkeypatch):
    (tmp_path / "dist" / "assets").mkdir(parents=True)
    (tmp_path / "secret.txt").write_text("secret")
    (tmp_path / "dist" / "index.html").write_text("<p>app")
    (tmp_path / "dist" / "assets" / "a.js").write_text("1")
    monkeypatch.setattr(settings, "frontend_dir", str(tmp_path / "dist"))
    page = visitor.get("/items/5")
    assert page.text == "<p>app" and "frame-ancestors 'none'" in page.headers["content-security-policy"]
    assert "immutable" in visitor.get("/assets/a.js").headers["cache-control"]
    assert visitor.get("/assets/missing.js").status_code == 404
    for sneaky in ("/%2e%2e/secret.txt", "/..%2fsecret.txt", "/assets/..%2f..%2fsecret.txt"):
        assert "secret" not in visitor.get(sneaky).text


def test_search_lists_every_purchase_with_the_same_name(me):
    from tests.conftest import NAME, admin
    with admin(f"{NAME}_expenses") as db:
        db.execute("INSERT INTO expenses SELECT 100 + n, 'Shampoo', 1000 + n, 3, DATE '2025-01-01' + n, 1 FROM generate_series(1, 90) n")
    found = me.get("/api/expenses", params={"q": "shampoo"}).json()["expenses"]
    assert len(found) == 90 and found[0]["date"] > found[-1]["date"], "all of them, newest first"


# --- two devices saving at the same moment ---

def together(*calls):
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(len(calls)) as pool:
        return [f.result().status_code for f in [pool.submit(call) for call in calls]]


def test_saves_at_the_same_moment_do_not_collide(me, add):
    a, b = add("A"), add("B")
    for n in range(12):
        got = together(*[lambda i=i, k=k: me.patch(f"/api/items/{i['id']}", json={"labels": [f"new {n}", f"{k}"]})
                         for i in (a, b) for k in range(3)])
        assert got == [200] * 6, got
        got = together(lambda: me.patch("/api/settings", json={"hidden_categories": [f"{n}"]}),
                       lambda: me.patch("/api/settings", json={"colour_mode": "light" if n % 2 else "dark"}))
        saved = me.get("/api/settings").json()
        assert got == [200, 200] and (saved["hidden_categories"], saved["colour_mode"]) == ([f"{n}"], "light" if n % 2 else "dark")


def test_replacing_twice_at_the_same_moment_uses_one_spare_each(me, add):
    item = add("Brush", {"buy_date": "2026-05-04", "quantity": 3}, recycle="simple")
    url = f"/api/items/{item['id']}"
    got = together(*[lambda: me.post(f"{url}/replace", json={"on": "2026-08-01"})] * 4)
    assert sorted(got) == [200, 200, 409, 409] and me.get(url).json()["info"]["spare"] == 0
