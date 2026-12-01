// node tools/sites/t_doma.mjs — members' maps on a club's website (docs/sites/design.md « Members' maps (DOMA) »; _lib/clubdoma.js,
// /api/mymaps/clubs, the « doma » block, the site's thumbnail route /<name>/_map/<token>.t), end to end on an in-memory SQLite
// (node:sqlite) standing for D1 and a Map standing for R2:
//   a map is shared by its owner only, with a club the owner is a member of; scope members vs public; withdrawn at once (its link
//   and its thumbnail die, the list drops it); a minor's name (and a name asked shortened) is « Prénom N. »; the thumbnail route
//   refuses a map not shared, shared with another club, or the members' to a visitor; the block renders filters and cards.
// Invented people and clubs only. Exit 1 on a failure.
import { DatabaseSync } from "node:sqlite";
import { onRequest as mymapsApi } from "../../functions/api/mymaps/[[path]].js";
import { onRequest as siteFn } from "../../functions/[site]/[[path]].js";
import { listFor, thumbFor, runnerName, isMinor } from "../../functions/_lib/clubdoma.js";
import { liveData, _clear } from "../../functions/_lib/sitedata.js";
import { signSession, COOKIE } from "../../functions/_middleware.js";
import { render as domaBlock } from "../../site/assets/js/sitekit/blocks/doma.js";
import { renderPage } from "../../site/assets/js/sitekit/render.js";
import { BLOCKS, LIVE, PAGE_RESERVED } from "../../site/assets/js/sitekit/schema.js";
import fr from "../../site/assets/js/sitekit/i18n/doma.fr.js";
import en from "../../site/assets/js/sitekit/i18n/doma.en.js";
import de from "../../site/assets/js/sitekit/i18n/doma.de.js";
import es from "../../site/assets/js/sitekit/i18n/doma.es.js";

let fails = 0, passes = 0;
const ok = (c, msg) => { if (c) passes++; else { fails++; console.error("FAIL:", msg); } };
const eq = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), `${msg}: ${JSON.stringify(a)} !== ${JSON.stringify(b)}`);

// ---- D1 on SQLite ----------------------------------------------------------------------------------------------------------
const db = new DatabaseSync(":memory:");
db.exec(`
CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT, first_name TEXT, last_name TEXT, display_name TEXT, licence TEXT DEFAULT '', status TEXT DEFAULT 'active',
  email_verified INTEGER DEFAULT 1, demo_until TEXT, birth_year INTEGER, child INTEGER DEFAULT 0);
CREATE TABLE mymaps (id TEXT PRIMARY KEY, user_id INTEGER, sha TEXT, title TEXT, day TEXT, place TEXT, notes TEXT, type TEXT, bytes INTEGER, w INTEGER, h INTEGER,
  geo TEXT, lat REAL, lon REAL, thumb INTEGER DEFAULT 0, country TEXT DEFAULT '', region TEXT DEFAULT '', dept TEXT DEFAULT '', private INTEGER DEFAULT 0,
  created_at TEXT, updated_at TEXT);
CREATE TABLE mymap_runs (id TEXT PRIMARY KEY, map_id TEXT, user_id INTEGER, title TEXT, day TEXT, start_ms INTEGER, dur REAL, dist REAL, source TEXT,
  personal INTEGER, bytes INTEGER, note TEXT, created_at TEXT);
CREATE TABLE mymap_links (token TEXT PRIMARY KEY, user_id INTEGER, map_id TEXT, traces INTEGER DEFAULT 1, created_at TEXT);
CREATE UNIQUE INDEX mymap_links_one ON mymap_links (user_id, IFNULL(map_id, ''));
CREATE TABLE orgs (id INTEGER PRIMARY KEY, cc TEXT, kind TEXT, code TEXT, name TEXT, parent INTEGER, state TEXT, source TEXT, created_at TEXT, claimed_at TEXT);
CREATE TABLE org_members (org_id INTEGER, user_id INTEGER, roles TEXT DEFAULT '', source TEXT, state TEXT DEFAULT 'ok', until TEXT, since TEXT, added_by INTEGER,
  PRIMARY KEY (org_id, user_id));
CREATE TABLE rate (k TEXT, window INTEGER, n INTEGER, PRIMARY KEY (k, window));
INSERT INTO users (id, email, first_name, last_name) VALUES (1, 'alix@example.test', 'Alix', 'Martin'), (3, 'zoe@example.test', 'Zoé', 'Lemaire'),
  (4, 'outsider@example.test', 'Paul', 'Dehors');
INSERT INTO users (id, email, first_name, last_name, birth_year) VALUES (2, 'leo@example.test', 'Léo', 'Durand', ${new Date().getFullYear() - 13});
INSERT INTO orgs (id, cc, kind, code, name, state, source, created_at) VALUES (42, 'fr', 'club', '7799', 'Balise Exemple', 'claimed', 'directory', '2026-01-01'),
  (43, 'fr', 'club', '7798', 'Voisin', 'claimed', 'directory', '2026-01-01');
INSERT INTO org_members (org_id, user_id, state, since) VALUES (42, 1, 'ok', '2026-01-01'), (42, 2, 'ok', '2026-01-01'), (42, 3, 'ok', '2026-01-01'), (43, 4, 'ok', '2026-01-01');
INSERT INTO mymaps (id, user_id, sha, title, day, place, type, bytes, w, h, thumb, created_at, updated_at) VALUES
  ('mapalixaaaa', 1, 'a', 'Bois du Nord', '2026-10-04', 'Bois', 'image/png', 10, 100, 80, 1, 'x', 'x'),
  ('mapalixbbbb', 1, 'b', 'Sprint de la ville', '2025-05-10', 'Ville', 'image/png', 10, 100, 80, 1, 'x', 'x'),
  ('mapleoaaaaa', 2, 'c', 'Forêt du Sud', '2026-09-20', 'Sud', 'image/png', 10, 100, 80, 1, 'x', 'x'),
  ('mapoutaaaaa', 4, 'd', 'Ailleurs', '2026-08-01', 'Loin', 'image/png', 10, 100, 80, 1, 'x', 'x');
INSERT INTO mymap_runs (id, map_id, user_id, title, start_ms, personal, bytes) VALUES ('runalixaaaa', 'mapalixaaaa', 1, 'r', 1, 0, 10), ('runalixbbbb', 'mapalixaaaa', 1, 'r', 2, 0, 10);
`);
const clean = (v) => (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : v);
function stmt(sql) {
  let args = [];
  const st = db.prepare(sql);
  const s = {
    bind: (...a) => { args = a.map(clean); return s; },
    all: async () => ({ results: st.all(...args).map((r) => ({ ...r })) }),
    first: async () => { const r = st.get(...args); return r ? { ...r } : null; },
    run: async () => { const r = st.run(...args); return { meta: { changes: r.changes } }; },
    _exec: () => (/^\s*(SELECT|INSERT[\s\S]*RETURNING)/i.test(sql) ? { results: st.all(...args) } : { meta: { changes: st.run(...args).changes } }),
  };
  return s;
}
const DB = { prepare: stmt, batch: async (list) => list.map((s) => s._exec()) };

// ---- R2 in memory -----------------------------------------------------------------------------------------------------------
const store = new Map();
const obj = (key, o) => ({ key, body: new Response(o.data).body, httpMetadata: o.httpMetadata || {}, customMetadata: o.customMetadata || {}, etag: o.etag,
  json: async () => JSON.parse(typeof o.data === "string" ? o.data : new TextDecoder().decode(o.data)), text: async () => String(o.data), arrayBuffer: async () => new TextEncoder().encode(String(o.data)).buffer });
let etag = 0;
const BUCKET = {
  async get(k) { const o = store.get(k); return o ? obj(k, o) : null; },
  async head(k) { const o = store.get(k); return o ? { key: k, customMetadata: o.customMetadata || {}, httpMetadata: o.httpMetadata || {} } : null; },
  async put(k, data, opts = {}) { store.set(k, { data, httpMetadata: opts.httpMetadata, customMetadata: opts.customMetadata, etag: `e${++etag}` }); return { etag: `e${etag}` }; },
  async delete(k) { for (const x of [].concat(k)) store.delete(x); },
  async list({ prefix = "" } = {}) { return { objects: [...store.keys()].filter((k) => k.startsWith(prefix)).sort().map((key) => ({ key, customMetadata: store.get(key).customMetadata || {} })), truncated: false }; },
};
for (const [u, m] of [[1, "mapalixaaaa"], [1, "mapalixbbbb"], [2, "mapleoaaaaa"], [4, "mapoutaaaaa"]])
  await BUCKET.put(`mymaps/${u}/${m}/thumb`, `THUMB-${m}`, { httpMetadata: { contentType: "image/webp" } });
// the club's published site
await BUCKET.put("site-slug/balise-test.json", JSON.stringify({ key: "42" }));
await BUCKET.put("sites/42/site.json", JSON.stringify({ key: "42", org: 42, slug: "balise-test", kind: "club", name: "Balise Exemple", state: "published", pubRev: 1 }));
await BUCKET.put("site-slug/voisin-test.json", JSON.stringify({ key: "43" }));
await BUCKET.put("sites/43/site.json", JSON.stringify({ key: "43", org: 43, slug: "voisin-test", kind: "club", name: "Voisin", state: "published", pubRev: 1 }));

const SECRET = "test-secret";
const env = { DB, BUCKET, SESSION_SECRET: SECRET, ASSETS: { fetch: async () => new Response("", { status: 404 }) } };
const cookie = async (uid) => `${COOKIE}=${await signSession({ uid, cc: ["FR"], exp: Date.now() + 3600e3, chk: Date.now() }, SECRET)}`;
async function api(uid, method, path, body) {
  const req = new Request(`https://ozimut.com/api/mymaps/${path}`, { method, headers: { Cookie: await cookie(uid), ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined });
  const res = await mymapsApi({ request: req, env, params: { path: path.split("/").filter(Boolean) } });
  return { status: res.status, body: await res.json().catch(() => null) };
}
async function page(path, uid = null) {
  const req = new Request(`https://ozimut.com${path}`, { headers: uid ? { Cookie: await cookie(uid) } : {} });
  return siteFn({ request: req, env, next: async () => new Response("next", { status: 299 }), waitUntil: () => {} });
}

// ---- names --------------------------------------------------------------------------------------------------------------------
eq(runnerName({ first_name: "Alix", last_name: "Martin" }), "Alix Martin", "an adult's name in full");
eq(runnerName({ first_name: "Alix", last_name: "Martin" }, true), "Alix M.", "a name asked shortened");
ok(isMinor({ birth_year: new Date().getFullYear() - 13 }) && isMinor({ child: 1 }) && !isMinor({ birth_year: 1980 }) && !isMinor({}), "minors");
eq(runnerName({ first_name: "Léo", last_name: "Durand", birth_year: new Date().getFullYear() - 13 }), "Léo D.", "a minor's name shortened");

// ---- the API: one's clubs, sharing --------------------------------------------------------------------------------------------
let r = await api(1, "GET", "clubs");
eq(r.body.clubs.map((c) => c.id), [42], "one's clubs");
eq(r.body.shares, [], "nothing shared yet");
r = await api(1, "POST", "clubs", { maps: ["mapalixaaaa"], org: 43, on: true, scope: "public" });
eq(r.status, 403, "a club one is not a member of");
r = await api(1, "POST", "clubs", { maps: ["mapleoaaaaa"], org: 42, on: true, scope: "public" });
eq(r.body.shares.length, 0, "someone else's map is never shared");
r = await api(1, "POST", "clubs", { maps: ["mapalixaaaa"], org: 42, on: true, scope: "public", traces: true });
eq(r.body.shares.map((s) => [s.map, s.org, s.scope, s.traces]), [["mapalixaaaa", 42, "public", true]], "a map shared publicly");
const pubToken = r.body.shares[0].token;
r = await api(1, "POST", "clubs", { maps: ["mapalixbbbb"], org: 42, on: true, scope: "members", traces: false, short: true });
const memToken = r.body.shares.find((s) => s.map === "mapalixbbbb").token;
eq(r.body.shares.find((s) => s.map === "mapalixbbbb").scope, "members", "a map shared with the members");
r = await api(2, "POST", "clubs", { maps: ["mapleoaaaaa"], org: 42, on: true, scope: "public" });
const leoToken = r.body.shares[0].token;
r = await api(1, "GET", "");          // (the library's list: club links are not one's own links)
eq([r.status, Object.keys(r.body?.links?.maps || {}).length], [200, 0], "club links stay out of the library's own links");

// ---- the shared-map page reads them as any link ----------------------------------------------------------------------------
const linkGet = async (token, rest = "") => {
  const res = await mymapsApi({ request: new Request(`https://ozimut.com/api/mymaps/s/${token}${rest}`), env, params: { path: ["s", token, ...rest.split("/").filter(Boolean)] } });
  return { status: res.status, body: await res.json().catch(() => null) };
};
r = await linkGet(pubToken);
ok(r.status === 200 && r.body.maps.length === 1 && r.body.maps[0].id === "mapalixaaaa" && r.body.maps[0].runs.length === 2 && r.body.archive === false, "the club link opens that one map with its routes");
r = await linkGet(memToken);
ok(r.status === 200 && r.body.maps[0].id === "mapalixbbbb" && r.body.traces === false && !r.body.maps[0].runs.length, "a map shared without its routes lists none");

// ---- the list the block reads ---------------------------------------------------------------------------------------------------
let list = await listFor(env, 42, { member: false });
eq(list.map((x) => x.map).sort(), ["mapalixaaaa", "mapleoaaaaa"], "a visitor: the public shares only");
list = await listFor(env, 42, { member: true });
eq(list.map((x) => x.map).sort(), ["mapalixaaaa", "mapalixbbbb", "mapleoaaaaa"], "a member: the members' shares too");
eq(list.find((x) => x.map === "mapleoaaaaa").runner, "Léo D.", "a minor shown as « Prénom N. »");
eq(list.find((x) => x.map === "mapalixbbbb").runner, "Alix M.", "a name asked shortened");
eq(list.find((x) => x.map === "mapalixaaaa").runner, "Alix Martin", "an adult's name in full");
eq(list.find((x) => x.map === "mapalixaaaa").runs, 2, "the routes counted");
eq(list.find((x) => x.map === "mapalixbbbb").runs, 0, "no routes counted when shared without them");
eq(list[0].map, "mapalixaaaa", "newest first");
_clear();
let d = await liveData(env, { org: 42, identity: { org: "7799" }, kind: "club" }, ["doma"], null, { org: 42, member: false });
eq(d.doma.map((x) => x.map).sort(), ["mapalixaaaa", "mapleoaaaaa"], "liveData's « doma » for a visitor");

// ---- the site's thumbnail route --------------------------------------------------------------------------------------------------
let res = await page(`/balise-test/_map/${pubToken}.t`);
ok(res.status === 200 && (await res.text()) === "THUMB-mapalixaaaa" && /public/.test(res.headers.get("Cache-Control")), "a public share's thumbnail, to anyone");
res = await page(`/balise-test/_map/${memToken}.t`);
eq(res.status, 404, "a members' share's thumbnail refused to a visitor");
res = await page(`/balise-test/_map/${memToken}.t`, 3);
ok(res.status === 200 && /private/.test(res.headers.get("Cache-Control")), "a members' share's thumbnail to a signed-in member, kept private");
res = await page(`/balise-test/_map/${memToken}.t`, 4);
eq(res.status, 404, "a members' share's thumbnail refused to another club's member");
res = await page(`/voisin-test/_map/${pubToken}.t`);
eq(res.status, 404, "never through another club's site");
res = await page(`/balise-test/_map/abcdefghjk.t`);
eq(res.status, 404, "a token nobody holds");
ok(!!(await thumbFor(env, 42, pubToken)) && !(await thumbFor(env, 42, memToken, false)) && !!(await thumbFor(env, 42, memToken, async () => true)), "thumbFor's rules");

// ---- a member leaving the club: their shares are no longer listed or served -------------------------------------------------------
db.exec("UPDATE org_members SET state = 'left' WHERE org_id = 42 AND user_id = 2");
list = await listFor(env, 42, { member: true });
ok(!list.some((x) => x.map === "mapleoaaaaa"), "a member who left: not listed");
res = await page(`/balise-test/_map/${leoToken}.t`);
eq(res.status, 404, "a member who left: the thumbnail refused");
db.exec("UPDATE org_members SET state = 'ok' WHERE org_id = 42 AND user_id = 2");

// ---- withdrawn: gone at once -------------------------------------------------------------------------------------------------------
r = await api(1, "POST", "clubs", { maps: ["mapalixaaaa"], org: 42, on: false });
ok(!r.body.shares.some((s) => s.map === "mapalixaaaa"), "withdrawn: not among one's shares");
ok(!(await listFor(env, 42, { member: true })).some((x) => x.map === "mapalixaaaa"), "withdrawn: not listed");
eq((await linkGet(pubToken)).status, 404, "withdrawn: the map's address dies at once");
eq((await page(`/balise-test/_map/${pubToken}.t`)).status, 404, "withdrawn: the thumbnail dies at once");
ok(![...store.keys()].some((k) => k === "clubdoma/42/1-mapalixaaaa.json"), "withdrawn: its record deleted");
// a map deleted takes its share with it
r = await api(2, "DELETE", "maps/mapleoaaaaa");
eq((await page(`/balise-test/_map/${leoToken}.t`)).status, 404, "a deleted map's thumbnail refused");
ok(![...store.keys()].some((k) => k.startsWith("clubdoma/42/2-")), "a deleted map's club record deleted");

// ---- the block ------------------------------------------------------------------------------------------------------------------
ok(BLOCKS.doma && BLOCKS.doma.data === "doma" && LIVE.doma && PAGE_RESERVED.includes("_map"), "schema: the block, its data, the reserved « _map »");
eq(Object.keys(fr).sort(), Object.keys(en).sort(), "doma texts fr/en");
eq(Object.keys(fr).sort(), Object.keys(de).sort(), "doma texts fr/de");
eq(Object.keys(fr).sort(), Object.keys(es).sort(), "doma texts fr/es");
const items = [
  { id: "1-a", token: "tokenaaaaaaa", map: "a", title: "Bois <Nord>", date: "2026-10-04", place: "Bois", runner: "Alix Martin", runs: 2, traces: true, scope: "public", thumb: true },
  { id: "1-b", token: "tokenbbbbbbb", map: "b", title: "Sprint", date: "2025-05-10", place: "Ville", runner: "Léo D.", runs: 0, traces: false, scope: "members", thumb: true, discipline: "Spr" },
];
for (const lang of ["fr", "en", "de", "es"]) {
  const h = domaBlock.doma({ type: "doma", props: { title: "Cartes", filters: true } }, { lang, base: "/balise-test", data: { doma: items } });
  ok(h.includes("/balise-test/_map/tokenaaaaaaa.t") && h.includes('href="/#/mes-cartes?partage=tokenaaaaaaa&amp;carte=a"'), `${lang}: thumbnail and « Ouvrir »`);
  ok(h.includes("Bois &lt;Nord&gt;") && !h.includes("<Nord>"), `${lang}: escaped`);
  ok(h.includes("data-lv-cat") && h.includes("data-lv-club") && h.includes("data-lv-q") && h.includes("data-lv-sort"), `${lang}: filters by year, runner, place and a sort`);
  ok(!/undefined|NaN|\[object/.test(h) && !/"dm\./.test(h) && !/>dm\./.test(h), `${lang}: no raw key or undefined`);
}
const sub = domaBlock.doma({ type: "doma", props: {} }, { lang: "fr", base: "/balise-test/3jours", parentBase: "/balise-test", data: { doma: items } });
ok(sub.includes("/balise-test/_map/tokenaaaaaaa.t"), "an event sub-site reads the thumbnails at the club's address");
eq(domaBlock.doma({ type: "doma", props: {} }, { lang: "fr", data: { doma: [] } }), "", "empty: nothing for a visitor");
ok(domaBlock.doma({ type: "doma", props: {} }, { lang: "fr", preview: true, data: { doma: [] } }).includes("b-empty"), "empty: a quiet card in the builder");
const demo = domaBlock.doma({ type: "doma", props: {} }, { lang: "fr", data: { doma: [{ id: "x", title: "Démo", date: "2026-01-01", thumb: "/assets/sites/demo/hautvernay/doma-1.svg", href: "/assets/sites/demo/hautvernay/doma-1.svg", runner: "A B", runs: 1 }] } });
ok(demo.includes('src="/assets/sites/demo/hautvernay/doma-1.svg"') && !demo.includes("_map/"), "a demo item's own thumbnail");
const doc = { v: 1, kind: "club", name: "Balise", lang: "fr", langs: ["fr"], theme: {}, nav: [], settings: {},
  pages: [{ id: "p", slug: "", title: "Accueil", blocks: [{ id: "d", type: "doma", props: { title: "Cartes des membres" } }] }] };
const out = renderPage(doc, "", { lang: "fr", base: "/balise-test", data: { doma: items }, now: new Date(), assets: "/assets/sitekit" });
ok(out.status === 200 && out.html.includes("live.js") && out.html.includes("b-doma"), "a page holding the block loads the live script");

console.log(`${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
