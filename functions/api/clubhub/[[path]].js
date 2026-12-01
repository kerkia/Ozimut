// /api/clubhub/<org>/… — the members' area of a club's site (docs/sites/design.md « The members' area »; the page is
// site/assets/sitekit/members.js). Signed-in members in force of the org only (_lib/orgs.js rights `member`); officers by right:
// `entries` (the club's entries officer: collections), `site` or `manage` (documents), `manage` (the person to call, removing
// anyone's ad or message). Storage R2 only: _lib/clubhub.js. A demo account reads, never writes.
//   GET    me                                  { org, me: { uid, first, last, name, licence, cat, card }, rights, groups }:
//                                              to any signed-in account (`rights.member` false: not a member)
//   GET    card                                one's card and what the account gives (name, licence, category, e-mail): read-only
//   PUT    card                                { phone, mail, showMail, showPhone, sex, cards: [{ no, label, def }], emergency: { name, phone } }
//   PUT    card/photo                          the photo (an image ≤ 600 KB, made small by the browser); DELETE card/photo
//   GET    photo/<uid>                         a member's photo (members)
//   GET    directory                           { members: [{ uid, first, last, cat, officer, roles, junior, photo, cards,
//                                              mail?, phone?, emergency? }] } — e-mail and phone where the member shows them,
//                                              the person to call to managers only
//   GET    runners                             one's « Mes coureurs » (booking_runners): who one may sign up beside oneself
//   GET    races                               (entries) { races: [the club's coming calendar races: { id, agendaId, date, end?,
//                                              name, place, discipline, level, organised, deadline?, url? }] } (sitedata.clubRaces)
//   GET    collect                             { collects: [the collections to come and of the last 30 days, whole],
//                                              past: [older ones, summaries] }
//   POST   collect                             (entries) { race: { id?, name, date, end?, place, discipline, level, url? },
//                                              circuits: [{ name, km?, note? }], deadline, clubDeadline, prices?: { adult,
//                                              young, rent, lodging, meal }, options: { carshare, lodging, meal }, note,
//                                              kind?: "race"|"relay" } -> { collect }
//   GET    collect/<id>                        { collect }
//   PUT    collect/<id>                        (entries) the fields above, and { state: "open"|"closed" } (close, reopen)
//   DELETE collect/<id>                        (entries) a collection without entries (or ?force=1)
//   POST   collect/<id>/entries                { who: "me" | { runner: <Mes coureurs id> } | { member: <uid> }, circuit,
//                                              card: "<no>"|"rent", options: { seats?, from?, need?, lodging?, meal? },
//                                              remark, cat?, avail? (relay: yes|maybe|no) } -> { entry } — one entry a person
//                                              (409 { error: "already", entry }); « late » after the club's deadline
//   PUT    collect/<id>/entries/<eid>          the same fields (one's own entry, one made, or an officer's)
//   DELETE collect/<id>/entries/<eid>          takes it back (once sent: kept, marked cancelled; officer ?purge=1 removes)
//   GET    collect/<id>/export                 (entries) { rows, checks } in the federation form's order: licence, nom,
//                                              prénom, catégorie, circuit, puce; ?format=csv&lang=fr: « ; », UTF-8 with BOM
//   POST   collect/<id>/sent                   (entries) { on: true|false }: marked typed on the federation's site, who and when
//   GET    docs                                { docs: [{ id, title, kind, name, type, size, at, by }] }
//   POST   docs                                (site or manage) the file as the body; headers X-File-Name, X-Title, X-Kind
//                                              (encodeURIComponent); ≤ 20 MB; PDF, images, office files
//   GET    docs/<id>                           the file; DELETE docs/<id> (site or manage)
//   GET    board                               { ads, carshare: [{ collect, race, offers, needs }] }
//   POST   board                               { title, text } an ad | { seat: { collect, entry } } a seat asked in a car
//   DELETE board/ad/<id>                       one's own ad (manage: any); DELETE board/seat/<collect>/<entry> one's own request
//   GET    messages                            { groups: [{ id, read, post, n, last }] }
//   GET    messages/<group>                    { msgs, post } (all, juniors, competitors, committee)
//   POST   messages/<group>                    { text }; DELETE messages/<group>/<id> (one's own; manage: any)
import { allow, currentUser, isAdmin, json, readBody } from "../../_lib/api.js";
import { orgById, rolesOf, rightsOf, ready as orgsReady, inForce, roleSet } from "../../_lib/orgs.js";
import { categoryOf } from "../../_lib/entries.js";
import { payerFor } from "../../_lib/clubpolicy.js";
import * as H from "../../_lib/clubhub.js";
import { clubRaces } from "../../_lib/sitedata.js";

const no = (error, status = 400, more = {}) => json({ error, ...more }, status);
const STATUS = { "not found": 404, forbidden: 403, already: 409, busy: 503, past: 409, full: 409, "too many": 409 };
const done = (r) => (r?.error ? no(r.error, STATUS[r.error] || 400, r.entry ? { entry: r.entry } : {}) : json(r));
const isJunior = (cat) => { const n = Number(String(cat || "").replace(/^[A-Za-z]+/, "")); return Number.isFinite(n) && n > 0 && n <= 20; };
const nameOf = (u) => `${u.first_name || ""} ${u.last_name || ""}`.trim() || u.display_name || "";

/** The asker's rights in the org: member, manage, organise, entries, site, treasure (administrators: all). */
async function rightsIn(env, user, org) {
  if (isAdmin(env, user)) return { member: true, manage: true, organise: true, map: true, treasure: true, entries: true, site: true, write: true };
  const r = rightsOf(await rolesOf(env, user.id, org.id).catch(() => null));
  // before the rights `entries` and `site` exist in _lib/orgs.js RIGHTS: the organisers collect, the managers publish
  r.entries = r.entries ?? (r.organise || r.manage);
  r.site = r.site ?? r.manage;
  return r;
}
/** The account's category, from its year of birth and the sex its card gives. */
const catOf = (org, birth, card) => categoryOf(org.cc || "FR", birth, card?.sex || "", new Date().getUTCFullYear());

async function cardOf(env, org, uid) { return (await H.readJson(env, H.keyOf(org.id, "cards", uid))) || H.emptyCard(); }

/** A person to sign up, resolved: { person } or { error }. */
async function personFor(env, org, user, who) {
  if (who === "me" || !who) {
    const card = await cardOf(env, org, user.id);
    return { person: { kind: "self", uid: user.id, first: user.first_name || user.display_name || "", last: user.last_name || "",
      licence: /^\d+$/.test(String(user.licence || "")) ? String(user.licence) : "", cat: catOf(org, user.birth_year, card), card: H.defaultCard(card) } };
  }
  if (who.runner) {
    let r = null;
    try { r = await env.DB.prepare("SELECT * FROM booking_runners WHERE id = ? AND user_id = ?").bind(Number(who.runner), user.id).first(); } catch (e) { r = null; }
    if (!r) return { error: "who" };
    if (r.self) return personFor(env, org, user, "me");
    return { person: { kind: "runner", runner: r.id, uid: 0, first: r.first_name, last: r.last_name, licence: r.licence || "", cat: "", card: r.card || "" } };
  }
  if (who.member) {
    const uid = Number(who.member);
    const m = await env.DB.prepare(`SELECT m.state, m.until, m.roles, u.id, u.first_name, u.last_name, u.display_name, u.licence, u.birth_year
      FROM org_members m JOIN users u ON u.id = m.user_id WHERE m.org_id = ? AND m.user_id = ?`).bind(org.id, uid).first().catch(() => null);
    if (!m || !inForce(m)) return { error: "who" };
    const card = await cardOf(env, org, uid);
    return { person: { kind: "member", uid, first: m.first_name || m.display_name || "", last: m.last_name || "",
      licence: /^\d+$/.test(String(m.licence || "")) ? String(m.licence) : "", cat: catOf(org, m.birth_year, card), card: H.defaultCard(card) } };
  }
  return { error: "who" };
}

/** The org's members in force with their accounts: [{ uid, first, last, cat, roles, junior }] and { uid: e-mail }. */
async function membersOf(env, org) {
  const { results } = await env.DB.prepare(`SELECT m.user_id, m.roles, m.state, m.until, u.first_name, u.last_name, u.display_name, u.email, u.birth_year
    FROM org_members m JOIN users u ON u.id = m.user_id WHERE m.org_id = ? AND m.state = 'ok' AND u.status = 'active' LIMIT 3000`).bind(org.id).all();
  const live = results.filter(inForce);
  const cards = {};
  await Promise.all(live.map(async (m) => { cards[m.user_id] = await cardOf(env, org, m.user_id); }));
  const email = {};
  const members = live.map((m) => {
    email[m.user_id] = m.email;
    const cat = catOf(org, m.birth_year, cards[m.user_id]);
    return { uid: m.user_id, first: m.first_name || m.display_name || "", last: m.last_name || "", cat, roles: [...roleSet(m.roles)].filter((x) => x !== "claim"), junior: isJunior(cat) };
  });
  return { members, cards, email };
}

/** The collections of the org: those to come and of the last 30 days whole, the older ones as summaries. */
async function collectsOf(env, org, today) {
  const from = new Date(`${today}T12:00:00Z`); from.setUTCDate(from.getUTCDate() - 30);
  const since = from.toISOString().slice(0, 10);
  const recent = [], past = [];
  let cursor;
  do {
    const l = await env.BUCKET.list({ prefix: `${H.prefix(org.id)}collect/`, cursor, limit: 1000, include: ["customMetadata"] });
    for (const o of l.objects) {
      const m = o.customMetadata || {}, id = o.key.split("/").pop().replace(/\.json$/, "");
      if ((m.end || m.date || "") >= since) recent.push(o.key);
      else past.push({ id, name: m.name || "", date: m.date || "", state: m.state || "", kind: m.kind || "race", n: Number(m.n || 0) });
    }
    cursor = l.truncated ? l.cursor : undefined;
  } while (cursor);
  const collects = (await Promise.all(recent.slice(0, 60).map((k) => H.readJson(env, k)))).filter(Boolean);
  collects.sort((a, b) => a.race.date.localeCompare(b.race.date));
  past.sort((a, b) => b.date.localeCompare(a.date));
  return { collects, past: past.slice(0, 200) };
}

export async function onRequest(ctx) {
  const { request, env, params } = ctx;
  if (!env.DB || !env.BUCKET) return no("server not configured", 500);
  if (!(await orgsReady(env))) return no("not ready", 503);
  const user = await currentUser(request, env);
  if (!user) return no("unauthorised", 401);
  const parts = [].concat(params.path || []).map(String);
  const org = await orgById(env, parts.shift());
  if (!org) return no("not found", 404);
  const method = request.method;
  const rights = await rightsIn(env, user, org);
  const [what, id, sub, sid] = parts;
  const today = H.parisToday();
  const actor = { uid: user.id, name: nameOf(user), officer: !!rights.entries, manager: !!rights.manage };

  if (what === "me" && method === "GET") {
    const card = rights.member ? await cardOf(env, org, user.id) : null;
    return json({ org: { id: org.id, name: org.name, cc: org.cc, kind: org.kind },
      me: { uid: user.id, first: user.first_name || "", last: user.last_name || "", name: actor.name, licence: user.licence || "",
        cat: card ? catOf(org, user.birth_year, card) : "", card: card ? H.defaultCard(card) : "", emergency: !!card?.emergency, demo: !!user.demo_until },
      rights, groups: H.GROUPS.map((g) => ({ id: g, ...H.groupRights(g, rights) })) });
  }
  if (!rights.member) return no("member", 403);
  if (!["GET", "HEAD"].includes(method)) {
    if (user.demo_until) return no("demo", 403);
    if (!(await allow(env, `hub:w:${user.id}`, 400, 3600))) return no("rate", 429);
  } else if (!(await allow(env, `hub:r:${user.id}`, 2000, 3600))) return no("rate", 429);

  // ---- one's card --------------------------------------------------------------------------------------------------------
  if (what === "card") {
    const key = H.keyOf(org.id, "cards", user.id);
    if (id === "photo") {
      const pkey = `${H.prefix(org.id)}photos/${user.id}`;
      if (method === "PUT") {
        const type = String(request.headers.get("Content-Type") || "").split(";")[0];
        if (!["image/jpeg", "image/png", "image/webp"].includes(type)) return no("type");
        const buf = await request.arrayBuffer();
        if (!buf.byteLength || buf.byteLength > H.PHOTO_MAX) return no("size", 413);
        await env.BUCKET.put(pkey, buf, { httpMetadata: { contentType: type } });
        return done(await H.mutateJson(env, key, (c) => { c.photo = String(Date.now()); return { photo: c.photo }; }, H.emptyCard));
      }
      if (method === "DELETE") {
        await env.BUCKET.delete(pkey);
        return done(await H.mutateJson(env, key, (c) => { c.photo = ""; return {}; }, H.emptyCard));
      }
      return no("method", 405);
    }
    if (method === "GET") {
      const card = await cardOf(env, org, user.id);
      return json({ card, account: { first: user.first_name || "", last: user.last_name || "", name: user.display_name || "", licence: user.licence || "",
        birthYear: user.birth_year || null, cat: catOf(org, user.birth_year, card), email: user.email || "" } });
    }
    if (method === "PUT") {
      const b = (await readBody(request)) || {};
      let saved = null;
      const r = await H.mutateJson(env, key, (c) => { Object.assign(c, H.cleanCard(b, c)); saved = c; return {}; }, H.emptyCard);
      return r.error ? done(r) : json({ card: saved, cat: catOf(org, user.birth_year, saved) });
    }
    return no("method", 405);
  }
  if (what === "photo" && method === "GET") {
    const o = await env.BUCKET.get(`${H.prefix(org.id)}photos/${Number(id) || 0}`);
    if (!o) return no("not found", 404);
    return new Response(o.body, { headers: { "Content-Type": o.httpMetadata?.contentType || "image/jpeg", "Cache-Control": "private, max-age=3600" } });
  }

  // ---- the directory -----------------------------------------------------------------------------------------------------
  if (what === "directory" && method === "GET") {
    const { members, cards, email } = await membersOf(env, org);
    return json({ members: H.directoryRows(members, cards, { uid: user.id, manager: !!rights.manage }, email) });
  }
  if (what === "runners" && method === "GET") {
    let rows = [];
    try { rows = (await env.DB.prepare("SELECT id, first_name, last_name, licence, card, self FROM booking_runners WHERE user_id = ? ORDER BY self DESC, id").bind(user.id).all()).results; } catch (e) { rows = []; }
    return json({ runners: rows.filter((r) => !r.self).map((r) => ({ id: r.id, first: r.first_name, last: r.last_name, licence: r.licence || "", card: r.card || "" })) });
  }

  // ---- the club's coming calendar races, to open a collection from ----------------------------------------------------------
  if (what === "races" && method === "GET") {
    if (!rights.entries) return no("forbidden", 403);
    if (org.kind && org.kind !== "club") return json({ races: [] });
    return json({ races: await clubRaces(env, { org: org.id, code: org.code, cc: org.cc }).catch(() => []) });
  }

  // ---- collections ---------------------------------------------------------------------------------------------------------
  if (what === "collect") {
    if (!id) {
      if (method === "GET") return json({ ...(await collectsOf(env, org, today)), today });
      if (method === "POST") {
        if (!rights.entries) return no("forbidden", 403);
        const f = H.cleanCollect((await readBody(request)) || {});
        if (f.error) return no(f.error);
        const c = H.newCollect(org.id, f.collect, actor);
        await env.BUCKET.put(H.keyOf(org.id, "collect", c.id), JSON.stringify(c), { httpMetadata: { contentType: "application/json; charset=utf-8" },
          customMetadata: H.collectMeta(c) });
        return json({ collect: c });
      }
      return no("method", 405);
    }
    if (!H.ID.test(id)) return no("not found", 404);
    const key = H.keyOf(org.id, "collect", id);
    const change = (fn) => H.mutateJson(env, key, fn, null, H.collectMeta);
    if (!sub) {
      if (method === "GET") { const c = await H.readJson(env, key); return c ? json({ collect: c, today }) : no("not found", 404); }
      if (!rights.entries) return no("forbidden", 403);
      if (method === "PUT") {
        const b = (await readBody(request)) || {};
        let saved = null;
        const r = await change((c) => {
          if (b.race || b.circuits || b.deadline !== undefined || b.clubDeadline !== undefined || b.options || b.prices || b.note !== undefined || b.kind) {
            const f = H.cleanCollect(b, c);
            if (f.error) return f;
            Object.assign(c, f.collect);
          }
          if (b.state === "closed" || b.state === "open") c.state = b.state;
          saved = c; return {};
        });
        return r.error ? done(r) : json({ collect: saved });
      }
      if (method === "DELETE") {
        const c = await H.readJson(env, key);
        if (!c) return no("not found", 404);
        if ((c.entries || []).some((e) => !e.cancelled) && new URL(request.url).searchParams.get("force") !== "1") return no("entries", 409);
        await env.BUCKET.delete(key);
        return json({ removed: id });
      }
      return no("method", 405);
    }
    if (sub === "entries") {
      if (method === "POST" && !sid) {
        const b = (await readBody(request)) || {};
        const who = await personFor(env, org, user, b.who);
        if (who.error) return no(who.error);
        let out = null;
        const r = await change((c) => { out = H.addEntry(c, who.person, b, actor, today); return out.error ? out : {}; });
        if (r.error) return done(r);
        // who pays: the club's policy (_lib/clubpolicy.js), when its accounts exist; nothing said otherwise
        try {
          const c = await H.readJson(env, key);
          const p = await payerFor(env, request, { licence: who.person.licence, user_id: who.person.uid || null, org_id: org.id }, { id: `hub-${id}`, name: c?.race?.name || "" });
          if (p?.payer) await change((cc) => { const e = cc.entries.find((x) => x.id === out.entry.id); if (!e) return { unchanged: true }; e.payer = p.payer; out.entry = e; return {}; });
        } catch (e) { /* club accounts not migrated: no payer */ }
        return json({ entry: out.entry });
      }
      if (sid && method === "PUT") {
        const b = (await readBody(request)) || {};
        let out = null;
        const r = await change((c) => { out = H.editEntry(c, sid, b, actor, today); return out.error ? out : {}; });
        return r.error ? done(r) : json(out);
      }
      if (sid && method === "DELETE") {
        const purge = new URL(request.url).searchParams.get("purge") === "1";
        let out = null;
        const r = await change((c) => { out = H.removeEntry(c, sid, actor, { purge }); return out.error ? out : {}; });
        return r.error ? done(r) : json(out);
      }
      return no("method", 405);
    }
    if (sub === "export" && method === "GET") {
      if (!rights.entries) return no("forbidden", 403);
      const c = await H.readJson(env, key);
      if (!c) return no("not found", 404);
      const url = new URL(request.url), lang = url.searchParams.get("lang") || "fr";
      const x = H.exportList(c, lang);
      if (url.searchParams.get("format") === "csv") {
        const file = `inscriptions-${String(c.race.date)}-${H.safeName(c.race.name).replace(/\s+/g, "-").toLowerCase()}.csv`;
        return new Response(x.csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Cache-Control": "no-store",
          "Content-Disposition": `attachment; filename="${file.replace(/[^\w.-]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(file)}` } });
      }
      return json({ rows: x.rows, checks: x.checks });
    }
    if (sub === "sent" && method === "POST") {
      if (!rights.entries) return no("forbidden", 403);
      const b = (await readBody(request)) || {};
      let out = null;
      const r = await change((c) => { out = H.markSent(c, b.on !== false, actor); return {}; });
      return r.error ? done(r) : json(out);
    }
    return no("not found", 404);
  }

  // ---- documents -----------------------------------------------------------------------------------------------------------
  if (what === "docs") {
    const may = !!(rights.site || rights.manage);
    const dp = `${H.prefix(org.id)}docs/`;
    if (!id && method === "GET") {
      const docs = [];
      let cursor;
      do {
        const l = await env.BUCKET.list({ prefix: dp, cursor, limit: 1000, include: ["customMetadata"] });
        for (const o of l.objects) {
          const m = o.customMetadata || {};
          docs.push({ id: o.key.slice(dp.length), title: m.title || m.name || "", kind: m.kind || "other", name: m.name || "", type: m.type || "", size: o.size, at: m.at || "", by: m.byName || "" });
        }
        cursor = l.truncated ? l.cursor : undefined;
      } while (cursor);
      return json({ docs: docs.sort((a, b) => b.at.localeCompare(a.at)), may });
    }
    if (!id && method === "POST") {
      if (!may) return no("forbidden", 403);
      const dec = (h) => { try { return decodeURIComponent(request.headers.get(h) || ""); } catch (e) { return ""; } };
      const name = H.safeName(dec("X-File-Name")), t = H.docType(name, String(request.headers.get("Content-Type") || "").split(";")[0]);
      if (!t) return no("type");
      const size = Number(request.headers.get("Content-Length") || 0);
      if (size > H.DOC_MAX) return no("size", 413);
      const buf = await request.arrayBuffer();
      if (!buf.byteLength || buf.byteLength > H.DOC_MAX) return no("size", 413);
      const did = H.randomId(12), kind = H.DOC_KINDS.includes(dec("X-Kind")) ? dec("X-Kind") : "other";
      const meta = { name, title: H.safeName(dec("X-Title") || name.replace(/\.[^.]+$/, "")), kind, type: t.type, at: H.nowIso(), by: String(user.id), byName: actor.name.slice(0, 80) };
      await env.BUCKET.put(dp + did, buf, { httpMetadata: { contentType: t.type }, customMetadata: meta });
      return json({ doc: { id: did, ...meta, size: buf.byteLength } });
    }
    if (id && /^[a-z2-9]{12}$/.test(id)) {
      if (method === "GET") {
        const o = await env.BUCKET.get(dp + id);
        if (!o) return no("not found", 404);
        const n = o.customMetadata?.name || "document";
        return new Response(o.body, { headers: { "Content-Type": o.httpMetadata?.contentType || "application/octet-stream", "Cache-Control": "private, no-store",
          "Content-Disposition": `attachment; filename="${n.replace(/[^\w.-]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(n)}`, "X-Content-Type-Options": "nosniff" } });
      }
      if (method === "DELETE") {
        if (!may) return no("forbidden", 403);
        await env.BUCKET.delete(dp + id);
        return json({ removed: id });
      }
    }
    return no("not found", 404);
  }

  // ---- board -----------------------------------------------------------------------------------------------------------------
  if (what === "board") {
    const key = `${H.prefix(org.id)}board.json`;
    const change = (fn) => H.mutateJson(env, key, (d) => { d.ads ||= []; d.seats ||= []; return fn(d); }, H.emptyBoard);
    if (method === "GET" && !id) {
      const board = (await H.readJson(env, key)) || H.emptyBoard();
      const { collects } = await collectsOf(env, org, today);
      return json({ ads: board.ads || [], carshare: H.carshare(collects, { ads: [], seats: board.seats || [] }, user.id, today) });
    }
    if (method === "POST" && !id) {
      const b = (await readBody(request)) || {};
      if (b.seat) {
        const c = await H.readJson(env, H.keyOf(org.id, "collect", String(b.seat.collect || "")));
        const e = c?.entries?.find((x) => x.id === b.seat.entry && x.options?.seats && !x.cancelled);
        if (!e) return no("not found", 404);
        return done(await change((d) => H.askSeat(d, c.id, e.id, actor)));
      }
      let out = null;
      const r = await change((d) => { out = H.addAd(d, b, actor); return out; });
      return r.error ? done(r) : json(out);
    }
    if (method === "DELETE" && id === "ad" && sub) return done(await change((d) => H.removeAd(d, sub, actor)));
    if (method === "DELETE" && id === "seat" && sub && sid) return done(await change((d) => H.dropSeat(d, sub, sid, actor)));
    return no("not found", 404);
  }

  // ---- messages --------------------------------------------------------------------------------------------------------------
  if (what === "messages") {
    if (!id && method === "GET") {
      const groups = await Promise.all(H.GROUPS.map(async (g) => {
        const gr = H.groupRights(g, rights);
        const d = gr.read ? (await H.readJson(env, H.keyOf(org.id, "messages", g))) || { msgs: [] } : { msgs: [] };
        return { id: g, ...gr, n: d.msgs.length, last: d.msgs.length ? d.msgs[d.msgs.length - 1] : null };
      }));
      return json({ groups });
    }
    if (!H.GROUPS.includes(id)) return no("not found", 404);
    const gr = H.groupRights(id, rights);
    if (!gr.read) return no("forbidden", 403);
    const key = H.keyOf(org.id, "messages", id);
    if (method === "GET" && !sub) return json({ msgs: ((await H.readJson(env, key)) || { msgs: [] }).msgs, post: gr.post });
    if (method === "POST" && !sub) {
      if (!gr.post) return no("forbidden", 403);
      const b = (await readBody(request)) || {};
      let out = null;
      const r = await H.mutateJson(env, key, (d) => { out = H.postMessage(d, b, actor); return out; }, () => ({ msgs: [] }));
      return r.error ? done(r) : json(out);
    }
    if (method === "DELETE" && sub) return done(await H.mutateJson(env, key, (d) => H.removeMessage(d, sub, actor)));
    return no("method", 405);
  }
  return no("not found", 404);
}
