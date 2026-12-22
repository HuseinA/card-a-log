import re
from datetime import date
from typing import Annotated, Literal, Optional

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, StringConstraints


def _colour(value: str) -> str:
    if not re.fullmatch(r"#[0-9a-fA-F]{6}", value):
        raise ValueError("Use a colour code like #123a2d")
    return value.lower()


def _labels(names: list[str]) -> list[str]:
    seen = {}
    for name in names:
        seen.setdefault(name.lower(), name)
    return list(seen.values())


Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
ShortName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
LabelName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=40)]
Labels = Annotated[list[LabelName], Field(max_length=30), AfterValidator(_labels)]
Colour = Annotated[str, AfterValidator(_colour)]
Values = dict[ShortName, Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)]]
Note = Annotated[str, StringConstraints(max_length=5000)]
Price = Annotated[int, Field(ge=0, le=10**12)]
Quantity = Annotated[int, Field(ge=1, le=500)]
Months = Annotated[int, Field(ge=1, le=600)]
Days = Annotated[int, Field(ge=1, le=36500)]
Years = Annotated[float, Field(ge=0.5, le=50, multiple_of=0.5)]
Mode = Literal["off", "simple", "full"]


class Body(BaseModel):
    model_config = ConfigDict(extra="forbid")


class LoginIn(Body):
    code: str = Field(max_length=200)


class CodeIn(Body):
    current: str = Field(max_length=200)
    new: str = Field(max_length=200)


class CollectionIn(Body):
    name: ShortName
    description: Note = ""
    colour: Optional[Colour] = None
    fields: list[ShortName] = Field(default=[], max_length=20)


class CollectionEdit(Body):
    name: ShortName = None
    description: Note = None
    colour: Colour = None
    fields: list[ShortName] = Field(default=None, max_length=20)


class PurchaseIn(Body):
    """price is for the whole purchase, not for each piece."""
    expense_id: Optional[int] = None
    buy_date: Optional[date] = None
    price: Optional[Price] = None
    quantity: Quantity = 1
    warranty_months: Optional[Months] = None


class ItemIn(Body):
    name: Name
    collection_id: int
    note: Note = ""
    values: Values = {}
    labels: Labels = []
    recycle: Mode = "off"
    lifespan_days: Optional[Days] = None
    lifespan_years: Optional[Years] = None
    purchase: PurchaseIn = PurchaseIn()


class ItemEdit(Body):
    name: Name = None
    collection_id: int = None
    note: Note = None
    values: Values = None
    labels: Labels = None
    recycle: Mode = None
    lifespan_days: Optional[Days] = None
    lifespan_years: Optional[Years] = None


class ReplaceIn(Body):
    on: date
    purchase: Optional[PurchaseIn] = None   # needed when there is no spare


class ChangeIn(Body):
    on: date
    to_id: Optional[int] = None
    new_name: Optional[Name] = None


class CopyDates(Body):
    start_date: Optional[date]
    end_date: Optional[date]


class ImageEdit(Body):
    is_main: Literal[True] = None
    zoom: Annotated[float, Field(ge=0.02, le=8)] = None
    x: Annotated[float, Field(ge=0, le=1)] = None
    y: Annotated[float, Field(ge=0, le=1)] = None
    caption: Annotated[str, StringConstraints(max_length=200)] = None


class SettingsEdit(Body):
    hidden_categories: list[ShortName] = Field(default=None, max_length=200)
    colour_mode: Literal["light", "dark", "custom"] = None
    colour_code: Colour = None
