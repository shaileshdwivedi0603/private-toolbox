// Colour formats (HEX, RGB, HSL, HWB, OKLCH, CMYK) and WCAG contrast.
// Colours are { r, g, b } in 0-255 plus a (alpha) in 0-1.

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round = (v, digits = 0) => Number(v.toFixed(digits));

// "50%" of 255, "0.5" alpha, "120deg" / "0.5turn" hue
const channel = (s) => (s.endsWith("%") ? (parseFloat(s) / 100) * 255 : parseFloat(s));
const alpha = (s) => (s === undefined ? 1 : s.endsWith("%") ? parseFloat(s) / 100 : parseFloat(s));
function hue(s) {
  const v = parseFloat(s);
  if (s.endsWith("turn")) return v * 360;
  if (s.endsWith("rad")) return (v * 180) / Math.PI;
  if (s.endsWith("grad")) return v * 0.9;
  return v;
}

// rgb(1 2 3 / 50%) and rgb(1, 2, 3, .5) -> ["1", "2", "3", "50%"]
function args(text) {
  const inside = /^\w+\((.*)\)$/.exec(text)[1].trim();
  return inside.split(/\s*[,/]\s*|\s+/).filter(Boolean);
}

/** Parses #rgb, #rgba, #rrggbb, #rrggbbaa, rgb(), rgba(), hsl() and hsla(). Returns null if it can't. */
export function parseColor(input) {
  const text = String(input).trim().toLowerCase();
  let m = /^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(text);
  if (m) {
    let h = m[1];
    if (h.length <= 4) h = [...h].map((c) => c + c).join("");
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16),
      a: h.length === 8 ? round(parseInt(h.slice(6, 8), 16) / 255, 3) : 1 };
  }
  try {
    if (/^rgba?\(/.test(text)) {
      const [r, g, b, a] = args(text);
      const c = { r: channel(r), g: channel(g), b: channel(b), a: alpha(a) };
      if ([c.r, c.g, c.b, c.a].some((v) => !Number.isFinite(v))) return null;
      return { r: clamp(Math.round(c.r), 0, 255), g: clamp(Math.round(c.g), 0, 255), b: clamp(Math.round(c.b), 0, 255), a: clamp(c.a, 0, 1) };
    }
    if (/^hsla?\(/.test(text)) {
      const [h, s, l, a] = args(text);
      const c = hslToRgb(hue(h), parseFloat(s), parseFloat(l));
      const al = alpha(a);
      if ([c.r, c.g, c.b, al].some((v) => !Number.isFinite(v))) return null;
      return { ...c, a: clamp(al, 0, 1) };
    }
  } catch (e) { /* not a colour */ }
  return null;
}

export function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360; s = clamp(s, 0, 100) / 100; l = clamp(l, 0, 100) / 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return { r: Math.round(f(0) * 255), g: Math.round(f(8) * 255), b: Math.round(f(4) * 255) };
}

export function rgbToHsl({ r, g, b }) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  const l = (max + min) / 2;
  let h = 0, s = 0;
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1));
    h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
  }
  return { h: round(h), s: round(s * 100, 1), l: round(l * 100, 1) };
}

const hex2 = (n) => Math.round(n).toString(16).padStart(2, "0");
const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };

// OKLCH, the perceptual space CSS now supports (Björn Ottosson's OKLab)
export function rgbToOklch({ r, g, b }) {
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const Bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const C = Math.sqrt(A * A + Bb * Bb);
  const H = C < 1e-4 ? 0 : ((Math.atan2(Bb, A) * 180) / Math.PI + 360) % 360;
  return { l: round(L * 100, 2), c: round(C, 4), h: round(H, 1) };
}

/** Every format, as CSS strings ready to copy. */
export function formats(c) {
  const a = c.a < 1 ? round(c.a, 3) : null;
  const { h, s, l } = rgbToHsl(c);
  const ok = rgbToOklch(c);
  const max = Math.max(c.r, c.g, c.b) / 255, min = Math.min(c.r, c.g, c.b) / 255;
  const k = 1 - max;
  const cmyk = k === 1 ? [0, 0, 0, 100] : [c.r, c.g, c.b].map((v) => round(((1 - v / 255 - k) / (1 - k)) * 100)).concat(round(k * 100));
  const slashA = a === null ? "" : ` / ${a}`;
  return [
    ["HEX", `#${hex2(c.r)}${hex2(c.g)}${hex2(c.b)}${a === null ? "" : hex2(a * 255)}`],
    ["RGB", `rgb(${c.r} ${c.g} ${c.b}${slashA})`],
    ["RGB (legacy)", a === null ? `rgb(${c.r}, ${c.g}, ${c.b})` : `rgba(${c.r}, ${c.g}, ${c.b}, ${a})`],
    ["HSL", `hsl(${h} ${s}% ${l}%${slashA})`],
    ["HWB", `hwb(${h} ${round(min * 100, 1)}% ${round(k * 100, 1)}%${slashA})`],
    ["OKLCH", `oklch(${ok.l}% ${ok.c} ${ok.h}${slashA})`],
    ["CMYK (approximate)", `cmyk(${cmyk.join("%, ")}%)`],
  ];
}

export const toHex = (c) => `#${hex2(c.r)}${hex2(c.g)}${hex2(c.b)}`;

// A translucent colour as it appears over the background
export const over = (fg, bg) => (fg.a >= 1 ? fg : {
  r: Math.round(fg.r * fg.a + bg.r * (1 - fg.a)), g: Math.round(fg.g * fg.a + bg.g * (1 - fg.a)), b: Math.round(fg.b * fg.a + bg.b * (1 - fg.a)), a: 1,
});

export const luminance = ({ r, g, b }) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);

/** WCAG 2 contrast ratio, from 1 (none) to 21 (black on white). */
export function contrast(fg, bg) {
  const [a, b] = [luminance(over(fg, bg)), luminance(bg)];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

export const WCAG = [
  ["Normal text, AA", 4.5], ["Large text, AA", 3], ["Normal text, AAA", 7], ["Large text, AAA", 4.5], ["Icons and borders, AA", 3],
];

/** The nearest colour (same hue, lighter or darker) that reaches `target` contrast on bg, or null. */
export function readableVariant(fg, bg, target = 4.5) {
  if (contrast(fg, bg) >= target) return fg;
  const { h, s, l } = rgbToHsl(fg);
  for (let step = 1; step <= 100; step++) {
    for (const dir of [-1, 1]) {
      const nl = l + dir * step;
      if (nl < 0 || nl > 100) continue;
      const c = { ...hslToRgb(h, s, nl), a: 1 };
      if (contrast(c, bg) >= target) return c;
    }
  }
  return null;
}

/** Tints and shades: the colour mixed with white and with black in 10% steps. */
export function scale(c) {
  const mix = (t, w) => ({ r: Math.round(c.r + (t - c.r) * w), g: Math.round(c.g + (t - c.g) * w), b: Math.round(c.b + (t - c.b) * w), a: 1 });
  return [0.8, 0.6, 0.4, 0.2].map((w) => mix(255, w)).concat([{ ...c, a: 1 }], [0.2, 0.4, 0.6, 0.8].map((w) => mix(0, w)));
}
