// docs/sites/design.md — themes. A site's look is its `theme` object: a preset (one of PRESETS) and the webmaster's
// changes over it (primary, accent, warmth, fonts, scale, radius, density, header, hero, motif, images, mode). themeCss()
// turns it into CSS variables — light and dark, the dark ones derived (not inverted) — which every stylesheet of the
// public sites reads (site.css, live.css, members.css): no stylesheet writes a colour of its own.
//
// The variables (all on :root):
//   surfaces  --bg --bg-2 (an alternate band) --surface (cards) --surface-2 (sunk) --veil (overlay on images)
//   ink       --ink --ink-2 (secondary) --ink-3 (faint) --line --line-2 (stronger)
//   brand     --primary --primary-2 (hover / deeper) --on-primary --primary-soft (wash) --primary-ink (primary as text)
//             --accent --accent-2 --on-accent --accent-soft --accent-ink
//   band      --band --band-2 --on-band --on-band-2 (a strong coloured section: « le week-end du club »)
//   states    --ok --ok-soft --warn --warn-soft --bad --bad-soft --live --on-live --gold --silver --bronze
//   map       --m-paper --m-forest --m-forest-2 --m-forest-3 --m-open --m-open-2 --m-water --m-water-2 --m-contour
//             --m-course --m-black --m-building --m-paved --m-olive --m-flag --m-flag-2
//   type      --f-display --f-body --f-mono --display-weight --display-case --display-track --display-lh
//             --fs-xs --fs-sm --fs-base --fs-md --fs-lg --fs-xl --fs-2xl --fs-3xl --fs-hero
//   shape     --radius --radius-sm --radius-lg --radius-btn --card-bd --card-rule --shadow --shadow-lg
//   space     --sp-1 … --sp-8 --section (a block's vertical padding) --wrap (content width) --gap
//   flavour   --kicker-font --kicker-case --kicker-track (the small line above titles)

// ---- colours -----------------------------------------------------------------------------------------------------------
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function hexToRgb(hex) {
  let h = String(hex || "").trim().replace(/^#/, "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
export const rgbToHex = (r, g, b) => "#" + [r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0")).join("");
export function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  let h = 0, s = 0;
  if (mx !== mn) {
    const d = mx - mn;
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    if (mx === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (mx === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return [h, s * 100, l * 100];
}
export function hslToHex(h, s, l) {
  h = ((h % 360) + 360) % 360; s = clamp(s, 0, 100) / 100; l = clamp(l, 0, 100) / 100;
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return rgbToHex(f(0) * 255, f(8) * 255, f(4) * 255);
}
const hsl = (hex) => { const c = hexToRgb(hex) || [128, 128, 128]; return rgbToHsl(...c); };
function lum(hex) {
  const c = hexToRgb(hex);
  if (!c) return 0;
  const ch = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
// The WCAG contrast ratio of two colours (1 … 21).
export function contrast(a, b) {
  const x = lum(a), y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
// Mix two colours (t = share of b).
export function mix(a, b, t) {
  const x = hexToRgb(a) || [0, 0, 0], y = hexToRgb(b) || [0, 0, 0];
  return rgbToHex(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t);
}
// fg made lighter or darker (its hue and saturation kept) until it reaches `min` against bg.
export function fixContrast(fg, bg, min = 4.5) {
  if (!hexToRgb(fg) || !hexToRgb(bg)) return fg;
  if (contrast(fg, bg) >= min) return fg;
  const [h, s, l] = hsl(fg);
  const darker = lum(bg) > 0.18;
  for (let i = 1; i <= 100; i++) {
    const c = hslToHex(h, s, darker ? l - i : l + i);
    if (contrast(c, bg) >= min) return c;
  }
  return darker ? "#000000" : "#ffffff";
}
// The text colour to put on a filled colour: white or a near-black of the colour's own hue, whichever reads better.
export function onColor(bg) {
  const [h, s] = hsl(bg);
  const dark = hslToHex(h, Math.min(s, 40), 9);
  return contrast("#ffffff", bg) >= contrast(dark, bg) ? "#ffffff" : dark;
}
// A harmonious set from one colour: { primary, accent, warmth }. The accent is a vivid orange (the control flag's) for a
// cool or green primary, a deep teal for a warm one.
export function paletteFrom(hex) {
  const [h, s, l] = hsl(hex);
  const warm = h < 70 || h > 300;
  const accent = warm ? hslToHex(clamp(h + 170, 0, 360) % 360 || 190, clamp(s, 45, 70), 34) : hslToHex(22, 84, 51);
  const warmth = warm ? 0.5 : (h > 160 && h < 260 ? -0.25 : 0.25);
  return { primary: hslToHex(h, clamp(s, 25, 85), clamp(l, 18, 55)), accent, warmth };
}

// ---- fonts -------------------------------------------------------------------------------------------------------------
const GF = "https://fonts.googleapis.com/css2?";
// key → { display, body, mono, href, weight (display's), upper (display set in capitals), track, lh }
export const FONT_PAIRS = {
  bricolage: { display: "'Bricolage Grotesque', 'Figtree', system-ui, sans-serif", body: "'Figtree', system-ui, sans-serif",
    mono: "'IBM Plex Mono', ui-monospace, monospace", weight: 750, track: "-0.02em", lh: 1.02,
    href: GF + "family=Bricolage+Grotesque:opsz,wdth,wght@12..96,75..100,500..800&family=Figtree:ital,wght@0,400..700;1,400&family=IBM+Plex+Mono:wght@400;500&display=swap" },
  shoulders: { display: "'Big Shoulders Display', 'Barlow Condensed', sans-serif", body: "'Hanken Grotesk', system-ui, sans-serif",
    mono: "'JetBrains Mono', ui-monospace, monospace", weight: 900, upper: true, track: "0", lh: 0.92,
    href: GF + "family=Big+Shoulders+Display:wght@700;800;900&family=Hanken+Grotesk:wght@400;500;600;700&family=JetBrains+Mono:wght@500;700&display=swap" },
  archivo: { display: "'Archivo', system-ui, sans-serif", body: "'Public Sans', system-ui, sans-serif",
    mono: "'IBM Plex Mono', ui-monospace, monospace", weight: 700, track: "-0.015em", lh: 1.08,
    href: GF + "family=Archivo:wdth,wght@75..125,500..800&family=Public+Sans:ital,wght@0,400..700;1,400&family=IBM+Plex+Mono:wght@400;500&display=swap" },
  poster: { display: "'Big Shoulders Display', sans-serif", body: "'Instrument Sans', system-ui, sans-serif",
    mono: "'IBM Plex Mono', ui-monospace, monospace", weight: 800, upper: true, track: "0.005em", lh: 0.95,
    href: GF + "family=Big+Shoulders+Display:wght@600;800;900&family=Instrument+Sans:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap" },
  fraunces: { display: "'Fraunces', Georgia, serif", body: "'Work Sans', system-ui, sans-serif",
    mono: "'DM Mono', ui-monospace, monospace", weight: 600, track: "-0.02em", lh: 1.04,
    href: GF + "family=Fraunces:ital,opsz,wght@0,9..144,400..700;1,9..144,400..600&family=Work+Sans:wght@400;500;600&family=DM+Mono:wght@400;500&display=swap" },
  barlow: { display: "'Barlow Condensed', 'Barlow', sans-serif", body: "'Barlow', system-ui, sans-serif",
    mono: "'DM Mono', ui-monospace, monospace", weight: 700, upper: true, track: "0.01em", lh: 0.98,
    href: GF + "family=Barlow+Condensed:wght@600;700&family=Barlow:ital,wght@0,400;0,500;0,600;1,400&family=DM+Mono:wght@400;500&display=swap" },
  syne: { display: "'Syne', system-ui, sans-serif", body: "'Manrope', system-ui, sans-serif",
    mono: "'Space Mono', ui-monospace, monospace", weight: 700, track: "-0.025em", lh: 1.0,
    href: GF + "family=Syne:wght@600;700;800&family=Manrope:wght@400;500;600;700&family=Space+Mono:wght@400;700&display=swap" },
  dmserif: { display: "'DM Serif Display', Georgia, serif", body: "'DM Sans', system-ui, sans-serif",
    mono: "'DM Mono', ui-monospace, monospace", weight: 400, track: "-0.01em", lh: 1.05,
    href: GF + "family=DM+Serif+Display:ital@0;1&family=DM+Sans:opsz,wght@9..40,400..700&family=DM+Mono:wght@400;500&display=swap" },
  system: { display: "system-ui, -apple-system, 'Segoe UI', sans-serif", body: "system-ui, -apple-system, 'Segoe UI', sans-serif",
    mono: "ui-monospace, 'Cascadia Mono', monospace", weight: 750, track: "-0.02em", lh: 1.05, href: "" },
};

// ---- presets -----------------------------------------------------------------------------------------------------------
// Each a complete `theme` (the site document's shape) plus `look`: the flavour values themeCss() adds (not editable).
export const PRESETS = {
  // A warm forest club (« Haut-Vernay »): deep green, the flag's orange, sandy paper, contour lines.
  sousbois: { preset: "sousbois", primary: "#1D4A33", accent: "#E5621A", warmth: 0.35, fonts: "bricolage", scale: 1, radius: 10,
    density: "regular", header: "bar", hero: "map", motif: "contours", images: "natural", mode: "auto",
    look: { cta: "accent", cardBd: 1, cardRule: 0, shadow: 1, btnRadius: 8, kicker: "mono", band: "primary" } },
  // A bold sprint club: night navy, magenta, condensed capitals, square edges.
  sprint: { preset: "sprint", primary: "#E04FAE", accent: "#55C2E8", warmth: -0.5, fonts: "shoulders", scale: 1.05, radius: 4,
    density: "regular", header: "bar", hero: "map", motif: "north", images: "duotone", mode: "dark",
    look: { cta: "primary", cardBd: 1, cardRule: 3, shadow: 0, btnRadius: 3, kicker: "mono", band: "accent", ink: "#0C1E29" } },
  // A clear institution (a committee, a league): petrol blue, orange, careful hierarchy, no fuss.
  institution: { preset: "institution", primary: "#0F4B5B", accent: "#D2561A", warmth: 0.05, fonts: "archivo", scale: 1, radius: 6,
    density: "regular", header: "bar", hero: "split", motif: "symbols", images: "natural", mode: "auto",
    look: { cta: "accent", cardBd: 1, cardRule: 0, shadow: 0, btnRadius: 6, kicker: "mono", band: "primary" } },
  // An editorial club magazine: serif display, brick and pine, warm paper, centred masthead.
  magazine: { preset: "magazine", primary: "#8E2F1D", accent: "#2E6A4F", warmth: 0.7, fonts: "fraunces", scale: 1.05, radius: 2,
    density: "airy", header: "centered", hero: "type", motif: "none", images: "natural", mode: "auto",
    look: { cta: "primary", cardBd: 0, cardRule: 1, shadow: 0, btnRadius: 999, kicker: "body", band: "ink" } },
  // A poster: the map's own colours (course purple, plateau yellow), condensed capitals, thick rules — events.
  carte: { preset: "carte", primary: "#A3239E", accent: "#D99A00", warmth: 0.15, fonts: "poster", scale: 1.08, radius: 0,
    density: "regular", header: "bar", hero: "map", motif: "contours", images: "natural", mode: "light",
    look: { cta: "ink", cardBd: 1, cardRule: 5, shadow: 0, btnRadius: 0, kicker: "mono", band: "ink" } },
  // Night orienteering: a deep blue-black, the headlamp's yellow, the reflector's cyan.
  nuit: { preset: "nuit", primary: "#F2C14E", accent: "#6FD3E8", warmth: -0.3, fonts: "syne", scale: 1, radius: 14,
    density: "airy", header: "overlay", hero: "map", motif: "flags", images: "mono", mode: "dark",
    look: { cta: "primary", cardBd: 1, cardRule: 0, shadow: 2, btnRadius: 999, kicker: "mono", band: "surface", ink: "#0A0F1A" } },
};
export const PRESET_KEYS = Object.keys(PRESETS);

// The theme to render: the preset's values under the site's own.
export function resolveTheme(theme = {}) {
  const base = PRESETS[theme.preset] || PRESETS.sousbois;
  const out = { ...base };
  for (const [k, v] of Object.entries(theme || {})) if (v != null && v !== "" && k !== "look") out[k] = v;
  if (!hexToRgb(out.primary)) out.primary = base.primary;
  if (!hexToRgb(out.accent)) out.accent = base.accent;
  out.warmth = clamp(+out.warmth || 0, -1, 1);
  out.scale = clamp(+out.scale || 1, 0.9, 1.15);
  out.radius = clamp(out.radius == null ? base.radius : +out.radius, 0, 24);
  if (!FONT_PAIRS[out.fonts]) out.fonts = base.fonts;
  out.look = base.look;
  return out;
}

// ---- the variables -----------------------------------------------------------------------------------------------------
function neutralHue(pHue, warmth) {
  const target = warmth >= 0 ? 44 : 212;
  const w = Math.abs(warmth);
  let d = ((target - pHue + 540) % 360) - 180;
  return (pHue + d * (0.35 + 0.65 * w) + 360) % 360;
}
function scheme(T, dark) {
  const [ph, ps, pl] = hsl(T.primary);
  const [ah, as] = hsl(T.accent);
  const nh = neutralHue(ph, T.warmth), w = Math.abs(T.warmth);
  const ns = dark ? 10 + 10 * w : 10 + 18 * w;
  const L = T.look || {};
  let bg, bg2, surface, surface2, ink, ink2, ink3, line, line2;
  if (!dark) {
    bg = hslToHex(nh, ns, 96.2 - 1.5 * w); bg2 = hslToHex(nh, ns + 4, 92.4 - 1.5 * w);
    surface = hslToHex(nh, ns, 99.4); surface2 = hslToHex(nh, ns + 2, 93.8 - w);
    ink = hslToHex(nh, 22, 10.5); ink2 = hslToHex(nh, 10, 32); ink3 = hslToHex(nh, 7, 43);
    line = hslToHex(nh, ns, 85.5); line2 = hslToHex(nh, ns, 76);
  } else {
    const base = L.ink && hexToRgb(L.ink) ? hsl(L.ink) : [nh, ns + 8, 7.5];
    bg = hslToHex(base[0], base[1], clamp(base[2], 5, 10)); bg2 = hslToHex(base[0], base[1], clamp(base[2], 5, 10) + 3.5);
    surface = hslToHex(base[0], base[1], clamp(base[2], 5, 10) + 5); surface2 = hslToHex(base[0], base[1], clamp(base[2], 5, 10) + 8.5);
    ink = hslToHex(base[0], 14, 93); ink2 = hslToHex(base[0], 12, 74); ink3 = hslToHex(base[0], 9, 60);
    line = hslToHex(base[0], base[1], clamp(base[2], 5, 10) + 13); line2 = hslToHex(base[0], base[1], clamp(base[2], 5, 10) + 21);
  }
  // primary as a fill and as text, in this scheme
  let primary = T.primary;
  if (dark && contrast(primary, bg) < 3.2) primary = fixContrast(hslToHex(ph, Math.min(ps, 62), Math.max(pl, 48)), bg, 3.2);
  if (!dark && contrast(primary, bg) < 3) primary = fixContrast(primary, bg, 3);
  const [qh, qs, ql] = hsl(primary);
  const primary2 = dark ? hslToHex(qh, qs, ql + 7) : hslToHex(qh, qs, ql - 7);
  let accent = T.accent;
  if (dark && contrast(accent, bg) < 3.5) accent = fixContrast(accent, bg, 3.5);
  const [bh, bs, bl] = hsl(accent);
  const accent2 = dark ? hslToHex(bh, bs, bl + 6) : hslToHex(bh, bs, bl - 7);
  const soft = (h, s) => dark ? hslToHex(h, Math.min(s, 45), 17) : hslToHex(h, Math.min(s, 60), 91.5);
  // the band: a strong coloured section
  let band;
  if (L.band === "accent") band = dark ? hslToHex(ah, Math.min(as, 55), 16) : hslToHex(ah, Math.min(as, 70), 30);
  else if (L.band === "ink") band = dark ? surface : ink;
  else if (L.band === "surface") band = dark ? bg2 : hslToHex(nh, ns, 90);
  else band = dark ? hslToHex(ph, Math.min(ps, 45), 13) : (pl > 38 ? hslToHex(ph, ps, 26) : T.primary);
  const onBand = contrast("#ffffff", band) > 6 ? hslToHex(ph, 20, 96) : hslToHex(nh, 22, 10);
  const onBand2 = mix(onBand, band, 0.3);
  const cta = L.cta === "primary" ? primary : L.cta === "ink" ? ink : accent;
  const v = {
    "--bg": bg, "--bg-2": bg2, "--surface": surface, "--surface-2": surface2,
    "--veil": dark ? "rgba(0,0,0,.55)" : "rgba(10,16,12,.42)",
    "--ink": ink, "--ink-2": ink2, "--ink-3": ink3, "--line": line, "--line-2": line2,
    "--primary": primary, "--primary-2": primary2, "--on-primary": onColor(primary), "--primary-soft": soft(qh, qs),
    "--primary-ink": fixContrast(primary, bg, 4.6),
    "--accent": accent, "--accent-2": accent2, "--on-accent": onColor(accent), "--accent-soft": soft(bh, bs),
    "--accent-ink": fixContrast(accent, bg, 4.6),
    "--band": band, "--band-2": dark ? mix(band, "#ffffff", 0.06) : mix(band, "#ffffff", 0.09),
    "--on-band": onBand, "--on-band-2": onBand2, "--band-accent": fixContrast(T.accent, band, 3.2),
    "--ok": dark ? "#5FCB86" : "#2A7A45", "--ok-soft": dark ? "#16301f" : "#DFEFDF",
    "--warn": dark ? "#F0B85A" : "#8D5A08", "--warn-soft": dark ? "#33280f" : "#F7EACB",
    "--bad": dark ? "#F07B6E" : "#AE2B1E", "--bad-soft": dark ? "#3a1915" : "#F8DEDA",
    "--live": dark ? "#FF5A52" : "#D42A2A", "--on-live": "#ffffff",
    "--gold": dark ? "#E9C04B" : "#E3B42C", "--silver": dark ? "#BFC6CC" : "#B8BFC5", "--bronze": dark ? "#D08A55" : "#C9814E",
    // the map: ISOM's colours, dimmed in the dark
    "--m-paper": dark ? hslToHex(nh, 10, 14) : "#FFFDF7",
    "--m-forest": dark ? "#24432B" : "#C9E7BC", "--m-forest-2": dark ? "#2E5A36" : "#9FD38D", "--m-forest-3": dark ? "#3A7244" : "#6DBE5C",
    "--m-open": dark ? "#7A6423" : "#F7CA59", "--m-open-2": dark ? "#4D4220" : "#FCE7AE",
    "--m-water": dark ? "#3B7FA8" : "#2E93CC", "--m-water-2": dark ? "#1D3B4D" : "#AFDAF0",
    "--m-contour": dark ? "#A9773F" : "#BB6A25", "--m-course": dark ? "#E067D8" : "#A3239E",
    "--m-black": dark ? "#C9CFC8" : "#1E1E1C", "--m-building": dark ? "#5E666B" : "#8E9599",
    "--m-paved": dark ? "#3E352B" : "#F1DFC0", "--m-olive": dark ? "#5E5D25" : "#B5B23D",
    "--m-flag": "#EC651B", "--m-flag-2": "#FFFFFF",
    "--cta": cta, "--cta-2": dark ? mix(cta, "#ffffff", 0.12) : mix(cta, "#000000", 0.12), "--on-cta": onColor(cta),
    "--chrome": dark ? hslToHex(nh, 22, 4) : hslToHex(nh, 24, 10), "--on-chrome": hslToHex(nh, 14, 93),
    "--on-image": "#ffffff", "--image-veil": "linear-gradient(180deg, rgba(0,0,0,.05) 20%, rgba(0,0,0,.62) 100%)",
    "--st-ed": "#E0620F", "--st-live": "#2D68D6", "--st-com": "#7B3FD0", "--st-ev": "#C21E73",
    "--shadow": L.shadow === 0 ? "none" : dark ? "0 1px 2px rgba(0,0,0,.4)" : L.shadow === 2
      ? "0 10px 30px -12px rgba(10,20,30,.25)" : "0 1px 2px rgba(20,30,20,.06), 0 4px 14px -6px rgba(20,30,20,.12)",
    "--shadow-lg": dark ? "0 20px 50px -20px rgba(0,0,0,.7)" : "0 24px 60px -24px rgba(20,30,25,.35)",
    "color-scheme": dark ? "dark" : "light",
  };
  return v;
}
const DENSITY = { compact: 0.78, regular: 1, airy: 1.25 };
function common(T) {
  const F = FONT_PAIRS[T.fonts] || FONT_PAIRS.bricolage, L = T.look || {}, s = T.scale, d = DENSITY[T.density] || 1;
  const r = T.radius, px = (v) => `${+v.toFixed(2)}px`, rem = (v) => `${+(v * s).toFixed(3)}rem`;
  return {
    "--f-display": F.display, "--f-body": F.body, "--f-mono": F.mono || "ui-monospace, monospace",
    "--display-weight": String(F.weight || 700), "--display-case": F.upper ? "uppercase" : "none",
    "--display-track": F.track || "0", "--display-lh": String(F.lh || 1.05),
    "--fs-xs": rem(0.75), "--fs-sm": rem(0.875), "--fs-base": rem(1.0), "--fs-md": rem(1.125), "--fs-lg": rem(1.375),
    "--fs-xl": `clamp(${rem(1.45)}, ${(1.1 * s).toFixed(3)}rem + 1.1vw, ${rem(1.85)})`,
    "--fs-2xl": `clamp(${rem(1.75)}, ${(1.15 * s).toFixed(3)}rem + 2.4vw, ${rem(2.75)})`,
    "--fs-3xl": `clamp(${rem(2.2)}, ${(1.2 * s).toFixed(3)}rem + 4vw, ${rem(4)})`,
    "--fs-hero": `clamp(${rem(2.6)}, ${(1.1 * s).toFixed(3)}rem + ${(F.upper ? 7.2 : 5.6).toFixed(1)}vw, ${rem(F.upper ? 6.6 : 5.4)})`,
    "--radius": px(r), "--radius-sm": px(Math.min(r, Math.max(0, r * 0.55))), "--radius-lg": px(r * 1.5),
    "--radius-btn": L.btnRadius === 999 ? "999px" : px(Math.min(L.btnRadius ?? r, r + 4)),
    "--card-bd": `${L.cardBd ?? 1}px`, "--card-rule": `${L.cardRule ?? 0}px`,
    "--sp-1": px(4 * d), "--sp-2": px(8 * d), "--sp-3": px(12 * d), "--sp-4": px(16 * d), "--sp-5": px(24 * d),
    "--sp-6": px(32 * d), "--sp-7": px(48 * d), "--sp-8": px(72 * d),
    "--section": `clamp(${px(40 * d)}, ${(3.2 * d).toFixed(2)}vw + ${px(28 * d)}, ${px(96 * d)})`,
    "--gap": `clamp(${px(14 * d)}, 1.6vw, ${px(24 * d)})`, "--wrap": "1180px",
    "--kicker-font": L.kicker === "body" ? "var(--f-body)" : "var(--f-mono)",
    "--kicker-case": L.kicker === "body" ? "none" : "uppercase",
    "--kicker-track": L.kicker === "body" ? "0.01em" : "0.12em",
  };
}
const decl = (o) => Object.entries(o).map(([k, v]) => `${k}:${v}`).join(";");

// themeCss(theme) → the CSS of the site's variables: light and dark, `theme.mode` deciding which one a visitor gets first
// ("auto": the visitor's system), the header's button overriding it (data-theme on <html>).
export function themeCss(theme) {
  const T = resolveTheme(theme);
  const c = decl(common(T)), li = decl(scheme(T, false)), da = decl(scheme(T, true));
  const head = `:root{${c};${T.mode === "dark" ? da : li}}`;
  if (T.mode === "dark") return `${head}:root[data-theme=light]{${li}}`;
  if (T.mode === "light") return `${head}:root[data-theme=dark]{${da}}`;
  return `${head}@media (prefers-color-scheme:dark){:root:not([data-theme=light]){${da}}}:root[data-theme=dark]{${da}}`;
}
// The variables as an object (tests, the builder's swatches).
export function themeVars(theme, dark = false) {
  const T = resolveTheme(theme);
  return { ...common(T), ...scheme(T, dark) };
}
// The fonts' <link> tags.
export function fontLinks(theme) {
  const T = resolveTheme(theme), F = FONT_PAIRS[T.fonts];
  if (!F || !F.href) return "";
  return `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="${F.href.replace(/&/g, "&amp;")}">`;
}
