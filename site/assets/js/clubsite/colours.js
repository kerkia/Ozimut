// Club sites' builder: a club's colours read from its logo — the pixels counted by hue on a small canvas (transparent, grey,
// nearly white or black ones left out), the most present hue as the primary colour, the next one far enough as the accent
// (else the one sitekit/theme.js paletteFrom gives).

import { paletteFrom, rgbToHex, rgbToHsl, contrast } from "../sitekit/theme.js";

async function imageOf(src) {
  const url = src instanceof Blob ? URL.createObjectURL(src) : src;
  try {
    const im = new Image();
    im.crossOrigin = "anonymous";
    im.src = url;
    await im.decode();
    return im;
  } finally { if (src instanceof Blob) setTimeout(() => URL.revokeObjectURL(url), 1000); }
}

/** { primary, accent, warmth } from a logo (a File/Blob or an address); null when nothing colourful is in it. */
export async function fromLogo(src) {
  const im = await imageOf(src);
  const n = 72, k = Math.min(1, n / Math.max(im.width, im.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
  const g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(im, 0, 0, c.width, c.height);
  const px = g.getImageData(0, 0, c.width, c.height).data;
  const bins = new Map();
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 200) continue;
    const [h, s, l] = rgbToHsl(px[i], px[i + 1], px[i + 2]);
    if (s < 22 || l < 12 || l > 90) continue;
    const b = Math.round(h / 15) % 24;
    const x = bins.get(b) || { n: 0, r: 0, g: 0, b: 0 };
    x.n++; x.r += px[i]; x.g += px[i + 1]; x.b += px[i + 2];
    bins.set(b, x);
  }
  const ranked = [...bins].sort((a, b) => b[1].n - a[1].n);
  if (!ranked.length) return null;
  const hex = ([, x]) => rgbToHex(x.r / x.n, x.g / x.n, x.b / x.n);
  const first = ranked[0];
  const far = ranked.find(([b, x]) => Math.min(Math.abs(b - first[0]), 24 - Math.abs(b - first[0])) >= 4 && x.n >= first[1].n * 0.08);
  const base = paletteFrom(hex(first));
  return { primary: base.primary, accent: far ? hex(far) : base.accent, warmth: base.warmth };
}

/** The contrast checks of a theme: [{ what, ok, ratio, fix? }] in light and dark (sitekit/theme.js themeVars). */
export function contrastChecks(themeVars, theme) {
  const out = [];
  for (const dark of [false, true]) {
    const v = themeVars(theme, dark), mode = dark ? "dark" : "light";
    const pairs = [["text", v["--ink"], v["--bg"], 4.5], ["primaryText", v["--primary-ink"], v["--bg"], 4.5],
      ["button", v["--on-primary"], v["--primary"], 4.5], ["accentButton", v["--on-accent"], v["--accent"], 3]];
    for (const [what, a, b, min] of pairs) { const r = contrast(a, b); out.push({ what, mode, ratio: r, ok: r >= min, min }); }
  }
  return out;
}
