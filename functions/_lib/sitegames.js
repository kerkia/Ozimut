// The games' leaderboard of a club's website (docs/sites/design.md « Games leaderboard »; owner, 2026-12-01: « the école de
// CO's kids' scores in the colour quizzes and the brevet, first name and initial only »): ctx.data.gamesboard, in the shape of
// site/assets/js/sitekit/schema.js LIVE.gamesboard. Called by sitedata.js (its provider « gamesboard »).
//
//   gamesBoard(env, site, org, member) -> { locked: true } | { season, boards, brevets } | null
//
// Read: the club's members in force (D1 org_members, 400 at most), and for each game key of the families the site's
// « gamesboard » blocks ask for, the R2 listing of games/<key>/u/ (kept 5 minutes) — only the members found there are read,
// games/<key>/u/<account>.json, one get each (functions/api/games/scores.js keeps an account's 20 best, best first).
// Names are always « Prénom N. », whatever the age; no account number, licence or last name leaves this module.

const LEVELS = ["green", "blue", "yellow", "orange", "purple"];           // games/colourquiz.js LEVELS
export const BREVET_PASS = 16;                                           // games/colourquiz.js BREVET.pass (of 20 questions)
export const FAMILIES = {
  colour: [...LEVELS.map((l) => [`colour-${l}`, "colour", l]), ["colour-rules", "colour", "rules"], ...LEVELS.map((l) => [`brevet-${l}`, "brevet", l])],
  puzzle: ["easy", "medium", "hard"].map((l) => [`puzzle-${l}`, "puzzle", l]),          // games/mappuzzle.js LEVELS
  scale: [["scale", "scale", ""]],
};
const MAX_MEMBERS = 400, KEEP = 20, LIST_TTL = 5 * 60e3, PARALLEL = 16;

const LISTS = new Map();
/** For the tests. */
export const _clear = () => LISTS.clear();

/** « Prénom N. »: the first name, the last name's initial (« Jean-Pierre », « de Vries » → « Jean-Pierre V. »). */
export function shortName(first, last) {
  const f = String(first || "").trim().replace(/\s+/g, " ");
  if (!f) return "";
  const cap = (w) => (w === w.toUpperCase() ? w.charAt(0) + w.slice(1).toLowerCase() : w);
  const fn = f.split(" ").map((w) => w.split("-").map(cap).join("-")).join(" ").slice(0, 40);
  const words = String(last || "").trim().split(/\s+/).filter(Boolean);
  const main = words.find((w) => /^\p{Lu}/u.test(w)) || words[words.length - 1] || "";
  const initial = main.replace(/^[^\p{L}]+/u, "").charAt(0).toUpperCase();
  return initial ? `${fn} ${initial}.` : fn;
}

/** The right answers of a « count » run (games/quiz.js: right × 1e6 − seconds). */
export const rightOf = (value) => Math.max(0, Math.ceil(Number(value) / 1e6));

/** The families the site's « gamesboard » blocks ask for (« colour » when none says). */
export function familiesOf(site) {
  const out = new Set();
  for (const p of site?.pages || []) for (const b of p?.blocks || []) {
    if (b?.type !== "gamesboard") continue;
    const g = b.props?.games;
    if (g === "all") Object.keys(FAMILIES).forEach((k) => out.add(k));
    else out.add(FAMILIES[g] ? g : "colour");
  }
  return out.size ? [...out] : ["colour"];
}

async function listed(env, prefix) {
  const hit = LISTS.get(prefix);
  if (hit && Date.now() - hit.at < LIST_TTL) return hit.p;
  const p = (async () => {
    const ids = new Set();
    let cursor;
    do {
      const r = await env.BUCKET.list({ prefix, cursor, limit: 1000 });
      for (const o of r.objects || []) { const m = /\/u\/(\d+)\.json$/.exec(o.key); if (m) ids.add(m[1]); }
      cursor = r.truncated ? r.cursor : undefined;
    } while (cursor && ids.size < 50000);
    return ids;
  })();
  LISTS.set(prefix, { at: Date.now(), p });
  if (LISTS.size > 200) LISTS.delete(LISTS.keys().next().value);
  p.catch(() => LISTS.delete(prefix));
  return p;
}
async function runsOf(env, key) {
  try { const o = await env.BUCKET.get(key); if (!o) return []; const v = await o.json(); return Array.isArray(v) ? v : []; } catch (e) { return []; }
}
async function inTurn(list, n, fn) {
  const out = new Array(list.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, list.length) }, async () => { while (i < list.length) { const k = i++; out[k] = await fn(list[k]); } }));
  return out;
}

/** ctx.data.gamesboard for a real club's site; `today` (« YYYY-MM-DD », Paris) gives the season. */
export async function gamesBoard(env, site, org, member, today = new Date().toISOString().slice(0, 10)) {
  if (!member && site?.settings?.publicData?.games !== "public") return { locked: true };
  if (!(Number(org) > 0) || !env?.DB || !env?.BUCKET) return null;
  let rows = [];
  try {
    rows = (await env.DB.prepare(`SELECT m.user_id, u.first_name, u.last_name FROM org_members m JOIN users u ON u.id = m.user_id
      WHERE m.org_id = ? AND m.state = 'ok' AND (m.until IS NULL OR m.until = '' OR m.until >= ?) AND u.status = 'active'
      ORDER BY m.user_id LIMIT ${MAX_MEMBERS}`).bind(Number(org), today).all()).results || [];
  } catch (e) { return null; }                    // migration 0030 not there
  const names = new Map();
  for (const r of rows) { const n = shortName(r.first_name, r.last_name); if (n) names.set(String(r.user_id), n); }
  const season = Number(today.slice(0, 4));
  const keys = familiesOf(site).flatMap((f) => FAMILIES[f]);
  const boards = [], brevets = [];
  await Promise.all(keys.map(async ([key, family, level]) => {
    const players = [...(await listed(env, `games/${key}/u/`).catch(() => new Set()))].filter((id) => names.has(id));
    if (!players.length) return;
    const all = await inTurn(players, PARALLEL, (id) => runsOf(env, `games/${key}/u/${id}.json`));
    const best = [];
    players.forEach((id, i) => {
      const runs = all[i].filter((r) => r && Number.isFinite(Number(r.value)));
      if (!runs.length) return;
      best.push({ name: names.get(id), label: String(runs[0].label || "").slice(0, 60), at: String(runs[0].at || "").slice(0, 10), value: Number(runs[0].value), higher: runs[0].higher !== false });
      if (family === "brevet") {
        const passed = runs.filter((r) => String(r.at || "").startsWith(String(season)) && rightOf(r.value) >= BREVET_PASS).map((r) => String(r.at).slice(0, 10)).sort();
        if (passed.length) brevets.push({ name: names.get(id), level, at: passed[0] });
      }
    });
    best.sort((a, b) => (a.higher ? b.value - a.value : a.value - b.value) || a.at.localeCompare(b.at));
    boards.push({ key, family, level, rows: best.slice(0, KEEP).map(({ name, label, at }) => ({ name, label, at })) });
  }));
  const order = keys.map(([k]) => k);
  boards.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
  brevets.sort((a, b) => LEVELS.indexOf(b.level) - LEVELS.indexOf(a.level) || a.at.localeCompare(b.at) || a.name.localeCompare(b.name));
  return { season, boards, brevets };
}
