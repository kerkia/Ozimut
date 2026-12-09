// A race announcement (« annonce de course », owner 2026-12-05): what the organisers type in Orga's « Annonce » tab, laid out
// on FFCO's template, unchanged (owner, the same day: « the layout is strict », « you must not change that template »): its
// page — the band « ANNONCE DE COURSE * RÉGIONALE », the discipline's and the federation's logos, the white panel, the runners
// along the bottom —, its icons and orange labels, its places: general information with the « counts for the national ranking »
// box on the right, the map in two columns, access beside times, courses beside results, services, prices, entries, contact,
// the courses' table, the rules, the partners' logos in a grey band. The page is the template's own picture whenever the race
// is a « Régionale » with both logos; another level, or a logo left out, takes the same page with that part cleared and the
// band's words drawn in their place. The text is Carlito (Calibri's metrics, the template's font) in the PDF and Calibri in
// Word. One description (`doc`) drawn three ways: the PDF (pdf-lib + fontkit), the Word file (OOXML written here, zipped by
// fflate) and the page's preview (the PDF's pages drawn by pdf.js: what is shown is what is downloaded). Every short value has
// its kind (`FIELDS`: how it is typed, checked and printed with its unit); the long ones are rich paragraphs (`RICH`): runs
// bold, italic, underlined, coloured, sized, the paragraph aligned, indented or framed.
import { dateFormat } from "./util.js";
import { t, locale } from "./i18n.js";
import { FFLATE, PDFLIB, PDFJS, PDFJS_WORKER, FONTKIT, FONTSOURCE } from "./vendor.js";

// the template's pictures (written out one by one: the deploy copies the files a module names this way)
const ART = {
  fond: new URL("../annonce/fond.jpg", import.meta.url),
  vide: new URL("../annonce/fond-vide.jpg", import.meta.url),
  bande: new URL("../annonce/bande.png", import.meta.url),
  etoile: new URL("../annonce/etoile.png", import.meta.url),
  ffco: new URL("../annonce/ffco.png", import.meta.url),
  copied: new URL("../annonce/co-pied.png", import.meta.url),
  general: new URL("../annonce/i-general.png", import.meta.url),
  map: new URL("../annonce/i-map.png", import.meta.url),
  access: new URL("../annonce/i-access.png", import.meta.url),
  times: new URL("../annonce/i-times.png", import.meta.url),
  circuits: new URL("../annonce/i-circuits.png", import.meta.url),
  results: new URL("../annonce/i-results.png", import.meta.url),
  services: new URL("../annonce/i-services.png", import.meta.url),
  prices: new URL("../annonce/i-prices.png", import.meta.url),
  entries: new URL("../annonce/i-entries.png", import.meta.url),
  contact: new URL("../annonce/i-contact.png", import.meta.url),
};
export const LOGO_FFCO = String(ART.ffco), LOGO_COPIED = String(ART.copied);
// the logos an announcement starts with, as in the template: its partners' band and the label at the end of its rules
const DEFAULT_LOGOS = {
  ans: new URL("../annonce/logo-ans.jpg", import.meta.url),
  onf: new URL("../annonce/logo-onf.jpg", import.meta.url),
  foret: new URL("../annonce/logo-foret-exception.png", import.meta.url),
};
/** A picture of the site as a logo: { data, w, h }. */
async function logoFrom(url) {
  const bytes = await bytesOf(url), type = /\.png$/.test(String(url)) ? "image/png" : "image/jpeg";
  const data = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(new Blob([bytes], { type })); });
  const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = data; });
  return { data, w: im.naturalWidth, h: im.naturalHeight };
}
/** The rules of the template (FFCO's rules on the choice of courses and the non-members' conditions, nature, ticks — nothing local), the
 *  label's logo before the last line, in the site's language. */
export function defaultRules(label) {
  const bi12 = { b: true, i: true, s: 12 }, bi9 = { b: true, i: true, s: 9 };
  const P = (r, o = {}) => ({ ...o, r });
  const T = (k) => t(`ann.r.${k}`);
  return [
    P([{ t: T("choice"), b: true, c: "2E75B6" }, { t: " :" }]),
    P([{ t: T("compet") }]),
    ...["hd16", "hd14", "hd12", "hd10"].map((k) => P([{ t: T(k) }], { ind: 126 })),
    P([]),
    P([{ t: T("decouverte") }]), P([{ t: T("loisir") }]),
    P([]),
    P([{ t: T("nonlic") }]),
    P([{ t: T("access1"), i: true }, { t: ` ${T("access2")}`, b: true, i: true }], { ind: 36, al: "both" }),
    P([]),
    P([{ t: `${T("m1")} https://www.ffcorientation.fr/document/1785514121_6a6cc889ba1be/`, ...bi9 }]),
    P([]),
    P([{ t: `${T("m2")} https://www.ffcorientation.fr/document/1785514121_6a6cc889529a5/`, ...bi9 }]),
    P([{ t: "https://www.ffcorientation.fr/document/1785514121_6a6cc8891b5e4/", ...bi9 }], { ind: 90 }),
    P([]),
    P([{ t: T("m3"), ...bi9 }]),
    P([]),
    P([{ t: T("respect"), ...bi12 }]),
    P([]),
    P([{ t: `${T("onf")} `, ...bi12 }, { t: "https://www.onf.fr/vivre-la-foret/+/19c::charte-du-promeneur-jagis-pour-la-foret.html", i: true, s: 12 }], { ind: 36 }),   // i18n-ignore (an address)
    P([]),
    P([{ t: T("ticks"), ...bi12 }], { ind: 36 }),
    ...(label ? [{ al: "right", img: { ...label, ht: 54 }, r: [] }] : [P([])]),
    P([{ t: T("thanks"), ...bi12 }], { ind: 36 }),
  ];
}
/** What a new announcement starts with beyond what Ozimut knows of the race: the template's rules and logos. */
export async function defaults() {
  const get = (k) => logoFrom(DEFAULT_LOGOS[k]).catch(() => null);
  const [ans, onf, foret] = await Promise.all([get("ans"), get("onf"), get("foret")]);
  return { rules: defaultRules(foret), partners: [ans, onf].filter(Boolean) };
}
const cache = new Map();
const bytesOf = (url) => {
  const k = String(url);
  if (!cache.has(k)) cache.set(k, fetch(k).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(k)))).then((b) => new Uint8Array(b)).catch((e) => { cache.delete(k); throw e; }));
  return cache.get(k);
};
const artBytes = (k) => bytesOf(ART[k]);
const script = (src, global) => new Promise((res, rej) => {
  if (window[global]) return res(window[global]);
  const s = document.createElement("script");
  s.src = src; s.onload = () => res(window[global]); s.onerror = () => rej(new Error(global));
  document.head.appendChild(s);
});

export const LEVELS = ["champ", "national", "regional", "dept", "local"];
export const COLORS = ["000000", "C00000", "FF0000", "2E75B6", "1F3864", "EE7723", "00B050", "7F7F7F"];
export const SIZES = [8, 9, 10, 11, 12, 14, 16];
/** The long fields: rich paragraphs. */
export const RICH = ["services", "prices.text", "entries.note", "results", "circuits.note", "rules", "extra"];

/** An empty announcement (version 2: every short value in its own field, the long ones rich paragraphs). */
export function empty() {
  return { v: 2, level: "", title: "", date: "", place: "", cn: "",
    org: "", roles: ["director", "referee", "controller", "setter", "gec"].map((k) => ({ label: t(`ann.role.${k}`), name: "" })),
    map: { name: "", scale: "", survey: "", mapper: "", update: "", equi: "", terrain: "" },
    access: { signs: "", gps: "", parkings: [], toStart: "", fromFinish: "" },
    times: { recFrom: "", recTo: "", startFrom: "", startTo: "", close: "" },
    circuits: { comp: "", disc: "", rows: [], note: [] },
    prices: { text: [], chip: "", chipNote: "" },
    entries: { url: "", until: "", untilTime: "", note: [] },
    results: [], services: [], contact: { name: "", email: "", phone: "" },
    rules: [], extra: [], logos: { org: null, ffco: true, disc: true, partners: [] } };
}

// ---- rich paragraphs: [{ al: "left"|"center"|"right"|"both", ind: pt, box: bool, r: [{ t, b, i, u, c: "RRGGBB", s: pt }] }] --
/** Plain text (one paragraph a line) as rich paragraphs. */
export const fromText = (s) => String(s || "").split(/\r?\n/).map((l) => ({ r: l ? [{ t: l.replace(/\s+$/, "") }] : [] }));
const richOf = (v) => (Array.isArray(v) ? v : fromText(v));
const richEmpty = (v) => !richOf(v).some((p) => p.img || p.r?.some((r) => String(r.t || "").trim()));
const trimRich = (v) => { const P = richOf(v).slice(); const blank = (p) => !p.img && !p.r?.some((r) => String(r.t || "").trim()); while (P.length && blank(P[0])) P.shift(); while (P.length && blank(P[P.length - 1])) P.pop(); return P; };

// ---- values: how each is typed, checked and printed ------------------------------------------------------------------------
const NB = /[   ]/g;
/** A number as typed: « 5,48 », « 5.48 km », « 1 300 m », « 1/10000 » (its last number); NaN when none. */
export const num = (s) => { const m = String(s ?? "").replace(NB, "").replace(/ /g, "").replace(/^1\/(?=\d)/, "").match(/-?\d+(?:[.,]\d+)?/); return m ? Number(m[0].replace(",", ".")) : NaN; };
const nf = (n, d = 0) => new Intl.NumberFormat(locale(), { minimumFractionDigits: d, maximumFractionDigits: d }).format(n);
const hm = (s) => { const m = /^(\d{1,2})\s*[:hH.]\s*(\d{2})?$/.exec(String(s || "").trim()); return m && +m[1] < 24 && +(m[2] || 0) < 60 ? [+m[1], +(m[2] || 0)] : null; };
const timeTxt = (s) => { const x = hm(s); return x ? t("ann.fmt.time", { h: String(x[0]), m: String(x[1]).padStart(2, "0") }) : ""; };
const mins = (s) => { const x = hm(s); return x ? x[0] * 60 + x[1] : NaN; };
const isoOk = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || "") && !Number.isNaN(Date.parse(`${s}T12:00:00`));
export const numDate = (iso) => (isoOk(iso) ? dateFormat({ day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(`${iso}T12:00:00`)) : "");
export const longDate = (iso) => (isoOk(iso) ? dateFormat({ weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(`${iso}T12:00:00`)) : "");
const dayMonth = (iso) => (isoOk(iso) ? dateFormat({ day: "numeric", month: "long" }).format(new Date(`${iso}T12:00:00`)) : "");
const monthTxt = (s) => { if (!/^\d{4}-\d{2}$/.test(s || "")) return ""; const x = dateFormat({ month: "long", year: "numeric" }).format(new Date(`${s}-15T12:00:00`)); return x.charAt(0).toUpperCase() + x.slice(1); };
/** « 48.32, 2.57 » as [lat, lon], else null. */
export const latLon = (s) => { const m = /^\s*(-?\d{1,2}(?:[.,]\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:[.,]\d+)?)\s*$/.exec(String(s || "")); if (!m) return null; const la = +m[1].replace(",", "."), lo = +m[2].replace(",", "."); return Math.abs(la) <= 90 && Math.abs(lo) <= 180 ? [la, lo] : null; };
const digits = (s) => String(s || "").replace(/[\s.\-()/]/g, "");
const phoneTxt = (s) => { const d = digits(s); if (/^0\d{9}$/.test(d)) return d.replace(/(\d{2})(?=\d)/g, "$1 "); if (/^\+33\d{9}$/.test(d)) return `+33 ${d.slice(3, 4)} ${d.slice(4).replace(/(\d{2})(?=\d)/g, "$1 ")}`; return String(s || "").trim(); };
export const URL_RE = /(https?:\/\/[^\s<>"]+)/g;
const urlOk = (s) => { try { const u = new URL(String(s).trim()); return /^https?:$/.test(u.protocol) && u.hostname.includes("."); } catch (e) { return false; } };
const money = (v) => `${nf(num(v), num(v) % 1 ? 2 : 0)} €`;
const meters = (v) => `${nf(num(v))} m`;

/** How a kind of value is typed: the input's type or keyboard, an example in the field. */
export const KINDS = {
  text: {}, int: { input: "numeric" }, dec: { input: "decimal" }, year: { input: "numeric", ph: "2018" },
  time: { type: "time" }, date: { type: "date" }, month: { type: "month" },
  url: { type: "url", ph: "https://" }, email: { type: "email" }, tel: { type: "tel", ph: "06 12 34 56 78" },
  gps: { input: "decimal", ph: "48.320455, 2.575751" }, money: { input: "decimal" },
};
/** Every short field: its kind, its unit (shown beside the field), its range; `fmt` how it is printed. */
export const FIELDS = {
  title: { kind: "text", req: true },
  date: { kind: "date", req: true },
  "map.scale": { kind: "int", prefix: "1/", min: 1000, max: 50000, usual: [4000, 5000, 7500, 10000, 15000], fmt: (v) => `1/${num(v)}` },
  "map.survey": { kind: "year", min: 1950, max: new Date().getFullYear() + 1, fmt: (v) => String(num(v)) },
  "map.update": { kind: "month", fmt: monthTxt },
  "map.equi": { kind: "dec", unit: "m", min: 0.5, max: 25, fmt: (v) => `${nf(num(v), num(v) % 1 ? 1 : 0)} ${t("ann.unit.meters")}` },
  "access.gps": { kind: "gps" },
  "access.toStart": { kind: "int", unit: "m", min: 0, max: 20000, fmt: meters },
  "access.fromFinish": { kind: "int", unit: "m", min: 0, max: 20000, fmt: meters },
  "park.dist": { kind: "int", unit: "m", min: 0, max: 20000, fmt: meters },
  "times.recFrom": { kind: "time" }, "times.recTo": { kind: "time" }, "times.startFrom": { kind: "time" }, "times.startTo": { kind: "time" }, "times.close": { kind: "time" },
  "circuits.comp": { kind: "int", min: 0, max: 60 },
  "circuits.disc": { kind: "int", min: 0, max: 60 },
  "c.length": { kind: "dec", unit: "km", min: 0.2, max: 40, fmt: (v) => `${nf(num(v), 2)} km` },
  "c.climb": { kind: "int", unit: "m", min: 0, max: 3000, fmt: (v) => String(num(v)) },
  "c.controls": { kind: "int", min: 1, max: 99 },
  "prices.chip": { kind: "money", unit: "€", min: 0, max: 1000, fmt: money },
  "entries.url": { kind: "url" },
  "entries.until": { kind: "date", fmt: dayMonth },
  "entries.untilTime": { kind: "time" },
  "contact.email": { kind: "email" },
  "contact.phone": { kind: "tel" },
};

/** What a value prints as on the announcement ("" when empty or not readable). */
export function shown(key, v) {
  const f = FIELDS[key] || {}, s = String(v ?? "").trim();
  if (!s || check(key, s).err) return "";
  if (f.fmt) return f.fmt(s);
  switch (f.kind) {
    case "int": case "year": return nf(num(s));
    case "dec": return nf(num(s), 2);
    case "time": return timeTxt(s);
    case "date": return numDate(s);
    case "tel": return phoneTxt(s);
    case "gps": { const p = latLon(s); return p ? `${p[0]}, ${p[1]}` : s; }
    default: return s;
  }
}
/** Whether a value can be printed: { err } or { warn }, each a sentence. */
export function check(key, v) {
  const f = FIELDS[key] || {}, s = String(v ?? "").trim();
  if (!s) return f.req ? { err: t("ann.err.required") } : {};
  const edge = (n) => `${f.prefix || ""}${nf(n)}${f.unit ? ` ${f.unit}` : ""}`;
  switch (f.kind) {
    case "int": case "year": case "dec": case "money": {
      const n = num(s);
      if (Number.isNaN(n) || !/^\s*(1\s*\/\s*)?[\d\s  .,]+\s*(km|m|€|eur|euros?|mètres?|metres?|meters?|meter)?\s*$/i.test(s)) return { err: t("ann.err.number") };
      if ((f.kind === "int" || f.kind === "year") && n % 1) return { err: t("ann.err.whole") };
      if ((f.min != null && n < f.min) || (f.max != null && n > f.max)) return { err: t("ann.err.range", { min: edge(f.min), max: edge(f.max) }) };
      if (f.usual && !f.usual.includes(n)) return { warn: t("ann.warn.scale", { list: f.usual.map((x) => `1/${x}`).join(", ") }) };
      return {};
    }
    case "time": return hm(s) ? {} : { err: t("ann.err.time") };
    case "date": return isoOk(s) ? {} : { err: t("ann.err.date") };
    case "month": return /^\d{4}-\d{2}$/.test(s) ? {} : { err: t("ann.err.date") };
    case "url": return urlOk(s) ? {} : { err: t("ann.err.url") };
    case "email": return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) ? {} : { err: t("ann.err.email") };
    case "tel": return /^(0\d{9}|\+\d{8,15})$/.test(digits(s)) ? {} : { err: t("ann.err.phone") };
    case "gps": { const p = latLon(s); if (!p) return { err: t("ann.err.gps") }; return p[0] > 41 && p[0] < 51.5 && p[1] > -5.5 && p[1] < 10 ? {} : { warn: t("ann.warn.gps") }; }
    default: return {};
  }
}
/** The checks between fields: [{ step, text, err }] — times in order, the entries closing before the race… */
export function crossChecks(a) {
  const out = [], m = (k) => mins(a.times[k]);
  if (m("recFrom") >= m("recTo")) out.push({ step: "access", err: true, text: t("ann.x.recOrder") });
  if (m("startFrom") >= m("startTo")) out.push({ step: "access", err: true, text: t("ann.x.startOrder") });
  if (m("startFrom") < m("recFrom")) out.push({ step: "access", text: t("ann.x.startBeforeRec") });
  if (m("close") <= m("startTo")) out.push({ step: "access", err: true, text: t("ann.x.closeEarly") });
  if (isoOk(a.entries.until) && isoOk(a.date) && a.entries.until > a.date) out.push({ step: "money", err: true, text: t("ann.x.entriesLate") });
  const n = (a.circuits.rows || []).filter((r) => r.name).length, comp = num(a.circuits.comp), disc = num(a.circuits.disc);
  if (n && !Number.isNaN(comp) && comp + (Number.isNaN(disc) ? 0 : disc) !== n) out.push({ step: "circuits", text: t("ann.x.count", { n: String(n) }) });
  return out;
}

const strip = (s) => String(s || "").replace(/\s*\(\d+\)\s*$/, "").trim();              // « MAREIGNER Franz (1247) » → the name
/** What Ozimut already knows of the race: the event, and in France its calendar entry (`e`: the agenda's row) and the map
 *  analysis's circuits (`courses`: [{ name, controls }]). */
export function prefill(ev, e = null, courses = []) {
  const a = empty();
  a.title = e?.manif || ev.name || "";
  a.date = ev.date || "";
  a.place = ev.place || e?.place || "";
  a.org = ev.club || e?.org || "";
  a.cn = e ? (e.cn ? "yes" : "no") : "";
  a.level = levelOf(`${e?.manif || ""} ${ev.name || ""}`, e?.groupe);
  const role = (k, name) => { const r = a.roles[["director", "referee", "controller", "setter", "gec"].indexOf(k)]; if (r && name) r.name = strip(name); };
  role("referee", e?.referee || e?.delegate);
  role("controller", e?.controller);
  a.access.signs = e?.flechage || "";
  if (Array.isArray(e?.gps) && latLon(`${e.gps[0]}, ${e.gps[1]}`)) a.access.gps = `${e.gps[0]}, ${e.gps[1]}`;
  a.contact = { name: e?.contact || "", email: e?.email || "", phone: e?.phone || "" };
  a.results = fromText(ev.site || e?.site || "");
  if (e?.reg?.url) a.entries = { url: e.reg.url, until: isoOk(String(e.reg.close || "").slice(0, 10)) ? String(e.reg.close).slice(0, 10) : "", untilTime: "", note: [] };
  const names = courses.length ? courses : (e?.reg?.circuits || []).map(([name]) => ({ name }));
  // (the course setting's figures, when its setters handed them over: length in m, climb, controls — pages/annonceorg.js)
  a.circuits.rows = names.filter((c) => c.name).map((c) => ({ name: c.name, length: c.length ? String(Math.round(c.length / 10) / 100) : "", climb: c.climb ? String(c.climb) : "", controls: c.controls ? String(c.controls) : "" }));
  if (a.circuits.rows.length) a.circuits.comp = String(a.circuits.rows.length);
  return a;
}
/** The level from the race's name first (« Régionale LD »), else the calendar's group (A championships … D district). */
function levelOf(name, groupe) {
  const n = String(name || "").toLowerCase(), g = String(groupe || "").toLowerCase();
  const LV = [["champ", /championnat/, /groupe a\b/], ["national", /nationale/, /groupe b\b/], ["regional", /r[ée]gionale/, /groupe c\b/], ["dept", /d[ée]partementale/, /groupe d\b/]];
  return (LV.find(([, re]) => re.test(n)) || LV.find(([, , re]) => re.test(g)) || [""])[0];
}

/** An announcement as kept (version 1: one text a field) made the current version, what could not be read kept as text. */
export function upgrade(x) {
  const a = empty();
  if (!x) return a;
  if (x.v >= 2) {
    for (const k of Object.keys(a)) if (x[k] !== undefined) a[k] = (a[k] && typeof a[k] === "object" && !Array.isArray(a[k])) ? { ...a[k], ...x[k] } : x[k];
    for (const k of RICH) { const ps = k.split("."), last = ps.pop(), o = ps.reduce((q, p) => q[p], a); o[last] = richOf(o[last]); }
    return a;
  }
  Object.assign(a, { title: x.title || "", date: x.date || "", place: x.place || "", cn: x.cn || "", org: x.org || "", roles: x.roles || a.roles,
    results: fromText(x.results), services: fromText(x.services), contact: { ...a.contact, ...(x.contact || {}) }, rules: fromText(x.rules), extra: fromText(x.extra) });
  a.level = LEVELS.find((k) => t(`ann.level.${k}`).toLowerCase() === String(x.level || "").toLowerCase()) || levelOf(x.level);
  const m = x.map || {}, n = (s) => (Number.isNaN(num(s)) ? "" : String(num(s)));
  a.map = { ...a.map, name: m.name || "", mapper: m.mapper || "", terrain: m.terrain || "", scale: n(m.scale), equi: n(m.equi), survey: /\b(19|20)\d\d\b/.exec(m.survey || "")?.[0] || "" };
  const c = x.access || {};
  a.access = { ...a.access, signs: c.signs || "", gps: latLon(c.gps) ? c.gps : "", toStart: n(c.toStart), fromFinish: n(c.fromFinish),
    parkings: String(c.parkings || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => { const d = /(\d[\d\s]*)\s*m\b/.exec(l); return { name: d ? l.slice(0, d.index).replace(/[\s:–-]+$/, "") : l, dist: d ? String(num(d[1])) : "" }; }) };
  const tm = x.times || {}, two = (s) => (String(s || "").match(/\d{1,2}\s*[h:]\s*\d{0,2}/g) || []).map((q) => { const v = hm(q.replace(/\s/g, "")); return v ? `${String(v[0]).padStart(2, "0")}:${String(v[1]).padStart(2, "0")}` : ""; });
  [a.times.recFrom = "", a.times.recTo = ""] = two(tm.reception); [a.times.startFrom = "", a.times.startTo = ""] = two(tm.start); [a.times.close = ""] = two(tm.close);
  const ci = x.circuits || {};
  a.circuits = { comp: n(ci.comp), disc: n(ci.disc), note: fromText(ci.note), rows: (ci.rows || []).map((r) => ({ name: r.name || "", length: n(r.length), climb: n(r.climb), controls: n(r.controls) })) };
  a.prices.text = fromText(typeof x.prices === "string" ? x.prices : "");
  a.entries.note = fromText(typeof x.entries === "string" ? x.entries : "");
  a.logos = { ...a.logos, org: x.logos?.org || null, partners: x.logos?.partners || [] };
  return a;
}

// ---- the document ----------------------------------------------------------------------------------------------------------
const range = (x, y) => (x && y ? t("ann.fmt.range", { a: x, b: y }) : x || y);
/** The document: its head, then blocks — { k: "sec", key, title, cols: [[item…], …], box? }, { k: "pair", secs: [sec, sec] },
 *  { k: "table" }, { k: "text", title, paras }. An item is a paragraph: { r: [runs], al?, ind?, box? }; a label is a bold run. */
export function doc(a) {
  const kv = (label, text, o = {}) => (String(text || "").trim() ? { r: [{ t: `${t("ui.colon", { a: label })} `, b: true }, { t: String(text).trim(), ...o }] } : null);
  const sec = (key, cols, extra = {}) => { const c = cols.map((col) => col.filter(Boolean)); return c.some((x) => x.length) || extra.box ? { k: "sec", key, title: t(`ann.s.${key}`), cols: c, ...extra } : null; };
  const blue = { b: true, c: "2E75B6" };
  const B = [];
  B.push(sec("general", [[kv(t("ann.l.org"), a.org, blue), ...a.roles.map((r) => kv(r.label, r.name, blue))]],
    a.cn ? { box: [t("ann.cn.1"), t("ann.cn.2"), "", t(a.cn === "yes" ? "ann.cn.yes" : "ann.cn.no")] } : {}));
  const m = a.map;
  B.push(sec("map", [[kv(t("ann.l.mapName"), m.name), kv(t("ann.l.survey"), shown("map.survey", m.survey)),
    kv(t("ann.l.mapper"), [m.mapper, m.update && t("ann.fmt.update", { d: shown("map.update", m.update) })].filter(Boolean).join(", "))],
    [kv(t("ann.l.scale"), shown("map.scale", m.scale)), kv(t("ann.l.equi"), shown("map.equi", m.equi)), kv(t("ann.l.terrain"), m.terrain)]]));
  const x = a.access, ll = latLon(x.gps);
  const access = sec("access", [[kv(t("ann.l.signs"), x.signs), ll ? { r: [{ t: `${ll[0]}, ${ll[1]}`, href: `https://www.openstreetmap.org/?mlat=${ll[0]}&mlon=${ll[1]}#map=16/${ll[0]}/${ll[1]}` }] } : null,
    ...(x.parkings || []).filter((p) => p.name || p.dist).map((p) => (p.dist ? { r: [{ t: `${t("ui.colon", { a: t("ann.fmt.park", { p: p.name || t("ann.l.parking") }) })} ${shown("park.dist", p.dist)}`, b: true }] } : { r: [{ t: p.name, b: true }] })),
    x.toStart || x.fromFinish ? { r: [] } : null,
    kv(t("ann.l.toStart"), shown("access.toStart", x.toStart)), kv(t("ann.l.fromFinish"), shown("access.fromFinish", x.fromFinish))]]);
  const h = a.times;
  const times = sec("times", [[kv(t("ann.l.reception"), range(shown("times.recFrom", h.recFrom), shown("times.recTo", h.recTo))),
    h.startFrom || h.startTo ? { r: [] } : null,
    kv(t("ann.l.start"), range(shown("times.startFrom", h.startFrom), shown("times.startTo", h.startTo))), kv(t("ann.l.close"), shown("times.close", h.close))]]);
  const c = a.circuits;
  const circ = sec("circuits", [[kv(t("ann.l.comp"), shown("circuits.comp", c.comp)), c.disc ? { r: [] } : null, kv(t("ann.l.disc"), shown("circuits.disc", c.disc)), ...trimRich(c.note)]]);
  const res = sec("results", [trimRich(a.results)]);
  const pair = (p, q) => (p && q ? { k: "pair", secs: [p, q] } : p || q);
  B.push(pair(access, times), pair(circ, res));
  B.push(sec("services", [trimRich(a.services)]));
  const P = a.prices;
  B.push(sec("prices", [[...trimRich(P.text), P.chip || P.chipNote ? { r: [] } : null,
    P.chip || P.chipNote ? { r: [{ t: `${t("ui.colon", { a: t("ann.l.chip") })} ${shown("prices.chip", P.chip)}`, b: true }, P.chipNote ? { t: ` ${P.chipNote}` } : null].filter(Boolean) } : null]]));
  const E = a.entries;
  const until = E.until ? t(E.untilTime ? "ann.fmt.until2" : "ann.fmt.until", { d: shown("entries.until", E.until), h: shown("entries.untilTime", E.untilTime) }) : "";
  B.push(sec("entries", [[E.url ? { r: [{ t: `${t("ann.l.online")} `, b: true }, { t: E.url, href: urlOk(E.url) ? E.url : "" }, until ? { t: ` ${until}`, b: true } : null].filter(Boolean) } : null,
    E.url && !richEmpty(E.note) ? { r: [] } : null, ...trimRich(E.note)]]));
  const k = a.contact;
  B.push(sec("contact", [[k.name || k.email || k.phone ? { r: [k.name && { t: `${k.name}   ` }, k.email && { t: k.email, href: `mailto:${k.email}` }, k.phone && { t: `   ${shown("contact.phone", k.phone) || k.phone}` }].filter(Boolean) } : null]]));
  const rows = (c.rows || []).filter((r) => r.name);
  if (rows.length) B.push({ k: "table", key: "circuits", title: t("ann.s.circuits"), head: [t("ann.c.name"), t("ann.c.length"), t("ann.c.climb"), t("ann.c.controls")],
    rows: rows.map((r) => [r.name, shown("c.length", r.length), shown("c.climb", r.climb), shown("c.controls", r.controls)]) });
  if (!richEmpty(a.rules)) B.push({ k: "text", title: t("ann.s.rules"), paras: trimRich(a.rules) });
  if (!richEmpty(a.extra)) B.push({ k: "text", title: "", paras: trimRich(a.extra) });
  return { level: a.level, title: a.title, date: numDate(a.date), place: a.place, blocks: B.filter(Boolean) };
}
/** Whether the template's page can be used as it is: a « Régionale » with both its logos. */
const asTemplate = (a) => a.level === "regional" && a.logos?.ffco !== false && a.logos?.disc !== false;

// ---- the page's geometry, in points from the page's top-left (measured on the template) ------------------------------------
const PW = 595.28, PH = 841.89, PX = PW / 1819;                       // the template's picture: 1819 × 2573 px for A4
const G = { top1: 120, top: 112, bottom: 768, icon: 28, text: 68, right: 562, col2icon: 300, col2: 340, box: [418, 564], size: 10 };
const ORANGE = [238 / 255, 119 / 255, 35 / 255];
const hexRgb = (h) => [0, 2, 4].map((i) => parseInt(String(h || "000000").slice(i, i + 2), 16) / 255);

// ---- PDF -----------------------------------------------------------------------------------------------------------------
let libs = null;
const pdfLibs = () => (libs ||= Promise.all([script(PDFLIB, "PDFLib"), script(FONTKIT, "fontkit")]).catch((e) => { libs = null; throw e; }));
const CARLITO = `${FONTSOURCE}/carlito@5.3.0/files`;
const fontFile = (sub, b, i) => `${CARLITO}/carlito-${sub}-${b ? 700 : 400}-${i ? "italic" : "normal"}.woff`;
const b64 = (dataUrl) => Uint8Array.from(atob(dataUrl.split(",")[1] || ""), (c) => c.charCodeAt(0));
const extOf = (dataUrl) => (/^data:image\/jpe?g/.test(dataUrl) ? "jpeg" : "png");

export async function pdfBlob(a) {
  const [{ PDFDocument, StandardFonts, rgb, PDFName, PDFString }, fontkit] = await pdfLibs();
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  pdf.setTitle(`${t("ann.d.head")} ${a.title || ""}`.trim());
  // the four faces of Carlito, each its Latin part and its extended Latin part; Helvetica if they cannot be read
  const faces = {};
  const fallback = { false: { false: await pdf.embedFont(StandardFonts.Helvetica), true: await pdf.embedFont(StandardFonts.HelveticaOblique) },
    true: { false: await pdf.embedFont(StandardFonts.HelveticaBold), true: await pdf.embedFont(StandardFonts.HelveticaBoldOblique) } };
  for (const b of [false, true]) for (const i of [false, true]) {
    try {
      const [lat, ext] = await Promise.all([bytesOf(fontFile("latin", b, i)), bytesOf(fontFile("latin-ext", b, i))]);
      faces[`${b}${i}`] = [await pdf.embedFont(lat, { subset: true }), await pdf.embedFont(ext, { subset: true })];
    } catch (e) { faces[`${b}${i}`] = null; }
  }
  // a run's text cut where its font changes: [{ text, font }]
  const pieces = (text, b, i) => {
    const F = faces[`${!!b}${!!i}`], out = [];
    for (const ch of String(text).replace(NB, " ").replace(/\t/g, "    ")) {
      let font = null;
      if (F) { const cp = ch.codePointAt(0); font = F.find((f) => f.embedder?.font?.hasGlyphForCodePoint?.(cp)) || null; }
      let c = ch;
      if (!font) { font = fallback[!!b][!!i]; try { font.encodeText(ch); } catch (e) { c = "?"; } }
      if (out.length && out[out.length - 1].font === font) out[out.length - 1].text += c; else out.push({ text: c, font });
    }
    return out;
  };
  const D = doc(a), whole = asTemplate(a);
  const img = async (bytes, png) => { try { return bytes ? (png ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes)) : null; } catch (e) { return null; } };
  const art = {};
  for (const k of Object.keys(ART)) if (k !== (whole ? "vide" : "fond")) art[k] = await img(await artBytes(k).catch(() => null), !["fond", "vide"].includes(k));
  const userImg = async (l) => (l?.data ? img(b64(l.data), extOf(l.data) === "png") : null);
  // the pictures inside the rich paragraphs (a label's logo in the rules), embedded once each
  const inPara = new Map();
  for (const b of D.blocks) for (const p of [...(b.cols || []).flat(), ...(b.secs || []).flatMap((x) => x.cols.flat()), ...(b.paras || [])]) if (p?.img?.data && !inPara.has(p.img.data)) inPara.set(p.img.data, await userImg(p.img));
  const orgLogo = await userImg(a.logos?.org);
  const orange = rgb(...ORANGE), ink = rgb(0, 0, 0), white = rgb(1, 1, 1);

  let page = null, y = 0, n = 0;
  const Y = (top) => PH - top;                                          // from the page's top to pdf-lib's bottom-up
  const text = (s, x, top, size, b, i, color = ink) => { let cx = x; for (const p of pieces(s, b, i)) { page.drawText(p.text, { x: cx, y: Y(top), size, font: p.font, color }); cx += p.font.widthOfTextAtSize(p.text, size); } return cx - x; };
  const width = (s, size, b, i) => pieces(s, b, i).reduce((w, p) => w + p.font.widthOfTextAtSize(p.text, size), 0);
  const newPage = () => {
    page = pdf.addPage([PW, PH]); n += 1;
    if (whole) { if (art.fond) page.drawImage(art.fond, { x: 0, y: 0, width: PW, height: PH }); }
    else {
      // the template's page with its band and logos cleared, then the band's words and the logos chosen at their places
      if (art.vide) page.drawImage(art.vide, { x: 0, y: 0, width: PW, height: PH });
      if (art.bande) page.drawImage(art.bande, { x: 420 * PX, y: Y(126 * PX), width: 482 * PX, height: 74 * PX });
      if (D.level) {
        if (art.etoile) page.drawImage(art.etoile, { x: 912 * PX, y: Y(126 * PX), width: 30 * PX, height: 74 * PX });
        const word = t(`ann.level.${D.level}`).toUpperCase(), s = Math.min(22, 106 / Math.max(1, width(word, 1, true)));
        text(word, 957 * PX, 121 * PX, s, true, false, orange);
      }
      if (a.logos?.disc && art.copied) page.drawImage(art.copied, { x: 1295 * PX, y: Y(269 * PX), width: 172 * PX, height: 209 * PX });
      if (a.logos?.ffco && art.ffco) page.drawImage(art.ffco, { x: 1487 * PX, y: Y(278 * PX), width: 272 * PX, height: 218 * PX });
    }
    y = n === 1 ? G.top1 : G.top;
    if (n === 1) {
      if (orgLogo) { const k = Math.min(86 / orgLogo.width, 90 / orgLogo.height), w = orgLogo.width * k; page.drawImage(orgLogo, { x: 28 + (86 - w) / 2, y: Y(34 + orgLogo.height * k), width: w, height: orgLogo.height * k }); }
      let ty = 59;
      for (const [s, size] of [[D.title, 13.5], [D.date, 11], [D.place, 11]]) {
        if (!s) continue;
        const fs = Math.min(size, 290 / Math.max(1, width(s, 1, true)));
        text(s, 270 - width(s, fs, true) / 2, ty, fs, true);
        ty += 14;
      }
    }
  };
  const linkAt = (x, top, w, h, url) => {
    const annot = pdf.context.obj({ Type: "Annot", Subtype: "Link", Rect: [x, Y(top + h), x + w, Y(top)], Border: [0, 0, 0], A: { Type: "Action", S: "URI", URI: PDFString.of(url) } });
    const ref = pdf.context.register(annot), arr = page.node.lookup(PDFName.of("Annots"));
    if (arr) arr.push(ref); else page.node.set(PDFName.of("Annots"), pdf.context.obj([ref]));
  };
  // a paragraph's runs, its addresses made links: [{ t, b, i, u, c, s, href }]
  const runsOf = (p) => (p.r || []).flatMap((r) => (r.href !== undefined ? [r.href ? { c: "0563C1", u: true, ...r } : r] : String(r.t || "").split(URL_RE).map((q, k) => (k % 2 ? { ...r, t: q, href: q, u: true, c: "0563C1" } : { ...r, t: q }))).filter((r) => r.t));
  // a paragraph laid over lines of `width`: [{ words: [{ text, w, ... }], w, h, spaces }]
  const lay = (p, wid) => {
    const words = [];
    for (const r of runsOf(p)) {
      const size = r.s || G.size;
      for (const [k, w] of String(r.t).split(/( +)/).entries()) {
        if (!w) continue;
        const ps = pieces(w, r.b, r.i);
        words.push({ ...r, text: w, ps, size, space: k % 2 === 1, w: ps.reduce((s, q) => s + q.font.widthOfTextAtSize(q.text, size), 0) });
      }
    }
    const L = [];
    let line = [], lw = 0;
    const flush = () => { while (line.length > 1 && line[line.length - 1].space) lw -= line.pop().w; L.push({ words: line, w: lw }); line = []; lw = 0; };
    for (const w of words) {
      if (lw + w.w > wid && line.length && !w.space) flush();
      if (!line.length && w.space && L.length) continue;
      line.push(w); lw += w.w;
    }
    if (line.length || !L.length) flush();
    for (const l of L) l.h = Math.max(G.size, ...l.words.map((w) => w.size)) * 1.22;
    return L;
  };
  const imgH = (p) => Math.min(200, Math.max(12, p.img.ht || 54));
  const paraH = (p, wid) => (p.img ? imgH(p) + 4 : lay(p, wid - (p.ind || 0)).reduce((s, l) => s + l.h, 0) + (p.box ? 6 : 0));
  const drawPara = (p, x, wid, top) => {
    if (p.img) {
      const im = inPara.get(p.img.data), h = imgH(p);
      if (im) { const w = Math.min(wid, im.width * h / im.height), ind = p.ind || 0; const px = p.al === "right" ? x + wid - w : p.al === "center" ? x + ind + (wid - ind - w) / 2 : x + ind; page.drawImage(im, { x: px, y: Y(top + 2 + h), width: w, height: w * im.height / im.width }); }
      return top + h + 4;
    }
    const ind = p.ind || 0, L = lay(p, wid - ind - (p.box ? 8 : 0));
    let ty = top + (p.box ? 3 : 0);
    const bx = x + ind;
    L.forEach((l, li) => {
      const free = wid - ind - (p.box ? 8 : 0) - l.w, spaces = l.words.filter((w) => w.space).length;
      let cx = bx + (p.box ? 4 : 0) + (p.al === "center" ? free / 2 : p.al === "right" ? free : 0);
      const extra = p.al === "both" && li < L.length - 1 && spaces ? free / spaces : 0;
      for (const w of l.words) {
        const base = ty + l.h * 0.8, color = rgb(...hexRgb(w.c));
        if (!w.space) {
          let px = cx;
          for (const q of w.ps) { page.drawText(q.text, { x: px, y: Y(base), size: w.size, font: q.font, color }); px += q.font.widthOfTextAtSize(q.text, w.size); }
          if (w.href) linkAt(cx, ty, w.w, l.h, w.href);
        }
        if (w.u) page.drawLine({ start: { x: cx, y: Y(base + 1.4) }, end: { x: cx + w.w + (w.space ? extra : 0), y: Y(base + 1.4) }, thickness: 0.5, color });
        cx += w.w + (w.space ? extra : 0);
      }
      ty += l.h;
    });
    if (p.box) { page.drawRectangle({ x: bx, y: Y(ty + 3), width: wid - ind, height: ty + 3 - top, borderColor: ink, borderWidth: 0.8 }); ty += 3; }
    return ty;
  };
  const colH = (items, wid) => items.reduce((h, p) => h + paraH(p, wid), 0);
  const drawCol = (items, x, wid, top) => items.reduce((ty, p) => drawPara(p, x, wid, ty), top);
  const header = (key, title, iconX, textX, top) => {
    if (art[key]) { const im = art[key], k = 30 / Math.max(im.width, im.height); page.drawImage(im, { x: iconX, y: Y(top + 2 + im.height * k), width: im.width * k, height: im.height * k }); }
    const tt = title.toUpperCase(), w = width(tt, 11, true);
    page.drawRectangle({ x: textX, y: Y(top + 20), width: w + 10, height: 17, color: orange });
    text(tt, textX + 4, top + 15, 11, true, false, white);
    return top + 22;
  };
  const need = (h) => { if (y + h > G.bottom) newPage(); };

  newPage();
  for (const b of D.blocks) {
    if (b.k === "sec") {
      const two = b.cols.length > 1, half = (G.right - G.text) / 2, colW = two ? half - 6 : (b.box ? G.box[0] - 8 : G.right) - G.text;
      const h = 22 + Math.max(...b.cols.map((c) => colH(c, colW)), b.box ? 86 : 0);
      need(Math.min(h, 60) + 20);
      if (b !== D.blocks[0]) y += 20;
      const top = header(b.key, b.title, G.icon, G.text, y);
      if (b.box) {
        page.drawRectangle({ x: G.box[0], y: Y(top + 80), width: G.box[1] - G.box[0], height: 82, color: orange });
        b.box.forEach((s, i) => { if (s) text(s, (G.box[0] + G.box[1]) / 2 - width(s, 10, true) / 2, top + 22 + i * 14, 10, true, false, white); });
      }
      if (!two && top + colH(b.cols[0], colW) > G.bottom) {          // a long section: paragraph by paragraph over the pages
        y = top;
        for (const p of b.cols[0]) { need(paraH(p, colW)); y = drawPara(p, G.text, colW, y); }
      } else {
        y = Math.max(...b.cols.map((c, i) => drawCol(c, i ? G.text + half + 6 : G.text, colW, top)), b.box ? top + 82 : 0);
      }
    } else if (b.k === "pair") {
      const w1 = G.col2icon - G.text - 8, w2 = G.right - G.col2;
      need(22 + Math.max(colH(b.secs[0].cols[0], w1), colH(b.secs[1].cols[0], w2)) + 20);
      y += 20;
      const t1 = header(b.secs[0].key, b.secs[0].title, G.icon, G.text, y), t2 = header(b.secs[1].key, b.secs[1].title, G.col2icon, G.col2, y);
      y = Math.max(drawCol(b.secs[0].cols[0], G.text, w1, t1), drawCol(b.secs[1].cols[0], G.col2, w2, t2));
    } else if (b.k === "table") {
      need(22 + 20 + 15 * Math.min(4, b.rows.length) + 16);
      y += 16;
      y = header(b.key, b.title, G.icon - 4, G.icon + 4 + 30, y) + 6;
      const x0 = 34, W = G.right - x0, cw = W / 4;
      const row = (cells, head) => {
        const rh = head ? 17 : 14, size = head ? 12 : 10;
        if (y + rh > G.bottom) { newPage(); if (!head) row(b.head, true); }
        cells.forEach((c, i) => {
          let s = String(c || "");
          while (s.length > 1 && width(s, size, head) > cw - 6) s = s.slice(0, -1);
          page.drawRectangle({ x: x0 + i * cw, y: Y(y + rh), width: cw, height: rh, borderColor: ink, borderWidth: 0.6 });
          text(s, x0 + i * cw + (cw - width(s, size, head)) / 2, y + rh - (head ? 4 : 3.5), size, head);
        });
        y += rh;
      };
      row(b.head, true);
      for (const r of b.rows) row(r, false);
    } else if (b.k === "text") {
      y += 16;
      need(30);
      if (b.title) { text(`${t("ui.colon", { a: b.title.toUpperCase() })}`, 34, y + 10, 10, true); y += 13; }
      for (const p of b.paras) { need(paraH(p, G.right - 34)); y = drawPara(p, 34, G.right - 34, y); }
    }
  }
  // the partners' logos in a grey band
  const partners = [];
  for (const l of a.logos?.partners || []) { const im = await userImg(l); if (im) partners.push(im); }
  if (partners.length) {
    const h = 42, gap = 12, x0 = 34, W = G.right + 6 - x0;
    const sized = partners.map((im) => { const k = Math.min(96 / im.width, h / im.height); return { im, w: im.width * k, ih: im.height * k }; });
    const rows = [[]];
    let rw = 0;
    for (const s of sized) { if (rw + s.w > W - 24 && rows[rows.length - 1].length) { rows.push([]); rw = 0; } rows[rows.length - 1].push(s); rw += s.w + gap; }
    const bandH = rows.length * (h + 12) + 12;
    need(bandH + 18);
    y += 18;
    page.drawRectangle({ x: x0, y: Y(y + bandH), width: W, height: bandH, color: rgb(0.85, 0.85, 0.85) });
    rows.forEach((r, i) => {
      let x = x0 + (W - (r.reduce((s, q) => s + q.w, 0) + gap * (r.length - 1))) / 2;
      const top = y + 12 + i * (h + 12);
      for (const s of r) { page.drawImage(s.im, { x, y: Y(top + (h + s.ih) / 2), width: s.w, height: s.ih }); x += s.w + gap; }
    });
    y += bandH;
  }
  return new Blob([await pdf.save()], { type: "application/pdf" });
}

// ---- the page's preview: the PDF's own pages ---------------------------------------------------------------------------
let pdfjsP = null;
/** Draws the announcement's pages into `host` (the PDF made and read again: what is shown is what is downloaded). */
export async function previewInto(host, a) {
  const blob = await pdfBlob(a);
  pdfjsP ||= import(/* webpackIgnore: true */ PDFJS).then((m) => { m.GlobalWorkerOptions.workerSrc = PDFJS_WORKER; return m; });
  const pdfjs = await pdfjsP;
  const P = await pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise;
  const frag = document.createDocumentFragment(), ratio = Math.min(2, window.devicePixelRatio || 1);
  for (let i = 1; i <= P.numPages; i += 1) {
    const pg = await P.getPage(i), vp = pg.getViewport({ scale: 1.4 * ratio }), c = document.createElement("canvas");
    c.width = vp.width; c.height = vp.height; c.className = "ann-page";
    await pg.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise;
    frag.appendChild(c);
  }
  host.replaceChildren(frag);
  P.destroy();
}

// ---- Word ----------------------------------------------------------------------------------------------------------------
const X = (v) => String(v ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, " ").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const OR = "EE7723", HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const TW = (pt) => Math.round(pt * 20), EMU = (pt) => Math.round(pt * 12700);
const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';

export async function docxBlob(a) {
  const { zipSync, strToU8 } = await script(FFLATE, "fflate");
  const D = doc(a), whole = asTemplate(a);
  const rels = { doc: [], h1: [], h2: [] }, media = [];
  let nDraw = 0;
  const addMedia = (bytes, ext) => { const name = `image${media.length + 1}.${ext}`; media.push({ name, bytes }); return name; };
  const relTo = (part, type, target, ext) => { const id = `rId${10 + rels[part].length}`; rels[part].push({ id, type, target, ext }); return id; };
  const pic = (rid, cx, cy) => `<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${nDraw}" name="p${nDraw}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic>`;
  const inline = (part, name, wPt, hPt) => { nDraw += 1; const rid = relTo(part, "image", `media/${name}`), cx = EMU(wPt), cy = EMU(hPt); return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${nDraw}" name="Image ${nDraw}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>${pic(rid, cx, cy)}</wp:inline></w:drawing></w:r>`; };
  // a picture placed on the page; behind the text when `behind`
  const anchor = (part, name, xPt, yPt, wPt, hPt, behind) => {
    nDraw += 1; const rid = relTo(part, "image", `media/${name}`), cx = EMU(wPt), cy = EMU(hPt);
    return `<w:r><w:drawing><wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="${behind ? 1 : 100 + nDraw}" behindDoc="${behind ? 1 : 0}" locked="1" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="page"><wp:posOffset>${EMU(xPt)}</wp:posOffset></wp:positionH><wp:positionV relativeFrom="page"><wp:posOffset>${EMU(yPt)}</wp:posOffset></wp:positionV><wp:extent cx="${cx}" cy="${cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:wrapNone/><wp:docPr id="${nDraw}" name="Image ${nDraw}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>${pic(rid, cx, cy)}</wp:anchor></w:drawing></w:r>`;
  };
  const rPr = (r) => `<w:rPr>${r.b ? "<w:b/><w:bCs/>" : ""}${r.i ? "<w:i/><w:iCs/>" : ""}${r.c && r.c !== "000000" ? `<w:color w:val="${r.c}"/>` : ""}${r.s ? `<w:sz w:val="${Math.round(r.s * 2)}"/><w:szCs w:val="${Math.round(r.s * 2)}"/>` : ""}${r.u ? '<w:u w:val="single"/>' : ""}${r.fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${r.fill}"/>` : ""}</w:rPr>`;
  const run = (text, r = {}) => `<w:r>${rPr(r)}<w:t xml:space="preserve">${X(text)}</w:t></w:r>`;
  const runs = (p, part = "doc") => (p.r || []).map((r) => {
    if (r.href) return `<w:hyperlink r:id="${relTo(part, "hyperlink", r.href, true)}">${run(r.t, { ...r, c: "0563C1", u: true })}</w:hyperlink>`;
    return String(r.t || "").split(URL_RE).map((q, k) => (!q ? "" : k % 2 ? `<w:hyperlink r:id="${relTo(part, "hyperlink", q, true)}">${run(q, { ...r, c: "0563C1", u: true })}</w:hyperlink>` : run(q, r))).join("");
  }).join("");
  const BOX = `<w:pBdr>${["top", "left", "bottom", "right"].map((s) => `<w:${s} w:val="single" w:sz="6" w:space="2" w:color="000000"/>`).join("")}</w:pBdr>`;
  const para = (body, { al, ind, box, before = 0, after = 0, keep } = {}) => `<w:p><w:pPr>${keep ? "<w:keepNext/>" : ""}${box ? BOX : ""}<w:spacing w:before="${before}" w:after="${after}" w:line="240" w:lineRule="auto"/>${ind ? `<w:ind w:left="${TW(ind)}"/>` : ""}${al && al !== "left" ? `<w:jc w:val="${al}"/>` : ""}</w:pPr>${body}</w:p>`;
  const item = (p) => (p.img?.data ? para(inline("doc", addMedia(b64(p.img.data), extOf(p.img.data)), (p.img.w || 1) * (p.img.ht || 54) / (p.img.h || 1), p.img.ht || 54), p) : para(runs(p), p));
  const noB = `<w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"].map((s) => `<w:${s} w:val="nil"/>`).join("")}</w:tblBorders>`;
  const cell = (w, body, { fill, span, vAlign } = {}) => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${span ? `<w:gridSpan w:val="${span}"/>` : ""}${fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${fill}"/>` : ""}${vAlign ? `<w:vAlign w:val="${vAlign}"/>` : ""}</w:tcPr>${body || "<w:p/>"}</w:tc>`;
  const table = (cols, rows, borders) => `<w:tbl><w:tblPr><w:tblW w:w="${cols.reduce((s, c) => s + c, 0)}" w:type="dxa"/>${borders || noB}<w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="30" w:type="dxa"/><w:right w:w="30" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${cols.map((c) => `<w:gridCol w:w="${c}"/>`).join("")}</w:tblGrid>${rows.join("")}</w:tbl>`;
  const icons = {};
  for (const k of ["general", "map", "access", "times", "circuits", "results", "services", "prices", "entries", "contact"]) icons[k] = addMedia(await artBytes(k), "png");
  const label = (s) => para(run(` ${s.toUpperCase()} `, { b: true, c: "FFFFFF", s: 11, fill: OR }), { keep: true });
  const icon = (k) => para(inline("doc", icons[k], 30, 30 * 0.85), { keep: true });
  const L = TW(G.icon - 4), R = TW(PW - G.right - 2), W = TW(PW) - L - R, IC = TW(G.text - G.icon + 4);
  let body = "";
  const gap = (n = 200) => para("", { before: n });
  const col = (items) => items.map(item).join("") || "<w:p/>";
  for (const b of D.blocks) {
    if (b.k === "sec") {
      body += gap();
      if (b.box) {
        const bw = TW(G.box[1] - G.box[0]), mid = W - IC - bw - 160;
        body += table([IC, mid, 160, bw], [`<w:tr>${cell(IC, icon(b.key))}${cell(mid, label(b.title), { vAlign: "center" })}${cell(160, "")}${cell(bw, "")}</w:tr>`,
          `<w:tr>${cell(IC, "")}${cell(mid, col(b.cols[0]))}${cell(160, "")}${cell(bw, b.box.map((s) => para(run(s, { b: true, c: "FFFFFF" }), { al: "center" })).join(""), { fill: OR, vAlign: "center" })}</w:tr>`]);
      } else if (b.cols.length > 1) {
        const half = Math.floor((W - IC) / 2);
        body += table([IC, half, W - IC - half], [`<w:tr>${cell(IC, icon(b.key))}${cell(W - IC, label(b.title), { span: 2, vAlign: "center" })}</w:tr>`,
          `<w:tr>${cell(IC, "")}${cell(half, col(b.cols[0]))}${cell(W - IC - half, col(b.cols[1]))}</w:tr>`]);
      } else {
        body += table([IC, W - IC], [`<w:tr>${cell(IC, icon(b.key))}${cell(W - IC, label(b.title), { vAlign: "center" })}</w:tr>`,
          `<w:tr>${cell(IC, "")}${cell(W - IC, col(b.cols[0]))}</w:tr>`]);
      }
    } else if (b.k === "pair") {
      const c1 = TW(G.col2icon - G.text), c3 = TW(G.col2 - G.col2icon), c4 = W - IC - c1 - c3, [s1, s2] = b.secs;
      body += gap() + table([IC, c1, c3, c4], [`<w:tr>${cell(IC, icon(s1.key))}${cell(c1, label(s1.title), { vAlign: "center" })}${cell(c3, icon(s2.key))}${cell(c4, label(s2.title), { vAlign: "center" })}</w:tr>`,
        `<w:tr>${cell(IC, "")}${cell(c1, col(s1.cols[0]))}${cell(c3, "")}${cell(c4, col(s2.cols[0]))}</w:tr>`]);
    } else if (b.k === "table") {
      body += gap(240) + para(inline("doc", icons.circuits, 30, 30 * 0.85) + run(` ${b.title.toUpperCase()} `, { b: true, c: "FFFFFF", s: 11, fill: OR }), { keep: true, after: 80 });
      const cw = Math.floor(W / 4), bd = `<w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"].map((x) => `<w:${x} w:val="single" w:sz="6" w:color="000000"/>`).join("")}</w:tblBorders>`;
      body += table([cw, cw, cw, cw], [`<w:tr><w:trPr><w:tblHeader/></w:trPr>${b.head.map((x) => cell(cw, para(run(x, { b: true, s: 12 }), { al: "center" }))).join("")}</w:tr>`,
        ...b.rows.map((r) => `<w:tr><w:trPr><w:cantSplit/></w:trPr>${r.map((x) => cell(cw, para(run(x || ""), { al: "center" }))).join("")}</w:tr>`)], bd);
    } else if (b.k === "text") {
      body += gap(240);
      if (b.title) body += para(run(t("ui.colon", { a: b.title.toUpperCase() }), { b: true }));
      body += b.paras.map(item).join("");
    }
  }
  // the partners' logos in a grey band
  const partners = (a.logos?.partners || []).filter((l) => l?.data);
  if (partners.length) {
    const logos = partners.map((l) => { const name = addMedia(b64(l.data), extOf(l.data)), k = Math.min(90 / (l.w || 1), 38 / (l.h || 1)); return inline("doc", name, (l.w || 1) * k, (l.h || 1) * k) + run("    "); }).join("");
    body += gap(240) + table([W], [`<w:tr>${cell(W, para(logos, { al: "center", before: 160, after: 160 }), { fill: "D9D9D9" })}</w:tr>`]);
  }
  // the headers: the template's page, its band and logos (cleared and redrawn when the level or the logos differ); the first
  // page's also the race's title lines and the organiser's logo
  const fond = addMedia(await artBytes(whole ? "fond" : "vide"), "jpeg");
  const extra = whole ? {} : {
    bande: addMedia(await artBytes("bande"), "png"), etoile: D.level ? addMedia(await artBytes("etoile"), "png") : "",
    ffco: a.logos?.ffco ? addMedia(await artBytes("ffco"), "png") : "", cop: a.logos?.disc ? addMedia(await artBytes("copied"), "png") : "" };
  const org = a.logos?.org?.data ? addMedia(b64(a.logos.org.data), extOf(a.logos.org.data)) : "";
  const headerXml = (part, first) => {
    let pics = anchor(part, fond, 0, 0, PW, PH, true), band = "";
    if (!whole) {
      pics += anchor(part, extra.bande, 420 * PX, 52 * PX, 482 * PX, 74 * PX);
      if (extra.etoile) pics += anchor(part, extra.etoile, 912 * PX, 52 * PX, 30 * PX, 74 * PX);
      if (extra.cop) pics += anchor(part, extra.cop, 1295 * PX, 60 * PX, 172 * PX, 209 * PX);
      if (extra.ffco) pics += anchor(part, extra.ffco, 1487 * PX, 60 * PX, 272 * PX, 218 * PX);
      if (D.level) { const w = t(`ann.level.${D.level}`).toUpperCase(); band = run(w, { b: true, c: OR, s: Math.min(22, Math.floor(106 / (w.length * 0.62))) }); }
    }
    if (first && org) { const l = a.logos.org, k = Math.min(86 / (l.w || 1), 90 / (l.h || 1)); pics += anchor(part, org, 28 + (86 - (l.w || 1) * k) / 2, 34, (l.w || 1) * k, (l.h || 1) * k); }
    // the band's level word where the template's is, then the race's lines centred under it
    let x = `<w:p><w:pPr><w:spacing w:before="0" w:after="0"/><w:ind w:left="${TW(957 * PX) - L}"/></w:pPr>${pics}${band || run(" ", { s: 24 })}</w:p>`;
    let firstLine = true;
    if (first) for (const [s, size] of [[D.title, 13.5], [D.date, 11], [D.place, 11]]) if (s) { x += para(run(s, { b: true, s: size }), { al: "center", before: firstLine ? TW(10) : 0 }).replace("<w:jc ", `<w:ind w:left="${TW(120) - L}" w:right="${TW(PW - 420) - R}"/><w:jc `); firstLine = false; }
    return `${HEAD}<w:hdr ${NS}>${x}</w:hdr>`;
  };
  const h1 = headerXml("h1", true), h2 = headerXml("h2", false);
  const idH1 = relTo("doc", "header", "header1.xml"), idH2 = relTo("doc", "header", "header2.xml");
  const sect = `<w:sectPr><w:headerReference w:type="first" r:id="${idH1}"/><w:headerReference w:type="default" r:id="${idH2}"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="${TW(G.top)}" w:right="${R}" w:bottom="${TW(PH - G.bottom)}" w:left="${L}" w:header="${TW(16)}" w:footer="${TW(20)}" w:gutter="0"/><w:titlePg/></w:sectPr>`;
  const docXml = `${HEAD}<w:document ${NS}><w:body>${body}${sect}</w:body></w:document>`;
  const styles = `${HEAD}<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri" w:eastAsia="Calibri"/><w:sz w:val="20"/><w:szCs w:val="20"/><w:lang w:val="${X(locale())}"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>`;
  const T = { image: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/image", hyperlink: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink", header: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" };
  const relXml = (list, extraRel = "") => `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${extraRel}${list.map((r) => `<Relationship Id="${r.id}" Type="${T[r.type]}" Target="${X(r.target)}"${r.ext ? ' TargetMode="External"' : ""}/>`).join("")}</Relationships>`;
  const files = {
    "[Content_Types].xml": `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/><Override PartName="/word/header2.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/></Types>`,
    "_rels/.rels": `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
    "word/_rels/document.xml.rels": relXml(rels.doc, '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'),
    "word/_rels/header1.xml.rels": relXml(rels.h1),
    "word/_rels/header2.xml.rels": relXml(rels.h2),
    "word/document.xml": docXml, "word/header1.xml": h1, "word/header2.xml": h2, "word/styles.xml": styles,
  };
  const zip = zipSync({ ...Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)])), ...Object.fromEntries(media.map((m) => [`word/media/${m.name}`, m.bytes])) });
  return new Blob([zip], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
}

/** The file saved on the device (an `<a download>` clicked: the app's share sheet catches it as every export). */
export function save(blob, filename) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
