# Changelog

The version number is in `frontend/package.json`.

## 0.1.1 - 2026-12-23

### Added

- View a photo in full by clicking it on the item page.
- Choose which part of a photo shows on the card: drag it, and zoom with the wheel, two fingers or the slider. Zoomed out, the whole photo shows on a blurred copy of itself.

### Changed

- Landscape photos are sharper on the card.
- The library, recycle and collections pages use the full width of a wide screen, with larger cards.

## 0.1.0 - 2026-12-23

First version.

### Added

- Library of cards with search, collections and labels. The photo fills the card, with the buy date, collection, name and labels on top.
- Your own fields for each collection, such as Size or Rarity.
- Many images per item, with one main image. Location data is removed from photos.
- Simple recycle: how long each one lasted, spares, and when the next one is due.
- Full recycle: price, lifespan, monthly saving, and what an item was changed to.
- Search in a separate expense database, read only, to copy the name, date and price.
- Light, dark, or your own colour code.
- Login with a code, and changing the code logs out other devices.
- Docker setup with made-up demo data.
