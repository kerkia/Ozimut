// /api/virtual/events/… — « Virtually »'s events (Coach › Virtually › Orga; owner, 2026-11-11): an organiser makes a virtual race
// from their own OCAD map (an administrator also from the LiDAR alone, without a map), as a training or a competition.
//   GET    events                         the events this visitor or account may see: the published ones (trainings to
//                                         everyone, visitors without an account too; competitions to accounts), and an
//                                         account's own (any state; an administrator: all) — [{ id, name, type, … , played }]
//   GET    events/<id>                    one event; its organisers also get its build's progress
//   POST   events { name, type, from, to, source, courses, area }   a new event (a draft); source "ocad" or "lidar"
//                                         (administrators: area { lat, lon, size } in metres), courses "proposed" or "file"
//   PUT    events/<id> { name, type, from, to, published, env, mapOpt, ghosts, format }   its settings; env { weather, time, lamp, season } the race's
//                                         conditions (owner, 2026-11-12: clear | overcast | rain | fog | snow; day | dusk | night;
//                                         a night's headlamp normal | strong), drawn by games/vweather.js
//   PUT    events/<id>/file/<map.ocd|map.ozmap|courses.ocd|courses.xml> the organiser's files (the body), kept privately in R2; the
//                                         map an OCAD file or a Carto map (.ozmap, 2026-12-09), the one sent last replacing the other
//   PUT    events/<id> { orgMap: { org, map, version } | null }      its map a club's (docs/clubs/design.md §2): the account may use
//                                         that map in Pixel, its use written down (rights.pixel); sent after its map.ocd (which
//                                         clears it)
//   POST   events/<id>/build              the race package made by the workflow virtually.yml (GH_DISPATCH_TOKEN)
//   DELETE events/<id>                    the event, its files, its package, its runs and its registrations (api/virtual/comp)
//   GET    events/<id>/pkg/<file>         its package (as virtual/<race>/ for the built-in maps), to whoever may play it
//   GET    events/<id>/runs               its results: [{ course, name, t, sp, d, at, help, mine }]
//   POST   events/<id>/runs { course, t, sp, d, help, seed, route }   a run: a training's as often as one likes, a
//                                         competition's once per account and course (409 « already run »), within its dates
// Storage, R2 only (cn-state): virtual-events/<id>.json (the event; its summary in custom metadata, one list for the events),
// virtual-events/<id>/<file> (the organiser's files: never served), virtual-ev/<id>/<file> (the package the workflow makes),
// virtual-build/<id>.json (a build asked for, its progress written by the workflow), and the runs as the built-in maps' runs
// (api/virtual: virtual-runs/<event id>/<course>/<hash>-<time>.json, kind and event in custom metadata), so that the results
// and the ranking read them all; only competitions count in the ranking.
// The competitions (docs/pixel/competitions.md §3.3, owner 2026-11-28): a new event is a competition unless it says « training »;
// an event gains `ghosts` (others' routes during the competition), `format` ("" | ld | md | sprint, the organiser's word),
// `env.season` and `tex` (the terrain photos sent); a competition's map options are always the whole map; publishing a
// competition needs both its dates (400 « dates »). Its runners register and run through api/virtual/comp; its organisers' runs
// here stay trainings.
//   PUT    events/<id>/tex/<role>         a terrain photo (body image/webp, ≤ 700 KB, role floor | path | rock | bark | grass |
//                                         leaves; the browser prepared it, games/vforest.js prepareTexture) → virtual-ev/<id>/
//                                         tex-<role>.webp, served as pkg/tex-<role>.webp; no rebuild needed
//   DELETE events/<id>/tex/<role>         the same removed
import { allow, currentUser, isAdmin, json, nowIso, readBody } from "../../../_lib/api.js";
import { cleanEnv, runnerHash } from "../../../_lib/virtual.js";
import { checkSource, recordUse } from "../../../_lib/orgmaps.js";
import { parisDate } from "../../../../site/assets/js/games/vweekid.js";

const EV = "virtual-events/", PKG = "virtual-ev/", REQ = "virtual-build/", RUNS = "virtual-runs/";
const ID = /^e[a-z0-9]{9}$/, COURSE = /^[a-z0-9_]{1,24}$/;
const TEX_ROLES = ["floor", "path", "rock", "bark", "grass", "leaves"], TEX_MAX = 700000;
const PFILES = /^(race\.json|h\.png|cls\.png|veg\.png|ground\.jpg|feats\.json|trees\.bin|map\.ozmap|map\.ocd|map\.ocd\.gz|map\.webp|thumb\.webp|tex-(floor|path|rock|bark|grass|leaves)\.webp)$/;
const FORMATS = ["", "ld", "md", "sprint"];
const cleanFormat = (s) => (FORMATS.includes(s) ? s : "");
/** A competition's dates fit for publishing: both, in order. */
const datesOk = (ev) => !!ev.from && !!ev.to && ev.from <= ev.to;
const INPUTS = { "map.ocd": 40e6, "map.ozmap": 40e6, "courses.ocd": 40e6, "courses.xml": 5e6 };
const MAPS = ["map.ocd", "map.ozmap"];
const hasMap = async (env, id) => (await Promise.all(MAPS.map((f) => env.BUCKET.head(`${EV}${id}/${f}`)))).some(Boolean);
const TYPES = { json: "application/json", png: "image/png", jpg: "image/jpeg", webp: "image/webp", bin: "application/octet-stream", ocd: "application/octet-stream", ozmap: "application/x-ozimut-map", gz: "application/gzip" };
const MAX_EVENTS = 20;                       // an account's events (an administrator: no limit)

const isOrganiser = (env, user, ev) => !!user && (ev.by === user.id || isAdmin(env, user));
const today = () => parisDate();                 // Paris's day (UTC's until 2026-11-28)
/** Is the competition open today (its dates, when it has some)? */
const openNow = (ev) => (!ev.from || ev.from <= today()) && (!ev.to || today() <= ev.to);
/** May this visitor (user null) or account play the event? */
function mayPlay(env, user, ev) {
  if (isOrganiser(env, user, ev)) return true;
  if (!ev.published || !(ev.courses || []).length) return false;   // published and built once: a rebuild keeps it playable
  return ev.type === "training" || !!user;
}
/** What everyone may know of an event (never who made it, beyond the name shown). */
const view = (ev, extra = {}) => ({ id: ev.id, name: ev.name, type: ev.type, from: ev.from || "", to: ev.to || "", source: ev.source,
  status: ev.status, published: !!ev.published, org: ev.orgName || "", courses: ev.courses || [], std: ev.std || "", scale: ev.scale || 0,
  lonlat: ev.lonlat || null, thumb: !!ev.thumb, open: ev.type === "training" || openNow(ev), env: cleanEnv(ev.env), mapOpt: cleanMapOpt(ev.mapOpt, ev),
  orgMap: ev.orgMap ? { org: ev.orgMap.org, name: ev.orgMap.name || "" } : null, ghosts: !!ev.ghosts, format: cleanFormat(ev.format),
  tex: (ev.tex || []).filter((r) => TEX_ROLES.includes(r)), ...extra });

async function getEvent(env, id) {
  if (!ID.test(id || "")) return null;
  const o = await env.BUCKET.get(`${EV}${id}.json`);
  return o ? o.json() : null;
}
async function putEvent(env, ev) {
  ev.updated = nowIso();
  await env.BUCKET.put(`${EV}${ev.id}.json`, JSON.stringify(ev), { httpMetadata: { contentType: "application/json" },
    customMetadata: { by: String(ev.by), t: ev.type, s: ev.status, p: ev.published ? "1" : "0" } });
}
async function listAll(env, prefix, opts = {}) {
  const out = []; let cursor;
  do {
    const r = await env.BUCKET.list({ prefix, cursor, limit: 1000, ...opts });
    out.push(...r.objects); cursor = r.truncated ? r.cursor : undefined;
  } while (cursor);
  return out;
}
const userOf = async (ctx) => (ctx.env.DB ? currentUser(ctx.request, ctx.env) : null);
// the race's conditions: _lib/virtual.js cleanEnv (weather, time, lamp, season), shared with api/virtual/comp
/** The map options its creator fixed (games/vmapopt.js; the same for every runner): { layer, memory }; a race from the LiDAR alone
 *  (its map an image without symbols) keeps « map at the controls only » alone; a competition always the whole map (2026-11-28). */
function cleanMapOpt(o, ev) {
  if (ev?.type === "competition") return { layer: "full", memory: false };
  const layer = ["full", "nopaths", "noveg", "relief", "contours"].includes(o?.layer) && ev?.source !== "lidar" ? o.layer : "full";
  return { layer, memory: o?.memory === true };
}
/** A run's code of them, « nopaths+mem » ("" the whole map). */
const moCode = (o) => [o.layer !== "full" ? o.layer : "", o.memory ? "mem" : ""].filter(Boolean).join("+");
const cleanName = (s) => String(s || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 80);
const cleanDate = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(String(s || "")) ? String(s) : "");

/** The workflow started (GitHub workflow_dispatch); false without the token. */
async function startBuild(env) {
  if (!env.GH_DISPATCH_TOKEN) return false;
  const r = await fetch(`https://api.github.com/repos/${env.GH_REPO || "kerkia/Ozimut"}/actions/workflows/virtually.yml/dispatches`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.GH_DISPATCH_TOKEN}`, Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "ozimut-virtually", "Content-Type": "application/json" },
    body: JSON.stringify({ ref: "main" }),
  });
  return r.status === 204;
}

/** The courses an account already ran in a competition: { course: true }. */
async function played(env, user, id) {
  if (!user) return [];
  const u = await runnerHash(env, user.id), out = new Set();
  for (const o of await listAll(env, `${RUNS}${id}/`, { include: ["customMetadata"] })) {
    if (o.key.split("/").pop().startsWith(`${u}-`) && o.customMetadata?.k === "competition") out.add(o.key.split("/")[2]);
  }
  return [...out];
}

export async function onRequestGet(ctx) {
  const { request, env, params } = ctx;
  if (!env.BUCKET) return json({ error: "storage not configured" }, 500);
  const user = await userOf(ctx), path = [].concat(params.path || []);
  if (!path.length) {
    // every record read (a few dozen events): what each says decides, not a summary that a build might not have written
    const objs = (await listAll(env, EV)).filter((o) => /^virtual-events\/e[a-z0-9]{9}\.json$/.test(o.key));
    const evs = (await Promise.all(objs.map((o) => getEvent(env, o.key.slice(EV.length, -5)))))
      .filter((ev) => ev && (isOrganiser(env, user, ev) || mayPlay(env, user, ev)));
    const out = await Promise.all(evs.map(async (ev) => view(ev, { mine: isOrganiser(env, user, ev),
      played: ev.type === "competition" ? await played(env, user, ev.id) : [] })));
    out.sort((a, b) => (b.from || "").localeCompare(a.from || "") || a.name.localeCompare(b.name));
    return json({ events: out, admin: !!user && isAdmin(env, user) }, 200, { "Cache-Control": "private, no-store" });
  }
  const ev = await getEvent(env, path[0]);
  if (!ev) return json({ error: "not found" }, 404);
  if (!mayPlay(env, user, ev)) return json({ error: user ? "forbidden" : "login required" }, user ? 403 : 401);
  if (path.length === 1) {
    const extra = { mine: isOrganiser(env, user, ev), played: ev.type === "competition" ? await played(env, user, ev.id) : [] };
    if (extra.mine) {
      const req = await env.BUCKET.get(`${REQ}${ev.id}.json`);
      extra.build = req ? await req.json().catch(() => null) : null;
      extra.error = ev.error || "";
      extra.files = Object.fromEntries(await Promise.all(Object.keys(INPUTS).map(async (f) => [f, (await env.BUCKET.head(`${EV}${ev.id}/${f}`))?.size || 0])));
      extra.area = ev.area || null; extra.coursesFrom = ev.coursesFrom || "proposed";
      extra.lidarOcd = !!ev.lidarOcd; extra.lidarOzmap = !!ev.lidarOzmap; extra.edited = !!ev.edited;
    }
    return json(view(ev, extra), 200, { "Cache-Control": "private, no-store" });
  }
  // the generated map as an OCAD file or a Carto map (a race from the LiDAR alone), for its organisers to edit before building again
  if (path[1] === "file" && path.length === 3 && (path[2] === "lidar.ocd" || path[2] === "lidar.ozmap")) {
    if (!isOrganiser(env, user, ev)) return json({ error: "forbidden" }, 403);
    const o = await env.BUCKET.get(`${EV}${ev.id}/${path[2]}`);
    if (!o) return json({ error: "not found" }, 404);
    const name = `${ev.name.replace(/[^\p{L}\p{N} _-]+/gu, "").trim().replace(/\s+/g, "-") || ev.id}-${path[2]}`;
    return new Response(o.body, { headers: { "Content-Type": "application/octet-stream", "Cache-Control": "private, no-store",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(name)}` } });
  }
  if (path[1] === "pkg" && path.length === 3 && PFILES.test(path[2])) {
    const key = `${PKG}${ev.id}/${path[2]}`, etag = request.headers.get("If-None-Match");
    const o = await env.BUCKET.get(key, etag ? { onlyIf: { etagDoesNotMatch: etag.replace(/"/g, "") } } : undefined);
    if (!o) return json({ error: "not found" }, 404);
    const headers = { "Content-Type": TYPES[path[2].split(".").pop()], "Cache-Control": "private, max-age=600", ETag: `"${o.etag}"` };
    if (!("body" in o) || !o.body) return new Response(null, { status: 304, headers });
    return new Response(o.body, { headers });
  }
  if (path[1] === "runs" && path.length === 2) {
    const me = user ? await runnerHash(env, user.id) : "";
    const runs = (await listAll(env, `${RUNS}${ev.id}/`, { include: ["customMetadata"] })).map((o) => {
      const m = o.customMetadata || {}, parts = o.key.slice(RUNS.length).split("/");
      return { id: parts[2].replace(/\.json$/, ""), course: parts[1], name: m.n || "", t: Number(m.t), d: Number(m.d) || 0,
        sp: String(m.sp || "").split(",").filter(Boolean).map(Number), at: m.at || "", help: m.h === "1", kind: m.k || "training", mo: m.mo || "", mine: !!me && m.u === me };
    }).filter((r) => Number.isFinite(r.t));
    return json({ runs }, 200, { "Cache-Control": "private, no-store" });
  }
  return json({ error: "bad request" }, 400);
}

export async function onRequestPost(ctx) {
  const { request, env, params } = ctx;
  if (!env.BUCKET) return json({ error: "storage not configured" }, 500);
  const user = await userOf(ctx);
  if (!user) return json({ error: "login required" }, 401);
  if (user.demo_until) return json({ error: "demo" }, 403);
  const path = [].concat(params.path || []), admin = isAdmin(env, user);
  if (!path.length) {                                    // a new event
    if (!(await allow(env, `vevent:${user.id}`, admin ? 200 : 20, 86400))) return json({ error: "rate" }, 429);
    const b = await readBody(request);
    const source = b?.source === "lidar" ? "lidar" : "ocad";
    if (source === "lidar" && !admin) return json({ error: "forbidden" }, 403);
    if (!admin) {
      const n = (await listAll(env, EV, { include: ["customMetadata"] })).filter((o) => String(o.customMetadata?.by) === String(user.id)).length;
      if (n >= MAX_EVENTS) return json({ error: "too many events", max: MAX_EVENTS }, 429);
    }
    const name = cleanName(b?.name);
    if (!name) return json({ error: "name" }, 400);
    let area = null;
    if (source === "lidar") {
      const lat = Number(b?.area?.lat), lon = Number(b?.area?.lon), size = Math.round(Number(b?.area?.size) || 2000);
      if (!(Math.abs(lat) <= 85 && Math.abs(lon) <= 180) || !(size >= 800 && size <= 3000)) return json({ error: "area" }, 400);
      area = { lat, lon, size };
    }
    const id = `e${Date.now().toString(36).slice(-6)}${Math.random().toString(36).slice(2, 5)}`.slice(0, 10).padEnd(10, "0");
    const type = b?.type === "training" ? "training" : "competition";      // a competition unless said (2026-11-28; a training before)
    const ev = { id, name, type, from: cleanDate(b?.from), to: cleanDate(b?.to),
      source, area, coursesFrom: b?.courses === "file" && source === "ocad" ? "file" : "proposed", env: cleanEnv(b?.env),
      mapOpt: cleanMapOpt(b?.mapOpt, { source, type }), ghosts: b?.ghosts === true, format: cleanFormat(b?.format), tex: [], by: user.id,
      orgName: String(user.display_name || "").slice(0, 80), created: nowIso(), status: "draft", published: false, courses: [] };
    await putEvent(env, ev);
    return json(view(ev, { mine: true, files: {}, area, coursesFrom: ev.coursesFrom }));
  }
  const ev = await getEvent(env, path[0]);
  if (!ev) return json({ error: "not found" }, 404);
  if (path[1] === "build" && path.length === 2) {
    if (!isOrganiser(env, user, ev)) return json({ error: "forbidden" }, 403);
    if (ev.source === "ocad" && !(await hasMap(env, ev.id))) return json({ error: "no map" }, 400);
    if (ev.coursesFrom === "file" && !(await env.BUCKET.head(`${EV}${ev.id}/courses.ocd`)) && !(await env.BUCKET.head(`${EV}${ev.id}/courses.xml`))
      && !(await env.BUCKET.head(`${EV}${ev.id}/map.ocd`))) return json({ error: "no courses" }, 400);
    if (!(await allow(env, `vbuild:${user.id}`, admin ? 50 : 6, 86400))) return json({ error: "rate" }, 429);
    const req = { id: ev.id, source: ev.source, area: ev.area, courses: ev.coursesFrom, at: nowIso(), stage: "queued", frac: 0 };
    await env.BUCKET.put(`${REQ}${ev.id}.json`, JSON.stringify(req), { httpMetadata: { contentType: "application/json" } });
    ev.status = "queued"; ev.error = "";
    await putEvent(env, ev);
    const started = await startBuild(env).catch(() => false);
    return json({ ok: true, started });
  }
  if (path[1] === "runs" && path.length === 2) {
    if (!mayPlay(env, user, ev)) return json({ error: "forbidden" }, 403);
    const organiser = isOrganiser(env, user, ev);
    if (ev.type === "competition" && !organiser && !openNow(ev)) return json({ error: "closed" }, 403);
    if (!(await allow(env, `virtual:${user.id}`, 60, 3600))) return json({ error: "rate" }, 429);
    const b = await readBody(request);
    const course = String(b?.course || ""), t = Number(b?.t), sp = Array.isArray(b?.sp) ? b.sp.map(Number) : [];
    if (!COURSE.test(course) || !(ev.courses || []).some((c) => c.id === course)) return json({ error: "bad request" }, 400);
    if (!(t > 0 && t < 86400) || sp.length > 60 || !sp.every((x) => x >= 0 && x <= t + 1)) return json({ error: "bad request" }, 400);
    const u = await runnerHash(env, user.id);
    // a competition: once per account and course — the organisers' own test runs are trainings
    const kind = ev.type === "competition" && !organiser ? "competition" : "training";
    if (kind === "competition") {
      const mine = await listAll(env, `${RUNS}${ev.id}/${course}/${u}-`, { include: ["customMetadata"] });
      if (mine.some((o) => o.customMetadata?.k === "competition")) return json({ error: "already run" }, 409);
    }
    const route = (Array.isArray(b?.route) ? b.route : []).slice(0, 22000)
      .filter((p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite)).map(([a, x, z]) => [Math.round(a * 10) / 10, Math.round(x * 10) / 10, Math.round(z * 10) / 10]);
    const id = `${u}-${Date.now().toString(36)}`, at = nowIso(), seed = Number(b?.seed), d = Number(b?.d);
    const meta = { u, n: String(user.display_name || "").slice(0, 80), t: String(Math.round(t * 10) / 10), sp: sp.map((x) => Math.round(x * 10) / 10).join(","),
      at, h: b?.help ? "1" : "0", d: Number.isFinite(d) ? String(Math.round(d)) : "0", s: seed > 0 && seed < 20000 ? String(Math.round(seed)) : "", k: kind, e: ev.id };
    const mo = moCode(cleanMapOpt(ev.mapOpt, ev));         // the event's own options, whatever the page sent
    if (mo) meta.mo = mo;
    if (/^[0-9a-z]{1,8}$/.test(String(b?.cs || ""))) meta.cs = String(b.cs);   // the signature of the course run (pages/virtuallysrc.js courseSig)
    await env.BUCKET.put(`${RUNS}${ev.id}/${course}/${id}.json`, JSON.stringify({ route }), { httpMetadata: { contentType: "application/json" }, customMetadata: meta });
    return json({ id, at, kind });
  }
  return json({ error: "bad request" }, 400);
}

export async function onRequestPut(ctx) {
  const { request, env, params } = ctx;
  if (!env.BUCKET) return json({ error: "storage not configured" }, 500);
  const user = await userOf(ctx);
  if (!user) return json({ error: "login required" }, 401);
  if (user.demo_until) return json({ error: "demo" }, 403);
  const path = [].concat(params.path || []), ev = await getEvent(env, path[0]);
  if (!ev) return json({ error: "not found" }, 404);
  if (!isOrganiser(env, user, ev)) return json({ error: "forbidden" }, 403);
  if (path[1] === "tex" && path.length === 3) {          // a terrain photo, laid over the biome's set (games/vforest.js loadPhotos)
    if (!TEX_ROLES.includes(path[2])) return json({ error: "bad request" }, 400);
    const size = Number(request.headers.get("Content-Length") || 0);
    if (!size || size > TEX_MAX) return json({ error: "size", max: TEX_MAX }, 413);
    if (!/^image\/webp\b/i.test(request.headers.get("Content-Type") || "")) return json({ error: "bad request" }, 400);
    const buf = await request.arrayBuffer();
    const h = new Uint8Array(buf.slice(0, 12)), tag = (a, b) => String.fromCharCode(...h.slice(a, b));
    if (buf.byteLength > TEX_MAX || tag(0, 4) !== "RIFF" || tag(8, 12) !== "WEBP") return json({ error: "bad request" }, 400);
    await env.BUCKET.put(`${PKG}${ev.id}/tex-${path[2]}.webp`, buf, { httpMetadata: { contentType: "image/webp" } });
    ev.tex = [...new Set([...(ev.tex || []), path[2]])].filter((r) => TEX_ROLES.includes(r)).sort();
    await putEvent(env, ev);
    return json({ ok: true, tex: ev.tex });
  }
  if (path[1] === "file" && path.length === 3 && INPUTS[path[2]]) {
    // a race from the LiDAR alone takes back its generated map, edited (the map only)
    if (ev.source !== "ocad" && !(ev.source === "lidar" && MAPS.includes(path[2]))) return json({ error: "bad request" }, 400);
    const size = Number(request.headers.get("Content-Length") || 0);
    if (!size || size > INPUTS[path[2]]) return json({ error: "size", max: INPUTS[path[2]] }, 413);
    await env.BUCKET.put(`${EV}${ev.id}/${path[2]}`, request.body, { httpMetadata: { contentType: "application/octet-stream" } });
    if (!MAPS.includes(path[2])) ev.coursesFrom = "file";
    else {
      delete ev.orgMap;                                  // another map: no longer the club's (PUT { orgMap } says it again)
      for (const f of MAPS) if (f !== path[2]) await env.BUCKET.delete(`${EV}${ev.id}/${f}`);   // the map sent last is the map
    }
    ev.status = ev.status === "ready" ? "stale" : ev.status === "failed" ? "draft" : ev.status;
    await putEvent(env, ev);
    return json({ ok: true, size });
  }
  if (path.length !== 1) return json({ error: "bad request" }, 400);
  const b = await readBody(request);
  if (b?.name !== undefined) { const n = cleanName(b.name); if (!n) return json({ error: "name" }, 400); ev.name = n; }
  if (b?.type !== undefined) ev.type = b.type === "training" ? "training" : "competition";
  if (b?.from !== undefined) ev.from = cleanDate(b.from);
  if (b?.to !== undefined) ev.to = cleanDate(b.to);
  if (b?.env !== undefined) ev.env = cleanEnv(b.env);
  if (b?.ghosts !== undefined) ev.ghosts = b.ghosts === true;
  if (b?.format !== undefined) ev.format = cleanFormat(b.format);
  if (b?.mapOpt !== undefined) ev.mapOpt = cleanMapOpt(b.mapOpt, ev);
  if (b?.orgMap !== undefined) {
    if (!b.orgMap) delete ev.orgMap;
    else {
      const club = await checkSource(env, user, b.orgMap, "pixel").catch(() => ({ ok: false }));
      if (!club.ok) return json({ error: "orgmap" }, 403);
      ev.orgMap = club.src;
      await recordUse(env, club.src, { tool: "pixel", ref: ev.id, title: ev.name }, user);
    }
  }
  if (b?.courses !== undefined && ev.source === "ocad") ev.coursesFrom = b.courses === "file" ? "file" : "proposed";
  if (b?.published !== undefined) {
    if (b.published && !["ready", "stale"].includes(ev.status)) return json({ error: "not built" }, 400);
    ev.published = !!b.published;
  }
  // a published competition keeps both its dates (nothing saved otherwise)
  if (ev.published && ev.type === "competition" && !datesOk(ev)) return json({ error: "dates" }, 400);
  await putEvent(env, ev);
  return json(view(ev, { mine: true }));
}

export async function onRequestDelete(ctx) {
  const { env, params } = ctx;
  if (!env.BUCKET) return json({ error: "storage not configured" }, 500);
  const user = await userOf(ctx);
  if (!user) return json({ error: "login required" }, 401);
  const path = [].concat(params.path || []), ev = await getEvent(env, path[0]);
  if (!ev) return json({ error: "not found" }, 404);
  if (!isOrganiser(env, user, ev)) return json({ error: "forbidden" }, 403);
  if (user.demo_until) return json({ error: "demo" }, 403);
  if (path[1] === "tex" && path.length === 3) {          // a terrain photo taken back: the biome's own again
    if (!TEX_ROLES.includes(path[2])) return json({ error: "bad request" }, 400);
    await env.BUCKET.delete(`${PKG}${ev.id}/tex-${path[2]}.webp`);
    ev.tex = (ev.tex || []).filter((r) => r !== path[2] && TEX_ROLES.includes(r));
    await putEvent(env, ev);
    return json({ ok: true, tex: ev.tex });
  }
  if (path.length !== 1) return json({ error: "forbidden" }, 403);
  const keys = [];
  for (const p of [`${EV}${ev.id}/`, `${PKG}${ev.id}/`, `${RUNS}${ev.id}/`, `virtual-reg/${ev.id}/`]) keys.push(...(await listAll(env, p)).map((o) => o.key));
  keys.push(`${EV}${ev.id}.json`, `${REQ}${ev.id}.json`);
  for (let i = 0; i < keys.length; i += 1000) await env.BUCKET.delete(keys.slice(i, i + 1000));
  return json({ ok: true });
}
