// docs/sites/design.md — the kit's small helpers. Pure string functions: no DOM, no browser API at module level (the kit
// runs in Cloudflare Workers, in Node and in the browser), nothing imported from outside sitekit/.
import { text } from "./texts.js";
import { ozPath, ozSplit } from "./ozlinks.js";

// ---- escaping ----------------------------------------------------------------------------------------------------------
const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const esc = (s) => (s == null ? "" : String(s)).replace(/[&<>"']/g, (c) => ESC[c]);

// attr("x")  → the value escaped for an attribute (same as esc).
// attr({ href: "/a", hidden: true, title: null }) → ` href="/a" hidden` (null, undefined and false left out).
export function attr(v) {
  if (v == null) return "";
  if (typeof v !== "object") return esc(v);
  let out = "";
  for (const [k, x] of Object.entries(v)) {
    if (x == null || x === false) continue;
    out += x === true ? ` ${k}` : ` ${k}="${esc(x)}"`;
  }
  return out;
}

// ---- dates and times ---------------------------------------------------------------------------------------------------
const LOCALE = { fr: "fr-FR", en: "en-GB", de: "de-DE", es: "es-ES" };
export const locale = (lang) => LOCALE[lang] || "fr-FR";
const FMT = new Map();
function dtf(lang, opts) {
  const k = lang + JSON.stringify(opts);
  let f = FMT.get(k);
  if (!f) { f = new Intl.DateTimeFormat(locale(lang), { timeZone: "UTC", ...opts }); FMT.set(k, f); }
  return f;
}
// "YYYY-MM-DD" (or a Date, or an ISO string) → a Date at UTC midnight of that day. null when unreadable.
export function toDay(d) {
  if (d == null || d === "") return null;
  if (d instanceof Date) return isNaN(d) ? null : new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d));
  if (!m) return null;
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
}
const STYLES = {
  long: { weekday: "long", day: "numeric", month: "long", year: "numeric" },   // samedi 14 mars 2026
  full: { day: "numeric", month: "long", year: "numeric" },                    // 14 mars 2026
  short: { day: "numeric", month: "short" },                                   // 14 mars
  shorty: { day: "numeric", month: "short", year: "numeric" },                 // 14 mars 2026
  num: { day: "2-digit", month: "2-digit", year: "numeric" },                  // 14/03/2026
  day: { day: "numeric" },                                                     // 14
  month: { month: "short" },                                                   // mars
  monthlong: { month: "long" },                                                // mars
  monthyear: { month: "long", year: "numeric" },                               // mars 2026
  dow: { weekday: "short" },                                                   // sam.
  dowlong: { weekday: "long" },                                                // samedi
};
// fmtDate(d, lang, style): style "long" | "full" | "short" | "shorty" | "num" | "day" | "month" | "monthlong" |
// "monthyear" | "dow" | "dowlong". "" for an unreadable date.
export function fmtDate(d, lang = "fr", style = "full") {
  const day = toDay(d);
  if (!day) return "";
  let s = dtf(lang, STYLES[style] || STYLES.full).format(day);
  if (style === "month" || style === "dow") s = s.replace(/\.$/, "");
  return s;
}
// A range « 14 – 16 mars 2026 » (same month), « 30 mars – 2 avr. 2026 », or one day.
export function fmtRange(a, b, lang = "fr") {
  const x = toDay(a), y = toDay(b);
  if (!x) return "";
  if (!y || +x === +y) return fmtDate(x, lang, "full");
  if (x.getUTCFullYear() === y.getUTCFullYear()) {
    if (x.getUTCMonth() === y.getUTCMonth()) return `${fmtDate(x, lang, "day")}–${fmtDate(y, lang, "full")}`;
    return `${fmtDate(x, lang, "short")} – ${fmtDate(y, lang, "shorty")}`;
  }
  return `${fmtDate(x, lang, "shorty")} – ${fmtDate(y, lang, "shorty")}`;
}
// fmtTime("14:30", lang) → « 14 h 30 » (fr), « 14:30 » otherwise; fmtTime(1925) (seconds) → « 32:05 », « 1:02:05 ».
export function fmtTime(v, lang = "fr") {
  if (v == null || v === "") return "";
  if (typeof v === "number" && isFinite(v)) {
    const s = Math.round(Math.abs(v)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
    const p = (n) => String(n).padStart(2, "0");
    return (v < 0 ? "−" : "") + (h ? `${h}:${p(m)}:${p(r)}` : `${m}:${p(r)}`);
  }
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(v).trim());
  if (!m) return String(v);
  const h = String(+m[1]);
  if (lang === "fr") return m[2] === "00" ? `${h} h` : `${h} h ${m[2]}`;
  return `${lang === "de" ? h.padStart(2, "0") : h}:${m[2]}`;
}

// ---- names and ids -----------------------------------------------------------------------------------------------------
export function slugify(s, max = 40) {
  return String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/œ/g, "oe").replace(/æ/g, "ae").replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, max).replace(/-+$/, "");
}
let SEQ = 0;
export function uid(prefix = "") {
  SEQ = (SEQ + 1) % 1296;
  return prefix + Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 6) + SEQ.toString(36);
}

// ---- icons (the kit's own, 24 × 24, stroked with currentColor) ----------------------------------------------------------
const P = (d) => `<path d="${d}"/>`;
const C = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}"/>`;
const ICONS = {
  calendar: `<rect x="3.5" y="5" width="17" height="15.5" rx="2"/>${P("M3.5 10h17M8 3v4M16 3v4")}`,
  clock: `${C(12, 12, 8.5)}${P("M12 7.5V12l3 2")}`,
  pin: `${P("M12 21s-6.5-6.2-6.5-11.2a6.5 6.5 0 0 1 13 0C18.5 14.8 12 21 12 21z")}${C(12, 9.8, 2.3)}`,
  flag: `${P("M5 21V4")}${P("M5 4h13l-3.2 4.5L18 13H5")}`,
  compass: `${C(12, 12, 8.5)}${P("M15.5 8.5l-2 5-5 2 2-5z")}`,
  map: `${P("M3.5 6.5l5.5-2.5 6 2.5 5.5-2.5v13.5l-5.5 2.5-6-2.5-5.5 2.5z")}${P("M9 4v13.5M15 6.5V20")}`,
  users: `${C(9, 8.5, 3.2)}${P("M3 19.5c.6-3.3 3-5 6-5s5.4 1.7 6 5")}${P("M15.5 5.6a3 3 0 0 1 0 5.8M17.5 14.7c1.9.6 3.2 2.2 3.5 4.8")}`,
  trophy: `${P("M7.5 4h9v5a4.5 4.5 0 0 1-9 0z")}${P("M7.5 6H4.5c0 2.6 1.3 4 3.3 4.3M16.5 6h3c0 2.6-1.3 4-3.3 4.3M12 13.5V17M8.5 20.5h7M9.5 17h5")}`,
  arrow: P("M4.5 12h15M13.5 6l6 6-6 6"),
  "arrow-left": P("M19.5 12h-15M10.5 6l-6 6 6 6"),
  chevron: P("M9.5 6l6 6-6 6"),
  "chevron-down": P("M6 9.5l6 6 6-6"),
  download: P("M12 4v11M7 10.5l5 5 5-5M4.5 19.5h15"),
  external: P("M14 4.5h5.5V10M19.5 4.5L11 13M17.5 14v4.5a1.5 1.5 0 0 1-1.5 1.5H6a1.5 1.5 0 0 1-1.5-1.5V8A1.5 1.5 0 0 1 6 6.5h4.5"),
  mail: `<rect x="3.5" y="5.5" width="17" height="13" rx="2"/>${P("M4 7l8 6 8-6")}`,
  menu: P("M4 7h16M4 12h16M4 17h16"),
  close: P("M6 6l12 12M18 6L6 18"),
  sun: `${C(12, 12, 4)}${P("M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6")}`,
  moon: P("M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"),
  lock: `<rect x="5" y="10.5" width="14" height="10" rx="2"/>${P("M8 10.5V7.5a4 4 0 0 1 8 0v3")}`,
  check: P("M4.5 12.5l4.5 4.5 10.5-10.5"),
  car: `${P("M4 16.5v-4l2-5h12l2 5v4z")}${P("M4 12.5h16")}${C(7.5, 16.5, 1.8)}${C(16.5, 16.5, 1.8)}`,
  bed: `${P("M3 18.5v-11M3 14.5h18v4M21 14.5v-3a3 3 0 0 0-3-3h-7v6")}${C(7, 11, 1.8)}`,
  bolt: P("M13 3L5 13.5h6L10 21l8-10.5h-6z"),
  pen: P("M15.5 4.5l4 4L9 19H5v-4zM13.5 6.5l4 4"),
  search: `${C(10.5, 10.5, 6)}${P("M15 15l5 5")}`,
  filter: P("M4 5.5h16l-6 7.5v6l-4-2v-4z"),
  route: `${C(6, 18, 2.2)}${C(18, 6, 2.2)}${P("M8.2 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.8")}`,
  tree: `${P("M12 3l6 8h-3.5l4.5 6H5l4.5-6H6z")}${P("M12 17v4")}`,
  play: P("M8 5.5v13l10.5-6.5z"),
  plus: P("M12 5v14M5 12h14"),
  minus: P("M5 12h14"),
  info: `${C(12, 12, 8.5)}${P("M12 11v5.5M12 7.8v.1")}`,
  alert: `${P("M12 4L2.8 19.5h18.4z")}${P("M12 10v4.5M12 17.2v.1")}`,
  star: P("M12 3.8l2.5 5.2 5.7.7-4.2 3.9 1.1 5.6-5.1-2.8-5.1 2.8 1.1-5.6-4.2-3.9 5.7-.7z"),
  medal: `${C(12, 15, 5)}${P("M8.5 11.5L5.5 3.5h4l2.5 6M15.5 11.5l3-8h-4l-2.5 6")}${P("M12 12.8v4.4")}`,
  school: `${P("M2.5 9L12 4.5 21.5 9 12 13.5z")}${P("M6.5 11v5c1.5 1.6 3.3 2.4 5.5 2.4s4-.8 5.5-2.4v-5M21.5 9v5.5")}`,
  tent: `${P("M3 19.5L12 4.5l9 15z")}${P("M12 4.5v15M9 19.5l3-5 3 5")}`,
  camera: `${P("M4 8.5h3l1.8-2.5h6.4L17 8.5h3v10H4z")}${C(12, 13, 3.3)}`,
  file: `${P("M6.5 3.5h8l4 4v13h-12z")}${P("M14.5 3.5v4h4M9 12.5h6M9 16h6")}`,
  link: P("M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.2 1.2M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.2-1.2"),
  globe: `${C(12, 12, 8.5)}${P("M3.5 12h17M12 3.5c2.4 2.3 3.6 5.1 3.6 8.5s-1.2 6.2-3.6 8.5c-2.4-2.3-3.6-5.1-3.6-8.5S9.6 5.8 12 3.5z")}`,
  euro: P("M17.5 6.5a6.5 6.5 0 1 0 0 11M4.5 10.5h9M4.5 13.5h9"),
  heart: P("M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"),
  live: `${C(12, 12, 2.2)}${P("M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14")}`,
  control: `${P("M5 5h14v14H5z")}${P("M5 5l14 14")}`,
  start: P("M12 4.5L20 18.5H4z"),
  finish: `${C(12, 12, 8)}${C(12, 12, 5)}`,
  instagram: `<rect x="4" y="4" width="16" height="16" rx="4.5"/>${C(12, 12, 3.8)}${P("M16.8 7.2v.1")}`,
  facebook: P("M14.5 8.5H16V5h-2.2c-2.4 0-3.8 1.6-3.8 4V11H8v3.3h2V21h3.4v-6.7h2.3L16 11h-2.6V9.6c0-.7.4-1.1 1.1-1.1z"),
  strava: P("M10 3l-5 10h3l2-4 2 4h3zM14.5 13l-1.7 3.5L11 13H9l3.8 8 3.7-8z"),
  youtube: `<rect x="3" y="6" width="18" height="12" rx="3.5"/>${P("M10.2 9.3v5.4l4.6-2.7z")}`,
  rss: `${P("M5 11a8 8 0 0 1 8 8M5 5a14 14 0 0 1 14 14")}${C(6, 18, 1.2)}`,
  grid: P("M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"),
  eye: `${P("M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z")}${C(12, 12, 2.8)}`,
};
export const ICON_NAMES = Object.keys(ICONS);
// icon(name, { size, cls, label }) → an inline SVG (aria-hidden unless a label is given). Unknown name → "".
export function icon(name, opts = {}) {
  const body = ICONS[name];
  if (!body) return "";
  const size = opts.size || 20;
  const a11y = opts.label ? `role="img" aria-label="${esc(opts.label)}"` : `aria-hidden="true" focusable="false"`;
  return `<svg class="ic${opts.cls ? " " + esc(opts.cls) : ""}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${opts.weight || 1.7}" stroke-linecap="round" stroke-linejoin="round" ${a11y}>${body}</svg>`;
}

// ---- addresses ---------------------------------------------------------------------------------------------------------
// The site's base path: ctx.base ("/hautvernay"), else "/" + site.slug.
const baseOf = (site, ctx) => (ctx && ctx.base) || (site && site.slug ? "/" + site.slug : "");

// img(ref, site, opts) → the URL of an image ref (schema.js): "/assets/…" as is, "art:<name>" → Ozimut's drawing, "img:<sha>" → "<base>/_img/<sha>" (".t"
// added for opts.thumb), an https address as is; "" for none. opts: { base, thumb, ctx }.
export function img(ref, site, opts = {}) {
  if (!ref || typeof ref !== "string") return "";
  if (ref.startsWith("img:")) {
    const sha = ref.slice(4).replace(/[^a-zA-Z0-9_-]/g, "");
    if (!sha) return "";
    return `${opts.base || baseOf(site, opts.ctx)}/_img/${sha}${opts.thumb ? ".t" : ""}`;
  }
  if (ref.startsWith("art:")) {                                       // Ozimut's own drawings (schema.js ART)
    const name = ref.slice(4);
    return /^[a-z][a-z0-9-]{0,30}$/.test(name) ? `/assets/sitekit/art/${name}.svg` : "";
  }
  if (ref.startsWith("/") && !ref.startsWith("//")) return ref;
  if (/^https:\/\//i.test(ref)) return ref;
  return "";
}

// href(link, ctx) → an address. link: a string or { label, href }. A page slug ("agenda", "" the home page, "a/<post>")
// → "<base>/<slug>"; "#x" as is; http(s) and mailto as is; "/…" as is; "ozimut:<what>[:<arg>]" → the app's pages
// (ozlinks.js lists them); "ozimut:join" → the members' area. ctx.keep (a query string such as
// "lang=en&etat=pendant") is added to the site's own addresses.
export function href(link, ctx = {}) {
  const h = link && typeof link === "object" ? link.href : link;
  if (h == null) return "";
  const s = String(h).trim();
  if (s.startsWith("#")) return s;
  if (/^(https?:|mailto:|tel:)/i.test(s)) return s;
  if (s.startsWith("ozimut:")) {
    const [what, arg] = ozSplit(s);                                  // the app's addresses: sitekit/ozlinks.js
    if (what === "join") return keep(`${ctx.base || ""}/membres`, ctx);
    return ozPath(what, arg);
  }
  if (s.startsWith("/")) return s;
  if (/^[a-z]+:/i.test(s)) return "";                               // javascript:, data: … never
  const [path, frag] = s.split("#");
  const p = path.replace(/^\/+|\/+$/g, "");
  return keep(`${ctx.base || ""}${p ? "/" + p : (ctx.base ? "" : "/")}`, ctx) + (frag ? "#" + frag : "");
}
function keep(u, ctx) {
  if (!ctx || !ctx.keep) return u || "/";
  return (u || "/") + (u.includes("?") ? "&" : "?") + ctx.keep;
}
// A link's label: link.label, else the given fallback.
export const linkLabel = (link, fallback = "") => (link && typeof link === "object" && link.label) || fallback;
// A link worth drawing: has an href (and, when asked, a label).
export const hasLink = (link) => !!(link && (typeof link === "string" ? link : link.href));

// ---- texts -------------------------------------------------------------------------------------------------------------
// t(ctx, key, vars) — the kit's own texts (sitekit/i18n), in ctx.lang; « {name} » replaced by vars.name.
export function t(ctx, key, vars) {
  const lang = typeof ctx === "string" ? ctx : (ctx && ctx.lang) || "fr";
  let s = text(lang, key);
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] == null ? m : String(vars[k])));
  return s;
}
// tn(ctx, key, n): « key.one » for 1 (and 0 in French), else « key.other »; {n} filled.
export function tn(ctx, key, n, vars) {
  const lang = (ctx && ctx.lang) || "fr";
  const one = n === 1 || (lang === "fr" && n === 0);
  return t(ctx, `${key}.${one ? "one" : "other"}`, { n, ...(vars || {}) });
}

// ---- small HTML pieces shared by the block modules ---------------------------------------------------------------------
// imgTag(ref, ctx, { alt, w, h, cls, ratio, motif }) → `<span class="ph">` with the image, or the themed placeholder (a
// drawn motif, never a broken image) when there is none. ctx.site is used to resolve the ref.
export function imgTag(ref, ctx = {}, o = {}) {
  const url = img(ref, ctx.site, { base: ctx.base });
  const style = o.ratio ? ` style="aspect-ratio:${esc(o.ratio)}"` : "";
  if (!url) return placeholder(o.motif || (ctx.site && ctx.site.theme && ctx.site.theme.motif) || "contours", o.cls, style, o.seed);
  return `<span class="ph${o.cls ? " " + esc(o.cls) : ""}"${style}><img src="${esc(url)}" alt="${esc(o.alt || "")}" loading="lazy" decoding="async"${o.w ? ` width="${+o.w}"` : ""}${o.h ? ` height="${+o.h}"` : ""}></span>`;
}
// A themed placeholder: the theme's motif drawn in its colours (CSS classes only, no colour literal).
export function placeholder(motif = "contours", cls = "", style = "", seed = 0) {
  const m = ["contours", "north", "flags", "symbols", "none"].includes(motif) ? motif : "contours";
  return `<span class="ph ph-empty ph-${m}${cls ? " " + esc(cls) : ""}"${style} aria-hidden="true">${motifSvg(m, seed)}</span>`;
}
// The motif as an SVG filling its box (classes: .mo-line, .mo-index, .mo-fill, .mo-mark).
export function motifSvg(m, seed = 0) {
  const r = rng(seed || 7);
  if (m === "none") return "";
  // a few contour loops round two summits: the ground of every motif
  let lines = "";
  const hills = m === "contours" ? 2 : 1;
  for (let h = 0; h < hills; h++) {
    const cx = h ? 290 + r() * 40 : 110 + r() * 60, cy = h ? 200 + r() * 40 : 100 + r() * 60;
    for (let k = 1; k <= (m === "contours" ? 6 : 4); k++) lines += `<path class="${k % 5 === 0 ? "mo-index" : "mo-line"}" d="${blob(cx, cy, 14 * k + 6, r, 0.22)}"/>`;
  }
  let s = lines;
  if (m === "north") {
    for (let x = 24; x < 440; x += 46) s += `<path class="mo-north" d="M${x} -10L${x - 18} 310"/>`;
  } else if (m === "flags") {
    for (let i = 0; i < 4; i++) {
      const x = 50 + r() * 300, y = 50 + r() * 200;
      s += `<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) rotate(${(r() * 30 - 15).toFixed(0)})"><path class="mo-fill" d="M-11 -11h22v22h-22z"/><path class="mo-mark" d="M-11 -11L11 11V-11z"/></g>`;
    }
  } else if (m === "symbols") {
    // a small course: start triangle, controls, finish
    const pts = [[60 + r() * 40, 230 + r() * 30]];
    for (let i = 0; i < 4; i++) pts.push([90 + (i + 1) * 62 + r() * 30, 60 + r() * 180]);
    let c = "";
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1], d = Math.hypot(bx - ax, by - ay) || 1, ux = (bx - ax) / d, uy = (by - ay) / d;
      c += `M${(ax + ux * 15).toFixed(1)} ${(ay + uy * 15).toFixed(1)}L${(bx - ux * 15).toFixed(1)} ${(by - uy * 15).toFixed(1)}`;
    }
    const [sx, sy] = pts[0];
    c += `M${sx} ${sy - 14}l12 21h-24z`;
    pts.slice(1, -1).forEach(([x, y]) => { c += `M${(x + 13).toFixed(1)} ${y.toFixed(1)}a13 13 0 1 0 -26 0a13 13 0 1 0 26 0`; });
    const [fx, fy] = pts[pts.length - 1];
    c += `M${(fx + 10).toFixed(1)} ${fy.toFixed(1)}a10 10 0 1 0 -20 0a10 10 0 1 0 20 0M${(fx + 15).toFixed(1)} ${fy.toFixed(1)}a15 15 0 1 0 -30 0a15 15 0 1 0 30 0`;
    s += `<path class="mo-course" d="${c}"/>`;
  }
  return `<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice">${s}</svg>`;
}
// A seeded random generator (mulberry32) — for drawings that must come out the same on the server and in the preview.
export function rng(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t2 = Math.imul(a ^ (a >>> 15), 1 | a);
    t2 = (t2 + Math.imul(t2 ^ (t2 >>> 7), 61 | t2)) ^ t2;
    return ((t2 ^ (t2 >>> 14)) >>> 0) / 4294967296;
  };
}
// A smooth closed wobbly loop as an SVG path (Catmull-Rom through n points).
export function blob(cx, cy, rad, r, wob = 0.25, n = 9, sx = 1.25) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, k = 1 + (r() - 0.5) * 2 * wob;
    pts.push([cx + Math.cos(a) * rad * k * sx, cy + Math.sin(a) * rad * k]);
  }
  return smoothClosed(pts);
}
export function smoothClosed(pts) {
  const n = pts.length, f = (v) => v.toFixed(1);
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d + "Z";
}
export function smoothOpen(pts) {
  const n = pts.length, f = (v) => v.toFixed(1);
  if (n < 2) return "";
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d;
}
// A section's heading (h2) when a title is given.
export const heading = (title, cls = "") => (title ? `<h2 class="b-title${cls ? " " + cls : ""}">${esc(title)}</h2>` : "");
// An empty state: a quiet card.
export const empty = (ctx, key = "core.empty") => `<p class="b-empty">${esc(t(ctx, key))}</p>`;
// Text of a "long" field: paragraphs on blank lines, line breaks kept.
export function paras(s, cls = "") {
  if (!s) return "";
  return String(s).split(/\n\s*\n/).map((p) => `<p${cls ? ` class="${cls}"` : ""}>${esc(p.trim()).replace(/\n/g, "<br>")}</p>`).join("");
}
// The Paris day "YYYY-MM-DD" of a Date (or now).
export function parisDay(now = new Date()) {
  const d = now instanceof Date ? now : new Date(now);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
