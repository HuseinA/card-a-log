def test_labels_ignore_capitals_and_unused_ones_go(me, add):
    a = add("One", labels=["Keyboard", "keyboard", "Wireless"])
    b = add("Two", labels=["KEYBOARD"])
    assert a["labels"] == ["Keyboard", "Wireless"] and b["labels"] == ["Keyboard"]
    me.patch(f"/api/items/{a['id']}", json={"labels": []})
    assert add("Three", labels=["wireless"])["labels"] == ["wireless"]


def test_chain_shows_the_same_from_every_item(me, add):
    a = add("A", {"buy_date": "2021-03-31"}, recycle="full", lifespan_years=2)
    b = add("B", {"buy_date": "2023-08-28"}, recycle="full", lifespan_years=2)
    me.post(f"/api/items/{a['id']}/change", json={"on": "2023-08-28", "to_id": b["id"]})
    c = me.post(f"/api/items/{b['id']}/change", json={"on": "2024-11-17", "new_name": "C"}).json()["chain"][-1]
    for one in (a, b, c):
        assert [s["name"] for s in me.get(f"/api/items/{one['id']}").json()["chain"]] == ["A", "B", "C"]


def test_change_refuses_loops_and_second_parents(me, add):
    a, b, c = (add(n, {"buy_date": "2024-01-01"}, recycle="full", lifespan_years=2)["id"] for n in "ABC")
    def change(one, **to):
        return me.post(f"/api/items/{one}/change", json={"on": "2025-01-01", **to}).status_code
    assert change(a, to_id=a) == 409
    assert change(a, to_id=b) == 200
    assert change(b, to_id=a) == 409
    assert change(c, to_id=b) == 409
    assert change(c) == 422
    assert change(c, to_id=999) == 422
    assert me.get(f"/api/items/{c}").json()["info"]["changed_on"] is None


def test_undo_change(me, add):
    a = add("A", {"buy_date": "2024-01-01"}, recycle="full", lifespan_years=2)["id"]
    assert me.delete(f"/api/items/{a}/change").status_code == 409
    me.post(f"/api/items/{a}/change", json={"on": "2025-01-01", "new_name": "B"})
    back = me.delete(f"/api/items/{a}/change").json()
    assert back["info"]["changed_on"] is None and back["chain"] == []


def test_deleting_the_next_item_keeps_the_old_one(me, add):
    a = add("A", {"buy_date": "2024-01-01"}, recycle="full", lifespan_years=2)["id"]
    b = me.post(f"/api/items/{a}/change", json={"on": "2025-01-01", "new_name": "B"}).json()["chain"][1]["id"]
    assert me.delete(f"/api/items/{b}").status_code == 204
    left = me.get(f"/api/items/{a}").json()
    assert left["info"]["changed_on"] == "2025-01-01" and left["info"]["changed_to_id"] is None


def test_dates_must_make_sense(me, add):
    item = add("Brush", {"buy_date": "2026-05-04", "quantity": 2}, recycle="simple")
    url = f"/api/items/{item['id']}"
    assert me.post(f"{url}/replace", json={"on": "2026-05-01"}).status_code == 422
    item = me.post(f"{url}/replace", json={"on": "2026-08-01"}).json()
    old, new = item["history"]
    def dates(copy, start, end):
        return me.patch(f"/api/copies/{copy['id']}", json={"start_date": start, "end_date": end}).status_code
    assert dates(old, "2026-05-04", "2026-05-01") == 422
    assert dates(old, None, "2026-05-01") == 422
    assert dates(old, "2026-05-04", None) == 409, "two can't be in use"
    assert dates(new, None, None) == 200 and dates(old, "2026-05-04", None) == 200, "a wrong Replace can be taken back"
    assert me.get(url).json()["info"]["spare"] == 1


def test_edit_the_last_purchase(me, add):
    item = add("Brush", {"buy_date": "2026-05-04", "price": 60000, "quantity": 4}, recycle="simple")
    url = f"/api/items/{item['id']}"
    me.post(f"{url}/replace", json={"on": "2026-08-01"})
    assert me.put(f"{url}/purchase", json={"buy_date": "2026-05-04", "quantity": 1}).status_code == 409
    done = me.put(f"{url}/purchase", json={"buy_date": "2026-05-04", "price": 50000, "quantity": 3, "warranty_months": 6}).json()
    assert done["purchase"]["price"] == 50000 and done["purchase"]["quantity"] == 3 and done["info"]["spare"] == 1
    assert done["purchase"]["warranty_until"] == "2026-11-04"


def test_trading_cards_count_copies(add):
    item = add("Ember Fox", {"quantity": 3}, values={"Brand": "First Flame"})
    assert item["owned"] == 3 and item["info"] is None and item["history"] == []


def test_collections(me, add):
    add("One")
    assert me.post("/api/collections", json={"name": "PC"}).status_code == 409
    assert me.delete(f"/api/collections/{me.pc}").status_code == 409
    new = me.post("/api/collections", json={"name": "Toys"}).json()
    assert new["colour"].startswith("#") and me.delete(f"/api/collections/{new['id']}").status_code == 204
    assert me.patch(f"/api/collections/{me.pc}", json={"colour": "red"}).status_code == 422


def test_bad_input_is_refused(me):
    def make(**more):
        return me.post("/api/items", json={"name": "X", "collection_id": me.pc, **more}).status_code
    assert make(name="  ") == 422 and make(collection_id=99) == 422 and make(recycle="maybe") == 422
    assert make(purchase={"price": -1}) == 422 and make(purchase={"quantity": 0}) == 422 and make(surprise=1) == 422
    assert me.get("/api/items").json() == []


def test_a_changed_item_with_a_spare_left_counts_as_ended(me, add):
    a = add("A", {"buy_date": "2024-01-01", "quantity": 2}, recycle="simple")["id"]
    first = me.post(f"/api/items/{a}/change", json={"on": "2025-01-01", "new_name": "B"}).json()["chain"][0]
    assert first["ended"] and first["used"] == [12, 0]
