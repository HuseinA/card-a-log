// The colour theme. For your own colour, the text is chosen so it is always readable on it.

const PARTS = ["mat", "mat2", "line", "ink", "dim", "sun", "on", "lk", "sh"];
const WHITE = "#ffffff", BLACK = "#000000", SOFT_BLACK = "#111113", READABLE = 4.6;

export function readCode(text) {
  let code = text.trim().replace(/^#?/, "#").toLowerCase();
  if (/^#[0-9a-f]{3}$/.test(code)) code = "#" + [...code.slice(1)].map((c) => c + c).join("");
  return /^#[0-9a-f]{6}$/.test(code) ? code : null;
}

const parts = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

export const mix = (from, to, amount) =>
  "#" + parts(from).map((v, i) => Math.round(v + (parts(to)[i] - v) * amount).toString(16).padStart(2, "0")).join("");

function brightness(hex) {
  const [r, g, b] = parts(hex).map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [light, dark] = [brightness(a), brightness(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

export function ownTheme(code) {
  const isDark = contrast(code, WHITE) >= READABLE;
  const ink = isDark ? WHITE : contrast(code, SOFT_BLACK) >= READABLE ? SOFT_BLACK : BLACK;
  let strength = 0.7;
  while (strength < 1 && contrast(mix(code, ink, strength), code) < READABLE) strength += 0.05;
  let link = code;
  for (let step = 0.05; contrast(link, WHITE) < READABLE; step += 0.05) link = mix(link, BLACK, step);
  return {
    scheme: isDark ? "dark" : "light",
    mat: code, ink, lk: link,
    mat2: mix(code, isDark ? BLACK : WHITE, isDark ? 0.22 : 0.45),
    line: mix(code, ink, 0.28),
    dim: strength < 1 ? mix(code, ink, strength) : ink,
    sun: isDark ? "#ffd34d" : "#1d1c22",
    on: isDark ? "#24200f" : WHITE,
    sh: mix(code, BLACK, 0.6),
  };
}

export function paint({ colour_mode: mode, colour_code: code }) {
  const root = document.documentElement;
  const own = mode === "custom" ? ownTheme(code) : null;
  root.dataset.c = mode;
  for (const part of PARTS) own ? root.style.setProperty(`--${part}`, own[part]) : root.style.removeProperty(`--${part}`);
  root.style.colorScheme = own ? own.scheme : "";
  try {
    localStorage.setItem("card-colour", JSON.stringify({ colour_mode: mode, colour_code: code }));
  } catch {
    // Private windows may refuse. The server still remembers the choice.
  }
}

/** Before the server answers, use the colour this browser saw last. */
export function paintRemembered() {
  let last = null;
  try {
    last = JSON.parse(localStorage.getItem("card-colour"));
  } catch {
    // Nothing saved
  }
  const code = readCode(String(last?.colour_code ?? ""));
  paint(code && ["light", "dark", "custom"].includes(last.colour_mode) ? last : { colour_mode: "dark", colour_code: "#123a2d" });
}
