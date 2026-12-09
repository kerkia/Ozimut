// /api/tracer — the course-setting events of « Organisation › Tracer », kept in R2 (bucket cn-state, binding BUCKET):
//   tracer-meta/<id>.json        the event's card: title, date, race, owner, team, encryption check (its summary also in
//                                the object's custom metadata, so the list is one R2 list)
//   tracer/<id>/event            the event itself (JSON, or ciphertext when the team encrypts it in the browser)
//   tracer/<id>/map              the map file as it came (PDF or image), never re-encoded
//   tracer/<id>/maps/<n>         the event's other maps (the advanced level: a course part on each), as they came
//   tracer/<id>/dem              the event's elevation model (tracer/relief.js; GET the team, PUT and DELETE those who edit)
//   tracer/<id>/v/<n>            saved versions (each with its author, time and note in the object's metadata)
//   tracer/<id>/comments         the team's comments (JSON or ciphertext)
//   tracer/<id>/field            the field statuses of the controls (set, checked, collected)
//   tracer/<id>/photo/<pid>      the field mode's photos of the controls
//   tracer/<id>/lock             who is editing (refreshed every minute; others open the event read-only)
// Courses are secret until the race (owner, 2026-10-15): only the event's team opens it — its creator and the people who
// joined it by an invitation link (owner, 2026-10-20: for everyone, FFCO licensees included; nobody is looked up by name,
// licence or e-mail): the owner or a setter makes a link for a role and passes it on as they like; whoever opens it signed
// in joins under their own account's name (a member { uid, lic?, name, role }; members added by licence before keep their
// place). « setter » edits, « controller » edits and comments, « viewer » reads and comments; not the
// administrators. A competition's event is created by a member of the race's organising club (_lib/club.js); a
// training event by any account. With encryption, the server never sees the courses: it stores bytes.
//
//   GET    /api/tracer                       one's events, one's club
//   POST   /api/tracer                       { kind: "race"|"training", title, date, race? (a<agenda id> or a race of
//                                            « Résultats ») } -> { id }
//   GET    /api/tracer/<id>                  the card and one's role
//   PUT    /api/tracer/<id>                  setters: { title?, date?, team?, encrypted?, mapPrivate? }
//                                            (mapPrivate, owner 2026-11-06: the map marked « Carte privée », left out of the
//                                            administrators' collection, _lib/maplib.js; also at the creation)
//   DELETE /api/tracer/<id>                  the owner: everything
//   GET|PUT /api/tracer/<id>/event           PUT: X-Base-Version (the version edited; 409 if another was saved since)
//   GET|PUT /api/tracer/<id>/map             PUT: the file (Content-Type, up to 80 MB)
//   GET|PUT|DELETE /api/tracer/<id>/maps/<n> another map of the event (n 1…20), as the map
//   GET    /api/tracer/<id>/versions         the list;  GET …/versions/<n> one;  POST …/versions (body, X-Note);
//                                            DELETE …/versions?below=<n> (the owner, after encrypting)
//   GET|PUT /api/tracer/<id>/comments, …/field
//   GET|PUT|DELETE /api/tracer/<id>/photo/<pid>   a control's photo (field mode; editors put and delete)
//   POST|DELETE /api/tracer/<id>/lock        take (or refresh) / release the editing lock
//   GET    /api/tracer/<id>/invites          owners and setters: the links still valid (no token: only its hash is kept)
//   POST   /api/tracer/<id>/invites          { role, days?, lent? } -> { token, n, expires }: a new link (7 days by default, 30 at
//                                            most); lent: the map lent to whoever joins by it (no print or export of the map)
//   DELETE /api/tracer/<id>/invites?n=…      revoke one
//   POST   /api/tracer/<id>/join             { token } -> { role, joined }: any signed-in account (but a demo one) joins the team
//   POST   /api/tracer/<id>/leave            a member leaves the team (not the owner; a club group's organisers stay its group's)
//   GET|PUT /api/tracer/<id>/thumb[?courses=&controls=]   the list's picture (owner, 2026-12-09: Compoz's list page), made by
//                                            the editor, with the number of courses and controls; never for an encrypted course
//                                            setting (the server would see the map and the courses: 409), dropped on encrypting
// A team may also hold club groups (docs/clubs/design.md §1, `orgGroups: [{ org, role: "organiser" }]`, set by PUT { orgGroups }
// by a member of that club): the club's organisers are setters, resolved at read time (_lib/orgs.js).
// A club's map (docs/clubs/design.md §2, _lib/orgmaps.js): POST and PUT take `orgMap: { org, map, version }` (null clears it),
// checked — the account may use that map in the Tracer, its use written down — and kept as the event's source; the event's map
// is then out of the administrators' collection (as « Carte privée »), and lent to every member of the team who may not
// download the club's file (GET's `lent`: no print or export of the map).
//
// Course setting is a module of its own since 2026-12-09 (owner, « Compoz »): the organisers never open a course setting. Its owner
// ties it to an event (PUT { event }), any event of Orga — the setters are often from another club —: at once when the owner is on
// the event's team, else « pending » until a member of that team accepts (POST …/tie { accept }), the tie's state in `tie`. The
// event's team then sees what the setters hand over (_lib/handover.js):
//   GET    /api/tracer?event=<id>                the event's team: the course settings tied to it, each with what was released
//   GET    /api/tracer/<id>/events               the owner: the events it may tie to (its teams', and its competition's)
//   POST   /api/tracer/<id>/tie                  the event's team: { accept: true | false } (refused: untied)
//   GET|PUT /api/tracer/<id>/handover            the setting team / owners and setters: { item, at (ISO, "now" or null), data, team }
//   PUT|DELETE /api/tracer/<id>/handover/print/<n>   a PDF for the print shop (owners and setters, 80 MB)
//   GET    /api/tracer/p/<token>                 no account: a print file by its signed, expiring link
// The map it is set on (owner, 2026-12-09: the hand-over from the map): a club map `orgMap` or a Cartographier document `cartoMap`
// { id, version }, followed version by version — GET …/mapsource says the version used and the newer ones, PUT { orgMap | cartoMap }
// takes another, PUT { frozen: true | false } freezes the version used for printing (409 « frozen » to a change meanwhile) —; a map
// a club granted to the course setting (api/orgmaps « request ») is used by its team; POST …/maperror { text, x, y (the map file's
// mm), lat, lon, photo } sends an error found on the ground to the map's mappers: the club map's notes, the Cartographier map's
// comments.

import { allow, isAdmin, json, readBody, withUser, nowIso } from "../../_lib/api.js";
import { showModule } from "../../_lib/modules.js";
import { newToken, randomBytes, sha256hex } from "../../_lib/crypto.js";
import { clubOf, findRace, orgCode } from "../../_lib/club.js";
import { isMember, ready as eventsReady, shortName } from "../../_lib/events.js";
import { cleanGroups, groupsText, inGroups, inGroupsIndexed, rightsIndex } from "../../_lib/orgs.js";
import { checkSource, mayDownload, recordUse, mapRow, notesOf, saveNotes, key as omKey } from "../../_lib/orgmaps.js";
import { ITEMS, loadHandover, saveHandover, printKey, printToken, readToken, eventView, pushTiming, released, mapEmbargoed } from "../../_lib/handover.js";

const META = "tracer-meta/", DATA = "tracer/";
const MAX_MAP = 80 * 1024 * 1024, MAX_EVENT = 12 * 1024 * 1024, MAX_SMALL = 4 * 1024 * 1024, MAX_PHOTO = 4 * 1024 * 1024, MAX_VERSIONS = 120;
const MAX_DEM = 6 * 1024 * 1024;
const ROLES = ["setter", "controller", "viewer"];
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const clean = (s, max) => String(s ?? "").replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const newId = () => Array.from(randomBytes(12), (b) => "abcdefghijkmnpqrstuvwxyz23456789"[b % 32]).join("");
const LOCK_MS = 150e3;

const summary = (m) => ({ id: m.id, kind: m.kind, title: m.title, date: m.date || "", race: m.race || "", event: m.event || "", eventName: m.event ? String(m.eventName || "").slice(0, 120) : "", orgClub: m.orgClub || "", owner: String(m.owner),
  ownerName: m.ownerName || "", tie: m.event ? m.tie || "ok" : "", team: m.team.filter((x) => x.lic).map((x) => x.lic).join(","),
  uids: m.team.filter((x) => x.uid).map((x) => x.uid).join(","), enc: m.encrypted ? "1" : "", priv: m.mapPrivate || m.orgMap ? "1" : "", updated: m.updated || "", version: String(m.version || 0),
  groups: groupsText(m.orgGroups), th: m.encrypted ? "" : m.thumb || "", nt: String(m.team.length), nc: m.encrypted ? "" : String(m.counts?.courses ?? ""),
  nk: m.encrypted ? "" : String(m.counts?.controls ?? ""), mn: String(m.map?.name || "").slice(0, 120), mf: m.orgMap ? "club" : m.cartoMap ? "carto" : m.map ? "file" : "",
  fz: m.mapFrozen ? "1" : "", by: String(m.updatedBy || "").slice(0, 80) });
async function loadMeta(env, id) {
  const o = await env.BUCKET.get(`${META}${id}.json`);
  if (!o) return null;
  try { return await o.json(); } catch (e) { return null; }
}
async function saveMeta(env, meta) {
  await env.BUCKET.put(`${META}${meta.id}.json`, JSON.stringify(meta), { httpMetadata: { contentType: "application/json" }, customMetadata: summary(meta) });
}
async function listAll(env, prefix, include = true) {
  const out = [];
  let cursor;
  do {
    const r = await env.BUCKET.list({ prefix, cursor, include: include ? ["customMetadata"] : undefined, limit: 1000 });
    out.push(...r.objects);
    cursor = r.truncated ? r.cursor : undefined;
  } while (cursor);
  return out;
}
/** One's role on an event: "owner", "setter", "controller", "viewer", or null. */
function roleOf(meta, user) {
  if (meta.owner === user.id) return "owner";
  const m = meta.team.find((x) => (x.uid && Number(x.uid) === user.id) || (x.lic && user.licence && String(x.lic) === String(user.licence)));
  return m ? m.role : null;
}
const canEdit = (r) => r === "owner" || r === "setter" || r === "controller";
const MAX_INVITES = 20, INVITE_DAYS = 7;
/** An event's invitation links: [{ n, h (sha-256 of the token), role, by, created, expires }], the expired ones dropped. */
async function loadInvites(env, base) {
  const o = await env.BUCKET.get(`${base}invites`);
  const list = o ? await o.json().catch(() => []) : [];
  return (Array.isArray(list) ? list : []).filter((x) => x.expires > Date.now());
}
const saveInvites = (env, base, list) => env.BUCKET.put(`${base}invites`, JSON.stringify(list), { httpMetadata: { contentType: "application/json" } });
function rawResponse(o, type = "application/octet-stream") {
  return new Response(o.body, { headers: { "Content-Type": o.httpMetadata?.contentType || type, "Cache-Control": "no-store",
    "X-Version": o.customMetadata?.version || "", "X-Updated": o.customMetadata?.updated || "", "X-Updated-By": o.customMetadata?.by || "" } });
}
async function putRaw(env, request, key, max, meta = {}) {
  const size = Number(request.headers.get("Content-Length") || 0);
  if (!size) return json({ error: "empty" }, 400);
  if (size > max) return json({ error: "too big" }, 413);
  const type = (request.headers.get("Content-Type") || "application/octet-stream").split(";")[0].trim();
  await env.BUCKET.put(key, request.body, { httpMetadata: { contentType: type }, customMetadata: meta });
  return null;
}

// a print file by its link (no account: the print shop), before the session's check
export const onRequest = async (ctx) => {
  const parts = [].concat(ctx.params.path || []).map(String).filter(Boolean);
  if (parts[0] === "p" && ctx.request.method === "GET") return printLink(ctx.env, parts[1]);
  return inner(ctx);
};
async function printLink(env, token) {
  const tk = env.BUCKET && env.SESSION_SECRET ? await readToken(env, token) : null;
  if (!tk) return json({ error: "link" }, 410);
  const h = await loadHandover(env, tk.id), f = (h.items.print?.data?.files || []).find((x) => x.n === tk.n);
  const o = f && released(h.items.print) ? await env.BUCKET.get(printKey(tk.id, tk.n)) : null;
  if (!o) return json({ error: "link" }, 410);
  return new Response(o.body, { headers: { "Content-Type": "application/pdf", "Cache-Control": "private, no-store",
    "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(f.name)}` } });
}
const inner = withUser(async (ctx, user) => {
  const { request, env, params } = ctx;
  if (!env.BUCKET) return json({ error: "storage not configured" }, 500);
  const parts = [].concat(params.path || []).map(String).filter(Boolean);
  const method = request.method;
  let clubMemo, groupMemo;
  const lazyClub = async () => (clubMemo === undefined ? (clubMemo = await clubOf(env, request, user.licence)) : clubMemo);
  // the account's rights in its clubs, for the teams' club groups (_lib/orgs.js), read once
  const lazyRights = async () => (groupMemo === undefined ? (groupMemo = await rightsIndex(env, user)) : groupMemo);

  /** An event of Orga (functions/api/events) the account is on the team of (an administrator: any), or null. */
  const orgaEvent = async (eid) => {
    if (!/^[a-z0-9]{6,20}$/.test(String(eid || "")) || !(await eventsReady(env))) return null;
    const ev = await env.DB.prepare("SELECT * FROM events WHERE id = ? AND status = 'active'").bind(eid).first();
    return ev && (isAdmin(env, user) || (await isMember(env, ev.id, user.id))) ? ev : null;
  };

  if (!parts.length) {
    // the course setting of an event of Orga (« Orga », its « Tracé » tab; owner, 2026-11-12): to the event's team, which
    // course-setting events belong to it (by the event's id, or its competition), who set them and whether one may open them —
    // the courses stay the setting team's (a controller from another club, the setters; not the timekeeper or the booking desk)
    // since 2026-12-09 (Compoz): only the course settings their owners tied to the event, and of each what its setters handed over
    const forEvent = new URL(request.url).searchParams.get("event");
    if (method === "GET" && forEvent) {
      const ev = await orgaEvent(forEvent);
      if (!ev) return json({ error: "forbidden" }, 403);
      const out = [];
      for (const o of await listAll(env, META)) {
        const c = o.customMetadata || {};
        if (c.event !== ev.id) continue;
        const m = await loadMeta(env, c.id);
        if (!m) continue;
        // the name as FFCO writes it, « SURNAME First »: the first name is its last word
        const words = String(m.ownerName || "").trim().split(/\s+/), first = words.pop() || "", rest = words;
        out.push({ id: m.id, kind: m.kind, title: m.title, date: m.date, encrypted: !!m.encrypted, tie: m.tie || "ok", tieAt: m.tieAt || "",
          by: shortName({ display_name: m.ownerName, first_name: first, last_name: rest.join(" ") }), team: m.team.length + 1,
          ...(m.tie === "pending" ? {} : await eventView(env, m, ev)) });
      }
      return json({ events: out });
    }
    if (method === "GET") {
      const out = [];
      for (const o of await listAll(env, META)) {
        const m = o.customMetadata || {};
        // (by licence or by account; no licence matches no team member: "".split gives [""])
        const mine = Number(m.owner) === user.id, member = (!!user.licence && (m.team || "").split(",").includes(String(user.licence)))
          || (m.uids || "").split(",").includes(String(user.id)) || (!!m.groups && inGroupsIndexed(await lazyRights(), m.groups));
        if (!mine && !member) continue;
        out.push({ id: m.id, kind: m.kind, title: m.title, date: m.date, race: m.race, event: m.event || "", eventName: m.eventName || "", tie: m.tie || "", ownerName: m.ownerName, mine, encrypted: !!m.enc, updated: m.updated,
          thumb: m.th || "", team: (Number(m.nt) || 0) + 1, courses: m.nc === "" || m.nc == null ? null : Number(m.nc), controls: m.nk === "" || m.nk == null ? null : Number(m.nk),
          mapName: m.mn || "", mapFrom: m.mf || "", frozen: m.fz === "1", updatedBy: m.by || "" });
      }
      out.sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.updated || "").localeCompare(a.updated || ""));
      const url = new URL(request.url);
      const stats = url.searchParams.get("stats") && isAdmin(env, user)
        ? { events: (await listAll(env, META, false)).length, bytes: (await listAll(env, DATA, false)).reduce((s, o) => s + o.size, 0) } : null;
      // `clubs`: the French clubs whose competitions the account may set courses for as an organiser of the club (an org)
      const clubs = [];
      for (const [, R] of await lazyRights()) if (R.organise && R.code) clubs.push(R.code);
      return json({ events: out, club: await lazyClub(), clubs, stats });
    }
    if (method === "POST") {
      const b = await readBody(request);
      if (!b) return json({ error: "bad request" }, 400);
      if (!(await allow(env, `trcreate:${user.id}`, 30, 86400))) return json({ error: "too many" }, 429);
      // a name alone since 2026-12-09 (owner: a course setting starts before any event; its competition and day come from the event
      // its owner ties it to, PUT { event }); « race » with its competition still taken (an import naming its race)
      const kind = b.kind === "race" ? "race" : "training";
      // (made from an event of Orga until 2026-12-09; a course setting is tied to its event by its owner afterwards, PUT { event })
      const orga = null;
      const title = clean(b.title, 140), date = String(b.date || "");
      if (title.length < 3 || (date && !DAY.test(date))) return json({ error: "fields" }, 400);
      let race = "", orgClub = "";
      if (kind === "race") {
        race = clean(b.race, 60);
        const r = race ? await findRace(env, request, race) : null;
        if (!r) return json({ error: "race" }, 400);
        orgClub = orgCode(r.org) || "";
        // a competition: by any account since 2026-12-09 (owner: the setters are often from another club than the organisers';
        // what the event's organisers see of it is what its owner ties and hands over)
      }
      // a club's map: the account may use it here (its use written down)
      const club = b.orgMap ? await checkSource(env, user, b.orgMap, "tracer").catch(() => ({ ok: false })) : null;
      if (club && !club.ok) return json({ error: "orgmap" }, 403);
      const meta = { id: newId(), kind, title, date, race, orgClub, ...(orga ? { event: orga.id } : {}), owner: user.id, ownerName: user.display_name || "", ownerLic: String(user.licence || ""),
        team: [], encrypted: null, mapPrivate: !!b.mapPrivate || !!club, ...(club ? { orgMap: club.src } : {}), created: nowIso(), updated: nowIso(), version: 0, map: null };
      await saveMeta(env, meta);
      if (club) await recordUse(env, club.src, { tool: "tracer", ref: meta.id, title }, user);
      await showModule(env, user.id, "tracer");      // what the account starts here shows its module (_lib/modules.js; course setting's own since 2026-12-09)
      return json({ id: meta.id });
    }
    return json({ error: "method" }, 405);
  }

  const id = parts[0];
  if (!/^[a-z0-9]{8,16}$/.test(id)) return json({ error: "not found" }, 404);
  const meta = await loadMeta(env, id);
  if (!meta) return json({ error: "not found" }, 404);
  // a club group's organisers are setters (resolved at read time)
  const role = roleOf(meta, user) || ((await inGroups(env, user, meta.orgGroups)) ? "setter" : null);
  const sub = parts[1] || "";
  const base = `${DATA}${id}/`;
  // an invitation link: whoever opens it signed in joins with the link's role (one already in the team keeps theirs)
  if (sub === "join" && method === "POST") {
    if (!(await allow(env, `trjoin:${user.id}`, 30, 3600))) return json({ error: "too many" }, 429);
    const b = await readBody(request);
    const h = b?.token ? await sha256hex(String(b.token).slice(0, 100)) : "";
    const inv = (await loadInvites(env, base)).find((x) => x.h === h);
    if (!inv) return json({ error: "invite" }, 410);
    if (role) return json({ ok: true, role, joined: false });
    meta.team.push({ uid: user.id, ...(user.licence ? { lic: String(user.licence) } : {}), name: user.display_name || "", role: inv.role,
      ...(inv.lent ? { lent: true } : {}), joined: nowIso() });
    meta.updated = nowIso();
    await saveMeta(env, meta);
    await showModule(env, user.id, "tracer");        // invited to set courses: the course-setting module shows (_lib/modules.js)
    return json({ ok: true, role: inv.role, joined: true });
  }
  // the event's team answers a tie its owner asked for (accepted: the event sees what is handed over; refused: untied)
  /** The tied event's competition and day, taken over once the tie holds (its owner on the team, or accepted by the team); a tie
   *  undone gives back what the course setting had before (`beforeTie`). */
  const takeEvent = async (ev) => {
    if (!ev) return;
    if (!meta.beforeTie) meta.beforeTie = { kind: meta.kind, race: meta.race || "", date: meta.date || "", orgClub: meta.orgClub || "" };
    const race = ev.race_key ? await findRace(env, request, ev.race_key).catch(() => null) : null;
    Object.assign(meta, { kind: ev.race_key ? "race" : "training", race: ev.race_key || "", date: DAY.test(String(ev.date || "")) ? ev.date : meta.date || "", orgClub: race ? orgCode(race.org) || "" : "" });
  };
  const dropEvent = () => {
    if (meta.beforeTie) { Object.assign(meta, meta.beforeTie); delete meta.beforeTie; }
    delete meta.event; delete meta.eventName; delete meta.tie;
  };
  if (sub === "tie" && method === "POST") {
    const ev = meta.event ? await orgaEvent(meta.event) : null;
    if (!ev) return json({ error: "forbidden" }, 403);
    const b = (await readBody(request)) || {};
    if (b.accept) { meta.tie = "ok"; meta.tieBy = user.display_name || ""; meta.tieAt = nowIso(); await takeEvent(ev); }
    else dropEvent();
    meta.updated = nowIso();
    await saveMeta(env, meta);
    return json({ ok: true });
  }
  if (!role) return json({ error: "forbidden" }, 403);
  const setterRole = role === "owner" || role === "setter";

  // the list's picture (pages/tracer.js): the team's to read, its editors' to make; never an encrypted course setting's
  if (sub === "thumb") {
    if (method === "GET") {
      const o = meta.encrypted ? null : await env.BUCKET.get(`${base}thumb`);
      return o ? rawResponse(o, "image/webp", "private, max-age=604800") : json({ error: "not found" }, 404);
    }
    if (method === "PUT") {
      if (!canEdit(role)) return json({ error: "forbidden" }, 403);
      if (meta.encrypted) return json({ error: "encrypted" }, 409);
      if (!(await allow(env, `trthumb:${user.id}`, 400, 86400))) return json({ error: "too many" }, 429);
      const type = (request.headers.get("Content-Type") || "").split(";")[0].trim();
      if (!/^image\/(webp|jpeg|png)$/.test(type)) return json({ error: "type" }, 400);
      const err = await putRaw(env, request, `${base}thumb`, 600 * 1024);
      if (err) return err;
      const q = new URL(request.url).searchParams, n = (k) => (q.has(k) && Number.isFinite(Number(q.get(k))) ? Math.max(0, Math.min(9999, Number(q.get(k)) | 0)) : null);
      meta.thumb = nowIso();
      if (n("courses") != null) meta.counts = { courses: n("courses"), controls: n("controls") ?? 0 };
      await saveMeta(env, meta);
      return json({ ok: true, thumb: meta.thumb });
    }
    return json({ error: "method" }, 405);
  }
  // a member leaves (the owner deletes the course setting instead)
  if (sub === "leave" && method === "POST") {
    if (role === "owner") return json({ error: "owner" }, 409);
    const before = meta.team.length;
    meta.team = meta.team.filter((x) => !((x.uid && Number(x.uid) === user.id) || (x.lic && user.licence && String(x.lic) === String(user.licence))));
    if (meta.team.length === before) return json({ error: "group" }, 409);
    meta.updated = nowIso();
    await saveMeta(env, meta);
    return json({ ok: true });
  }

  // the events its owner may tie it to: those whose team the owner is on, and the one holding its competition (any event can also
  // be named by its id: the event's address, given by its organisers)
  if (sub === "events" && method === "GET") {
    if (role !== "owner") return json({ error: "forbidden" }, 403);
    if (!(await eventsReady(env))) return json({ events: [] });
    const { results } = await env.DB.prepare(`SELECT e.id, e.name, e.date, e.race_key, 1 AS mine FROM events e JOIN event_members m ON m.event_id = e.id
      WHERE m.user_id = ? AND e.status = 'active' ORDER BY e.date DESC LIMIT 200`).bind(user.id).all().catch(() => ({ results: [] }));
    const list = results.map((e) => ({ id: e.id, name: e.name, date: e.date, mine: true, race: e.race_key || "" }));
    if (meta.race && !list.some((e) => e.race === meta.race)) {
      const e = await env.DB.prepare("SELECT id, name, date, race_key FROM events WHERE race_key = ? AND status = 'active'").bind(meta.race).first().catch(() => null);
      if (e) list.unshift({ id: e.id, name: e.name, date: e.date, mine: false, race: e.race_key });
    }
    return json({ events: list, tied: meta.event ? { id: meta.event, name: meta.eventName || "", tie: meta.tie || "ok" } : null });
  }

  // what the setters hand over to the event (_lib/handover.js)
  if (sub === "handover") {
    const h = await loadHandover(env, id);
    if (parts[2] === "print") {
      const n = Number(parts[3]);
      if (!Number.isInteger(n) || n < 1 || n > 20) return json({ error: "not found" }, 404);
      if (method === "GET") { const o = await env.BUCKET.get(printKey(id, n)); return o ? rawResponse(o, "application/pdf") : json({ error: "not found" }, 404); }
      if (!setterRole) return json({ error: "forbidden" }, 403);
      const files = (h.items.print?.data?.files || []).filter((f) => f.n !== n);
      if (method === "PUT") {
        const err = await putRaw(env, request, printKey(id, n), MAX_MAP, { by: user.display_name || "" });
        if (err) return err;
        const name = clean(new URL(request.url).searchParams.get("name") || `print-${n}.pdf`, 120);
        files.push({ n, name, size: Number(request.headers.get("Content-Length") || 0) });
      } else if (method === "DELETE") await env.BUCKET.delete(printKey(id, n));
      else return json({ error: "method" }, 405);
      h.items.print = { ...(h.items.print || {}), data: { ...(h.items.print?.data || {}), files: files.sort((a, b) => a.n - b.n) } };
      await saveHandover(env, id, h);
      return json({ ok: true, handover: h });
    }
    if (method === "GET") {
      // the print shop's links (a fortnight), to the setters: valid once the print files are released
      const exp = Date.now() + 14 * 864e5;
      const links = setterRole ? await Promise.all((h.items.print?.data?.files || []).map(async (f) => ({ n: f.n, url: `api/tracer/p/${await printToken(env, id, f.n, exp)}` }))) : [];
      return json({ handover: h, links, tie: meta.event ? { id: meta.event, name: meta.eventName || "", tie: meta.tie || "ok" } : null, embargo: await mapEmbargoed(env, meta) });
    }
    if (method !== "PUT") return json({ error: "method" }, 405);
    if (!setterRole) return json({ error: "forbidden" }, 403);
    const b = (await readBody(request)) || {};
    if (!ITEMS.includes(b.item)) return json({ error: "item" }, 400);
    const at = b.at === "now" ? nowIso() : b.at && !Number.isNaN(Date.parse(b.at)) ? new Date(Date.parse(b.at)).toISOString() : null;
    const was = h.items[b.item] || {};
    const data = b.item === "print" ? { ...(was.data || {}), team: !!(b.team ?? was.data?.team) } : b.data !== undefined ? b.data : was.data;
    if (JSON.stringify(data || {}).length > 400 * 1024) return json({ error: "too big" }, 413);
    h.items[b.item] = { ...was, at, set: nowIso(), by: user.display_name || "", data, v: meta.version || 0 };
    if (!at && b.item !== "print") delete h.items[b.item];
    await saveHandover(env, id, h);
    // the timing released now: into the event's Chronoz log at once
    let chrono = null;
    if (b.item === "timing" && meta.event && meta.tie !== "pending" && released(h.items.timing)) {
      const ev = await env.DB.prepare("SELECT * FROM events WHERE id = ? AND status = 'active'").bind(meta.event).first().catch(() => null);
      chrono = await pushTiming(env, meta, h, ev, { force: true });
    }
    return json({ ok: true, handover: h, chrono });
  }

  // the maps it asked clubs for, and their answers (api/orgmaps « request »)
  if (sub === "maprequests" && method === "GET") {
    const o = await env.BUCKET.get(`${base}maprequests.json`);
    return json({ requests: o ? await o.json().catch(() => []) : [] });
  }
  // the map it is set on: the version used, the newer ones, frozen or not
  if (sub === "mapsource" && method === "GET") {
    const out = { frozen: meta.mapFrozen || null };
    if (meta.orgMap?.map) {
      const m = await mapRow(env, meta.orgMap.map).catch(() => null);
      if (m) {
        const { results } = await env.DB.prepare("SELECT version, note, at FROM org_map_versions WHERE map_id = ? AND version > ? ORDER BY version")
          .bind(m.id, Number(meta.orgMap.version) || 0).all().catch(() => ({ results: [] }));
        const carto = m.carto_id ? await cartoHead(env, m.carto_id) : null;
        out.orgMap = { org: m.org_id, map: m.id, name: m.name, version: Number(meta.orgMap.version) || 1, current: m.version, newer: results,
          ...(carto ? { carto: { id: m.carto_id, version: Number(meta.orgMap.cartoVersion) || 0, current: carto.version } } : {}) };
      }
    }
    if (meta.cartoMap?.id) {
      const c = await cartoHead(env, meta.cartoMap.id);
      out.cartoMap = { id: meta.cartoMap.id, version: Number(meta.cartoMap.version) || 0, current: c ? c.version : null, title: c?.title || "", gone: !c };
    }
    return json(out);
  }

  // an error of the map found on the ground: to the map's mappers (the club map's notes, the Cartographier map's comments)
  if (sub === "maperror" && method === "POST") {
    if (!canEdit(role)) return json({ error: "forbidden" }, 403);
    if (!(await allow(env, `trmaperr:${user.id}`, 200, 86400))) return json({ error: "too many" }, 429);
    const b = (await readBody(request)) || {};
    const text = clean(b.text, 1000);
    if (!text) return json({ error: "fields" }, 400);
    const num = (v) => (Number.isFinite(Number(v)) ? Math.round(Number(v) * 100) / 100 : null);
    const pid = /^[a-z0-9-]{6,48}$/.test(String(b.photo || "")) && !meta.encrypted ? String(b.photo) : null;
    const nid = `n${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const note = { id: nid, text, x: num(b.x), y: num(b.y), lat: num(b.lat), lon: num(b.lon), from: meta.title, by: user.display_name || "", at: nowIso(), done: false };
    const sent = { club: false, carto: false };
    let cartoId = meta.cartoMap?.id || null;
    if (meta.orgMap?.map) {
      const m = await mapRow(env, meta.orgMap.map).catch(() => null);
      if (m) {
        if (m.carto_id) cartoId = cartoId || m.carto_id;
        if (pid) { const o = await env.BUCKET.get(`${base}photo/${pid}`); if (o) { await env.BUCKET.put(omKey(m.org_id, m.id, `notes/${nid}`), o.body, { httpMetadata: { contentType: "image/jpeg" } }); note.photo = true; } }
        const list = await notesOf(env, m.org_id, m.id);
        list.push(note);
        await saveNotes(env, m.org_id, m.id, list);
        sent.club = true;
      }
    }
    if (cartoId && /^[a-z0-9]{8,16}$/.test(cartoId) && note.x != null && note.y != null) {
      const k = `mapper/${cartoId}/comments`, o = await env.BUCKET.get(k);
      let list = [];
      try { list = o ? JSON.parse(await o.text()) : []; } catch (e) { list = null; }          // an encrypted Cartographier map: left alone
      if (Array.isArray(list)) {
        const c = { id: `c${Date.now().toString(36)}`, x: note.x, y: note.y, text: `${text} — ${meta.title}`, by: user.display_name || "", at: note.at, done: false, from: "tracer" };
        if (pid) { const p = await env.BUCKET.get(`${base}photo/${pid}`); if (p) { const cp = `t${Date.now().toString(36)}`; await env.BUCKET.put(`mapper/${cartoId}/photo/${cp}`, p.body, { httpMetadata: { contentType: "image/jpeg" } }); c.photo = cp; } }
        list.push(c);
        await env.BUCKET.put(k, JSON.stringify(list), { httpMetadata: { contentType: "application/json" }, customMetadata: { updated: nowIso(), by: user.display_name || "" } });
        sent.carto = true;
      }
    }
    if (!sent.club && !sent.carto) return json({ error: "nolink" }, 400);
    return json({ ok: true, sent });
  }

  if (!sub) {
    if (method === "GET") {
      const lock = await env.BUCKET.get(`${base}lock`).then((o) => (o ? o.json() : null)).catch(() => null);
      const held = lock && lock.until > Date.now() && lock.uid !== user.id ? lock : null;
      // lent: the map lent to this member (the team's choice: set courses on it, neither print nor export it — the editor refuses)
      const me = meta.team.find((x) => (x.uid && Number(x.uid) === user.id) || (x.lic && user.licence && String(x.lic) === String(user.licence)));
      // a club's map is lent to whoever may not download its file (docs/clubs/design.md §2)
      const clubLent = meta.orgMap ? !(await mayDownload(env, user, meta.orgMap).catch(() => false)) : false;
      return json({ event: meta, role, lent: (role !== "owner" && !!me?.lent) || clubLent, you: { uid: user.id, lic: String(user.licence || ""), name: user.display_name || "" }, lock: held });
    }
    if (method === "PUT") {
      if (role !== "owner" && role !== "setter") return json({ error: "forbidden" }, 403);
      const b = await readBody(request);
      if (!b) return json({ error: "bad request" }, 400);
      if (b.title != null) { const t = clean(b.title, 140); if (t.length < 3) return json({ error: "fields" }, 400); meta.title = t; }
      if (b.date != null) { if (!DAY.test(String(b.date))) return json({ error: "fields" }, 400); meta.date = String(b.date); }
      if (b.team != null) {
        // the members already in the team, their role changed or left out (removed); nobody added here: by invitation alone
        if (!Array.isArray(b.team) || b.team.length > 60) return json({ error: "team" }, 400);
        const same = (x, y) => (x.uid != null && y.uid != null ? Number(x.uid) === Number(y.uid) : !!x.lic && String(x.lic) === String(y.lic || ""));
        meta.team = meta.team.flatMap((m) => {
          const x = b.team.find((y) => y && same(m, y));
          if (!x) return [];
          const out = { ...m, role: ROLES.includes(x.role) ? x.role : m.role };
          if (x.lent !== undefined) { if (x.lent) out.lent = true; else delete out.lent; }
          return [out];
        });
      }
      if (b.encrypted !== undefined) {
        // the team's passphrase check (salt, iterations, an encrypted known text), set when the event's data is
        // re-encrypted by the browser; null when decrypted again
        const e = b.encrypted;
        meta.encrypted = e && typeof e.salt === "string" && typeof e.check === "string" && e.salt.length < 100 && e.check.length < 400
          ? { salt: e.salt, check: e.check, iter: Number(e.iter) || 250000 } : null;
        // encrypted: the list's picture and figures go (the server must not see the map nor the courses)
        if (meta.encrypted) { await env.BUCKET.delete(`${base}thumb`); delete meta.thumb; delete meta.counts; }
      }
      if (b.mapPrivate !== undefined) meta.mapPrivate = !!b.mapPrivate;
      if (b.orgMap !== undefined) {
        if (!b.orgMap) delete meta.orgMap;
        else {
          const club = await checkSource(env, user, b.orgMap, "tracer", { tracer: meta.id }).catch(() => ({ ok: false }));
          if (!club.ok) return json({ error: "orgmap" }, 403);
          const same = meta.orgMap && Number(meta.orgMap.map) === Number(club.src.map);
          if (meta.mapFrozen && same && (Number(meta.orgMap.version) !== Number(club.src.version) || Number(b.orgMap.cartoVersion || 0) !== Number(meta.orgMap.cartoVersion || 0))) return json({ error: "frozen" }, 409);
          meta.orgMap = { ...club.src, ...(Number(b.orgMap.cartoVersion) > 0 ? { cartoVersion: Number(b.orgMap.cartoVersion) } : {}) }; meta.mapPrivate = true;
          await recordUse(env, club.src, { tool: "tracer", ref: meta.id, title: meta.title }, user);
        }
      }
      // the club groups (« les organisateurs du club »): a club the account belongs to; those it may not add kept as they were
      if (b.orgGroups !== undefined) meta.orgGroups = (await cleanGroups(env, user, (b.orgGroups || []).map((g) => ({ ...g, role: "organiser" })), meta.orgGroups || []));
      // tied to an event of Orga, or no longer: its owner alone (owner, 2026-12-09), at once on an event whose team it is on, else
      // waiting for a member of that team (POST …/tie)
      if (b.event !== undefined) {
        if (role !== "owner") return json({ error: "forbidden" }, 403);
        if (b.event) {
          const eid = String(b.event).trim();
          const ev = /^[a-z0-9]{6,20}$/.test(eid) && (await eventsReady(env)) ? await env.DB.prepare("SELECT id, name, date, race_key FROM events WHERE id = ? AND status = 'active'").bind(eid).first() : null;
          if (!ev) return json({ error: "event" }, 404);
          if (meta.event !== ev.id) {
            if (meta.event) dropEvent();
            meta.event = ev.id; meta.eventName = clean(ev.name, 140); meta.tieAt = nowIso();
            meta.tie = isAdmin(env, user) || (await isMember(env, ev.id, user.id)) ? "ok" : "pending";
            if (meta.tie === "ok") await takeEvent(ev);
          }
        } else dropEvent();
      }
      // a Cartographier map followed (its team's member), the version used for printing frozen
      if (b.cartoMap !== undefined) {
        if (!b.cartoMap) delete meta.cartoMap;
        else {
          const cid = String(b.cartoMap.id || "");
          if (!(await cartoMember(env, user, cid))) return json({ error: "carto" }, 403);
          if (meta.mapFrozen && meta.cartoMap?.id === cid && Number(b.cartoMap.version) !== Number(meta.cartoMap.version)) return json({ error: "frozen" }, 409);
          meta.cartoMap = { id: cid, version: Number(b.cartoMap.version) || 0 };
        }
      }
      if (b.frozen !== undefined) meta.mapFrozen = b.frozen ? { version: meta.orgMap?.version || null, carto: meta.cartoMap?.version ?? meta.orgMap?.cartoVersion ?? null, at: nowIso(), by: user.display_name || "" } : null;
      if (b.map !== undefined) meta.map = b.map ? { name: clean(b.map.name, 200), type: clean(b.map.type, 60), size: Number(b.map.size) || 0 } : null;
      if (b.published !== undefined) meta.published = b.published ? { analysis: clean(b.published.analysis, 20),
        analyses: (Array.isArray(b.published.analyses) ? b.published.analyses : []).slice(-20).map((x) => clean(x, 20)).filter(Boolean), at: nowIso() } : null;
      meta.updated = nowIso();
      await saveMeta(env, meta);
      return json({ ok: true, event: meta });
    }
    if (method === "DELETE") {
      if (role !== "owner") return json({ error: "forbidden" }, 403);
      const keys = (await listAll(env, base, false)).map((o) => o.key);
      for (let i = 0; i < keys.length; i += 1000) await env.BUCKET.delete(keys.slice(i, i + 1000));
      await env.BUCKET.delete(`${META}${id}.json`);
      return json({ ok: true });
    }
    return json({ error: "method" }, 405);
  }

  if (sub === "invites") {
    if (role !== "owner" && role !== "setter") return json({ error: "forbidden" }, 403);
    const list = await loadInvites(env, base);
    const shown = (x) => ({ n: x.n, role: x.role, lent: !!x.lent, by: x.byName || "", created: x.created, expires: x.expires });
    if (method === "GET") return json({ invites: list.map(shown) });
    if (method === "POST") {
      const b = await readBody(request);
      if (!b || !ROLES.includes(b.role)) return json({ error: "bad request" }, 400);
      if (!(await allow(env, `trinvite:${user.id}`, 40, 86400))) return json({ error: "too many" }, 429);
      if (list.length >= MAX_INVITES) return json({ error: "too many invites" }, 409);
      const token = newToken(), days = Math.min(30, Math.max(1, Number(b.days) || INVITE_DAYS));
      const x = { n: Math.max(0, ...list.map((y) => y.n)) + 1, h: await sha256hex(token), role: b.role, ...(b.lent ? { lent: true } : {}), by: user.id,
        byName: user.display_name || "", created: Date.now(), expires: Date.now() + days * 864e5 };
      await saveInvites(env, base, [...list, x]);
      return json({ token, ...shown(x) });
    }
    if (method === "DELETE") {
      const n = Number(new URL(request.url).searchParams.get("n"));
      await saveInvites(env, base, list.filter((x) => x.n !== n));
      return json({ ok: true });
    }
    return json({ error: "method" }, 405);
  }

  if (sub === "event") {
    if (method === "GET") {
      const o = await env.BUCKET.get(`${base}event`);
      return o ? rawResponse(o, "application/json") : json({ error: "empty" }, 404);
    }
    if (method === "PUT") {
      if (!canEdit(role)) return json({ error: "forbidden" }, 403);
      if (!(await allow(env, `trsave:${user.id}`, 2000, 86400))) return json({ error: "too many" }, 429);
      const baseVersion = Number(request.headers.get("X-Base-Version") ?? -1);
      if (baseVersion >= 0 && baseVersion !== (meta.version || 0)) return json({ error: "conflict", version: meta.version, by: meta.updatedBy || "", at: meta.updated }, 409);
      const version = (meta.version || 0) + 1;
      const err = await putRaw(env, request, `${base}event`, MAX_EVENT, { version: String(version), updated: nowIso(), by: user.display_name || "" });
      if (err) return err;
      meta.version = version; meta.updated = nowIso(); meta.updatedBy = user.display_name || "";
      await saveMeta(env, meta);
      return json({ ok: true, version });
    }
    return json({ error: "method" }, 405);
  }

  if (sub === "map") {
    if (method === "GET") {
      const o = await env.BUCKET.get(`${base}map`);
      if (!o) return json({ error: "not found" }, 404);
      return new Response(o.body, { headers: { "Content-Type": o.httpMetadata?.contentType || "application/octet-stream", "Cache-Control": "private, max-age=600" } });
    }
    if (method === "PUT") {
      if (role !== "owner" && role !== "setter") return json({ error: "forbidden" }, 403);
      if (!(await allow(env, `trmap:${user.id}`, 60, 86400))) return json({ error: "too many" }, 429);
      const err = await putRaw(env, request, `${base}map`, MAX_MAP, { updated: nowIso() });
      return err || json({ ok: true });
    }
    return json({ error: "method" }, 405);
  }

  // the event's other maps (the advanced level: several maps in one event, a course part on each): tracer/<id>/maps/<n>, n 1…20
  if (sub === "maps") {
    const n = Number(parts[2]);
    if (!(Number.isInteger(n) && n >= 1 && n <= 20)) return json({ error: "map number" }, 400);
    const key = `${base}maps/${n}`;
    if (method === "GET") {
      const o = await env.BUCKET.get(key);
      if (!o) return json({ error: "not found" }, 404);
      return new Response(o.body, { headers: { "Content-Type": o.httpMetadata?.contentType || "application/octet-stream", "Cache-Control": "private, max-age=600" } });
    }
    if (method === "PUT") {
      if (role !== "owner" && role !== "setter") return json({ error: "forbidden" }, 403);
      if (!(await allow(env, `trmap:${user.id}`, 60, 86400))) return json({ error: "too many" }, 429);
      const err = await putRaw(env, request, key, MAX_MAP, { updated: nowIso() });
      return err || json({ ok: true });
    }
    if (method === "DELETE") {
      if (role !== "owner" && role !== "setter") return json({ error: "forbidden" }, 403);
      await env.BUCKET.delete(key);
      return json({ ok: true });
    }
    return json({ error: "method" }, 405);
  }

  // the event's elevation model (tracer/relief.js: the heights over the map, kept so that the whole team has the same figures)
  if (sub === "dem") {
    const key = `${base}dem`;
    if (method === "GET") {
      const o = await env.BUCKET.get(key);
      if (!o) return json({ error: "not found" }, 404);
      return new Response(o.body, { headers: { "Content-Type": "application/octet-stream", "Cache-Control": "private, no-store" } });
    }
    if (!canEdit(role)) return json({ error: "forbidden" }, 403);
    if (method === "PUT") {
      if (!(await allow(env, `trdem:${user.id}`, 60, 86400))) return json({ error: "too many" }, 429);
      const err = await putRaw(env, request, key, MAX_DEM, { updated: nowIso() });
      return err || json({ ok: true });
    }
    if (method === "DELETE") { await env.BUCKET.delete(key); return json({ ok: true }); }
    return json({ error: "method" }, 405);
  }

  if (sub === "versions") {
    const n = parts[2];
    if (method === "GET" && n == null) {
      const list = (await listAll(env, `${base}v/`)).map((o) => ({ n: Number(o.key.slice(`${base}v/`.length)), size: o.size, at: o.customMetadata?.at || "",
        by: o.customMetadata?.by || "", note: o.customMetadata?.note || "", summary: o.customMetadata?.summary || "" })).sort((a, b) => b.n - a.n);
      return json({ versions: list });
    }
    if (method === "GET") {
      const o = /^\d+$/.test(n) ? await env.BUCKET.get(`${base}v/${n}`) : null;
      return o ? rawResponse(o, "application/json") : json({ error: "not found" }, 404);
    }
    if (method === "DELETE") {
      // the owner removes the versions saved before a number (those written in clear, once the event is encrypted)
      if (role !== "owner") return json({ error: "forbidden" }, 403);
      const below = Number(new URL(request.url).searchParams.get("below") || 0);
      const keys = (await listAll(env, `${base}v/`, false)).map((o) => o.key).filter((k) => Number(k.slice(`${base}v/`.length)) < below);
      for (let i = 0; i < keys.length; i += 1000) await env.BUCKET.delete(keys.slice(i, i + 1000));
      return json({ ok: true, removed: keys.length });
    }
    if (method === "POST") {
      if (!canEdit(role)) return json({ error: "forbidden" }, 403);
      if (!(await allow(env, `trversion:${user.id}`, 300, 86400))) return json({ error: "too many" }, 429);
      const list = (await listAll(env, `${base}v/`, false)).map((o) => Number(o.key.slice(`${base}v/`.length))).sort((a, b) => a - b);
      const next = (list[list.length - 1] || 0) + 1;
      const note = decodeURIComponent(request.headers.get("X-Note") || "").slice(0, 300), sum = decodeURIComponent(request.headers.get("X-Summary") || "").slice(0, 800);
      const err = await putRaw(env, request, `${base}v/${next}`, MAX_EVENT, { at: nowIso(), by: user.display_name || "", note, summary: sum });
      if (err) return err;
      if (list.length + 1 > MAX_VERSIONS) await env.BUCKET.delete(list.slice(0, list.length + 1 - MAX_VERSIONS).map((k) => `${base}v/${k}`));
      return json({ ok: true, n: next });
    }
    return json({ error: "method" }, 405);
  }

  if (sub === "comments" || sub === "field") {
    if (method === "GET") {
      const o = await env.BUCKET.get(`${base}${sub}`);
      return o ? rawResponse(o, "application/json") : json({ empty: true });
    }
    if (method === "PUT") {
      // comments: every team member; field statuses: those who may edit
      if (sub === "field" && !canEdit(role)) return json({ error: "forbidden" }, 403);
      if (!(await allow(env, `tr${sub}:${user.id}`, 1000, 86400))) return json({ error: "too many" }, 429);
      const err = await putRaw(env, request, `${base}${sub}`, MAX_SMALL, { updated: nowIso(), by: user.display_name || "" });
      return err || json({ ok: true });
    }
    return json({ error: "method" }, 405);
  }

  if (sub === "photo") {
    // the field mode's photos of a control (JPEG, or ciphertext when the event is encrypted): tracer/<id>/photo/<pid>
    const pid = String(parts[2] || "");
    if (!/^[a-z0-9-]{6,48}$/.test(pid)) return json({ error: "photo" }, 400);
    if (method === "GET") {
      const o = await env.BUCKET.get(`${base}photo/${pid}`);
      return o ? rawResponse(o, "image/jpeg") : json({ error: "not found" }, 404);
    }
    if (!canEdit(role)) return json({ error: "forbidden" }, 403);
    if (method === "PUT") {
      if (!(await allow(env, `trphoto:${user.id}`, 400, 86400))) return json({ error: "too many" }, 429);
      const err = await putRaw(env, request, `${base}photo/${pid}`, MAX_PHOTO, { updated: nowIso(), by: user.display_name || "" });
      return err || json({ ok: true });
    }
    if (method === "DELETE") { await env.BUCKET.delete(`${base}photo/${pid}`); return json({ ok: true }); }
    return json({ error: "method" }, 405);
  }

  if (sub === "lock") {
    if (!canEdit(role)) return json({ error: "forbidden" }, 403);
    const cur = await env.BUCKET.get(`${base}lock`).then((o) => (o ? o.json() : null)).catch(() => null);
    const held = cur && cur.until > Date.now() && cur.uid !== user.id;
    if (method === "POST") {
      const b = await readBody(request);
      if (held && !b?.force) return json({ ok: false, holder: cur });
      await env.BUCKET.put(`${base}lock`, JSON.stringify({ uid: user.id, name: user.display_name || "", until: Date.now() + LOCK_MS }), { httpMetadata: { contentType: "application/json" } });
      return json({ ok: true, took: held ? cur : null });
    }
    if (method === "DELETE") {
      if (cur && cur.uid === user.id) await env.BUCKET.delete(`${base}lock`);
      return json({ ok: true });
    }
    return json({ error: "method" }, 405);
  }
  return json({ error: "not found" }, 404);
});

/** A Cartographier document's version (its list's custom metadata), or null when it is gone. */
async function cartoHead(env, id) {
  if (!/^[a-z0-9]{8,16}$/.test(String(id || ""))) return null;
  const h = await env.BUCKET.head(`mapper-meta/${id}.json`).catch(() => null);
  return h ? { version: Number(h.customMetadata?.version) || 0, title: h.customMetadata?.title || "" } : null;
}
/** Is the account on a Cartographier document's team (its owner, a member)? */
async function cartoMember(env, user, id) {
  if (!/^[a-z0-9]{8,16}$/.test(String(id || ""))) return false;
  try {
    const m = await (await env.BUCKET.get(`mapper-meta/${id}.json`))?.json();
    if (!m) return false;
    return Number(m.owner) === user.id || (m.team || []).some((x) => (x.uid && Number(x.uid) === user.id) || (x.lic && user.licence && String(x.lic) === String(user.licence)));
  } catch (e) { return false; }
}
