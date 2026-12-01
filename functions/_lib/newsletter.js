// A club site's newsletter (docs/sites/design.md « Newsletter »; owner, 2026-12-01: « a newsletter of some form is needed,
// enabled by photo album and email subscription »): the subscribers (double opt-in), the issues written in « Mon club › Site web
// › Lettre d'information », their sending through the mail queue at the lowest priority, their archive on the site.
//
// R2 (cn-state), a site's key as in _lib/sites.js (never a demo's or a private preview's: those store and send nothing):
//   sitesub/<key>/s/<h>.json     a subscriber { mail, state: "pending"|"ok", topics, lang, tok, at, okAt, via: "form"|"account",
//                                uid?, sent? } — h = SHA-256 of « <key>\n<address> » (40 hex), so that an address is found
//                                without a list; the same, the address included, in custom metadata (one R2 list gives all
//                                that a sending needs). The address is kept only to send; nothing records an opening or a click.
//   sitesub/<key>/i/<nnnnnn>.json an issue { n, title, intro, sections: [{ id, kind, title, html }], closing, posts: [id], album,
//                                agenda, topics, state: "draft"|
//                                "scheduled"|"sending"|"sent", at, by, byName, updated, sendAt?, sentAt?, total?, kind?, snap? }
//                                (snap: what was sent — the articles' summaries, the album, the agenda — for the archive page)
//   sitesub-due/<ms>-<key>-<n>   an issue scheduled: newsletterSoon (from /api/track) sends it once its time has come
// Deleted with the site (_lib/sites.js deleteSite).
//
// Double opt-in: the form's address gets a pending record and a mail with a signed link /<name>/lettre?confirmer=<h>.<exp>.<sig>
// (HMAC of SESSION_SECRET, 7 days); a pending record older than that is dropped. A signed-in member of the club subscribes with
// the account's (confirmed) address at once. Every issue's « se désabonner » is /<name>/lettre?desabonner=<h>.<tok> (a page with
// one button: mail scanners follow GET links), and its List-Unsubscribe header the one-click POST of RFC 8058
// (/api/sites/unsubscribe?site=<name>&t=<h>.<tok>); unsubscribing erases the record.
// Limits: NEWSLETTER_MAX recipients an issue (500), NEWSLETTER_MONTH a site a month (2 000); a sending is refused beyond them.

import { allow, clientIp, cleanEmail, validEmail, currentUser, json, readBody, nowIso, userLang, parisToday } from "./api.js";
import { turnstileOk } from "./turnstile.js";
import { sendNow, sendOrQueue, queueBulk, flushQueue } from "./mail.js";
import * as S from "./sites.js";
import { liveData } from "./sitedata.js";
import { renderLetter, renderConfirm, offeredTopics, hasSubscribe, comingAgenda, TOPICS, UNSUB } from "../../site/assets/js/sitekit/letter.js";
import { prefillLetter, cleanPeriod, SECTION_KINDS } from "../../site/assets/js/sitekit/letterprefill.js";

const PFX = "sitesub/", DUE = "sitesub-due/";
const H = /^[a-f0-9]{40}$/, TOK = /^[a-z0-9]{12,40}$/, ALBUM = /^[a-z2-9]{8,16}$/;
const PENDING_MS = 7 * 86400e3;
const JSON_TYPE = { httpMetadata: { contentType: "application/json" } };
const num = (v, d) => (v != null && v !== "" && Number.isFinite(Number(v)) && Number(v) > 0 ? Math.floor(Number(v)) : d);
/** Recipients an issue may have (env NEWSLETTER_MAX, 500) and a site a month (env NEWSLETTER_MONTH, 2 000). */
export const perIssue = (env) => num(env.NEWSLETTER_MAX, 500);
export const perMonth = (env) => num(env.NEWSLETTER_MONTH, 2000);
/** Only a real site's key stores anything (a demo's or a preview's never). */
export const storable = (key) => typeof key === "string" && S.KEY.test(key);
const subAt = (key, h) => `${PFX}${key}/s/${h}.json`;
const issueAt = (key, n) => `${PFX}${key}/i/${String(n).padStart(6, "0")}.json`;
const enc = new TextEncoder();
const b64url = (u8) => btoa(String.fromCharCode(...u8)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const ALPHA = "abcdefghijkmnpqrstuvwxyz23456789";
const rand = (n = 20) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => ALPHA[b % ALPHA.length]).join("");
const line = (v, n) => String(v ?? "").replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, n);

async function getJson(env, k) {
  const o = await env.BUCKET.get(k);
  if (!o) return null;
  try { return { v: await o.json(), etag: o.etag }; } catch (e) { return null; }
}
const putJson = (env, k, v, opts = {}) => env.BUCKET.put(k, JSON.stringify(v), { ...JSON_TYPE, ...opts });
async function listAll(env, prefix) {
  const out = [];
  let cursor;
  do {
    const r = await env.BUCKET.list({ prefix, cursor, limit: 1000, include: ["customMetadata"] });
    out.push(...r.objects);
    cursor = r.truncated ? r.cursor : undefined;
  } while (cursor);
  return out;
}

/** The subscriber's id within the site: 40 hex of SHA-256(« <key>\n<address> »). */
export async function idOf(key, mail) {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(`${key}\n${mail}`)));
  return [...d].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 40);
}
async function hmac(env, msg) {
  const k = await crypto.subtle.importKey("raw", enc.encode(`${env.SESSION_SECRET || ""}|sitesub`), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(msg)))).slice(0, 32);
}
const same = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
/** The confirmation link's token: « <h>.<exp in base 36>.<signature> ». */
export async function confirmToken(env, key, h, exp = Date.now() + PENDING_MS) {
  return `${h}.${exp.toString(36)}.${await hmac(env, `confirm|${key}|${h}|${exp}`)}`;
}
async function readConfirm(env, key, token) {
  const m = /^([a-f0-9]{40})\.([a-z0-9]{6,12})\.([A-Za-z0-9_-]{32})$/.exec(String(token || ""));
  if (!m) return null;
  const exp = parseInt(m[2], 36);
  if (!(exp > Date.now())) return null;
  return same(m[3], await hmac(env, `confirm|${key}|${m[1]}|${exp}`)) ? m[1] : null;
}

// ---- subscribers ------------------------------------------------------------------------------------------------------------
const custom = (s) => ({ m: s.mail, s: s.state, t: (s.topics || []).join(","), l: s.lang || "", k: s.tok, at: s.at || "", ok: s.okAt || "", via: s.via || "form" });
const fromCustom = (o) => {
  const c = o.customMetadata || {};
  return { h: o.key.split("/").pop().replace(/\.json$/, ""), mail: c.m || "", state: c.s || "pending", topics: (c.t || "").split(",").filter(Boolean),
    lang: c.l || "", tok: c.k || "", at: c.at || "", okAt: c.ok || "", via: c.via || "form" };
};
const putSub = (env, key, h, s, opts = {}) => putJson(env, subAt(key, h), s, { customMetadata: custom(s), ...opts });
/** Every subscriber of a site (pending ones of over 7 days dropped on the way). */
export async function listSubs(env, key) {
  if (!storable(key)) return [];
  const all = (await listAll(env, `${PFX}${key}/s/`)).map(fromCustom).filter((s) => H.test(s.h));
  const old = all.filter((s) => s.state !== "ok" && !(Date.parse(s.at) > Date.now() - PENDING_MS));
  if (old.length) await env.BUCKET.delete(old.slice(0, 500).map((s) => subAt(key, s.h)));
  return all.filter((s) => !old.includes(s));
}
const matches = (sub, topics) => !topics?.length || !sub.topics?.length || sub.topics.some((x) => topics.includes(x));

/** Confirm a pending subscription by its link's token: "ok" | "bad". */
export async function confirm(env, key, token) {
  if (!storable(key)) return "bad";
  const h = await readConfirm(env, key, token);
  if (!h) return "bad";
  for (let i = 0; i < 6; i++) {
    const cur = await getJson(env, subAt(key, h));
    if (!cur) return "bad";
    if (cur.v.state === "ok") return "ok";
    const s = { ...cur.v, state: "ok", okAt: nowIso() };
    if (await putSub(env, key, h, s, { onlyIf: { etagMatches: cur.etag } })) return "ok";
  }
  return "bad";
}
/** Unsubscribe by the token of an issue's link (« <h>.<tok> »): "done" (erased, or already gone) | "bad". */
export async function unsubscribe(env, key, token) {
  if (!storable(key)) return "bad";
  const m = /^([a-f0-9]{40})\.([a-z0-9]{12,40})$/.exec(String(token || ""));
  if (!m) return "bad";
  const cur = await getJson(env, subAt(key, m[1]));
  if (!cur) return "done";
  if (!same(String(cur.v.tok || ""), m[2])) return "bad";
  await env.BUCKET.delete(subAt(key, m[1]));
  return "done";
}
/** Remove a subscriber (the builder). */
export async function removeSub(env, key, h) {
  if (!storable(key) || !H.test(String(h))) return { error: "not found" };
  await env.BUCKET.delete(subAt(key, h));
  return { ok: true };
}

/** The address of a site's segments (« name » or « name/sub ») checked as the contact form's. */
const siteSegs = (v) => {
  const segs = String(v || "").toLowerCase().split("/").filter(Boolean);
  return segs.length && segs.length <= 2 && segs.every((s) => /^[a-z0-9-]{1,60}$/.test(s)) ? segs : null;
};

/**
 * POST /api/sites/subscribe (public): { site, mail, topics, lang, token (Turnstile), website (a field for robots) } or
 * { site, account: true, topics } (a signed-in member of the club: the account's address, no confirmation). -> { ok, pending? |
 * done? | demo? | preview? } | 422 { error: "fields" } | 403 { error: "turnstile"|"closed"|"member" } | 401 | 404 | 429 { error: "rate" }.
 * The same answer whether the address was new, pending or already subscribed (nobody learns who is on the list).
 */
export async function subscribeRoute({ request, env }) {
  const ip = clientIp(request);
  if (!(await allow(env, `sitesub:${ip}`, 6, 3600))) return json({ error: "rate" }, 429);
  const b = await readBody(request) || {};
  if (b.website) return json({ ok: true, pending: true });                // a robot filled the hidden field
  const segs = siteSegs(b.site);
  if (!segs) return json({ error: "not found" }, 404);
  const origin = new URL(request.url).origin;
  const r = await S.resolve(env, origin, segs);
  if (!r.site) return json({ error: "not found" }, 404);
  if (r.demo) return json({ ok: true, demo: true });                     // a demo site: nothing is stored or sent
  if (r.meta?.preview) return json({ ok: true, preview: true });          // a private preview neither
  if (!hasSubscribe(r.site) || !storable(r.key)) return json({ error: "closed" }, 403);
  const langs = r.site.langs?.length ? r.site.langs : [r.site.lang || "fr"];
  const lang = langs.includes(b.lang) ? b.lang : r.site.lang || "fr";
  const offered = offeredTopics(r.site);
  let topics = Array.isArray(b.topics) ? [...new Set(b.topics.map(String))].filter((x) => offered.includes(x)) : [];
  if (offered.length && !topics.length) topics = offered;

  if (b.account) {
    const user = await currentUser(request, env).catch(() => null);
    if (!user) return json({ error: "login required" }, 401);
    if (!(await allow(env, `sitesub-acc:${user.id}`, 20, 3600))) return json({ error: "rate" }, 429);
    if (!(await S.isMember(env, user, r.meta.org))) return json({ error: "member" }, 403);
    const mail = cleanEmail(user.email);
    if (!validEmail(mail)) return json({ error: "fields" }, 422);
    const h = await idOf(r.key, mail);
    const cur = (await getJson(env, subAt(r.key, h)))?.v;
    await putSub(env, r.key, h, { mail, state: "ok", topics, lang: lang || userLang(user), tok: cur?.tok || rand(), at: cur?.at || nowIso(), okAt: nowIso(), via: "account", uid: user.id });
    return json({ ok: true, done: true });
  }

  const mail = cleanEmail(b.mail);
  if (!validEmail(mail)) return json({ error: "fields" }, 422);
  if (!(await turnstileOk(env, b.token, ip))) return json({ error: "turnstile" }, 403);
  if (!(await allow(env, `sitesub-site:${r.key}`, 100, 86400)) || !(await allow(env, "sitesub-all", 600, 86400))) return json({ error: "rate" }, 429);
  const h = await idOf(r.key, mail);
  const cur = (await getJson(env, subAt(r.key, h)))?.v;
  if (cur?.state === "ok") return json({ ok: true, pending: true });                       // already on the list: nothing more
  if (cur?.sent && Date.parse(cur.sent) > Date.now() - 10 * 60e3) return json({ ok: true, pending: true });   // a mail left a moment ago
  const at = nowIso();
  await putSub(env, r.key, h, { mail, state: "pending", topics, lang, tok: cur?.tok || rand(), at, sent: at, via: "form" });
  const url = `${origin}${r.base}/lettre?confirmer=${await confirmToken(env, r.key, h)}${lang !== (r.site.lang || "fr") ? `&lang=${lang}` : ""}`;
  const m = renderConfirm(r.site, { url, lang, origin, base: r.base });
  const msg = { to: mail, ...m, kind: "nlconfirm" };
  if ((await sendNow(env, msg)) !== "sent") await sendOrQueue(env, { ...msg, priority: 0 });
  return json({ ok: true, pending: true });
}

/**
 * POST /api/sites/unsubscribe (public): the one-click of RFC 8058 (query ?site=&t=, body « List-Unsubscribe=One-Click »), the
 * archive page's button (a form: site, t, lang — answered by a 303 to /<name>/lettre?fait=…) or JSON { site, t }.
 */
export async function unsubscribeRoute({ request, env }) {
  const ip = clientIp(request);
  if (!(await allow(env, `sitesub-un:${ip}`, 60, 3600))) return json({ error: "rate" }, 429);
  const url = new URL(request.url), ct = request.headers.get("Content-Type") || "";
  let site = url.searchParams.get("site") || "", tok = url.searchParams.get("t") || "", lang = "", form = null;
  if (/application\/x-www-form-urlencoded|multipart\/form-data/i.test(ct)) form = await request.formData().catch(() => null);
  else if (/json/i.test(ct)) { const b = await readBody(request) || {}; site = site || String(b.site || ""); tok = tok || String(b.t || ""); }
  if (form) { site = site || String(form.get("site") || ""); tok = tok || String(form.get("t") || ""); lang = String(form.get("lang") || ""); }
  const oneClick = !!form && form.get("List-Unsubscribe") === "One-Click";
  const segs = siteSegs(site);
  if (!segs) return json({ error: "not found" }, 404);
  const loc = await S.locate(env, url.origin, segs);
  if (loc.kind !== "site") return json({ error: "not found" }, 404);
  const done = loc.demo || loc.meta?.preview ? "done" : await unsubscribe(env, loc.key, tok);
  if (form && !oneClick) {
    const q = `fait=${done === "done" ? "desabonne" : "invalide"}${/^[a-z]{2}$/.test(lang) ? `&lang=${lang}` : ""}`;
    return new Response(null, { status: 303, headers: { Location: `${loc.base}/lettre?${q}`, "Cache-Control": "no-store" } });
  }
  return done === "done" ? json({ ok: true }) : json({ error: "not found" }, 404);
}

// ---- issues -----------------------------------------------------------------------------------------------------------------
const issueCustom = (x) => ({ n: String(x.n), title: line(x.title, 300), state: x.state || "draft", sentAt: x.sentAt || "", sendAt: x.sendAt || "",
  total: String(x.total || 0), at: x.at || "" });
const putIssue = (env, key, x, opts = {}) => putJson(env, issueAt(key, x.n), x, { customMetadata: issueCustom(x), ...opts });
/** The issues' summaries, the latest first. */
export async function listIssues(env, key) {
  if (!storable(key)) return [];
  return (await listAll(env, `${PFX}${key}/i/`)).map((o) => {
    const c = o.customMetadata || {};
    return { n: Number(c.n) || Number(o.key.split("/").pop().replace(/\.json$/, "")) || 0, title: c.title || "", state: c.state || "draft",
      sentAt: c.sentAt || "", sendAt: c.sendAt || "", total: Number(c.total) || 0, at: c.at || "" };
  }).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
}
export async function getIssue(env, key, n) {
  if (!storable(key) || !(Number(n) > 0)) return null;
  return (await getJson(env, issueAt(key, Number(n))))?.v || null;
}
/** An issue's fields as the builder sends them, cleaned. */
export function cleanIssue(src = {}, prev = {}) {
  const out = { ...prev };
  if ("title" in src) out.title = line(src.title, 160);
  if ("intro" in src) out.intro = S.cleanHtml(String(src.intro || ""), 30000);
  if ("closing" in src) out.closing = S.cleanHtml(String(src.closing || ""), 20000);
  if ("posts" in src) out.posts = (Array.isArray(src.posts) ? src.posts : []).map(String).filter((id) => S.POST_ID.test(id)).slice(0, 12);
  if ("album" in src) out.album = ALBUM.test(String(src.album || "")) ? String(src.album) : "";
  if ("agenda" in src) out.agenda = !!src.agenda;
  if ("topics" in src) out.topics = (Array.isArray(src.topics) ? src.topics : []).map(String).filter((x) => TOPICS.includes(x));
  if ("sections" in src) out.sections = (Array.isArray(src.sections) ? src.sections : []).filter((x) => x && typeof x === "object").slice(0, 8).map((x, i) => ({
    id: /^[a-z0-9-]{1,24}$/.test(String(x.id || "")) ? String(x.id) : `s${i + 1}`, kind: SECTION_KINDS.includes(x.kind) ? x.kind : "text",
    title: line(x.title, 120), html: S.cleanHtml(String(x.html || ""), 20000) }));
  return out;
}
async function createIssue(env, key, user, body) {
  for (let i = 0; i < 8; i++) {
    const n = ((await listIssues(env, key))[0]?.n || 0) + 1;
    const x = cleanIssue(body, { n, title: "", intro: "", sections: [], closing: "", posts: [], album: "", agenda: true, topics: [], state: "draft",
      at: nowIso(), by: user.id, byName: nameOf(user), updated: nowIso() });
    if (await putIssue(env, key, x, { onlyIf: { etagDoesNotMatch: "*" } })) return { issue: x };
  }
  return { error: "busy" };
}
async function mutateIssue(env, key, n, fn) {
  for (let i = 0; i < 8; i++) {
    const cur = await getJson(env, issueAt(key, n));
    if (!cur) return { error: "not found" };
    const r = await fn(cur.v);
    if (r?.error) return r;
    cur.v.updated = nowIso();
    if (await putIssue(env, key, cur.v, { onlyIf: { etagMatches: cur.etag } })) return { issue: cur.v };
  }
  return { error: "busy" };
}
const nameOf = (u) => (u ? String(u.display_name || `${u.first_name || ""} ${u.last_name || ""}`).trim().slice(0, 80) : "");

/** The recipients already used this month (UTC) by the site's issues sent. */
export async function monthUsed(env, key, now = new Date()) {
  const ym = now.toISOString().slice(0, 7);
  return (await listIssues(env, key)).filter((x) => x.sentAt.startsWith(ym)).reduce((a, x) => a + x.total, 0);
}

// ---- the club's albums (_lib/clubalbums.js, through the site's live data: the public ones only) ----------------------------------
/** The album's address and its photos' as the site serves them. */
export async function albumsOf(env, doc, meta, base, origin) {
  try {
    const d = await liveData(env, doc, ["albums"], null, { org: meta.org, key: meta.key, member: false, origin });
    return (Array.isArray(d?.albums) ? d.albums : []).filter((a) => a && ALBUM.test(String(a.id)) && !a.members).map((a) => ({
      id: a.id, title: a.title || "", date: a.date || "", count: a.count || 0,
      cover: a.coverSha ? `${base}/_photo/${a.id}/${a.coverSha}.t` : a.cover || "", href: `${base}/albums/${a.id}` }));
  } catch (e) { return []; }
}
async function albumFor(env, doc, meta, base, origin, id) {
  if (!ALBUM.test(String(id || ""))) return null;
  const list = await albumsOf(env, doc, meta, base, origin);
  const a = list.find((x) => x.id === id);
  if (!a) return null;
  let photos = [];
  try {
    // the album's photos: its block's data, as the album's own page reads them
    const probe = { ...doc, pages: [{ id: "nl", slug: "", title: "", blocks: [{ id: "nl", type: "clubalbum", props: { album: id } }] }] };
    const d = await liveData(env, probe, ["album"], null, { org: meta.org, key: meta.key, member: false, origin, albums: [id] });
    const al = d?.album?.[id];
    if (al && !al.members) photos = (al.photos || []).map((p) => (p.sha ? `${base}/_photo/${id}/${p.sha}.t` : p.thumb || p.view || "")).filter(Boolean).slice(0, 8);
    if (al?.coverSha) a.cover = `${base}/_photo/${id}/${al.coverSha}.v`;
  } catch (e) { /* the cover alone */ }
  return { ...a, photos };
}

/** What an issue shows beside its own words: { posts, album, agenda } (the published articles, a public album, the coming dates). */
export async function partsOf(env, origin, key, meta, doc, base, issue, now = new Date()) {
  const ids = issue.posts || [];
  let posts = [];
  if (ids.length) {
    const all = new Map((await S.listPosts(env, key, { published: true })).map((p) => [p.id, p]));
    posts = ids.map((id) => all.get(id)).filter(Boolean).map((p) => ({ id: p.id, slug: p.slug, title: p.title, summary: p.summary || "", cover: p.cover || "", at: p.at || "" }));
  }
  const album = issue.album ? await albumFor(env, doc, meta, base, origin, issue.album) : null;
  let agenda = [];
  if (issue.agenda) {
    try { agenda = comingAgenda((await liveData(env, doc, ["agenda"], null, { org: meta.org, key, member: false, origin }))?.agenda, now); }
    catch (e) { agenda = []; }
  }
  return { posts, album, agenda };
}

// ---- « Préparer la lettre du mois » (docs/sites/design.md « Newsletter » › « The letter that writes itself ») ---------------------
const PREFILL_KEYS = ["results", "records", "agenda", "trainings", "albums"];
/**
 * A draft's contents made from what Ozimut knows of the club over a period (sitekit/letterprefill.js): its live data read as the
 * site's public blocks read them (liveData, member false: the site's own rules, caches and audience), a demo's demoData, a private
 * preview's reference club's public data. Stores nothing. site = { key, meta, base, doc?, posts? (a demo's) }, body = { from, to }.
 * -> { period, title, intro, sections, posts, album, agenda, counts, parts: { posts, album } (what the builder's preview shows) }.
 */
export async function prefill(env, origin, site, body = {}, opts = {}) {
  const { key, meta = {}, base = "" } = site;
  const today = opts.today || parisToday();
  const demo = !!(meta.demo || site.doc?.demoData);
  const doc = site.doc || (meta.pubRev ? await S.loadPub(env, key).catch(() => null) : null) || (await S.loadDraft(env, key).catch(() => null))?.doc || {};
  const issues = demo ? (doc.demoData?.newsletter?.issues || []) : storable(key) ? await listIssues(env, key) : [];
  const lastSent = issues.filter((x) => x.sentAt && (demo || x.state === "sent")).map((x) => String(x.sentAt)).sort().pop() || "";
  const period = cleanPeriod({ from: body.from, to: body.to }, lastSent, today);
  let data = {};
  if (demo) data = Object.fromEntries(PREFILL_KEYS.map((k) => [k, doc.demoData?.[k]]));
  else {
    try { data = await liveData(env, doc, PREFILL_KEYS, null, { org: meta.org, key, member: false, origin, ...(meta.preview ? { preview: true } : {}) }); }
    catch (e) { data = {}; }
  }
  const all = demo ? (site.posts || []).filter((p) => !p.state || p.state === "published") : await S.listPosts(env, key, { published: true }).catch(() => []);
  const out = prefillLetter(doc, data, { ...period, today, origin, base, lang: doc.lang || "fr", posts: all });
  if (out.album && !demo && !ALBUM.test(out.album)) out.album = "";
  const byId = new Map(all.map((p) => [p.id, p]));
  const a = (Array.isArray(data.albums) ? data.albums : []).find((x) => x && String(x.id) === out.album);
  const parts = {
    posts: out.posts.map((id) => byId.get(id)).filter(Boolean).map((p) => ({ id: p.id, slug: p.slug, title: p.title, summary: p.summary || "", cover: p.cover || "", at: p.at || "" })),
    album: a ? { id: a.id, title: a.title || "", date: a.date || "", count: a.count || 0, href: `${base}/albums/${a.id}`,
      cover: a.coverSha ? `${base}/_photo/${a.id}/${a.coverSha}.t` : a.cover || "", photos: [] } : null,
  };
  return { ...out, parts };
}

/**
 * Send an issue to its subscribers: refused when the site is not published, nobody subscribed, or beyond NEWSLETTER_MAX an
 * issue or NEWSLETTER_MONTH a month; else one message a subscriber into the mail queue (kind « nl:<key>:<n> », priority -1,
 * List-Unsubscribe headers), the issue marked sent with what it showed. -> { issue, queued } | { error, … }.
 */
export async function sendIssue(env, origin, key, n, user, opts = {}) {
  if (!storable(key)) return { error: "preview" };
  const meta = await S.loadMeta(env, key);
  if (!meta || meta.state !== "published") return { error: "unpublished" };
  const doc = await S.loadPub(env, key);
  if (!doc) return { error: "unpublished" };
  const cur = await getJson(env, issueAt(key, n));
  if (!cur) return { error: "not found" };
  const issue = cur.v;
  if (!["draft", "scheduled"].includes(issue.state)) return { error: "sent" };
  const subs = (await listSubs(env, key)).filter((s) => s.state === "ok" && validEmail(s.mail) && TOK.test(s.tok) && matches(s, issue.topics));
  if (!subs.length) return { error: "nobody" };
  if (subs.length > perIssue(env)) return { error: "cap", count: subs.length, max: perIssue(env) };
  const used = await monthUsed(env, key);
  if (used + subs.length > perMonth(env)) return { error: "month", used, limit: perMonth(env), count: subs.length };
  const at = nowIso(), kind = `nl:${key}:${n}`;
  const base = await baseOf(env, meta);
  const parts = await partsOf(env, origin, key, meta, doc, base, issue);
  const lang = doc.lang || "fr";
  const out = renderLetter(doc, { ...issue, sentAt: at }, parts, { origin, base, lang, unsub: UNSUB, web: `${origin}${base}/lettre/${n}` });
  // taken (nobody else sends it meanwhile)
  const taking = { ...issue, state: "sending", sentAt: at, total: subs.length, kind, ...(user ? { sentBy: user.id, sentByName: nameOf(user) } : {}) };
  if (!(await putIssue(env, key, taking, { onlyIf: { etagMatches: cur.etag } }))) return { error: "busy" };
  const where = encodeURIComponent(base.slice(1));
  const list = subs.map((s) => {
    const t = `${s.h}.${s.tok}`;
    const unsub = `${origin}${base}/lettre?desabonner=${t}`;
    return { to: s.mail, subject: out.subject, html: out.html.split(UNSUB).join(unsub), text: out.text.split(UNSUB).join(unsub), kind, priority: -1,
      headers: { "List-Unsubscribe": `<${origin}/api/sites/unsubscribe?site=${where}&t=${t}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } };
  });
  try { await queueBulk(env, list); }
  catch (e) {
    await mutateIssue(env, key, n, (x) => { x.state = "draft"; delete x.sentAt; delete x.kind; x.total = 0; });
    return { error: "queue" };
  }
  const r = await mutateIssue(env, key, n, (x) => { x.state = "sent"; x.snap = parts; delete x.sendAt; });
  await env.BUCKET.delete(dueKey(issue.sendAt, key, n)).catch(() => {});
  const flush = flushQueue(env, 20, { bulkOnly: true }).catch(() => {});
  let later = false;
  try { if (opts.waitUntil) { opts.waitUntil(flush); later = true; } } catch (e) { later = false; }
  if (!later) await flush;
  return { issue: r.issue || taking, queued: list.length };
}
const dueKey = (sendAt, key, n) => `${DUE}${String(Date.parse(sendAt) || 0).padStart(13, "0")}-${key}-${n}`;
async function baseOf(env, meta) {
  if (!meta.sub) return `/${meta.slug}`;
  return `/${(await S.loadMeta(env, String(meta.org)))?.slug || ""}/${meta.sub}`;
}

/** The issue's sending: { total, queued, sent, failed } from the queue and the mail log (nothing per address). */
export async function progress(env, issue) {
  if (!issue?.kind || !env.DB) return null;
  const q = await env.DB.prepare("SELECT COUNT(*) AS n FROM mail_queue WHERE kind = ?").bind(issue.kind).first();
  const s = await env.DB.prepare("SELECT COUNT(*) AS n FROM mail_log WHERE kind = ? AND ts >= ?").bind(issue.kind, (Date.parse(issue.sentAt) || 0) - 60e3).first();
  const total = issue.total || 0, queued = Number(q?.n) || 0, sent = Number(s?.n) || 0;
  return { total, queued, sent, failed: Math.max(0, total - queued - sent) };
}

// ---- the scheduled issues and the queue's newsletters: from /api/track (functions/api/track.js) -----------------------------------
let lastSoon = 0;
/** At most every 5 minutes an isolate: the scheduled issues whose time has come, then some newsletters of the queue. */
export function newsletterSoon(ctx) {
  const now = Date.now();
  if (now - lastSoon < 5 * 60e3 || !ctx?.env?.BUCKET) return;
  lastSoon = now;
  ctx.waitUntil(due(ctx.env, now).catch(() => {}));
}
export async function due(env, now = Date.now()) {
  const L = await env.BUCKET.list({ prefix: DUE, limit: 20 });
  for (const o of L.objects || []) {
    const m = /^sitesub-due\/(\d{13})-(.+)-(\d{1,6})$/.exec(o.key);
    if (!m) { await env.BUCKET.delete(o.key); continue; }
    if (Number(m[1]) > now) break;
    const x = await getIssue(env, m[2], Number(m[3]));
    if (x?.state === "scheduled") await sendIssue(env, env.SITE_URL || "https://ozimut.com", m[2], Number(m[3]), null, {}).catch(() => {});
    await env.BUCKET.delete(o.key);
  }
  if (env.DB) {
    const q = await env.DB.prepare("SELECT COUNT(*) AS n FROM mail_queue WHERE kind LIKE 'nl:%'").first().catch(() => null);
    if (Number(q?.n)) await flushQueue(env, 15, { bulkOnly: true });
  }
}

// ---- the archive page /<name>/lettre (functions/[site]/[[path]].js) ------------------------------------------------------------
/**
 * ctx.letter for the archive's page: the confirmation or unsubscription of a link, else the list of the issues sent, or one.
 * r: _lib/sites.js resolve()'s answer (kind « letter »), q: the address's query. A demo reads site.demoData.newsletter.
 */
export async function letterCtx(env, r, q) {
  const where = r.base.replace(/^\/+/, "");
  if (q.get("confirmer")) return { mode: "notice", kind: !r.demo && !r.meta?.preview && (await confirm(env, r.key, q.get("confirmer"))) === "ok" ? "confirmed" : "confirm-bad" };
  if (q.get("desabonner")) return { mode: "notice", kind: "unsub", site: where, token: String(q.get("desabonner")).slice(0, 90) };
  if (q.get("fait") === "desabonne") return { mode: "notice", kind: "unsubscribed" };
  if (q.get("fait") === "invalide") return { mode: "notice", kind: "unsub-bad" };
  const demo = r.demo ? (r.site?.demoData?.newsletter?.issues || []) : null;
  if (r.n) {
    if (demo) { const x = demo.find((i) => i.n === r.n); return x ? { mode: "issue", issue: x, parts: x.snap || {} } : { mode: "issue", issue: null }; }
    const x = r.meta?.preview ? null : await getIssue(env, r.key, r.n);
    return x && x.state === "sent" ? { mode: "issue", issue: x, parts: x.snap || {} } : { mode: "issue", issue: null };
  }
  if (demo) return { mode: "list", issues: demo.map((x) => ({ n: x.n, title: x.title, sentAt: x.sentAt })) };
  return { mode: "list", issues: r.meta?.preview ? [] : (await listIssues(env, r.key)).filter((x) => x.state === "sent") };
}

// ---- the builder's routes: /api/sites/<key>/letter/… (functions/api/sites/[[path]].js; the « site » right) -------------------------
/**
 *   GET    letter                       -> { subscribers: [{ h, mail, state, topics, lang, at, okAt, via }], issues: [summary],
 *                                           offered, open (the published site shows the form), limits: { perIssue, perMonth,
 *                                           monthUsed }, mail: { daily, reserve, scaleway } }
 *   DELETE letter/subs/<h>              -> { ok }
 *   GET    letter/albums                -> { albums: [{ id, title, date, count, cover, href }] } (the public ones)
 *   GET    letter/agenda                -> { agenda: [AgendaItem] } (the coming dates the issue would show)
 *   POST   letter/prefill               { from?, to? } -> { period, title, intro, sections, posts, album, agenda, counts, parts }
 *                                           (« Préparer la lettre du mois »: nothing stored; a private preview's key too)
 *   POST   letter/issues                { title?, … } -> 201 { issue }
 *   GET    letter/issues/<n>            -> { issue, progress }
 *   PUT    letter/issues/<n>            { title, intro, sections, closing, posts, album, agenda, topics } -> { issue } (a draft only: 409 « sent »)
 *   DELETE letter/issues/<n>            -> { ok } (not while it is being sent)
 *   POST   letter/issues/<n>/test       -> { ok } — the issue to oneself (20 a day)
 *   POST   letter/issues/<n>/send       { at? } -> { issue, queued } | { issue } (scheduled) | 422 { error: "nobody"|"unpublished" }
 *                                           | 413 { error: "cap", count, max } | 429 { error: "month", used, limit }
 *   POST   letter/issues/<n>/cancel     -> { issue } (a scheduled issue back to its draft)
 *   GET    letter/issues/<n>/progress   -> { progress }
 */
export async function letterRoute({ request, env, waitUntil }, { key, meta, user, R, rest, base }) {
  const method = request.method, origin = new URL(request.url).origin;
  if (!R.site) return json({ error: "forbidden" }, 403);
  const [what = "", id = "", act = ""] = rest;
  // « Préparer la lettre du mois »: stores nothing, so a private preview has it too (its reference club's public data)
  if (what === "prefill" && !id) {
    if (method !== "POST") return json({ error: "method" }, 405);
    return json(await prefill(env, origin, { key, meta, base }, await readBody(request) || {}));
  }
  if (!storable(key)) return json({ error: "preview" }, 400);
  if (!what && method === "GET") {
    const draft = (await S.loadDraft(env, key))?.doc || {};
    const pub = meta.pubRev ? await S.loadPub(env, key).catch(() => null) : null;
    const subs = await listSubs(env, key);
    return json({ subscribers: subs.map(({ tok, ...s }) => s), issues: await listIssues(env, key),
      offered: offeredTopics(draft), open: !!pub && meta.state === "published" && hasSubscribe(pub),
      limits: { perIssue: perIssue(env), perMonth: perMonth(env), monthUsed: await monthUsed(env, key) },
      mail: { daily: Number(env.DAILY_EMAIL_LIMIT) || 90, reserve: Number(env.ACCOUNT_EMAIL_RESERVE) || 20, scaleway: !!(env.SCW_SECRET_KEY && env.SCW_PROJECT_ID) } });
  }
  if (what === "subs" && id && method === "DELETE") return json(await removeSub(env, key, id));
  if (what === "albums" && method === "GET") {
    const doc = (meta.pubRev ? await S.loadPub(env, key).catch(() => null) : null) || (await S.loadDraft(env, key))?.doc || {};
    return json({ albums: await albumsOf(env, doc, meta, base, origin) });
  }
  if (what === "agenda" && method === "GET") {
    const doc = (meta.pubRev ? await S.loadPub(env, key).catch(() => null) : null) || (await S.loadDraft(env, key))?.doc || {};
    try { return json({ agenda: comingAgenda((await liveData(env, doc, ["agenda"], null, { org: meta.org, key, member: false, origin }))?.agenda) }); }
    catch (e) { return json({ agenda: [] }); }
  }
  if (what !== "issues") return json({ error: "not found" }, 404);
  if (!id) {
    if (method !== "POST") return json({ error: "method" }, 405);
    const r = await createIssue(env, key, user, await readBody(request) || {});
    return r.error ? json(r, 503) : json(r, 201);
  }
  const n = Number(id);
  if (!/^[1-9]\d{0,5}$/.test(id)) return json({ error: "not found" }, 404);
  const issue = await getIssue(env, key, n);
  if (!issue) return json({ error: "not found" }, 404);
  if (!act) {
    if (method === "GET") return json({ issue, progress: await progress(env, issue) });
    if (method === "PUT") {
      const b = await readBody(request) || {};
      const r = await mutateIssue(env, key, n, (x) => (x.state !== "draft" ? { error: "sent" } : Object.assign(x, cleanIssue(b, {}))));
      return r.error ? json(r, r.error === "sent" ? 409 : 503) : json(r);
    }
    if (method === "DELETE") {
      if (issue.state === "sending") return json({ error: "busy" }, 409);
      if (issue.sendAt) await env.BUCKET.delete(dueKey(issue.sendAt, key, n)).catch(() => {});
      await env.BUCKET.delete(issueAt(key, n));
      return json({ ok: true });
    }
    return json({ error: "method" }, 405);
  }
  if (act === "progress" && method === "GET") {
    const p = await progress(env, issue);
    // someone watching: the queue's newsletters moved along, once a minute a site at most
    if (p?.queued && await allow(env, `nlflush:${key}`, 1, 60)) {
      const f = flushQueue(env, 15, { bulkOnly: true }).catch(() => {});
      try { if (waitUntil) waitUntil(f); else await f; } catch (e) { await f; }
    }
    return json({ progress: p });
  }
  if (method !== "POST") return json({ error: "method" }, 405);
  if (act === "test") {
    if (!(await allow(env, `nltest:${user.id}`, 20, 86400))) return json({ error: "too many" }, 429);
    const doc = (meta.pubRev ? await S.loadPub(env, key).catch(() => null) : null) || (await S.loadDraft(env, key))?.doc;
    if (!doc || !validEmail(cleanEmail(user.email))) return json({ error: "not found" }, 404);
    const b = await baseOf(env, meta);
    const parts = await partsOf(env, origin, key, meta, doc, b, issue);
    const out = renderLetter(doc, { ...issue, sentAt: nowIso() }, parts, { origin, base: b, lang: doc.lang || "fr", unsub: `${origin}${b}/lettre`, web: `${origin}${b}/lettre` });
    const m = { to: cleanEmail(user.email), subject: `[test] ${out.subject}`, html: out.html, text: out.text, kind: "nltest" };
    const st = await sendNow(env, m);
    if (st !== "sent") await sendOrQueue(env, { ...m, priority: 0 });
    return json({ ok: true, sent: st === "sent" });
  }
  if (act === "send") {
    const b = await readBody(request) || {};
    const at = b.at ? Date.parse(b.at) : 0;
    if (at && at > Date.now() + 60e3) {
      if (at > Date.now() + 90 * 86400e3) return json({ error: "invalid" }, 422);
      if (meta.state !== "published") return json({ error: "unpublished" }, 422);
      const iso = new Date(at).toISOString();
      const r = await mutateIssue(env, key, n, (x) => {
        if (!["draft", "scheduled"].includes(x.state)) return { error: "sent" };
        if (x.sendAt && x.sendAt !== iso) env.BUCKET.delete(dueKey(x.sendAt, key, n)).catch(() => {});
        x.state = "scheduled"; x.sendAt = iso; x.by = x.by || user.id;
      });
      if (r.error) return json(r, r.error === "sent" ? 409 : 503);
      await env.BUCKET.put(dueKey(iso, key, n), "", { customMetadata: { key, n: String(n) } });
      return json(r);
    }
    const r = await sendIssue(env, origin, key, n, user, { waitUntil });
    if (!r.error) return json(r);
    const st = { nobody: 422, unpublished: 422, cap: 413, month: 429, sent: 409, busy: 409, queue: 503 }[r.error] || 400;
    return json(r, st);
  }
  if (act === "cancel") {
    const r = await mutateIssue(env, key, n, (x) => {
      if (x.state !== "scheduled") return { error: "sent" };
      if (x.sendAt) env.BUCKET.delete(dueKey(x.sendAt, key, n)).catch(() => {});
      x.state = "draft"; delete x.sendAt;
    });
    return r.error ? json(r, 409) : json(r);
  }
  return json({ error: "not found" }, 404);
}
