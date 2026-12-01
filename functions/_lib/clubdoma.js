// Members' maps on a club's website (owner, 2026-12-01: « a DOMA-like block to show members' maps, for members who wish to share,
// of course »; docs/sites/design.md « Members' maps (DOMA) »). A map of one's « Mes cartes » is shared with one of one's clubs only
// by its owner, map by map (or a selection), withdrawn at any time. No D1 migration:
//   - the viewer is « Mes cartes »' own shared-map page: each share is a mymap_links row whose map_id is « club:<org>:<map> » (one
//     per map and club; scopeOf in api/mymaps reads it as that one map), its token the address #/mes-cartes?partage=<token>, with or
//     without the routes (`traces`) as any link;
//   - R2 clubdoma/<org>/<owner uid>-<map>.json = { v, org, uid, map, token, traces, scope: "members"|"public", runner, short, at,
//     title, day, place, country, region, discipline? } (a summary at the time of sharing; the listing reads the map's current title,
//     date and place from D1), custom metadata { t: token, s: scope, u: uid, m: map }.
// Withdrawn = the link row deleted (the shared-map page and the site's thumbnail stop at once) and the R2 record deleted. A share whose
// link row is gone, whose map is gone, or whose owner is no longer a member in force of the club is never listed nor served.
// The owner's name on the site: first name and last name, or « Prénom N. » for a minor (users.child, or birth_year under 18 years ago)
// or when the owner asks for it (`short`).

import { nowIso, parisToday } from "./api.js";
import { randomBytes } from "./crypto.js";
import { orgsOf, inForce } from "./orgs.js";
import { key as mmKey } from "./mymaps.js";

export const SCOPES = ["members", "public"];
const ALPHA = "abcdefghijkmnpqrstuvwxyz23456789";
const newToken = () => Array.from(randomBytes(20), (b) => ALPHA[b % 32]).join("");
const ID = /^[a-z2-9]{8,40}$/;
export const TOKEN = ID;
const linkId = (org, map) => `club:${Number(org)}:${map}`;
const recKey = (org, uid, map) => `clubdoma/${Number(org)}/${Number(uid)}-${map}.json`;
const arr = (x) => (Array.isArray(x) ? x : []);
const chunks = (list, n = 90) => { const out = []; for (let i = 0; i < list.length; i += n) out.push(list.slice(i, i + n)); return out; };

/** Is the account a minor (a child account, or a declared birth year under 18 years ago)? */
export function isMinor(u) {
  if (!u) return false;
  if (Number(u.child) === 1) return true;
  const y = Number(u.birth_year);
  return Number.isInteger(y) && y > 1900 && Number(parisToday().slice(0, 4)) - y < 18;
}
/** The owner's name as a club site shows it: « Prénom Nom », or « Prénom N. » for a minor or when asked. */
export function runnerName(u, short = false) {
  const first = String(u?.first_name || "").trim(), last = String(u?.last_name || "").trim();
  if (!first && !last) return String(u?.display_name || "").trim();
  if (short || isMinor(u)) return last ? `${first} ${last.charAt(0).toUpperCase()}.`.trim() : first;
  return `${first} ${last}`.trim();
}
/** A discipline from a map's name, when it says one (« Sprint de … », « VTT-O … »). */
export function disciplineOf(title) {
  const s = String(title || "");
  if (/\bsprint\b/i.test(s)) return "Spr";
  if (/\b(vtt|mtb)/i.test(s)) return "VTT";
  if (/\bski\b/i.test(s)) return "Ski";
  return "";
}

/** The clubs one may share with: the orgs one is a member of, in force. -> [{ id, name, kind }] */
export async function clubsFor(env, uid) {
  try { return (await orgsOf(env, uid)).filter((m) => inForce(m)).map((m) => ({ id: m.org.id, name: m.org.name, kind: m.org.kind })); }
  catch (e) { return []; }                                // migration 0030 not applied: no club
}

/** One's shares with clubs: [{ map, org, token, traces, scope, short, at }]. */
export async function sharesOf(env, uid) {
  const { results } = await env.DB.prepare("SELECT token, map_id, traces FROM mymap_links WHERE user_id = ? AND map_id LIKE 'club:%'").bind(uid).all();
  const byOrg = new Map();
  for (const r of results || []) {
    const m = /^club:(\d+):([a-z2-9]+)$/.exec(String(r.map_id || ""));
    if (!m) continue;
    if (!byOrg.has(m[1])) byOrg.set(m[1], []);
    byOrg.get(m[1]).push({ map: m[2], org: Number(m[1]), token: r.token, traces: r.traces !== 0 });
  }
  const out = [];
  for (const [org, list] of byOrg) {
    const meta = new Map();
    const listed = await env.BUCKET.list({ prefix: `clubdoma/${org}/${Number(uid)}-`, include: ["customMetadata"] });
    for (const o of listed.objects) meta.set(o.customMetadata?.m || "", o.customMetadata || {});
    for (const x of list) {
      const mm = meta.get(x.map) || {};
      out.push({ ...x, scope: SCOPES.includes(mm.s) ? mm.s : "members", short: mm.sh === "1", at: mm.at || "" });
    }
  }
  return out;
}

/**
 * Share maps with a club, or change a share (scope, routes, short name). `user` the owner's account row. -> { shared, refused }
 * Refused: a map not one's own, a club one is not a member of (403 by the caller).
 */
export async function share(env, user, { maps, org, traces = true, scope = "members", short = false }) {
  org = Number(org);
  const clubs = await clubsFor(env, user.id);
  if (!clubs.some((c) => c.id === org)) return { error: "club" };
  scope = SCOPES.includes(scope) ? scope : "members";
  const ids = [...new Set(arr(maps).map(String))].filter((x) => ID.test(x)).slice(0, 500);
  let shared = 0;
  for (const part of chunks(ids)) {
    const { results } = await env.DB.prepare(`SELECT * FROM mymaps WHERE user_id = ? AND id IN (${part.map(() => "?").join(",")})`).bind(user.id, ...part).all();
    for (const m of results || []) {
      const mid = linkId(org, m.id);
      let row = await env.DB.prepare("SELECT token FROM mymap_links WHERE user_id = ? AND map_id = ?").bind(user.id, mid).first();
      if (row) await env.DB.prepare("UPDATE mymap_links SET traces = ? WHERE token = ?").bind(traces ? 1 : 0, row.token).run();
      else {
        row = { token: newToken() };
        await env.DB.prepare("INSERT INTO mymap_links (token, user_id, map_id, traces, created_at) VALUES (?, ?, ?, ?, ?)")
          .bind(row.token, user.id, mid, traces ? 1 : 0, nowIso()).run();
      }
      const at = nowIso(), disc = disciplineOf(m.title);
      const rec = { v: 1, org, uid: user.id, map: m.id, token: row.token, traces: !!traces, scope, short: !!short, runner: runnerName(user, short), at,
        title: m.title || "", day: m.day || "", place: m.place || "", country: m.country || "", region: m.region || "", ...(disc ? { discipline: disc } : {}) };
      await env.BUCKET.put(recKey(org, user.id, m.id), JSON.stringify(rec), { httpMetadata: { contentType: "application/json" },
        customMetadata: { t: row.token, s: scope, u: String(user.id), m: m.id, at, ...(short ? { sh: "1" } : {}) } });
      shared++;
    }
  }
  return { shared };
}

/** Withdraw shares: maps (every club when `org` is null), at once. -> number withdrawn */
export async function unshare(env, uid, { maps, org = null }) {
  const ids = [...new Set(arr(maps).map(String))].filter((x) => ID.test(x));
  let n = 0;
  for (const id of ids) {
    const { results } = await env.DB.prepare(org == null ? "SELECT token, map_id FROM mymap_links WHERE user_id = ? AND map_id LIKE ?"
      : "SELECT token, map_id FROM mymap_links WHERE user_id = ? AND map_id = ?").bind(uid, org == null ? `club:%:${id}` : linkId(org, id)).all();
    for (const r of results || []) {
      const m = /^club:(\d+):/.exec(r.map_id);
      await env.DB.prepare("DELETE FROM mymap_links WHERE token = ?").bind(r.token).run();
      if (m) await env.BUCKET.delete(recKey(m[1], uid, id));
      n++;
    }
  }
  return n;
}

/** Every share of an account's (account deletion): the R2 records (its link rows go with the account's other links). */
export async function forgetUser(env, uid) {
  try {
    const { results } = await env.DB.prepare("SELECT map_id FROM mymap_links WHERE user_id = ? AND map_id LIKE 'club:%'").bind(uid).all();
    for (const r of results || []) {
      const m = /^club:(\d+):([a-z2-9]+)$/.exec(String(r.map_id || ""));
      if (m) await env.BUCKET.delete(recKey(m[1], uid, m[2]));
    }
  } catch (e) { /* nothing shared */ }
}

/** The members in force of an org: Set of user ids (null when the table is not there: no filter then). */
async function membersOf(env, org) {
  try {
    const { results } = await env.DB.prepare("SELECT user_id, state, until FROM org_members WHERE org_id = ?").bind(Number(org)).all();
    const today = parisToday();
    return new Set((results || []).filter((m) => m.state === "ok" && (!m.until || m.until >= today)).map((m) => Number(m.user_id)));
  } catch (e) { return null; }
}

/**
 * The club's shared maps as the « doma » block reads them (schema.LIVE.doma): the public ones, the members' ones too for a signed-in
 * member of the club. Newest first. -> [{ id, token, map, title, date, place, country, region, runner, runs, traces, scope, thumb, discipline? }]
 */
export async function listFor(env, org, { member = false } = {}) {
  org = Number(org);
  if (!org || !env.BUCKET || !env.DB) return [];
  const objs = [];
  let cursor;
  do {
    const r = await env.BUCKET.list({ prefix: `clubdoma/${org}/`, cursor, limit: 1000, include: ["customMetadata"] });
    objs.push(...r.objects);
    cursor = r.truncated ? r.cursor : undefined;
  } while (cursor && objs.length < 5000);
  const seen = objs.map((o) => o.customMetadata || {}).filter((m) => ID.test(m.t || "") && (member || m.s === "public"));
  if (!seen.length) return [];
  // the link still there (withdrawn = gone), the owner still a member, the map still there
  const links = new Map();
  for (const part of chunks(seen.map((m) => m.t))) {
    const { results } = await env.DB.prepare(`SELECT token, user_id, map_id, traces FROM mymap_links WHERE token IN (${part.map(() => "?").join(",")})`).bind(...part).all();
    for (const r of results || []) if (String(r.map_id) === linkId(org, String(r.map_id).split(":")[2])) links.set(r.token, r);
  }
  const members = await membersOf(env, org);
  const live = seen.filter((m) => links.has(m.t) && Number(links.get(m.t).user_id) === Number(m.u) && (!members || members.has(Number(m.u))));
  if (!live.length) return [];
  const maps = new Map(), runs = new Map();
  for (const part of chunks(live.map((m) => m.m))) {
    const q = part.map(() => "?").join(",");
    const { results } = await env.DB.prepare(`SELECT * FROM mymaps WHERE id IN (${q})`).bind(...part).all();
    for (const m of results || []) maps.set(m.id, m);
    const rr = await env.DB.prepare(`SELECT map_id, COUNT(*) AS n FROM mymap_runs WHERE map_id IN (${q}) GROUP BY map_id`).bind(...part).all();
    for (const r of rr.results || []) runs.set(r.map_id, Number(r.n) || 0);
  }
  const recs = await Promise.all(live.map(async (m) => {
    const map = maps.get(m.m);
    if (!map || Number(map.user_id) !== Number(m.u)) return null;
    const o = await env.BUCKET.get(recKey(org, m.u, m.m)).catch(() => null);
    const rec = o ? await o.json().catch(() => null) : null;
    if (!rec) return null;
    const traces = links.get(m.t).traces !== 0, disc = disciplineOf(map.title);
    return { id: `${m.u}-${m.m}`, token: m.t, map: m.m, title: map.title || rec.title || "", date: map.day || rec.day || "", place: map.place || rec.place || "",
      country: map.country || rec.country || "", region: map.region || rec.region || "", runner: rec.runner || "", runs: traces ? runs.get(m.m) || 0 : 0,
      traces, scope: SCOPES.includes(m.s) ? m.s : "members", thumb: true, ...(disc ? { discipline: disc } : {}) };
  }));
  return recs.filter(Boolean).sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")) || a.title.localeCompare(b.title));
}

/**
 * The thumbnail of a map shared with `org` under `token`, for the club's site: the R2 object (thumbnail, else the viewing copy) and
 * its scope, or null (not shared with this club, withdrawn, members only and `member` false, the owner gone from the club).
 * `member` may be a function, asked only when the share is the members'.
 */
export async function thumbFor(env, org, token, member = false) {
  org = Number(org);
  if (!org || !ID.test(String(token || "")) || !env.DB || !env.BUCKET) return null;
  const link = await env.DB.prepare("SELECT user_id, map_id FROM mymap_links WHERE token = ?").bind(token).first();
  const m = link && /^club:(\d+):([a-z2-9]+)$/.exec(String(link.map_id || ""));
  if (!m || Number(m[1]) !== org) return null;
  const uid = Number(link.user_id), map = m[2];
  const head = await env.BUCKET.head(recKey(org, uid, map));
  if (!head) return null;
  const scope = SCOPES.includes(head.customMetadata?.s) ? head.customMetadata.s : "members";
  if (scope !== "public" && !(typeof member === "function" ? await member() : member)) return null;
  const members = await membersOf(env, org);
  if (members && !members.has(uid)) return null;
  const obj = (await env.BUCKET.get(mmKey(uid, map, "thumb"))) || (await env.BUCKET.get(mmKey(uid, map, "view")));
  return obj ? { obj, scope } : null;
}
