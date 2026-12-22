"""What can be done with items and their copies."""
from datetime import date

from fastapi import HTTPException
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session, selectinload

from app import recycle
from app.config import today
from app.models import Collection, Copy, Item, ItemImage, Label, item_labels
from app.schemas import ItemEdit, ItemIn, PurchaseIn

LOAD = (selectinload(Item.copies), selectinload(Item.images), selectinload(Item.labels))


def find(db: Session, item_id: int) -> Item:
    item = db.scalar(select(Item).where(Item.id == item_id).options(*LOAD))
    if not item:
        raise HTTPException(404, "Item not found")
    return item


def need_collection(db: Session, collection_id: int):
    if not db.get(Collection, collection_id):
        raise HTTPException(422, "Choose a collection")


# --- labels ---

def set_labels(db: Session, item: Item, names: list[str]):
    known = {l.name.lower(): l for l in db.scalars(select(Label).where(func.lower(Label.name).in_([n.lower() for n in names])))}
    item.labels = [known.get(n.lower()) or Label(name=n) for n in names]


def drop_unused_labels(db: Session):
    db.flush()
    db.execute(delete(Label).where(Label.id.not_in(select(item_labels.c.label_id))))


# --- buying ---

def buy(item: Item, purchase: PurchaseIn) -> list[Copy]:
    """One row for each piece in the pack."""
    new = [Copy(expense_id=purchase.expense_id, buy_date=purchase.buy_date, price=price,
                warranty_months=purchase.warranty_months)
           for price in recycle.split_price(purchase.price, purchase.quantity)]
    item.copies.extend(new)
    return new


def last_purchase(item: Item) -> list[Copy]:
    """The pieces that were bought together, most recently."""
    last = recycle.newest(item.copies)
    return [c for c in item.copies if last and (c.buy_date, c.expense_id) == (last.buy_date, last.expense_id)]


def edit_last_purchase(item: Item, purchase: PurchaseIn):
    pieces = last_purchase(item)
    if purchase.buy_date and any(c.end_date and c.end_date < purchase.buy_date for c in pieces):
        raise HTTPException(409, "The buy date is after one of these was already finished")
    too_many = len(pieces) - purchase.quantity
    unused = [c for c in pieces if not c.start_date]
    if too_many > len(unused):
        raise HTTPException(409, f"{len(pieces) - len(unused)} of these are already used, so the quantity can't be lower")
    for copy in unused[len(unused) - too_many:] if too_many > 0 else []:
        item.copies.remove(copy)
        pieces.remove(copy)
    for _ in range(-too_many):
        copy = Copy()
        item.copies.append(copy)
        pieces.append(copy)
    for copy, price in zip(pieces, recycle.split_price(purchase.price, len(pieces))):
        if copy.start_date and copy.start_date == copy.buy_date and purchase.buy_date:
            copy.start_date = purchase.buy_date   # it was used from the day it was bought
        copy.expense_id, copy.buy_date = purchase.expense_id, purchase.buy_date
        copy.price, copy.warranty_months = price, purchase.warranty_months


# --- recycle ---

def make_sure_one_is_used(item: Item):
    """Recycle needs a copy in use. Start with the oldest."""
    if item.recycle != "off" and item.copies and not any(c.start_date for c in item.copies):
        first = recycle.spares(item.copies)[0]
        first.start_date = first.buy_date or today()


def create(db: Session, data: ItemIn) -> Item:
    need_collection(db, data.collection_id)
    item = Item(**data.model_dump(exclude={"labels", "purchase"}))
    db.add(item)
    set_labels(db, item, data.labels)
    buy(item, data.purchase)
    make_sure_one_is_used(item)
    db.commit()
    return find(db, item.id)


def edit(db: Session, item: Item, data: ItemEdit):
    changes = data.model_dump(exclude_unset=True)
    if "collection_id" in changes:
        need_collection(db, changes["collection_id"])
    if "labels" in changes:
        set_labels(db, item, changes.pop("labels"))
    for key, value in changes.items():
        setattr(item, key, value)
    make_sure_one_is_used(item)
    drop_unused_labels(db)
    db.commit()


def _finish(item: Item, on: date) -> Copy:
    copy = recycle.in_use(item.copies)
    if not copy:
        raise HTTPException(409, "No copy of this item is in use")
    if on < copy.start_date:
        raise HTTPException(422, "The date is before you started using it")
    copy.end_date = on
    return copy


def replace(db: Session, item: Item, on: date, purchase: PurchaseIn | None):
    """The same thing again: finish this one and start a spare or a new one."""
    _finish(item, on)
    db.flush()   # finish first, as only one copy can be in use
    waiting = recycle.spares(item.copies)
    if purchase:
        purchase.buy_date = purchase.buy_date or on
        waiting = buy(item, purchase)
    if not waiting:
        raise HTTPException(409, "There is no spare. Add what you bought.")
    waiting[0].start_date = on
    db.commit()


def change(db: Session, item: Item, on: date, to_id: int | None, new_name: str | None):
    """A different thing: finish this one and link it to the next item."""
    if bool(to_id) == bool(new_name):
        raise HTTPException(422, "Choose an item, or give the name of a new one")
    copy = _finish(item, on)
    if new_name:
        new = Item(name=new_name, collection_id=item.collection_id, recycle=item.recycle,
                   lifespan_days=item.lifespan_days, lifespan_years=item.lifespan_years, labels=list(item.labels),
                   copies=[Copy(buy_date=on, start_date=on)])
        db.add(new)
        db.flush()
        to_id = new.id
    else:
        links = changes(db)
        if not db.get(Item, to_id):
            raise HTTPException(422, "Choose an item that exists")
        if to_id in chain(item.id, links):
            raise HTTPException(409, "That item is already in this chain")
        if to_id in links.values():
            raise HTTPException(409, "That item already replaces another one")
    copy.changed_to_id = to_id
    db.commit()


def undo_change(db: Session, item: Item):
    done = recycle.finished(item.copies)
    if recycle.in_use(item.copies) or not done:
        raise HTTPException(409, "This item wasn't changed")
    done[-1].end_date = done[-1].changed_to_id = None
    db.commit()


def set_dates(db: Session, copy: Copy, start: date | None, end: date | None):
    if end and not start:
        raise HTTPException(422, "An end date needs a start date")
    if start and end and end < start:
        raise HTTPException(422, "The end date is before the start date")
    if start and not end and any(c.id != copy.id and c.start_date and not c.end_date for c in copy.item.copies):
        raise HTTPException(409, "Another one is in use. Finish that one first.")
    copy.start_date, copy.end_date = start, end
    if not end:
        copy.changed_to_id = None
    db.commit()


# --- chains: earbuds A > earbuds B > earbuds C ---

def changes(db: Session) -> dict[int, int]:
    rows = db.execute(select(Copy.item_id, Copy.changed_to_id).where(Copy.changed_to_id.is_not(None)))
    return {a: b for a, b in rows}


def chain(item_id: int, links: dict[int, int]) -> list[int]:
    before = {b: a for a, b in links.items()}
    ids = [item_id]
    while (previous := before.get(ids[0])) and previous not in ids:
        ids.insert(0, previous)
    while (following := links.get(ids[-1])) and following not in ids:
        ids.append(following)
    return ids


# --- what the browser gets ---

def show_image(i: ItemImage) -> dict:
    return {"id": i.id, "is_main": i.is_main, "caption": i.caption, "ratio": i.ratio, "zoom": i.zoom, "x": i.x, "y": i.y}


def show(item: Item, day: date) -> dict:
    pieces = last_purchase(item)
    first = pieces[0] if pieces else None
    prices = [c.price for c in pieces]
    until = (recycle.add_months(first.buy_date, first.warranty_months)
             if first and first.buy_date and first.warranty_months else None)
    main = next((i for i in item.images if i.is_main), None)
    return {
        "id": item.id, "name": item.name, "collection_id": item.collection_id, "note": item.note,
        "values": item.values, "labels": [l.name for l in item.labels],
        "recycle": item.recycle, "lifespan_days": item.lifespan_days,
        "lifespan_years": float(item.lifespan_years) if item.lifespan_years else None,
        "main_image": main.id if main else None,
        "images": [show_image(i) for i in item.images],
        "owned": sum(1 for c in item.copies if not c.end_date),
        "purchase": first and {
            "expense_id": first.expense_id, "buy_date": first.buy_date, "quantity": len(pieces),
            "price": None if None in prices else sum(prices),
            "warranty_months": first.warranty_months, "warranty_until": until,
            "warranty_days_left": (until - day).days if until else None},
        "history": [{"id": c.id, "start_date": c.start_date, "end_date": c.end_date,
                     "days": max(0, ((c.end_date or day) - c.start_date).days)}
                    for c in sorted((c for c in item.copies if c.start_date), key=lambda c: (c.start_date, c.id))],
        "info": recycle.describe(item, day),
    }


def show_chain(db: Session, item: Item, day: date) -> list[dict]:
    ids = chain(item.id, changes(db))
    if len(ids) < 2:
        return []
    found = {i.id: i for i in db.scalars(select(Item).where(Item.id.in_(ids)).options(*LOAD))}
    steps = []
    for one in (found[i] for i in ids):
        started = sorted((c for c in one.copies if c.start_date), key=lambda c: c.start_date)
        ended = bool(started) and not recycle.in_use(one.copies)
        first = started[0] if started else recycle.newest(one.copies)
        start = first and (first.buy_date or first.start_date)
        end = max(c.end_date for c in started) if ended else day
        steps.append({"id": one.id, "name": one.name, "collection_id": one.collection_id,
                      "image": next((show_image(i) for i in one.images if i.is_main), None), "ended": ended,
                      "used": recycle.months_between(start, end) if start else None})
    return steps
