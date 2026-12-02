// node tools/sites/t_render.mjs — the club sites' rendering kit (docs/sites/design.md):
//   every block type of schema.js renders without throwing, with empty props and with full props;
//   the sample site's pages render whole (no « undefined », « NaN », « [object Object] »);
//   sanitize keeps what it should and drops the rest; contrast; every preset's CSS, light and dark, readable.
// Exit 1 on a failure. Block types not yet written by their module are listed, not failed (except editorial ones).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { BLOCKS } from "../../site/assets/js/sitekit/schema.js";
import { renderPage, renderBlock, stateOf, pageOf, renderSitemap, renderFeed, INLINE_SCRIPTS } from "../../site/assets/js/sitekit/render.js";
import { render as ed } from "../../site/assets/js/sitekit/blocks/editorial.js";
import { render as live } from "../../site/assets/js/sitekit/blocks/live.js";
import { render as com } from "../../site/assets/js/sitekit/blocks/committee.js";
import { render as ev } from "../../site/assets/js/sitekit/blocks/event.js";
import { sanitize, plainText } from "../../site/assets/js/sitekit/sanitize.js";
import { PRESETS, themeCss, themeVars, contrast, fixContrast, paletteFrom, fontLinks } from "../../site/assets/js/sitekit/theme.js";
import { esc, href, img, fmtDate, fmtTime, slugify, icon, ICON_NAMES, t } from "../../site/assets/js/sitekit/util.js";
import { validateSite } from "./validate.mjs";

const here = dirname(fileURLToPath(import.meta.url));
let fail = 0, pass = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log("✗ " + msg); } };
const warn = [];

// ---- sample values for every field type ----------------------------------------------------------------------------------
function sample(field, i = 0) {
  const [name, type, opt] = field;
  switch (type) {
    case "text": return name === "map" ? "region" : name === "columns" ? "A;B;C" : name === "cells" ? "1;2;3" : name === "icon" ? "flag" : name === "href" ? "agenda" : `Texte ${name} ${i}`;
    case "long": return `Un paragraphe.\n\nUn autre, ${name}.`;
    case "rich": return `<p>Du <strong>texte</strong> et <a href="https://example.org">un lien</a>.</p><script>x()</script>`;
    case "image": return i % 2 ? "" : "/assets/sites/demo/x.jpg";
    case "link": return { label: "Aller", href: "agenda" };
    case "bool": return true;
    case "number": return name === "x" ? 0.4 : name === "y" ? 0.6 : name === "lat" ? 47.1 : name === "lon" ? -1.5 : 3;
    case "date": return "2027-05-15";
    case "time": return "10:30";
    case "color": return "#336699";
    case "page": return "agenda";
    case "select": return opt.options[i % opt.options.length];
    case "list": return [0, 1, 2].map((k) => Object.fromEntries(opt.of.map((f) => [f[0], sample(f, k)])));
    default: return null;
  }
}
const site = {
  v: 1, kind: "event", name: "Test", short: "T", slug: "test", lang: "fr", langs: ["fr", "en"], demo: true, demoNote: "test",
  identity: { mail: "a@b.example", address: "1 rue", socials: { instagram: "https://instagram.com/x" }, legal: { publisher: "Club", director: "X" } },
  theme: { preset: "sousbois" }, nav: [{ page: "" }, { page: "agenda" }],
  pages: [{ id: "h", slug: "accueil", title: "Accueil", blocks: [] }, { id: "a", slug: "agenda", title: "Agenda", blocks: [] }],
  maps: { region: { w: 100, h: 60, outline: [[0, 0], [100, 0], [100, 60], [0, 60]], water: [], forest: [], lines: [], towns: [{ name: "A", x: 50, y: 30 }] } },
  event: { start: "2027-05-15", end: "2027-05-17", place: "Vernay", parent: "hautvernay" },
  settings: { index: true, membersArea: true, contact: true, publicData: { results: true, ranking: "public", minors: "initial" }, hidden: [] },
};
const ctxBase = { lang: "fr", base: "/test", site, data: {}, posts: [], now: new Date("2027-04-01T10:00:00Z") };
const TABLES = { ed, live, com, ev };
// the blocks of 2026-12-01: one module each, any family (render.js looks them up by type after the family's)
const EXTRA = Object.assign({}, ...(await Promise.all(["links", "albums", "newsletter", "doma", "shop"].map((m) =>
  import(`../../site/assets/js/sitekit/blocks/${m}.js`).then((x) => x.render || {}).catch(() => ({}))))));


// ---- every block type -----------------------------------------------------------------------------------------------------
for (const [type, def] of Object.entries(BLOCKS)) {
  const fn = (TABLES[def.family] && TABLES[def.family][type]) || EXTRA[type];
  if (!fn) { (def.family === "ed" ? (fail++, console.log(`✗ ${type}: no renderer`)) : warn.push(`${type} (${def.family})`)); continue; }
  for (const [label, props] of [["empty", {}], ["full", Object.fromEntries(def.fields.map((f) => [f[0], sample(f)]))]]) {
    let html;
    try { html = fn({ id: "b1", type, props }, { ...ctxBase }); } catch (e) { ok(false, `${type} (${label} props) threw: ${e.message}`); continue; }
    ok(typeof html === "string", `${type} (${label}): returned ${typeof html}`);
    ok(!/\bundefined\b|\bNaN\b|\[object Object\]/.test(html || ""), `${type} (${label}): « undefined », « NaN » or « [object Object] » in ${String(html).slice(0, 200)}`);
    ok(!/<script/i.test(html || ""), `${type} (${label}): a script in the block`);
    ok(!/style="[^"]*(#[0-9a-f]{3,6}|rgb\()/i.test(html || ""), `${type} (${label}): a colour literal`);
  }
  // through renderBlock: a section with its attributes
  const sec = renderBlock(site, { id: "z", type, props: Object.fromEntries(def.fields.map((f) => [f[0], sample(f)])) }, { ...ctxBase, preview: true });
  ok(new RegExp(`^<section class="b b-${type}[^"]*"[^>]*data-b="${type}"[^>]*`).test(sec) && sec.includes(`data-fam="${def.family}"`), `${type}: renderBlock section attributes (${sec.slice(0, 160)})`);
}
// hidden, when, members
ok(renderBlock(site, { id: "x", type: "text", hidden: true, props: { title: "T" } }, ctxBase) === "", "a hidden block is drawn");
ok(renderBlock(site, { id: "x", type: "text", when: ["after"], props: { title: "T" } }, { ...ctxBase, state: "before" }) === "", "a block outside its state is drawn");
ok(/reserved/.test(renderBlock(site, { id: "x", type: "text", members: true, props: { title: "T" } }, ctxBase)), "a members' block shows its reserved card");
ok(/Texte en/.test(renderBlock(site, { id: "x", type: "text", props: { title: "Texte fr" }, tr: { en: { title: "Texte en" } } }, { ...ctxBase, lang: "en" })), "tr.en props over props");
ok(renderBlock(site, { id: "x", type: "nosuch", props: {} }, ctxBase) === "", "an unknown block on a public page");
ok(/b-missing/.test(renderBlock(site, { id: "x", type: "nosuch", props: {} }, { ...ctxBase, preview: true })), "an unknown block in the preview");

// ---- state, pages ---------------------------------------------------------------------------------------------------------
ok(stateOf(site, new Date("2027-05-01T12:00:00Z")) === "before", "state before");
ok(stateOf(site, new Date("2027-05-16T12:00:00Z")) === "during", "state during");
ok(stateOf(site, new Date("2027-05-18T12:00:00Z")) === "after", "state after");
ok(stateOf({ ...site, event: null }) === null, "no state for a club");
ok(pageOf(site, "").page === site.pages[0] && pageOf(site, "agenda").page === site.pages[1], "pageOf pages");
ok(pageOf(site, "a/x").kind === "post" && pageOf(site, "membres/docs").kind === "members" && pageOf(site, "zz").kind === "none", "pageOf kinds");

// ---- the sample site ------------------------------------------------------------------------------------------------------
const sampleSite = JSON.parse(readFileSync(join(here, "sample", "site.json"), "utf8"));
const posts = JSON.parse(readFileSync(join(here, "sample", "posts.json"), "utf8")).posts;
const paths = sampleSite.pages.map((p, i) => (i ? p.slug : "")).concat(posts.filter((p) => p.state === "published").map((p) => "a/" + p.slug), ["mentions-legales"]);
for (const lang of ["fr", "en"]) for (const member of [false, true]) for (const path of paths) {
  let r;
  try { r = renderPage(sampleSite, path, { lang, member, posts, base: "/sample", org: "42" }); } catch (e) { ok(false, `page « ${path} » (${lang}) threw: ${e.stack}`); continue; }
  ok(r.status === 200, `page « ${path} » status ${r.status}`);
  ok(/^<!doctype html><html/.test(r.html) && r.html.endsWith("</html>"), `page « ${path} »: a whole document`);
  ok(!/\bundefined\b|\bNaN\b|\[object Object\]/.test(r.html.replace(/<script type="application\/json"[\s\S]*?<\/script>/, "")), `page « ${path} » (${lang}): « undefined » or « NaN »`);
  ok(INLINE_SCRIPTS.every((s) => r.html.includes(`<script>${s}</script>`)), `page « ${path} »: its inline scripts are INLINE_SCRIPTS`);
  const inline = [...r.html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  ok(inline.every((s) => INLINE_SCRIPTS.includes(s)), `page « ${path} »: an inline script not in INLINE_SCRIPTS`);
  ok(r.html.indexOf("<script>") < r.html.indexOf("</head>"), `page « ${path} »: inline script outside <head>`);
  ok(/"org":"42"/.test(r.html), `page « ${path} »: org in site-data`);
}
ok(renderPage(sampleSite, "nope", { posts }).status === 404, "a missing page is a 404");
ok(renderPage(sampleSite, "a/brouillon", { posts }).status === 404, "a draft article is not served");
const mem = renderPage(sampleSite, "membres", { posts, base: "/sample" });
ok(mem.noindex && !mem.cache && /noindex/.test(mem.html), "the members' page: noindex, not cached");
ok(/hreflang="en"/.test(renderPage(sampleSite, "", { posts }).html), "hreflang alternates");
ok(/<loc>https:\/\/ozimut\.com\/sample\/club<\/loc>/.test(renderSitemap(sampleSite, posts, { base: "/sample" })), "sitemap");
ok(!/brouillon/.test(renderFeed(sampleSite, posts, { base: "/sample" })) && /Brossac/.test(renderFeed(sampleSite, posts, { base: "/sample" })), "feed");
// the validator
ok(validateSite({ ...sampleSite, pages: sampleSite.pages.map((p) => ({ ...p, blocks: p.blocks.filter((b) => b.type !== "gallery") })) }).length === 0, "the sample (gallery left out) validates");
ok(validateSite(sampleSite).some((x) => /nope\.jpg/.test(x)), "the validator catches a bad image ref");
ok(validateSite({ ...sampleSite, nav: [{ page: "missing" }] }).some((x) => /missing/.test(x)), "the validator catches a menu to a missing page");

// ---- sanitize -------------------------------------------------------------------------------------------------------------
const S = [
  ["<p onclick=\"x()\" style=\"color:red\">a</p>", "<p>a</p>"],
  ["<script>alert(1)</script>ok", "ok"],
  ["<a href=\"javascript:alert(1)\">x</a>", "<span>x</span>"],
  ["<a href=\"java&#x73;cript:1\">x</a>", "<span>x</span>"],
  ["<a href=\"https://x.org\">x</a>", "<a href=\"https://x.org\" rel=\"noopener noreferrer\" target=\"_blank\">x</a>"],
  ["<a href=\"#top\">x</a>", "<a href=\"#top\" rel=\"noopener\">x</a>"],
  ["<img src=\"x\" onerror=\"alert(1)\">", ""],
  ["<img src=\"/club/_img/abc\" alt=\"a\">", "<img src=\"/club/_img/abc\" alt=\"a\" loading=\"lazy\">"],
  ["<img src=\"/assets/sites/demo/a.jpg\">", "<img src=\"/assets/sites/demo/a.jpg\" alt=\"\" loading=\"lazy\">"],
  ["<img src=\"/assets/../x\">", ""],
  ["<b>a<i>b</b>c", "<strong>a<em>b</em></strong>c"],
  ["<ul><li>a<li>b</ul>", "<ul><li>a</li><li>b</li></ul>"],
  ["a < b & c", "a &lt; b &amp; c"],
  ["<svg><script>1</script></svg>after", "after"],
  ["<iframe src=x></iframe>t", "t"],
  ["<p class=\"lead evil\">x</p>", "<p class=\"lead\">x</p>"],
  ["<div id=\"x\" data-y=\"1\">z</div>", "<div>z</div>"],
  ["<td colspan=2 onmouseover=1>x</td>", "<td colspan=\"2\">x</td>"],
  ["<!-- c --><p>x</p>", "<p>x</p>"],
  ["<img src=x onerror=1", "&lt;img src=x onerror=1"],
  ["<style>p{}</style><p>x", "<p>x</p>"],
  ["<a href=\"  JaVaScRiPt:x\">y</a>", "<span>y</span>"],
  ["<a href=\"mailto:a@b.c\">m</a>", "<a href=\"mailto:a@b.c\" rel=\"noopener\">m</a>"],
];
for (const [i, o] of S) ok(sanitize(i) === o, `sanitize(${JSON.stringify(i)}) = ${JSON.stringify(sanitize(i))}, expected ${JSON.stringify(o)}`);
ok(plainText("<p>Un&nbsp;<b>deux</b></p><p>trois</p>") === "Un deux trois", "plainText");
ok(plainText("abc def ghi", 8) === "abc…", `plainText cut: ${plainText("abc def ghi", 8)}`);

// ---- util -----------------------------------------------------------------------------------------------------------------
ok(esc(`<a "b" & 'c'>`) === "&lt;a &quot;b&quot; &amp; &#39;c&#39;&gt;", "esc");
ok(href("agenda", { base: "/c" }) === "/c/agenda" && href("", { base: "/c" }) === "/c" && href({ href: "#x" }) === "#x", "href pages");
ok(href("javascript:alert(1)", { base: "/c" }) === "", "href refuses javascript:");
ok(href("agenda", { base: "/c", keep: "lang=en" }) === "/c/agenda?lang=en", "href keeps the query");
ok(href("ozimut:entry:12", {}) === "/#/inscription?ev=12", "href ozimut:entry");
ok(img("img:abc", null, { base: "/c" }) === "/c/_img/abc" && img("img:abc", null, { base: "/c", thumb: true }) === "/c/_img/abc.t", "img refs");
ok(fmtDate("2026-03-14", "fr", "long") === "samedi 14 mars 2026" && fmtDate("2026-03-14", "en", "short") === "14 Mar", `fmtDate ${fmtDate("2026-03-14", "en", "short")}`);
ok(fmtTime("14:30", "fr") === "14 h 30" && fmtTime(3725) === "1:02:05", "fmtTime");
ok(slugify("Les 3 Jours du Haut-Vernay !") === "les-3-jours-du-haut-vernay", "slugify");
ok(ICON_NAMES.length >= 40 && ICON_NAMES.every((n) => icon(n).startsWith("<svg")), "icons");
ok(t({ lang: "en" }, "core.post.by", { author: "X" }) === "by X" && t({ lang: "de" }, "core.nosuch") === "core.nosuch", "t");

// ---- themes ---------------------------------------------------------------------------------------------------------------
ok(Math.abs(contrast("#000000", "#ffffff") - 21) < 0.01 && Math.abs(contrast("#777777", "#777777") - 1) < 0.01, "contrast");
for (const [fg, bg] of [["#E5621A", "#ffffff"], ["#F2C14E", "#ffffff"], ["#1D4A33", "#0b0f0c"], ["#999999", "#a0a0a0"]]) ok(contrast(fixContrast(fg, bg, 4.5), bg) >= 4.5, `fixContrast ${fg} on ${bg}`);
for (const h of ["#1D4A33", "#E04FAE", "#0F4B5B", "#8E2F1D", "#F2C14E", "#333333"]) { const p = paletteFrom(h); ok(/^#[0-9a-f]{6}$/.test(p.primary) && /^#[0-9a-f]{6}$/.test(p.accent), `paletteFrom ${h}`); }
for (const name of Object.keys(PRESETS)) {
  const css = themeCss({ preset: name });
  ok(css.includes("--primary") && css.includes("--m-course") && css.includes("--fs-hero"), `${name}: themeCss`);
  ok(fontLinks({ preset: name }).includes("fonts.googleapis.com"), `${name}: fontLinks`);
  for (const dark of [false, true]) {
    const v = themeVars({ preset: name }, dark), w = dark ? "dark" : "light";
    const pairs = [["--ink", "--bg", 7], ["--ink-2", "--bg", 4.5], ["--ink", "--surface", 7], ["--primary-ink", "--bg", 4.5], ["--accent-ink", "--bg", 4.5],
      ["--on-cta", "--cta", 3], ["--on-primary", "--primary", 3], ["--on-band", "--band", 4.5], ["--on-accent", "--accent", 3]];
    for (const [a, b, min] of pairs) ok(contrast(v[a], v[b]) >= min, `${name} ${w}: ${a} on ${b} ${contrast(v[a], v[b]).toFixed(2)} < ${min}`);
  }
}
// a webmaster's own colours stay readable
for (const [p, a] of [["#FFEE00", "#00FFEE"], ["#111111", "#222222"], ["#ffffff", "#fefefe"]]) for (const dark of [false, true]) {
  const v = themeVars({ preset: "sousbois", primary: p, accent: a }, dark);
  ok(contrast(v["--primary-ink"], v["--bg"]) >= 4.5 && contrast(v["--on-cta"], v["--cta"]) >= 3, `own colours ${p}/${a} ${dark ? "dark" : "light"}`);
}

// ---- Ozimut's drawings and the map extract (docs/sites/design.md « Attracting new members ») ----------------------------
{
  const { ART, ART_WIDE } = await import("../../site/assets/js/sitekit/schema.js");
  const { img } = await import("../../site/assets/js/sitekit/util.js");
  const here = dirname(fileURLToPath(import.meta.url));
  for (const n of [...ART, ...ART_WIDE.map((x) => x + "-large")]) {
    let svg = "";
    try { svg = readFileSync(join(here, "../../site/assets/sitekit/art", n + ".svg"), "utf8"); } catch (e) { /* missing */ }
    ok(svg.startsWith("<svg") && !/<script|<text[^>]*>[A-Za-zÀ-ÿ]{3,}/.test(svg), `art ${n}: an SVG without script or words`);
    if (ART.includes(n)) ok(img(`art:${n}`, {}) === `/assets/sitekit/art/${n}.svg`, `art:${n} resolves`);
  }
  ok(img("art:../x", {}) === "", "art: refuses a path");
  const site = { name: "Test", slug: "test", theme: { preset: "sousbois" } };
  for (const lang of ["fr", "en", "de", "es"]) for (const mapKind of ["forest", "sprint"]) {
    const h = ed.mapextract({ props: { title: "M", mapKind } }, { site, lang, base: "/test" });
    ok(h.includes('class="mx"') && h.includes("<svg") && (h.match(/class="mx-i"/g) || []).length >= 6 && !/art\.mx\./.test(h), `mapextract ${mapKind} ${lang}: drawn map and the kit's legend`);
  }
  const own = ed.mapextract({ props: { image: "art:carte", items: [{ term: "Jaune", def: "Clairières", swatch: "open" }] } }, { site, lang: "fr", base: "/test" });
  ok(own.includes("/assets/sitekit/art/carte.svg") && own.includes("mx-sw-open") && (own.match(/class="mx-i"/g) || []).length === 1, "mapextract: the club's own picture and legend");
  const hero = ed.hero({ props: { title: "T", image: "art:foret", style: "type" } }, { site, lang: "fr", base: "/test" });
  ok(hero.includes("/assets/sitekit/art/foret-large.svg"), "type hero: a drawing's wide companion");
}

// the demo club's home (owner, 2026-12-02): the season's best and the recent races as headlines, no « weekend » any more
{
  const hv = JSON.parse(readFileSync(join(here, "..", "..", "site", "assets", "sites", "demo", "hautvernay", "site.json"), "utf8"));
  const home = renderPage(hv, "", { lang: "fr", data: hv.demoData, base: "/hautvernay" }).html;
  ok(/class="lv-season"/.test(home) && /Les meilleurs de la saison/.test(home), "hautvernay home: the season's best");
  ok(/class="lv-rl"/.test(home) && (home.match(/class="lv-rl-i"/g) || []).length >= 3, "hautvernay home: the recent races, a line each");
  ok(!/data-lv="weekend"/.test(home), "hautvernay home: no weekend block");
}

if (warn.length) console.log(`(not yet rendered by their module: ${warn.join(", ")})`);
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
