from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import expenses
from app.config import today
from app.database import get_db
from app.models import Copy, Setting
from app.schemas import SettingsEdit

router = APIRouter(tags=["settings"])
DEFAULTS = {"hidden_categories": [], "colour_mode": "dark", "colour_code": "#123a2d"}


def read(db: Session) -> dict:
    saved = db.get(Setting, "choices")
    return {**DEFAULTS, **(saved.value if saved else {})}


@router.get("/settings")
def get_settings(db: Session = Depends(get_db)):
    try:
        categories, search = expenses.categories(), True
    except expenses.Unavailable:
        categories, search = [], False
    return {**read(db), "today": today(), "expense_search": search, "expense_categories": categories}


@router.patch("/settings")
def edit_settings(data: SettingsEdit, db: Session = Depends(get_db)):
    db.merge(Setting(key="choices", value={**read(db), **data.model_dump(exclude_unset=True)}))
    db.commit()
    return get_settings(db)


@router.get("/expenses")
def search_expenses(q: str = "", db: Session = Depends(get_db)):
    try:
        found = expenses.search(q[:100], read(db)["hidden_categories"])
    except expenses.Unavailable as error:
        return {"available": False, "reason": str(error), "expenses": []}
    used = set(db.scalars(select(Copy.expense_id).where(Copy.expense_id.in_([e["id"] for e in found]))))
    return {"available": True, "reason": None,
            "expenses": [{**e, "price": int(e["price"]), "already_added": e["id"] in used} for e in found]}
