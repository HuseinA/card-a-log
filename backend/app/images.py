"""Checks, cleans and stores pictures as files."""
import io
import secrets
import warnings
from pathlib import Path

from PIL import Image, ImageOps

from app.config import settings

# "card" is wide enough for a landscape photo to fill a tall card and stay sharp
SIZES = {"full": (2000, 2000), "card": (1280, 720)}
Image.MAX_IMAGE_PIXELS = 60_000_000


class BadImage(Exception):
    pass


def path(filename: str, size: str = "full") -> Path:
    return Path(settings.image_dir) / size / filename


def save(data: bytes) -> str:
    """Save it in both sizes. Saving again drops hidden data such as the GPS location."""
    if len(data) > settings.max_image_mb * 1024 * 1024:
        raise BadImage(f"Images can be up to {settings.max_image_mb} MB")
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(io.BytesIO(data), formats=["JPEG", "PNG", "WEBP", "GIF"]) as opened:
                picture = ImageOps.exif_transpose(opened)   # keep phone photos upright
                has_alpha = picture.mode in ("RGBA", "LA", "PA") or "transparency" in picture.info
                picture = picture.convert("RGBA" if has_alpha else "RGB")
    except Exception as error:
        raise BadImage("This file isn't a JPEG, PNG, WebP or GIF image that can be opened") from error

    name = f"{secrets.token_hex(16)}.webp"
    for size, limit in SIZES.items():
        smaller = picture.copy()
        smaller.thumbnail(limit)
        clean = Image.new(smaller.mode, smaller.size)
        clean.paste(smaller)
        target = path(name, size)
        target.parent.mkdir(parents=True, exist_ok=True)
        clean.save(target, "WEBP", quality=84)
    return name


def ratio(filename: str) -> float:
    """Width divided by height."""
    with Image.open(path(filename)) as saved:
        return round(saved.width / saved.height, 4)


def make_card_size(filename: str) -> float | None:
    """Only for photos saved by version 0.1.0, which had a smaller size. Returns the ratio."""
    try:
        with Image.open(path(filename)) as saved:
            saved.thumbnail(SIZES["card"])
            target = path(filename, "card")
            target.parent.mkdir(parents=True, exist_ok=True)
            saved.save(target, "WEBP", quality=84)
        path(filename, "small").unlink(missing_ok=True)
        return ratio(filename)
    except OSError:
        return None


def remove(filename: str):
    for size in SIZES:
        path(filename, size).unlink(missing_ok=True)
