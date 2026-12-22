from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Collection, Item
from app.schemas import CollectionEdit, CollectionIn

router = APIRouter(prefix="/collections", tags=["collections"])
COLOURS = ["#235fc4", "#8a3b68", "#0b6d86", "#c23e1b", "#94600a", "#7440bd", "#46566e", "#14785a", "#a3295f", "#5b6420"]


def show(c: Collection) -> dict:
    return {"id": c.id, "name": c.name, "description": c.description, "colour": c.colour, "fields": c.fields}


def find(db: Session, collection_id: int) -> Collection:
    found = db.get(Collection, collection_id)
    if not found:
        raise HTTPException(404, "Collection not found")
    return found


def save(db: Session, collection: Collection) -> dict:
    db.add(collection)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "There is already a collection with that name")
    return show(collection)


@router.get("")
def list_all(db: Session = Depends(get_db)):
    return [show(c) for c in db.scalars(select(Collection).order_by(Collection.id))]


@router.post("", status_code=201)
def create(data: CollectionIn, db: Session = Depends(get_db)):
    count = db.scalar(select(func.count(Collection.id)))
    values = data.model_dump()
    values["colour"] = values["colour"] or COLOURS[count % len(COLOURS)]
    return save(db, Collection(**values))


@router.patch("/{collection_id}")
def edit(collection_id: int, data: CollectionEdit, db: Session = Depends(get_db)):
    collection = find(db, collection_id)
    for key, value in data.model_dump(exclude_unset=True).items():
        setattr(collection, key, value)
    return save(db, collection)


@router.delete("/{collection_id}", status_code=204)
def delete(collection_id: int, db: Session = Depends(get_db)):
    collection = find(db, collection_id)
    if db.scalar(select(func.count(Item.id)).where(Item.collection_id == collection_id)):
        raise HTTPException(409, "Move or delete its items first")
    db.delete(collection)
    db.commit()
