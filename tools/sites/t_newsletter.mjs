// A club site's newsletter (docs/sites/design.md « Newsletter »; functions/_lib/newsletter.js): double opt-in, a member's one
// click, a demo storing nothing, the unsubscribe token (the page's button and RFC 8058's one click), no duplicates, an issue
// rendered with an article and sent through the mail queue at the lowest priority with its headers, the caps (an issue, a
// month), scheduling, the archive pages, the gate. Pure Node, the stand-ins of t_sites.mjs.   node tools/sites/t_newsletter.mjs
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
  CREATE TABLE mail_queue (id INTEGER PRIMARY KEY AUTOINCREMENT, to_email TEXT, subject TEXT, html TEXT, text TEXT, kind TEXT, priority INTEGER,
    created_at INTEGER, attempts INTEGER NOT NULL DEFAULT 0, token_hash TEXT, token_ttl INTEGER);`);
DB.raw.exec(readFileSync(join(ROOT, "migrations", "0030_orgs.sql"), "utf8"));
DB.raw.exec(`
  INSERT INTO users (id, email, email_verified, status, first_name, last_name, display_name, lang) VALUES
    (1, 'admin@ozimut.com', 1, 'active', 'Ada', 'Admin', 'Ada Admin', 'fr'),
    (4, 'member@club.test', 1, 'active', 'Mo', 'Member', 'Mo Member', 'fr'),
    (5, 'out@club.test', 1, 'active', 'Oz', 'Out', 'Oz Out', 'fr');
  INSERT INTO orgs (id, cc, kind, code, name, state, source, created_at) VALUES (1, 'FR', 'club', '7707', 'Balise 77', 'claimed', 'directory', '2026-01-01');
  INSERT INTO org_members (org_id, user_id, roles, source, state, since) VALUES (1, 4, '', 'federation', 'ok', '2026-01-01');`);
const BUCKET = r2();
const DEMO_SITE = { v: 1, kind: "club", name: "Club de démonstration", lang: "fr", langs: ["fr"], demo: true, identity: {}, theme: {}, nav: [],
  pages: [{ id: "p1", slug: "", title: "Accueil", blocks: [{ id: "n1", type: "newsletter", props: { topicNews: true } }] }],
  settings: { index: true, membersArea: false, contact: true },
  demoData: { newsletter: { issues: [{ n: 1, title: "Lettre de démo", sentAt: "2026-11-02T18:00:00Z", intro: "<p>Bonjour</p>", snap: { posts: [], agenda: [] } }] } } };
const ASSETS = assets({
  "/assets/sites/demo/index.json": { sites: [{ slug: "tdemo", key: "demo-tdemo" }] },
  "/assets/sites/demo/tdemo/site.json": DEMO_SITE, "/assets/sites/demo/tdemo/posts.json": [],
  "/assets/build.txt": "testbuild1",
});
const env = { BUCKET, ASSETS, DB, SESSION_SECRET: "test-secret", ADMIN_EMAILS: "admin@ozimut.com", SITES_OPEN: "0", SITES_QUOTA_MB: "1",
  DEV_ECHO: "1", SITE_URL: "https://ozimut.com", NEWSLETTER_MAX: "2", NEWSLETTER_MONTH: "4" };
const CACHE = new Map();
globalThis.caches = { default: { async match(req) { return CACHE.get(req.url)?.clone() || undefined; }, async put(req, res) { CACHE.set(req.url, res); } } };
// the mails « sent » (DEV_ECHO prints them)
const logs = [];
const log0 = console.log;
console.log = (...a) => { const s = a.join(" "); if (s.startsWith("[mail ")) logs.push(s); else log0(...a); };

const mw = await mod("functions/_middleware.js");
const api = await mod("functions/api/sites/[[path]].js");
const fn = await mod("functions/[site]/[[path]].js");
const NL = await mod("functions/_lib/newsletter.js");
const MAIL = await mod("functions/_lib/mail.js");
const L = await mod("site/assets/js/sitekit/letter.js");
const cookie = async (uid) => `${mw.COOKIE}=${await mw.signSession({ uid, exp: Date.now() + 3600e3, cc: ["FR"], chk: Date.now() }, env.SESSION_SECRET)}`;
const ORIGIN = "https://ozimut.com";
let ipN = 10;
async function call(method, path, { uid = 1, body, headers = {}, raw, ip } = {}) {
  const h = new Headers(headers);
  if (uid) h.set("Cookie", await cookie(uid));
  if (body !== undefined && !raw) h.set("Content-Type", "application/json");
  const payload = raw ?? (body !== undefined ? JSON.stringify(body) : undefined);
  h.set("CF-Connecting-IP", ip || `203.0.113.${ipN++}`);
  const request = new Request(`${ORIGIN}/api/sites${path}`, { method, headers: h, body: payload });
  const parts = path.split("?")[0].split("/").filter(Boolean);
  const res = await api.onRequest({ request, env, params: { path: parts }, waitUntil: (p) => waits.push(p) });
  let j = null; try { j = await res.clone().json(); } catch (e) { /* not JSON */ }
  return { status: res.status, j, h: res.headers };
}
const waits = [];
async function serve(path, { uid = 0 } = {}) {
  const h = new Headers();
  if (uid) h.set("Cookie", await cookie(uid));
  const res = await fn.onRequest({ request: new Request(`${ORIGIN}${path}`, { headers: h }), env, params: {}, next: async () => new Response("STATIC", { status: 299 }), waitUntil: (p) => waits.push(p) });
  return { status: res.status, text: await res.text() };
}
const settle = async () => { await Promise.all(waits.splice(0)); };
const subsOf = async (key) => [...BUCKET.store.keys()].filter((k) => k.startsWith(`sitesub/${key}/s/`));

// ---- a published club site with the subscription block ------------------------------------------------------------------------
const created = await call("POST", "", { body: { org: 1, model: "small", name: "balise77", texts: { name: "Balise 77" } } });
check(created.status === 201, "the site is created", created);
const doc = created.j.draft.doc;
doc.pages[0].blocks.push({ id: "nlb", type: "newsletter", props: { title: "La lettre", topicNews: true, topicEvents: true, showArchive: true } });
check((await call("PUT", "/1/draft", { body: { doc, base: created.j.draft.rev } })).status === 200, "the draft with the block saved");
const pubd = await call("POST", "/1/publish", { body: { note: "" } });
check(pubd.status === 200, "published", pubd);
const page = await serve("/balise77");
check(page.status === 200 && /data-nl/.test(page.text) && /newsletter\.js/.test(page.text) && /mentions-legales/.test(page.text), "the page shows the form, its script, the legal link");

// ---- double opt-in -------------------------------------------------------------------------------------------------------------
const s1 = await call("POST", "/subscribe", { uid: 0, body: { site: "balise77", mail: "Jeanne@Example.org", topics: ["news", "results"], lang: "fr" } });
check(s1.status === 200 && s1.j.pending, "a subscription answered as pending", s1);
let keys = await subsOf("1");
check(keys.length === 1, "one record kept", keys);
let rec = JSON.parse(new TextDecoder().decode(BUCKET.store.get(keys[0]).bytes));
check(rec.state === "pending" && rec.mail === "jeanne@example.org" && JSON.stringify(rec.topics) === '["news"]', "pending, the address lowered, topics only those offered", rec);
const conf = logs.find((l) => /to jeanne@example\.org/.test(l) && /lettre\?confirmer=/.test(l));
check(!!conf, "a confirmation mail sent", logs);
const token = /confirmer=([A-Za-z0-9._-]+)/.exec(conf || "")?.[1];
const s2 = await call("POST", "/subscribe", { uid: 0, body: { site: "balise77", mail: "jeanne@example.org" } });
check(s2.status === 200 && (await subsOf("1")).length === 1 && logs.filter((l) => /to jeanne@example\.org/.test(l)).length === 1, "no duplicate, no second mail within 10 minutes");
check((await call("POST", "/subscribe", { uid: 0, body: { site: "balise77", mail: "pas-une-adresse" } })).status === 422, "a bad address refused");
check((await call("POST", "/subscribe", { uid: 0, body: { site: "balise77", mail: "robot@example.org", website: "x" } })).status === 200 && (await subsOf("1")).length === 1, "the robots' field: answered, nothing kept");
const bad = await serve("/balise77/lettre?confirmer=" + (token || "").replace(/.$/, (c) => (c === "A" ? "B" : "A")));
check(bad.status === 410 && /plus valable/.test(bad.text), "a tampered confirmation link refused");
const good = await serve("/balise77/lettre?confirmer=" + token);
check(good.status === 200 && /confirmé/.test(good.text), "the confirmation link confirms", good.status);
rec = JSON.parse(new TextDecoder().decode(BUCKET.store.get(keys[0]).bytes));
check(rec.state === "ok" && rec.okAt, "the record confirmed");
const [hId] = keys[0].split("/").pop().split(".");
const s3 = await call("POST", "/subscribe", { uid: 0, body: { site: "balise77", mail: "jeanne@example.org" } });
check(s3.status === 200 && JSON.parse(new TextDecoder().decode(BUCKET.store.get(keys[0]).bytes)).state === "ok", "subscribing again keeps the confirmation, says nothing more");

// ---- a member in one click; an outsider refused --------------------------------------------------------------------------------
const m1 = await call("POST", "/subscribe", { uid: 4, body: { site: "balise77", account: true } });
check(m1.status === 200 && m1.j.done && (await subsOf("1")).length === 2, "a member subscribes with the account's address at once", m1);
check((await call("POST", "/subscribe", { uid: 5, body: { site: "balise77", account: true } })).status === 403, "a non-member may not use the account's way");
check((await call("POST", "/subscribe", { uid: 0, body: { site: "balise77", account: true } })).status === 401, "the account's way needs a session");

// ---- a demo site stores nothing --------------------------------------------------------------------------------------------------
const d1r = await call("POST", "/subscribe", { uid: 0, body: { site: "tdemo", mail: "demo@example.org" } });
check(d1r.status === 200 && d1r.j.demo && ![...BUCKET.store.keys()].some((k) => k.includes("demo")) && !logs.some((l) => /demo@example\.org/.test(l)), "a demo site: nothing stored or sent");
const dpage = await serve("/tdemo");
check(/data-demo/.test(dpage.text), "a demo's form is marked as such");
const darch = await serve("/tdemo/lettre");
check(darch.status === 200 && /Lettre de démo/.test(darch.text), "a demo's archive from its demoData");

// ---- issues: the builder's routes ----------------------------------------------------------------------------------------------
const post = await call("POST", "/1/posts", { body: { title: "Stage de Noël", summary: "Trois jours en forêt", html: "<p>Texte</p>", slug: "stage-noel" } });
await call("POST", `/1/posts/${post.j.post.id}/publish`, { body: {} });
// a third subscriber, confirmed by hand
await call("POST", "/subscribe", { uid: 0, body: { site: "balise77", mail: "paul@example.org", topics: ["events"] } });
const tok2 = /confirmer=([A-Za-z0-9._-]+)/.exec(logs.find((l) => /paul@example\.org/.test(l)) || "")?.[1];
check((await NL.confirm(env, "1", tok2)) === "ok", "a second subscriber confirmed");
check((await call("GET", "/1/letter", { uid: 4 })).status === 403, "a member without the site right may not see the subscribers");
const ov = await call("GET", "/1/letter");
check(ov.status === 200 && ov.j.subscribers.length === 3 && ov.j.open && !ov.j.subscribers.some((s) => s.tok) && ov.j.limits.perIssue === 2, "the overview: subscribers without their tokens, limits", ov.j);
const is = await call("POST", "/1/letter/issues", { body: { title: "Lettre de décembre" } });
check(is.status === 201 && is.j.issue.n === 1 && is.j.issue.state === "draft", "an issue created", is);
const put = await call("PUT", "/1/letter/issues/1", { body: { intro: "<p>Bonjour <script>x()</script>à tous</p>", posts: [post.j.post.id, "nope"], agenda: true, album: "" } });
check(put.status === 200 && !/script/.test(put.j.issue.intro) && put.j.issue.posts.length === 1, "an issue saved, its html cleaned, its articles checked", put.j?.issue);
const test = await call("POST", "/1/letter/issues/1/test");
check(test.status === 200 && logs.some((l) => /to admin@ozimut\.com — \[test\] Lettre de décembre/.test(l)), "a test to oneself", logs.slice(-2));

// ---- the caps and the queue ----------------------------------------------------------------------------------------------------
const cap = await call("POST", "/1/letter/issues/1/send", { body: {} });
check(cap.status === 413 && cap.j.error === "cap" && cap.j.count === 3 && cap.j.max === 2, "over NEWSLETTER_MAX: refused", cap);
env.NEWSLETTER_MAX = "10";
delete env.DEV_ECHO;                     // no provider: the queue keeps the messages, as when the day's quota is used
const sent = await call("POST", "/1/letter/issues/1/send", { body: {} });
await settle();
check(sent.status === 200 && sent.j.queued === 3 && sent.j.issue.state === "sent", "sent: three messages queued", sent);
const rows = DB.raw.prepare("SELECT * FROM mail_queue WHERE kind = 'nl:1:1'").all();
check(rows.length === 3 && rows.every((r) => r.priority === -1), "one row a subscriber, at the lowest priority", rows.map((r) => r.priority));
const unp = rows.map((r) => MAIL.unpackHeaders(r.html));
check(unp.every((u) => /List-Unsubscribe=One-Click/.test(u.headers?.["List-Unsubscribe-Post"] || "") && /\/api\/sites\/unsubscribe\?site=balise77&t=[a-f0-9]{40}\./.test(u.headers?.["List-Unsubscribe"] || "")),
  "each carries RFC 8058's headers", unp[0]?.headers);
const links = unp.map((u) => /lettre\?desabonner=([a-f0-9]{40}\.[a-z0-9]+)/.exec(u.html)?.[1]);
check(new Set(links).size === 3 && links.every(Boolean) && !unp.some((u) => u.html.includes(L.UNSUB)), "each its own unsubscribe link, no placeholder left");
check(unp.every((u) => /Stage de Noël/.test(u.html) && /Bonjour/.test(u.html) && !/<img[^>]+src="\/(?!\/)/.test(u.html)), "the article in the mail, images by absolute addresses only");
check(!rows.some((r) => /track|pixel|utm_/.test(r.html)), "no tracking");
const again = await call("POST", "/1/letter/issues/1/send", { body: {} });
check(again.status === 409, "an issue goes once");
let prog = await NL.progress(env, (await NL.getIssue(env, "1", 1)));
check(prog.queued === 3 && prog.sent === 0, "progress: three waiting", prog);
env.DEV_ECHO = "1";                       // the providers back: the hook sends them
await NL.due(env);
prog = await NL.progress(env, (await NL.getIssue(env, "1", 1)));
check(prog.queued === 0 && prog.sent === 3 && prog.failed === 0, "the queue's newsletters sent", prog);
const is2 = await call("POST", "/1/letter/issues", { body: { title: "Deuxième" } });
const month = await call("POST", `/1/letter/issues/${is2.j.issue.n}/send`, { body: {} });
check(month.status === 429 && month.j.error === "month" && month.j.used === 3, "over NEWSLETTER_MONTH: refused", month);
// scheduling
const later = new Date(Date.now() + 2 * 86400e3).toISOString();
const sch = await call("POST", `/1/letter/issues/${is2.j.issue.n}/send`, { body: { at: later } });
check(sch.status === 200 && sch.j.issue.state === "scheduled" && [...BUCKET.store.keys()].some((k) => k.startsWith("sitesub-due/")), "an issue scheduled", sch);
check((await call("POST", `/1/letter/issues/${is2.j.issue.n}/cancel`, { body: {} })).j?.issue?.state === "draft", "and unscheduled");

// ---- the archive -----------------------------------------------------------------------------------------------------------------
const arch = await serve("/balise77/lettre");
check(arch.status === 200 && /Lettre de décembre/.test(arch.text) && !/Deuxième/.test(arch.text), "the archive lists the issues sent only");
const one = await serve("/balise77/lettre/1");
check(one.status === 200 && /Stage de Noël/.test(one.text), "an issue's page");
check((await serve("/balise77/lettre/2")).status === 404, "a draft is not on the site");

// ---- unsubscribing ---------------------------------------------------------------------------------------------------------------
const [jeanne] = links.filter((t) => t.startsWith(hId));
const ask = await serve(`/balise77/lettre?desabonner=${jeanne}`);
check(ask.status === 200 && /action="\/api\/sites\/unsubscribe"/.test(ask.text) && (await subsOf("1")).length === 3, "the link's page asks, a GET erases nothing");
const bodyForm = (o) => new URLSearchParams(o).toString();
const wrong = await call("POST", "/unsubscribe", { uid: 0, raw: bodyForm({ site: "balise77", t: jeanne.replace(/.$/, "z"), lang: "fr" }), headers: { "Content-Type": "application/x-www-form-urlencoded" } });
check(wrong.status === 303 && /fait=invalide/.test(wrong.h.get("Location")), "a wrong token: the page says so");
const formUn = await call("POST", "/unsubscribe", { uid: 0, raw: bodyForm({ site: "balise77", t: jeanne, lang: "fr" }), headers: { "Content-Type": "application/x-www-form-urlencoded" } });
check(formUn.status === 303 && /\/balise77\/lettre\?fait=desabonne/.test(formUn.h.get("Location")) && (await subsOf("1")).length === 2, "the button erases the address", formUn.h.get("Location"));
const other = links.find((t) => !t.startsWith(hId) && t);
const one1 = await call("POST", `/unsubscribe?site=balise77&t=${other}`, { uid: 0, raw: "List-Unsubscribe=One-Click", headers: { "Content-Type": "application/x-www-form-urlencoded" } });
check(one1.status === 200 && (await subsOf("1")).length === 1, "RFC 8058's one click", one1);
check((await serve("/balise77/lettre?fait=desabonne")).status === 200, "the page after");

// ---- the gate lets the public routes through -------------------------------------------------------------------------------------
for (const p of ["/api/sites/subscribe", "/api/sites/unsubscribe"]) {
  const res = await mw.onRequest({ request: new Request(`${ORIGIN}${p}`, { method: "POST" }), env, next: async () => new Response("NEXT", { status: 299 }) });
  check(res.status === 299, `the gate passes ${p}`);
}
const gl = await mw.onRequest({ request: new Request(`${ORIGIN}/api/sites/1/letter`), env, next: async () => new Response("NEXT", { status: 299 }) });
check(gl.status === 401, "the builder's routes stay behind it");

// ---- an issue's mail with an article, an album and the agenda (the renderer alone) ----------------------------------------------
{
  const site = { name: "Balise 77", lang: "fr", theme: { preset: "foret" }, identity: { address: "Montigny" } };
  const parts = {
    posts: [{ title: "Stage de Noël", summary: "Trois jours", href: "/balise77/a/stage-noel", date: "2026-11-20" }],
    album: { id: "abcdefgh", title: "Raid d'automne", count: 12, cover: "/balise77/_photo/abcdefgh/c.v", href: "/balise77/albums/abcdefgh",
      photos: ["/balise77/_photo/abcdefgh/1.t", "/balise77/_photo/abcdefgh/2.t"] },
    agenda: [{ date: "2026-12-14", name: "Régionale LIFCO", place: "Fontainebleau", href: "https://example.org/r" }],
  };
  const out = L.renderLetter(site, { n: 3, title: "Lettre de décembre", intro: "<p>Bonjour</p>", closing: "<p>À bientôt</p>" }, parts,
    { origin: ORIGIN, base: "/balise77", lang: "fr", unsub: L.UNSUB, web: `${ORIGIN}/balise77/lettre/3`, now: new Date("2026-12-01") });
  check(/Lettre de décembre/.test(out.subject) && /Stage de Noël/.test(out.html) && /Raid d&#39;automne|Raid d'automne/.test(out.html)
    && /Régionale LIFCO/.test(out.html) && /À bientôt/.test(out.html), "the mail holds its article, album, agenda and closing");
  const srcs = [...out.html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]).filter((u) => !u.startsWith("mailto:") && u !== L.UNSUB);
  check(srcs.length && srcs.every((u) => u.startsWith("https://")), "every link and image absolute https", srcs.filter((u) => !/^https:/.test(u)));
  check(out.html.includes(L.UNSUB) && /<table/.test(out.html) && /@media/.test(out.html), "tables, a phone's layout, the unsubscribe placeholder");
  check(/Stage de Noël/.test(out.text) && /Raid d'automne/.test(out.text) && /Régionale LIFCO/.test(out.text) && out.text.includes(L.UNSUB), "the plain text holds the same");
}

// ---- « Préparer la lettre du mois » (sitekit/letterprefill.js, POST …/letter/prefill) ------------------------------------------
{
  const P = await mod("site/assets/js/sitekit/letterprefill.js");
  // the period: the last full month, or since the last issue sent
  check(JSON.stringify(P.defaultPeriod("", "2026-12-01")) === JSON.stringify({ from: "2026-11-01", to: "2026-11-30" }), "default period: the last full month");
  check(JSON.stringify(P.defaultPeriod("2026-11-12T18:00:00Z", "2026-12-05")) === JSON.stringify({ from: "2026-11-13", to: "2026-12-05" }), "since the last issue sent");
  check(JSON.stringify(P.defaultPeriod("2026-09-02T18:00:00Z", "2026-12-05")) === JSON.stringify({ from: "2026-11-01", to: "2026-11-30" }), "an old issue: the last full month");
  check(JSON.stringify(P.defaultPeriod("2026-01-10T08:00:00Z", "2026-01-10")) === JSON.stringify({ from: "2025-12-01", to: "2025-12-31" }), "sent today: the last full month (across a year)");
  check(JSON.stringify(P.cleanPeriod({ from: "2026-11-30", to: "2026-11-01" }, "", "2026-12-01")) === JSON.stringify({ from: "2026-11-01", to: "2026-11-30" }), "a period the wrong way round is turned");

  const site = { name: "Balise 77", lang: "fr", settings: { publicData: { minors: "initial" }, hidden: ["fr777"] } };
  const data = {
    results: [
      { date: "2026-11-15", race: "Régionale MD", place: "Fontainebleau", href: "ozimut:results:f123", rows: [
        { place: 1, name: "Lucas Ferrandon", cat: "H21", circuit: "Violet long", podium: true, rid: "fr1001" },
        { place: 2, name: "Romane Castérot", short: "Romane C.", minor: true, cat: "D14", circuit: "Jaune", podium: true },
        { place: 3, name: "Caché Dupont", rid: "fr777", cat: "H40", circuit: "Orange", podium: true },
        { place: 3, name: "Coureur anonyme 4", cat: "H50", circuit: "Orange", podium: true },
        { place: 2, name: "Deux Finisseurs", cat: "D21", circuit: "Court", time: "30:00" },     // no podium: a circuit of under 4
        { place: 5, name: "Léa Cinq", cat: "D35", circuit: "Orange", podium: false }] },
      { date: "2026-10-30", race: "Hors période", rows: [{ place: 1, name: "Trop Tôt", circuit: "A", podium: true }] }],
    records: [{ label: "Le plus de courses", value: "41 courses", who: "Gérard Pellissier" }, { label: "Masqué", value: "3", who: "x", id: "fr777" }],
    agenda: [
      { id: "a1", date: "2026-12-20", name: "Régionale de Noël", place: "Val-d'Ange", kind: "race", level: "Rég.", href: "ozimut:entry:9" },
      { id: "a2", date: "2026-12-28", name: "Course du club", kind: "own", organised: true, oz: "ozimut:agenda:55" },
      { id: "a3", date: "2026-12-10", name: "Nationale Sud", kind: "race", level: "Nat.", href: "https://example.org/nat" },
      { id: "a4", date: "2027-03-01", name: "Trop loin", kind: "race" },
      { id: "a5", date: "2026-12-12", name: "Annulée", kind: "race", cancelled: true },
      { id: "a6", date: "2026-12-13", name: "Galette", kind: "social" }],
    trainings: [{ id: "t1", date: "2026-12-03", time: "19:00", title: "Nocturne", place: "Bois secret", going: ["Lison"], href: "ozimut:training:t1" },
      { id: "t0", date: "2026-11-20", title: "Passé", past: true }],
    albums: [{ id: "alb2b3c4d", title: "Ligue MD", date: "2026-11-16", count: 6 }, { id: "albmembre", title: "Privé", date: "2026-11-20", members: true }],
  };
  const posts = [{ id: "p000000001", at: "2026-11-10T10:00:00Z" }, { id: "p000000002", at: "2026-10-01T10:00:00Z" }];
  const f = P.prefillLetter(site, data, { from: "2026-11-01", to: "2026-11-30", today: "2026-12-01", origin: ORIGIN, base: "/balise77", lang: "fr", posts });
  const sec = Object.fromEntries(f.sections.map((x) => [x.kind, x.html]));
  check(f.title === "La lettre de novembre 2026" && /novembre/.test(f.intro) && f.agenda === false, "a month's title and intro", f.title);
  check(/Lucas Ferrandon/.test(sec.podiums) && /Romane C\./.test(sec.podiums) && !/Castérot/.test(sec.podiums), "podiums: a minor as « Prénom N. »");
  check(!/Caché/.test(sec.podiums) && !/anonyme/.test(sec.podiums) && !/Deux Finisseurs|Léa Cinq|Trop Tôt/.test(sec.podiums), "podiums: hidden and anonymised runners, non-podiums and other periods left out");
  check(/https:\/\/ozimut\.com\/#\/resultats\?course=f123/.test(sec.podiums) && /https:\/\/ozimut\.com\/#\/coureur\/fr1001/.test(sec.podiums), "podiums: the race and the runner linked, absolute");
  check(/Le plus de courses/.test(sec.records) && !/Masqué/.test(sec.records), "records: a hidden runner's left out");
  const ag = sec.agenda || "";
  check(ag.indexOf("Course du club") < ag.indexOf("Nationale Sud") && ag.indexOf("Nationale Sud") < ag.indexOf("Régionale de Noël"), "agenda: the club's own first, then by date");
  check(/course nationale/.test(ag) && /organisée par le club/.test(ag) && !/Trop loin|Annulée|Galette/.test(ag), "agenda: 6 weeks, nationals marked, no cancelled or social");
  check(/#\/inscription\?ev=9/.test(ag) && /#\/agenda\?id=55/.test(ag) && /example\.org\/nat/.test(ag), "agenda: its links resolved");
  check(/Nocturne/.test(sec.trainings) && !/Bois secret|19:00|Lison|Passé/.test(sec.trainings), "trainings: title and day only, the coming ones");
  check(f.album === "alb2b3c4d" && JSON.stringify(f.posts) === JSON.stringify(["p000000001"]), "the period's newest public album and articles");
  check(f.counts.podiums === 2 && f.counts.races === 1, "the counts", f.counts);
  const S2 = await mod("site/assets/js/sitekit/sanitize.js");
  check(f.sections.every((x) => S2.sanitize(x.html).length > 0), "the sections pass the sanitizer");
  const m = L.renderLetter(site, { n: 4, title: f.title, intro: f.intro, sections: f.sections }, {}, { origin: ORIGIN, base: "/balise77", lang: "fr", now: new Date("2026-12-01") });
  check(/Les podiums/.test(m.html) && /Romane C\./.test(m.html) && /\* 1er/.test(m.text) && /Régionale MD/.test(m.text), "the mail and its text show the sections", m.text.slice(0, 400));
  const web = L.issueWeb(site, { n: 4, title: f.title, sections: f.sections, sentAt: "2026-12-02" }, {}, { lang: "fr", base: "/balise77" });
  check(/Les prochaines courses/.test(web), "the archive page shows them");

  // the route: nothing stored; the default period; the issue then takes the sections (cleaned)
  const before = BUCKET.store.size;
  const r = await call("POST", "/1/letter/prefill", { body: {} });
  check(r.status === 200 && r.j.period?.from && Array.isArray(r.j.sections) && r.j.agenda === false && r.j.parts && BUCKET.store.size === before, "POST letter/prefill: an answer, nothing stored", r);
  check((await call("POST", "/1/letter/prefill", { uid: 5, body: {} })).status === 403, "prefill: the « site » right only");
  const is3 = await call("POST", "/1/letter/issues", { body: { title: "Préparée", sections: [{ id: "podiums", kind: "podiums", title: "Les podiums", html: "<ul><li>1er <a href=\"https://ozimut.com/#/coureur/fr1\">A</a></li></ul><script>x()</script>" }, { kind: "bogus", title: "T", html: "<p>z</p>" }] } });
  const xs = is3.j?.issue?.sections || [];
  check(is3.status === 201 && xs.length === 2 && !/script/.test(xs[0].html) && /coureur/.test(xs[0].html) && xs[1].kind === "text", "an issue keeps its sections, cleaned", xs);
  const put3 = await call("PUT", `/1/letter/issues/${is3.j.issue.n}`, { body: { sections: [] } });
  check(put3.j?.issue?.sections?.length === 0, "and loses them");
  await call("DELETE", `/1/letter/issues/${is3.j.issue.n}`);

  // a demo: its demoData, nothing stored
  const hv = JSON.parse(readFileSync(join(ROOT, "site/assets/sites/demo/hautvernay/site.json"), "utf8"));
  const hvPosts = JSON.parse(readFileSync(join(ROOT, "site/assets/sites/demo/hautvernay/posts.json"), "utf8"));
  const n0 = BUCKET.store.size;
  const d = await NL.prefill(env, ORIGIN, { key: "demo-hautvernay", meta: { demo: true }, base: "/hautvernay", doc: hv, posts: Array.isArray(hvPosts) ? hvPosts : hvPosts.posts || [] }, {}, { today: "2026-12-01" });
  check(BUCKET.store.size === n0 && d.sections.some((x) => x.kind === "podiums") && d.sections.some((x) => x.kind === "agenda") && d.sections.some((x) => x.kind === "records"),
    "a demo: its own data, nothing stored", d.sections.map((x) => x.kind));
  check(d.period.from === "2026-11-04" && d.period.to === "2026-12-01", "a demo: since its last issue sent", d.period);
  const dm = L.renderLetter(hv, { n: 3, title: d.title, intro: d.intro, sections: d.sections, at: "2026-12-01T18:00:00Z" }, { posts: d.parts.posts, album: d.parts.album, agenda: [] },
    { origin: ORIGIN, base: "/hautvernay", lang: "fr", unsub: L.UNSUB, web: `${ORIGIN}/hautvernay/lettre/3` });
  const srcs = [...dm.html.matchAll(/(?:src|href)="([^"]+)"/g)].map((x) => x[1]).filter((u) => u !== L.UNSUB);
  check(srcs.every((u) => u.startsWith("https://")), "the demo's prepared mail: every link absolute https", srcs.filter((u) => !/^https:/.test(u)));
  if (process.env.NL_OUT) { const { writeFileSync } = await import("node:fs"); writeFileSync(process.env.NL_OUT, dm.html); writeFileSync(process.env.NL_OUT.replace(/\.html$/, ".txt"), dm.text); }
}

// ---- the deletion of a site takes its newsletter ---------------------------------------------------------------------------------
const S = await mod("functions/_lib/sites.js");
await S.deleteSite(env, "1");
check(![...BUCKET.store.keys()].some((k) => k.startsWith("sitesub/1/")), "deleting the site deletes its subscribers and issues");

console.log = log0;
console.log(`t_newsletter: ${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
