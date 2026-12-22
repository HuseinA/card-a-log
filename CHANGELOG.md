# Changelog

The version number is in `frontend/package.json`.

## Unreleased

### Added

- The library starts with a deck for each collection. Click a deck and its cards slide out, then switch decks from the small list at the top.
- Each deck shows how many items are overdue or due soon.

### Changed

- The header, with search and "Add item", stays still while scrolling. So does the list of small decks.
- Search looks through all decks and shows one row for each collection. Labels show only inside an open deck: they are its own, and they filter that deck.
- Each label has its own box on the card. The time left is no longer on the card: the recycle ring shows it.
- Settings shows the expense categories in two boxes, included and excluded. Click or drag a category to move it.
- "Add item" inside a deck selects that collection.
- Collections are made and edited in the library, so the Collections page is gone.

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
