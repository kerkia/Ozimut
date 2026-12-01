// node tools/sites/validate.mjs <site.json> [more.json…]
// Checks a club site document (docs/sites/design.md) against the block catalogue (site/assets/js/sitekit/schema.js):
// unknown block types and fields, values of the wrong type, bad slugs, the menu pointing to missing pages, links to
// missing pages, missing maps, theme values out of range. Prints a readable list; exit 1 when anything is wrong.
// Also importable: validateSite(site) → [problems].
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { BLOCKS, PAGE_RESERVED, ART } from "../../site/assets/js/sitekit/schema.js";
import { PRESETS, FONT_PAIRS } from "../../site/assets/js/sitekit/theme.js";

const KINDS = ["club", "small", "committee", "event"];
const LANGS = ["fr", "en", "de", "es"];
const STATES = ["before", "during", "after"];
const PAGE_SLUG = /^[a-z0-9][a-z0-9-]{0,59}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{1,2}:\d{2}$/;
const COLOR = /^#[0-9a-fA-F]{6}$/;
const MAP_FIELDS = new Set(["map"]);
// props every block may carry beyond its fields
const ANY_PROPS = new Set(["hideEmpty"]);
const THEME_ENUM = {
  density: ["compact", "regular", "airy"], header: ["bar", "centered", "overlay", "rail"], hero: ["image", "split", "type", "map"],
  motif: ["contours", "north", "flags", "symbols", "none"], images: ["natural", "duotone", "mono"], mode: ["auto", "light", "dark"],
};

export function validateSite(site) {
  const out = [];
  const bad = (where, msg) => out.push(`${where}: ${msg}`);
  if (!site || typeof site !== "object") return ["document: not an object"];
  if (site.v !== 1) bad("v", `expected 1, got ${JSON.stringify(site.v)}`);
  if (!KINDS.includes(site.kind)) bad("kind", `« ${site.kind} » is not one of ${KINDS.join(", ")}`);
  if (!site.name) bad("name", "missing");
  const langs = Array.isArray(site.langs) && site.langs.length ? site.langs : [site.lang || "fr"];
  for (const l of langs) if (!LANGS.includes(l)) bad("langs", `« ${l} » is not a language of the kit`);
  if (site.lang && !langs.includes(site.lang)) bad("lang", `« ${site.lang} » is not in langs`);
  // theme
  const T = site.theme || {};
  if (T.preset && !PRESETS[T.preset]) bad("theme.preset", `unknown preset « ${T.preset} » (${Object.keys(PRESETS).join(", ")})`);
  if (T.fonts && !FONT_PAIRS[T.fonts]) bad("theme.fonts", `unknown font pair « ${T.fonts} »`);
  for (const k of ["primary", "accent"]) if (T[k] != null && !COLOR.test(T[k])) bad(`theme.${k}`, `« ${T[k]} » is not #rrggbb`);
  if (T.warmth != null && !(T.warmth >= -1 && T.warmth <= 1)) bad("theme.warmth", "out of -1..1");
  if (T.scale != null && !(T.scale >= 0.9 && T.scale <= 1.15)) bad("theme.scale", "out of 0.9..1.15");
  if (T.radius != null && !(T.radius >= 0 && T.radius <= 24)) bad("theme.radius", "out of 0..24");
  for (const [k, vals] of Object.entries(THEME_ENUM)) if (T[k] != null && !vals.includes(T[k])) bad(`theme.${k}`, `« ${T[k]} » is not one of ${vals.join(", ")}`);
  // pages
  const pages = Array.isArray(site.pages) ? site.pages : [];
  if (!pages.length) bad("pages", "a site needs at least one page");
  const slugs = new Set(), ids = new Set(), blockIds = new Set();
  pages.forEach((p, i) => {
    const w = `pages[${i}]${p && p.slug ? ` « ${p.slug} »` : ""}`;
    if (!p || typeof p !== "object") return bad(w, "not an object");
    if (!p.id) bad(w, "no id"); else if (ids.has(p.id)) bad(w, `id « ${p.id} » used twice`); else ids.add(p.id);
    if (i > 0 || p.slug) {
      if (!PAGE_SLUG.test(p.slug || "")) bad(w, `bad slug « ${p.slug} » (a-z, 0-9, -)`);
      else if (PAGE_RESERVED.includes(p.slug)) bad(w, `slug « ${p.slug} » is reserved`);
      else if (slugs.has(p.slug)) bad(w, `slug « ${p.slug} » used twice`);
      slugs.add(p.slug);
    }
    if (!p.title) bad(w, "no title");
    if (!Array.isArray(p.blocks)) return bad(w, "blocks is not a list");
    p.blocks.forEach((b, j) => checkBlock(b, `${w} › blocks[${j}]${b && b.type ? ` ${b.type}` : ""}`));
  });
  function checkBlock(b, w) {
    if (!b || typeof b !== "object") return bad(w, "not an object");
    if (!b.id) bad(w, "no id"); else if (blockIds.has(b.id)) bad(w, `block id « ${b.id} » used twice`); else blockIds.add(b.id);
    const def = BLOCKS[b.type];
    if (!def) return bad(w, `unknown block type « ${b.type} »`);
    if (b.when != null) {
      if (!Array.isArray(b.when) || b.when.some((x) => !STATES.includes(x))) bad(w, `when must be a list of ${STATES.join(", ")}`);
    }
    checkProps(def.fields, b.props || {}, w);
    if (b.tr) {
      if (typeof b.tr !== "object") bad(w, "tr is not an object");
      else for (const [l, props] of Object.entries(b.tr)) {
        if (!langs.includes(l)) bad(`${w} › tr`, `« ${l} » is not a language of the site`);
        checkProps(def.fields, props || {}, `${w} › tr.${l}`);
      }
    }
  }
  function checkProps(fields, props, w) {
    if (typeof props !== "object" || Array.isArray(props)) return bad(w, "props is not an object");
    const byName = Object.fromEntries(fields.map((f) => [f[0], f]));
    for (const [k, v] of Object.entries(props)) {
      const f = byName[k];
      if (!f) { if (!ANY_PROPS.has(k)) bad(w, `unknown field « ${k} »`); continue; }
      checkValue(f, v, `${w} › ${k}`);
    }
  }
  function checkValue(f, v, w) {
    if (v == null || v === "") return;
    const [, type, opt] = f;
    switch (type) {
      case "text": case "long": case "rich": case "page":
        if (typeof v !== "string" && !(f[0] === "columns" && typeof v === "number")) bad(w, `expected text, got ${typeof v}`);
        if (type === "page" && typeof v === "string" && v && !pageExists(v)) bad(w, `page « ${v} » does not exist`);
        if (MAP_FIELDS.has(f[0]) && typeof v === "string" && v && !(site.maps && site.maps[v])) bad(w, `map « ${v} » is not in site.maps`);
        break;
      case "image": if (typeof v !== "string" || !(v.startsWith("img:") || v.startsWith("/assets/sites/") || ART.includes(v.slice(4)) && v.startsWith("art:") || /^https:\/\//.test(v))) bad(w, `bad image ref « ${v} » (img:<sha>, art:<name> or /assets/sites/…)`); break;
      case "link":
        if (typeof v !== "object" || Array.isArray(v)) { bad(w, "a link is { label, href }"); break; }
        checkHref(v.href, w);
        break;
      case "bool": if (typeof v !== "boolean") bad(w, `expected true/false, got ${JSON.stringify(v)}`); break;
      case "number": if (typeof v !== "number" || !isFinite(v)) bad(w, `expected a number, got ${JSON.stringify(v)}`); break;
      case "date": if (typeof v !== "string" || !DATE.test(v)) bad(w, `expected YYYY-MM-DD, got ${JSON.stringify(v)}`); break;
      case "time": if (typeof v !== "string" || !TIME.test(v)) bad(w, `expected HH:MM, got ${JSON.stringify(v)}`); break;
      case "color": if (typeof v !== "string" || !COLOR.test(v)) bad(w, `expected #rrggbb, got ${JSON.stringify(v)}`); break;
      case "select": if (!opt.options.map(String).includes(String(v))) bad(w, `« ${v} » is not one of ${opt.options.join(", ")}`); break;
      case "list":
        if (!Array.isArray(v)) { bad(w, "expected a list"); break; }
        v.forEach((row, i) => {
          if (!row || typeof row !== "object") return bad(`${w}[${i}]`, "not an object");
          const sub = Object.fromEntries(opt.of.map((x) => [x[0], x]));
          for (const [k, x] of Object.entries(row)) {
            if (!sub[k]) bad(`${w}[${i}]`, `unknown field « ${k} »`);
            else checkValue(sub[k], x, `${w}[${i}].${k}`);
          }
        });
        break;
      default: bad(w, `field type « ${type} » unknown to the validator`);
    }
  }
  function pageExists(slug) {
    const s = String(slug).split("#")[0].replace(/^\/+|\/+$/g, "");
    return s === "" || pages.some((p) => p.slug === s) || /^a\//.test(s) || s === "membres" || s.startsWith("membres/") || s === "mentions-legales";
  }
  function checkHref(h, w) {
    if (h == null || h === "") return bad(w, "link without href");
    if (typeof h !== "string") return bad(w, "href is not text");
    if (h.startsWith("#") || /^(https:\/\/|http:\/\/|mailto:|tel:)/i.test(h) || h.startsWith("/")) return;
    if (h.startsWith("ozimut:")) { if (!/^ozimut:(entry|training|results|analysis):[\w-]+$|^ozimut:join$/.test(h)) bad(w, `unknown ozimut: link « ${h} »`); return; }
    if (/^[a-z]+:/i.test(h)) return bad(w, `links of the form « ${h} » are not allowed`);
    if (!pageExists(h)) bad(w, `link to page « ${h} », which does not exist`);
  }
  // nav
  (site.nav || []).forEach((n, i) => {
    if (!n || typeof n !== "object") return bad(`nav[${i}]`, "not an object");
    if (!pageExists(n.page ?? "")) bad(`nav[${i}]`, `page « ${n.page} » does not exist`);
  });
  // maps
  for (const [k, m] of Object.entries(site.maps || {})) {
    if (!m || !(m.w > 0) || !(m.h > 0)) bad(`maps.${k}`, "needs w and h");
    if (m && m.outline && !Array.isArray(m.outline)) bad(`maps.${k}.outline`, "not a list of points");
  }
  // event
  if (site.kind === "event") {
    if (!site.event || !DATE.test(site.event.start || "")) bad("event.start", "an event site needs event.start (YYYY-MM-DD)");
    else if (site.event.end && (!DATE.test(site.event.end) || site.event.end < site.event.start)) bad("event.end", "before start or not a date");
  }
  if (site.identity && site.identity.socials) for (const [k, v] of Object.entries(site.identity.socials)) if (v && !/^https:\/\//.test(v)) bad(`identity.socials.${k}`, "not an https address");
  if (site.settings && site.settings.hidden && !Array.isArray(site.settings.hidden)) bad("settings.hidden", "not a list");
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const files = process.argv.slice(2);
  if (!files.length) { console.error("usage: node tools/sites/validate.mjs <site.json> [more.json…]"); process.exit(2); }
  let fail = 0;
  for (const f of files) {
    let site;
    try { site = JSON.parse(readFileSync(f, "utf8")); } catch (e) { console.log(`✗ ${f}: ${e.message}`); fail++; continue; }
    const p = validateSite(site);
    if (!p.length) console.log(`✓ ${f}`);
    else { fail++; console.log(`✗ ${f} — ${p.length} problem${p.length > 1 ? "s" : ""}`); for (const x of p) console.log(`  · ${x}`); }
  }
  process.exit(fail ? 1 : 0);
}
