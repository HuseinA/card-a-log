// How a photo lies on a card. Zoom 1 just fills the card; below that, some of the card stays empty.
// x and y say which part shows: 0 is the left or top of the photo, 1 the right or bottom.

export const CARD = 63 / 88;
export const MAX_ZOOM = 5;

/** The zoom at which the whole photo fits on the card. */
export const smallestZoom = (ratio) => Math.min(ratio / CARD, CARD / ratio);

/** Place and size, as parts of the card: 1 is the full width or height. */
export function box({ ratio, zoom, x, y }) {
  const width = zoom * Math.max(1, ratio / CARD);
  const height = zoom * Math.max(1, CARD / ratio);
  return { width, height, left: (1 - width) * x, top: (1 - height) * y };
}

const between = (low, value, high) => Math.min(high, Math.max(low, value));

/** From an edge back to x or y. When the photo is exactly as wide as the card there is nothing to choose. */
const share = (edge, size, old) => (Math.abs(1 - size) < 0.0001 ? old : between(0, edge / (1 - size), 1));

export function move(photo, dx, dy) {
  const now = box(photo);
  return { zoom: photo.zoom, x: share(now.left + dx, now.width, photo.x), y: share(now.top + dy, now.height, photo.y) };
}

/** Zoom while the point (px, py) of the card stays on the same part of the photo. */
export function zoomTo(photo, wanted, px = 0.5, py = 0.5) {
  const zoom = between(smallestZoom(photo.ratio), wanted, MAX_ZOOM);
  const now = box(photo);
  const next = box({ ...photo, zoom });
  return {
    zoom,
    x: share(px - ((px - now.left) / now.width) * next.width, next.width, photo.x),
    y: share(py - ((py - now.top) / now.height) * next.height, next.height, photo.y),
  };
}
