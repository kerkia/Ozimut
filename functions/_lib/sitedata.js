// The live data of a REAL club's website (docs/sites/design.md « Live data »; owner, 2026-12-01): ctx.data for the blocks of a
// page, in the shapes of site/assets/js/sitekit/schema.js LIVE. Demo sites never come here (the caller uses site.demoData).
//
//   liveData(env, site, need, user, opts?) -> { <key>: value } for every key of `need` (a Set of schema.BLOCKS[type].data);
//   opts (the serving Function's): { org (the site's org id, when the document does not carry it), member (whether the visitor
//   is a signed-in member of the club, when the caller knows), event (an event sub-site's Orga event id), albums (the album ids
//   the page shows, for « album »), preview (a private preview: the org of its reference code is looked up, read only) }
//
// Only what is already public, or the club's own, leaves the login:
//   - the agenda (site/data/<cc>/agenda.json, the club as organiser; a committee: its clubs), the club's Orga events (D1
//     `events` by org_id) and their open entry forms;
//   - the trainings (the club's Orga training events — by org id, or before that tie by the club's number, as Coach ›
//     Entraînements lists them —, their sign-up lists in R2 trainreg/, _lib/trainings.js): a « public » one in full (first
//     names only), the others as their name, day and count unless the visitor is a signed-in member of the club; one without
//     a sign-up list as its name and day (and its analysis once held);
//   - the club's digest (site/data/<cc>/clubsite/p<n>.json, written by site_clubsite.py from the public period's results and
//     the organisers' public lists): results, weekend, records, season off when site.settings.publicData.results is false; the ranking
//     to the club's members only unless publicData.ranking is "public" ("off": never); minors (H/D 10-16, or a category not
//     known) as « Prénom N. » unless publicData.minors is "full"; a runner in settings.hidden left out of every block;
//   - « events » (« organisations »): the club's Orga events, the agenda's coming competitions it organises and the digest's
//     `organised` (the federation's competitions it organised, the organisers' lists not published by the federation yet),
//     one line a competition;
//   - the club's maps whose rights give a public thumbnail (_lib/orgmaps.js), the club's published map analyses (each with
//     its access: only those open to visitors count their runners; Ozimut's page asks the others to sign in or for the code),
//     whether one of its races is live now (the provisional index), and an event sub-site's public entrants, published start list
//     and results. Nothing personal for « join »: never clubdir_contacts.json;
//   - « doma »: the maps of « Mes cartes » their owners chose to share with the club (_lib/clubdoma.js), the members' ones to members.
//   - « albums » / « album »: the club's photo albums (_lib/clubalbums.js): published photos only, never one showing minors
//     whose authorisation was not checked, members-only albums to members; « album » is { [id]: album } for opts.albums.
//   - « gamesboard »: the club's members' best scores in Ozimut's games and the brevets passed this season (_lib/sitegames.js),
//     names as « Prénom N. » only, to the club's members unless site.settings.publicData.games is "public";
//   - « club » (the links into Ozimut, docs/sites/design.md): the club's code, its départements, its trainings' address name
//     (R2 trainclub/<org>.json, never made here); « regionagenda »: the coming competitions of those départements.
// A result line keeps its runner's id as `rid` (their page on Ozimut) unless the runner is a minor shown shortened or hidden.
// Every provider is wrapped: one that fails gives its empty value, never an error. Results are kept a few minutes per isolate.

import { albumsForSite, albumsById } from "./clubalbums.js";
import { isAdmin, parisToday } from "./api.js";
import { can, inForce } from "./orgs.js";
import { listFor as clubMaps } from "./clubdoma.js";
import { shopData } from "./clubshop.js";
import { gamesBoard } from "./sitegames.js";

export const PACKS = 67;                       // site_clubsite.PACKS: keep them equal
const TTL = 4 * 60e3;                          // a provider's result, per site and audience
const FILE_TTL = 5 * 60e3;                     // a site data file, an R2 listing
const MAX_CACHE = 600;
const BASE = "https://ozimut.com";             // env.ASSETS serves by path: the host is never asked

/** site_io.club_pack in JS: the digest file a club code is in. */
export const packOf = (code, packs = PACKS) => [...String(code)].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 0) % packs;

// ---- caches ---------------------------------------------------------------------------------------------------------------
const CACHE = new Map();
/** For the tests. */
export const _clear = () => CACHE.clear();
async function cached(key, ttl, fn) {
  const hit = CACHE.get(key);
  if (hit && Date.now() - hit.at < ttl) return hit.p;
  const p = Promise.resolve().then(fn);
  CACHE.set(key, { at: Date.now(), p });
  if (CACHE.size > MAX_CACHE) CACHE.delete(CACHE.keys().next().value);
  p.catch(() => CACHE.delete(key));             // a failure is not remembered
  return p;
}
const asset = (env, path) => cached(`f:${path}`, FILE_TTL, async () => {
  if (!env.ASSETS) return null;
  const res = await env.ASSETS.fetch(new URL(path, BASE));
  if (!res.ok) return null;
  return res.json().catch(() => null);
});
async function listAll(env, prefix, max = 20000) {
  const out = [];
  let cursor;
  do {
    const r = await env.BUCKET.list({ prefix, cursor, limit: 1000, include: ["customMetadata"] });
    out.push(...r.objects);
    cursor = r.truncated ? r.cursor : undefined;
  } while (cursor && out.length < max);
  return out;
}
const listing = (env, prefix) => cached(`l:${prefix}`, FILE_TTL, () => (env.BUCKET ? listAll(env, prefix) : []));

// ---- small helpers ----------------------------------------------------------------------------------------------------------
const arr = (x) => (Array.isArray(x) ? x : []);
const clubCode = (s) => { const m = /^\s*(\d{4})/.exec(String(s || "")); return m ? m[1] : ""; };
const orgCode = (org) => { const m = /^\s*(\d{3,4})\b/.exec(String(org || "")); return m ? m[1].padStart(4, "0") : ""; };
const dayPlus = (day, n) => { const d = new Date(`${day}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const firstName = (name) => String(name || "").trim().split(/\s+/)[0] || "";
const siteLang = (site) => (["fr", "en", "de", "es"].includes(site?.lang) ? site.lang : "fr");
const ccOf = (site) => String(site?.cc || site?.identity?.cc || "fr").toLowerCase().replace(/[^a-z]/g, "").slice(0, 2) || "fr";
const draftNow = (m) => m.draft === "1" && !(m.openAt && Date.now() >= Date.parse(m.openAt));
const fold = (s) => String(s || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** Nearly the same competition name: most of the shorter one's words in the other. */
function sameName(a, b) {
  const w = (x) => new Set(fold(x).split(/[^a-z0-9]+/).filter((t) => t.length >= 3));
  const A = w(a), B = w(b);
  if (!A.size || !B.size) return fold(a).trim() === fold(b).trim();
  const [s, l] = A.size <= B.size ? [A, B] : [B, A];
  return [...s].filter((t) => l.has(t)).length / s.size >= 0.6;
}
async function d1(env, sql, ...args) {
  if (!env.DB) return [];
  try { return (await env.DB.prepare(sql).bind(...args).all()).results || []; }
  catch (e) { return []; }                     // a table or column not there yet (migrations 0026, 0030, 0031)
}

/** The site's club: { cc, kind, code (a French club's 4 digits, a committee's département « 77 », a league « AR »), org }. */
function whoOf(site) {
  const raw = String(site?.identity?.org || "").trim().toUpperCase();
  const kind = site?.kind === "committee" ? (/^[A-Z]{2,3}$/.test(raw) && !/^\d/.test(raw) && !/^2[AB]$/.test(raw) ? "league" : "committee") : "club";
  const code = kind === "club" ? clubCode(raw) : raw.replace(/^CD(CO)?\s*/, "");
  return { cc: ccOf(site), kind, code, org: Number(site?.org) || 0 };
}

/** A private preview's reference org (its code's row, never made here): its id, else 0. */
async function refOrg(env, who) {
  if (!env.DB || !who.code) return 0;
  return cached(`ref:${who.cc}:${who.kind}:${who.code}`, FILE_TTL, async () => {
    try {
      const row = await env.DB.prepare("SELECT id FROM orgs WHERE UPPER(cc) = ? AND kind = ? AND code = ?").bind(who.cc.toUpperCase(), who.kind, who.code).first();
      return Number(row?.id) || 0;
    } catch (e) { return 0; }                     // migration 0030 not there
  });
}

/** A private preview's org from its reference code (meta.ref, « 7707 », « 77 », « IF »), read only: its pictures' routes
 *  (albums, shop, members' maps) look up the same org as its live blocks. 0 when none. */
export const previewOrg = (env, ref) => refOrg(env, whoOf({ kind: /^\d{4}/.test(String(ref || "").trim()) ? "club" : "committee", identity: { org: ref } }));

/** The club's Orga events (`training`: its trainings, else the others): those tied to the club by org id, and — as Coach ›
 *  Entraînements lists them — the events of before that tie which carry a French club's number (org_id NULL, `club` « 7707 … »). */
async function clubEvents(env, who, { training, since, cols, limit = 120 }) {
  const fr = who.cc === "fr" && who.kind === "club" && /^\d{4}$/.test(who.code);
  if (!who.org && !fr) return [];
  const conds = [who.org ? "org_id = ?" : "", fr ? "(org_id IS NULL AND club LIKE ?)" : ""].filter(Boolean);
  return d1(env, `SELECT ${cols} FROM events WHERE status = 'active' AND type ${training ? "" : "NOT "}LIKE 'training%' AND date >= ?
    AND (${conds.join(" OR ")}) ORDER BY date DESC LIMIT ${limit}`, since, ...(who.org ? [who.org] : []), ...(fr ? [`${who.code}%`] : []));
}

/** Is the visitor a signed-in member of the club (administrators too)? `user.member` when the caller knows it. */
async function memberOf(env, site, user) {
  if (!user) return false;
  if (typeof user.member === "boolean") return user.member;
  const org = Number(site?.org) || 0;
  try { if (user.email && isAdmin(env, user)) return true; } catch (e) { /* not an account row */ }
  if (!org || !env.DB) return false;
  try { return await can(env, user, org, "member"); } catch (e) { return false; }
}

// ---- the empty values -----------------------------------------------------------------------------------------------------
const EMPTY = {
  nextup: () => ({ training: null, race: null }), live: () => ({ on: false, out: 0, done: 0, rows: [], passes: [] }),
  weekend: () => null, season: () => null, ranking: () => null, palmares: () => ({ titles: [], relays: [] }), figures: () => null,
  join: () => ({ online: false }), startlist: () => ({ published: false, days: [] }), entries: () => null, evresults: () => null,
  challenge: () => null, schools: () => null, gear: () => null, squad: () => null, volunteers: () => null,
};
const emptyOf = (key) => (EMPTY[key] ? EMPTY[key]() : []);

// ---- the club digest (site_clubsite.py) ------------------------------------------------------------------------------------
const digestOf = async (env, who) => (who.kind === "club" && who.code ? (await asset(env, `/data/${who.cc}/clubsite/p${packOf(who.code)}.json`))?.[who.code] || null : null);

const LABELS = {
  champ: {
    fr: { fmd: "Championnat de France MD", fld: "Championnat de France LD", fsp: "Championnat de France de sprint", fnu: "Championnat de France de nuit",
      vmd: "Championnat de France VTT-O MD", vld: "Championnat de France VTT-O LD", vsp: "Championnat de France VTT-O sprint",
      smd: "Championnat de France ski-O MD", sld: "Championnat de France ski-O LD", ssp: "Championnat de France ski-O sprint" },
    en: { fmd: "French Middle Distance Championships", fld: "French Long Distance Championships", fsp: "French Sprint Championships", fnu: "French Night Championships",
      vmd: "French MTB-O Middle Championships", vld: "French MTB-O Long Championships", vsp: "French MTB-O Sprint Championships",
      smd: "French Ski-O Middle Championships", sld: "French Ski-O Long Championships", ssp: "French Ski-O Sprint Championships" },
    de: { fmd: "Französische Meisterschaft Mitteldistanz", fld: "Französische Meisterschaft Langdistanz", fsp: "Französische Sprintmeisterschaft", fnu: "Französische Nachtmeisterschaft",
      vmd: "Französische MTB-O-Meisterschaft Mitteldistanz", vld: "Französische MTB-O-Meisterschaft Langdistanz", vsp: "Französische MTB-O-Sprintmeisterschaft",
      smd: "Französische Ski-O-Meisterschaft Mitteldistanz", sld: "Französische Ski-O-Meisterschaft Langdistanz", ssp: "Französische Ski-O-Sprintmeisterschaft" },
    es: { fmd: "Campeonato de Francia de media distancia", fld: "Campeonato de Francia de larga distancia", fsp: "Campeonato de Francia de sprint", fnu: "Campeonato de Francia nocturno",
      vmd: "Campeonato de Francia de MTB-O media", vld: "Campeonato de Francia de MTB-O larga", vsp: "Campeonato de Francia de MTB-O sprint",
      smd: "Campeonato de Francia de esquí-O media", sld: "Campeonato de Francia de esquí-O larga", ssp: "Campeonato de Francia de esquí-O sprint" },
  },
  relay: {
    fr: { cfc: "Championnat de France des clubs", ttg: "Trophée Thierry Gueorgiou", cneH: "CNE Hommes", cneD: "CNE Dames", cneJ: "CNE Jeunes", cneM: "CNE mini-relais",
      crs: "Championnat de France de relais sprint", rc: "Championnat de France de relais par catégorie" },
    en: { cfc: "French Club Championships", ttg: "Thierry Gueorgiou Trophy", cneH: "CNE Men", cneD: "CNE Women", cneJ: "CNE Youth", cneM: "CNE mini relay",
      crs: "French Sprint Relay Championships", rc: "French Relay Championships by class" },
    de: { cfc: "Französische Klubmeisterschaft", ttg: "Thierry-Gueorgiou-Trophäe", cneH: "CNE Herren", cneD: "CNE Damen", cneJ: "CNE Jugend", cneM: "CNE Mini-Staffel",
      crs: "Französische Sprintstaffelmeisterschaft", rc: "Französische Staffelmeisterschaft nach Kategorien" },
    es: { cfc: "Campeonato de Francia de clubes", ttg: "Trofeo Thierry Gueorgiou", cneH: "CNE Hombres", cneD: "CNE Mujeres", cneJ: "CNE Jóvenes", cneM: "CNE minirrelevo",
      crs: "Campeonato de Francia de relevos sprint", rc: "Campeonato de Francia de relevos por categoría" },
  },
  rec: {
    fr: { races: "Le plus de courses cette saison", streak: "Week-ends de course d'affilée", podiums: "Le plus de podiums cette saison",
      podiums_w21: "Le plus de podiums · femmes, 21 ans et plus", podiums_wy: "Le plus de podiums · filles, moins de 21 ans",
      podiums_m21: "Le plus de podiums · hommes, 21 ans et plus", podiums_my: "Le plus de podiums · garçons, moins de 21 ans" },
    en: { races: "Most races this season", streak: "Race weekends in a row", podiums: "Most podiums this season",
      podiums_w21: "Most podiums · women, 21 and over", podiums_wy: "Most podiums · girls, under 21",
      podiums_m21: "Most podiums · men, 21 and over", podiums_my: "Most podiums · boys, under 21" },
    de: { races: "Die meisten Läufe dieser Saison", streak: "Laufwochenenden in Folge", podiums: "Die meisten Podestplätze dieser Saison",
      podiums_w21: "Die meisten Podestplätze · Damen ab 21", podiums_wy: "Die meisten Podestplätze · Mädchen unter 21",
      podiums_m21: "Die meisten Podestplätze · Herren ab 21", podiums_my: "Die meisten Podestplätze · Jungen unter 21" },
    es: { races: "Más carreras esta temporada", streak: "Fines de semana de carrera seguidos", podiums: "Más podios esta temporada",
      podiums_w21: "Más podios · mujeres, 21 años o más", podiums_wy: "Más podios · chicas, menos de 21 años",
      podiums_m21: "Más podios · hombres, 21 años o más", podiums_my: "Más podios · chicos, menos de 21 años" },
  },
};
/** « relay.cfc2 » -> « CFC N2 », « relay.rcH21 » -> « CFRC H21 »: the short names orienteers use, the same in every language
 * (the palmarès' compact relay lines; the long name stays the tooltip). */
export function shortOf(key) {
  const k = String(key || "").split(".")[1] || "";
  let m = /^cfc(\d)$/.exec(k);
  if (m) return `CFC N${m[1]}`;
  m = /^rc([HD]\d+)$/.exec(k);
  if (m) return `CFRC ${m[1]}`;
  m = /^cne([HDJM])$/.exec(k);
  if (m) return `CNE ${{ H: "H", D: "D", J: "J", M: "mini" }[m[1]]}`;
  return { crs: "CFRS", ttg: "TTG" }[k] || k;
}
/** « champ.fmd », « relay.cfc2 », « relay.rcH21 », « rec.races » -> the words, in the site's language. */
export function labelOf(key, lang = "fr") {
  const [kind, k = ""] = String(key || "").split(".");
  const t = LABELS[kind]?.[lang] || LABELS[kind]?.fr;
  if (!t) return String(key || "");
  if (kind === "relay") {
    const m = /^cfc(\d)$/.exec(k);
    if (m) return `${t.cfc} — ${["", "N1", "N2", "N3", "N4"][Number(m[1])] || m[1]}`;
    const rc = /^rc([HD]\d+)$/.exec(k);
    if (rc) return `${t.rc} ${rc[1]}`;
  }
  return t[k] || String(key || "");
}

/** The digest's lines as a site shows them: hidden runners out, minors shortened, the server's own fields dropped. */
function rulesOf(site) {
  const pd = site?.settings?.publicData || {};
  return { results: pd.results !== false, ranking: ["public", "off"].includes(pd.ranking) ? pd.ranking : "members", full: pd.minors === "full",
    hidden: new Set(arr(site?.settings?.hidden).map(String)) };
}
function personLine(x, R, nameKey = "name") {
  if (x.id && R.hidden.has(String(x.id))) return null;
  const { id, minor, short, catPlace, src, ...rest } = x;
  if (minor && !R.full && short) rest[nameKey] = short;
  if (!minor && /^[a-z]{2}\d{1,9}$/.test(String(id || ""))) rest.rid = String(id);     // their page on Ozimut (a minor's never linked)
  return rest;
}
const keep = (list, R, nameKey) => arr(list).map((x) => personLine(x, R, nameKey)).filter(Boolean);

const MONTHS = { fr: "fr-FR", en: "en-GB", de: "de-DE", es: "es-ES" };
function weekLabel(from, to, lang) {
  try {
    const f = (d, o) => new Intl.DateTimeFormat(MONTHS[lang] || "fr-FR", { timeZone: "UTC", ...o }).format(new Date(`${d}T12:00:00Z`));
    if (!to || to === from) return f(from, { day: "numeric", month: "long", year: "numeric" });
    if (from.slice(0, 7) === to.slice(0, 7)) return `${f(from, { day: "numeric" })}–${f(to, { day: "numeric", month: "long", year: "numeric" })}`;
    return `${f(from, { day: "numeric", month: "long" })} – ${f(to, { day: "numeric", month: "long", year: "numeric" })}`;
  } catch (e) { return to && to !== from ? `${from} – ${to}` : from; }
}

function fromDigest(key, dg, site, member) {
  const R = rulesOf(site), lang = siteLang(site);
  if (!dg) return emptyOf(key);
  if (key === "weekend") {
    const w = dg.weekend;
    if (!R.results || !w) return null;
    const lines = keep(w.lines, R);
    return { label: weekLabel(w.from || w.label, w.to, lang), races: w.races, runners: w.runners, podiums: lines.filter((x) => x.podium).length,
      lines, links: arr(w.links) };
  }
  if (key === "results") {
    if (!R.results) return [];
    return arr(dg.results).map((r) => ({ ...r, src: undefined, rows: keep(r.rows, R) })).filter((r) => r.rows.length);
  }
  if (key === "season") {
    // the season's best (site_clubsite.py `season`): results-derived, shown to everyone as the records; ranks counted again once
    // a hidden runner is out
    const s = dg.season;
    if (!R.results || !s) return null;
    const lines = (list) => keep(list, R).map((x, i) => ({ ...x, rank: i + 1 }));
    const disciplines = arr(s.disciplines).map((g) => ({ terrain: g.terrain, w: lines(g.w), m: lines(g.m) })).filter((g) => g.w.length || g.m.length);
    return disciplines.length ? { season: s.season, asOf: s.asOf, current: !!s.current, disciplines } : null;
  }
  if (key === "records") {
    if (!R.results) return [];
    return keep(dg.records, R, "who").map((x) => ({ ...x, label: labelOf(x.label, lang) }));
  }
  if (key === "palmares") {
    const p = dg.palmares || {}, pf = Number(dg.publicFrom) || 0;
    // each line opens its edition on Ozimut's palmarès page (sitekit/ozlinks.js « palmares:<what>:<year>[:<cat>] »)
    const titles = keep(p.titles, R, "who").map((x) => ({ ...x, what: labelOf(x.what, lang), link: `ozimut:palmares:${x.what}:${x.year}:${x.cat || ""}`,
      ...(!member && pf && x.year < pf ? { who: "" } : {}) }));
    return { titles, relays: arr(p.relays).map((x) => ({ ...x, short: shortOf(x.what), what: labelOf(x.what, lang), link: `ozimut:palmares:${x.what}:${x.year}` })) };
  }
  if (key === "figures") {
    const f = dg.figures;
    return f ? { members: f.members, juniors: f.juniors, women: f.women, ranked: f.ranked, seasons: arr(f.seasons), pyramid: arr(f.pyramid) } : null;
  }
  if (key === "ranking") {
    if (R.ranking === "off" || (R.ranking === "members" && !member)) return null;
    const by = dg.ranking?.byTerrain || {};
    // the discipline the page's ranking block asks for (its `terrain`), else the one most of the club is ranked in
    const asked = arr(site?.pages).flatMap((p) => arr(p.blocks)).find((b) => b?.type === "ranking" && by[b?.props?.terrain])?.props?.terrain;
    const t = asked || Object.keys(by).sort((a, b) => (by[b].ranked || 0) - (by[a].ranked || 0))[0];
    if (!t) return null;
    const one = (v) => ({ asOf: v.asOf, terrain: v.terrain, ranked: v.ranked, rows: keep(v.rows, R).map((x, i) => ({ ...x, rank: x.rank ?? i + 1 })),
      progress: keep(v.progress, R), ...(v.cup ? { cup: v.cup } : {}) });
    return { ...one(by[t]), members: true, byTerrain: Object.fromEntries(Object.entries(by).map(([k, v]) => [k, one(v)])) };
  }
  return emptyOf(key);
}

// ---- the agenda -------------------------------------------------------------------------------------------------------------
const DISC = (e) => (e.spec === "VTT" ? "VTT" : e.spec === "Ski" ? "Ski" : /raid/i.test(e.spec || "") ? "Raid" : /sprint/i.test(`${e.epr || ""}`) ? "Spr" : "For");
function levelOf(e) {
  const g = String(e.groupe || "").replace(/^Groupe\s*/i, "");
  if (["A", "B1", "C1"].includes(g)) return "Nat.";
  if (["B2", "C2", "C"].includes(g)) return "Rég.";
  if (g === "D") return /départ/i.test(e.name || "") ? "Dép." : "Rég.";
  return undefined;
}
/** The clubs of a committee or league (clubdir.json): Map code -> name. */
async function clubsOfCommittee(env, who) {
  const dir = await asset(env, `/data/${who.cc}/clubdir.json`);
  const out = new Map();
  for (const l of arr(dir?.ligues)) {
    const lg = String(l.code || "").toUpperCase() === who.code;
    for (const dp of arr(l.depts)) {
      if (!lg && String(dp.code || "").toUpperCase() !== who.code) continue;
      for (const c of arr(dp.clubs)) if (/^\d{4}$/.test(String(c.code || ""))) out.set(String(c.code), c.name || "");
    }
  }
  return out;
}
/** Ozimut's open entry forms: Map race key | event id -> event id. */
async function openForms(env) {
  return cached("forms", 60e3, async () => {
    const today = parisToday(), now = new Date().toLocaleString("sv-SE", { timeZone: "Europe/Paris" }).replace(" ", "T").slice(0, 16);
    const rows = await d1(env, `SELECT f.event_id, f.state, f.opens, f.closes, f.late_until, e.race_key, e.date FROM entry_forms f
      JOIN events e ON e.id = f.event_id WHERE e.status = 'active' AND e.date >= ? AND f.state = 'open'`, today);
    const out = new Map();
    for (const r of rows) {
      const open = !(r.opens && now < r.opens) && (!r.closes || now <= r.closes || (r.late_until && now <= r.late_until));
      if (!open) continue;
      out.set(String(r.event_id), String(r.event_id));
      if (r.race_key) out.set(String(r.race_key), String(r.event_id));
    }
    return out;
  });
}
/** The members' sign-ups of the club's collections (the members' area, _lib/clubhub.js), from one listing of their summaries:
 *  [{ ag (agenda id) , date, name, n }] — entries not cancelled, only those with someone. */
async function collectCounts(env, org) {
  if (!org || !env.BUCKET) return [];
  return arr(await listing(env, `clubhub/${org}/collect/`)).map((o) => o.customMetadata || {})
    .filter((m) => m.date && Number(m.n) > 0 && m.state !== "cancelled")
    .map((m) => ({ ag: String(m.ag || ""), date: String(m.date), name: String(m.name || ""), n: Number(m.n) }));
}
/** Each agenda item its collection's count (`entered`): by agenda id, else the same day and nearly the same name. */
function withEntered(items, counts) {
  if (!counts.length) return items;
  for (const it of items) {
    const ag = /^a(\d+)$/.exec(String(it.id || ""))?.[1] || "";
    const c = (ag && counts.find((x) => x.ag === ag)) || counts.find((x) => !(ag && x.ag) && x.date === it.date && sameName(x.name, it.name));
    if (c) it.entered = c.n;
  }
  return items;
}
async function agendaItems(env, who, { committee = false, hub = 0 } = {}) {
  const ag = await asset(env, `/data/${who.cc}/agenda.json`);
  const today = parisToday(), forms = await openForms(env).catch(() => new Map());
  const mine = committee ? await clubsOfCommittee(env, who) : new Map([[who.code, ""]]);
  const dept = committee ? "" : who.code.slice(0, 2);
  const out = [];
  for (const e of arr(ag?.events)) {
    if (!["c", "e"].includes(e.kind) || (e.end || e.date) < today) continue;
    const org = orgCode(e.org), organised = !!org && mine.has(org);
    const national = e.kind === "c" && ["Nat."].includes(levelOf(e));
    const near = !committee && e.kind === "c" && !!dept && e.dep === dept;
    if (!organised && !national && !near) continue;
    const key = e.id ? `a${e.id}` : "", ev = key ? forms.get(key) : null;
    const reg = e.reg || null;
    const it = { id: key || `e${e.date}-${(e.name || "").length}-${org}`, date: e.date, ...(e.end && e.end !== e.date ? { end: e.end } : {}),
      name: e.name || "", place: e.place || "", kind: e.kind === "e" ? "training" : "race", discipline: DISC(e), organised,
      ...(levelOf(e) ? { level: levelOf(e) } : {}), ...(e.cancelled ? { cancelled: true } : {}), ...(e.id ? { oz: `ozimut:agenda:${e.id}` } : {}) };
    if (ev) Object.assign(it, { entriesOpen: true, href: `ozimut:entry:${ev}` });
    else if (reg) Object.assign(it, { deadline: reg.close || undefined, entriesOpen: !reg.closed, ...(reg.url ? { href: reg.url } : {}) });
    else if (/^https:\/\//.test(e.site || "")) it.href = e.site;
    if (committee) it.club = organised ? mine.get(org) || org : "";
    out.push(it);
  }
  // the club's own Orga events the calendar does not hold (a training of the club, a competition not linked)
  if (!committee && who.org) {
    const seen = new Set(out.map((x) => x.id));
    for (const e of await d1(env, `SELECT id, name, date, place, type, race_key, terrain, epreuve FROM events WHERE org_id = ? AND status = 'active' AND date >= ?
      ORDER BY date LIMIT 60`, who.org, today)) {
      if (e.race_key && seen.has(e.race_key)) continue;
      const training = /^training/.test(e.type || "");
      const ev = forms.get(String(e.id));
      out.push({ id: `o${e.id}`, date: e.date, name: e.name || "", place: e.place || "", kind: training ? "training" : "own", organised: true,
        discipline: e.terrain === "VTT" ? "VTT" : e.terrain === "Ski" ? "Ski" : /sprint/i.test(`${e.terrain} ${e.epreuve}`) ? "Spr" : "For",
        ...(ev ? { entriesOpen: true, href: `ozimut:entry:${ev}` } : training ? { href: `ozimut:training:${e.id}` } : {}) });
    }
  }
  out.sort((a, b) => a.date.localeCompare(b.date) || (b.organised ? 1 : 0) - (a.organised ? 1 : 0) || a.name.localeCompare(b.name));
  const items = out.slice(0, 150);
  return committee || !hub ? items : withEntered(items, await collectCounts(env, hub).catch(() => []));
}
/** The club's coming calendar races (the members' area's `races`: what a collection is opened from): the site's agenda items
 *  that are competitions, not cancelled. `org` the club's org, `code` its federation number, `cc` its country. */
export async function clubRaces(env, { org = 0, code = "", cc = "fr" } = {}) {
  const who = { cc: String(cc || "fr").toLowerCase(), kind: "club", code: clubCode(code), org: Number(org) || 0 };
  return cached(`races:${who.cc}:${who.code}:${who.org}`, TTL, async () =>
    (await agendaItems(env, who)).filter((x) => (x.kind === "race" || x.kind === "own") && !x.cancelled)
      .map((x) => ({ id: x.id, agendaId: /^a(\d+)$/.exec(x.id)?.[1] || "", date: x.date, ...(x.end ? { end: x.end } : {}), name: x.name,
        place: x.place || "", discipline: x.discipline || "", level: x.level || "", organised: !!x.organised,
        ...(x.deadline ? { deadline: x.deadline } : {}), ...(/^https:\/\//.test(x.href || "") ? { url: x.href } : {}) })));
}

// ---- trainings (_lib/trainings.js's storage, read here as its list does) ---------------------------------------------------
async function trainingsOf(env, who, member) {
  const today = parisToday();
  const rows = (await clubEvents(env, who, { training: true, since: dayPlus(today, -400), cols: "id, name, date, type, analysis" })).reverse();
  if (!rows.length) return [];
  const sums = new Map((await listing(env, "trainreg/")).map((o) => [o.key.slice("trainreg/".length).replace(/\.json$/, ""), o.customMetadata || {}]));
  const online = rows.some((e) => e.analysis) ? await onlineAnalyses(env) : new Set();
  // those to come, and the last ten held
  const shown = [...rows.filter((e) => e.date >= today), ...rows.filter((e) => e.date < today).slice(-10)];
  return Promise.all(shown.map(async (e) => {
    const m = sums.get(String(e.id)), past = e.date < today;
    const analysis = past && e.analysis && online.has(String(e.analysis)) ? { analysis: `ozimut:analysis:${e.analysis}` } : {};
    // no sign-up list (or one never opened): its name and day, and its analysis once held
    if (!m || m.nv === "1") return { id: String(e.id), date: e.date, title: e.name || "", count: 0, open: false, past, href: `ozimut:training:${e.id}`,
      public: false, noreg: true, going: [], time: "", place: "", ...analysis };
    const access = ["clubcode", "club", "code", "public"].includes(m.a) ? m.a : "clubcode";
    const base = { id: String(e.id), date: e.date, title: e.name || "", count: Number(m.n) || 0, open: m.op === "1" && !past, past,
      href: `ozimut:training:${e.id}`, public: access === "public" };
    if (access !== "public" && !member) return { ...base, locked: true, going: [], time: "", place: "" };
    const o = await env.BUCKET.get(`trainreg/${e.id}.json`).catch(() => null);
    const r = o ? await o.json().catch(() => null) : null;
    const people = arr(r?.people);
    return { ...base, time: r?.time || "", place: r?.place || "", ...(r?.lat != null && r?.lon != null ? { lat: r.lat, lon: r.lon } : {}),
      ...(r?.note ? { theme: String(r.note).split("\n")[0].slice(0, 120) } : {}), going: people.map((p) => firstName(p.name)).filter(Boolean),
      count: people.length || base.count, ...analysis };
  }));
}

// ---- the club's Orga events (« organisations ») ----------------------------------------------------------------------------
async function orgaEvents(env, who) {
  const today = parisToday();
  const rows = await clubEvents(env, who, { training: false, since: dayPlus(today, -400), cols: "id, name, date, place, type, race_key, analysis", limit: 40 });
  if (!rows.length) return [];
  const forms = new Map((await d1(env, `SELECT event_id, state, opens, closes, late_until, published_at FROM entry_forms WHERE event_id IN (${rows.map(() => "?").join(",")})`,
    ...rows.map((r) => r.id))).map((f) => [String(f.event_id), f]));
  const open = await openForms(env).catch(() => new Map());
  const prov = await asset(env, "/data/prov/pub/index.json");
  const withResults = new Set(arr(prov?.races).filter((r) => r.results).flatMap((r) => [r.key, r.agenda_id ? `a${r.agenda_id}` : null]).filter(Boolean));
  const analyses = await onlineAnalyses(env);
  return rows.map((e) => {
    const f = forms.get(String(e.id)), entries = open.has(String(e.id)), results = !!e.race_key && withResults.has(e.race_key);
    const analysis = !!e.analysis && analyses.has(String(e.analysis));
    const tabs = ["annonce", ...(entries ? ["inscriptions"] : []), ...(f?.published_at ? ["departs"] : []), ...(e.date === today ? ["direct"] : []),
      ...(results ? ["resultats"] : []), ...(analysis ? ["analyse"] : [])];
    const state = e.date === today ? "live" : e.date < today ? "done" : entries ? "open" : "coming";
    const href = entries ? `ozimut:entry:${e.id}` : results ? `ozimut:results:${e.race_key}` : analysis ? `ozimut:analysis:${e.analysis}` : undefined;
    const links = { ...(entries ? { inscriptions: `ozimut:entry:${e.id}` } : {}), ...(e.race_key ? { departs: `ozimut:results:${e.race_key}` } : {}),
      ...(e.date === today ? { direct: "ozimut:live" } : {}), ...(results ? { resultats: `ozimut:results:${e.race_key}`, splits: `ozimut:splits:${e.race_key}` } : {}),
      ...(analysis ? { analyse: `ozimut:analysis:${e.analysis}` } : {}) };
    return { id: String(e.id), date: e.date, name: e.name || "", place: e.place || "", state, tabs, links, ...(href ? { href } : {}),
      _keys: [e.race_key].filter(Boolean).map(String) };
  });
}
/** « organisations »: the club's Orga events, the agenda's coming competitions it organises and the federation's / organisers'
 *  ones the digest holds (site_clubsite.py `organised`), one line a competition — the same race key (a provisional race key
 *  and its agenda id are one), or the same day and nearly the same name, is one, the first source's line completed by the
 *  others' tabs and links. Coming ones soonest first, then the past ones newest first. */
async function eventsOf(env, who) {
  const today = parisToday();
  const club = who.kind === "club" && !!who.code;
  const [orga, ag, dg, prov] = await Promise.all([
    orgaEvents(env, who).catch(() => []),
    club ? agendaItems(env, who).catch(() => []) : [],
    club ? cached(`dg:${who.cc}:${who.code}`, TTL, () => digestOf(env, who)).catch(() => null) : null,
    asset(env, "/data/prov/pub/index.json").catch(() => null),
  ]);
  const agendaOf = new Map(arr(prov?.races).filter((r) => r.agenda_id).map((r) => [String(r.key), `a${r.agenda_id}`]));
  const keysOf = (list) => [...new Set(list.flatMap((k) => [k, agendaOf.get(k)]).filter(Boolean))];
  const out = orga.map((x) => ({ ...x, _keys: keysOf(x._keys) }));
  const add = (it) => {
    const keys = keysOf(it._keys);
    const dup = out.find((x) => x._keys.some((k) => keys.includes(k)) || (x.date === it.date && sameName(x.name, it.name)));
    if (!dup) { out.push({ ...it, _keys: keys }); return; }
    for (const t of it.tabs) if (!dup.tabs.includes(t)) dup.tabs.push(t);
    dup.links = { ...it.links, ...dup.links };
    if (!dup.href && it.href) dup.href = it.href;
    if (!dup.place && it.place) dup.place = it.place;
    if (!dup.level && it.level) dup.level = it.level;
    dup._keys.push(...keys);
  };
  for (const a of ag) {
    if (!a.organised || a.kind !== "race" || !/^a\d+$/.test(a.id)) continue;
    const state = a.date === today ? "live" : a.entriesOpen ? "open" : "coming";
    const links = { ...(a.oz ? { annonce: a.oz } : {}), ...(a.entriesOpen && a.href ? { inscriptions: a.href } : {}), ...(state === "live" ? { direct: "ozimut:live" } : {}) };
    add({ id: a.id, date: a.date, name: a.name, place: a.place || "", ...(a.level ? { level: a.level } : {}), state,
      tabs: Object.keys(links), links, ...(a.href || a.oz ? { href: a.href || a.oz } : {}), _keys: [a.id] });
  }
  for (const c of arr(dg?.organised)) {
    if (!c?.date || !c.href) continue;
    const links = { resultats: c.href, ...(c.splits ? { splits: c.splits } : {}) };
    add({ id: String(c.id), date: c.date, name: c.name || "", place: c.place || "", ...(c.level ? { level: c.level } : {}),
      state: c.date === today ? "live" : c.date > today ? "coming" : "done", tabs: Object.keys(links), links, href: c.href,
      _keys: [c.id, c.key].filter(Boolean).map(String) });
  }
  const coming = out.filter((x) => x.state !== "done").sort((a, b) => a.date.localeCompare(b.date));
  const done = out.filter((x) => x.state === "done").sort((a, b) => b.date.localeCompare(a.date));
  return [...coming, ...done].map(({ _keys, ...x }) => x);
}
/** The published map analyses (not drafts): Set of ids. */
async function onlineAnalyses(env) {
  return new Set((await listing(env, "analyses-meta/")).map((o) => o.customMetadata || {}).filter((m) => m.id && !draftNow(m)).map((m) => String(m.id)));
}

// ---- the club's published map analyses -----------------------------------------------------------------------------------------
/** An analysis's access as Coach › Analyses lists it to a visitor: open (to visitors), account, club, locked (a password). */
const accessOf = (m) => (m.vis === "public" ? (m.visitors === "1" ? "open" : "account") : m.vis === "club" ? "club" : "locked");
async function analysesOf(env, who) {
  if (!who.code && !who.org) return [];
  // those its organisers opened for the club (a competition's organising club, a training's club), and its events' own
  const tied = new Set((await Promise.all([true, false].map((training) => clubEvents(env, who, { training, since: "2000-01-01",
    cols: "analysis", limit: 400 }).catch(() => [])))).flat().map((e) => e.analysis).filter(Boolean).map(String));
  const metas = (await listing(env, "analyses-meta/")).map((o) => o.customMetadata || {})
    .filter((m) => m.id && !draftNow(m) && ((who.code && (m.orgClub === who.code || orgCode(m.orgName) === who.code)) || tied.has(String(m.id))))
    .sort((a, b) => String(b.date || "").localeCompare(String(a.date || ""))).slice(0, 12);
  return Promise.all(metas.map(async (m) => {
    const access = accessOf(m);
    const base = { id: String(m.id), date: m.date || "", title: m.title || "", access, href: `ozimut:analysis:${m.id}` };
    if (access !== "open") return base;                 // its traces counted only where anyone may look at them
    let runners = 0;
    try {
      const objs = await listAll(env, `analyses/${m.id}/trace-`, 2000);
      runners = new Set(objs.filter((o) => o.customMetadata?.vis === "1" && o.customMetadata?.test !== "1" && o.customMetadata?.only !== "coach")
        .map((o) => /trace-\d+-(\d+)\.json$/.exec(o.key)?.[1]).filter(Boolean)).size;
    } catch (e) { /* the count is a nicety */ }
    return { ...base, runners };
  }));
}

// ---- the club's maps whose thumbnail is public ---------------------------------------------------------------------------------
async function mapsOf(env, who) {
  if (!who.org) return [];
  const today = parisToday();
  const rows = await d1(env, `SELECT id, name, scale, standard, surveyed, revised, area_km2, lat, lon, state, rights, embargo_until FROM org_maps
    WHERE org_id = ? AND status = 'active' ORDER BY name LIMIT 200`, who.org);
  const parse = (s) => { try { return JSON.parse(s || "{}") || {}; } catch (e) { return {}; } };
  return rows.filter((m) => parse(m.rights).thumb).map((m) => ({ id: String(m.id), name: m.name || "", year: m.revised || m.surveyed || "",
    scale: m.scale || null, ...(m.standard ? { norm: m.standard } : {}), ...(m.area_km2 ? { area: m.area_km2 } : {}),
    ...(m.lat != null && m.lon != null ? { lat: m.lat, lon: m.lon } : {}), state: m.state || "current",
    ...(m.embargo_until && m.embargo_until >= today ? { embargo: m.embargo_until } : {}) }));
}

// ---- a race of the club live now (the provisional index: a race of today still under way) ------------------------------------
async function liveOf(env, who, committee) {
  const prov = await asset(env, "/data/prov/pub/index.json");
  const today = parisToday(), mine = committee ? await clubsOfCommittee(env, who) : new Map([[who.code, ""]]);
  const r = arr(prov?.races).find((x) => x.date_iso === today && mine.has(orgCode(x.org)) && (x.ongoing || x.live));
  if (!r) return emptyOf("live");
  const lid = Array.isArray(r.live) ? r.live[0] : r.live;
  return { on: true, race: r.name || "", out: Number(r.ongoing) || 0, done: Number(r.runners) || 0, rows: [], passes: [],
    href: lid && /^[A-Za-z0-9./_-]{1,60}$/.test(String(lid)) ? `ozimut:live:${lid}` : `ozimut:results:${r.key}` };
}

// ---- a committee's clubs -------------------------------------------------------------------------------------------------------
async function clubsList(env, who) {
  const dir = await asset(env, `/data/${who.cc}/clubdir.json`);
  const out = [];
  for (const l of arr(dir?.ligues)) {
    const lg = String(l.code || "").toUpperCase() === who.code;
    for (const dp of arr(l.depts)) {
      if (!lg && String(dp.code || "").toUpperCase() !== who.code) continue;
      for (const c of arr(dp.clubs)) {
        if (!/^\d{4}$/.test(String(c.code || ""))) continue;
        const dg = await digestOf(env, { ...who, kind: "club", code: String(c.code) }).catch(() => null);
        out.push({ id: String(c.code), name: c.name || "", town: "", members: dg?.figures?.members || 0, ...(/^https?:\/\//.test(c.site || "") ? { site: c.site } : {}) });
      }
    }
  }
  return out;
}

// ---- an event sub-site's entrants, start list and results ------------------------------------------------------------------------
async function eventRow(env, site) {
  const id = String(site?.event?.id || "");
  if (!/^[a-z0-9]{6,20}$/.test(id)) return null;
  return (await d1(env, "SELECT id, name, date, race_key FROM events WHERE id = ? AND status = 'active'", id))[0] || null;
}
async function formOf(env, id) {
  const f = (await d1(env, "SELECT state, classes, published_at FROM entry_forms WHERE event_id = ?", id))[0];
  if (!f) return null;
  let classes = [];
  try { classes = JSON.parse(f.classes || "[]"); } catch (e) { classes = []; }
  return { ...f, classes };
}
async function entriesOf(env, site) {
  const ev = await eventRow(env, site);
  const form = ev ? await formOf(env, ev.id) : null;
  if (!form || form.state === "draft") return null;
  const rows = await d1(env, `SELECT first_name, last_name, club_name, club_code, club_country, class_id, course FROM entries
    WHERE event_id = ? AND state = 'entered' ORDER BY class_id, last_name, first_name LIMIT 3000`, ev.id);
  const cls = (id) => form.classes.find((c) => c.id === id) || null;
  const list = rows.map((r) => ({ name: `${r.first_name || ""} ${r.last_name || ""}`.trim(), club: r.club_name || r.club_code || "",
    cat: cls(r.class_id)?.name || r.class_id || "", ...(r.course || cls(r.class_id)?.course ? { circuit: r.course || cls(r.class_id)?.course } : {}),
    ...(r.club_country ? { nation: r.club_country } : {}) }));
  const open = (await openForms(env).catch(() => new Map())).has(String(ev.id));
  return { total: list.length, clubs: new Set(list.map((x) => x.club).filter(Boolean)).size, nations: new Set(list.map((x) => x.nation).filter(Boolean)).size,
    tiers: [], rows: list, open, href: open ? `ozimut:entry:${ev.id}` : ev.race_key ? `ozimut:results:${ev.race_key}` : undefined };
}
const hms = (s) => { s = Math.round(Number(s) || 0); const h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60; return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; };
async function provRace(env, key) {
  return /^[A-Za-z0-9_-]{2,40}$/.test(String(key || "")) ? asset(env, `/data/prov/pub/${key}.json`) : null;
}
async function startlistOf(env, site) {
  const ev = await eventRow(env, site);
  if (!ev) return emptyOf("startlist");
  const form = await formOf(env, ev.id);
  if (form?.published_at) {
    const rows = await d1(env, `SELECT first_name, last_name, club_name, club_code, class_id, course, start_s FROM entries
      WHERE event_id = ? AND state = 'entered' AND start_s IS NOT NULL ORDER BY start_s LIMIT 3000`, ev.id);
    const cls = (id) => form.classes.find((c) => c.id === id) || null;
    return { published: true, at: form.published_at, ...(ev.race_key ? { href: `ozimut:results:${ev.race_key}` } : {}), days: [{ label: ev.date, rows: rows.map((r) => ({ time: hms(r.start_s),
      name: `${r.first_name || ""} ${r.last_name || ""}`.trim(), club: r.club_name || r.club_code || "", cat: cls(r.class_id)?.name || r.class_id || "",
      circuit: r.course || cls(r.class_id)?.course || "" })) }] };
  }
  const body = await provRace(env, ev.race_key);
  const doc = arr(body?.docs).filter((d) => d.kind === "startlist" && arr(d.classes).length).sort((a, b) => (b.prio || 0) - (a.prio || 0))[0];
  if (!doc) return emptyOf("startlist");
  const rows = arr(doc.classes).flatMap((k) => arr(k.runners).map((r) => ({ time: r.start_s != null ? hms(r.start_s) : "", name: r.name || "",
    club: r.club || "", cat: r.category || (doc.by === "category" ? k.name : "") || "", circuit: doc.by === "category" ? "" : k.name || "" })))
    .sort((a, b) => a.time.localeCompare(b.time));
  return { published: true, href: `ozimut:results:${ev.race_key}`, days: [{ label: ev.date, rows }] };
}
const NOT_RESULTS = new Set(["startlist", "startfile", "registration", "announcement", "coursedata", "unparsed", "empty", "refused", "platform"]);
async function evresultsOf(env, site) {
  const ev = await eventRow(env, site);
  const body = ev ? await provRace(env, ev.race_key) : null;
  const doc = arr(body?.docs).filter((d) => !NOT_RESULTS.has(d.kind) && arr(d.classes).length).sort((a, b) => (b.prio || 0) - (a.prio || 0))[0];
  if (!doc) return null;
  const classes = arr(doc.classes).map((k) => ({ name: k.name || "", rows: arr(k.runners)
    .filter((r) => !/^coureur anonyme/i.test(String(r.name || "")))
    .map((r) => ({ place: (r.status || "ok") === "ok" ? r.place ?? null : null, name: r.name || "", club: r.club || "", time: r.time_s ?? null,
      ...(r.status && r.status !== "ok" ? { status: r.status } : {}) }))
    .sort((a, b) => (a.place == null) - (b.place == null) || (a.place || 0) - (b.place || 0)) }));
  return { stages: [{ label: ev.name || "", classes }], links: [{ label: ev.name || "", href: `ozimut:results:${ev.race_key}` }] };
}

// ---- the providers ------------------------------------------------------------------------------------------------------------
// ---- links into Ozimut: the club's facts, the département's competitions -----------------------------------------------------
/** The départements of the site: a club's (its code's first two digits), a committee's own, a league's (clubdir.json). */
async function depsOf(env, who) {
  if (who.kind === "club") return who.code ? [who.code.slice(0, 2)] : [];
  if (who.kind === "committee") return /^(\d{2,3}|2[AB])$/.test(who.code) ? [who.code] : [];
  const dir = await asset(env, `/data/${who.cc}/clubdir.json`);
  const l = arr(dir?.ligues).find((x) => String(x.code || "").toUpperCase() === who.code);
  return arr(l?.depts).map((d) => String(d.code || "").toUpperCase()).filter(Boolean);
}
async function clubOf(env, who) {
  let trainSlug = "";
  if (who.org && env.BUCKET) {
    const o = await env.BUCKET.get(`trainclub/${who.org}.json`).catch(() => null);
    const rec = o ? await o.json().catch(() => null) : null;
    if (/^[a-z0-9][a-z0-9-]{2,39}$/.test(String(rec?.slug || ""))) trainSlug = rec.slug;
  }
  return { cc: who.cc, ...(who.kind === "club" && who.code ? { code: who.code } : {}), deps: await depsOf(env, who).catch(() => []), ...(trainSlug ? { trainSlug } : {}) };
}
/** The coming competitions of the site's départements (the agenda's « c » events), the organiser named. */
async function regionAgenda(env, who) {
  const deps = new Set(await depsOf(env, who));
  if (!deps.size) return [];
  const ag = await asset(env, `/data/${who.cc}/agenda.json`);
  const today = parisToday(), forms = await openForms(env).catch(() => new Map());
  const out = [];
  for (const e of arr(ag?.events)) {
    if (e.kind !== "c" || (e.end || e.date) < today || !deps.has(String(e.dep || "").toUpperCase())) continue;
    const key = e.id ? `a${e.id}` : "", ev = key ? forms.get(key) : null, reg = e.reg || null, org = orgCode(e.org);
    const it = { id: key || `r${e.date}-${(e.name || "").length}`, date: e.date, ...(e.end && e.end !== e.date ? { end: e.end } : {}), name: e.name || "",
      place: e.place || "", kind: "race", discipline: DISC(e), organised: who.kind === "club" && !!org && org === who.code,
      ...(levelOf(e) ? { level: levelOf(e) } : {}), ...(e.id ? { oz: `ozimut:agenda:${e.id}` } : {}), ...(e.org ? { club: String(e.org).replace(/^\s*\d{3,4}\s*-\s*/, "") } : {}) };
    if (ev) Object.assign(it, { entriesOpen: true, href: `ozimut:entry:${ev}` });
    else if (reg) Object.assign(it, { deadline: reg.close || undefined, entriesOpen: !reg.closed, ...(reg.url ? { href: reg.url } : {}) });
    else if (e.id) it.href = `ozimut:agenda:${e.id}`;
    out.push(it);
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name)).slice(0, 120);
}
/** A club's results with their split analyses (the provisional index's `splits`). */
async function withSplits(env, races) {
  if (!races.length) return races;
  const prov = await asset(env, "/data/prov/pub/index.json").catch(() => null);
  const sp = new Set(arr(prov?.races).filter((r) => r.splits).map((r) => r.key));
  return races.map((r) => { const k = /^ozimut:results:(.+)$/.exec(String(r.href || ""))?.[1]; return k && sp.has(k) ? { ...r, splits: `ozimut:splits:${k}` } : r; });
}

const DIGEST_KEYS = new Set(["weekend", "results", "ranking", "palmares", "figures", "records", "season"]);
const PROVIDERS = {
  agenda: (env, site, who) => agendaItems(env, who, { hub: site.hub }),
  calendar: (env, site, who) => agendaItems(env, who, { committee: true }),
  nextup: async (env, site, who, member) => {
    const [tr, ag] = await Promise.all([trainingsOf(env, who, member).catch(() => []), agendaItems(env, who, { hub: site.hub }).catch(() => [])]);
    const today = parisToday();
    return { training: tr.find((x) => !x.past && x.date >= today) || null, race: ag.find((x) => x.kind === "race" && !x.cancelled) || null };
  },
  trainings: (env, site, who, member) => trainingsOf(env, who, member),
  tryouts: async (env, site, who, member) => (await trainingsOf(env, who, member)).filter((x) => !x.past && x.public && x.open),
  events: (env, site, who) => eventsOf(env, who),
  analyses: (env, site, who) => analysesOf(env, who),
  maps: (env, site, who) => mapsOf(env, who),
  live: (env, site, who) => liveOf(env, who, site?.kind === "committee"),
  clubs: (env, site, who) => clubsList(env, who),
  join: () => ({ online: false, season: Number(parisToday().slice(0, 4)) }),
  entries: (env, site) => entriesOf(env, site),
  startlist: (env, site) => startlistOf(env, site),
  evresults: (env, site) => evresultsOf(env, site),
  club: (env, site, who) => clubOf(env, who),
  regionagenda: (env, site, who) => regionAgenda(env, who),
  // the maps members shared with the club (_lib/clubdoma.js): the public ones, the members' ones too for a member
  doma: (env, site, who, member) => clubMaps(env, who.org, { member }),
  // the club's albums (_lib/clubalbums.js): those holding a photo the site may show; members-only ones to a member
  albums: (env, site, who, member) => albumsForSite(env, who.org, member),
  // the club's shop (_lib/clubshop.js): its public catalogue, a members' product flagged; null when it sells nothing yet
  shop: (env, site, who, member) => shopData(env, who.org, member),
  // the members' best scores in Ozimut's games (_lib/sitegames.js): « Prénom N. » only; to members unless publicData.games is public
  gamesboard: (env, site, who, member) => gamesBoard(env, site, who.org, member, parisToday()),
};

/**
 * ctx.data for a real club's page: every key of `need` (a Set or an array of schema.BLOCKS[type].data), loaded in parallel,
 * each provider's failure giving its empty value. `user`: the visitor's account or null (`user.member` may say whether it is a
 * member of the club).
 */
export async function liveData(env, site, need, user, opts = {}) {
  const keys = [...new Set(need || [])].filter(Boolean).map(String);
  if (!keys.length) return {};
  let org = Number(site?.org) || Number(opts?.org) || 0;
  const hub = org;                              // the club's own org: its members' sign-ups (never a preview's reference org)
  // a private preview: its reference code's org, read only, so that its public blocks (trainings, organisations, maps…) show
  if (!org && opts?.preview) org = await refOrg(env, whoOf({ ...site, org: 0 })).catch(() => 0);
  const ev = String(site?.event?.id || opts?.event || "");
  site = { ...site, org, hub, event: { ...(site?.event || {}), ...(ev ? { id: ev } : {}) } };
  const who = whoOf(site);
  const member = typeof opts?.member === "boolean" ? opts.member : await memberOf(env, site, user).catch(() => false);
  const siteKey = `${who.cc}:${who.kind}:${who.code}:${who.org}:${hub ? "h" : ""}:${ev}`;
  const out = {};
  await Promise.all(keys.map(async (key) => {
    try {
      if (DIGEST_KEYS.has(key)) {
        const dg = await cached(`dg:${who.cc}:${who.code}`, TTL, () => digestOf(env, who));
        out[key] = fromDigest(key, dg, site, member);
        if (key === "results") out.results = await withSplits(env, out.results).catch(() => out.results);
        return;
      }
      // one or more albums by id (the album page, the « clubalbum » blocks): read fresh, a photo withdrawn goes at once
      if (key === "album") { out.album = await albumsById(env, who.org, opts?.albums || [], member); return; }
      const fn = PROVIDERS[key];
      if (!fn) { out[key] = emptyOf(key); return; }
      const v = await cached(`p:${key}:${siteKey}:${member ? 1 : 0}`, key === "doma" ? 30e3 : TTL, () => fn(env, site, who, member));   // a share withdrawn: soon gone
      out[key] = v ?? emptyOf(key);
    } catch (e) {
      out[key] = emptyOf(key);
    }
  }));
  return out;
}
