import assert from "node:assert/strict";
import test from "node:test";
import { CARD, box, move, smallestZoom, zoomTo } from "./crop.js";
import { contrast, ownTheme, readCode } from "./colour.js";
import { countDue, countLabels, filterItems, isSearching, NO_FILTER, showDate, showSpan, timeLeft } from "./words.js";

test("text is readable on any colour", () => {
  for (let r = 0; r < 256; r += 15) for (let g = 0; g < 256; g += 15) for (let b = 0; b < 256; b += 15) {
    const code = "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
    const t = ownTheme(code);
    for (const [text, on] of [["ink", "mat"], ["dim", "mat"], ["ink", "mat2"], ["dim", "mat2"], ["on", "sun"]])
      assert.ok(contrast(t[text], t[on]) >= 4.5, `${code}: ${text} on ${on}`);
    assert.ok(contrast(t.lk, "#ffffff") >= 4.5, `${code}: links`);
  }
});

test("colour codes", () => {
  assert.equal(readCode(" 123A2D "), "#123a2d");
  assert.equal(readCode("#abc"), "#aabbcc");
  assert.equal(readCode("red"), null);
});

test("words", () => {
  assert.equal(showSpan([19, 8]), "19 months 8 days");
  assert.equal(showSpan([0, 0]), "0 days");
  assert.equal(showDate("2026-01-01"), "1 Jan 2026");
  assert.equal(showDate("2026-09-30"), "30 Sep 2026");
  assert.equal(timeLeft({ mode: "full", days_left: -587, time_left: [19, 8] }), "19 months over");
  assert.equal(timeLeft({ mode: "simple", days_left: 1, time_left: [0, 1] }), "1 day left");
});

test("filters", () => {
  const items = [
    { name: "Board", collection_id: 1, labels: ["Keyboard"], values: { Brand: "Keywell" }, recycle: "off" },
    { name: "Mouse", collection_id: 1, labels: ["Mouse", "Wireless"], values: {}, recycle: "full" },
    { name: "Shoe", collection_id: 2, labels: [], values: {}, recycle: "simple" },
  ];
  const names = (f) => filterItems(items, { collection: 0, recycleOnly: false, labels: [], words: "", ...f }).map((i) => i.name);
  assert.deepEqual(names({ collection: 1, labels: ["Keyboard"] }), ["Board"]);
  assert.deepEqual(names({ labels: ["Keyboard", "Mouse"] }), ["Board", "Mouse"]);
  assert.deepEqual(names({ recycleOnly: true }), ["Mouse", "Shoe"]);
  assert.deepEqual(names({ words: "keyWELL" }), ["Board"]);
  assert.deepEqual(countLabels(items)[0], ["Keyboard", 1]);
});

test("a photo on the card", () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);
  for (const ratio of [0.4, CARD, 1, 1.5, 16 / 9, 5]) {
    const photo = { ratio, zoom: 1, x: 0.5, y: 0.5 };
    const fill = box(photo);
    near(Math.min(fill.width, fill.height), 1);
    near((fill.width * CARD) / fill.height, ratio); // never stretched
    const all = box({ ...photo, zoom: smallestZoom(ratio) });
    near(Math.max(all.width, all.height), 1);

    // the point under the finger stays there while zooming
    const big = { ...photo, ...zoomTo(photo, 3, 0.3, 0.6) }, after = box(big);
    near((0.3 - fill.left) / fill.width, (0.3 - after.left) / after.width);
    near((0.6 - fill.top) / fill.height, (0.6 - after.top) / after.height);

    // dragging follows the finger, and stops at the edge of the photo
    near(box({ ...big, ...move(big, 0.1, -0.1) }).left, after.left + 0.1);
    const far = box({ ...big, ...move(big, 99, -99) });
    near(far.left, 0);
    near(far.top + far.height, 1);
    assert.equal(zoomTo(photo, 0).zoom, smallestZoom(ratio));
  }
});

test("decks count what is overdue and due soon", () => {
  const used = (percent, changed_on = null) => ({ info: { percent, changed_on } });
  assert.deepEqual(countDue([used(100), used(140), used(80), used(99), used(79), used(null), used(120, "2026-01-01"), { info: null }]), { late: 2, soon: 2 });
  assert.equal(isSearching(NO_FILTER), false);
  assert.equal(isSearching({ ...NO_FILTER, words: "  " }), false);
  assert.equal(isSearching({ ...NO_FILTER, words: "fox" }), true);
});
