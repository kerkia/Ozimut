// The clubs' websites, the server side (docs/sites/design.md): names, creation → draft → publication → a page served by the
// Function, a rename and its 301, the optimistic conflict, images and their quota, articles, a demo site served from the
// repository's files, the contact form, the login gate's decisions for a table of paths (the protected ones stay protected).
// Pure Node: an in-memory R2 (onlyIf, custom metadata, delimiters), node:sqlite for D1, the static files from disk.
//   node tools/sites/t_sites.mjs
import { DatabaseSync } from "node:sqlite";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const mod = (p) => import(pathToFileURL(join(ROOT, p)).href);
let fails = 0, passes = 0;
const check = (cond, what, extra) => { if (cond) passes++; else { fails++; console.log(`FAIL ${what}`, extra ?? ""); } };

// ---- R2's stand-in --------------------------------------------------------------------------------------------------------
function r2() {
  const store = new Map();
  let n = 0;
  const bytesOf = async (v) => {
    if (v == null) return new Uint8Array(0);
    if (typeof v === "string") return new TextEncoder().encode(v);
    if (v instanceof Uint8Array) return new Uint8Array(v);
    if (v instanceof ArrayBuffer) return new Uint8Array(v.slice(0));
    if (v instanceof ReadableStream) return new Uint8Array(await new Response(v).arrayBuffer());
    throw new Error("value type");
  };
  const obj = (key, e, body) => ({
    key, size: e.bytes.length, etag: e.etag, httpEtag: `"${e.etag}"`, customMetadata: { ...e.custom }, httpMetadata: { ...e.http }, uploaded: e.at,
    ...(body ? {
      body: new Response(e.bytes).body,
      json: async () => JSON.parse(new TextDecoder().decode(e.bytes)),
      text: async () => new TextDecoder().decode(e.bytes),
      arrayBuffer: async () => e.bytes.slice().buffer,
    } : {}),
  });
  return {
    store,
    async get(key) { const e = store.get(key); return e ? obj(key, e, true) : null; },
    async head(key) { const e = store.get(key); return e ? obj(key, e, false) : null; },
    async put(key, value, opts = {}) {
      const cur = store.get(key);
      const oi = opts.onlyIf;
      if (oi?.etagDoesNotMatch === "*" && cur) return null;
      if (oi?.etagMatches && (!cur || cur.etag !== oi.etagMatches)) return null;
      const e = { bytes: await bytesOf(value), etag: `e${++n}`, custom: { ...(opts.customMetadata || {}) }, http: { ...(opts.httpMetadata || {}) }, at: new Date() };
      for (const v of Object.values(e.custom)) if (typeof v !== "string") throw new Error(`custom metadata not a string: ${key}`);
      if (new TextEncoder().encode(JSON.stringify(e.custom)).length > 2048) throw new Error(`custom metadata over 2 KB: ${key}`);
      store.set(key, e);
      return obj(key, e, false);
    },
    async delete(keys) { for (const k of [].concat(keys)) store.delete(k); },
    async list({ prefix = "", delimiter, cursor, limit = 1000 } = {}) {
      const keys = [...store.keys()].filter((k) => k.startsWith(prefix)).sort();
      const objects = [], prefixes = new Set();
      for (const k of keys) {
        if (delimiter) { const i = k.indexOf(delimiter, prefix.length); if (i >= 0) { prefixes.add(k.slice(0, i + 1)); continue; } }
        objects.push(k);
      }
      const start = Number(cursor || 0), page = objects.slice(start, start + limit);
      const truncated = start + limit < objects.length;
      return { objects: page.map((k) => obj(k, store.get(k), false)), delimitedPrefixes: [...prefixes], truncated, ...(truncated ? { cursor: String(start + limit) } : {}) };
    },
  };
}

// ---- D1's stand-in --------------------------------------------------------------------------------------------------------
function d1() {
  const db = new DatabaseSync(":memory:");
  const val = (v) => (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : v);
  const rows = (sql) => /^\s*(SELECT|WITH)\b/i.test(sql) || /\bRETURNING\b/i.test(sql);
  class Stmt {
    constructor(sql, args = []) { this.sql = sql; this.args = args; }
    bind(...a) { return new Stmt(this.sql, a.map(val)); }
    exec() {
      const st = db.prepare(this.sql);
      if (rows(this.sql)) return { results: st.all(...this.args).map((r) => ({ ...r })), meta: { changes: 0 }, success: true };
      const r = st.run(...this.args);
      return { results: [], meta: { changes: Number(r.changes) }, success: true };
    }
    async first() { return this.exec().results[0] || null; }
    async all() { return this.exec(); }
    async run() { return this.exec(); }
  }
  return { raw: db, prepare: (sql) => new Stmt(sql), async batch(list) { return list.map((s) => s.exec()); } };
}

// ---- the static files (ASSETS): the repository's site/, some files of our own over it ---------------------------------------
function assets(over) {
  return {
    async fetch(u) {
      const path = new URL(typeof u === "string" ? u : u.url ?? u).pathname;
      if (over[path] !== undefined) return new Response(typeof over[path] === "string" ? over[path] : JSON.stringify(over[path]), { status: 200 });
      const f = normalize(join(ROOT, "site", decodeURIComponent(path)));
      if (!f.startsWith(join(ROOT, "site")) || !existsSync(f) || path.endsWith("/")) return new Response("Not found", { status: 404 });
      return new Response(readFileSync(f), { status: 200 });
    },
  };
}

// ---- the setting --------------------------------------------------------------------------------------------------------------
const DB = d1();
DB.raw.exec(`
  CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT, email_verified INTEGER, status TEXT, first_name TEXT, last_name TEXT,
    display_name TEXT, lang TEXT, licence TEXT, preview TEXT, demo_until TEXT, birth_year INTEGER);
  CREATE TABLE events (id INTEGER PRIMARY KEY);
  CREATE TABLE rate (k TEXT, window INTEGER, n INTEGER, PRIMARY KEY (k, window));
  CREATE TABLE mail_log (ts INTEGER, kind TEXT, provider TEXT);
  CREATE TABLE mail_queue (to_email TEXT, subject TEXT, html TEXT, text TEXT, kind TEXT, priority INTEGER, created_at INTEGER, token_hash TEXT, token_ttl INTEGER);`);
DB.raw.exec(readFileSync(join(ROOT, "migrations", "0030_orgs.sql"), "utf8"));
DB.raw.exec(`
  INSERT INTO users (id, email, email_verified, status, first_name, last_name, display_name, lang) VALUES
    (1, 'admin@ozimut.com', 1, 'active', 'Ada', 'Admin', 'Ada Admin', 'fr'),
    (2, 'web@club.test', 1, 'active', 'Wim', 'Web', 'Wim Web', 'en'),
    (3, 'ed@club.test', 1, 'active', 'Eda', 'Editor', 'Eda Editor', 'fr'),
    (4, 'member@club.test', 1, 'active', 'Mo', 'Member', 'Mo Member', 'fr'),
    (5, 'out@club.test', 1, 'active', 'Oz', 'Out', 'Oz Out', 'fr'),
    (6, 'boss@club.test', 1, 'active', 'Bo', 'Boss', 'Bo Boss', 'de');
  INSERT INTO orgs (id, cc, kind, code, name, state, source, created_at) VALUES (1, 'FR', 'club', '7707', 'Balise 77', 'claimed', 'directory', '2026-01-01'),
    (2, 'FR', 'club', '0109', 'O''Bugey', 'claimed', 'directory', '2026-01-01');
  INSERT INTO org_members (org_id, user_id, roles, source, state, since) VALUES (1, 2, 'webmaster', 'invited', 'ok', '2026-01-01'),
    (1, 3, 'editor', 'invited', 'ok', '2026-01-01'), (1, 4, '', 'federation', 'ok', '2026-01-01'), (1, 6, 'manager', 'federation', 'ok', '2026-01-01');`);

const BUCKET = r2();
const DEMO_SITE = { v: 1, kind: "club", name: "Club de démonstration", lang: "fr", langs: ["fr"], demo: true, identity: {}, theme: {}, nav: [],
  pages: [{ id: "p1", slug: "", title: "Accueil", blocks: [{ id: "b1", type: "text", props: { title: "Bienvenue démo", body: "<p>Démo</p>" } }] },
    { id: "p2", slug: "club", title: "Le club", members: true, blocks: [{ id: "b2", type: "text", props: { title: "Pour les membres", body: "<p>m</p>" } }] }],
  settings: { index: true, membersArea: true, contact: true }, demoData: {} };
const DEMO_SUB = { ...DEMO_SITE, kind: "event", name: "Trois jours démo", event: { start: "2027-07-01", end: "2027-07-03", place: "X", parent: "tdemo" },
  pages: [{ id: "q1", slug: "", title: "Accueil", blocks: [{ id: "c1", type: "text", props: { title: "Trois jours", body: "" } }] }] };
const ASSETS = assets({
  "/assets/sites/demo/index.json": { sites: [{ slug: "tdemo", key: "demo-tdemo" }, { slug: "trois", key: "demo-tdemo-trois", parent: "tdemo" }] },
  "/assets/sites/demo/tdemo/site.json": DEMO_SITE, "/assets/sites/demo/tdemo/posts.json": [],
  "/assets/sites/demo/tdemo-trois/site.json": DEMO_SUB,
  "/assets/build.txt": "testbuild1",
});
const env = { BUCKET, ASSETS, DB: DB.prepare ? DB : null, SESSION_SECRET: "test-secret", ADMIN_EMAILS: "admin@ozimut.com", SITES_OPEN: "0",
  SITES_QUOTA_MB: "1", DEV_ECHO: "1", SITE_URL: "https://ozimut.com" };
// a cache for the anonymous pages
const CACHE = new Map();
globalThis.caches = { default: { async match(req) { return CACHE.get(req.url)?.clone() || undefined; }, async put(req, res) { CACHE.set(req.url, res); } } };

const mw = await mod("functions/_middleware.js");
const api = await mod("functions/api/sites/[[path]].js");
const fn = await mod("functions/[site]/[[path]].js");
const S = await mod("functions/_lib/sites.js");
const names = await mod("functions/_lib/sitenames.js");
const cookie = async (uid) => `${mw.COOKIE}=${await mw.signSession({ uid, exp: Date.now() + 3600e3, cc: ["FR"], chk: Date.now() }, env.SESSION_SECRET)}`;
const ORIGIN = "https://ozimut.com";

async function call(method, path, { uid = 1, body, headers = {}, raw } = {}) {
  const h = new Headers(headers);
  if (uid) h.set("Cookie", await cookie(uid));
  if (body !== undefined && !raw) h.set("Content-Type", "application/json");
  const payload = raw ?? (body !== undefined ? JSON.stringify(body) : undefined);
  if (payload !== undefined) h.set("Content-Length", String(typeof payload === "string" ? new TextEncoder().encode(payload).length : payload.length));
  h.set("CF-Connecting-IP", headers.ip || "203.0.113.9");
  const request = new Request(`${ORIGIN}/api/sites${path}`, { method, headers: h, body: payload });
  const parts = path.split("?")[0].split("/").filter(Boolean);
  const res = await api.onRequest({ request, env, params: { path: parts } });
  let j = null; try { j = await res.clone().json(); } catch (e) { /* not JSON */ }
  return { status: res.status, j };
}
const waits = [];
async function serve(path, { uid = 0, headers = {} } = {}) {
  const h = new Headers(headers);
  if (uid) h.set("Cookie", await cookie(uid));
  const request = new Request(`${ORIGIN}${path}`, { headers: h });
  const res = await fn.onRequest({ request, env, params: {}, next: async () => new Response("STATIC", { status: 299 }), waitUntil: (p) => waits.push(p) });
  return { status: res.status, h: res.headers, text: res.status === 301 ? "" : await res.text() };
}
const settle = async () => { await Promise.all(waits.splice(0)); };

// ---- 1. names ----------------------------------------------------------------------------------------------------------------
check(!names.siteName("api") && !names.siteName("data") && !names.siteName("ab") && !names.siteName("Foo") && !names.siteName("push"), "reserved and malformed names");
check(names.siteName("hautvernay") && names.siteName("club-42"), "good names");
await BUCKET.put("trainclub-slug/balise77.json", JSON.stringify({ org: 1 }));
await BUCKET.put("trainclub-slug/obugey.json", JSON.stringify({ org: 2 }));
await BUCKET.put("trainclub/1.json", JSON.stringify({ slug: "balise77" }));
check(await S.nameState(env, ORIGIN, "obugey", { key: "1", org: 1 }) === "taken", "another club's trainings name is taken");
check(await S.nameState(env, ORIGIN, "balise77", { key: "1", org: 1 }) === "", "a club's own trainings name is free for it");
check(await S.nameState(env, ORIGIN, "tdemo", { key: "1" }) === "taken", "a demo's name is taken");
check(await S.nameState(env, ORIGIN, "agenda", { key: "1" }) === "reserved", "an app word is reserved");

// ---- 2. who may build ----------------------------------------------------------------------------------------------------------
check((await call("GET", "", { uid: 2 })).status === 403, "SITES_OPEN 0: a webmaster may not build yet");
check((await call("GET", "", { uid: 0 })).status === 401, "no session: 401");
const created = await call("POST", "", { uid: 1, body: { org: 1, model: "club", texts: { name: "Balise 77", pages: { club: { title: "Le club", slug: "le-club" } },
  blocks: { hero: { title: "Bienvenue à Balise 77", text: "Courir en forêt" } } } } });
check(created.status === 201 && created.j.key === "1", "the administrator creates the club's site", created);
check(created.j?.meta?.slug === "balise77", "its name proposed: the club's trainings' name", created.j?.meta?.slug);
const doc0 = created.j.draft.doc;
check(doc0.pages[0].slug === "" && doc0.pages.some((p) => p.slug === "le-club") && doc0.pages[0].blocks[0].type === "hero"
  && doc0.pages[0].blocks[0].props.title === "Bienvenue à Balise 77", "the model's pages, slugs and texts", doc0.pages.map((p) => p.slug));
check((await call("POST", "", { uid: 1, body: { org: 1, model: "club" } })).status === 409, "one site an org");
env.SITES_OPEN = "1";
check((await call("GET", "/1", { uid: 5 })).status === 403, "an outsider may not read the site's draft");
const ed = await call("GET", "/1", { uid: 3 });
check(ed.status === 200 && ed.j.rights.write && !ed.j.rights.site, "an editor reads it, may write, may not build", ed.j?.rights);
check((await call("PUT", "/1/draft", { uid: 3, body: { doc: doc0, base: 1 } })).status === 403, "an editor may not change the draft");
const list = await call("GET", "", { uid: 2 });
check(list.status === 200 && list.j.orgs.length === 1 && list.j.orgs[0].sites[0].slug === "balise77" && list.j.orgs[0].rights.site, "the webmaster's list", list.j);

// ---- 3. draft, conflict, cleaning, publication --------------------------------------------------------------------------------
const doc1 = structuredClone(doc0);
doc1.pages[1].blocks.unshift({ id: "x1", type: "text", props: { title: "Notre histoire", body: `<p>Fondé en 1977<script>alert(1)</script><img src=x onerror=alert(2)></p>`,
  image: "javascript:alert(3)" } });
doc1.pages[1].blocks.push({ id: "x2", type: "cta", props: { title: "Venez", cta: { label: "Go", href: "javascript:alert(1)" }, cta2: { label: "Out", href: "https://example.org/x" } } });
doc1.theme.primary = "red;}</style><script>";
const put1 = await call("PUT", "/1/draft", { uid: 2, body: { doc: doc1, base: 1 } });
check(put1.status === 200 && put1.j.rev === 2, "the webmaster saves the draft", put1);
check((await call("PUT", "/1/draft", { uid: 1, body: { doc: doc1, base: 1 } })).status === 409, "a save on an old rev: 409 conflict");
const got = (await call("GET", "/1", { uid: 2 })).j.draft.doc;
const tb = got.pages[1].blocks[0], cb = got.pages[1].blocks.find((b) => b.type === "cta");
check(!/<script|onerror|alert\(1\)/i.test(tb.props.body) && /Fondé en 1977/.test(tb.props.body), "rich text cleaned by the kit's sanitiser", tb.props.body);
check(tb.props.image === "", "a javascript: image ref dropped");
check(cb.props.cta.href === "" && cb.props.cta2.href === "https://example.org/x", "links: javascript: dropped, https kept", cb.props);
check(got.theme.primary === "#2f6b3a", "a colour that is no colour replaced", got.theme.primary);
const badDoc = structuredClone(got); badDoc.pages[1].slug = "membres"; badDoc.pages[1].blocks.push({ id: "z", type: "nosuchblock", props: {} });
const putBad = await call("PUT", "/1/draft", { uid: 2, body: { doc: badDoc, base: 2 } });
check(putBad.status === 200 && putBad.j.problems.some((x) => x.what === "reserved") && putBad.j.problems.some((x) => x.what === "type"),
  "a reserved page slug and an unknown block said as problems", putBad.j);
const stored = (await call("GET", "/1", { uid: 2 })).j.draft.doc;
check(stored.pages[1].slug === "membres-1" && !stored.pages[1].blocks.some((b) => b.type === "nosuchblock"), "and mended in the draft stored", stored.pages[1].slug);
const noName = structuredClone(got); noName.name = "";
await call("PUT", "/1/draft", { uid: 2, body: { doc: noName, base: 3 } });
const pubBad = await call("POST", "/1/publish", { uid: 2, body: { note: "essai" } });
check(pubBad.status === 422 && pubBad.j.problems?.some((x) => x.where === "name"), "a site without a name is not published", pubBad.j);
await call("PUT", "/1/draft", { uid: 2, body: { doc: got, base: 4 } });
const pub1 = await call("POST", "/1/publish", { uid: 2, body: { note: "Première version" } });
check(pub1.status === 200 && pub1.j.version === 1 && pub1.j.meta.state === "published", "published", pub1);
const vers = await call("GET", "/1/versions", { uid: 2 });
check(vers.j?.versions?.[0]?.note === "Première version" && vers.j.versions[0].name === "Wim Web", "the versions list", vers.j);

// ---- 4. serving ------------------------------------------------------------------------------------------------------------------
await settle();
let page = await serve("/balise77");
check(page.status === 200 && /Balise 77/.test(page.text) && /Bienvenue à Balise 77/.test(page.text), "the home page served", page.status);
check(/script-src 'self' https:\/\/challenges\.cloudflare\.com( 'sha256-[A-Za-z0-9+/=]+')*;/.test(page.h.get("Content-Security-Policy") || ""), "a CSP", page.h.get("Content-Security-Policy"));
if (/<head>[\s\S]*<script>[\s\S]*<\/head>/.test(page.text)) check(/'sha256-[A-Za-z0-9+/=]{44}'/.test(page.h.get("Content-Security-Policy")), "the head's inline script allowed by its hash");
check(!/<body[\s\S]*<script>(?!<)/.test(page.text.replace(/<script type="application\/json"[\s\S]*?<\/script>/g, "")), "no inline script in the body");
check(page.h.get("X-Content-Type-Options") === "nosniff" && /public, max-age=300/.test(page.h.get("Cache-Control")), "cache and security headers", page.h.get("Cache-Control"));
page = await serve("/balise77/le-club");
check(page.status === 200 && /Fondé en 1977/.test(page.text) && !/<script>alert/.test(page.text), "a page, its text clean", page.status);
check((await serve("/balise77/")).status === 301 && (await serve("/Balise77")).status === 301, "a trailing slash and capitals: 301");
const nf = await serve("/personne-ici");
check(nf.status === 404 && /existe pas|does not exist/.test(nf.text) && nf.h.get("X-Robots-Tag") === "noindex", "a name nobody holds: our 404", nf.status);
check((await serve("/balise77/nulle-part")).status === 404, "an unknown page of a site: 404");
check((await serve("/data/fr/agenda.json")).status === 299 && (await serve("/api/sites")).status === 299 && (await serve("/favicon.png")).status === 299,
  "the app's own paths go on to the static files (next)");
await BUCKET.delete("sites/1/pub.json");
check((await serve("/balise77")).status === 200, "an anonymous page kept in the cache");
await BUCKET.put("sites/1/pub.json", JSON.stringify(got));
const sm = await serve("/balise77/sitemap.xml");
check(sm.status === 200 && /<loc>https:\/\/ozimut\.com\/balise77\/le-club<\/loc>/.test(sm.text), "the sitemap", sm.text.slice(0, 200));
check((await serve("/balise77/agenda.ics")).text.startsWith("BEGIN:VCALENDAR"), "the calendar feed");
check((await serve("/balise77/membres")).status === 200, "the members' area page answers");
const mpage = await serve("/balise77/membres");
check(/no-store/.test(mpage.h.get("Cache-Control")) && mpage.h.get("X-Robots-Tag") === "noindex", "the members' area: never cached, noindex");

// preview of the draft
const d2 = structuredClone(got); d2.pages[0].blocks[0].props.title = "Titre en brouillon";
await call("PUT", "/1/draft", { uid: 2, body: { doc: d2, base: (await call("GET", "/1", { uid: 2 })).j.draft.rev } });
check(!/Titre en brouillon/.test((await serve("/balise77?apercu=1")).text), "?apercu=1 without a session: the published page");
const prev = await serve("/balise77?apercu=1", { uid: 2 });
check(/Titre en brouillon/.test(prev.text) && /no-store/.test(prev.h.get("Cache-Control")) && prev.h.get("X-Robots-Tag") === "noindex", "the webmaster's preview of the draft", prev.status);
check(!/Titre en brouillon/.test((await serve("/balise77?apercu=1", { uid: 4 })).text), "a plain member sees no draft");

// ---- 5. rename, moved -----------------------------------------------------------------------------------------------------------
check((await call("POST", "/1/name", { uid: 2, body: { name: "obugey" } })).status === 409, "another club's trainings name refused");
const rn = await call("POST", "/1/name", { uid: 2, body: { name: "balise-77" } });
check(rn.status === 200 && rn.j.meta.slug === "balise-77", "renamed", rn);
const mv = await serve("/balise77/le-club?lang=fr");
check(mv.status === 301 && mv.h.get("Location") === "/balise-77/le-club?lang=fr", "the old name: 301 to the new", mv.h.get("Location"));
check((await serve("/balise-77/le-club")).status === 200, "the new name serves");
check((await call("GET", "/name?check=balise77", { uid: 2 })).j.ok === false, "the old name stays held");

// ---- 6. images and the quota (1 MB in this test) -------------------------------------------------------------------------------
const jpeg = (n, seed) => { const b = new Uint8Array(n); for (let i = 0; i < n; i++) b[i] = (i * 31 + seed) & 255; b.set([0xff, 0xd8, 0xff, 0xe0], 0); return b; };
const thumb = jpeg(2000, 9);
const both = new Uint8Array(600000 + thumb.length); both.set(jpeg(600000, 1)); both.set(thumb, 600000);
const up = await call("POST", "/1/img", { uid: 3, raw: both, headers: { "X-Thumb-Length": String(thumb.length), "X-Width": "1200", "X-Height": "800", "X-Alt": encodeURIComponent("Départ en forêt") } });
check(up.status === 201 && /^[a-f0-9]{64}$/.test(up.j.img.sha) && up.j.img.alt === "Départ en forêt" && up.j.img.thumb && up.j.img.url === `/balise-77/_img/${up.j.img.sha}`, "an image uploaded with its thumbnail", up);
const sha = up.j.img.sha;
check((await call("POST", "/1/img", { uid: 3, raw: jpeg(600000, 2) })).status === 413, "the quota refuses the next");
check((await call("POST", "/1/img", { uid: 3, raw: new TextEncoder().encode(`<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>`) })).status === 415, "an SVG is refused");
const im = await serve(`/balise-77/_img/${sha}`);
check(im.status === 200 && im.h.get("Content-Type") === "image/jpeg" && /immutable/.test(im.h.get("Cache-Control")) && /sandbox/.test(im.h.get("Content-Security-Policy")), "the image served", im.status);
check((await serve(`/balise-77/_img/${sha}.t`)).status === 200, "its thumbnail served");
check((await serve(`/balise-77/_img/../../site-slug`)).status !== 200, "no path out of a site's images");
const media = await call("GET", "/1/media", { uid: 3 });
check(media.j.images.length === 1 && media.j.quota.used > 600000, "the media list and the quota used", media.j?.quota);
check((await call("PATCH", `/1/img/${sha}`, { uid: 3, body: { credit: "Photo du club", minors: true } })).j.img.minors === true, "an image's words changed");
// used by the published site: kept
const d3 = (await call("GET", "/1", { uid: 2 })).j.draft;
d3.doc.pages[0].blocks[0].props.image = `img:${sha}`;
await call("PUT", "/1/draft", { uid: 2, body: { doc: d3.doc, base: d3.rev } });
await call("POST", "/1/publish", { uid: 2, body: {} });
check((await call("DELETE", `/1/img/${sha}`, { uid: 2 })).status === 409, "an image the published site shows cannot be deleted");

// ---- 7. articles -------------------------------------------------------------------------------------------------------------
const np = await call("POST", "/1/posts", { uid: 3, body: { title: "Résultats du week-end", summary: "Trois podiums", html: "<p>Bravo<script>x()</script></p>", cats: ["Résultats"] } });
check(np.status === 201 && np.j.post.state === "draft" && np.j.post.slug === "resultats-du-week-end" && !/script/.test(np.j.post.html), "an editor writes an article", np.j);
const pid = np.j.post.id;
check((await serve("/balise-77/a/resultats-du-week-end")).status === 404, "a draft article is not served");
const pp = await call("POST", `/1/posts/${pid}/publish`, { uid: 3 });
check(pp.j?.post?.state === "published", "without review the editor's article is published", pp.j);
const art = await serve("/balise-77/a/resultats-du-week-end");
check(art.status === 200 && /Bravo/.test(art.text), "the article served", art.status);
check(/Résultats du week-end/.test((await serve("/balise-77/feed.xml")).text), "the news feed");
const dd = (await call("GET", "/1", { uid: 2 })).j.draft; dd.doc.settings.review = true;
await call("PUT", "/1/draft", { uid: 2, body: { doc: dd.doc, base: dd.rev } });
const np2 = await call("POST", "/1/posts", { uid: 3, body: { title: "Sortie club" } });
check((await call("POST", `/1/posts/${np2.j.post.id}/publish`, { uid: 3 })).j.post.state === "proposed", "under review the editor's article is proposed");
check((await call("PUT", `/1/posts/${pid}`, { uid: 3, body: { title: "x" } })).status === 403, "under review an editor's published article is locked");
check((await call("POST", `/1/posts/${np2.j.post.id}/publish`, { uid: 2 })).j.post.state === "published", "the webmaster publishes it");
check((await call("GET", "/1/posts", { uid: 3 })).j.posts.length === 2, "the editor's list");

// ---- 8. sub-site, log, stats ------------------------------------------------------------------------------------------------------
const sub = await call("POST", "/1/sub", { uid: 2, body: { name: "3jours", model: "event", texts: { name: "Les 3 jours" } } });
check(sub.status === 201 && sub.j.key === "1~3jours", "an event sub-site", sub);
check((await call("POST", "/1/sub", { uid: 2, body: { name: "le-club", model: "event" } })).status === 409, "a sub-site may not take a page's name");
await call("POST", "/1~3jours/publish", { uid: 2, body: {} });
check(/Les 3 jours/.test((await serve("/balise-77/3jours")).text), "the sub-site served under its parent");
const log = await call("GET", "/1/log", { uid: 2 });
check(log.j.log.some((e) => e.what === "publish" && e.name === "Wim Web"), "the log", log.j?.log?.slice(0, 3));
await settle();
const st = await call("GET", "/1/stats", { uid: 2 });
check(Object.values(st.j.months).some((m) => Object.values(m.days).some((d) => d["/"] >= 1)), "visits counted by day and page", st.j);
check(!JSON.stringify(st.j).includes("203.0.113"), "no address in the counts");

// ---- 9. demo sites -----------------------------------------------------------------------------------------------------------
const demo = await serve("/tdemo");
check(demo.status === 200 && /Bienvenue démo/.test(demo.text), "a demo site served from the repository's files", demo.status);
check(!/Pour les membres/.test((await serve("/tdemo/club")).text) && /Pour les membres/.test((await serve("/tdemo/club?vue=membre")).text), "a demo's members' view by ?vue=membre");
check(/Trois jours/.test((await serve("/tdemo/trois")).text), "a demo sub-site");
check((await call("GET", "/demo-tdemo", { uid: 1 })).status === 403, "a demo is not edited through the API");

// ---- 10. the contact form -------------------------------------------------------------------------------------------------------
const logs = []; const orig = console.log; console.log = (...a) => logs.push(a.join(" "));
const c1 = await call("POST", "/contact", { uid: 0, body: { site: "balise-77", subject: "", name: "Jeanne", mail: "jeanne@example.org", message: "Bonjour, je voudrais essayer." } });
console.log = orig;
check(c1.status === 200 && logs.some((l) => /to boss@club\.test/.test(l) && /reply to jeanne@example\.org/.test(l)), "the contact form mails the managers, reply-to the sender", { c1, logs });
check((await call("POST", "/contact", { uid: 0, body: { site: "balise-77", name: "J", mail: "pas-une-adresse", message: "x y" } })).status === 422, "a bad address refused");
check((await call("POST", "/contact", { uid: 0, body: { site: "tdemo", name: "J", mail: "j@example.org", message: "Bonjour" } })).j?.demo === true, "a demo site's form sends nothing");
for (let i = 0; i < 4; i++) await call("POST", "/contact", { uid: 0, body: { site: "personne", name: "J", mail: "j@example.org", message: "Bonjour" } });
check((await call("POST", "/contact", { uid: 0, body: { site: "balise-77", name: "J", mail: "j@example.org", message: "Bonjour" } })).status === 429, "5 an hour an address");

// ---- 11. unpublished, suspended ---------------------------------------------------------------------------------------------------
await call("POST", "/1/unpublish", { uid: 2 });
check((await serve("/balise-77")).status === 404 || CACHE.size > 0, "unpublished: 404 (the cache aside)");
CACHE.clear();
check((await serve("/balise-77")).status === 404, "unpublished: 404");
check((await serve(`/balise-77/_img/${sha}`)).status === 200, "its uploads still served (the builder's preview)");
await call("POST", "/1/publish", { uid: 2, body: {} });
check((await call("POST", "/1/suspend", { uid: 2, body: { on: true } })).status === 403, "only an administrator suspends");
await call("POST", "/1/suspend", { uid: 1, body: { on: true } });
CACHE.clear();
check((await serve("/balise-77")).status === 404 && (await call("POST", "/1/publish", { uid: 2, body: {} })).status === 403, "suspended: not served, not published by the club");
await call("POST", "/1/suspend", { uid: 1, body: { on: false } });
check((await serve("/balise-77")).status === 200, "the suspension lifted");

// ---- 12. an account deleted ---------------------------------------------------------------------------------------------------
await S.forgetSiteUser(env, 2);
const log2 = (await call("GET", "/1/log", { uid: 1 })).j.log;
check(!log2.some((e) => e.by === 2 || e.name === "Wim Web"), "the deleted account's name leaves the log");
check(!(await call("GET", "/1/versions", { uid: 1 })).j.versions.some((v) => v.name === "Wim Web"), "and the versions");
await S.forgetSiteUser(env, 3);
const posts3 = (await call("GET", "/1/posts", { uid: 1 })).j.posts;
check(posts3.every((p) => p.by !== 3) && posts3.some((p) => p.author === "Eda Editor"), "an article keeps its byline, loses its `by`", posts3);

// ---- 12b. the administrators' index, deletion ----------------------------------------------------------------------------------
const all = await call("GET", "/all", { uid: 1 });
check(all.j.sites.length === 2 && all.j.sites.some((x) => x.key === "1~3jours"), "the administrators' index", all.j);
check((await call("GET", "/all", { uid: 2 })).status === 403, "the index is the administrators'");
check((await call("DELETE", "/1~3jours", { uid: 3 })).status === 403, "an editor may not delete a site");
check((await call("DELETE", "/1~3jours", { uid: 2 })).j.ok && !(await S.loadMeta(env, "1")).subs.includes("3jours"), "a sub-site deleted, its parent told");
check((await serve("/balise-77/3jours")).status === 404, "the deleted sub-site no longer served");
await call("DELETE", "/1", { uid: 2 });
check(![...BUCKET.store.keys()].some((k) => k.startsWith("sites/1/") || k.startsWith("site-slug/")), "a site deleted with its names, uploads and articles",
  [...BUCKET.store.keys()].filter((k) => k.startsWith("sites/") || k.startsWith("site-slug/")));
check((await serve("/balise-77")).status === 404 && (await serve("/balise77")).status === 404, "its names free again");

// ---- 12c. private previews (docs/sites/design.md « Private previews ») --------------------------------------------------------
check((await call("GET", "/previews", { uid: 2 })).status === 403 && (await call("POST", "/previews", { uid: 2, body: { name: "X" } })).status === 403,
  "previews: refused to a non-administrator");
check((await call("POST", "/previews", { uid: 1, body: { name: "", ref: "7707" } })).status === 422, "a preview needs a name");
const pvNew = await call("POST", "/previews", { uid: 1, body: { name: "OPA Montigny", ref: "7707" } });
const pvKey = pvNew.j?.key, pvUrl = pvNew.j?.url || "";
check(pvNew.status === 201 && /^pv-[a-z0-9]{10}$/.test(pvKey) && /^\/opa-montigny-[a-z0-9]{8}$/.test(pvUrl), "an administrator creates a preview: its key and secret address", pvNew.j);
check(pvNew.j?.meta?.org === 0 && pvNew.j.meta.preview === true && pvNew.j.meta.ref === "7707" && pvNew.j.draft.doc.identity.org === "7707",
  "a preview belongs to no org and shows the association's code", pvNew.j?.meta);
check(await S.canSite(env, { id: 1, email: "admin@ozimut.com", email_verified: 1 }, pvKey, "site") && !(await S.canSite(env, { id: 6, email: "boss@club.test", email_verified: 1 }, pvKey, "site")),
  "canSite on a preview: administrators only");
check((await call("GET", `/${pvKey}`, { uid: 2 })).status === 403 && (await call("PUT", `/${pvKey}/draft`, { uid: 6, body: { doc: {}, base: 1 } })).status === 403,
  "a preview's draft refused to a non-administrator");
check((await serve(pvUrl)).status === 404, "a preview not published: 404");
// an import-like draft: the association's code left out (the server puts it back), a contact form, a members-only block
const pvDoc = structuredClone(pvNew.j.draft.doc);
pvDoc.identity.org = "";
pvDoc.pages[0].blocks = [{ id: "h1", type: "text", props: { title: "Bienvenue chez OPA", body: "<p>Proposition</p>" } },
  { id: "m1", type: "text", members: true, props: { title: "Secret des adhérents", body: "<p>s</p>" } },
  { id: "c1", type: "contact", props: { title: "Écrire au club" } }];
const pvPut = await call("PUT", `/${pvKey}/draft`, { uid: 1, body: { doc: pvDoc, base: 1 } });
check(pvPut.status === 200 && (await call("GET", `/${pvKey}`, { uid: 1 })).j.draft.doc.identity.org === "7707", "the preview's draft saved, its code kept", pvPut.j);
const pvImg = await call("POST", `/${pvKey}/img`, { uid: 1, raw: jpeg(3000, 5) });
check(pvImg.status === 201 && pvImg.j.img.url === `${pvUrl}/_img/${pvImg.j.img.sha}`, "an image into the preview", pvImg.j);
const pvPost = await call("POST", `/${pvKey}/posts`, { uid: 1, body: { title: "Le week-end du club", html: "<p>Article</p>" } });
await call("POST", `/${pvKey}/posts/${pvPost.j?.post?.id}/publish`, { uid: 1 });
check((await call("POST", `/${pvKey}/publish`, { uid: 1, body: { note: "import" } })).status === 200, "the preview published");
check((await call("POST", `/${pvKey}/name`, { uid: 1, body: { name: "opa" } })).status === 400 && (await call("POST", `/${pvKey}/sub`, { uid: 1, body: { name: "trois", model: "event" } })).status === 400,
  "a preview is neither renamed nor given a sub-site");
await settle();
const pvPage = await serve(pvUrl);
check(pvPage.status === 200 && /Bienvenue chez OPA/.test(pvPage.text), "a published preview served to anyone, without a session", pvPage.status);
check(pvPage.h.get("X-Robots-Tag") === "noindex, nofollow, noarchive" && pvPage.h.get("Referrer-Policy") === "no-referrer" && /no-store/.test(pvPage.h.get("Cache-Control")),
  "its headers: noindex nofollow noarchive, no referrer, not cached", [pvPage.h.get("X-Robots-Tag"), pvPage.h.get("Referrer-Policy"), pvPage.h.get("Cache-Control")]);
check(/<meta name="robots" content="noindex,nofollow">/.test(pvPage.text) && /<meta name="referrer" content="no-referrer">/.test(pvPage.text), "its robots and referrer meta");
check(/class="demobar pvbar"/.test(pvPage.text) && /Aperçu privé/.test(pvPage.text) && /ne pas diffuser/.test(pvPage.text), "the private preview's bar");
check(/data-demo="preview"/.test(pvPage.text), "its contact form sends nothing");
check(!/Secret des adhérents/.test(pvPage.text) && !/Secret des adhérents/.test((await serve(pvUrl, { uid: 1 })).text)
  && !/Secret des adhérents/.test((await serve(`${pvUrl}?vue=membre`, { uid: 4 })).text), "nobody is a member of a preview, administrators included");
const pvMem = await serve(`${pvUrl}/membres`, { uid: 1 });
check(pvMem.status === 200 && /Un aperçu de l'espace membres|aperçu privé/.test(pvMem.text) && !/data-members>/.test(pvMem.text) && !/data-signin/.test(pvMem.text),
  "its members' page: the preview's card only", pvMem.status);
check(!/<loc>/.test((await serve(`${pvUrl}/sitemap.xml`)).text), "its sitemap lists nothing");
check(/Le week-end du club/.test((await serve(`${pvUrl}/a/le-week-end-du-club`)).text), "its article served");
const pvIm = await serve(`${pvUrl}/_img/${pvImg.j.img.sha}`);
check(pvIm.status === 200 && pvIm.h.get("X-Robots-Tag") === "noindex, nofollow, noarchive" && pvIm.h.get("Referrer-Policy") === "no-referrer", "its images: noindex, no referrer");
check(![...CACHE.keys()].some((k) => k.includes(pvUrl)), "never in the Cache API");
await settle();
check(!Object.keys((await call("GET", `/${pvKey}/stats`, { uid: 1 })).j.months || {}).length, "its visits not counted");
const mailLogs = []; const orig2 = console.log; console.log = (...a) => mailLogs.push(a.join(" "));
const pvC = await call("POST", "/contact", { uid: 0, headers: { ip: "198.51.100.7" }, body: { site: pvUrl.slice(1), name: "Jeanne", mail: "jeanne@example.org", message: "Bonjour" } });
console.log = orig2;
check(pvC.status === 200 && pvC.j?.preview === true && !mailLogs.some((l) => /jeanne@example\.org/.test(l)), "its contact form answers ok and mails nobody", { pvC, mailLogs });
const allPv = await call("GET", "/all", { uid: 1 });
check(allPv.j.previews.length === 1 && allPv.j.previews[0].key === pvKey && !allPv.j.sites.some((x) => x.key === pvKey), "the administrators' index lists previews apart", allPv.j);
check((await call("GET", "/previews", { uid: 1 })).j.previews[0]?.url === pvUrl, "the previews' list");
// a new link: the old one dies (404, never a 301)
const rl = await call("POST", `/${pvKey}/relink`, { uid: 1 });
check(rl.status === 200 && rl.j.url !== pvUrl && /^\/opa-montigny-[a-z0-9]{8}$/.test(rl.j.url), "a new secret address", rl.j);
const oldServe = await serve(pvUrl);
check(oldServe.status === 404 && !oldServe.h.get("Location"), "the old address: 404, no redirect", oldServe.status);
check(!BUCKET.store.has(`site-slug${pvUrl}.json`), "the old name freed");
check((await serve(rl.j.url)).status === 200, "the new address serves");
check((await call("POST", `/1~x/relink`, { uid: 1 })).status !== 200, "only a preview is re-linked");
await call("POST", `/${pvKey}/unpublish`, { uid: 1 });
check((await serve(rl.j.url)).status === 404, "an unpublished preview: 404 at once");
check((await call("DELETE", `/${pvKey}`, { uid: 2 })).status === 403, "a non-administrator may not delete a preview");
check((await call("DELETE", `/${pvKey}`, { uid: 1 })).j?.ok && ![...BUCKET.store.keys()].some((k) => k.startsWith(`sites/${pvKey}/`) || k === `site-slug${rl.j.url}.json`),
  "a preview deleted with its names, images and articles");
check((await serve(rl.j.url)).status === 404, "a deleted preview: 404");

// ---- 13. the login gate ---------------------------------------------------------------------------------------------------------
const gate = async (method, path, uid = 0) => {
  const h = new Headers(); if (uid) h.set("Cookie", await cookie(uid));
  const res = await mw.onRequest({ request: new Request(`${ORIGIN}${path}`, { method, headers: h }), env: { ...env, DB: env.DB }, next: async () => new Response("NEXT", { status: 299 }) });
  return res.status;
};
const table = [
  ["GET", "/hautvernay", 0, 299], ["GET", "/hautvernay/membres", 0, 299], ["HEAD", "/balise-77/a/x", 0, 299], ["GET", "/tdemo/trois/programme", 0, 299],
  ["POST", "/hautvernay", 0, 401], ["POST", "/api/sites/contact", 0, 299], ["GET", "/api/sites", 0, 401], ["GET", "/api/sites/1", 0, 401],
  ["GET", "/data/fr/runners.json", 0, 401], ["GET", "/data/fr/r/1.json", 0, 401], ["GET", "/api/account/me", 0, 401], ["GET", "/auth/1.json", 0, 404],
  ["GET", "/%61uth/1.json", 0, 404], ["GET", "/%61pi/sites", 0, 401], ["GET", "/admin", 0, 401], ["GET", "/push/x", 0, 401], ["GET", "/monclub", 0, 401],
  ["GET", "/assets/js/app.js", 0, 299], ["GET", "/", 0, 299], ["GET", "/robots.txt", 0, 299], ["GET", "/e/balise77", 0, 299], ["GET", "/t/ABCD1234", 0, 299],
  ["GET", "/data/prov/blocked.json", 0, 401], ["GET", "/hautvernay/../auth/1.json", 0, 404], ["GET", "/ab", 0, 401], ["GET", "/api/orgs", 0, 401],
  ["GET", "/hautvernay", 2, 299], ["GET", "/api/sites", 2, 299],
];
for (const [m, p, u, want] of table) { const got = await gate(m, p, u); check(got === want, `gate ${m} ${p} ${u ? "(session)" : ""}: ${got}, wanted ${want}`); }

// a new club site's home (owner, 2026-12-02): the season's best and the recent races as headlines, no « weekend »
{
  const { newDoc } = await mod("functions/_lib/sites.js");
  const { pageFromModel } = await mod("site/assets/js/clubsite/model.js");
  const home = newDoc("club", { name: "Club" }).pages[0].blocks;
  check(home.some((b) => b.type === "season") && !home.some((b) => b.type === "weekend"), "newDoc home: season, no weekend");
  check(home.find((b) => b.type === "results")?.props.view === "lines" && home.find((b) => b.type === "results")?.props.count === 6, "newDoc home: results as lines, 6");
  const bh = pageFromModel("home").blocks;
  check(bh.find((b) => b.type === "results")?.props.view === "lines" && bh.find((b) => b.type === "season")?.props.count === 3, "builder home: the same");
  check(pageFromModel("results").blocks.find((b) => b.type === "results")?.props.view === "tabs", "the results page keeps the tabs");
}

console.log(`${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
