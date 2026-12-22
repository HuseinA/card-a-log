import { useEffect, useRef, useState } from "react";
import { MAX_ZOOM, move, smallestZoom, zoomTo } from "../crop.js";
import Card from "./Card.jsx";

const STEPS = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.02], ArrowDown: [0, 0.02] };

/** Drag the photo on the card itself. Zoom with the wheel, two fingers or the slider. */
export default function PhotoEditor({ item, image, onSave, onClose }) {
  const [crop, setCrop] = useState({ zoom: image.zoom, x: image.x, y: image.y });
  const [busy, setBusy] = useState(false);
  const card = useRef(null);
  const fingers = useRef(new Map());
  const change = (work) => setCrop((now) => work({ ...image, ...now }));

  /** Where on the card, from 0 to 1. */
  function place(event) {
    const edge = card.current.getBoundingClientRect();
    return [(event.clientX - edge.left) / edge.width, (event.clientY - edge.top) / edge.height];
  }

  useEffect(() => {
    const element = card.current;
    function wheel(event) {
      event.preventDefault(); // not the page
      const point = place(event);
      const pixels = event.deltaY * (event.deltaMode === 1 ? 33 : 1);
      setCrop((now) => zoomTo({ ...image, ...now }, now.zoom * Math.exp(-pixels * 0.0015), ...point));
    }
    element.addEventListener("wheel", wheel, { passive: false });
    element.focus({ preventScroll: true });
    return () => element.removeEventListener("wheel", wheel);
  }, [image]);

  function down(event) {
    card.current.setPointerCapture(event.pointerId);
    fingers.current.set(event.pointerId, place(event));
  }
  function drag(event) {
    const all = fingers.current;
    if (!all.has(event.pointerId)) return;
    const before = [...all.values()];
    all.set(event.pointerId, place(event));
    const after = [...all.values()];
    const middle = (points) => [0, 1].map((i) => points.reduce((sum, p) => sum + p[i], 0) / points.length);
    const [from, to] = [middle(before), middle(after)];
    const gap = ([a, b]) => Math.hypot(a[0] - b[0], (a[1] - b[1]) / (63 / 88));
    change((photo) => {
      const next = all.size === 2 && gap(before) > 0.02 ? zoomTo(photo, (photo.zoom * gap(after)) / gap(before), ...from) : photo;
      return move({ ...photo, ...next }, to[0] - from[0], to[1] - from[1]);
    });
  }
  const up = (event) => fingers.current.delete(event.pointerId);
  function key(event) {
    if (STEPS[event.key]) {
      event.preventDefault();
      change((photo) => move(photo, ...STEPS[event.key]));
    } else if (event.key === "Escape") onClose();
  }

  async function save() {
    setBusy(true);
    const saved = await onSave(Object.fromEntries(Object.entries(crop).map(([k, v]) => [k, Number(v.toFixed(4))])));
    setBusy(false);
    if (saved) onClose();
  }

  // Each step on the slider makes the photo larger by the same share
  const low = Math.log2(smallestZoom(image.ratio)), high = Math.log2(MAX_ZOOM);
  const zoomBy = (times) => change((photo) => zoomTo(photo, photo.zoom * times));

  return (
    <div className="adjust">
      <Card item={item} big image={{ ...image, ...crop }} cardRef={card}
        edit={{ onPointerDown: down, onPointerMove: drag, onPointerUp: up, onPointerCancel: up, onKeyDown: key, tabIndex: 0, role: "group", "aria-label": "Photo position. Move it with the arrow keys." }} />
      <p className="mut">Drag the photo to move it</p>
      <div className="zoom">
        <button className="btn q" aria-label="Zoom out" onClick={() => zoomBy(1 / 1.15)}>−</button>
        <input type="range" aria-label="Zoom" min={low} max={high} step="any" value={Math.log2(crop.zoom)} aria-valuetext={`${Math.round(crop.zoom * 100)}%`}
          onChange={(e) => change((photo) => zoomTo(photo, 2 ** Number(e.target.value)))} />
        <button className="btn q" aria-label="Zoom in" onClick={() => zoomBy(1.15)}>+</button>
      </div>
      <div className="picks">
        <button className="link" onClick={() => setCrop({ zoom: 1, x: 0.5, y: 0.5 })}>Fill the card</button>
        <button className="link" onClick={() => setCrop({ zoom: smallestZoom(image.ratio), x: 0.5, y: 0.34 })}>Whole photo</button>
      </div>
      <div className="acts">
        <button className="btn" disabled={busy} onClick={save}>Save position</button>
        <button className="btn q" onClick={onClose}>Cancel</button>
      </div>
    </div>
  );
}
