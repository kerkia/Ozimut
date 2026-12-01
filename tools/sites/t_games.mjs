// Tests of the club sites' games leaderboard and of the new sites' trainings page (docs/sites/design.md « Games leaderboard »,
// « The trainings page of a new site »): the provider (functions/_lib/sitegames.js) on fakes of D1 and R2 — the club's members
// in force only, their best run per game and level, names as « Prénom N. », the brevets passed this season, members only unless
// public, nothing without an org —, the block's drawing, and a new site's « ozimut » block. Invented clubs and people only.
// node tools/sites/t_games.mjs
import { gamesBoard, shortName, rightOf, familiesOf, _clear } from "../../functions/_lib/sitegames.js";
import { liveData, _clear as clearData } from "../../functions/_lib/sitedata.js";
import { renderBlock } from "../../site/assets/js/sitekit/render.js";
import { BLOCKS, LIVE, PAGE_MODELS } from "../../site/assets/js/sitekit/schema.js";
import { newSite, serverTexts, pageFromModel, defaultProps } from "../../site/assets/js/clubsite/model.js";
import { newDoc } from "../../functions/_lib/sites.js";

let fails = 0, passes = 0;
const ok = (c, what) => { if (c) passes++; else { fails++; console.error("FAIL:", what); } };
const eq = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), `${what}: ${JSON.stringify(a)} !== ${JSON.stringify(b)}`);

// ---- names -------------------------------------------------------------------------------------------------------------------
eq(shortName("Léa", "Martin"), "Léa M.", "first name and initial");
eq(shortName("JEAN-PIERRE", "de Vries"), "Jean-Pierre V.", "capitals tamed, a particle skipped");
eq(shortName("", "Martin"), "", "no first name: nobody");
eq(shortName("Zoé", ""), "Zoé", "no last name: the first name");
eq(rightOf(16e6 - 300), 16, "a count run's right answers");
eq(rightOf(15e6 - 2), 15, "15 right is not 16");

// ---- fakes ---------------------------------------------------------------------------------------------------------------------
const TODAY = "2026-12-01";
const MEMBERS = [
  { user_id: 1, first_name: "Léa", last_name: "Martin", org_id: 42, state: "ok", until: null },
  { user_id: 2, first_name: "Hugo", last_name: "Petit", org_id: 42, state: "ok", until: "2027-08-31" },
  { user_id: 3, first_name: "Old", last_name: "Gone", org_id: 42, state: "ok", until: "2025-08-31" },     // no longer in force
  { user_id: 4, first_name: "Other", last_name: "Club", org_id: 7, state: "ok", until: null },            // another club
  { user_id: 5, first_name: "Pending", last_name: "One", org_id: 42, state: "pending", until: null },
];
const run = (value, at, label = "") => ({ uid: 0, name: "FULL NAME HIDDEN", value, higher: true, label, at });
const STORE = new Map([
  ["games/colour-green/u/1.json", [run(15e6 - 120, "2026-11-20T10:00:00Z", "15 / 15 · 2:00"), run(12e6 - 200, "2026-11-01T10:00:00Z", "12 / 15")]],
  ["games/colour-green/u/2.json", [run(14e6 - 90, "2026-11-21T10:00:00Z", "14 / 15 · 1:30")]],
  ["games/colour-green/u/3.json", [run(15e6 - 10, "2026-11-21T10:00:00Z", "15 / 15 · 0:10")]],
  ["games/colour-green/u/4.json", [run(15e6 - 5, "2026-11-21T10:00:00Z", "15 / 15 · 0:05")]],
  ["games/brevet-blue/u/1.json", [run(17e6 - 300, "2026-10-03T10:00:00Z", "17 / 20"), run(16e6 - 200, "2026-09-12T10:00:00Z", "16 / 20")]],
  ["games/brevet-blue/u/2.json", [run(15e6 - 100, "2026-11-03T10:00:00Z", "15 / 20")]],         // not passed
  ["games/brevet-green/u/2.json", [run(18e6 - 100, "2025-11-03T10:00:00Z", "18 / 20")]],        // passed last season
  ["games/puzzle-easy/u/1.json", [run(1e6 - 40, "2026-11-03T10:00:00Z", "1 / 1 · 0:40")]],
]);
let gets = 0;
const R2 = { async get(k) { gets++; const v = STORE.get(k); return v ? { json: async () => v } : null; },
  async list({ prefix }) { return { objects: [...STORE.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })), truncated: false }; } };
const D1 = { prepare(sql) {
  let args = [];
  const st = { bind: (...a) => { args = a; return st; }, all: async () => {
    if (!/FROM org_members m JOIN users u/.test(sql)) return { results: [] };
    const [org, day] = args;
    return { results: MEMBERS.filter((m) => m.org_id === org && m.state === "ok" && (!m.until || m.until >= day)) };
  }, first: async () => null };
  return st;
} };
const env = { DB: D1, BUCKET: R2 };
const site = (pd = {}, games = "colour") => ({ v: 1, kind: "club", name: "Balise Exemple", lang: "fr", org: 42, identity: { org: "7799IF" },
  pages: [{ id: "p", slug: "", blocks: [{ id: "g", type: "gamesboard", props: { games } }] }],
  settings: { publicData: { results: true, ranking: "members", minors: "initial", ...pd }, hidden: [] } });

// ---- the provider --------------------------------------------------------------------------------------------------------------
eq(familiesOf(site()), ["colour"], "the colour family by default");
eq(familiesOf(site({}, "all")).sort(), ["colour", "puzzle", "scale"], "« all »: every family");
_clear();
eq(await gamesBoard(env, site(), 42, false, TODAY), { locked: true }, "a visitor: locked when the scores are the members'");
let d = await gamesBoard(env, site(), 42, true, TODAY);
eq(d.season, 2026, "the season is the calendar year");
const green = d.boards.find((b) => b.key === "colour-green");
eq(green.rows.map((r) => r.name), ["Léa M.", "Hugo P."], "the members in force only, best first");
eq(green.rows[0], { name: "Léa M.", label: "15 / 15 · 2:00", at: "2026-11-20" }, "a row: name, label, day");
ok(!JSON.stringify(d).includes("Martin") && !JSON.stringify(d).includes("FULL NAME") && !/"(uid|user_id|value)"/.test(JSON.stringify(d)), "no last name, no stored name, no number");
eq(d.brevets, [{ name: "Léa M.", level: "blue", at: "2026-09-12" }], "a brevet passed this season (16 of 20), its first day; not one failed, not last season's");
ok(!d.boards.some((b) => b.family === "puzzle"), "only the families the blocks ask for");
ok(!STORE.has("games/colour-blue/u/1.json") && !d.boards.some((b) => b.key === "colour-blue"), "a game nobody played: no board");
_clear(); gets = 0;
d = await gamesBoard(env, site({ games: "public" }, "all"), 42, false, TODAY);
ok(!d.locked && d.boards.some((b) => b.key === "puzzle-easy"), "public: a visitor sees them, every family");
ok(gets <= 7, `one get per member and key played (${gets})`);
eq(await gamesBoard(env, site({ games: "public" }), 0, true, TODAY), null, "no org: no data");
clearData(); _clear();
d = await liveData(env, site(), ["gamesboard"], { id: 1, member: true });
ok(d.gamesboard && d.gamesboard.boards && d.gamesboard.boards.length, "sitedata's provider « gamesboard »");

// ---- the block -----------------------------------------------------------------------------------------------------------------
ok(BLOCKS.gamesboard && LIVE.gamesboard && BLOCKS.gamesboard.data === "gamesboard", "the block and its data in the schema");
const data = await gamesBoard(env, site(), 42, true, TODAY);
const ctx = (member, pd = {}) => ({ lang: "fr", base: "/bex", site: site(pd), member, now: TODAY, data: { gamesboard: member || pd.games === "public" ? data : { locked: true } } });
let h = renderBlock(site(), { id: "g", type: "gamesboard", props: { title: "Nos champions", games: "colour", count: 5 } }, ctx(true));
ok(h.includes("Nos champions") && h.includes("Léa M.") && h.includes("Quiz Vert") && h.includes("Brevets réussis en 2026"), "members: the boards and the brevets");
ok(h.includes('href="/#/jeux?onglet=colourquiz"'), "« Jouer sur Ozimut » opens the colour levels' game");
ok(h.includes("lv-gb-flag blue"), "a brevet's level flag");
h = renderBlock(site(), { id: "g", type: "gamesboard", props: { title: "Nos champions" } }, ctx(false));
ok(h.includes("lv-members") && !h.includes("Léa"), "a visitor: the members' card");
h = renderBlock(site({ games: "public" }), { id: "g", type: "gamesboard", props: { games: "colour" } }, ctx(false, { games: "public" }));
ok(h.includes("Hugo P."), "public: a visitor sees the names, first name and initial");
h = renderBlock(site(), { id: "g", type: "gamesboard", props: { games: "scale" } }, ctx(true));
ok(!h.includes("Léa M."), "a family with no score: nothing of the others");

// ---- a new site's trainings page: « S'entraîner aussi chez soi » ------------------------------------------------------------------
ok(PAGE_MODELS.trainings.includes("ozimut"), "the trainings page model holds the « ozimut » block");
const texts = { "pm.trainings": "S'entraîner", "bt.ozimut": "Ozimut pour les membres du club", "d.ozimut.title": "S'entraîner aussi chez soi", "d.ozimut.intro": "Entre deux séances…" };
const ON = { ozTrainings: true, ozAgenda: false, ozClub: false, ozRanking: false, ozAnalyses: true, ozMymaps: true, ozGames: true, ozLearn: true, ozVma: false, ozVirtuoz: true };
const pick = (p) => Object.fromEntries(Object.keys(ON).map((k) => [k, p[k]]));
for (const kind of ["club", "small"]) {
  const doc = newSite({ kind, name: "Balise Exemple", lang: "fr", theme: {}, models: kind === "club" ? ["home", "trainings"] : ["home", "club", "trainings"], texts });
  const b = doc.pages.find((p) => p.model === "trainings").blocks.find((x) => x.type === "ozimut");
  ok(b && b.props.title === "S'entraîner aussi chez soi" && b.props.intro === "Entre deux séances…", `${kind}: the block's title and intro`);
  eq(b && pick(b.props), ON, `${kind}: the cards on and off`);
}
const st = serverTexts(texts, "club", { name: "Balise Exemple" });
eq(st.blocks.ozimut.title, "S'entraîner aussi chez soi", "the server's words: the title");
const sdoc = newDoc("club", { name: "Balise Exemple", texts: st });
const sb = sdoc.pages.flatMap((p) => p.blocks).find((x) => x.type === "ozimut");
eq(sb && pick(sb.props), ON, "a site made on the server: the same cards");
const bare = newDoc("small", { name: "Balise Exemple" }).pages.flatMap((p) => p.blocks).find((x) => x.type === "ozimut");
eq(bare && pick(bare.props), ON, "the server's own defaults, without words");
ok(!newDoc("committee", { name: "CD 99" }).pages.some((p) => p.blocks.some((x) => x.type === "ozimut")), "committees: no trainings page, no block");
eq(pick(defaultProps("ozimut", texts)), Object.fromEntries(Object.keys(ON).map((k) => [k, true])), "added by hand: every card on");
eq(newDoc("club", { name: "X" }).settings.publicData.games, "members", "the games' scores: members only by default");
eq(pageFromModel("trainings", texts).title, "S'entraîner", "the page's title");

console.log(`${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
