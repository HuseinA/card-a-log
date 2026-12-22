import assert from "node:assert/strict";
import test from "node:test";
import { contrast, ownTheme, readCode } from "./colour.js";
import { countLabels, filterItems, showDate, showSpan, timeLeft } from "./words.js";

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
