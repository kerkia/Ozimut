// OrientLive (orientlive.fr, 2026-11-29): a French live results site MeOS feeds (the Championnat de l'Yonne at Saint-Fargeau
// on 29 November 2026 was live there; Balise 25's O'France, ASQ'O's, CDCO89's races). Read as its own page reads it, while
// someone watches the race on « En direct »; none of its code. Its robots.txt lists /api.php as closed: read all the same,
// lightly (the owner's rule: robots.txt is read, not obeyed, for occasional light reads; our own user agent, never disguised).
//
//   https://orientlive.fr/api.php?action=courses           every competition: id, nom, date_course, organisateur, lieu,
//                                                           event_pending (1: not published yet)
//   …?action=version&course_id=<id>                         { version: "<epoch seconds of its last change>" } ("0": none):
//                                                           read first, the rest only when it moved
//   …?action=categories&course_id=<id>                     its classes: id, nom, ordre, relais (1: a relay, not read here)
//   …?action=classement&course_id=<id>&categorie_id=<c>    a class's runners: id, nom (« Firstname LASTNAME »), club
//                                                           (« 2108BF Talant SO »), heure_depart and temps_course in tenths of
//                                                           a second (the start after local midnight), statut (MeOS's codes:
//                                                           0 no result yet, 1 OK, 2 NT, 3 MP, 4 DNF, 5 DSQ, 6 OT, 9 OOC,
//                                                           10 no card, 20 DNS, 99 NP), rang, provisoire (MeOS's finish before
//                                                           the card is read)
//   …?action=splits&course_id=<id>&coureur_id=<r>          one runner's split times (cumulative, tenths) control by control,
//                                                           « Arrivée » last; a mispunched runner's controls carry `ordre`
//                                                           (their place on the course), the missing ones `manquant`
//   …?action=arrives&course_id=<id>                        the latest 50 finishers with their class
//
// There is no list of everyone's split times: each runner's is read once their result changes (finished, mispunched…), a
// few a wake-up, the latest finishers first. The class's controls are those its finishers' split lists give.

export const HOST = "orientlive.fr";
export const API = `https://${HOST}/api.php`;
export const FROM = 400000000;                   // below OResults' (500 000 000); OrientLive's course id added
export const isOv = (comp) => Number(comp) >= FROM && Number(comp) < FROM + 100000000;
export const raceId = (id) => FROM + Number(id);
export const courseOf = (comp) => Number(comp) - FROM;

const UA = "Ozimut-live/1.0 (+https://ozimut.com; one reader per competition, relayed to its spectators)";

/** One API call's JSON; throws when OrientLive does not answer. */
export async function call(params) {
  const r = await fetch(`${API}?${new URLSearchParams(params)}`, { headers: { "User-Agent": UA, Accept: "application/json" } });
  if (!r.ok) throw new Error(`orientlive ${r.status}`);
  return r.json();
}

/** The race's name as the list shows it: its name, and its place when the name does not say it. */
const nameOf = (c) => {
  const name = String(c.nom || "").trim(), place = String(c.lieu || "").trim();
  return place && !name.toLowerCase().includes(place.toLowerCase()) ? `${name} - ${place}` : name;
};

/** The published competitions, every day: [{ id, name, organizer, date }]. */
export async function courses() {
  const list = await call({ action: "courses" });
  return (Array.isArray(list) ? list : []).filter((c) => c?.id && !Number(c.event_pending) && /^\d{4}-\d\d-\d\d$/.test(c.date_course || ""))
    .map((c) => ({ id: Number(c.id), name: nameOf(c), organizer: String(c.organisateur || "").trim(), date: c.date_course }));
}

/** The published competitions from lo to hi (ISO days). */
export async function events(lo, hi) {
  return (await courses()).filter((c) => c.date >= lo && c.date <= hi);
}

/** When the competition last changed, ms (null: never). */
export async function version(id) {
  const v = Number((await call({ action: "version", course_id: id }))?.version);
  return Number.isFinite(v) && v > 0 ? Math.round(v * 1000) : null;
}

/** Its individual classes in its order: [{ id, name }] (relays apart). */
export async function categories(id) {
  const list = await call({ action: "categories", course_id: id });
  return (Array.isArray(list) ? list : []).filter((c) => c?.id != null && !Number(c.relais))
    .sort((a, b) => (Number(a.ordre) || 0) - (Number(b.ordre) || 0) || Number(a.id) - Number(b.id))
    .map((c) => ({ id: Number(c.id), name: String(c.nom || `#${c.id}`).trim() }));
}

/** A class's runners, kept short: [{ i id, n name, c club, d start (tenths after midnight, 0 none), t time (tenths), s
 *  status, p provisional }]. */
export async function classement(id, cat) {
  const list = await call({ action: "classement", course_id: id, categorie_id: cat });
  return (Array.isArray(list) ? list : []).filter((x) => x?.id != null).map((x) => ({ i: Number(x.id), n: String(x.nom || "").trim(),
    c: String(x.club || "").trim(), d: Number(x.heure_depart) || 0, t: Number(x.temps_course) || 0, s: Number(x.statut) || 0,
    p: x.provisoire ? 1 : 0 }));
}

/** The latest finishers' classes, the latest first: [class id] (repeats dropped). */
export async function recentClasses(id) {
  const list = await call({ action: "arrives", course_id: id });
  return [...new Set((Array.isArray(list) ? list : []).map((x) => Number(x?.categorie_id)).filter((c) => Number.isFinite(c)))];
}

/** One runner's split times along the course, the finish apart: [[code, time (tenths)]…] in course order (a missing
 *  control left out). */
export async function splits(id, runner) {
  const list = await call({ action: "splits", course_id: id, coureur_id: runner });
  const rows = (Array.isArray(list) ? list : []).filter((x) => x && !x.manquant && Number(x.poste_id) !== 0 && Number(x.temps) > 0);
  const ordered = rows.some((x) => x.ordre != null) ? rows.slice().sort((a, b) => (a.ordre ?? 1e9) - (b.ordre ?? 1e9)) : rows;
  return ordered.map((x) => [String(x.poste), Number(x.temps)]);
}

/** A runner whose split times are worth reading: they came to the finish (or stopped with a time). */
export const hasSplits = (x) => x.t > 0 && x.s !== 0 && x.s !== 20 && x.s !== 99;
/** What a runner's split times depend on: read again when it changes. */
export const sigOf = (x) => `${x.s}:${x.t}`;

// MeOS's status codes -> liveresultat's (0 OK, 1 DNS, 2 DNF, 3 MP, 4 DSQ, 5 overtime, 9 running, 10 not started,
// 12 not classified); 0 (no result yet) is decided below
const STAT = { 1: 0, 2: 12, 3: 3, 4: 2, 5: 4, 6: 5, 9: 12, 10: 12, 15: 12, 20: 1, 21: 1, 99: 12 };

/** The class's controls: the sequence most of its finishers' split lists give (a code met twice keyed « 31.2 »). */
function controlsOf(rows, spl) {
  const seen = new Map();
  for (const x of rows) {
    const l = x.s === 1 && spl[x.i]?.l;
    if (!l?.length) continue;
    const k = l.map((p) => p[0]).join(",");
    seen.set(k, (seen.get(k) || 0) + 1);
  }
  let best = "", n = 0;
  for (const [k, c] of seen) if (c > n || (c === n && k.length > best.length)) { best = k; n = c; }
  const out = [], count = {};
  for (const code of best ? best.split(",") : []) {
    count[code] = (count[code] || 0) + 1;
    out.push([count[code] > 1 ? `${code}.${count[code]}` : code, code]);
  }
  return out;
}

/**
 * A class -> the compact form « En direct » shows (liveresultat's: rows [place, name, club, result, status, timeplus,
 * progress, start, splits, provisional] in hundredths, splits [time, place, timeplus] per control). `over`: the race is over
 * (a runner still without a result is not classified, as OrientLive shows them).
 */
export function compactClass(rows, spl, { over = false } = {}) {
  const controls = controlsOf(rows, spl);
  const list = rows.map((x) => {
    let status;
    if (x.s === 1) status = x.t > 0 ? 0 : 9;
    // no result yet: out or still to start, the page tells them apart by the start and its clock; once the race is over,
    // not classified
    else if (x.s === 0) status = over ? 12 : null;
    else status = STAT[x.s] ?? 12;
    // each control's time: the runner's next split time at that code
    const mine = spl[x.i]?.l || [];
    let from = 0;
    const times = controls.map(([, code]) => {
      const j = mine.findIndex((p, k) => k >= from && p[0] === code);
      if (j < 0) return null;
      from = j + 1;
      return mine[j][1] * 10;
    });
    return { name: x.n, club: x.c, status, result: status === 0 ? x.t * 10 : null, start: x.d > 0 ? x.d * 10 : null, times,
      prel: status === 0 && x.p ? 1 : 0 };
  });
  const fin = list.filter((x) => x.status === 0).map((x) => x.result).sort((a, b) => a - b);
  const per = controls.map((_, i) => list.map((x) => x.times[i]).filter((t) => t != null).sort((a, b) => a - b));
  return {
    controls,
    rows: list.map((x) => [x.status === 0 ? fin.indexOf(x.result) + 1 : null, x.name, x.club, x.result, x.status,
      x.status === 0 ? x.result - fin[0] : null, null, x.start,
      controls.length ? x.times.map((t, i) => (t == null ? null : [t, per[i].indexOf(t) + 1, t - per[i][0]])) : null, x.prel]),
  };
}
