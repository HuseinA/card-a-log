from fastapi import APIRouter, Depends, HTTPException, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import expenses, images, items
from app.config import settings, today
from app.database import get_db
from app.models import Copy, Item, ItemImage
from app.schemas import ChangeIn, CopyDates, ImageEdit, ItemEdit, ItemIn, PurchaseIn, ReplaceIn

router = APIRouter(tags=["items"])


def full(db: Session, item_id: int) -> dict:
    """Read the item again and show it with its chain."""
    db.expire_all()
    item = items.find(db, item_id)
    day = today()
    return {**items.show(item, day), "chain": items.show_chain(db, item, day)}


@router.get("/items")
def list_all(db: Session = Depends(get_db)):
    day = today()
    return [items.show(i, day) for i in db.scalars(select(Item).order_by(Item.id.desc()).options(*items.LOAD))]


@router.get("/items/{item_id}")
def get_one(item_id: int, db: Session = Depends(get_db)):
    return full(db, item_id)


@router.post("/items", status_code=201)
def create(data: ItemIn, db: Session = Depends(get_db)):
    return full(db, items.create(db, data).id)


@router.patch("/items/{item_id}")
def edit(item_id: int, data: ItemEdit, db: Session = Depends(get_db)):
    items.edit(db, items.find(db, item_id), data)
    return full(db, item_id)


@router.delete("/items/{item_id}", status_code=204)
def delete(item_id: int, db: Session = Depends(get_db)):
    item = items.find(db, item_id)
    files = [i.filename for i in item.images]
    db.delete(item)
    items.drop_unused_labels(db)
    db.commit()
    for name in files:
        images.remove(name)


# --- buying, replacing and changing ---

@router.post("/items/{item_id}/purchases", status_code=201)
def buy_more(item_id: int, data: PurchaseIn, db: Session = Depends(get_db)):
    item = items.find(db, item_id)
    items.buy(item, data)
    items.make_sure_one_is_used(item)
    db.commit()
    return full(db, item_id)


@router.put("/items/{item_id}/purchase")
def edit_purchase(item_id: int, data: PurchaseIn, db: Session = Depends(get_db)):
    items.edit_last_purchase(items.find(db, item_id), data)
    db.commit()
    return full(db, item_id)


@router.post("/items/{item_id}/purchase/copy-again")
def copy_again(item_id: int, db: Session = Depends(get_db)):
    """Take the date and price from the expense once more."""
    item = items.find(db, item_id)
    pieces = items.last_purchase(item)
    if not pieces or not pieces[0].expense_id:
        raise HTTPException(409, "This item isn't linked to an expense")
    try:
        expense = expenses.get(pieces[0].expense_id)
    except expenses.Unavailable as error:
        raise HTTPException(503, str(error))
    if not expense:
        raise HTTPException(404, "That expense no longer exists. Your copy of the date and price is kept.")
    items.edit_last_purchase(item, PurchaseIn(
        expense_id=expense["id"], buy_date=expense["date"], price=int(expense["price"]), quantity=len(pieces),
        warranty_months=pieces[0].warranty_months))
    db.commit()
    return full(db, item_id)


@router.post("/items/{item_id}/replace")
def replace(item_id: int, data: ReplaceIn, db: Session = Depends(get_db)):
    items.replace(db, items.find(db, item_id), data.on, data.purchase)
    return full(db, item_id)


@router.post("/items/{item_id}/change")
def change(item_id: int, data: ChangeIn, db: Session = Depends(get_db)):
    items.change(db, items.find(db, item_id), data.on, data.to_id, data.new_name)
    return full(db, item_id)


@router.delete("/items/{item_id}/change")
def undo_change(item_id: int, db: Session = Depends(get_db)):
    items.undo_change(db, items.find(db, item_id))
    return full(db, item_id)


@router.patch("/copies/{copy_id}")
def edit_dates(copy_id: int, data: CopyDates, db: Session = Depends(get_db)):
    copy = db.get(Copy, copy_id)
    if not copy:
        raise HTTPException(404, "Not found")
    items.set_dates(db, copy, data.start_date, data.end_date)
    return full(db, copy.item_id)


# --- images ---

def find_image(db: Session, image_id: int) -> ItemImage:
    found = db.get(ItemImage, image_id)
    if not found:
        raise HTTPException(404, "Image not found")
    return found


@router.post("/items/{item_id}/images", status_code=201)
def add_images(item_id: int, files: list[UploadFile], db: Session = Depends(get_db)):
    item = items.find(db, item_id)
    if len(files) > 10:
        raise HTTPException(422, "Add up to 10 images at a time")
    saved = []
    try:
        for file in files:
            saved.append(images.save(file.file.read(settings.max_image_mb * 1024 * 1024 + 1)))
        place = max((i.position for i in item.images), default=-1) + 1
        for n, name in enumerate(saved):
            item.images.append(ItemImage(filename=name, position=place + n, is_main=place + n == 0 or not item.images,
                                         ratio=images.ratio(name)))
        db.commit()
    except Exception as error:
        for name in saved:
            images.remove(name)
        if isinstance(error, images.BadImage):
            raise HTTPException(422, str(error))
        raise
    return full(db, item_id)


@router.patch("/images/{image_id}")
def edit_image(image_id: int, data: ImageEdit, db: Session = Depends(get_db)):
    image = find_image(db, image_id)
    if data.caption is not None:
        image.caption = data.caption
    for part in ("zoom", "x", "y"):
        if (value := getattr(data, part)) is not None:
            setattr(image, part, value)
    if data.is_main:
        for other in image.item.images:
            other.is_main = False
        db.flush()   # only one image can be the main one
        image.is_main = True
    db.commit()
    return full(db, image.item_id)


@router.delete("/images/{image_id}")
def delete_image(image_id: int, db: Session = Depends(get_db)):
    image = find_image(db, image_id)
    item_id, name, was_main = image.item_id, image.filename, image.is_main
    db.delete(image)
    db.flush()
    if was_main:
        first = db.scalar(select(ItemImage).where(ItemImage.item_id == item_id).order_by(ItemImage.position, ItemImage.id))
        if first:
            first.is_main = True
    db.commit()
    images.remove(name)
    return full(db, item_id)


@router.get("/images/{image_id}/{size}")
def get_image(image_id: int, size: str, db: Session = Depends(get_db)):
    file = images.path(find_image(db, image_id).filename, size) if size in images.SIZES else None
    if not file or not file.is_file():
        raise HTTPException(404, "Image not found")
    # A file never changes, so the browser can keep it. "private" keeps it out of shared caches.
    return FileResponse(file, media_type="image/webp", headers={"Cache-Control": "private, max-age=31536000, immutable"})
