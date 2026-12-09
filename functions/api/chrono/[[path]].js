// /api/chrono/<event>/… — Chronoz's cloud side (owner, 2026-11-17; every event's team since 2026-12-09, an alpha):
// the copy of a timed race's operations, so that another computer can take the race over and nothing is lost if the
// timing computer dies. R2 only (no D1 table): `chrono/<event>/meta.json` (what is held of each station, the batches) and
// `chrono/<event>/b/<key>.json` (batches of operations, appended as they come). github.com/kerkia/Chronoz docs/design.md.
//   POST …/sync   { station, have: { station: n }, ops: […] } → { ops (what the caller lacks), have, more }
//   POST …/token  → { token }: a key for the event's stations that are not signed in (the desktop app, a phone); it is
//                 an HMAC of the event's id, so nothing is stored, and it only opens this event's sync and live
//   POST …/live   { name, date, club, race, live } → { id }: the lists in liveresultat's compact form, passed on to the
//                 event's broadcast on « En direct » (opened at the first call, as « Orga › Direct » would)
//   GET  …        → { have, ops (count), updated }
// The desktop app linked to an account (owner, 2026-12-05; _lib/chronokeys.js): POST /api/chrono/link → { code, poll, url }
// (public, a few an hour an address); POST /api/chrono/link/<code> by the signed-in page #/chronoz (pages/chronolink.js) says
// yes; GET /api/chrono/link/<code>?p=<poll> gives the app its device key once; GET /api/chrono/events (that key) the events it
// may time; DELETE /api/chrono/key forgets the key. A device key opens what the account's session opens here.
// Who: an administrator's or the event's team's session (or the app's device key, `Authorization: Bearer`), or the event's token in `X-Chrono-Token` (CORS open for it: the app's page is served
// from the hub's own address). The operations hold the entries of a race — names, clubs, licence and card numbers, start
// times, punches: nothing here is public. An Orga event's log (« e<event id> ») also opens to the event's team (docs/clubs/
// design.md §5), whose entries the server station `ozimut` writes to it and reads the desk back from (_lib/entrychrono.js).

import { isAdmin, json, readBody, allow, clientIp, siteUrl, nowIso } from "../../_lib/api.js";
import { startLink, approve, poll, linkState, userOf, revoke, nameOf, CODE } from "../../_lib/chronokeys.js";
import { kindOf, formOf } from "../../_lib/events.js";
import { rightsIndex, settingsOf } from "../../_lib/orgs.js";
import { broadcasts, liveDir, newMopKey } from "../../_lib/live.js";
import { readMeta, writeMeta, sync } from "../../_lib/chronolog.js";
import { loadEvent, teamMay } from "../../_lib/entries.js";
import { fromChrono } from "../../_lib/entrychrono.js";
import { loadHandover, pushTiming, released, tiedOk } from "../../_lib/handover.js";

const EV = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_BODY = 4 * 1024 * 1024;
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type, X-Chrono-Token, Authorization", "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS", "Access-Control-Max-Age": "86400" };
const out = (body, status = 200) => json(body, status, CORS);

async function tokenOf(env, ev) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(`${env.SESSION_SECRET}|chrono`), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(ev)));
  return btoa(String.fromCharCode(...sig)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "").slice(0, 40);
}
const same = (a, b) => { if (a.length !== b.length) return false; let x = 0; for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i); return x === 0; };

/** An Orga event's log (« e<event id> », pages/chrono.js): the event's id. */
const orgaEvent = (ev) => (/^e[a-z0-9]{6,20}$/.test(ev) ? ev.slice(1) : null);

/** Who asks: `{ user }` (an administrator's session, or one of the Orga event's team), `{ token: true }`, or null. */
async function who(request, env, ev) {
  const tok = request.headers.get("X-Chrono-Token");
  if (tok) return env.SESSION_SECRET && same(tok, await tokenOf(env, ev)) ? { token: true } : null;
  if (!env.DB) return null;
  const user = await userOf(request, env);
  if (!user) return null;
  if (isAdmin(env, user)) return { user };
  // the event's team (docs/clubs/design.md §5): its members, or the organisers of the competition it holds
  const id = orgaEvent(ev);
  if (!id) return null;
  try {
    const e = await loadEvent(env, id);
    return e && (await teamMay(env, request, user, e)) ? { user } : null;
  } catch (e) { return null; }
}

async function live(env, ev, body, asker, waitUntil) {
  if (!env.LIVE_RACE || !env.LIVE_DIR) return out({ error: "live server not bound" }, 500);
  const text = JSON.stringify(body?.live || {});
  if (text.length > 3 * 1024 * 1024) return out({ error: "too large" }, 413);
  let { meta, etag } = await readMeta(env, ev);
  if (!meta.bc) {
    const name = String(body?.name || "").replace(/\s+/g, " ").trim().slice(0, 160), date = String(body?.date || "");
    if (!name || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return out({ error: "name and date required" }, 400);
    const by = asker.user?.id || meta.owner || 0;
    const race = /^[a-z][a-z0-9-]{1,40}$/.test(String(body?.race || "")) ? String(body.race) : null;
    const r = await liveDir(env).fetch("https://ocn-live/broadcasts", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ op: "new", name, date, organizer: String(body?.club || "").trim().slice(0, 160), key: `chrono-${ev}`.slice(0, 40), mop: newMopKey(), by, race }) });
    const made = await r.json().catch(() => ({}));
    if (!r.ok || !made.id) return out({ error: made.error || "no broadcast" }, 502);
    meta = { ...meta, bc: made.id, race };
    if (!(await writeMeta(env, ev, meta, etag))) { const again = await readMeta(env, ev); await writeMeta(env, ev, { ...again.meta, bc: made.id, race }, again.etag); }
  }
  const id = String(meta.bc);
  const r = await env.LIVE_RACE.get(env.LIVE_RACE.idFromName(id)).fetch(`https://ocn-live/push?comp=${id}`, { method: "POST",
    headers: { "Content-Type": "application/json", "X-Race": meta.race || "" }, body: text });
  if (r.ok) waitUntil(liveDir(env).fetch("https://ocn-live/broadcasts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op: "touch", id: Number(id) }) }).catch(() => {}));
  return out({ ok: r.ok, id: Number(id) }, r.ok ? 200 : 502);
}

/** Any signed-in account may link the app (owner, 2026-12-09: Chronoz open to all, an alpha); it lists the events the account
 *  may time — an administrator every one, else those of its teams and of the clubs whose organisers are on their events' teams. */
const timer = (env, user) => !!user && !user.demo_until;
async function clubsOf(env, user) {
  const clubs = new Set();
  try { for (const [oid, R] of await rightsIndex(env, user)) if (R.organise && (await settingsOf(env, oid)).default_team) clubs.add(oid); } catch (e) { /* none */ }
  return clubs;
}

/** The app's link to an account and the events it lists (_lib/chronokeys.js). */
async function account(request, env, what, code) {
  if (what === "link" && !code) {
    if (request.method !== "POST") return out({ error: "method" }, 405);
    if (env.DB && !(await allow(env, `chrono-link:${clientIp(request)}`, 20, 3600))) return out({ error: "too many requests" }, 429);
    const l = await startLink(env);
    return out({ ...l, url: `${siteUrl(env) || new URL(request.url).origin}/#/chronoz?lien=${l.code}` });
  }
  if (what === "link") {
    if (!CODE.test(code || "")) return out({ error: "bad code" }, 400);
    if (request.method === "GET") {
      const p = new URL(request.url).searchParams.get("p");
      if (p) return out(await poll(env, code, p));
      return out({ state: await linkState(env, code) });       // the signed-in page: is it still waiting?
    }
    if (request.method !== "POST") return out({ error: "method" }, 405);
    const user = await userOf(request, env);
    if (!user) return out({ error: "login required" }, 401);
    if (!timer(env, user)) return out({ error: "demo" }, 403);
    const body = await readBody(request);
    return out({ result: await approve(env, code, user, body?.label || "") });
  }
  const user = await userOf(request, env);
  if (!user) return out({ error: "login required" }, 401);
  if (what === "key") {
    if (request.method !== "DELETE") return out({ error: "method" }, 405);
    await revoke(request, env);
    return out({ ok: true });
  }
  // the events the account may time: from a fortnight ago to a year ahead, the nearest first
  if (request.method !== "GET") return out({ error: "method" }, 405);
  if (!timer(env, user)) return out({ error: "demo" }, 403);
  if (!env.DB) return out({ error: "not ready" }, 503);
  const from = new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10), to = new Date(Date.now() + 366 * 864e5).toISOString().slice(0, 10);
  const { results } = await env.DB.prepare(`SELECT e.*, EXISTS (SELECT 1 FROM event_members x WHERE x.event_id = e.id AND x.user_id = ?) AS me
    FROM events e WHERE e.status = 'active' AND e.date >= ? AND e.date <= ? ORDER BY e.date, e.name LIMIT 300`).bind(user.id, from, to).all();
  const admin = isAdmin(env, user), clubs = admin ? null : await clubsOf(env, user);
  const mayTime = (e) => admin || e.me || (e.org_id && clubs.has(e.org_id));
  return out({ name: nameOf(user), now: nowIso(),
    events: (results || []).filter(mayTime).map((e) => ({ ev: `e${e.id}`, id: e.id, name: e.name, date: e.date, country: e.country, type: e.type, kind: kindOf(e.type), form: formOf(e.type),
      club: e.club, place: e.place, race: e.race_key || null, mine: !!e.me })) });
}

export async function onRequest({ request, env, params, waitUntil }) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (!env.BUCKET) return out({ error: "server not configured" }, 500);
  const [ev, act] = Array.isArray(params.path) ? params.path : [params.path];
  if (ev === "link" || ev === "events" || ev === "key") return account(request, env, ev, act);
  if (!EV.test(ev || "")) return out({ error: "bad event" }, 400);
  const asker = await who(request, env, ev);
  if (!asker) return out({ error: "login required" }, 401);
  // the courses the event's course settings handed over for its timing (owner, 2026-12-09; _lib/handover.js): GET what there is,
  // POST to write them into the log now (they are written by themselves once released)
  if (act === "courses") {
    const id = orgaEvent(ev);
    if (!id || !asker.user) return out({ error: "forbidden" }, 403);
    const row = await env.DB.prepare("SELECT * FROM events WHERE id = ? AND status = 'active'").bind(id).first().catch(() => null);
    if (!row) return out({ error: "not found" }, 404);
    const found = [];
    let cursor;
    do {
      const l = await env.BUCKET.list({ prefix: "tracer-meta/", cursor, include: ["customMetadata"], limit: 1000 });
      for (const o of l.objects) if (o.customMetadata?.event === id && o.customMetadata?.tie !== "pending") found.push(o.key);
      cursor = l.truncated ? l.cursor : undefined;
    } while (cursor);
    const list = [];
    for (const k of found) {
      const meta = await (await env.BUCKET.get(k))?.json().catch(() => null);
      if (!meta || !tiedOk(meta, id)) continue;
      const h = await loadHandover(env, meta.id), x = h.items.timing;
      const r = request.method === "POST" && released(x) ? await pushTiming(env, meta, h, row, { force: true }) : null;
      list.push({ id: meta.id, title: meta.title, released: released(x), at: x?.at || null, courses: released(x) ? (x.data?.courses || []).length : 0,
        pushedAt: x?.pushedAt || null, ...(r ? { result: r } : {}) });
    }
    return out({ settings: list });
  }
  if (request.method === "GET" && !act) {
    const { meta } = await readMeta(env, ev);
    return out({ have: meta.have, ops: meta.n || 0, updated: meta.updated || null, live: meta.bc || null });
  }
  if (request.method !== "POST") return out({ error: "method" }, 405);
  if (Number(request.headers.get("Content-Length") || 0) > MAX_BODY) return out({ error: "too large" }, 413);
  if (env.DB && !(await allow(env, `chrono:${ev}`, 3000, 3600))) return out({ error: "too many requests" }, 429);
  const body = await readBody(request);
  if (act === "token") return asker.user ? out({ token: await tokenOf(env, ev) }) : out({ error: "forbidden" }, 403);
  if (act === "sync") {
    // the server station `ozimut` is Ozimut's own (_lib/entrychrono.js): what a station sends of it is held already
    if (Array.isArray(body?.ops)) body.ops = body.ops.filter((o) => o?.s !== "ozimut");
    const r = await sync(env, ev, body, asker.user?.id);
    if (!r) return out({ error: "busy" }, 503);
    // a station's operations taken: those of the desk read back into the event's entries (_lib/entrychrono.js), after the answer
    const id = orgaEvent(ev);
    if (id && r.stored && env.DB) waitUntil(fromChrono(env, id).catch(() => {}));
    const { stored, ...answer } = r;
    return out(answer);
  }
  if (act === "live") return live(env, ev, body, asker, waitUntil);
  return out({ error: "unknown" }, 404);
}
