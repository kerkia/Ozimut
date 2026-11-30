// /api/trainings — a club's training sessions and who is coming (owner, 2026-11-30: in the place of the Framadate polls the
// clubs pass round; the Coach page « Entraînements », pages/clubtrain.js; storage: _lib/trainings.js, R2 only).
//   GET    /api/trainings                        (an account) its clubs: { clubs: [{ id, name, kind, organise }], me: { name, club } }
//   GET    /api/trainings/<org>[?past=1]         the club's sessions to come (with past=1, the last 60 days' too) that the asker
//                                                may see, with their participants: { club, rights, sessions, code? }. Each
//                                                session says who it is open to (`access`, as a map analysis): « clubcode »
//                                                the club's members and anyone holding the code of the club's link (header
//                                                X-Training-Code), « club » its members only, « code » the code's holders
//                                                only, « public » everyone; a visitor without an account too (the gate's
//                                                GUEST, with the guest pass)
//   POST   /api/trainings/<org>                  adds a session (organisers) → { session }
//   PUT    /api/trainings/<org>/<session>        changes it (organisers)
//   DELETE /api/trainings/<org>/<session>        deletes it with its participants (organisers)
//   POST   /api/trainings/<org>/code             a new code: the link handed out before stops working (organisers) → { code }
//   POST   /api/trainings/<org>/<session>/join   { name, club, note } adds a name: a member, or anyone with the code — a visitor
//                                                with the key its browser keeps (header X-Training-Key), which alone takes the
//                                                name back; { as: "org" } an organiser adding someone else
//   POST   /api/trainings/<org>/<session>/leave  { pid } takes a name back: one's own, an organiser anyone's
// Organisers: the club's managers and organisers (_lib/orgs.js `can … "organise"`), every member where the club's settings let
// its members create its events (events_by « members »), the administrators. join and leave are public in the gate
// (_middleware.js): a visitor's guest pass, the code and the limits are checked here. A deadline is words, never enforced.
import { allow, clientIp, currentUser, isAdmin, json, nowIso, parisToday, readBody } from "../../_lib/api.js";
import { inForce, orgById, orgsOf, ready, rightsOf, rolesOf, settingsOf } from "../../_lib/orgs.js";
import { memberships } from "../../_lib/countries.js";
import { guestPass, nameKey } from "../../_middleware.js";
import * as T from "../../_lib/trainings.js";

const PAST_DAYS = 60, AHEAD_DAYS = 400;
// who a session is open to, as a map analysis: the club's members, the holders of the code (members too need the link), both,
// or everyone (every account, and a visitor without one)
const ACCESS = ["clubcode", "club", "code", "public"];
const sees = (s, may) => {
  const a = ACCESS.includes(s.access) ? s.access : "clubcode";
  return may.organise || a === "public" || (may.member && (a === "club" || a === "clubcode")) || (may.code && (a === "code" || a === "clubcode"));
};
const text = (v, max) => String(v ?? "").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, " ").replace(/[ \t]+/g, " ").trim().slice(0, max);
const line = (v, max) => text(v, max).replace(/\s+/g, " ").trim();
const isDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || "")) && !Number.isNaN(Date.parse(`${d}T12:00:00Z`))
  && new Date(`${d}T12:00:00Z`).toISOString().slice(0, 10) === d;

/** An https link (a map's page), no spaces, no credentials; "" for none, null when it is not one. */
function cleanUrl(s) {
  const v = String(s || "").trim();
  if (!v) return "";
  if (v.length > 600 || /\s/.test(v)) return null;
  try {
    const u = new URL(v);
    return u.protocol === "https:" && !u.username && !u.password && u.hostname.includes(".") ? u.href : null;
  } catch (e) { return null; }
}

/** A session's fields as sent, checked: { fields } or { error }. `was`: the session changed (its day may stay in the past). */
function fieldsOf(b, was) {
  const title = line(b.title, 120);
  if (title.length < 2) return { error: "title" };
  const date = String(b.date || "");
  const today = parisToday();
  if (!isDay(date) || date > T.dayPlus(today, AHEAD_DAYS) || (date < T.dayPlus(today, -1) && date !== was?.date)) return { error: "date" };
  const time = String(b.time || "").trim();
  if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return { error: "time" };
  let lat = null, lon = null;
  if (b.lat !== null && b.lat !== undefined && b.lat !== "" && b.lon !== null && b.lon !== undefined && b.lon !== "") {
    lat = Number(b.lat); lon = Number(b.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return { error: "gps" };
    lat = Math.round(lat * 1e6) / 1e6; lon = Math.round(lon * 1e6) / 1e6;
  }
  const url = cleanUrl(b.url);
  if (url === null) return { error: "url" };
  const access = ACCESS.includes(b.access) ? b.access : was?.access || "clubcode";
  return { fields: { access, title, date, time, place: line(b.place, 160), lat, lon, url, deadline: line(b.deadline, 120), note: text(b.note, 1500) } };
}

/** What the asker is to the club: { member, organise, code } — `code`: holds the code of the club's link. */
async function access(env, request, user, org) {
  let member = false, organise = false;
  if (user) {
    const r = rightsOf(await rolesOf(env, user.id, org.id).catch(() => null));
    member = !!r.member;
    organise = isAdmin(env, user) || !!r.organise || (member && (await settingsOf(env, org.id)).events_by === "members");
  }
  return { member, organise, code: await T.codeOpens(env, org.id, request.headers.get("X-Training-Code")) };
}

export async function onRequest(ctx) {
  const { request, env, params } = ctx;
  if (!env.DB || !env.BUCKET) return json({ error: "server not configured" }, 500);
  if (!(await ready(env))) return json({ error: "not ready" }, 503);
  const parts = [].concat(params.path || []).map(String).filter(Boolean);
  const method = request.method;
  const user = await currentUser(request, env);
  const write = !["GET", "HEAD"].includes(method);
  if (write && user?.demo_until) return json({ error: "demo" }, 403);

  // ---- the account's clubs ---------------------------------------------------------------------------------------------
  if (!parts.length) {
    if (method !== "GET") return json({ error: "method" }, 405);
    if (!user) return json({ error: "login required" }, 401);
    const rows = (await orgsOf(env, user.id)).filter((m) => inForce(m));
    const clubs = [];
    for (const m of rows) {
      const r = rightsOf(m);
      clubs.push({ id: m.org.id, name: m.org.name, kind: m.org.kind,
        organise: isAdmin(env, user) || r.organise || (await settingsOf(env, m.org.id)).events_by === "members" });
    }
    let club = rows.find((m) => m.org.kind === "club")?.org.name || "";
    if (!club) { try { club = (await memberships(env, user.id)).find((c) => c.status === "ok" && c.club)?.club || ""; } catch (e) { /* none */ } }
    return json({ clubs, me: { name: user.display_name || "", club } });
  }

  const org = /^\d{1,9}$/.test(parts[0]) ? await orgById(env, Number(parts[0])) : null;
  if (!org) return json({ error: "not found" }, 404);
  // a visitor without an account: the guest pass, as for every public read (join and leave do not pass the gate's check)
  if (!user && !(await guestPass(request, env))) return json({ error: "guest" }, 401);
  const may = await access(env, request, user, org);
  const kh = user ? null : await T.keyHash(request.headers.get("X-Training-Key"));
  const who = { uid: user?.id || 0, kh, organise: may.organise };

  // ---- the club's sessions ---------------------------------------------------------------------------------------------
  if (parts.length === 1) {
    if (method === "GET") {
      const today = parisToday();
      const past = new URL(request.url).searchParams.get("past") === "1";
      const sessions = await T.listSessions(env, org.id, past ? T.dayPlus(today, -PAST_DAYS) : today);
      return json({ club: { id: org.id, name: org.name, kind: org.kind }, rights: { member: may.member, organise: may.organise, code: may.code }, today,
        sessions: sessions.filter((s) => sees(s, may)).map((s) => T.view(s, who)), ...(may.organise ? { code: await T.codeOf(env, org.id, { create: true }) } : {}) });
    }
    if (method === "POST") {
      if (!may.organise) return json({ error: "forbidden" }, 403);
      if (!(await allow(env, `ct:new:${user.id}`, 60, 86400))) return json({ error: "rate" }, 429);
      const f = fieldsOf((await readBody(request)) || {});
      if (f.error) return json({ error: f.error }, 400);
      if (await T.countAhead(env, org.id) >= T.MAX_AHEAD) return json({ error: "too many" }, 400);
      const s = { id: T.randomId(10), org: org.id, ...f.fields, by: user.id, byName: user.display_name || "", created: nowIso(), updated: nowIso(), people: [] };
      await T.putSession(env, s);
      return json({ session: T.view(s, who) });
    }
    return json({ error: "method" }, 405);
  }

  // ---- the code of the club's link, made anew --------------------------------------------------------------------------
  if (parts.length === 2 && parts[1] === "code") {
    if (method !== "POST") return json({ error: "method" }, 405);
    if (!may.organise) return json({ error: "forbidden" }, 403);
    if (!(await allow(env, `ct:code:${user.id}`, 10, 86400))) return json({ error: "rate" }, 429);
    return json({ code: await T.codeOf(env, org.id, { renew: true }) });
  }

  const sid = parts[1];
  // ---- one session -----------------------------------------------------------------------------------------------------
  if (parts.length === 2) {
    if (!may.organise) return json({ error: "forbidden" }, 403);
    if (method === "PUT") {
      const b = (await readBody(request)) || {};
      const out = await T.mutate(env, org.id, sid, (s) => {
        const f = fieldsOf(b, s);
        if (f.error) return f;
        Object.assign(s, f.fields, { updated: nowIso() });
        return { session: T.view(s, who) };
      });
      return json(out, out.error ? (out.error === "not found" ? 404 : out.error === "busy" ? 409 : 400) : 200);
    }
    if (method === "DELETE") {
      if (!(await T.getSession(env, org.id, sid))) return json({ error: "not found" }, 404);
      await T.dropSession(env, org.id, sid);
      return json({ ok: true });
    }
    return json({ error: "method" }, 405);
  }

  // ---- a name added, a name taken back ---------------------------------------------------------------------------------
  if (parts.length === 3 && method === "POST" && (parts[2] === "join" || parts[2] === "leave")) {
    const b = (await readBody(request)) || {};
    const limit = user ? await allow(env, `ct:j:${user.id}`, 200, 3600) : await allow(env, `ct:jv:${clientIp(request)}`, 120, 3600);
    if (!limit) return json({ error: "rate" }, 429);
    if (parts[2] === "join") {
      const asOrg = b.as === "org" && may.organise;
      const name = line(b.name, 64), club = line(b.club, 80), note = line(b.note, 160);
      if (name.length < 2) return json({ error: "name" }, 400);
      if (!user && !kh) return json({ error: "key" }, 400);
      const same = `${nameKey(name)}|${nameKey(club)}`;
      const out = await T.mutate(env, org.id, sid, (s) => {
        if (!sees(s, may)) return { error: "forbidden" };
        if (s.date < parisToday() && !may.organise) return { error: "past" };
        if (s.people.length >= T.MAX_PEOPLE) return { error: "full" };
        if (s.people.some((p) => `${nameKey(p.name)}|${nameKey(p.club)}` === same)) return { error: "already" };
        s.people.push({ id: T.randomId(8), name, club, note, uid: user?.id || 0, kh: user ? null : kh, org: asOrg, at: nowIso() });
        return { session: T.view(s, who) };
      });
      return json(out, out.error ? (out.error === "not found" ? 404 : out.error === "forbidden" ? 403 : out.error === "already" || out.error === "busy" ? 409 : 400) : 200);
    }
    const pid = String(b.pid || "");
    const out = await T.mutate(env, org.id, sid, (s) => {
      const p = sees(s, may) ? s.people.find((x) => x.id === pid) : null;
      if (!p) return { error: "not found" };
      const own = (user && p.uid === user.id && !p.org) || (!!kh && p.kh === kh);
      if (!may.organise && !own) return { error: "forbidden" };
      s.people = s.people.filter((x) => x !== p);
      return { session: T.view(s, who) };
    });
    return json(out, out.error ? (out.error === "not found" ? 404 : out.error === "forbidden" ? 403 : 409) : 200);
  }
  return json({ error: "not found" }, 404);
}
