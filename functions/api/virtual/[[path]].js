// /api/virtual/… — « Virtually » (Ozimut Pixel, pages/virtually.js). Every account since 2026-11-12 (owner: Pixel for all, its
// Entraînement and Avatar pages): the maps, their packages, the runs' list (the training's palmarès), one's own training runs;
// a run's route (the analysis: every account's since 2026-11-14) — any training run's, a competition's once its event is over;
// running competitions on the built-in maps stays the administrators' (administrators only 2026-11-10 to 12).
//   GET  races                         the maps: [{ id, race }] (each race.json, read here so that the page asks once)
//   GET  <race>/<file>                 a map's package (made offline by tools/virtually: race.json — its courses —, h.png,
//                                      cls.png, veg.png, ground.jpg, feats.json, trees.bin when LiDAR, map.ocd, thumb.webp; a town's town.json, town.bin, surf.png and facades.webp, tools/virtually/town_3d.py; town.bin.gz and map.ocd.gz the same
//                                      gzipped, tools/virtually/pkggz.py, which games/vworld.js inflates)
//   GET  prefs                         one's own settings kept with the account: { keys, at, avatar, avatarAt } (games/vprefs.js)
//   PUT  prefs { keys } | { avatar }    keep the one sent (null: the default), the other left as it is
//   GET  runs?race=<id>                every finished run of that map: [{ id, race, u, name, course, t, sp, d, at, help, seed, mo, cs, mine }]
//   GET  runs?race=day                 every « Carte du jour »'s runs, all days (the analysis of an invented forest's run)
//   GET  runs/<race>/routes?ids=a,b,…  the routes of up to 101 runs of a map at once, { <id>: { route } } — the ones this account
//                                      may read, as below (Pixel › Analyse, Coach's analysis of a map's runs: owner, 2026-11-14)
//   GET  runs/<race>/<run>             one run with its route (the analysis, the ghosts): one's own, any to an administrator, any
//                                      training run to every account (owner, 2026-11-12: the ghosts; 2026-11-14: « every training
//                                      open to solo and multi analysis »), a competition's once its event's last day is past
//   POST runs { race, course, event, t, sp, d, help, seed, mo, cs, route }   a training run just finished, kept under the account's
//                                      name (played as often as one likes; a map's own courses); kind "competition" and the week's
//                                      races are refused (400) since 2026-11-28 — api/virtual/comp takes them (until then the
//                                      administrators posted competitions on the built-in maps here, once per event and course)
//   DELETE runs/<race>/<run>           one's own run (an administrator: any)
// The « Carte du jour » (pages/virtuallygen.js; owner, 2026-11-12): an invented terrain made in the browser from the day's seed has
// no package here; its runs are kept under the race « day-YYYYMMDD » (today or yesterday in Paris, training only), their event the
// signature of the courses the browser made (games/vgenpack.js courseSig). The sprint's day map, an invented town (owner,
// 2026-11-26), is « day-YYYYMMDD-s » under the same rules (listed with the others by runs?race=day).
// The maps are made from open data, or are a club's with its permission (owner, 2026-11-12); served to the administrators
// only for now. The runs live in R2 (cn-state)
// virtual-runs/<race>/<course>/<u>-<time>.json — the route in the object, its summary in custom metadata (one R2 list gives
// a map's results) —; `u` is a hash of the account's number (never answered as such), so that the results tell runners
// apart; account deletion removes them (api/account/delete.js).
// The competitions (docs/pixel/competitions.md, owner 2026-11-28): an orga competition's runs and the week's race (« week-YYYYWW »,
// made in the browser) are posted through api/virtual/comp, never here; their routes are one's own, an administrator's, everyone's
// once the competition's last day is past (Paris) or during it when its organiser allowed ghosts (_lib/virtual.js compRoutesOpen).
//   GET  runs?race=week                every week's runs (races week-YYYYWW), as race=day; a run's `ws` the world's signature
import { allow, isAdmin, json, nowIso, readBody, withUser } from "../../_lib/api.js";
import { compRoutesOpen, runnerHash } from "../../_lib/virtual.js";

const FILE = /^([a-z0-9-]{1,40})\/(race\.json|h\.png|cls\.png|veg\.png|ground\.jpg|feats\.json|trees\.bin|map\.ozmap|map\.ocd|map\.ocd\.gz|map\.webp|thumb\.webp|town\.json|town\.bin|town\.bin\.gz|surf\.png|facades\.webp)$/;
const TYPES = { json: "application/json", png: "image/png", jpg: "image/jpeg", webp: "image/webp", bin: "application/octet-stream", ocd: "application/octet-stream", ozmap: "application/x-ozimut-map", gz: "application/gzip" };
const ID = /^[a-z0-9-]{1,40}$/, COURSE = /^[a-z0-9_]{1,24}$/, RUN = /^[0-9a-f]{12}-[0-9a-z]{6,12}$/;
const RUNS = "virtual-runs/";
const PREFS = "virtual-prefs/";                              // <runner hash>.json: { keys, at, avatar, avatarAt }
const DAY = /^day-(\d{8})(?:-s)?$/, SIG = /^[0-9a-f]{1,8}$/;
/** Paris's day as YYYYMMDD, `back` days ago. */
const parisDay = (back = 0) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(new Date(Date.now() - back * 86400000)).map((x) => [x.type, x.value]));
  return `${p.year}${p.month}${p.day}`;
};

async function listAll(env, prefix, opts = {}) {
  const out = []; let cursor;
  do {
    const r = await env.BUCKET.list({ prefix, cursor, limit: 1000, ...opts });
    out.push(...r.objects);
    cursor = r.truncated ? r.cursor : undefined;
  } while (cursor);
  return out;
}

/** A run's map options as games/vmapopt.js writes them (« nopaths+mem »), anything else left out; "" the whole map. */
const LAYERS = ["nopaths", "noveg", "relief", "contours"];
const CS = /^[0-9a-z]{1,8}$/;
const cleanMo = (s) => { const p = String(s || "").split("+"); return [p.find((x) => LAYERS.includes(x)), p.includes("mem") ? "mem" : ""].filter(Boolean).join("+"); };
const summary = (o, me) => {
  const m = o.customMetadata || {}, parts = o.key.slice(RUNS.length).split("/");
  return { id: parts[2].replace(/\.json$/, ""), race: parts[0], course: parts[1], u: m.u, name: m.n || "", t: Number(m.t), d: Number(m.d) || 0,
    sp: String(m.sp || "").split(",").filter(Boolean).map(Number), at: m.at || "", help: m.h === "1", seed: Number(m.s) || null,
    kind: m.k === "competition" ? "competition" : "training", event: m.e || "", mo: m.mo || "", cs: m.cs || "", ws: m.ws || "", mine: m.u === me };
};

export const onRequestGet = withUser(async ({ request, env, params }, user) => {
  if (!env.BUCKET) return json({ error: "storage not configured" }, 500);
  const path = [].concat(params.path || []);
  const p = path.join("/");
  // one's own settings kept with the account (owner, 2026-11-28: the avatar and the keys of Avatar › Commandes come back on
  // another device)
  if (p === "prefs") {
    const o = await env.BUCKET.get(`${PREFS}${await runnerHash(env, user.id)}.json`);
    let v = null; try { v = o ? await o.json() : null; } catch (e) { v = null; }
    return json({ keys: v?.keys || null, at: Number(v?.at) || 0, avatar: v?.avatar || null, avatarAt: Number(v?.avatarAt) || 0 }, 200,
      { "Cache-Control": "private, no-store" });
  }
  if (p === "races") {
    const l = await env.BUCKET.list({ prefix: "virtual/", delimiter: "/" });
    const ids = (l.delimitedPrefixes || []).map((x) => x.slice(8, -1)).filter((x) => ID.test(x));
    const races = (await Promise.all(ids.map(async (id) => {
      const o = await env.BUCKET.get(`virtual/${id}/race.json`);
      if (!o) return null;
      try {
        const r = await o.json(), th = await env.BUCKET.head(`virtual/${id}/thumb.webp`);
        // the frame and the courses: what the page lists and draws (not the classes and speeds)
        return { id, thumb: !!th, race: { id, scale: r.scale, std: r.std, W: r.W, H: r.H, k: r.k, mm0: r.mm0, source: r.source, map: r.map, photoAuthors: r.photoAuthors,
          lonlat: r.lonlat, courses: r.courses || (r.course ? [{ id: "course", ...r.course }] : []) } };
      } catch (e) { return null; }
    }))).filter(Boolean);
    return json({ races }, 200, { "Cache-Control": "private, no-store" });
  }
  if (path[0] === "runs") {
    const me = await runnerHash(env, user.id);
    if (path.length === 1) {
      const race = new URL(request.url).searchParams.get("race") || "";
      if (!ID.test(race)) return json({ error: "bad request" }, 400);
      // « day »: every Carte du jour's runs (their races day-YYYYMMDD), for the analysis; « week »: every week's race's
      const objs = await listAll(env, race === "day" || race === "week" ? `${RUNS}${race}-` : `${RUNS}${race}/`, { include: ["customMetadata"] });
      return json({ runs: objs.map((o) => summary(o, me)).filter((r) => r.u && Number.isFinite(r.t)) }, 200, { "Cache-Control": "private, no-store" });
    }
    const [, race, run] = path;
    if (path.length === 3 && run === "routes" && ID.test(race || "")) {
      const ids = (new URL(request.url).searchParams.get("ids") || "").split(",").filter((x) => RUN.test(x)).slice(0, 101);
      const all = await listAll(env, `${RUNS}${race}/`, { include: ["customMetadata"] }), admin = isAdmin(env, user);
      let over = null;                                   // the competition's routes open to all? read once if one is asked
      const parts = [];
      for (const want of ids) {
        const o = all.find((x) => x.key.endsWith(`/${want}.json`));
        if (!o) continue;
        if (!want.startsWith(`${me}-`) && !admin && o.customMetadata?.k === "competition") {
          if (over == null) over = await compRoutesOpen(env, race);
          if (!over) continue;
        }
        const body = await env.BUCKET.get(o.key);
        if (body) parts.push(`${JSON.stringify(want)}:${await body.text()}`);   // the stored { route } as it is: no parsing here
      }
      return new Response(`{${parts.join(",")}}`, { headers: { "Content-Type": "application/json", "Cache-Control": "private, max-age=3600" } });
    }
    if (!ID.test(race || "") || !RUN.test(run || "")) return json({ error: "bad request" }, 400);
    const found = await env.BUCKET.list({ prefix: `${RUNS}${race}/`, include: ["customMetadata"] });
    const o = found.objects.find((x) => x.key.endsWith(`/${run}.json`));
    if (!o) return json({ error: "not found" }, 404);
    // another's run: a training's route is everyone's (the ghosts, the analysis); a competition's once it is over (or ghosts allowed)
    if (!run.startsWith(`${me}-`) && !isAdmin(env, user) && o.customMetadata?.k === "competition" && !(await compRoutesOpen(env, race)))
      return json({ error: "forbidden" }, 403);
    const body = await env.BUCKET.get(o.key);
    if (!body) return json({ error: "not found" }, 404);
    return json({ ...summary(o, me), route: (await body.json()).route || [] }, 200, { "Cache-Control": "private, max-age=3600" });
  }
  const m = FILE.exec(p);
  if (!m) return json({ error: "bad request" }, 400);
  const etag = request.headers.get("If-None-Match");
  const o = await env.BUCKET.get(`virtual/${p}`, etag ? { onlyIf: { etagDoesNotMatch: etag.replace(/"/g, "") } } : undefined);
  if (!o) return json({ error: "not found" }, 404);
  const headers = { "Content-Type": TYPES[p.split(".").pop()], "Cache-Control": "private, max-age=3600", ETag: `"${o.etag}"` };
  if (!("body" in o) || !o.body) return new Response(null, { status: 304, headers });
  return new Response(o.body, { headers });
});

export const onRequestPost = withUser(async ({ request, env, params }, user) => {
  if (!env.BUCKET) return json({ error: "storage not configured" }, 500);
  if ([].concat(params.path || []).join("/") !== "runs") return json({ error: "bad request" }, 400);
  if (user.demo_until) return json({ error: "demo" }, 403);
  if (!(await allow(env, `virtual:${user.id}`, 60, 3600))) return json({ error: "rate" }, 429);
  const b = await readBody(request);
  const race = String(b?.race || ""), course = String(b?.course || ""), t = Number(b?.t);
  const sp = Array.isArray(b?.sp) ? b.sp.map(Number) : [];
  if (!ID.test(race) || !COURSE.test(course) || !(t > 0 && t < 86400) || sp.length > 60 || !sp.every((x) => x >= 0 && x <= t + 1)) return json({ error: "bad request" }, 400);
  // a competition's run, or the week's race's, goes through api/virtual/comp (its registration, its one attempt)
  if (race.startsWith("week-") || b?.kind === "competition") return json({ error: "bad request" }, 400);
  const day = DAY.exec(race);
  if (day) {                                               // the « Carte du jour »: today's or yesterday's, a training with its courses' signature
    if (day[1] !== parisDay() && day[1] !== parisDay(1)) return json({ error: "not found" }, 404);
    if (b?.kind === "competition" || !SIG.test(String(b?.event || ""))) return json({ error: "bad request" }, 400);
  } else if (!(await env.BUCKET.head(`virtual/${race}/race.json`))) return json({ error: "not found" }, 404);
  // the route: [t s, x m, z m] every second or so, rounded to a decimetre; 6 hours at most
  const route = (Array.isArray(b?.route) ? b.route : []).slice(0, 22000)
    .filter((p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite)).map(([a, x, z]) => [Math.round(a * 10) / 10, Math.round(x * 10) / 10, Math.round(z * 10) / 10]);
  const kind = "training", event = String(b?.event || "");
  if (event && !ID.test(event)) return json({ error: "bad request" }, 400);
  const u = await runnerHash(env, user.id);
  const id = `${u}-${Date.now().toString(36)}`, at = nowIso();
  const seed = Number(b?.seed), d = Number(b?.d);
  const meta = { u, n: String(user.display_name || "").slice(0, 80), t: String(Math.round(t * 10) / 10), sp: sp.map((x) => Math.round(x * 10) / 10).join(","),
    at, h: b?.help ? "1" : "0", d: Number.isFinite(d) ? String(Math.round(d)) : "0", s: seed > 0 && seed < 20000 ? String(Math.round(seed)) : "", k: kind, e: event };
  if (cleanMo(b?.mo)) meta.mo = cleanMo(b.mo);           // the map options the runner chose (games/vmapopt.js)
  if (CS.test(String(b?.cs || ""))) meta.cs = String(b.cs);   // the signature of the course run (pages/virtuallysrc.js courseSig)
  await env.BUCKET.put(`${RUNS}${race}/${course}/${id}.json`, JSON.stringify({ route }),
    { httpMetadata: { contentType: "application/json" }, customMetadata: meta });
  return json({ id, at });
});

/** The keys an account chose: { <action>: [KeyboardEvent.code, …] }, 40 actions and 2 keys each at most; null = the defaults. */
function cleanKeys(k) {
  if (!k || typeof k !== "object" || Array.isArray(k)) return null;
  const out = {};
  for (const [id, v] of Object.entries(k).slice(0, 40)) {
    if (!/^[A-Za-z][A-Za-z0-9]{0,15}$/.test(id) || !Array.isArray(v)) continue;
    out[id] = v.filter((c) => typeof c === "string" && /^[A-Za-z][A-Za-z0-9]{0,30}$/.test(c)).slice(0, 2);
  }
  return Object.keys(out).length ? out : null;
}
/** The avatar an account chose (games/vavatar.js): sex, skin, hair, hair style and the two costumes' colours; anything else dropped. */
function cleanAvatar(a) {
  if (!a || typeof a !== "object" || Array.isArray(a)) return null;
  const hex = (v) => (/^#[0-9a-f]{6}$/.test(String(v || "").toLowerCase()) ? String(v).toLowerCase() : null);
  const out = {};
  if (a.sex === "f" || a.sex === "m") out.sex = a.sex;
  if (["short", "ponytail", "bun"].includes(a.hairStyle)) out.hairStyle = a.hairStyle;
  for (const k of ["skin", "hair"]) if (hex(a[k])) out[k] = hex(a[k]);
  for (const kind of ["forest", "sprint"]) {
    const src = a[kind], kit = {};
    if (!src || typeof src !== "object") continue;
    for (const k of ["shirt", "shorts", "socks", "shoes"]) if (hex(src[k])) kit[k] = hex(src[k]);
    if (kind === "forest" && (src.legs === "knee" || src.legs === "long")) kit.legs = src.legs;
    if (Object.keys(kit).length) out[kind] = kit;
  }
  return Object.keys(out).length ? out : null;
}
export const onRequestPut = withUser(async ({ request, env, params }, user) => {
  if (!env.BUCKET) return json({ error: "storage not configured" }, 500);
  if ([].concat(params.path || []).join("/") !== "prefs") return json({ error: "bad request" }, 400);
  if (user.demo_until) return json({ error: "demo" }, 403);
  if (!(await allow(env, `virtual-prefs:${user.id}`, 120, 3600))) return json({ error: "rate" }, 429);
  const b = (await readBody(request)) || {}, at = Date.now(), key = `${PREFS}${await runnerHash(env, user.id)}.json`;
  if (!("keys" in b) && !("avatar" in b)) return json({ error: "bad request" }, 400);
  // each setting has its own time of change: only the one sent is replaced
  let v = null; try { const o = await env.BUCKET.get(key); v = o ? await o.json() : null; } catch (e) { v = null; }
  const out = { keys: v?.keys || null, at: Number(v?.at) || 0, avatar: v?.avatar || null, avatarAt: Number(v?.avatarAt) || 0 };
  if ("keys" in b) { out.keys = cleanKeys(b.keys); out.at = at; }
  if ("avatar" in b) { out.avatar = cleanAvatar(b.avatar); out.avatarAt = at; }
  await env.BUCKET.put(key, JSON.stringify(out), { httpMetadata: { contentType: "application/json" } });
  return json({ ok: true, at });
});

export const onRequestDelete = withUser(async ({ env, params }, user) => {
  if (!env.BUCKET) return json({ error: "storage not configured" }, 500);
  const [head, race, run] = [].concat(params.path || []);
  if (head !== "runs" || !ID.test(race || "") || !RUN.test(run || "")) return json({ error: "bad request" }, 400);
  const me = await runnerHash(env, user.id);
  if (!run.startsWith(`${me}-`) && !isAdmin(env, user)) return json({ error: "forbidden" }, 403);
  const found = await env.BUCKET.list({ prefix: `${RUNS}${race}/` });
  const o = found.objects.find((x) => x.key.endsWith(`/${run}.json`));
  if (!o) return json({ error: "not found" }, 404);
  await env.BUCKET.delete(o.key);
  return json({ ok: true });
});
