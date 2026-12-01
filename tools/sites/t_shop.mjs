// Tests of the club's shop (docs/sites/design.md « Shop »): functions/_lib/clubshop.js and functions/api/clubshop/[[path]].js on an
// in-memory R2 and a SQLite D1 — who may manage the shop, the server's own prices (never the browser's), the stock taken and
// refused, the guests' rules, the members' products, numbers that never repeat under concurrency, the orders' states and mails,
// a demo site that stores nothing, an account deleted — then the site's block (sitekit/blocks/shop.js) and its live data.
// node tools/sites/t_shop.mjs
import { DatabaseSync } from "node:sqlite";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const mod = (p) => import(pathToFileURL(join(ROOT, p)).href);
let fails = 0, passes = 0;
const ok = (c, what, extra) => { if (c) passes++; else { fails++; console.error("FAIL:", what, extra ?? ""); } };
const eq = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), `${what}: ${JSON.stringify(a)} !== ${JSON.stringify(b)}`);

// ---- R2's stand-in (onlyIf, custom metadata, a random pause so that concurrent writers really interleave) ---------------------
function r2() {
  const store = new Map();
  let n = 0;
  const pause = () => new Promise((r) => setTimeout(r, Math.random() * 3));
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
    ...(body ? { body: new Response(e.bytes).body, json: async () => JSON.parse(new TextDecoder().decode(e.bytes)),
      text: async () => new TextDecoder().decode(e.bytes), arrayBuffer: async () => e.bytes.slice().buffer } : {}),
  });
  return {
    store,
    async get(key) { await pause(); const e = store.get(key); return e ? obj(key, e, true) : null; },
    async head(key) { const e = store.get(key); return e ? obj(key, e, false) : null; },
    async put(key, value, opts = {}) {
      const bytes = await bytesOf(value);
      await pause();
      const cur = store.get(key), oi = opts.onlyIf;
      if (oi?.etagDoesNotMatch === "*" && cur) return null;
      if (oi?.etagMatches && (!cur || cur.etag !== oi.etagMatches)) return null;
      const e = { bytes, etag: `e${++n}`, custom: { ...(opts.customMetadata || {}) }, http: { ...(opts.httpMetadata || {}) }, at: new Date() };
      for (const v of Object.values(e.custom)) if (typeof v !== "string") throw new Error(`custom metadata not a string: ${key}`);
      if (new TextEncoder().encode(JSON.stringify(e.custom)).length > 2048) throw new Error(`custom metadata over 2 KB: ${key}`);
      store.set(key, e);
      return obj(key, e, false);
    },
    async delete(keys) { for (const k of [].concat(keys)) store.delete(k); },
    async list({ prefix = "", cursor, limit = 1000 } = {}) {
      const keys = [...store.keys()].filter((k) => k.startsWith(prefix)).sort();
      const start = Number(cursor || 0), page = keys.slice(start, start + limit), truncated = start + limit < keys.length;
      return { objects: page.map((k) => obj(k, store.get(k), false)), delimitedPrefixes: [], truncated, ...(truncated ? { cursor: String(start + limit) } : {}) };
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
  INSERT INTO users (id, email, email_verified, status, first_name, last_name, display_name, lang, demo_until) VALUES
    (1, 'admin@ozimut.com', 1, 'active', 'Ada', 'Admin', 'Ada Admin', 'fr', NULL),
    (2, 'shop@club.test', 1, 'active', 'Sam', 'Shop', 'Sam Shop', 'en', NULL),
    (3, 'member@club.test', 1, 'active', 'Mia', 'Membre', 'Mia Membre', 'fr', NULL),
    (4, 'out@club.test', 1, 'active', 'Oz', 'Out', 'Oz Out', 'de', NULL),
    (5, 'cash@club.test', 1, 'active', 'Tea', 'Treasurer', 'Tea Treasurer', 'es', NULL),
    (6, 'boss@club.test', 1, 'active', 'Bo', 'Boss', 'Bo Boss', 'fr', NULL),
    (7, 'demo@ozimut.invalid', 1, 'active', 'De', 'Mo', 'De Mo', 'fr', '2099-12-31');
  INSERT INTO orgs (id, cc, kind, code, name, state, source, created_at) VALUES (1, 'FR', 'club', '9999', 'Haut-Vernay Orientation', 'claimed', 'directory', '2026-01-01');
  INSERT INTO org_members (org_id, user_id, roles, source, state, since) VALUES (1, 2, 'shopkeeper', 'invited', 'ok', '2026-01-01'),
    (1, 3, '', 'federation', 'ok', '2026-01-01'), (1, 5, 'treasurer', 'federation', 'ok', '2026-01-01'), (1, 6, 'manager', 'federation', 'ok', '2026-01-01');`);

const BUCKET = r2();
const DEMO_SITE = { v: 1, kind: "club", name: "Club de démonstration", lang: "fr", langs: ["fr"], demo: true, identity: {}, theme: {}, nav: [],
  pages: [{ id: "p1", slug: "", title: "Accueil", blocks: [{ id: "b1", type: "shop", props: { title: "Boutique" } }] }], settings: {}, demoData: {} };
const env = { BUCKET, DB, SESSION_SECRET: "test-secret", ADMIN_EMAILS: "admin@ozimut.com", DEV_ECHO: "1", SITE_URL: "https://ozimut.com",
  ASSETS: assets({ "/assets/sites/demo/index.json": { sites: [{ slug: "tdemo", key: "demo-tdemo" }] }, "/assets/sites/demo/tdemo/site.json": DEMO_SITE,
    "/assets/sites/demo/tdemo/posts.json": [] }) };
globalThis.caches = { default: { async match() { return undefined; }, async put() {} } };

// the mails echoed by DEV_ECHO, caught
const MAILS = [];
const log0 = console.log;
console.log = (...a) => { const s = a.join(" "); const m = /^\[mail \w+\] to (\S+) — ([^\n]*)\n([\s\S]*)$/.exec(s); if (m) MAILS.push({ to: m[1], subject: m[2], text: m[3] }); else log0(...a); };

const K = await mod("functions/_lib/clubshop.js");
const mw = await mod("functions/_middleware.js");
const api = await mod("functions/api/clubshop/[[path]].js");
const cookie = async (uid) => `${mw.COOKIE}=${await mw.signSession({ uid, exp: Date.now() + 3600e3, cc: ["FR"], chk: Date.now() }, env.SESSION_SECRET)}`;
const ORIGIN = "https://ozimut.com";
let ipN = 0;
async function call(method, path, { uid = 0, body, raw, ip } = {}) {
  const h = new Headers();
  if (uid) h.set("Cookie", await cookie(uid));
  const payload = raw ?? (body !== undefined ? JSON.stringify(body) : undefined);
  if (payload !== undefined) {
    h.set("Content-Type", raw ? "application/octet-stream" : "application/json");
    h.set("Content-Length", String(typeof payload === "string" ? new TextEncoder().encode(payload).length : payload.length));
  }
  h.set("CF-Connecting-IP", ip || `198.51.100.${(ipN++ % 200) + 1}`);
  const request = new Request(`${ORIGIN}/api/clubshop${path}`, { method, headers: h, body: payload });
  const res = await api.onRequest({ request, env, params: { path: path.split("?")[0].split("/").filter(Boolean) } });
  let j = null; try { j = await res.clone().json(); } catch (e) { /* not JSON */ }
  return { status: res.status, j, res };
}
const orders = () => [...BUCKET.store.keys()].filter((k) => /^clubshop\/1\/orders\//.test(k)).length;
const YEAR = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Paris" }).slice(0, 4);

// ---- 1. the library alone -----------------------------------------------------------------------------------------------------
{
  const c = K.cleanProducts([{ id: "BAD", name: "  Maillot <b> ", price: 3800.7, variants: [{ label: "S", stock: "2" }, { label: "M", price: "", stock: "" }, { label: "" }] },
    { name: "" }, { id: "abcdefgh", name: "Puce", price: -5, stock: 3, images: ["../x.png", "0123456789abcdef01234567.webp"] }]);
  eq(c.length, 2, "a product without a name is dropped");
  ok(K.ITEM_ID.test(c[0].id) && c[0].id !== "BAD", "a malformed id is replaced");
  eq(c[0].name, "Maillot b", "names cleaned of markup");
  eq(c[0].variants.map((v) => [v.label, v.price, v.stock]), [["S", null, 2], ["M", null, null]], "variants: an empty price is the product's, an empty stock not counted");
  eq(c[0].stock, null, "a product with variants has no stock of its own");
  eq(c[1].id, "abcdefgh", "a good id kept");
  eq(c[1].images, ["0123456789abcdef01234567.webp"], "only pictures named by their hash");
  ok(Number.isInteger(c[0].price) && c[1].price >= 0, "prices whole cents, never negative");
  const P = [{ id: "aaaaaaaa", name: "Maillot", price: 3800, variants: [{ id: "vvvvvvv1", label: "S", price: null, stock: 1 }, { id: "vvvvvvv2", label: "XL", price: 4200, stock: null }], available: true },
    { id: "bbbbbbbb", name: "Puce", price: 3500, variants: [], stock: null, members: true, available: true },
    { id: "cccccccc", name: "Vieux", price: 100, variants: [], stock: null, available: false }];
  const r = K.priceLines(P, [{ product: "aaaaaaaa", variant: "vvvvvvv2", qty: 2, price: 1, unit: 1, total: 1 }, { product: "aaaaaaaa", variant: "vvvvvvv1", qty: 1 }]);
  eq(r.total, 4200 * 2 + 3800, "the total from the catalogue's prices, whatever the line says");
  eq(r.lines.map((l) => l.unit), [4200, 3800], "a variant's price, else the product's");
  eq(K.priceLines(P, [{ product: "aaaaaaaa", variant: "vvvvvvv1", qty: 2 }]).error, "stock", "more than the stock: refused");
  eq(K.priceLines(P, [{ product: "aaaaaaaa", qty: 1 }]).error, "variant", "a product with variants needs one");
  eq(K.priceLines(P, [{ product: "bbbbbbbb", qty: 1 }]).error, "members", "a members' product refused to a non-member");
  ok(!K.priceLines(P, [{ product: "bbbbbbbb", qty: 1 }], { member: true }).error, "…and sold to a member");
  eq(K.priceLines(P, [{ product: "cccccccc", qty: 1 }]).error, "gone", "a product taken off sale");
  eq(K.priceLines(P, [{ product: "aaaaaaaa", variant: "vvvvvvv2", qty: 0 }]).error, "qty", "a quantity of 0");
  eq(K.priceLines(P, []).error, "empty", "an empty basket");
  eq(K.prefixOf({}, { name: "Haut-Vernay Orientation" }), "HVO", "the numbers' prefix from the club's initials");
  eq(K.prefixOf({ prefix: "BAL" }, { name: "x" }), "BAL", "…or the setting");
  const pub = K.publicCatalogue({ open: true, members: true, guests: true, delivery: [{ id: "dddddddd", label: "Passé", date: "2000-01-01" }, { id: "eeeeeeee", label: "Mercredi" }] }, P);
  eq(pub.products.map((p) => p.id), ["aaaaaaaa", "bbbbbbbb"], "the public catalogue leaves out what is not on sale");
  ok(pub.guests === false, "no guests when the shop is members-only");
  eq(pub.delivery.map((d) => d.label), ["Mercredi"], "a hand-over occasion past drops out");
  ok(!JSON.stringify(pub).includes("stock0") && pub.products[0].variants[0].left === 1, "the stock as « left », nothing else of the editor's");
}

// ---- 2. who may manage the shop -------------------------------------------------------------------------------------------------
eq((await call("GET", "/1", { uid: 4 })).status, 403, "an account outside the club may not manage its shop");
eq((await call("GET", "/1", { uid: 3 })).status, 403, "nor a plain member");
eq((await call("GET", "/1")).status, 401, "nor a visitor");
for (const [uid, who] of [[2, "a shopkeeper"], [5, "a treasurer"], [6, "a manager"], [1, "an administrator"]]) eq((await call("GET", "/1", { uid })).status, 200, `${who} manages it`);
eq((await call("PUT", "/1/settings", { uid: 3, body: { settings: { open: true } } })).status, 403, "a member may not open the shop");
eq((await call("GET", "/1/catalogue")).status, 404, "no products: no catalogue for a visitor");
eq((await call("GET", "/1/catalogue", { uid: 2 })).status, 200, "…but the shopkeeper sees it, empty");

// the catalogue
const PRODUCTS = [
  { name: "Maillot du club", cat: "Textile", price: 3800, variants: [{ label: "S", stock: 2 }, { label: "M", stock: null }, { label: "XL", price: 4200, stock: 10 }] },
  { name: "Puce SIAC", cat: "Matériel", price: 6900, stock: 5, members: true },
  { name: "Autocollant", cat: "Petits", price: 300, stock: 5 },
];
const put = await call("PUT", "/1/products", { uid: 2, body: { products: PRODUCTS, base: 0 } });
eq(put.status, 200, "the shopkeeper saves the catalogue");
eq(put.j.rev, 1, "revision 1");
eq((await call("PUT", "/1/products", { uid: 2, body: { products: PRODUCTS, base: 0 } })).j?.error, "conflict", "a save on an old revision is refused");
const [jersey, chip, sticker] = put.j.products;
const [vS, vM, vXL] = jersey.variants;
const cat = await call("GET", "/1/catalogue");
eq(cat.status, 200, "a visitor reads the catalogue");
eq(cat.j.shop.products.length, 3, "three products");
eq(cat.j.me, { signedIn: false, member: false, holder: false }, "the visitor is said as such");
eq((await call("GET", "/1/catalogue", { uid: 3 })).j.me.member, true, "a member is told they are");

// ---- 3. orders --------------------------------------------------------------------------------------------------------------
const line = (p, v, qty = 1, extra = {}) => ({ product: p.id, ...(v ? { variant: v.id } : {}), qty, ...extra });
const order = (uid, lines, more = {}) => call("POST", "/1/order", { uid, body: { lines, consent: true, delivery: { text: "Au club" }, lang: "fr", ...more } });

eq((await order(3, [line(sticker)])).j?.error, "closed", "a closed shop takes no order");
await call("PUT", "/1/settings", { uid: 2, body: { settings: { open: true, guests: false, other: true, message: "Virement à l'IBAN du club.", mail: "boutique@club.test",
  delivery: [{ label: "Entraînement du mercredi" }] } } });
const S1 = (await call("GET", "/1", { uid: 2 })).j.settings;
eq(S1.delivery.length, 1, "a hand-over occasion kept");
const dId = S1.delivery[0].id;

eq((await order(0, [line(sticker)], { name: "Paul Visiteur", email: "paul@ex.test" })).j?.error, "account", "no guests: a visitor is asked to sign in");
eq((await order(3, [line(sticker)], { consent: false })).j?.error, "consent", "the consent box is needed");
eq((await order(3, [line(jersey, vXL, 2)], { expect: 1 })).j?.error, "changed", "a total the browser showed that is not the catalogue's: refused");
eq((await order(3, [line(sticker)], { delivery: { id: "zzzzzzzz" } })).j?.error, "delivery", "an unknown hand-over occasion");
eq((await order(4, [line(chip)])).j?.error, "members", "a members' product refused to an outsider");
eq((await order(7, [line(sticker)])).status, 403, "a demo account orders nothing");

MAILS.length = 0;
const o1 = await order(3, [line(jersey, vS, 2, { price: 1, unit: 1, total: 2 }), line(jersey, vXL, 1)], { expect: 3800 * 2 + 4200, delivery: { id: dId }, note: "Merci !" });
eq(o1.status, 201, "a member's order");
eq(o1.j.order.total, 3800 * 2 + 4200, "priced by the server");
eq(o1.j.order.number, `HVO-${YEAR}-0001`, "the first number of the year");
eq(o1.j.order.delivery.label, "Entraînement du mercredi", "the hand-over chosen");
ok(!("staffNote" in o1.j.order), "the buyer never sees the shop's internal note");
eq(o1.j.order.buyer.email, "member@club.test", "an account's own address");
const staff = MAILS.filter((m) => /HVO-/.test(m.subject) && m.to !== "member@club.test");
eq(staff.map((m) => m.to).sort(), ["boss@club.test", "cash@club.test", "shop@club.test"], "each holder of the right « shop » gets the order");
ok(staff.every((m) => !MAILS.filter((x) => x !== m).some((x) => m.text.includes(x.to) && x.to !== "member@club.test")), "no holder sees another's address");
ok(MAILS.some((m) => m.to === "member@club.test" && m.text.includes("Virement")), "the buyer's confirmation with the club's message");
let cur = (await call("GET", "/1", { uid: 2 })).j.products;
eq(cur[0].variants.map((v) => v.stock), [0, null, 9], "the counted stock taken, the uncounted left alone");
const short = await order(3, [line(jersey, vS, 1)]);
eq([short.status, short.j?.error, short.j?.left], [409, "stock", 0], "sold out: refused, with what is left");
eq((await order(4, [line(jersey, vM, 1)])).status, 201, "an outsider buys an ordinary product");

// members-only shop, then guests
await call("PUT", "/1/settings", { uid: 2, body: { settings: { members: true } } });
eq((await order(4, [line(sticker)])).j?.error, "members", "a members-only shop refuses an outsider");
await call("PUT", "/1/settings", { uid: 2, body: { settings: { members: false, guests: true } } });
eq((await order(0, [line(sticker)], { name: "P", email: "paul@ex.test" })).j?.error, "fields", "a visitor needs a name");
eq((await order(0, [line(sticker)], { name: "Paul Visiteur", email: "pas-une-adresse" })).j?.error, "fields", "…and a real address");
eq((await order(0, [line(chip)], { name: "Paul Visiteur", email: "paul@ex.test" })).j?.error, "members", "a visitor never buys a members' product");
const g = await order(0, [line(sticker, null, 2)], { name: "Paul Visiteur", email: "paul@ex.test", phone: "06 12 34 56 78" });
eq(g.status, 201, "a visitor's order once the club takes guests");
ok(!g.j.order.buyer.uid && g.j.order.buyer.email === "paul@ex.test", "a guest's order: no account, the address typed");

// ---- 4. numbers and stock under concurrency --------------------------------------------------------------------------------------
const before = new Set((await call("GET", "/1/orders", { uid: 2 })).j.orders.map((o) => o.number));
const left0 = (await call("GET", "/1", { uid: 2 })).j.products[2].stock;   // the sticker's stock now
const rush = await Promise.all(Array.from({ length: 8 }, () => order(3, [line(sticker, null, 1)])));
const won = rush.filter((r) => r.status === 201), lost = rush.filter((r) => r.status === 409);
eq([won.length, lost.length], [left0, 8 - left0], "eight buyers at once for the last stickers: as many orders as stickers, the others refused");
ok(lost.every((r) => r.j.error === "stock"), "the refused ones told why");
eq((await call("GET", "/1", { uid: 2 })).j.products[2].stock, 0, "the stock at 0, never below");
const many = await Promise.all(Array.from({ length: 10 }, () => order(3, [line(jersey, vM, 1)])));
ok(many.every((r) => r.status === 201), "ten orders at once of an uncounted product");
const nums = [...won, ...many].map((r) => r.j.order.number);
eq(new Set(nums).size, nums.length, "no number given twice");
ok(nums.every((n) => !before.has(n)), "nor an earlier one again");
const seq = [...before, ...nums].map((n) => Number(n.split("-").pop())).sort((a, b) => a - b);
eq(seq, seq.map((_, i) => i + 1), "the numbers follow each other without a gap");

// ---- 5. the shop's work on an order --------------------------------------------------------------------------------------------
const id1 = o1.j.order.id;
eq((await call("PATCH", `/1/orders/${id1}`, { uid: 3, body: { state: "confirmed" } })).status, 403, "a member may not change an order");
MAILS.length = 0;
const c1 = await call("PATCH", `/1/orders/${id1}`, { uid: 2, body: { state: "confirmed", payment: "Virement du 3 déc.", staffNote: "Taille S en réserve", note: "Prête mercredi", notify: true } });
eq([c1.status, c1.j.order.state, c1.j.mailed], [200, "confirmed", true], "confirmed, the buyer told");
ok(MAILS.length === 1 && MAILS[0].to === "member@club.test" && MAILS[0].text.includes("Prête mercredi"), "one mail to the buyer, with the shop's word");
const c2 = await call("PATCH", `/1/orders/${id1}`, { uid: 2, body: { staffNote: "x" } });
eq(c2.j.mailed, false, "no change of state: no mail");
const mine = await call("GET", "/1/mine", { uid: 3 });
ok(mine.j.orders.length >= 1 && mine.j.orders.every((o) => o.buyer.uid === 3), "a buyer's own orders only");
ok(mine.j.orders.every((o) => !("staffNote" in o)) && !JSON.stringify(mine.j).includes("Taille S en réserve"), "never the shop's internal note");
eq(mine.j.orders.find((o) => o.id === id1).payment, "Virement du 3 déc.", "the buyer sees how it was paid");
eq((await call("GET", "/1/mine")).status, 401, "« Mes commandes » needs an account");
eq((await call("POST", `/1/mine/${id1}/cancel`, { uid: 3 })).j?.error, "state", "a confirmed order is no longer the buyer's to cancel");
const newOne = many[0].j.order.id;
eq((await call("POST", `/1/mine/${newOne}/cancel`, { uid: 4 })).status, 404, "nor another's");
eq((await call("POST", `/1/mine/${newOne}/cancel`, { uid: 3 })).j.order.state, "cancelled", "a new one the buyer cancels");
const x1 = await call("PATCH", `/1/orders/${id1}`, { uid: 2, body: { state: "cancelled" } });
eq(x1.j.order.state, "cancelled", "the shop cancels");
eq((await call("GET", "/1", { uid: 2 })).j.products[0].variants.map((v) => v.stock), [2, null, 10], "a cancelled order gives its stock back");
await order(4, [line(jersey, vS, 2)]);
eq((await call("PATCH", `/1/orders/${id1}`, { uid: 2, body: { state: "confirmed" } })).j?.error, "stock", "taking it back needs the stock again");

// a save made on stock the editor read before a sale never undoes the sale
{
  const D = (await call("GET", "/1", { uid: 2 })).j;
  const p = D.products.map((x) => ({ ...x, stock0: x.stock, variants: x.variants.map((v) => ({ ...v, stock0: v.stock })) }));
  p[0].variants[2].stock = p[0].variants[2].stock0 + 5;          // the shopkeeper adds five XL…
  await order(3, [line(jersey, vXL, 3)]);                         // …while three are sold
  const s = await call("PUT", "/1/products", { uid: 2, body: { products: p, base: D.rev } });
  eq(s.j.products[0].variants[2].stock, 10 + 5 - 3, "the shopkeeper's +5 applied to the stock as it is now");
}

// ---- 6. pictures, demo sites, deletion ----------------------------------------------------------------------------------------
{
  const jpeg = new Uint8Array(400); jpeg.set([0xff, 0xd8, 0xff, 0xe0]);
  eq((await call("POST", "/1/img", { uid: 3, raw: jpeg })).status, 403, "a member sends no picture");
  const up = await call("POST", "/1/img", { uid: 2, raw: jpeg });
  ok(up.status === 201 && K.IMG_FILE.test(up.j.file) && up.j.file.endsWith(".jpg"), "a picture kept under its hash");
  eq((await call("POST", "/1/img", { uid: 2, raw: new TextEncoder().encode("<svg>not a picture</svg>") })).j?.error, "type", "only JPEG, PNG, WebP");
  const got = await call("GET", `/1/img/${up.j.file}`);
  eq(got.status, 200, "anyone fetches a picture");
  ok(/immutable/.test(got.res.headers.get("Cache-Control")), "cached for good");
  const gate = async (path, method = "GET") => (await mw.onRequest({ request: new Request(`${ORIGIN}${path}`, { method, headers: { "CF-Connecting-IP": "192.0.2.1" } }),
    env, next: async () => new Response("NEXT", { status: 299 }), waitUntil: () => {}, data: {} })).status;
  eq([await gate("/api/clubshop/1/catalogue"), await gate("/api/clubshop/1/order", "POST"), await gate(`/api/clubshop/1/img/${up.j.file}`)], [299, 299, 299],
    "the login gate lets the catalogue, the order and the pictures through");
  ok((await gate("/api/clubshop/1/orders")) !== 299 && (await gate("/api/clubshop/1/mine")) !== 299, "…not the orders nor « Mes commandes » without a session");
}
{
  const n0 = orders(); MAILS.length = 0;
  const d = await order(0, [line(sticker)], { site: "tdemo", name: "Démo", email: "demo@ex.test" });
  eq([d.status, d.j.demo], [200, true], "an order on a demo site is answered…");
  eq([orders(), MAILS.length], [n0, 0], "…and nothing is stored or mailed");
}
{
  await K.forgetShopUser(env, 3);
  const all = (await call("GET", "/1/orders", { uid: 2 })).j.orders;
  ok(all.some((o) => o.buyer.email === "member@club.test") && all.every((o) => o.buyer.uid !== 3), "an account deleted: its orders stay with the club, no longer tied to it");
}

// ---- 7. live data and the site's block ------------------------------------------------------------------------------------------
{
  const SD = await mod("functions/_lib/sitedata.js");
  const live = await SD.liveData(env, { v: 1, kind: "club", org: 1, pages: [] }, new Set(["shop"]), null, {}).catch((e) => ({ err: e.message }));
  ok(live.shop && live.shop.org === 1 && live.shop.products.length === 3, "the site's live data « shop »: the club's catalogue", JSON.stringify(live).slice(0, 200));
  const { renderPage } = await mod("site/assets/js/sitekit/render.js");
  const site = { v: 1, kind: "club", name: "Haut-Vernay", lang: "fr", langs: ["fr"], identity: {}, theme: {}, nav: [], settings: {},
    pages: [{ id: "p1", slug: "", title: "Boutique", blocks: [{ id: "s1", type: "shop", props: { title: "La boutique", items: [{ name: "Ancien", price: "5 €" }] } }] }] };
  const pg = renderPage(site, "", { lang: "fr", base: "/hautvernay", data: { shop: live.shop }, member: false }).html;
  eq((pg.match(/class="shop-card/g) || []).length, 3, "the block draws the club's three products");
  ok(/data-shop="/.test(pg) && /\/shop\.js/.test(pg) && /\/shop\.css/.test(pg), "with its data and its script and stylesheet");
  ok(!/Ancien/.test(pg), "the typed list gives way to the catalogue");
  const old = renderPage(site, "", { lang: "fr", base: "/hautvernay", data: {}, member: false }).html;
  ok(/Ancien/.test(old), "without a catalogue the typed list is drawn as before");
  ok(!/undefined|NaN/.test(pg), "no undefined or NaN in the page");
  for (const l of ["fr", "en", "de", "es"]) {
    const keys = Object.keys((await mod(`site/assets/js/sitekit/i18n/shop.${l}.js`)).default).sort();
    if (l === "fr") globalThis.__shopKeys = keys; else eq(keys, globalThis.__shopKeys, `the block's texts: the same keys in ${l}`);
  }
}

console.log = log0;
console.log(`t_shop: ${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
