// Turns the numbers and dates from the server into words. The sums are done on the server.

export const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

export const showDate = (day) =>
  day
    ? new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).replace("Sept", "Sep")
    : "No date";

export const rupiah = (n) => (n == null ? "No price" : `Rp ${n.toLocaleString("en-US")}`);

export const showSpan = ([months, days]) =>
  [months && plural(months, "month"), (days || !months) && plural(days, "day")].filter(Boolean).join(" ");

/** "19 months over", "34 days left" */
export function timeLeft(info) {
  if (info.changed_on) return "Changed";
  if (info.days_left == null) return info.mode === "full" ? "Set lifespan" : "Still learning";
  if (info.days_left === 0) return "Replace today";
  const [months] = info.time_left;
  const amount = info.mode === "full" && months >= 2 ? plural(months, "month") : plural(Math.abs(info.days_left), "day");
  return `${amount} ${info.days_left < 0 ? "over" : "left"}`;
}

export function tone(info) {
  if (info.changed_on || info.percent == null) return "var(--pd)";
  if (info.percent >= 100) return "var(--late)";
  return info.percent >= 80 ? "var(--warn)" : "var(--ok)";
}

/** The photo that shows on the card, if there is one. */
export const mainImage = (item) => item.images?.find((i) => i.is_main);

export const isFoil = (item) => /foil|ultra/i.test(item.values.Rarity || "");

/** Labels in use, the most common first: [["Keyboard", 3], ...] */
export function countLabels(items) {
  const count = {};
  for (const item of items) for (const label of item.labels) count[label] = (count[label] || 0) + 1;
  return Object.entries(count).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

export const NO_FILTER = { recycleOnly: false, labels: [], words: "" };
export const isSearching = ({ words }) => words.trim() !== "";

/** How many items are past their time, and how many come close. */
export function countDue(items) {
  const used = items.map((i) => (i.info && !i.info.changed_on ? i.info.percent : 0));
  return { late: used.filter((p) => p >= 100).length, soon: used.filter((p) => p >= 80 && p < 100).length };
}

export function filterItems(items, { recycleOnly, labels, words }) {
  const wanted = words.trim().toLowerCase();
  return items.filter(
    (item) =>
      (!recycleOnly || item.recycle !== "off") &&
      (!labels.length || item.labels.some((l) => labels.includes(l))) &&
      (!wanted || [item.name, ...item.labels, ...Object.values(item.values)].join(" ").toLowerCase().includes(wanted))
  );
}
