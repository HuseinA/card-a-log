"""Made-up items for trying the app. Used when DEMO=true and the database is empty."""
from datetime import date
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from app import images
from app.config import today
from app.models import Collection, Copy, Item, ItemImage, Label

MADE_ON = date(2026, 12, 23)   # dates below move along, so the demo never looks old
PICTURES = Path(__file__).parent / "demo_images"

COLLECTIONS = [
    ("PC", "#235fc4", ["Brand", "Serial number"]), ("Shoes", "#8a3b68", ["Brand", "Size", "Colour"]),
    ("Toys", "#0b6d86", ["Brand", "Condition"]), ("Daily use", "#c23e1b", ["Brand", "Size"]),
    ("Books", "#94600a", ["Author", "Language"]), ("Collectibles", "#7440bd", ["Set", "Number", "Rarity", "Condition"]),
]

# name, collection, labels, picture, values, purchases (date, price, pieces, warranty, expense), recycle, lifespan, used
ITEMS = [
    ("World atlas", "Books", ["Reference"], "atlas", {"Language": "Indonesian"}, [(None, None, 1, None, None)]),
    ("Moss Golem", "Collectibles", ["Trading card"], "golem",
     {"Set": "First Flame", "Number": "077 / 120", "Rarity": "Common", "Condition": "Good"}, [(None, None, 3, None, None)]),
    ("Wrist watch", "Daily use", ["Watch"], "watch", {"Brand": "Arunika"}, [("2024-11-02", 2350000, 1, 24, None)]),
    ("Race car", "Toys", ["Car"], "car", {"Brand": "Kilat", "Condition": "Boxed"}, [("2026-09-05", 140000, 1, None, None)]),
    ("Razor", "Daily use", ["Bathroom"], "razor", {"Brand": "Tajam"}, [("2026-10-01", 75000, 5, None, None)], "simple", 21,
     [("2026-10-05", "2026-10-27"), ("2026-10-27", "2026-11-16"), ("2026-11-16", "2026-12-05"), ("2026-12-05", None)]),
    ("Old earbuds", "PC", ["Audio", "Wireless"], "buds", {"Brand": "Sora"}, [("2021-08-10", 450000, 1, None, None)], "full", 3,
     [("2021-08-10", "2025-03-12")]),
    ("Headphones", "PC", ["Audio", "Wireless"], "headphones", {"Brand": "Sora", "Serial number": "SR-55210"},
     [("2025-03-12", 1890000, 1, 24, 3)], "full", 4, [("2025-03-12", None)]),
    ("Gaming mouse", "PC", ["Mouse"], "mouse", {"Brand": "Sora"}, [("2025-11-29", 455000, 1, 24, None)]),
    ("The Lantern Coast", "Books", ["Novel"], "novel", {"Author": "R. Sandara", "Language": "English"}, [("2026-01-20", 129000, 1, None, None)]),
    ("Canvas sneakers", "Shoes", ["Casual"], "sneaker", {"Brand": "Lintas", "Size": "42", "Colour": "Blue"}, [("2026-04-04", 520000, 1, None, None)]),
    ("Water filter", "Daily use", ["Kitchen"], "filter", {"Brand": "Bening"}, [("2026-06-08", 210000, 3, None, None)], "simple", None,
     [("2026-06-10", "2026-08-11"), ("2026-08-11", "2026-10-14"), ("2026-10-14", None)]),
    ("Tide Whale", "Collectibles", ["Trading card", "Foil"], "whale",
     {"Set": "Deep Water", "Number": "051 / 98", "Rarity": "Ultra rare", "Condition": "Mint"}, [("2026-10-03", 240000, 1, None, None)]),
    ("Compact keyboard", "PC", ["Keyboard"], "compact", {"Brand": "Keywell"}, [("2025-04-18", 690000, 1, None, None)]),
    ("Toothbrush", "Daily use", ["Bathroom"], "toothbrush", {"Brand": "Softline", "Size": "Medium"},
     [("2026-05-02", 60000, 4, None, None)], "simple", 90, [("2026-05-04", "2026-08-01"), ("2026-08-01", "2026-10-28"), ("2026-10-28", None)]),
    ("Tin robot", "Toys", ["Robot"], "robot", {"Condition": "Very good"}, [("2026-07-11", 265000, 1, None, None)]),
    ("Ember Fox", "Collectibles", ["Trading card", "Foil"], "fox",
     {"Set": "First Flame", "Number": "014 / 120", "Rarity": "Rare foil", "Condition": "Near mint"}, [("2026-08-17", 85000, 2, None, None)]),
    ("Running shoes", "Shoes", ["Running"], "shoe", {"Brand": "Lintas", "Size": "42", "Colour": "Orange"},
     [("2023-12-08", 980000, 1, None, None), ("2025-06-14", 1150000, 1, None, 2)], "full", 1.5, [("2023-12-08", "2025-06-14"), ("2025-06-14", None)]),
    ("Mechanical keyboard", "PC", ["Keyboard", "Wireless"], "keyboard", {"Brand": "Keywell", "Serial number": "KW75-20811"},
     [("2026-03-12", 1240000, 1, 12, 1)]),
]


def fill(db: Session):
    if db.scalar(select(Item.id).limit(1)) or db.scalar(select(Collection.id).limit(1)):
        return
    from app.recycle import split_price
    late = today() - MADE_ON

    def day(text):
        return date.fromisoformat(text) + late if text else None

    groups = {name: Collection(name=name, colour=colour, fields=fields) for name, colour, fields in COLLECTIONS}
    db.add_all(groups.values())
    db.flush()
    labels = {}
    made = {}
    for name, group, names, picture, values, purchases, *rest in ITEMS:
        mode, lifespan, used = rest or ("off", None, [])
        copies = [Copy(buy_date=day(bought), price=each, warranty_months=warranty, expense_id=expense)
                  for bought, price, pieces, warranty, expense in purchases for each in split_price(price, pieces)]
        for copy, (start, end) in zip(copies, used):
            copy.start_date, copy.end_date = day(start), day(end)
        item = made[name] = Item(
            name=name, collection_id=groups[group].id, values=values, recycle=mode, copies=copies,
            lifespan_days=lifespan if mode == "simple" else None, lifespan_years=lifespan if mode == "full" else None,
            labels=[labels.setdefault(n, Label(name=n)) for n in names])
        files = [f for f in (PICTURES / f"{picture}.webp", PICTURES / f"{picture}-close.webp") if f.is_file()]
        saved = [images.save(f.read_bytes()) for f in files]
        item.images = [ItemImage(filename=f, position=i, is_main=i == 0, ratio=images.ratio(f)) for i, f in enumerate(saved)]
        db.add(item)
        db.flush()
    made["Old earbuds"].copies[0].changed_to_id = made["Headphones"].id
    db.commit()
