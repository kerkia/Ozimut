// node tools/sites/preview.mjs <site.json> <out dir> [--lang en] [--state before|during|after] [--member] [--preset <name>] [--mode light|dark]
// Writes each page of a site document as a static .html file (index.html, <page>.html, a-<post>.html, membres.html,
// mentions-legales.html), its links and the kit's CSS/JS paths rewritten to the files of this working copy, so that
// anyone can open it in a browser or screenshot it. posts.json beside site.json is read when present.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const [src, out] = args.filter((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1].startsWith("--") && !["--member"].includes(args[i - 1])));
if (!src || !out) { console.error("usage: node tools/sites/preview.mjs <site.json> <out dir> [--lang en] [--state during] [--member]"); process.exit(2); }
const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
// SITEKIT=<folder> renders with another copy of the kit (a test copy); the stylesheets stay this working copy's.
const { renderPage } = await import(process.env.SITEKIT ? pathToFileURL(join(process.env.SITEKIT, "render.js")).href : "../../site/assets/js/sitekit/render.js");
const site = JSON.parse(readFileSync(src, "utf8"));
const postsFile = join(dirname(resolve(src)), "posts.json");
const posts = existsSync(postsFile) ? (JSON.parse(readFileSync(postsFile, "utf8")).posts || JSON.parse(readFileSync(postsFile, "utf8"))) : [];
if (opt("--preset")) site.theme = { ...(site.theme || {}), preset: opt("--preset"), primary: undefined, accent: undefined, fonts: undefined, header: undefined, hero: undefined, motif: undefined, warmth: undefined, radius: undefined, mode: undefined, density: undefined, scale: undefined };
if (opt("--mode")) site.theme = { ...(site.theme || {}), mode: opt("--mode") };
mkdirSync(out, { recursive: true });
const assets = pathToFileURL(join(root, "site/assets/sitekit")).href;
const assetsRoot = pathToFileURL(join(root, "site/assets")).href;
const B = "/__B__";
const ctx = {
  lang: opt("--lang") || site.lang || "fr", member: args.includes("--member"), base: B, assets, posts,
  now: opt("--now") ? new Date(opt("--now")) : new Date(),
};
const st = opt("--state");
if (st) { ctx.state = st; ctx.stateForced = true; }
const file = (path) => (path === "" ? "index.html" : path.replace(/\//g, "-") + ".html");
function fix(html) {
  return html
    .replace(new RegExp(`(href|src|action)="${B}(/[^"?#]*)?(?:\\?[^"#]*)?(#[^"]*)?"`, "g"), (m, a, p, frag) => `${a}="${file((p || "").replace(/^\//, ""))}${frag || ""}"`)
    .replace(/(src|href)="\/assets\//g, `$1="${assetsRoot}/`)
    .replace(/url\(\/assets\//g, `url(${assetsRoot}/`);
}
const paths = (site.pages || []).map((p, i) => (i === 0 ? "" : p.slug));
for (const p of posts) paths.push(`a/${p.slug || p.id}`);
paths.push("mentions-legales");
if (site.settings && site.settings.membersArea) paths.push("membres");
paths.push("nope-404");
let n = 0;
for (const path of paths) {
  const r = renderPage(site, path, ctx);
  writeFileSync(join(out, file(path)), fix(r.html));
  n++;
  if (r.status !== 200 && path !== "nope-404") console.warn(`  ${path}: status ${r.status}`);
}
console.log(`${n} pages written to ${resolve(out)}`);
