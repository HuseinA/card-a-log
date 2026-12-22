"""When to replace a thing, and how much to save for it. No database here."""
from calendar import monthrange
from datetime import date
from decimal import ROUND_HALF_UP, Decimal
from fractions import Fraction


def add_months(day: date, months: int) -> date:
    """31 January + 1 month is the last day of February."""
    year, month = divmod(day.year * 12 + day.month - 1 + months, 12)
    return date(year, month + 1, min(day.day, monthrange(year, month + 1)[1]))


def months_between(start: date, end: date) -> tuple[int, int]:
    """Full calendar months and the days left over. The order of the dates doesn't matter."""
    if start > end:
        start, end = end, start
    months = (end.year - start.year) * 12 + end.month - start.month
    if add_months(start, months) > end:
        months -= 1
    return months, (end - add_months(start, months)).days


def _round(number) -> int:
    number = Fraction(number)
    exact = Decimal(number.numerator) / Decimal(number.denominator)
    return int(exact.quantize(Decimal(1), rounding=ROUND_HALF_UP))


def split_price(total: int | None, pieces: int) -> list[int | None]:
    """Share a price between the pieces of a pack, so that they add up again."""
    if total is None:
        return [None] * pieces
    each, extra = divmod(total, pieces)
    return [each + (1 if i < extra else 0) for i in range(pieces)]


def in_use(copies):
    return next((c for c in copies if c.start_date and not c.end_date), None)


def finished(copies):
    return sorted((c for c in copies if c.start_date and c.end_date), key=lambda c: (c.start_date, c.id))


def spares(copies):
    return sorted((c for c in copies if not c.start_date), key=lambda c: (c.buy_date or date.max, c.id))


def newest(copies):
    return max(copies, key=lambda c: (c.buy_date or date.min, c.id), default=None)


def average_days(copies) -> int | None:
    done = finished(copies)
    return _round(Fraction(sum((c.end_date - c.start_date).days for c in done), len(done))) if done else None


def describe(item, today: date) -> dict | None:
    """Everything the recycle graphic shows, or None when it is off."""
    if item.recycle == "off" or not item.copies:
        return None
    done = finished(item.copies)
    copy = in_use(item.copies) or (done[-1] if done else newest(item.copies))
    info = {"mode": item.recycle, "spare": len(spares(item.copies)), "average_days": average_days(item.copies),
            "life_days": None, "percent": None, "replace_date": None, "days_left": None, "time_left": None,
            "changed_on": None, "changed_to_id": None,
            "monthly_save": None, "saves": None, "enough": False}
    if item.recycle == "full":
        _full(item, copy, today, info)
    else:
        _simple(item, copy, today, info)
    if info["replace_date"]:
        info["days_left"] = (info["replace_date"] - today).days
        info["time_left"] = months_between(today, info["replace_date"])
    if info["life_days"]:
        info["percent"] = _round(Fraction(info["used_days"] * 100, info["life_days"]))
    return info


def _simple(item, copy, today, info):
    """Counts from the day it was first used, in days."""
    start = copy.start_date or today
    info["since"] = start
    info["used_days"] = max(0, ((copy.end_date or today) - start).days)
    info["life_days"] = item.lifespan_days or info["average_days"]
    if info["life_days"]:
        info["replace_date"] = date.fromordinal(start.toordinal() + info["life_days"])


def _full(item, copy, today, info):
    """Counts from the buy date, in years. Stops on the day it was changed for something else."""
    start = copy.buy_date or copy.start_date or today
    end = copy.end_date or today
    info["since"] = start
    info["used_days"] = max(0, (end - start).days)
    info["changed_on"], info["changed_to_id"] = copy.end_date, copy.changed_to_id
    months = int((item.lifespan_years or 0) * 12)
    if not months:
        return
    info["replace_date"] = add_months(start, months)
    info["life_days"] = (info["replace_date"] - start).days
    if copy.price is None:
        return
    # Saving stops at the price, or on the day it was changed
    saved_months = min(months, months_between(start, end)[0]) if end > start else 0
    info["monthly_save"] = _round(Fraction(int(copy.price), months))
    info["saves"] = _round(Fraction(int(copy.price) * saved_months, months))
    info["enough"] = saved_months >= months
