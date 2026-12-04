// /api/trainings — the sign-up lists of the clubs' trainings (owner, 2026-11-30: in the place of the Framadate polls the clubs
// pass round). A training is an Orga event of the kind « training »; its team opens the sign-up in the event's tab
// « Inscriptions » (pages/trainreg.js) and hands out the event's link; the runners add their names in Coach › « Entraînements »
// (pages/clubtrain.js). Storage: _lib/trainings.js, R2 only.
//   GET    /api/trainings                   the trainings to come whose sign-up is open, and the past ones (in short), and
//                                           that the asker may see, with their participants: { sessions, me, today, stale };
//                                           its team also gets a training whose sign-up it closed (`open` false, `manage`).
//                                           Who sees one (`access`, as a map analysis): « clubcode » the members of the event's
//                                           club and anyone holding the event's link, « club » its members only, « code » the
//                                           link's holders only, « public » everyone. The links held are sent in the header
//                                           X-Training-Codes (« <event>:<code>,… »; `stale`: those that no longer open). A
//                                           visitor without an account too (the gate's GUEST, with the guest pass)
//   GET    /api/trainings/team              (an account) its events' sign-ups: { regs: { <event>: { open, n } } } (Orga's chips;
//                                           an administrator: every event's)
//   GET    /api/trainings/<event>           (the event's team) the event, its sign-up settings, its code and its participants
//   PUT    /api/trainings/<event>           (team) { open, access, time, place, lat, lon, url, deadline, note }: the sign-up
//                                           opened the first time, changed after; { …, keep: true }: kept, still unopened
//                                           (the « Inscriptions » assistant; the GET then gives it as `draft`)
//   POST   /api/trainings/<event>/unlock    { code }: is it the club's code? (an account; limited) — the club's address lists its
//                                           trainings (`locked`: no name, no analysis), its code opens those taking a code.
//   POST   /api/trainings/<event>/pass      (team) { pass }: the club's code changed.
//   PUT    … { access, hold: true }         (team) the training's access said at the event's creation (its sign-up held unopened) or in
//                                           « Modifier » (its state kept).
//   POST   /api/trainings/<event>/slug      (team) { slug }: the club's address ozimut.com/e/<slug> under another name.
//   POST   /api/trainings/<event>/code      (team) a new code: the link handed out before stops working
//   GET    /api/trainings/<event>/view      { session }: one training whole — the list gives the past ones in short (`lazy`),
//                                           every past training of the asker's clubs, with or without a sign-up list (`noreg`).
//   GET    /api/trainings/<event>/stamp     { v }: when the list last changed, to whoever sees it (the pages' live refresh).
//   A club's own link (« c<org>:<code> » in X-Training-Codes; _lib/trainings.js clubCode) opens every training of the club
//   that a link opens; the team's GET gives it as `clubLink`, POST …/code renews it with the event's own.
//   POST   /api/trainings/<event>/join      { name, club, note } adds a name: whoever sees the training — a visitor with the key
//                                           its browser keeps (header X-Training-Key), which alone takes the name back;
//                                           { as: "org" } the team adding someone else
//   POST   /api/trainings/<event>/leave     { pid } takes a name back: one's own, the team anyone's
// The team: the event's members, its club's organisers when the club puts them on its teams (_lib/orgs.js clubTeam), the
// administrators. join and leave are public in the gate (_middleware.js): a visitor's guest pass, the code and the limits
// are checked here. A deadline is words, never enforced.
import { allow, clientIp, currentUser, isAdmin, json, nowIso, parisToday, readBody } from "../../_lib/api.js";
import { isMember, kindOf, ready as eventsReady } from "../../_lib/events.js";
import { clubTeam, inForce, orgOfEvent, orgsOf, ready as orgsReady } from "../../_lib/orgs.js";
import { memberships } from "../../_lib/countries.js";
import { guestPass, nameKey } from "../../_middleware.js";
import * as T from "../../_lib/trainings.js";
import { syncTraining } from "../analyses/[[path]].js";

const text = (v, max) => String(v ?? "").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, " ").replace(/[ \t]+/g, " ").trim().slice(0, max);
const line = (v, max) => text(v, max).replace(/\s+/g, " ").trim();
const clubName = (ev) => String(ev.club || "").replace(/^\s*\d{3,4}\s*-\s*/, "").trim();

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

/** The sign-up's settings as sent, checked: { fields } or { error }. */
function fieldsOf(b, was) {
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
  return { fields: { open: b.open === undefined ? was?.open !== false : !!b.open, access: T.ACCESS.includes(b.access) ? b.access : T.accessOf(was),
    time, place: line(b.place, 160), lat, lon, url, deadline: line(b.deadline, 120), note: text(b.note, 1500) } };
}

/** The links the asker holds (header X-Training-Codes, forty at most): Map event -> code, and — « c<org>:<code> », a club's
 *  own link — the clubs whose code is the right one. */
async function codesOf(env, request, user) {
  const codes = new Map(), clubs = new Set(), typed = new Set();
  let asked = 0;
  for (const part of String(request.headers.get("X-Training-Codes") || "").split(",").slice(0, 40)) {
    const [k, code] = part.trim().split(":");
    // « s:<name> »: the club's address as typed (ozimut.com/e/<name>)
    // « k:<code> »: a club's code as typed in the page
    if (k === "k") { if (typed.size < 6 && T.PASS.test(code || "")) typed.add(code); continue; }
    if (k === "s") { const org = asked++ < 6 ? await T.orgOfSlug(env, code) : 0; if (org) clubs.add(org); continue; }
    if (!/^[a-z2-9]{8,20}$/.test(code || "")) continue;
    const c = /^c(\d{1,9})$/.exec(k || "");
    if (c) { if (asked++ < 6 && (await T.clubCode(env, Number(c[1]))) === code) clubs.add(Number(c[1])); }
    else if (T.EVENT.test(k || "")) codes.set(k, code);
  }
  // a code — the club's, or a training's own link of before — opens only to an account (owner, 2026-11-30: as the analyses,
  // which a visitor cannot unlock): a visitor without one keeps the club's address, which lists
  if (!user) { codes.clear(); typed.clear(); }
  return { codes, clubs, typed, pass: new Set() };
}
/** The clubs, among these, whose code the asker typed: into who.pass. */
async function prime(env, who, orgs) {
  if (!who.typed.size) return;
  for (const org of [...new Set(orgs.map(Number).filter((x) => x > 0))].slice(0, 12)) {
    const p = await T.clubPass(env, org);
    if (p && who.typed.has(p)) who.pass.add(org);
  }
}
/** May the asker list this club's trainings (its members, the holders of its address or of its code)? */
const lists = (who, org) => !!org && (who.orgs.has(org) || who.clubs.has(org) || who.pass.has(org));
const clubLinkOf = async (env, org) => ({ org: org.id, code: await T.clubCode(env, org.id, true), slug: await T.clubSlug(env, org.id, org.name), pass: await T.clubPass(env, org.id) });
/** The map analyses of these events that are online (published, not drafts): a Set of their ids, from one listing. */
async function analysesOnline(env, rows) {
  const want = new Set(rows.map((e) => e.analysis).filter(Boolean)), out = new Set();
  if (!want.size) return out;
  let cursor;
  do {
    const l = await env.BUCKET.list({ prefix: "analyses-meta/", cursor, limit: 1000, include: ["customMetadata"] });
    for (const o of l.objects) {
      const id = o.key.slice("analyses-meta/".length).replace(/\.json$/, ""), m = o.customMetadata || {};
      if (want.has(id) && !(m.draft === "1" && !(m.openAt && Date.now() >= Date.parse(m.openAt)))) out.add(id);
    }
    cursor = l.truncated ? l.cursor : undefined;
  } while (cursor);
  return out;
}
/** Is the event's map analysis online (published, not a draft)? Its id, else "". */
async function analysisOf(env, ev) {
  if (!ev.analysis) return "";
  const h = await env.BUCKET.head(`analyses-meta/${ev.analysis}.json`).catch(() => null);
  const m = h?.customMetadata;
  if (!m) return "";
  const draft = m.draft === "1" && !(m.openAt && Date.now() >= Date.parse(m.openAt));
  return draft ? "" : String(ev.analysis);
}
const trainingRow = async (env, id) => {
  const ev = T.EVENT.test(String(id || "")) ? await env.DB.prepare("SELECT * FROM events WHERE id = ? AND status = 'active'").bind(id).first() : null;
  return ev && kindOf(ev.type) === "training" ? ev : null;
};
/** Is the account on the event's team? */
const manages = async (env, request, user, ev) => !!user && (isAdmin(env, user) || (await isMember(env, ev.id, user.id)) || clubTeam(env, request, user, ev));
/** The orgs the account is a member of, in force. */
const orgIds = async (env, user) => new Set(user ? (await orgsOf(env, user.id).catch(() => [])).filter((m) => inForce(m)).map((m) => m.org.id) : []);
/** Does the asker open this sign-up (it is open, and by its access)? `who`: { orgs: Set of the clubs one is a member of,
 *  codes: Map of the trainings' own links, clubs: Set of the clubs whose address one holds — which lists, and opens nothing —,
 *  pass: Set of the clubs whose code one typed }. */
function sees(r, who) {
  if (!r?.open) return false;
  const a = T.accessOf(r);
  return a === "public" || (!!r.org && who.orgs.has(r.org) && (a === "club" || a === "clubcode")) || ((who.codes.get(r.ev) === r.code || T.passOk(r, who)) && (a === "code" || a === "clubcode"));
}

export async function onRequest(ctx) {
  const { request, env, params } = ctx;
  if (!env.DB || !env.BUCKET) return json({ error: "server not configured" }, 500);
  if (!(await eventsReady(env)) || !(await orgsReady(env))) return json({ error: "not ready" }, 503);
  const parts = [].concat(params.path || []).map(String).filter(Boolean);
  const method = request.method;
  const user = await currentUser(request, env);
  if (!["GET", "HEAD"].includes(method) && user?.demo_until) return json({ error: "demo" }, 403);
  // a visitor without an account: the guest pass, as for every public read (join and leave do not pass the gate's check)
  if (!user && !(await guestPass(request, env))) return json({ error: "guest" }, 401);
  const today = parisToday();
  const kh = user ? null : await T.keyHash(request.headers.get("X-Training-Key"));
  const mine = { uid: user?.id || 0, kh };

  // ---- the trainings one may sign up for ---------------------------------------------------------------------------------
  if (!parts.length) {
    if (method !== "GET") return json({ error: "method" }, 405);
    const who = { orgs: await orgIds(env, user), ...(await codesOf(env, request, user)) };
    const teams = new Set(user ? (await env.DB.prepare("SELECT event_id FROM event_members WHERE user_id = ?").bind(user.id).all()).results.map((x) => x.event_id) : []);
    // by the lists' summaries first (one R2 list), then the events' rows, then — for the trainings to come — the lists themselves
    // (a sign-up its team closed stays in the team's own list, so that it can be opened again from a phone)
    const sums = await T.summaries(env), sumOf = new Map(sums.map((s) => [s.ev, s]));
    const cand = sums.filter((s) => teams.has(s.ev) || who.orgs.has(s.org) || (s.open && (s.access === "public" || who.codes.has(s.ev) || who.clubs.has(s.org))));
    const byId = new Map();
    for (let i = 0; i < cand.length; i += 50) {
      const ids = cand.slice(i, i + 50).map((s) => s.ev);
      const { results } = await env.DB.prepare(`SELECT * FROM events WHERE status = 'active' AND type LIKE 'training%' AND id IN (${ids.map(() => "?").join(",")})`).bind(...ids).all();
      for (const e of results) byId.set(e.id, e);
    }
    // every past training of the asker's clubs (owner, 2026-11-30: all of them, whenever held, with or without a sign-up list):
    // the clubs one is a member of and those whose own link one holds — the events tied to the club, and those of before
    // that tie which carry the club's number —, and the events of one's own teams
    const clubIds = [...new Set([...who.orgs, ...who.clubs])].slice(0, 20);
    await prime(env, who, clubIds);
    const admin = !!user && isAdmin(env, user);
    if (clubIds.length || teams.size) {
      const orgs = clubIds.length ? (await env.DB.prepare(`SELECT id, cc, kind, code FROM orgs WHERE id IN (${clubIds.map(() => "?").join(",")})`).bind(...clubIds).all()).results : [];
      const likes = orgs.filter((o) => o.cc === "FR" && o.kind === "club" && /^\d{4}$/.test(o.code || "")).map((o) => `${o.code}%`);
      const tids = [...teams].slice(0, 60);
      const conds = [clubIds.length ? `org_id IN (${clubIds.map(() => "?").join(",")})` : "", ...likes.map(() => "(org_id IS NULL AND club LIKE ?)"),
        tids.length ? `id IN (${tids.map(() => "?").join(",")})` : ""].filter(Boolean);
      const { results } = await env.DB.prepare(`SELECT * FROM events WHERE status = 'active' AND type LIKE 'training%' AND date < ? AND (${conds.join(" OR ")}) ORDER BY date DESC LIMIT 400`)
        .bind(today, ...clubIds, ...likes, ...tids).all();
      for (const e of results) if (!byId.has(e.id)) byId.set(e.id, e);
    }
    const rows = [...byId.values()].sort((a, b) => a.date.localeCompare(b.date));
    const online = await analysesOnline(env, rows);
    const sessions = [], opened = new Set();
    // the trainings to come, whole
    for (const ev of rows.filter((e) => e.date >= today).slice(0, 150)) {
      const r = await T.getReg(env, ev.id);
      if (!r) continue;
      const manage = !!user && (isAdmin(env, user) ? teams.has(ev.id) || sees(r, who) : teams.has(ev.id) || (who.orgs.has(r.org) && await clubTeam(env, request, user, ev)));
      if (r.never && !manage) continue;                       // (its sign-up never opened: its team's alone)
      if (who.codes.get(ev.id) === r.code) opened.add(ev.id);
      if (!manage && !sees(r, who)) {
        // listed and not opened: the club's address without its code, a member before a training open by code only
        if (r.open && lists(who, r.org)) sessions.push(T.lockedView(ev, r, clubName(ev), mine));
        continue;
      }
      sessions.push({ ...T.view(ev, r, { ...mine, manage, club: clubName(ev) }), analysis: online.has(ev.analysis) ? ev.analysis : "", _org: manage || who.orgs.has(r.org) ? r.org || 0 : 0 });
    }
    // the past ones, in short (the 400 latest): the page reads the one chosen (GET …/view, which checks who asks)
    for (const ev of rows.filter((e) => e.date < today).slice(-400)) {
      const s = sumOf.get(ev.id);
      // opened or only listed, by its access (one without a list: as « club et code »), whether its sign-up is still open or not
      const acc = s?.access || "clubcode", org = s?.org || ev.org_id || 0;
      const full = teams.has(ev.id) || admin || (!!s && acc === "public") || who.codes.has(ev.id)
        || ((org ? who.orgs.has(org) : who.orgs.size > 0) && acc !== "code") || (T.passOk({ org, pass: s?.pass }, who) && acc !== "club");
      if (s && who.codes.has(ev.id)) opened.add(ev.id);
      const an = online.has(ev.analysis);
      sessions.push({ id: ev.id, title: ev.name, date: ev.date, club: clubName(ev), time: "", n: s?.n || 0, open: !!s?.open, people: null, lazy: true, noreg: !s || s.never,
        access: acc, locked: !full, analysis: full && an ? ev.analysis : "", analysisLocked: !full && an });
    }
    // the club's number, to its members and the team: the page then offers the club's runners' names when one adds someone
    const oids = [...new Set(sessions.map((s) => s._org).filter(Boolean))].slice(0, 50);
    const codes = new Map(oids.length ? (await env.DB.prepare(`SELECT id, code FROM orgs WHERE cc = 'FR' AND kind = 'club' AND id IN (${oids.map(() => "?").join(",")})`)
      .bind(...oids).all().catch(() => ({ results: [] }))).results.map((o) => [o.id, o.code]) : []);
    for (const s of sessions) { if (codes.get(s._org)) s.clubCode = codes.get(s._org); delete s._org; }
    sessions.sort((a, b) => (a.date + (a.time || "99")).localeCompare(b.date + (b.time || "99")));
    let me = null;
    if (user) {
      let club = (await orgsOf(env, user.id).catch(() => [])).find((m) => inForce(m) && m.org.kind === "club")?.org.name || "";
      if (!club) { try { club = (await memberships(env, user.id)).find((c) => c.status === "ok" && c.club)?.club || ""; } catch (e) { /* none */ } }
      me = { name: user.display_name || "", club };
    }
    return json({ sessions, me, today, stale: [...who.codes.keys()].filter((ev) => !opened.has(ev) && !sessions.some((s) => s.id === ev)) });
  }

  // ---- Orga's chips: the state of the account's own events' sign-ups ----------------------------------------------------
  if (parts.length === 1 && parts[0] === "team") {
    if (method !== "GET" || !user) return json({ error: user ? "method" : "login required" }, user ? 405 : 401);
    const teams = isAdmin(env, user) ? null
      : new Set((await env.DB.prepare("SELECT event_id FROM event_members WHERE user_id = ?").bind(user.id).all()).results.map((x) => x.event_id));
    const regs = {};
    for (const s of await T.summaries(env)) if (!s.never && (!teams || teams.has(s.ev))) regs[s.ev] = { open: s.open, n: s.n };
    return json({ regs });
  }

  const ev = await trainingRow(env, parts[0]);
  if (!ev) return json({ error: "not found" }, 404);
  const manage = await manages(env, request, user, ev);

  // ---- one training, whole: a past one chosen in the page's list (the list gives the past ones in short) ----------------------
  if (parts.length === 2 && parts[1] === "view") {
    if (method !== "GET") return json({ error: "method" }, 405);
    const who = { orgs: await orgIds(env, user), ...(await codesOf(env, request, user)) };
    const r = await T.getReg(env, ev.id), past = ev.date < today;
    const org = r?.org || (await orgOfEvent(env, request, ev).catch(() => null))?.id || 0;
    await prime(env, who, [org]);
    // a past training is opened by its access whatever its sign-up became (one without a list: as « club et code »)
    const rr = { ev: ev.id, org, access: "clubcode", people: [], ...(r || {}), ...(past ? { open: true } : {}) };
    const full = manage || ((past || !!r) && sees(rr, who));
    const an = await analysisOf(env, ev), noreg = !r || !!r.never;
    if (full) return json({ session: { ...T.view(ev, r || { people: [], open: false, access: "clubcode" }, { ...mine, manage, club: clubName(ev) }), analysis: an, noreg } });
    // listed and not opened: no name, no analysis
    if (!lists(who, org) || !(past || r?.open)) return json({ error: "not found" }, 404);
    return json({ session: { ...T.lockedView(ev, r, clubName(ev), mine), analysisLocked: !!an, noreg } });
  }

  // ---- has the list changed? (the pages ask every few seconds, and read it again when it has) --------------------------------
  if (parts.length === 2 && parts[1] === "stamp") {
    if (method !== "GET") return json({ error: "method" }, 405);
    const r = await T.getReg(env, ev.id), who = { orgs: await orgIds(env, user), ...(await codesOf(env, request, user)) };
    await prime(env, who, [r?.org]);
    if (!r || (!manage && !sees(r, who))) return json({ error: "not found" }, 404);
    return json({ v: r.updated || "" });
  }

  // ---- the team's side: the sign-up's settings ----------------------------------------------------------------------------
  if (parts.length === 1) {
    if (!manage) return json({ error: "forbidden" }, 403);
    const org = await orgOfEvent(env, request, ev).catch(() => null);
    // the club's own link, made at the first need
    const clubLink = org ? await clubLinkOf(env, org) : null;
    // (a list held since the event's creation for its access alone — `never` — reads as none: « Ouvrir les inscriptions »)
    const out = (r) => ({ clubLink, access: T.accessOf(r), pass: r?.pass || clubLink?.pass || "", event: { id: ev.id, name: ev.name, date: ev.date, club: clubName(ev), clubCode: org?.cc === "FR" && org.kind === "club" ? org.code : "" }, org: org ? { id: org.id, name: org.name } : null, today,
      reg: r && !r.never ? { ...T.view(ev, r, { ...mine, manage: true, club: clubName(ev) }), code: r.code } : null,
      // what the assistant kept of a list not yet opened
      draft: r && r.never ? Object.fromEntries(["access", "time", "place", "lat", "lon", "url", "deadline", "note"].map((k) => [k, r[k] ?? (k === "lat" || k === "lon" ? null : "")])) : null });
    if (method === "GET") {
      const r = await T.getReg(env, ev.id);
      await syncTraining(env, ev, T.accessOf(r), org).catch(() => {});       // (its analysis of before this rule: brought in line)
      return json(out(r));
    }
    if (method === "PUT") {
      if (!(await allow(env, `ct:set:${user.id}`, 300, 86400))) return json({ error: "rate" }, 429);
      const b = (await readBody(request)) || {};
      let saved = null;
      const res = await T.mutate(env, ev.id, (r) => {
        // { access, hold: true }: who may open the training, said when the event is created or changed in « Modifier ». A new
        // list waits, unopened, until its organisers publish it (owner, 2026-12-03 — from 2026-12-01 it was open at once): the
        // « Inscriptions » tab's assistant opens on its first visit; an existing list keeps its state
        if (b.hold) {
          if (T.ACCESS.includes(b.access)) r.access = b.access;
          // the training's own code (owner, 2026-12-04), typed under the access; one made when the access takes a code
          const pass = String(b.pass || "").trim().toLowerCase();
          if (pass && !T.PASS.test(pass)) return { error: "pass" };
          if (pass) r.pass = pass;
          else if (!r.pass && (r.access === "code" || r.access === "clubcode")) r.pass = T.randomId(6);
          if (r.fresh) { r.never = true; r.open = false; }
          delete r.fresh;
          r.org = org?.id || 0;
          saved = r;
          return {};
        }
        const f = fieldsOf(b, r);
        if (f.error) return f;
        // { keep: true } (the assistant, step by step or given up): what is typed kept, the list still unopened
        if (b.keep && (r.never || r.fresh)) {
          delete r.fresh;
          Object.assign(r, f.fields, { open: false, never: true, org: org?.id || 0 });
          saved = r;
          return {};
        }
        if (r.never && b.open === undefined) f.fields.open = true;
        delete r.never; delete r.fresh;
        Object.assign(r, f.fields, { org: org?.id || 0 });
        if (!r.pass && (r.access === "code" || r.access === "clubcode")) r.pass = T.randomId(6);
        saved = r;
        return {};
      }, () => ({ ev: ev.id, org: org?.id || 0, open: true, fresh: true, access: "clubcode", code: T.randomId(12), by: user.id, byName: user.display_name || "", created: nowIso(), people: [] }));
      if (!res.error) await syncTraining(env, ev, T.accessOf(saved), org).catch(() => {});
      return res.error ? json(res, res.error === "busy" ? 409 : 400) : json(out(saved));
    }
    return json({ error: "method" }, 405);
  }

  if (parts.length !== 2 || method !== "POST") return json({ error: "not found" }, 404);
  // ---- the club's address under another name (ozimut.com/e/<name>): the one of before stops working ------------------------
  if (parts[1] === "slug") {
    if (!manage) return json({ error: "forbidden" }, 403);
    if (!(await allow(env, `ct:code:${user.id}`, 20, 86400))) return json({ error: "rate" }, 429);
    const org = await orgOfEvent(env, request, ev).catch(() => null);
    if (!org) return json({ error: "not found" }, 404);
    const res = await T.setClubSlug(env, org.id, ((await readBody(request)) || {}).slug);
    return res.error ? json(res, res.error === "taken" ? 409 : 400) : json({ clubLink: await clubLinkOf(env, org) });
  }
  // ---- the training's code changed (owner, 2026-12-04: a code a training, no longer the club's): the one before opens nothing
  if (parts[1] === "pass") {
    if (!manage) return json({ error: "forbidden" }, 403);
    if (!(await allow(env, `ct:code:${user.id}`, 20, 86400))) return json({ error: "rate" }, 429);
    const pass = String(((await readBody(request)) || {}).pass || "").trim().toLowerCase();
    if (!T.PASS.test(pass)) return json({ error: "pass" }, 400);
    const res = await T.mutate(env, ev.id, (r) => { r.pass = pass; return { pass }; });
    if (res.error) return json(res, 404);
    const org = await orgOfEvent(env, request, ev).catch(() => null);
    const r = await T.getReg(env, ev.id);
    await syncTraining(env, ev, T.accessOf(r), org).catch(() => {});
    return json({ pass });
  }
  // ---- a code typed: is it the training's (else, a training of before, its club's)? (the page keeps it and sends it) ----
  if (parts[1] === "unlock") {
    if (!user) return json({ error: "login required" }, 401);
    if (!(await allow(env, `ct:unl:${user.id}`, 30, 3600))) return json({ error: "rate" }, 429);
    const code = String(((await readBody(request)) || {}).code || "").trim().toLowerCase();
    const reg = await T.getReg(env, ev.id);
    const org = reg?.org || (await orgOfEvent(env, request, ev).catch(() => null))?.id || 0;
    const pass = T.PASS.test(code) ? await T.passOf(env, reg, org) : "";
    return pass && pass === code ? json({ ok: true }) : json({ error: "code" }, 400);
  }
  // ---- a new code: the link handed out before stops working ----------------------------------------------------------------
  if (parts[1] === "code") {
    if (!manage) return json({ error: "forbidden" }, 403);
    if (!(await allow(env, `ct:code:${user.id}`, 20, 86400))) return json({ error: "rate" }, 429);
    const code = T.randomId(12);
    const res = await T.mutate(env, ev.id, (r) => { r.code = code; return { code }; });
    // the club's own link changes with it: every training of the club then needs the new one
    const org = res.error ? null : await orgOfEvent(env, request, ev).catch(() => null);
    if (org) { await T.renewClubCode(env, org.id); res.clubLink = await clubLinkOf(env, org); }
    return json(res, res.error ? 404 : 200);
  }

  // ---- a name added, a name taken back ---------------------------------------------------------------------------------
  if (parts[1] !== "join" && parts[1] !== "leave") return json({ error: "not found" }, 404);
  const b = (await readBody(request)) || {};
  const limit = user ? await allow(env, `ct:j:${user.id}`, 200, 3600) : await allow(env, `ct:jv:${clientIp(request)}`, 120, 3600);
  if (!limit) return json({ error: "rate" }, 429);
  const who = { orgs: await orgIds(env, user), ...(await codesOf(env, request, user)) };
  await prime(env, who, [(await T.getReg(env, ev.id))?.org]);
  // the list as the asker may see it: whole, or — someone who signs up from the club's link without opening the training — their
  // own names alone (owner, 2026-12-01)
  const blind = (r) => !manage && !sees(r, who) && lists(who, r.org) && !!r.open && T.accessOf(r) !== "club";
  const shown = (r) => (!manage && !sees(r, who) ? T.lockedView(ev, r, clubName(ev), mine) : T.view(ev, r, { ...mine, manage, club: clubName(ev) }));
  const status = (e) => (e === "not found" ? 404 : e === "forbidden" ? 403 : e === "already" || e === "busy" ? 409 : 400);
  if (parts[1] === "join") {
    const asOrg = b.as === "org" && manage;
    const name = line(b.name, 64), club = line(b.club, 80), note = line(b.note, 160);
    if (name.length < 2) return json({ error: "name" }, 400);
    // a first name and a surname (owner, 2026-12-01: « Pascale » alone came in), but for the team's own additions (a guest)
    if (!asOrg && name.split(/\s+/).filter(Boolean).length < 2) return json({ error: "fullname" }, 400);
    const words = (s) => String(s || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).sort().join(" ");
    const self = !!user && !asOrg && words(name) === words(user.display_name);
    if (!user && !kh) return json({ error: "key" }, 400);
    const same = `${nameKey(name)}|${nameKey(club)}`;
    const res = await T.mutate(env, ev.id, (r) => {
      if (!manage && !sees(r, who) && !blind(r)) return { error: "forbidden" };
      if (ev.date < today && !manage) return { error: "past" };
      if (r.people.length >= T.MAX_PEOPLE) return { error: "full" };
      if (r.people.some((p) => `${nameKey(p.name)}|${nameKey(p.club)}` === same)) return { error: "already" };
      r.people.push({ id: T.randomId(8), name, club, note, uid: user?.id || 0, kh: user ? null : kh, org: asOrg, at: nowIso(),
        byName: user?.display_name || "", self });
      return { session: shown(r) };
    });
    return json(res, res.error ? status(res.error) : 200);
  }
  // (the team takes several back at once: { pids })
  const pids = new Set(Array.isArray(b.pids) && manage ? b.pids.slice(0, T.MAX_PEOPLE).map(String) : [String(b.pid || "")]);
  const res = await T.mutate(env, ev.id, (r) => {
    const gone = manage || sees(r, who) || lists(who, r.org) ? r.people.filter((x) => pids.has(x.id)) : [];
    if (!gone.length) return { error: "not found" };
    if (!manage && !gone.every((p) => (user && p.uid === user.id && !p.org) || (!!kh && p.kh === kh))) return { error: "forbidden" };
    r.people = r.people.filter((x) => !pids.has(x.id));
    return { session: shown(r) };
  });
  return json(res, res.error ? status(res.error) : 200);
}
