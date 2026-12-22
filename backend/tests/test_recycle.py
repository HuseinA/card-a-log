from datetime import date

import pytest

from app.recycle import add_months, months_between, split_price

# name, years, bought, price, changed on; then used %, monthly save, saves, enough, replace date
ROWS = [
    ("First earbuds", 2, "2021-03-31", 639000, "2023-08-28", 121, 26625, 639000, True, "2023-03-31"),
    ("Old phone", 4, "2020-12-23", 5263500, "2024-08-23", 92, 109656, 4824875, False, "2024-12-23"),
    ("Headphones", 5, "2020-05-01", 1213900, None, 133, 20232, 1213900, True, "2025-05-01"),
    ("Keyboard", 5, "2020-05-15", 1587400, None, 132, 26457, 1587400, True, "2025-05-15"),
    ("Book set", 5, "2020-06-27", 374000, None, 130, 6233, 374000, True, "2025-06-27"),
    ("Second earbuds", 5, "2020-07-28", 2532200, "2025-07-28", 100, 42203, 2532200, True, "2025-07-28"),
    ("Third earbuds", 2, "2023-08-28", 492000, "2024-11-17", 61, 20500, 287000, False, "2025-08-28"),
    ("Desk chair", 5, "2020-08-31", 587000, None, 126, 9783, 587000, True, "2025-08-31"),
    ("Power bank", 5, "2020-09-02", 374500, None, 126, 6242, 374500, True, "2025-09-02"),
]


@pytest.mark.parametrize("name,years,bought,price,changed,used,monthly,saves,enough,replace", ROWS)
def test_full_matches_the_checked_table(me, add, name, years, bought, price, changed, used, monthly, saves, enough, replace):
    item = add(name, {"buy_date": bought, "price": price}, recycle="full", lifespan_years=years)
    if changed:
        item = me.post(f"/api/items/{item['id']}/change", json={"on": changed, "new_name": "Next"}).json()
    info = item["info"]
    assert (info["percent"], info["monthly_save"], info["saves"], info["enough"], info["replace_date"]) == \
        (used, monthly, saves, enough, replace)
    assert info["changed_on"] == changed


def test_time_left_uses_real_months(add):
    info = add("Keyboard", {"buy_date": "2020-05-15", "price": 1}, recycle="full", lifespan_years=5)["info"]
    assert info["time_left"] == [19, 8] and info["days_left"] < 0


def test_month_maths():
    assert add_months(date(2026, 1, 31), 1) == date(2026, 2, 28)
    assert add_months(date(2024, 2, 29), 12) == date(2025, 2, 28)
    assert months_between(date(2021, 3, 31), date(2023, 8, 28)) == (28, 28)
    assert months_between(date(2026, 12, 23), date(2026, 12, 23)) == (0, 0)


def test_pack_prices_add_up():
    assert split_price(100000, 3) == [33334, 33333, 33333]
    assert split_price(None, 2) == [None, None]


def test_simple_uses_spares_then_asks_for_more(me, add):
    item = add("Toothbrush", {"buy_date": "2026-05-04", "price": 100000, "quantity": 2}, recycle="simple", lifespan_days=90)
    assert item["info"]["spare"] == 1 and item["purchase"]["price"] == 100000
    url = f"/api/items/{item['id']}"
    item = me.post(f"{url}/replace", json={"on": "2026-08-01"}).json()
    assert item["info"]["spare"] == 0 and item["info"]["average_days"] == 89
    assert me.post(f"{url}/replace", json={"on": "2026-10-28"}).status_code == 409
    assert len(me.get(url).json()["history"]) == 2, "a refused replace changes nothing"
    item = me.post(f"{url}/replace", json={"on": "2026-10-28", "purchase": {"quantity": 4, "price": 60000}}).json()
    assert item["info"]["spare"] == 3 and item["info"]["days_left"] == 34 and item["info"]["percent"] == 62


def test_simple_without_lifespan_learns_from_the_average(me, add):
    item = add("Filter", {"buy_date": "2026-06-10", "quantity": 2}, recycle="simple")
    assert item["info"]["percent"] is None
    item = me.post(f"/api/items/{item['id']}/replace", json={"on": "2026-08-11"}).json()
    assert item["info"]["life_days"] == 62


def test_switching_modes_loses_nothing(me, add):
    item = add("Shoes", {"buy_date": "2025-06-14", "price": 1150000}, recycle="simple", lifespan_days=500)
    url = f"/api/items/{item['id']}"
    me.patch(url, json={"recycle": "full", "lifespan_years": 1.5})
    assert me.patch(url, json={"recycle": "off"}).json()["info"] is None
    again = me.patch(url, json={"recycle": "simple"}).json()
    assert again["lifespan_days"] == 500 and again["lifespan_years"] == 1.5 and len(again["history"]) == 1


def test_missing_price_or_lifespan(add):
    assert add("A", {"buy_date": "2026-01-01"}, recycle="full", lifespan_years=2)["info"]["saves"] is None
    assert add("B", {"buy_date": "2026-01-01", "price": 5}, recycle="full")["info"]["percent"] is None
    assert add("C", {}, recycle="full", lifespan_years=2)["info"]["percent"] == 0
