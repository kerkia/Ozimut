// The clubs' websites (docs/sites/design.md — the contract: « Storage », « Addresses », « Who sees what »): storage, names,
// access, publication, images, articles, sub-sites, visit counts, the demo sites, and the resolution of a public address.
// Used by the builder's API (functions/api/sites/[[path]].js) and the serving Function (functions/[site]/[[path]].js).
//
// R2 (cn-state), a site's key being the org's id (« 42 »), « <org>~<sub> » for an event sub-site, « pv-<10 base36> » for an
// administrator's private preview (no org; meta.preview, meta.ref; a secret address « <name>-<8 base36> »), « demo-<name> » for
// a demo (a file of the repository, never R2):
//   sites/<key>/site.json        meta { key, org, sub, slug, kind, name, state, draftRev, pubRev, pubAt, by, byName, updated,
//                                subs, oldNames, parent }; its summary in custom metadata
//   sites/<key>/draft.json       { rev, at, by, doc } — the document being edited (PUT with base = rev: 409 on a mismatch)
//   sites/<key>/pub.json         the published document (what is served)
//   sites/<key>/v/<n>.json       each publication's document (the last 30), { at, by, name, note } in custom metadata
//   sites/<key>/posts/<id>.json  an article; its summary in custom metadata (one R2 list lists them)
//   sites/<key>/img/<sha>[.t]    an upload and its thumbnail; { w, h, alt, credit, by, at, minors, type } in custom metadata
//   sites/<key>/stats/<yyyy-mm>.json   { days: { DD: { <page>: n } }, refs: { <host>: n } } — counts only, never an address
//   sites/<key>/log.json         [{ at, by, name, what, note?, ref? }], the last 200
//   site-slug/<name>.json        { key } — or { key, moved: "<new name>" } for a name given up (a 301)
//
// Every R2 key is built here from parts checked by KEY, SHA, POST_ID, SLUG: nothing a request sends reaches a key unchecked.

import { BLOCKS, PAGE_MODELS, SITE_MODELS, PAGE_RESERVED, SLUG, ART, MODEL_PROPS } from "../../site/assets/js/sitekit/schema.js";
import * as SAN from "../../site/assets/js/sitekit/sanitize.js";
import { isAdmin, nowIso } from "./api.js";
import { can, inForce, roleSet } from "./orgs.js";
import { RESERVED_SET, siteName } from "./sitenames.js";
import { indexOnPublish } from "./sitesearch.js";

export { siteName, RESERVED_SET };
export const PFX = "sites/";
export const SLUG_PFX = "site-slug/";
export const KEY = /^\d{1,9}(~[a-z0-9][a-z0-9-]{2,39})?$/;
export const DEMO_KEY = /^demo-[a-z0-9][a-z0-9-]{1,59}$/;
/** A private preview's key (docs/sites/design.md « Private previews »): an administrator's site of no org. */
export const PREVIEW_KEY = /^pv-[a-z0-9]{10}$/;
export const isPreviewKey = (key) => typeof key === "string" && PREVIEW_KEY.test(key);
export const SHA = /^[a-f0-9]{64}$/;
export const POST_ID = /^[a-z0-9]{10}$/;
export const POST_SLUG = /^[a-z0-9][a-z0-9-]{0,79}$/;
export const PAGE_SLUG = /^[a-z0-9][a-z0-9-]{0,59}$/;
export const LANGS = ["fr", "en", "de", "es"];
export const STATES = ["draft", "published", "suspended"];
export const POST_STATES = ["draft", "proposed", "published"];
export const MAX_IMG = 8 * 1024 * 1024, MAX_THUMB = 600 * 1024, MAX_DOC = 1_500_000, MAX_POST = 400_000;
const MAX_VERSIONS = 30, MAX_LOG = 200, MAX_POSTS = 2000, MAX_SUBS = 12;
/** The image types taken (never SVG: it can carry a script) and their magic numbers. */
export const IMG_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
/** A site's quota in bytes (images and articles): env SITES_QUOTA_MB, 500 MB. */
export const quota = (env) => Math.max(1, Number(env.SITES_QUOTA_MB) || 500) * 1024 * 1024;

const JSON_TYPE = { httpMetadata: { contentType: "application/json" } };
const ALPHA = "abcdefghijkmnpqrstuvwxyz23456789";
export const uid = (n = 10) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => ALPHA[b % ALPHA.length]).join("");
const ok = (key) => typeof key === "string" && (KEY.test(key) || PREVIEW_KEY.test(key));
/** `n` random lowercase base36 characters (a preview's key and address). */
const B36 = "abcdefghijklmnopqrstuvwxyz0123456789";
export const rand36 = (n) => [...crypto.getRandomValues(new Uint8Array(n * 2))].filter((b) => b < 252).slice(0, n)
  .map((b) => B36[b % 36]).join("").padEnd(n, "0");
const at = (key, rest) => `${PFX}${key}/${rest}`;
export const orgOfKey = (key) => Number(String(key).split("~")[0]) || 0;
const nameOfUser = (u) => (u ? String(u.display_name || `${u.first_name || ""} ${u.last_name || ""}`).trim().slice(0, 80) : "");
const parisDay = (d = new Date()) => d.toLocaleDateString("en-CA", { timeZone: "Europe/Paris" });

async function getJson(env, key) {
  const o = await env.BUCKET.get(key);
  if (!o) return null;
  try { return { v: await o.json(), etag: o.etag, custom: o.customMetadata || {} }; } catch (e) { return null; }
}
const putJson = (env, key, v, opts = {}) => env.BUCKET.put(key, JSON.stringify(v), { ...JSON_TYPE, ...opts });
const wait = (i) => new Promise((r) => setTimeout(r, 15 + Math.random() * 40 * i));

/** Custom metadata within R2's 2 KB: strings, the longest values cut first. */
function fit(meta, cut = []) {
  const out = {};
  for (const [k, v] of Object.entries(meta)) if (v !== undefined && v !== null) out[k] = String(v);
  const size = () => new TextEncoder().encode(JSON.stringify(out)).length;
  for (const k of cut) while (size() > 1900 && out[k]) out[k] = out[k].slice(0, Math.floor(out[k].length * 0.7));
  return out;
}

// ---- access -------------------------------------------------------------------------------------------------------------
/** May the account build sites at all (the contract: the administrators while SITES_OPEN is not "1")? */
export const sitesAllowed = (env, user) => !!user && (env.SITES_OPEN === "1" || isAdmin(env, user));
/** May the account use `right` (site | write | member | manage…) on the org's site? `org` may be a private preview's key
 *  (« pv-… »): every right there is the administrators' alone. */
export async function canSite(env, user, org, right) {
  if (isPreviewKey(org)) return !!user && isAdmin(env, user);
  if (!sitesAllowed(env, user) || !(Number(org) > 0)) return false;
  return can(env, user, Number(org), right);
}
/** Is the account a member of the org in force (the members' blocks, the members' area)? */
export async function isMember(env, user, org) {
  if (!user || !(Number(org) > 0)) return false;
  try { return await can(env, user, Number(org), "member"); } catch (e) { return false; }
}

// ---- meta -----------------------------------------------------------------------------------------------------------------
const metaCustom = (m) => fit({ key: m.key, org: m.org, sub: m.sub || "", slug: m.slug || "", kind: m.kind || "", name: m.name || "",
  state: m.state, draftRev: m.draftRev || 0, pubRev: m.pubRev || 0, pubAt: m.pubAt || "", by: m.by || 0, updated: m.updated || "",
  ...(m.preview ? { preview: "1", ref: m.ref || "" } : {}) }, ["name"]);
export async function loadMeta(env, key) {
  if (!ok(key)) return null;
  return (await getJson(env, at(key, "site.json")))?.v || null;
}
export async function saveMeta(env, meta) {
  if (!ok(meta?.key)) throw new Error("bad key");
  meta.updated = nowIso();
  await putJson(env, at(meta.key, "site.json"), meta, { customMetadata: metaCustom(meta) });
  return meta;
}
/** Change the meta in place (read, `fn(meta)`, written back only if nobody wrote meanwhile). -> the meta, or { error }. */
export async function mutateMeta(env, key, fn) {
  if (!ok(key)) return { error: "not found" };
  for (let i = 0; i < 10; i++) {
    if (i) await wait(i);
    const cur = await getJson(env, at(key, "site.json"));
    if (!cur) return { error: "not found" };
    const r = await fn(cur.v);
    if (r?.error) return r;
    cur.v.updated = nowIso();
    const put = await putJson(env, at(key, "site.json"), cur.v, { customMetadata: metaCustom(cur.v), onlyIf: { etagMatches: cur.etag } });
    if (put) return cur.v;
  }
  return { error: "busy" };
}

// ---- names ----------------------------------------------------------------------------------------------------------------
export const slugify = (s, n = 40) => String(s || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase()
  .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, n).replace(/-+$/, "");

/** Who holds a name: { key, moved? } or null (a demo's name: { key: "demo-…", demo: true }). */
export async function nameHolder(env, origin, name) {
  if (!SLUG.test(String(name || ""))) return null;
  const demo = (await demoIndex(env, origin)).find((d) => d.slug === name && !d.parent);
  if (demo) return { key: demo.key, demo: true };
  const s = await getJson(env, `${SLUG_PFX}${name}.json`);
  return s?.v?.key ? { key: String(s.v.key), moved: s.v.moved || "" } : null;
}
/**
 * May `name` be the address of the site `key` of org `org`? -> "" (yes) or "invalid" | "reserved" | "taken". The trainings'
 * names (trainclub-slug/) count: one club holds one name, so another club's training name is taken, its own is free.
 */
export async function nameState(env, origin, name, { key = "", org = 0 } = {}) {
  name = String(name || "");
  if (!SLUG.test(name)) return "invalid";
  if (RESERVED_SET.has(name)) return "reserved";
  const h = await nameHolder(env, origin, name);
  if (h && h.key !== key) return "taken";
  const t = await getJson(env, `trainclub-slug/${name}.json`);
  if (t && Number(t.v?.org) !== Number(org || orgOfKey(key))) return "taken";
  return "";
}
/** Take a name for `key` (a name the site held before taken back). -> true, or false when someone was quicker. */
async function claimName(env, name, key) {
  const cur = await getJson(env, `${SLUG_PFX}${name}.json`);
  if (cur && cur.v?.key !== key) return false;
  const put = await putJson(env, `${SLUG_PFX}${name}.json`, { key, at: nowIso() },
    { onlyIf: cur ? { etagMatches: cur.etag } : { etagDoesNotMatch: "*" } });
  return !!put;
}
/** A free name proposed for an org: its trainings' name when it has one, else its own name, a number added while taken. */
export async function proposeName(env, origin, org, orgName) {
  const t = await getJson(env, `trainclub/${Number(org) || 0}.json`);
  const cands = [];
  if (t?.v?.slug) cands.push(String(t.v.slug));
  const base = slugify(orgName, 34);
  if (base.length >= 3) cands.push(base, base.replace(/-/g, ""));
  cands.push(`club${Number(org)}`);
  for (const c of [...new Set(cands)]) if (!(await nameState(env, origin, c, { org }))) return c;
  for (let i = 2; i < 40; i++) {
    const c = `${(base.length >= 3 ? base : `club${org}`).slice(0, 36)}${i}`;
    if (!(await nameState(env, origin, c, { org }))) return c;
  }
  return "";
}
/** Rename a (main) site: the new name taken, the old ones answering « moved » (301) to it. -> meta or { error }. */
export async function rename(env, origin, key, name, user) {
  const meta = await loadMeta(env, key);
  if (!meta) return { error: "not found" };
  if (meta.sub) return { error: "sub" };
  if (meta.preview) return { error: "preview" };          // a preview's address is changed by relinkPreview only
  name = String(name || "").trim().toLowerCase();
  if (name === meta.slug) return meta;
  const st = await nameState(env, origin, name, { key, org: meta.org });
  if (st) return { error: st };
  if (!(await claimName(env, name, key))) return { error: "taken" };
  const old = [...new Set([meta.slug, ...(meta.oldNames || [])].filter((n) => n && n !== name))].slice(-10);
  for (const n of old) {
    const cur = await getJson(env, `${SLUG_PFX}${n}.json`);
    if (cur && cur.v?.key === key) await putJson(env, `${SLUG_PFX}${n}.json`, { key, moved: name, at: nowIso() });
  }
  const out = await mutateMeta(env, key, (m) => { m.slug = name; m.oldNames = old; });
  if (!out.error) await appendLog(env, key, user, "rename", { ref: name });
  return out;
}

// ---- the demo sites (files of the repository) ------------------------------------------------------------------------------
let DEMO = null, DEMO_AT = 0;
const DEMO_DOCS = new Map();
const assetJson = async (env, origin, path) => {
  try {
    const res = await env.ASSETS.fetch(new URL(path, origin));
    if (!res.ok) return null;
    return await res.json();
  } catch (e) { return null; }
};
/** The demo sites: [{ slug, key, parent? }] (site/assets/sites/demo/index.json), kept five minutes. */
export async function demoIndex(env, origin) {
  if (DEMO && Date.now() - DEMO_AT < 300e3) return DEMO;
  const d = env.ASSETS ? await assetJson(env, origin, "/assets/sites/demo/index.json") : null;
  const list = (Array.isArray(d?.sites) ? d.sites : []).filter((s) => SLUG.test(String(s?.slug || "")) && DEMO_KEY.test(String(s?.key || ""))
    && (!s.parent || SLUG.test(String(s.parent))))
    .map((s) => ({ slug: s.slug, key: s.key, ...(s.parent ? { parent: s.parent } : {}) }));
  DEMO = list; DEMO_AT = Date.now();
  return DEMO;
}
/** A demo site's document and articles: { doc, posts } or null. Its folder is its key less « demo- ». */
export async function demoSite(env, origin, entry) {
  if (!entry || !DEMO_KEY.test(entry.key)) return null;
  const c = DEMO_DOCS.get(entry.key);
  if (c && Date.now() - c.at < 300e3) return c.v;
  const dir = entry.key.slice(5);
  const doc = await assetJson(env, origin, `/assets/sites/demo/${dir}/site.json`);
  if (!doc || typeof doc !== "object") return null;
  const p = await assetJson(env, origin, `/assets/sites/demo/${dir}/posts.json`);
  const posts = (Array.isArray(p) ? p : Array.isArray(p?.posts) ? p.posts : []).filter((x) => x && POST_SLUG.test(String(x.slug || "")))
    .map((x) => ({ ...x, state: "published" }));
  const v = { doc, posts };
  DEMO_DOCS.set(entry.key, { v, at: Date.now() });
  return v;
}

// ---- cleaning a site document (the builder's and the publication's) ------------------------------------------------------------
const CTL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;
const str = (v, n) => (typeof v === "string" ? v : typeof v === "number" && Number.isFinite(v) ? String(v) : "").replace(CTL, "").slice(0, n);
const line = (v, n) => str(v, n).replace(/[\r\n\t]+/g, " ");
const DATE = /^\d{4}-\d{2}-\d{2}$/, TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const bool = (v) => v === true || v === 1 || v === "1" || v === "true";
const num = (v, lo = -1e9, hi = 1e9) => (v === "" || v === null || v === undefined || !Number.isFinite(Number(v)) ? null : Math.min(hi, Math.max(lo, Number(v))));
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** An image ref: "" none, "img:<sha>" the site's upload, "art:<name>" Ozimut's drawing, "/assets/sites/demo/<site>/<file>" a demo's picture. */
export const imageRef = (v) => {
  const s = line(v, 220).trim();
  if (!s) return "";
  if (/^img:[a-f0-9]{64}$/.test(s)) return s;
  if (/^art:[a-z][a-z0-9-]{0,30}$/.test(s) && ART.includes(s.slice(4))) return s;   // Ozimut's own drawings
  if (/^\/assets\/sites\/demo\/[a-z0-9][a-z0-9-]{0,59}\/[A-Za-z0-9][A-Za-z0-9_-]{0,99}(\.[A-Za-z0-9]{1,5}){0,2}$/.test(s)) return s;
  return "";
};
/** A link's target: a page of the site (« agenda », « 3jours/programme »), « / », « #anchor », https, mailto, ozimut:… ; else "". */
export function cleanHref(v) {
  const s = line(v, 500).trim();
  if (!s) return "";
  if (s === "/" || /^#[A-Za-z0-9_-]{1,60}$/.test(s)) return s;
  if (/^[a-z0-9][a-z0-9-]*(\/[a-z0-9][a-z0-9.-]*){0,3}(#[A-Za-z0-9_-]{1,60})?$/.test(s) && !s.includes("..")) return s;
  if (/^ozimut:[a-z]{2,20}(:[A-Za-z0-9_~-]{1,80})?$/.test(s)) return s;
  if (/^mailto:[^\s<>"'`]{3,200}$/i.test(s)) return s;
  if (/^https:\/\//i.test(s)) {
    try { const u = new URL(s); if (u.protocol === "https:" && u.hostname && !u.username && !u.password) return u.href; } catch (e) { /* none */ }
  }
  return "";
}
const sanitizer = () => SAN.sanitize || SAN.sanitizeHtml || SAN.clean || SAN.default || null;
/** Rich text through the kit's allowlist (sitekit/sanitize.js); without it, nothing of the markup is kept. */
export function cleanHtml(v, n = 200000) {
  const s = str(v, n);
  const f = sanitizer();
  if (typeof f === "function") { try { return String(f(s) ?? ""); } catch (e) { /* escaped below */ } }
  return esc(s.replace(/<[^>]*>/g, " "));
}
const DEFAULT_TRUE = new Set(["filters", "signup", "request", "finder", "booking", "tiers", "overall", "tracking", "relays", "pyramid", "seasons", "progress"]);

function cleanField(name, type, opt, v, depth) {
  switch (type) {
    case "text":
      if (name === "href" || name === "url") return cleanHref(v);
      if (name === "file") return imageRef(v) || cleanHref(v);
      return line(v, 400);
    case "long": return str(v, 20000);
    case "rich": return cleanHtml(v);
    case "image": return imageRef(v);
    case "link": return v && typeof v === "object" ? { label: line(v.label, 200), href: cleanHref(v.href) } : { label: "", href: "" };
    case "bool": return bool(v);
    case "number": return num(v);
    case "date": return DATE.test(String(v || "")) ? String(v) : "";
    case "time": return TIME.test(String(v || "")) ? String(v) : "";
    case "color": return /^#[0-9a-fA-F]{6}$/.test(String(v || "")) ? String(v).toLowerCase() : "";
    case "page": return v === "" || PAGE_SLUG.test(String(v || "")) ? String(v || "") : "";
    case "select": return opt?.options?.includes(String(v)) ? String(v) : opt?.options?.[0] ?? "";
    case "list": return Array.isArray(v) && depth < 3 ? v.slice(0, 200).map((row) => cleanProps(opt?.of || [], row, depth + 1)) : [];
    default: return line(v, 200);
  }
}
/** A block's props by its fields (schema.BLOCKS); a key the schema does not name kept only as a short plain value. */
export function cleanProps(fields, props, depth = 0) {
  const out = {};
  if (!props || typeof props !== "object" || Array.isArray(props)) return out;
  const known = new Set();
  for (const [name, type, opt] of fields) {
    known.add(name);
    if (Object.prototype.hasOwnProperty.call(props, name)) out[name] = cleanField(name, type, opt, props[name], depth);
  }
  let extra = 0;
  for (const [k, v] of Object.entries(props)) {
    if (known.has(k) || !/^[A-Za-z][A-Za-z0-9_]{0,30}$/.test(k) || extra >= 20) continue;
    if (typeof v === "boolean") out[k] = v;
    else if (typeof v === "number" && Number.isFinite(v)) out[k] = v;
    else if (typeof v === "string") out[k] = line(v, 200);
    else continue;
    extra++;
  }
  return out;
}
/** Plain data (a drawn map's outlines): numbers, booleans, short strings, arrays and objects, bounded. */
function cleanData(v, depth = 0) {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  if (typeof v === "boolean") return v;
  if (typeof v === "string") return line(v, 300);
  if (depth > 6 || v === null || typeof v !== "object") return null;
  if (Array.isArray(v)) return v.slice(0, 20000).map((x) => cleanData(x, depth + 1));
  const out = {};
  let n = 0;
  for (const [k, x] of Object.entries(v)) { if (/^[A-Za-z0-9_-]{1,40}$/.test(k) && n++ < 60) out[k] = cleanData(x, depth + 1); }
  return out;
}
const ENUM = (v, list, d) => (list.includes(v) ? v : d);
const fontName = (v) => (typeof v === "string" && /^[A-Za-z0-9 +-]{1,60}$/.test(v) ? v : "");
function cleanTheme(t) {
  t = t && typeof t === "object" ? t : {};
  const color = (v, d) => (/^#[0-9a-fA-F]{6}$/.test(String(v || "")) ? String(v).toLowerCase() : d);
  let fonts = "default";
  if (typeof t.fonts === "string" && /^[a-z0-9-]{1,40}$/.test(t.fonts)) fonts = t.fonts;
  else if (t.fonts && typeof t.fonts === "object") fonts = { head: fontName(t.fonts.head), body: fontName(t.fonts.body) };
  return {
    preset: /^[a-z0-9-]{1,30}$/.test(String(t.preset || "")) ? t.preset : "default",
    primary: color(t.primary, "#2f6b3a"), accent: color(t.accent, "#e8641c"),
    warmth: num(t.warmth, -1, 1) ?? 0, fonts, scale: num(t.scale, 0.9, 1.15) ?? 1, radius: num(t.radius, 0, 24) ?? 8,
    density: ENUM(t.density, ["compact", "regular", "airy"], "regular"),
    header: ENUM(t.header, ["bar", "centered", "overlay", "rail"], "bar"),
    hero: ENUM(t.hero, ["image", "split", "type", "map"], "image"),
    motif: ENUM(t.motif, ["contours", "north", "flags", "symbols", "none"], "contours"),
    images: ENUM(t.images, ["natural", "duotone", "mono"], "natural"),
    mode: ENUM(t.mode, ["auto", "light", "dark"], "auto"),
  };
}
function cleanIdentity(i) {
  i = i && typeof i === "object" ? i : {};
  const socials = {};
  for (const [k, v] of Object.entries(i.socials && typeof i.socials === "object" ? i.socials : {})) {
    if (/^[a-z]{2,20}$/.test(k) && Object.keys(socials).length < 12) { const h = cleanHref(v); if (/^https:/.test(h)) socials[k] = h; }
  }
  const mail = line(i.mail, 200).trim();
  const legal = i.legal && typeof i.legal === "object" ? i.legal : {};
  return {
    logo: imageRef(i.logo), ...(i.logoDark ? { logoDark: imageRef(i.logoDark) } : {}), ...(i.mark ? { mark: imageRef(i.mark) } : {}),
    address: str(i.address, 500), mail: /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]{2,}$/.test(mail) ? mail : "",
    org: /^[A-Za-z0-9]{1,12}$/.test(String(i.org || "")) ? String(i.org) : "",
    socials,
    legal: { publisher: line(legal.publisher, 200), director: line(legal.director, 200), siret: /^[0-9 ]{0,20}$/.test(String(legal.siret || "")) ? String(legal.siret || "") : "" },
  };
}
function cleanSettings(s) {
  s = s && typeof s === "object" ? s : {};
  const pd = s.publicData && typeof s.publicData === "object" ? s.publicData : {};
  return {
    index: s.index !== false, membersArea: s.membersArea !== false, contact: s.contact !== false, review: bool(s.review),
    publicData: { results: pd.results !== false, ranking: ENUM(pd.ranking, ["members", "public", "off"], "members"), minors: ENUM(pd.minors, ["initial", "full"], "initial"),
      games: ENUM(pd.games, ["members", "public"], "members") },
    hidden: (Array.isArray(s.hidden) ? s.hidden : []).map((x) => line(x, 40)).filter((x) => /^[A-Za-z0-9_-]{1,40}$/.test(x)).slice(0, 1000),
  };
}
function cleanBlock(b, problems, where, strict) {
  if (!b || typeof b !== "object") return null;
  const def = BLOCKS[b.type];
  if (!def) { problems.push({ where, what: "type", type: line(b.type, 40) }); return null; }
  const out = { id: /^[A-Za-z0-9_-]{1,40}$/.test(String(b.id || "")) ? String(b.id) : uid(8), type: b.type, props: cleanProps(def.fields, b.props) };
  if (bool(b.hidden)) out.hidden = true;
  if (Array.isArray(b.when)) { const w = b.when.filter((x) => ["before", "during", "after"].includes(x)); if (w.length) out.when = [...new Set(w)]; }
  if (bool(b.members)) out.members = true;
  if (b.tr && typeof b.tr === "object") {
    const tr = {};
    for (const l of LANGS) if (b.tr[l] && typeof b.tr[l] === "object") tr[l] = cleanProps(def.fields, b.tr[l]);
    if (Object.keys(tr).length) out.tr = tr;
  }
  return out;
}
/**
 * A site document cleaned for storing: every field by its type, rich text through the kit's sanitiser, links and image refs
 * checked, what the schema does not know dropped. -> { doc, problems: [{ where, what }] } (problems refuse a publication; a
 * draft is stored anyway). opts.subs: the sub-sites' names (no page may take one).
 */
export function cleanDoc(src, { subs = [] } = {}) {
  const problems = [];
  const d = src && typeof src === "object" && !Array.isArray(src) ? src : {};
  const langs = [...new Set((Array.isArray(d.langs) ? d.langs : []).filter((l) => LANGS.includes(l)))];
  const lang = LANGS.includes(d.lang) ? d.lang : langs[0] || "fr";
  if (!langs.includes(lang)) langs.unshift(lang);
  const pages = [], slugs = new Set();
  const srcPages = Array.isArray(d.pages) ? d.pages.slice(0, 80) : [];
  if (!srcPages.length) problems.push({ where: "pages", what: "empty" });
  srcPages.forEach((p, i) => {
    if (!p || typeof p !== "object") return;
    let slug = i === 0 ? "" : line(p.slug, 60).toLowerCase();
    if (i > 0) {
      if (!PAGE_SLUG.test(slug)) { problems.push({ where: `pages.${i}`, what: "slug" }); slug = slugify(p.title, 50) || `page-${i}`; }
      if (PAGE_RESERVED.includes(slug) || subs.includes(slug)) { problems.push({ where: `pages.${i}`, what: "reserved", slug }); slug = `${slug}-${i}`; }
      if (slugs.has(slug)) { problems.push({ where: `pages.${i}`, what: "duplicate", slug }); slug = `${slug}-${i}`; }
    }
    slugs.add(slug);
    const blocks = (Array.isArray(p.blocks) ? p.blocks.slice(0, 120) : []).map((b, j) => cleanBlock(b, problems, `pages.${i}.blocks.${j}`)).filter(Boolean);
    const page = { id: /^[A-Za-z0-9_-]{1,40}$/.test(String(p.id || "")) ? String(p.id) : uid(8), slug, title: line(p.title, 200),
      description: line(p.description, 500), blocks };
    if (bool(p.hidden)) page.hidden = true;
    if (bool(p.members)) page.members = true;
    if (p.tr && typeof p.tr === "object") {
      const tr = {};
      for (const l of LANGS) if (p.tr[l] && typeof p.tr[l] === "object") tr[l] = { title: line(p.tr[l].title, 200), description: line(p.tr[l].description, 500) };
      if (Object.keys(tr).length) page.tr = tr;
    }
    pages.push(page);
  });
  const nav = (Array.isArray(d.nav) ? d.nav.slice(0, 40) : []).map((n) => (n && typeof n === "object" ? {
    page: line(n.page, 60), ...(n.label ? { label: line(n.label, 80) } : {}), ...(bool(n.hidden) ? { hidden: true } : {}),
    ...(n.tr && typeof n.tr === "object" ? { tr: Object.fromEntries(LANGS.filter((l) => typeof n.tr[l] === "string").map((l) => [l, line(n.tr[l], 80)])) } : {}),
  } : null)).filter((n) => n && slugs.has(n.page));
  const maps = {};
  if (d.maps && typeof d.maps === "object") for (const [k, v] of Object.entries(d.maps)) if (/^[a-z0-9-]{1,40}$/.test(k) && Object.keys(maps).length < 20) maps[k] = cleanData(v);
  const doc = {
    v: 1, kind: ENUM(d.kind, ["club", "small", "committee", "event"], "club"),
    name: line(d.name, 200), short: line(d.short, 60), tagline: line(d.tagline, 300), lang, langs,
    identity: cleanIdentity(d.identity), theme: cleanTheme(d.theme), nav, pages, maps, settings: cleanSettings(d.settings),
  };
  if (d.event && typeof d.event === "object") {
    doc.event = { start: DATE.test(String(d.event.start || "")) ? d.event.start : "", end: DATE.test(String(d.event.end || "")) ? d.event.end : "",
      place: line(d.event.place, 200), parent: SLUG.test(String(d.event.parent || "")) ? d.event.parent : "" };
  }
  if (!doc.name) problems.push({ where: "name", what: "empty" });
  if (JSON.stringify(doc).length > MAX_DOC) problems.push({ where: "doc", what: "size" });
  return { doc, problems };
}

// ---- a new site from a model ----------------------------------------------------------------------------------------------
/** The address of a page model when the builder names none (the builder sends the words of its language in `texts`). */
const DEFAULT_PAGE_SLUG = { club: "club", join: "join", school: "school", trainings: "trainings", agenda: "agenda", results: "results",
  maps: "maps", events: "events", news: "news", partners: "partners", contact: "contact", comClubs: "clubs", comCalendar: "calendar",
  comCourses: "courses", comSchools: "schools", comChallenge: "challenge", comFormations: "formations", comGear: "gear", comMaps: "maps",
  evProgramme: "programme", evInfo: "info", evEntries: "entries", evCome: "access", evLive: "live", evHelp: "volunteers" };
/** A page model's own cards (docs/sites/design.md « The trainings page of a new site »): the « ozimut » block of « trainings »
 *  shows the tools one trains with at home — clubsite/model.js modelProps, whose words come in `texts`. */
const OZ_AT_HOME = { ozTrainings: true, ozAgenda: false, ozClub: false, ozRanking: false, ozAnalyses: true, ozMymaps: true, ozGames: true,
  ozLearn: true, ozVma: false, ozVirtuoz: true };
const modelCards = (pm, type) => (pm === "trainings" && type === "ozimut" ? OZ_AT_HOME : {});
/** A block's props as the catalogue sets them when added: empty texts, the first option, a few lists on. */
export function defaultProps(type) {
  const out = {};
  for (const [name, t, opt] of BLOCKS[type]?.fields || []) {
    out[name] = t === "select" ? opt.options[0] : t === "bool" ? DEFAULT_TRUE.has(name) : t === "number" ? (name === "count" ? 6 : name === "mapSeed" ? 1 + Math.floor(Math.random() * 99999) : null)
      : t === "list" ? [] : t === "link" ? { label: "", href: "" } : "";
  }
  return out;
}
/**
 * A site document made from a model of schema.SITE_MODELS. `texts` (the builder's words, so that no text lives here):
 * { name, short, tagline, lang, pages: { <page model>: { title, slug, description } }, blocks: { <type>: { <field>: value } } }.
 */
export function newDoc(model, { name = "", kind = "", lang = "fr", org = "", texts = {} } = {}) {
  const T = texts && typeof texts === "object" ? texts : {};
  const pagesT = T.pages && typeof T.pages === "object" ? T.pages : {}, blocksT = T.blocks && typeof T.blocks === "object" ? T.blocks : {};
  const used = new Set();
  const pages = (SITE_MODELS[model] || SITE_MODELS.club).map((pm, i) => {
    const pt = pagesT[pm] && typeof pagesT[pm] === "object" ? pagesT[pm] : {};
    let slug = i === 0 ? "" : line(pt.slug, 60).toLowerCase();
    if (i > 0 && (!PAGE_SLUG.test(slug) || PAGE_RESERVED.includes(slug))) slug = DEFAULT_PAGE_SLUG[pm] || slugify(pm) || `page-${i}`;
    while (used.has(slug)) slug = `${slug}-${i}`;
    used.add(slug);
    const blocks = (PAGE_MODELS[pm] || []).filter((t) => BLOCKS[t]).map((t) => {
      const given = blocksT[t] && typeof blocksT[t] === "object" ? cleanProps(BLOCKS[t].fields, blocksT[t]) : {};
      const art = (MODEL_PROPS[pm] && MODEL_PROPS[pm][t]) || {};   // a model's drawings (schema.js MODEL_PROPS)
      return { id: uid(8), type: t, props: { ...defaultProps(t), ...modelCards(pm, t), ...art, ...given } };
    });
    return { id: uid(8), slug, title: line(pt.title, 200) || pm, description: line(pt.description, 500), blocks };
  });
  const k = ["club", "small", "committee", "event"].includes(kind) ? kind : ["club", "small", "committee", "event"].includes(model) ? model : "club";
  const doc = {
    v: 1, kind: k, name: line(T.name, 200) || line(name, 200), short: line(T.short, 60), tagline: line(T.tagline, 300),
    lang: LANGS.includes(T.lang || lang) ? T.lang || lang : "fr", langs: [LANGS.includes(T.lang || lang) ? T.lang || lang : "fr"],
    identity: { logo: "", address: "", mail: "", org: /^[A-Za-z0-9]{1,12}$/.test(String(org || "")) ? String(org) : "", socials: {},
      legal: { publisher: line(T.name, 200) || line(name, 200), director: "", siret: "" } },
    theme: cleanTheme(T.theme), nav: pages.slice(1).map((p) => ({ page: p.slug })), pages, maps: {},
    settings: cleanSettings({}),
  };
  return cleanDoc(doc).doc;
}

// ---- creation, draft, publication -----------------------------------------------------------------------------------------
/**
 * A site created for an org (main: `sub` empty) or an event sub-site, from a model; the main site takes `name` (else one
 * proposed). -> { meta, draft } or { error }.
 */
export async function createSite(env, origin, { org, orgName = "", orgCode = "", sub = "", model, name = "", texts = {}, user }) {
  org = Number(org);
  if (!(org > 0)) return { error: "org" };
  if (!SITE_MODELS[model]) return { error: "model" };
  let key = String(org), parent = null;
  if (sub) {
    sub = String(sub).toLowerCase();
    if (!SLUG.test(sub) || PAGE_RESERVED.includes(sub)) return { error: "invalid" };
    parent = await loadMeta(env, key);
    if (!parent) return { error: "no parent" };
    if ((parent.subs || []).length >= MAX_SUBS) return { error: "too many" };
    const pd = await loadDraft(env, key), pub = await getJson(env, at(key, "pub.json"));
    if ([...(pd?.doc?.pages || []), ...(pub?.v?.pages || [])].some((p) => p?.slug === sub)) return { error: "taken" };
    key = `${org}~${sub}`;
  }
  if (await loadMeta(env, key)) return { error: "exists", key };
  if (!sub) {
    name = String(name || "").trim().toLowerCase() || await proposeName(env, origin, org, orgName);
    const st = name ? await nameState(env, origin, name, { key, org }) : "invalid";
    if (st) return { error: st };
    if (!(await claimName(env, name, key))) return { error: "taken" };
  }
  const doc = newDoc(model, { name: orgName, lang: texts?.lang || "fr", org: orgCode, texts });
  if (sub) doc.event = { start: "", end: "", place: "", parent: parent.slug || "" };
  const now = nowIso();
  const meta = { key, org, sub, slug: sub || name, kind: doc.kind, name: doc.name, state: "draft", draftRev: 1, pubRev: 0, pubAt: "",
    by: user?.id || 0, byName: nameOfUser(user), created: now, subs: [], oldNames: [], ...(sub ? { parent: String(org) } : {}) };
  // the draft first, then the meta: a site is only listed once it is whole
  await putJson(env, at(key, "draft.json"), { rev: 1, at: now, by: user?.id || 0, doc });
  const put = await putJson(env, at(key, "site.json"), { ...meta, updated: now }, { customMetadata: metaCustom(meta), onlyIf: { etagDoesNotMatch: "*" } });
  if (!put) return { error: "exists", key };
  if (sub) await mutateMeta(env, String(org), (m) => { m.subs = [...new Set([...(m.subs || []), sub])]; });
  await appendLog(env, key, user, "create", { ref: model });
  return { meta: await loadMeta(env, key), draft: { rev: 1, at: now, doc } };
}

// ---- private previews (docs/sites/design.md « Private previews »): an administrator's site of no org, at a secret address --------
/** A preview's address: `<name>-<8 random base36>`, the name part cut so that the whole is a valid site name. */
function previewName(name) {
  let part = slugify(name, 31);
  if (part.length < 1) part = "apercu";
  return `${part}-${rand36(8)}`;
}
/** Take a fresh secret address for `key` (a few tries: a collision is all but impossible). -> the name, or "". */
async function claimPreviewName(env, origin, base, key) {
  for (let i = 0; i < 6; i++) {
    const n = previewName(base);
    if (await nameState(env, origin, n, { key })) continue;
    if (await claimName(env, n, key)) return n;
  }
  return "";
}
const PREVIEW_REF = /^[A-Za-z0-9]{1,12}$/;
/**
 * A private preview created by an administrator: key « pv-… », no org, `ref` the association's code it shows, a secret
 * address. `model` the site model (club by default; committee when the code is a département's). -> { meta, draft } or { error }.
 */
export async function createPreview(env, origin, { name = "", ref = "", model = "", texts = {}, user } = {}) {
  name = line(name, 120).trim();
  if (!name) return { error: "invalid" };
  ref = String(ref || "").trim().toUpperCase();
  if (ref && !PREVIEW_REF.test(ref)) return { error: "invalid" };
  if (!SITE_MODELS[model]) model = /^(\d{2,3}|2[AB])$/.test(ref) ? "committee" : "club";
  let key = "";
  for (let i = 0; i < 6 && !key; i++) { const k = `pv-${rand36(10)}`; if (!(await env.BUCKET.head(at(k, "site.json")))) key = k; }
  if (!key) return { error: "busy" };
  const slug = await claimPreviewName(env, origin, name, key);
  if (!slug) return { error: "busy" };
  const doc = newDoc(model, { name, lang: texts?.lang || "fr", org: ref, texts: { name, ...(texts && typeof texts === "object" ? texts : {}) } });
  const now = nowIso();
  const meta = { key, org: 0, sub: "", slug, kind: doc.kind, name: doc.name, state: "draft", draftRev: 1, pubRev: 0, pubAt: "",
    by: user?.id || 0, byName: nameOfUser(user), created: now, subs: [], oldNames: [], preview: true, ref };
  await putJson(env, at(key, "draft.json"), { rev: 1, at: now, by: user?.id || 0, doc });
  const put = await putJson(env, at(key, "site.json"), { ...meta, updated: now }, { customMetadata: metaCustom(meta), onlyIf: { etagDoesNotMatch: "*" } });
  if (!put) return { error: "exists", key };
  await appendLog(env, key, user, "create", { ref: "preview" });
  return { meta: await loadMeta(env, key), draft: { rev: 1, at: now, doc } };
}
/** A new secret address for a preview; the old one deleted (404 from now on — never a 301). -> meta or { error }. */
export async function relinkPreview(env, origin, key, user) {
  const meta = await loadMeta(env, key);
  if (!meta || !meta.preview) return { error: "not found" };
  const slug = await claimPreviewName(env, origin, meta.name || meta.slug.replace(/-[a-z0-9]{8}$/, ""), key);
  if (!slug) return { error: "busy" };
  const old = [meta.slug, ...(meta.oldNames || [])].filter((n) => n && n !== slug);
  const out = await mutateMeta(env, key, (m) => { m.slug = slug; m.oldNames = []; });
  if (out.error) { await env.BUCKET.delete(`${SLUG_PFX}${slug}.json`); return out; }
  for (const n of old) {
    const cur = await getJson(env, `${SLUG_PFX}${n}.json`);
    if (cur?.v?.key === key) await env.BUCKET.delete(`${SLUG_PFX}${n}.json`);
  }
  await appendLog(env, key, user, "relink");
  return out;
}
/** Every preview's meta (newest first). */
export async function allPreviews(env) {
  const out = [];
  for (const k of (await allKeys(env)).filter(isPreviewKey)) { const m = await loadMeta(env, k); if (m) out.push(m); }
  return out.sort((a, b) => String(b.created || b.updated || "").localeCompare(String(a.created || a.updated || "")));
}

/** The draft: { rev, at, by, doc } or null. */
export async function loadDraft(env, key) {
  if (!ok(key)) return null;
  const d = (await getJson(env, at(key, "draft.json")))?.v;
  return d && d.doc ? { rev: Number(d.rev) || 0, at: d.at || "", by: d.by || 0, doc: d.doc } : null;
}
/**
 * Save the draft when `base` is the rev it was read at. -> { rev, at, problems } or { error: "conflict", rev, at, by }
 * | { error: "invalid", problems } (not a document, or too large).
 */
export async function saveDraft(env, key, doc, base, user) {
  if (!ok(key)) return { error: "not found" };
  const meta = await loadMeta(env, key);
  if (!meta) return { error: "not found" };
  if (!doc || typeof doc !== "object" || Array.isArray(doc)) return { error: "invalid", problems: [{ where: "doc", what: "type" }] };
  const { doc: clean, problems } = cleanDoc(doc, { subs: meta.subs || [] });
  if (problems.some((p) => p.what === "size")) return { error: "invalid", problems };
  if (meta.preview && meta.ref && !clean.identity.org) clean.identity.org = meta.ref;     // a preview shows its association's data
  const cur = await getJson(env, at(key, "draft.json"));
  const rev = Number(cur?.v?.rev) || 0;
  if (Number(base) !== rev) return { error: "conflict", rev, at: cur?.v?.at || "", by: cur?.v?.by || 0 };
  const now = nowIso();
  const put = await putJson(env, at(key, "draft.json"), { rev: rev + 1, at: now, by: user?.id || 0, doc: clean },
    { onlyIf: cur ? { etagMatches: cur.etag } : { etagDoesNotMatch: "*" } });
  if (!put) { const again = (await getJson(env, at(key, "draft.json")))?.v || {}; return { error: "conflict", rev: Number(again.rev) || 0, at: again.at || "", by: again.by || 0 }; }
  await mutateMeta(env, key, (m) => { m.draftRev = rev + 1; if (clean.name) m.name = clean.name; m.kind = clean.kind; });
  return { rev: rev + 1, at: now, problems };
}
/** The published document, or null. */
export async function loadPub(env, key) {
  if (!ok(key)) return null;
  return (await getJson(env, at(key, "pub.json")))?.v || null;
}

/** Publish the draft: checked, written as pub.json and as version n, logged. -> { meta, version } or { error, problems? }. */
export async function publish(env, key, user, note = "") {
  const meta = await loadMeta(env, key);
  if (!meta) return { error: "not found" };
  if (meta.state === "suspended" && !isAdmin(env, user)) return { error: "suspended" };
  if (!meta.slug) return { error: "name" };
  const d = await loadDraft(env, key);
  if (!d) return { error: "no draft" };
  const { doc, problems } = cleanDoc(d.doc, { subs: meta.subs || [] });
  if (problems.length) return { error: "invalid", problems };
  const n = (Number(meta.pubRev) || 0) + 1, now = nowIso(), who = nameOfUser(user);
  note = line(note, 300);
  await putJson(env, at(key, `v/${n}.json`), doc, { customMetadata: fit({ at: now, by: user?.id || 0, name: who, note }, ["note", "name"]) });
  await putJson(env, at(key, "pub.json"), doc, { customMetadata: { rev: String(n), at: now } });
  const out = await mutateMeta(env, key, (m) => {
    m.state = m.state === "suspended" ? "suspended" : "published"; m.pubRev = Math.max(n, Number(m.pubRev) || 0); m.pubAt = now;
    m.by = user?.id || 0; m.byName = who; m.name = doc.name || m.name; m.kind = doc.kind;
  });
  await pruneVersions(env, key);
  await indexOnPublish(env, key, doc, { listPosts, getPost }).catch(() => {});      // the site's search (docs/sites/design.md « Search »)
  await appendLog(env, key, user, "publish", { note, ref: String(n) });
  return { meta: out, version: n };
}
async function pruneVersions(env, key) {
  const all = await listAll(env, at(key, "v/"));
  const ns = all.map((o) => Number(o.key.slice(at(key, "v/").length).replace(/\.json$/, ""))).filter((x) => x > 0).sort((a, b) => a - b);
  const gone = ns.slice(0, Math.max(0, ns.length - MAX_VERSIONS)).map((x) => at(key, `v/${x}.json`));
  if (gone.length) await env.BUCKET.delete(gone);
}
/** The publications kept: [{ n, at, by, name, note, size }], the latest first. */
export async function versions(env, key) {
  if (!ok(key)) return [];
  const all = await listAll(env, at(key, "v/"), true);
  return all.map((o) => ({ n: Number(o.key.slice(at(key, "v/").length).replace(/\.json$/, "")), at: o.customMetadata?.at || "",
    by: Number(o.customMetadata?.by) || 0, name: o.customMetadata?.name || "", note: o.customMetadata?.note || "", size: o.size || 0 }))
    .filter((v) => v.n > 0).sort((a, b) => b.n - a.n);
}
/** A publication of before as the draft (not published): -> { rev, at, doc } or { error }. */
export async function restore(env, key, n, user) {
  n = Number(n);
  if (!ok(key) || !Number.isInteger(n) || n <= 0) return { error: "not found" };
  const v = await getJson(env, at(key, `v/${n}.json`));
  if (!v) return { error: "not found" };
  const cur = await loadDraft(env, key);
  const r = await saveDraft(env, key, v.v, cur ? cur.rev : 0, user);
  if (r.error) return r;
  await appendLog(env, key, user, "restore", { ref: String(n) });
  return { rev: r.rev, at: r.at, doc: (await loadDraft(env, key))?.doc };
}
/** The site no longer served (its draft and versions kept). */
export async function unpublish(env, key, user) {
  const out = await mutateMeta(env, key, (m) => { if (m.state === "published") m.state = "draft"; });
  if (!out.error) await appendLog(env, key, user, "unpublish");
  return out;
}
/** An administrator's suspension (on) or its end (off: published again when it was). */
export async function suspend(env, key, on, user, note = "") {
  const out = await mutateMeta(env, key, (m) => {
    if (on && m.state !== "suspended") { m.wasState = m.state; m.state = "suspended"; }
    if (!on && m.state === "suspended") { m.state = m.wasState === "published" ? "published" : "draft"; delete m.wasState; }
  });
  if (!out.error) await appendLog(env, key, user, on ? "suspend" : "unsuspend", { note: line(note, 300) });
  return out;
}

/** Every object under a prefix (each list's page in turn). */
async function listAll(env, prefix, meta = false) {
  const out = [];
  let cursor;
  do {
    const r = await env.BUCKET.list({ prefix, cursor, limit: 1000, ...(meta ? { include: ["customMetadata"] } : {}) });
    out.push(...r.objects);
    cursor = r.truncated ? r.cursor : undefined;
  } while (cursor);
  return out;
}
/** Every site's key (sites/<key>/ as R2's delimited prefixes). */
export async function allKeys(env) {
  const out = [];
  let cursor;
  do {
    const r = await env.BUCKET.list({ prefix: PFX, delimiter: "/", cursor, limit: 1000 });
    for (const p of r.delimitedPrefixes || []) { const k = p.slice(PFX.length).replace(/\/$/, ""); if (ok(k)) out.push(k); }
    cursor = r.truncated ? r.cursor : undefined;
  } while (cursor);
  return out;
}
/** The index: every site's meta summary (an administrator's list). */
export async function allSites(env) {
  const out = [];
  for (const k of (await allKeys(env)).slice(0, 2000)) {
    const h = await env.BUCKET.head(at(k, "site.json"));
    if (h) out.push({ ...h.customMetadata, org: Number(h.customMetadata?.org) || orgOfKey(k), pubRev: Number(h.customMetadata?.pubRev) || 0,
      draftRev: Number(h.customMetadata?.draftRev) || 0, by: Number(h.customMetadata?.by) || 0, preview: h.customMetadata?.preview === "1" || isPreviewKey(k) });
  }
  return out;
}
/** An org's sites: its main site's meta and its sub-sites'. */
export async function orgSites(env, org) {
  const main = await loadMeta(env, String(Number(org)));
  const out = main ? [main] : [];
  for (const s of main?.subs || []) { const m = await loadMeta(env, `${Number(org)}~${s}`); if (m) out.push(m); }
  return out;
}

/** A site deleted with everything it holds: its names, and for a main site its sub-sites. */
export async function deleteSite(env, key) {
  if (!ok(key)) return { error: "not found" };
  const meta = await loadMeta(env, key);
  const keys = [key];
  if (!key.includes("~")) for (const o of await allKeys(env)) if (o.startsWith(`${key}~`)) keys.push(o);
  for (const k of keys) {
    const objs = [...await listAll(env, at(k, "")), ...await listAll(env, `sitesub/${k}/`)];     // sitesub/: its newsletter (_lib/newsletter.js)
    for (let i = 0; i < objs.length; i += 1000) await env.BUCKET.delete(objs.slice(i, i + 1000).map((o) => o.key));
  }
  if (meta && !meta.sub) {
    for (const n of [meta.slug, ...(meta.oldNames || [])].filter(Boolean)) {
      const cur = await getJson(env, `${SLUG_PFX}${n}.json`);
      if (cur?.v?.key === key) await env.BUCKET.delete(`${SLUG_PFX}${n}.json`);
    }
  }
  if (meta?.sub) await mutateMeta(env, String(meta.org), (m) => { m.subs = (m.subs || []).filter((s) => s !== meta.sub); });
  return { ok: true };
}
/** An org's sites deleted (an org removed). */
export const deleteOrgSites = (env, org) => (Number(org) > 0 ? deleteSite(env, String(Number(org))) : { error: "not found" });

// ---- the log --------------------------------------------------------------------------------------------------------------
export async function appendLog(env, key, user, what, { note = "", ref = "" } = {}) {
  if (!ok(key)) return;
  for (let i = 0; i < 8; i++) {
    if (i) await wait(i);
    const cur = await getJson(env, at(key, "log.json"));
    const list = Array.isArray(cur?.v) ? cur.v : [];
    list.push({ at: nowIso(), by: user?.id || 0, name: nameOfUser(user), what, ...(note ? { note: line(note, 300) } : {}), ...(ref ? { ref: line(ref, 120) } : {}) });
    const put = await putJson(env, at(key, "log.json"), list.slice(-MAX_LOG), { onlyIf: cur ? { etagMatches: cur.etag } : { etagDoesNotMatch: "*" } });
    if (put) return;
  }
}
export async function readLog(env, key) {
  if (!ok(key)) return [];
  const cur = await getJson(env, at(key, "log.json"));
  return (Array.isArray(cur?.v) ? cur.v : []).slice().reverse();
}

// ---- images ---------------------------------------------------------------------------------------------------------------
/** The type a file's first bytes say (JPEG, PNG, GIF, WebP), or "". */
export function sniff(b) {
  if (!b || b.length < 12) return "";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) return "image/gif";
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "image/webp";
  return "";
}
export const hex = async (bytes) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map((x) => x.toString(16).padStart(2, "0")).join("");
/** What a site holds against its quota: its images and articles, in bytes. */
export async function usedBytes(env, key) {
  if (!ok(key)) return 0;
  let n = 0;
  for (const p of ["img/", "posts/"]) for (const o of await listAll(env, at(key, p))) n += Number(o.size) || 0;
  return n;
}
const imgInfo = (key, sha, o) => {
  const c = o?.customMetadata || {};
  return { sha, ref: `img:${sha}`, size: Number(o?.size) || 0, type: c.type || "", w: Number(c.w) || 0, h: Number(c.h) || 0,
    alt: c.alt || "", credit: c.credit || "", minors: c.minors === "1", at: c.at || "", by: Number(c.by) || 0, thumb: c.t === "1" };
};
/**
 * An upload kept under its SHA-256 (the same picture twice is one): bytes ≤ 8 MB, JPEG/PNG/WebP/GIF by its first bytes (SVG
 * and anything else refused), its thumbnail (≤ 600 KB, an image too) beside it. -> { img } or { error: "type"|"size"|"quota" }.
 */
export async function putImage(env, key, user, bytes, { w = 0, h = 0, alt = "", credit = "", minors = false, thumb = null } = {}) {
  if (!ok(key)) return { error: "not found" };
  bytes = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || 0);
  if (!bytes.length || bytes.length > MAX_IMG) return { error: "size" };
  const type = sniff(bytes);
  if (!type) return { error: "type" };
  let tb = thumb ? (thumb instanceof Uint8Array ? thumb : new Uint8Array(thumb)) : null;
  if (tb && (!tb.length || tb.length > MAX_THUMB || !sniff(tb))) tb = null;
  const sha = await hex(bytes);
  const k = at(key, `img/${sha}`);
  const had = await env.BUCKET.head(k);
  if (had) return { img: imgInfo(key, sha, had), existed: true };
  const used = await usedBytes(env, key), limit = quota(env);
  if (used + bytes.length + (tb?.length || 0) > limit) return { error: "quota", used, limit };
  const custom = fit({ w: Math.round(num(w, 0, 100000) || 0), h: Math.round(num(h, 0, 100000) || 0), alt: line(alt, 300), credit: line(credit, 200),
    minors: minors ? "1" : "", by: user?.id || 0, at: nowIso(), type, t: tb ? "1" : "" }, ["alt", "credit"]);
  if (tb) await env.BUCKET.put(`${k}.t`, tb, { httpMetadata: { contentType: sniff(tb) } });
  const o = await env.BUCKET.put(k, bytes, { httpMetadata: { contentType: type, cacheControl: "public, max-age=31536000, immutable" }, customMetadata: custom });
  return { img: imgInfo(key, sha, { size: bytes.length, customMetadata: custom, ...(o || {}) }) };
}
/** The site's uploads: [img], the latest first. */
export async function media(env, key) {
  if (!ok(key)) return [];
  const all = await listAll(env, at(key, "img/"), true);
  return all.filter((o) => !o.key.endsWith(".t")).map((o) => imgInfo(key, o.key.slice(at(key, "img/").length), o))
    .filter((i) => SHA.test(i.sha)).sort((a, b) => (a.at < b.at ? 1 : -1));
}
/** An upload's words changed (alt, credit, minors): the object written again with them. */
export async function patchImage(env, key, sha, { alt, credit, minors } = {}) {
  if (!ok(key) || !SHA.test(String(sha))) return { error: "not found" };
  const o = await env.BUCKET.get(at(key, `img/${sha}`));
  if (!o) return { error: "not found" };
  const c = { ...(o.customMetadata || {}) };
  if (alt !== undefined) c.alt = line(alt, 300);
  if (credit !== undefined) c.credit = line(credit, 200);
  if (minors !== undefined) c.minors = minors ? "1" : "";
  const custom = fit(c, ["alt", "credit"]);
  const body = await o.arrayBuffer();
  await env.BUCKET.put(at(key, `img/${sha}`), body, { httpMetadata: o.httpMetadata || { contentType: c.type }, customMetadata: custom });
  return { img: imgInfo(key, sha, { size: body.byteLength, customMetadata: custom }) };
}
/** Does the published site, or one of its published articles, show the upload? */
export async function imageInUse(env, key, sha) {
  const needles = [`img:${sha}`, `/_img/${sha}`];
  const pub = await env.BUCKET.get(at(key, "pub.json"));
  const text = pub ? await pub.text() : "";
  if (needles.some((n) => text.includes(n))) return true;
  for (const o of await listAll(env, at(key, "posts/"), true)) {
    if (o.customMetadata?.state !== "published") continue;
    const p = await env.BUCKET.get(o.key);
    const t = p ? await p.text() : "";
    if (needles.some((n) => t.includes(n))) return true;
  }
  return false;
}
export async function deleteImage(env, key, sha) {
  if (!ok(key) || !SHA.test(String(sha))) return { error: "not found" };
  if (!(await env.BUCKET.head(at(key, `img/${sha}`)))) return { error: "not found" };
  if (await imageInUse(env, key, sha)) return { error: "in use" };
  await env.BUCKET.delete([at(key, `img/${sha}`), at(key, `img/${sha}.t`)]);
  return { ok: true };
}
/** An upload as a response body: { body, type } or null (`thumb`: its thumbnail, else the picture). */
export async function imageObject(env, key, sha, thumb = false) {
  if (!ok(key) || !SHA.test(String(sha))) return null;
  let o = thumb ? await env.BUCKET.get(at(key, `img/${sha}.t`)) : null;
  if (!o) o = await env.BUCKET.get(at(key, `img/${sha}`));
  if (!o) return null;
  const type = IMG_TYPES.includes(o.httpMetadata?.contentType) ? o.httpMetadata.contentType : o.customMetadata?.type;
  return IMG_TYPES.includes(type) ? { body: o.body, type, etag: o.httpEtag || o.etag || "" } : null;
}

// ---- articles -------------------------------------------------------------------------------------------------------------
const postCustom = (p) => fit({ id: p.id, slug: p.slug, title: p.title, summary: p.summary, state: p.state, at: p.at, author: p.author,
  cover: p.cover, cats: (p.cats || []).join("|"), pinned: p.pinned ? "1" : "", by: p.by || 0, updated: p.updated || "" }, ["summary", "title", "cats", "author"]);
const fromCustom = (o) => {
  const c = o.customMetadata || {};
  return { id: c.id || o.key.split("/").pop().replace(/\.json$/, ""), slug: c.slug || "", title: c.title || "", summary: c.summary || "",
    state: POST_STATES.includes(c.state) ? c.state : "draft", at: c.at || "", author: c.author || "", cover: c.cover || "",
    cats: c.cats ? c.cats.split("|") : [], pinned: c.pinned === "1", by: Number(c.by) || 0, updated: c.updated || "", size: o.size || 0 };
};
/** An article's fields cleaned (state, by and id are set by the caller). */
export function cleanPost(src, prev = {}) {
  const s = src && typeof src === "object" ? src : {};
  const has = (k) => Object.prototype.hasOwnProperty.call(s, k);
  const out = { ...prev };
  if (has("title")) out.title = line(s.title, 200);
  if (has("summary")) out.summary = line(s.summary, 600);
  if (has("html")) out.html = cleanHtml(s.html, MAX_POST);
  if (has("cover")) out.cover = imageRef(s.cover);
  if (has("cats")) out.cats = (Array.isArray(s.cats) ? s.cats : []).map((c) => line(c, 40).replace(/\|/g, " ").trim()).filter(Boolean).slice(0, 10);
  if (has("author")) out.author = line(s.author, 80);
  if (has("pinned")) out.pinned = bool(s.pinned);
  if (has("at") && !Number.isNaN(Date.parse(String(s.at || "")))) out.at = new Date(Date.parse(String(s.at))).toISOString();
  if (has("tr") && s.tr && typeof s.tr === "object") {
    out.tr = {};
    for (const l of LANGS) if (s.tr[l] && typeof s.tr[l] === "object") out.tr[l] = { title: line(s.tr[l].title, 200), summary: line(s.tr[l].summary, 600), html: cleanHtml(s.tr[l].html, MAX_POST) };
  }
  if (has("slug")) { const sl = line(s.slug, 80).toLowerCase(); if (POST_SLUG.test(sl)) out.slug = sl; }
  return out;
}
/** Summaries of the articles (published only with `published`), pinned then the latest first. */
export async function listPosts(env, key, { published = false } = {}) {
  if (!ok(key)) return [];
  const list = (await listAll(env, at(key, "posts/"), true)).map(fromCustom).filter((p) => POST_ID.test(p.id) && (!published || p.state === "published"));
  return list.sort((a, b) => (b.pinned - a.pinned) || (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
}
export async function getPost(env, key, id) {
  if (!ok(key) || !POST_ID.test(String(id))) return null;
  return (await getJson(env, at(key, `posts/${id}.json`)))?.v || null;
}
async function freeSlug(env, key, want, id) {
  const all = await listPosts(env, key);
  const taken = new Set(all.filter((p) => p.id !== id).map((p) => p.slug));
  let s = POST_SLUG.test(want) ? want : uid(6);
  for (let i = 2; taken.has(s); i++) s = `${want.slice(0, 70)}-${i}`;
  return s;
}
/** A new article (a draft). -> { post } or { error }. */
export async function createPost(env, key, user, body) {
  if (!ok(key)) return { error: "not found" };
  if ((await listAll(env, at(key, "posts/"))).length >= MAX_POSTS) return { error: "too many" };
  const p = cleanPost(body, { title: "", summary: "", html: "", cover: "", cats: [], author: nameOfUser(user), pinned: false, at: nowIso() });
  const used = await usedBytes(env, key), limit = quota(env);
  if (used + JSON.stringify(p).length > limit) return { error: "quota", used, limit };
  p.id = uid(10); p.state = "draft"; p.by = user?.id || 0; p.created = p.updated = nowIso();
  if (body && typeof body === "object" && "at" in body) p.atFixed = true;     // a date chosen: kept at the publication
  p.slug = await freeSlug(env, key, p.slug || slugify(p.title, 60) || p.id, p.id);
  await putJson(env, at(key, `posts/${p.id}.json`), p, { customMetadata: postCustom(p), onlyIf: { etagDoesNotMatch: "*" } });
  return { post: p };
}
/** An article changed (`fn(post)` may change its state too). -> { post } or { error }. */
export async function updatePost(env, key, id, fn) {
  if (!ok(key) || !POST_ID.test(String(id))) return { error: "not found" };
  for (let i = 0; i < 8; i++) {
    if (i) await wait(i);
    const cur = await getJson(env, at(key, `posts/${id}.json`));
    if (!cur) return { error: "not found" };
    const before = cur.v.slug;
    const r = await fn(cur.v);
    if (r?.error) return r;
    if (cur.v.slug !== before) cur.v.slug = await freeSlug(env, key, cur.v.slug, id);
    cur.v.updated = nowIso();
    if (JSON.stringify(cur.v).length > MAX_POST * 2) return { error: "size" };
    const put = await putJson(env, at(key, `posts/${id}.json`), cur.v, { customMetadata: postCustom(cur.v), onlyIf: { etagMatches: cur.etag } });
    if (put) return { post: cur.v };
  }
  return { error: "busy" };
}
export async function deletePost(env, key, id) {
  if (!ok(key) || !POST_ID.test(String(id))) return { error: "not found" };
  await env.BUCKET.delete(at(key, `posts/${id}.json`));
  return { ok: true };
}
/** The published article of a slug (with its body), or null. */
export async function postBySlug(env, key, slug) {
  if (!POST_SLUG.test(String(slug || ""))) return null;
  const s = (await listPosts(env, key, { published: true })).find((p) => p.slug === slug);
  const p = s ? await getPost(env, key, s.id) : null;
  return p && p.state === "published" ? p : null;
}

// ---- visits ---------------------------------------------------------------------------------------------------------------
// Counted in the isolate and written to R2 at most once a minute a site: days × pages, and the referring sites' hosts. Never
// an address, a cookie or a user agent.
const BUF = new Map();
export function countVisit(env, key, page, referrer = "", selfHost = "") {
  if (!ok(key) || !env.BUCKET) return null;
  const day = parisDay(), month = day.slice(0, 7), dd = day.slice(8);
  let b = BUF.get(key);
  if (!b) { b = { flushed: 0, data: new Map() }; BUF.set(key, b); }
  const m = b.data.get(month) || { days: {}, refs: {} };
  b.data.set(month, m);
  const p = line(page, 100) || "/";
  const dayRow = (m.days[dd] = m.days[dd] || {});
  dayRow[p] = (dayRow[p] || 0) + 1;
  try {
    const h = referrer ? new URL(referrer).hostname.toLowerCase() : "";
    if (h && h !== String(selfHost).toLowerCase() && /^[a-z0-9.-]{1,100}$/.test(h)) m.refs[h] = (m.refs[h] || 0) + 1;
  } catch (e) { /* no referrer */ }
  if (Date.now() - b.flushed < 60e3) return null;
  b.flushed = Date.now();
  const data = b.data;
  b.data = new Map();
  return flushStats(env, key, data);
}
async function flushStats(env, key, data) {
  for (const [month, add] of data) {
    for (let i = 0; i < 6; i++) {
      if (i) await wait(i);
      const k = at(key, `stats/${month}.json`);
      const cur = await getJson(env, k);
      const s = cur?.v && typeof cur.v === "object" ? cur.v : { days: {}, refs: {} };
      s.days = s.days || {}; s.refs = s.refs || {};
      for (const [dd, pages] of Object.entries(add.days)) {
        const row = (s.days[dd] = s.days[dd] || {});
        for (const [p, n] of Object.entries(pages)) {
          if (!(p in row) && Object.keys(row).length >= 300) row["…"] = (row["…"] || 0) + n;
          else row[p] = (row[p] || 0) + n;
        }
      }
      for (const [h, n] of Object.entries(add.refs)) if (h in s.refs || Object.keys(s.refs).length < 300) s.refs[h] = (s.refs[h] || 0) + n;
      const put = await putJson(env, k, s, { onlyIf: cur ? { etagMatches: cur.etag } : { etagDoesNotMatch: "*" } });
      if (put) break;
    }
  }
}
/** The last `months` months' counts: { "<yyyy-mm>": { days, refs } }. */
export async function readStats(env, key, months = 3) {
  if (!ok(key)) return {};
  const out = {};
  const d = new Date(`${parisDay().slice(0, 7)}-15T12:00:00Z`);
  for (let i = 0; i < Math.min(24, Math.max(1, months)); i++) {
    const m = d.toISOString().slice(0, 7);
    const cur = await getJson(env, at(key, `stats/${m}.json`));
    if (cur?.v) out[m] = { days: cur.v.days || {}, refs: cur.v.refs || {} };
    d.setUTCMonth(d.getUTCMonth() - 1);
  }
  return out;
}

// ---- resolving a public address -----------------------------------------------------------------------------------------------
/** The data keys (schema.LIVE) a page's blocks read. */
export const needOf = (page) => [...new Set((page?.blocks || []).map((b) => BLOCKS[b.type]?.data).filter(Boolean))];
const hasPosts = (page) => (page?.blocks || []).some((b) => b.type === "posts");

/**
 * Where an address leads, before any document is read: { kind: "none" } (nobody holds the name), { kind: "moved", to, rest }
 * (a name given up: 301 to the new one), or { kind: "site", name, key, meta, demo, entry?, base, rest, parent? }.
 */
export async function locate(env, origin, segments) {
  const name = String(segments[0] || "");
  if (!siteName(name)) return { kind: "none" };
  const idx = env.ASSETS ? await demoIndex(env, origin) : [];
  const entry = idx.find((d) => d.slug === name && !d.parent);
  let key, meta, demo = false;
  if (entry) {
    demo = true; key = entry.key;
    meta = { key, org: 0, slug: name, state: "published", pubRev: 0, demo: true, subs: idx.filter((d) => d.parent === name).map((d) => d.slug) };
  } else {
    if (!env.BUCKET) return { kind: "none" };
    const s = await getJson(env, `${SLUG_PFX}${name}.json`);
    if (!s?.v) return { kind: "none" };
    if (s.v.moved && siteName(s.v.moved)) return { kind: "moved", to: s.v.moved, rest: segments.slice(1) };
    key = String(s.v.key || "");
    meta = await loadMeta(env, key);
    if (!meta) return { kind: "none" };
    if (meta.preview && meta.slug !== name) return { kind: "none" };     // a preview's revoked address never leads to its new one
    if (meta.slug && meta.slug !== name && siteName(meta.slug)) return { kind: "moved", to: meta.slug, rest: segments.slice(1) };
  }
  let base = `/${name}`, rest = segments.slice(1), parent = null, sub = null;
  if (rest[0] && (meta.subs || []).includes(rest[0])) {
    if (demo) {
      sub = idx.find((d) => d.parent === name && d.slug === rest[0]);
      if (sub) { parent = { key, meta }; key = sub.key; meta = { key, org: 0, slug: sub.slug, sub: sub.slug, state: "published", pubRev: 0, demo: true, subs: [] }; }
    } else {
      const sm = await loadMeta(env, `${meta.org}~${rest[0]}`);
      if (sm) { parent = { key, meta }; key = sm.key; meta = sm; sub = { slug: rest[0] }; }
    }
    if (sub) { base += `/${rest[0]}`; rest = rest.slice(1); }
  }
  return { kind: "site", name, key, meta, demo, entry: demo ? (sub || entry) : null, base, rest, parent };
}

/** What the rest of an address asks for: { kind, path, sha?, thumb?, slug?, section? }. */
export function classify(rest) {
  const r = rest.map(String);
  const path = r.join("/");
  if (!r.length) return { kind: "page", path: "", slug: "" };
  if (r[0] === "_img" && r.length === 2) {
    const m = /^([a-f0-9]{64})(\.t)?$/.exec(r[1]);
    return m ? { kind: "img", path, sha: m[1], thumb: !!m[2] } : { kind: "notfound", path };
  }
  // the club's albums (docs/sites/design.md « Albums »): a photo /_photo/<album>/<sha>[.v|.t], the list /albums, one /albums/<id>
  if (r[0] === "_photo" && r.length === 3) {
    const m = /^([a-f0-9]{64})(?:\.([vt]))?$/.exec(r[2]);
    return m && /^[a-z2-9]{8,16}$/.test(r[1]) ? { kind: "photo", path, album: r[1], sha: m[1], variant: m[2] || "" } : { kind: "notfound", path };
  }
  if (r[0] === "albums" && r.length <= 2) return r.length === 1 || /^[a-z2-9]{8,16}$/.test(r[1]) ? { kind: "album", path, album: r[1] || "" } : { kind: "notfound", path };
  if (r[0] === "a" && r.length === 2) return POST_SLUG.test(r[1]) ? { kind: "post", path, slug: r[1] } : { kind: "notfound", path };
  if (r[0] === "membres") return r.length <= 3 && r.slice(1).every((x) => /^[a-z0-9-]{1,40}$/.test(x)) ? { kind: "members", path, section: r[1] || "" } : { kind: "notfound", path };
  if (r.length === 1 && r[0] === "sitemap.xml") return { kind: "sitemap", path };
  if (r.length === 1 && r[0] === "feed.xml") return { kind: "feed", path };
  if (r.length === 1 && r[0] === "agenda.ics") return { kind: "ics", path };
  if (r.length === 1 && r[0] === "mentions-legales") return { kind: "legal", path };
  if (r.length === 1 && r[0] === "recherche") return { kind: "search", path };          // the site's search (_lib/sitesearch.js)
  // the newsletter's issues (_lib/newsletter.js): the list /lettre, one /lettre/<n>
  if (r[0] === "lettre" && r.length <= 2) return r.length === 1 || /^[1-9]\d{0,5}$/.test(r[1]) ? { kind: "letter", path, n: Number(r[1] || 0) } : { kind: "notfound", path };
  if (r.length === 1 && PAGE_SLUG.test(r[0])) return { kind: "page", path, slug: r[0] };
  return { kind: "notfound", path };
}

/**
 * An address resolved: locate() then the document and what the page needs — { kind: "page"|"post"|"img"|"members"|"sitemap"|
 * "feed"|"ics"|"legal"|"notfound"|"moved"|"none"|"unpublished"|"suspended", site, meta, key, demo, base, path, page?, post?,
 * posts?, need? }. opts.draft: the draft is read (a webmaster's preview); opts.loc: locate()'s answer, reused.
 */
export async function resolve(env, origin, segments, { draft = false, loc = null } = {}) {
  loc = loc || await locate(env, origin, segments);
  if (loc.kind !== "site") return loc;
  const r = { ...loc, ...classify(loc.rest) };
  // an upload is served whatever the site's state (the builder's preview shows them) — not a suspended site's
  if (r.kind === "img") return !loc.demo && loc.meta.state === "suspended" ? { ...r, kind: "suspended" } : r;
  // an album's photo: a published club site's only (the serving Function checks the photo itself)
  if (r.kind === "photo") return loc.demo || loc.meta.state !== "published" ? { ...r, kind: "none" } : r;
  if (!loc.demo && !draft) {
    if (loc.meta.state === "suspended") return { ...r, kind: "suspended" };
    if (loc.meta.state !== "published") return { ...r, kind: "unpublished" };
  }
  let site = null, demoPosts = null;
  if (loc.demo) { const d = await demoSite(env, origin, loc.entry); site = d?.doc; demoPosts = d?.posts || []; }
  else site = draft ? (await loadDraft(env, loc.key))?.doc : await loadPub(env, loc.key);
  if (!site || !Array.isArray(site.pages)) return { ...r, kind: loc.demo ? "none" : "unpublished" };
  r.site = site;
  if (r.kind === "page") {
    r.page = r.slug === "" ? site.pages[0] : site.pages.find((p, i) => i > 0 && p.slug === r.slug) || null;
    if (!r.page) r.kind = "notfound";
    else r.need = needOf(r.page);
  }
  const posts = async () => (loc.demo ? demoPosts : await listPosts(env, loc.key, { published: true }));
  if (r.kind === "post") {
    r.post = loc.demo ? (demoPosts || []).find((p) => p.slug === r.slug) || null : await postBySlug(env, loc.key, r.slug);
    if (!r.post) r.kind = "notfound";
    else r.posts = await posts();
  } else if (["feed", "sitemap", "search"].includes(r.kind) || (r.kind === "page" && hasPosts(r.page))) r.posts = await posts();
  if (r.kind === "ics") r.need = ["agenda"];
  if (r.kind === "album") r.need = r.album ? ["album"] : ["albums"];
  return r;
}

/** The Cache API's key of an anonymous page: its address, the publication, the language and the event's state. */
export const cacheKey = (origin, path, { pubRev = 0, lang = "", state = "", build = "" } = {}) =>
  new Request(`${origin}${path}?__r=${encodeURIComponent(pubRev)}&__l=${encodeURIComponent(lang)}&__s=${encodeURIComponent(state || "")}&__b=${encodeURIComponent(build)}`);

// ---- an account deleted (functions/api/account/delete.js) --------------------------------------------------------------------
/**
 * Nothing of a club's site goes with an account; its name and number are taken out of the log, the versions, the meta, the
 * draft, the uploads and its articles' `by` (an article's public byline, `author`, stays).
 */
export async function forgetSiteUser(env, userId) {
  if (!env.BUCKET || !userId) return;
  const id = String(userId);
  for (const key of await allKeys(env)) {
    try {
      const log = await getJson(env, at(key, "log.json"));
      if (Array.isArray(log?.v) && log.v.some((e) => String(e.by) === id)) {
        await putJson(env, at(key, "log.json"), log.v.map((e) => (String(e.by) === id ? { ...e, by: 0, name: "" } : e)));
      }
      for (const o of await listAll(env, at(key, "posts/"), true)) {
        if (o.customMetadata?.by !== id) continue;
        await updatePost(env, key, o.key.split("/").pop().replace(/\.json$/, ""), (p) => { p.by = 0; });
      }
      for (const prefix of ["v/", "img/"]) for (const o of await listAll(env, at(key, prefix), true)) {
        if (o.customMetadata?.by !== id) continue;
        const obj = await env.BUCKET.get(o.key);
        if (obj) await env.BUCKET.put(o.key, await obj.arrayBuffer(), { httpMetadata: obj.httpMetadata, customMetadata: { ...obj.customMetadata, by: "0", ...(prefix === "v/" ? { name: "" } : {}) } });
      }
      const meta = await loadMeta(env, key);
      if (meta && String(meta.by) === id) await mutateMeta(env, key, (m) => { m.by = 0; m.byName = ""; });
      const d = await getJson(env, at(key, "draft.json"));
      if (d && String(d.v?.by) === id) await putJson(env, at(key, "draft.json"), { ...d.v, by: 0 }, { onlyIf: { etagMatches: d.etag } });
    } catch (e) { /* the account goes all the same */ }
  }
}

// ---- the contact form --------------------------------------------------------------------------------------------------------
const MAIL_T = {
  fr: { subj: "Message reçu par le site", from: "De", mail: "Adresse", topic: "Objet", foot: "Envoyé depuis le formulaire de contact du site {site}. Répondez directement à ce message pour répondre à son auteur." },
  en: { subj: "Message from the website", from: "From", mail: "Address", topic: "Subject", foot: "Sent from the contact form of the site {site}. Reply to this message to answer its author." },
  de: { subj: "Nachricht über die Website", from: "Von", mail: "Adresse", topic: "Betreff", foot: "Gesendet über das Kontaktformular der Website {site}. Antworte direkt auf diese Nachricht, um dem Absender zu antworten." },
  es: { subj: "Mensaje desde el sitio web", from: "De", mail: "Dirección", topic: "Asunto", foot: "Enviado desde el formulario de contacto del sitio {site}. Responde directamente a este mensaje para contestar a su autor." },
};
/** The contact form's message in the recipient's language: { subject, text, html }. */
export function contactMail(lang, { siteName: sn, siteUrl, subject, name, mail, message }) {
  const T = MAIL_T[lang] || MAIL_T.fr;
  const foot = T.foot.replace("{site}", `${sn} (${siteUrl})`);
  const head = `${T.from}: ${name}\n${T.mail}: ${mail}\n${T.topic}: ${subject || "—"}`;
  return {
    subject: `[${line(sn, 80)}] ${subject || T.subj}`.slice(0, 180),
    text: `${head}\n\n${message}\n\n— ${foot}`,
    html: `<p>${esc(head).replace(/\n/g, "<br>")}</p><p>${esc(message).replace(/\n/g, "<br>")}</p><p style="color:#666;font-size:13px">${esc(foot)}</p>`,
  };
}
/** The subject's role: the contact blocks' subjects of the published site route it; else the managers. */
export function contactRole(site, subject) {
  for (const p of site?.pages || []) for (const b of p.blocks || []) {
    if (b.type !== "contact") continue;
    for (const s of b.props?.subjects || []) if (s && s.label && s.label === subject && typeof s.to === "string") return s.to;
  }
  return "manager";
}
/** The org's members holding a role, in force, with a confirmed address: [{ email, lang }] (5 at most). */
export async function holders(env, org, role) {
  const { results } = await env.DB.prepare(`SELECT u.email, u.lang, m.roles, m.state, m.until FROM org_members m JOIN users u ON u.id = m.user_id
    WHERE m.org_id = ? AND m.state = 'ok' AND u.status = 'active' AND u.email_verified = 1`).bind(Number(org)).all();
  return (results || []).filter((m) => inForce(m) && roleSet(m.roles).has(role)).slice(0, 5).map((m) => ({ email: m.email, lang: m.lang }));
}
