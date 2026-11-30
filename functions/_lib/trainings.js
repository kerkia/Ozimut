// A club's training sessions and who is coming (owner, 2026-11-30: in the place of the Framadate polls clubs pass round;
// functions/api/trainings/[[path]].js, the Coach page « Entraînements », pages/clubtrain.js). R2 only, no D1 table:
//   clubtrain/<org>/<session>.json   one session with its participants: { id, org, title, date, time, place, lat, lon, url,
//                                    deadline, note, by, byName, created, updated, people: [{ id, name, club, note, uid, kh,
//                                    org, at }] }; custom metadata d (its day), b (who added it), u (the accounts among its
//                                    participants: "12,45", or "*" when too many to list), so that a list is one R2 list
//   clubtrain-code/<org>.json        { code }: the code of the club's link, which opens its sessions to anyone holding it
// A change reads the session, changes it and writes it back only if nobody wrote meanwhile (R2's etag), a few tries: two
// people adding their names at the same moment both stay. A participant is an account's (`uid`), a visitor's (`kh`, the
// SHA-256 of a key that visitor's browser keeps) or one an organiser added (`org`); never served: uid, kh.
import { nowIso, parisToday } from "./api.js";
import { sha256hex } from "../_middleware.js";

export const PREFIX = "clubtrain/";
const CODES = "clubtrain-code/";
export const KEEP_DAYS = 400;          // a session is deleted this long after its day
export const MAX_PEOPLE = 300;         // participants a session
export const MAX_AHEAD = 80;           // sessions to come a club
const JSON_TYPE = { httpMetadata: { contentType: "application/json" } };
const ALPHA = "abcdefghjkmnpqrstuvwxyz23456789";

export const randomId = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => ALPHA[b % ALPHA.length]).join("");
export const keyOf = (org, id) => `${PREFIX}${Number(org)}/${id}.json`;
export const dayPlus = (day, n) => { const d = new Date(`${day}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const keyHash = async (key) => (/^[A-Za-z0-9_-]{16,64}$/.test(String(key || "")) ? sha256hex(`clubtrain|${key}`) : null);

const metaOf = (s) => {
  const uids = [...new Set((s.people || []).map((p) => p.uid).filter(Boolean))].join(",");
  return { d: s.date, b: String(s.by || 0), u: uids.length > 1200 ? "*" : uids };
};

/** The code of a club's link; made the first time with `create`, made anew with `renew`. */
export async function codeOf(env, org, { create = false, renew = false } = {}) {
  const key = `${CODES}${Number(org)}.json`;
  if (!renew) {
    const o = await env.BUCKET.get(key);
    const c = o ? (await o.json().catch(() => null))?.code : null;
    if (c || !create) return c || null;
  }
  const code = randomId(12);
  await env.BUCKET.put(key, JSON.stringify({ code, at: nowIso() }), JSON_TYPE);
  return code;
}
/** Does this code open the club's sessions? */
export async function codeOpens(env, org, code) {
  if (!/^[a-z2-9]{8,20}$/.test(String(code || ""))) return false;
  const c = await codeOf(env, org);
  return !!c && c === code;
}

/** A club's sessions from `from` (a day) on, by day then time; those past their keeping time are deleted on the way. */
export async function listSessions(env, org, from) {
  const gone = dayPlus(parisToday(), -KEEP_DAYS), keys = [], old = [];
  let cursor;
  do {
    const r = await env.BUCKET.list({ prefix: `${PREFIX}${Number(org)}/`, cursor, limit: 1000, include: ["customMetadata"] });
    for (const o of r.objects) {
      const d = o.customMetadata?.d || "";
      if (d && d < gone) old.push(o.key); else if (!d || d >= from) keys.push(o.key);
    }
    cursor = r.truncated ? r.cursor : undefined;
  } while (cursor);
  if (old.length) await env.BUCKET.delete(old.slice(0, 1000)).catch(() => {});
  const out = (await Promise.all(keys.map(async (k) => { const o = await env.BUCKET.get(k); return o ? o.json().catch(() => null) : null; })))
    .filter((s) => s && s.date >= from);
  return out.sort((a, b) => (a.date + (a.time || "99")).localeCompare(b.date + (b.time || "99")) || String(a.created).localeCompare(String(b.created)));
}
/** How many sessions to come the club has (the list's metadata alone). */
export async function countAhead(env, org) {
  const today = parisToday();
  const r = await env.BUCKET.list({ prefix: `${PREFIX}${Number(org)}/`, limit: 1000, include: ["customMetadata"] });
  return r.objects.filter((o) => (o.customMetadata?.d || "") >= today).length;
}

export async function getSession(env, org, id) {
  if (!/^[a-z2-9]{6,16}$/.test(String(id || ""))) return null;
  const o = await env.BUCKET.get(keyOf(org, id));
  return o ? o.json().catch(() => null) : null;
}
export async function putSession(env, s) {
  await env.BUCKET.put(keyOf(s.org, s.id), JSON.stringify(s), { ...JSON_TYPE, customMetadata: metaOf(s) });
}
export const dropSession = (env, org, id) => env.BUCKET.delete(keyOf(org, id));

/**
 * Change a session in place: `fn(session)` changes it and returns what the caller wants, or { error } to give up. Written
 * back only when nobody wrote it meanwhile, else read and changed again.
 */
export async function mutate(env, org, id, fn) {
  if (!/^[a-z2-9]{6,16}$/.test(String(id || ""))) return { error: "not found" };
  const key = keyOf(org, id);
  for (let i = 0; i < 14; i++) {
    if (i) await new Promise((r) => setTimeout(r, 20 + Math.random() * 60 * i));     // others are writing: a moment, then again
    const o = await env.BUCKET.get(key);
    const s = o ? await o.json().catch(() => null) : null;
    if (!s) return { error: "not found" };
    s.people = Array.isArray(s.people) ? s.people : [];
    const out = await fn(s);
    if (out?.error) return out;
    const put = await env.BUCKET.put(key, JSON.stringify(s), { ...JSON_TYPE, customMetadata: metaOf(s), onlyIf: { etagMatches: o.etag } });
    if (put) return out || {};
  }
  return { error: "busy" };
}

/** A session as the page gets it: no account number, no key; `mine` on the names the asker added (an organiser takes any back). */
export function view(s, { uid = 0, kh = null } = {}) {
  return { id: s.id, access: s.access || "clubcode", title: s.title, date: s.date, time: s.time || "", place: s.place || "", lat: s.lat ?? null, lon: s.lon ?? null,
    url: s.url || "", deadline: s.deadline || "", note: s.note || "", byName: s.byName || "", updated: s.updated || s.created,
    people: (s.people || []).map((p) => ({ id: p.id, name: p.name, club: p.club || "", note: p.note || "", at: p.at, org: !!p.org,
      mine: (!!uid && p.uid === uid && !p.org) || (!!kh && p.kh === kh) })) };
}

/** An account deleted: its names leave every session, the sessions it added stay the club's, without its name. */
export async function forgetUser(env, uid) {
  if (!env.BUCKET) return;
  let cursor;
  do {
    const r = await env.BUCKET.list({ prefix: PREFIX, cursor, limit: 1000, include: ["customMetadata"] });
    for (const o of r.objects) {
      const m = o.customMetadata || {};
      const among = m.u === "*" || String(m.u || "").split(",").includes(String(uid));
      if (!among && m.b !== String(uid)) continue;
      const [, org, file] = o.key.split("/");
      await mutate(env, org, String(file || "").replace(/\.json$/, ""), (s) => {
        s.people = s.people.filter((p) => p.uid !== uid || p.org);
        for (const p of s.people) if (p.uid === uid) p.uid = 0;
        if (s.by === uid) { s.by = 0; s.byName = ""; }
        return {};
      }).catch(() => {});
    }
    cursor = r.truncated ? r.cursor : undefined;
  } while (cursor);
}
