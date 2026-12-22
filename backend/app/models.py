from datetime import date, datetime
from decimal import Decimal
from typing import Optional

from sqlalchemy import BigInteger, CheckConstraint, Column, Float, DateTime, ForeignKey, Index, Numeric, String, Table, Text, func, text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

item_labels = Table(
    "item_labels", Base.metadata,
    Column("item_id", ForeignKey("items.id", ondelete="CASCADE"), primary_key=True),
    Column("label_id", ForeignKey("labels.id", ondelete="CASCADE"), primary_key=True),
)


class Collection(Base):
    """A broad group, such as PC or Shoes, with its own extra fields."""
    __tablename__ = "collections"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(80), unique=True)
    description: Mapped[str] = mapped_column(Text, default="", server_default="")
    colour: Mapped[str] = mapped_column(String(7))
    fields: Mapped[list] = mapped_column(JSONB, default=list, server_default="[]")


class Item(Base):
    """What a thing is. The real things are its copies."""
    __tablename__ = "items"
    __table_args__ = (CheckConstraint("recycle in ('off', 'simple', 'full')", name="recycle_mode"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    collection_id: Mapped[int] = mapped_column(ForeignKey("collections.id"), index=True)
    name: Mapped[str] = mapped_column(String(200))
    note: Mapped[str] = mapped_column(Text, default="", server_default="")
    values: Mapped[dict] = mapped_column(JSONB, default=dict, server_default="{}")
    recycle: Mapped[str] = mapped_column(String(6), default="off", server_default="off")
    # Kept apart so switching between simple and full loses nothing
    lifespan_days: Mapped[Optional[int]]
    lifespan_years: Mapped[Optional[Decimal]] = mapped_column(Numeric(4, 1))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    copies: Mapped[list["Copy"]] = relationship(
        back_populates="item", cascade="all, delete-orphan", foreign_keys="Copy.item_id", order_by="Copy.id")
    images: Mapped[list["ItemImage"]] = relationship(
        back_populates="item", cascade="all, delete-orphan", order_by="ItemImage.position, ItemImage.id")
    labels: Mapped[list["Label"]] = relationship(secondary=item_labels, order_by="Label.name")


class Copy(Base):
    """One physical thing. No start date: spare. No end date: in use. Both: finished."""
    __tablename__ = "copies"
    __table_args__ = (
        CheckConstraint("end_date is null or start_date is not null", name="end_needs_start"),
        CheckConstraint("end_date >= start_date", name="end_after_start"),
        CheckConstraint("changed_to_id <> item_id", name="not_changed_to_itself"),
        Index("one_copy_in_use", "item_id", unique=True,
              postgresql_where=text("start_date is not null and end_date is null")),
        Index("replaces_one_item", "changed_to_id", unique=True),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    item_id: Mapped[int] = mapped_column(ForeignKey("items.id", ondelete="CASCADE"), index=True)
    # A number in the other database, so it can't be a foreign key
    expense_id: Mapped[Optional[int]] = mapped_column(index=True)
    buy_date: Mapped[Optional[date]]
    price: Mapped[Optional[int]] = mapped_column(BigInteger)
    warranty_months: Mapped[Optional[int]]
    start_date: Mapped[Optional[date]]
    end_date: Mapped[Optional[date]]
    changed_to_id: Mapped[Optional[int]] = mapped_column(ForeignKey("items.id", ondelete="SET NULL"))

    item: Mapped[Item] = relationship(back_populates="copies", foreign_keys=[item_id])


class ItemImage(Base):
    __tablename__ = "item_images"
    __table_args__ = (Index("one_main_image", "item_id", unique=True, postgresql_where=text("is_main")),)

    id: Mapped[int] = mapped_column(primary_key=True)
    item_id: Mapped[int] = mapped_column(ForeignKey("items.id", ondelete="CASCADE"), index=True)
    filename: Mapped[str] = mapped_column(String(40), unique=True)
    position: Mapped[int] = mapped_column(default=0, server_default="0")
    is_main: Mapped[bool] = mapped_column(default=False, server_default="false")
    caption: Mapped[str] = mapped_column(String(200), default="", server_default="")
    # How it lies on the card. Zoom 1 just fills it. x and y go from 0 (left, top) to 1 (right, bottom).
    ratio: Mapped[float] = mapped_column(Float, default=1, server_default="1")   # width / height
    zoom: Mapped[float] = mapped_column(Float, default=1, server_default="1")
    x: Mapped[float] = mapped_column(Float, default=0.5, server_default="0.5")
    y: Mapped[float] = mapped_column(Float, default=0.5, server_default="0.5")

    item: Mapped[Item] = relationship(back_populates="images")


class Label(Base):
    __tablename__ = "labels"
    __table_args__ = (Index("label_name", text("lower(name)"), unique=True),)

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(40))


class LoginSession(Base):
    """One logged-in device. Only a hash of the cookie is stored."""
    __tablename__ = "sessions"

    id: Mapped[int] = mapped_column(primary_key=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    device: Mapped[Optional[str]] = mapped_column(String(200))
    last_used: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class Setting(Base):
    __tablename__ = "settings"

    key: Mapped[str] = mapped_column(String(40), primary_key=True)
    value: Mapped[dict] = mapped_column(JSONB)
