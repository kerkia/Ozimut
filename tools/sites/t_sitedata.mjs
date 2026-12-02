// Tests of a real club site's live data (functions/_lib/sitedata.js) on fakes of ASSETS, R2 and D1: the keys asked for come
// back, the privacy rules hold (a hidden runner, minors, the ranking for members only, results off) and a failing provider
// gives its empty value. Invented clubs and people only.
// node tools/sites/t_sitedata.mjs
import { liveData, packOf, labelOf, clubRaces, _clear } from "../../functions/_lib/sitedata.js";

let fails = 0, passes = 0;
const ok = (cond, what) => { if (cond) passes++; else { fails++; console.error("FAIL:", what); } };
const eq = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), `${what}: ${JSON.stringify(a)} !== ${JSON.stringify(b)}`);

const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Paris" });
const plus = (n) => { const d = new Date(`${today}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const CODE = "7799";

// ---- the club's digest, as site_clubsite.py writes it --------------------------------------------------------------------------
const row = (id, name, short, minor, cat, place, extra = {}) => ({ name, ...(minor ? { short } : {}), minor, ...(id ? { id } : {}), place, cat, circuit: "A", time: 1800, status: "ok", ...extra });
const digest = {
  name: "BALISE EXEMPLE", asOf: today, publicFrom: 2024,
  weekend: { label: plus(-2), from: plus(-2), to: plus(-1), races: 2, runners: 3, podiums: 2,
    lines: [{ name: "Alix Martin", minor: false, id: "fr111", cat: "D21", podium: true, place: 1, race: "Régionale" },
      { name: "Léo Durand", short: "Léo D.", minor: true, id: "fr222", cat: "H14", podium: true, place: 2, race: "Régionale" },
      { name: "Hugo Petit", minor: false, id: "fr333", cat: "H45", place: 7, race: "Régionale" }],
    links: [{ label: "Régionale", href: "ozimut:results:a1" }] },
  results: [{ id: "a1", date: plus(-2), race: "Régionale", place: "Bois", src: "organiser", href: "ozimut:results:a1",
    rows: [row("fr111", "Alix Martin", "Alix M.", false, "D21", 1, { podium: true }), row("fr222", "Léo Durand", "Léo D.", true, "H14", 2, { podium: true }),
      row("fr333", "Hugo Petit", "Hugo P.", false, "H45", 7), row(null, "Inconnu Sans", "Inconnu S.", true, "", 9)] }],
  ranking: { members: true, asOf: today, byTerrain: {
    For: { asOf: today, terrain: "For", ranked: 3, rows: [{ name: "Alix Martin", minor: false, id: "fr111", rank: 1, cat: "D21", value: 6100, delta: 40 },
      { name: "Léo Durand", short: "Léo D.", minor: true, id: "fr222", rank: 2, cat: "H14", value: 5100, delta: 90 },
      { name: "Hugo Petit", minor: false, id: "fr333", rank: 3, cat: "H45", value: 4800 }],
    progress: [{ name: "Léo Durand", short: "Léo D.", minor: true, id: "fr222", cat: "H14", delta: 90 }], cup: { place: 12, of: 170, season: 2026 } },
    Spr: { asOf: today, terrain: "Spr", ranked: 1, rows: [{ name: "Hugo Petit", minor: false, id: "fr333", rank: 1, cat: "H45", value: 4000 }], progress: [] } } },
  palmares: { titles: [{ year: 2025, what: "champ.fmd", cat: "D21", medal: 1, who: "Alix Martin", minor: false, id: "fr111" },
    { year: 2015, what: "champ.fld", cat: "H21", medal: 3, who: "Hugo Petit", minor: false, id: "fr333" }],
    relays: [{ year: 2024, what: "relay.cfc2", place: 3, team: "Balise 1" }, { year: 2023, what: "relay.rcH21", place: 5, team: "Balise" }] },
  figures: { members: 40, juniors: 9, women: 0.4, ranked: 30, seasons: [{ year: 2025, members: 38 }], pyramid: [{ band: "10-19", w: 3, m: 4 }] },
  organised: [{ id: "c500", key: "a9005", date: plus(-5), name: "Passée", place: "Bois", n: 120, format: "MD", discipline: "For", href: "ozimut:race:500", splits: "ozimut:splits:a9005" },
    { id: "pv77", key: "pv77", date: plus(-3), name: "Course provisoire", place: "Parc", n: 60, format: "Sprint", discipline: "Spr", href: "ozimut:results:pv77" },
    { id: "c501", date: plus(-40), name: "Nationale du club", place: "Forêt", n: 400, format: "LD", discipline: "For", level: "Nat.", href: "ozimut:race:501" }],
  season: { season: 2026, asOf: today, current: true, disciplines: [
    { terrain: "For", w: [{ rank: 1, name: "Alix Martin", minor: false, id: "fr111", cat: "D21", value: 6000, races: 5, best: 6200, bestRace: "Régionale", bestDate: plus(-2) }],
      m: [{ rank: 1, name: "Léo Durand", short: "Léo D.", minor: true, id: "fr222", cat: "H14", value: 5200, races: 4, best: 5300 },
        { rank: 2, name: "Hugo Petit", minor: false, id: "fr333", cat: "H45", value: 4900, races: 6, best: 5100 }] },
    { terrain: "Spr", w: [{ rank: 1, name: "Alix Martin", minor: false, id: "fr111", cat: "D21", value: 5000, races: 2, best: 5100 }], m: [] }] },
  records: [{ label: "rec.races", value: 21, who: "Hugo Petit", minor: false, id: "fr333", cat: "H45" },
    { label: "rec.podiums", value: 6, who: "Léo Durand", short: "Léo D.", minor: true, id: "fr222", cat: "H14" }],
};
const agenda = { events: [
  { kind: "c", id: 9001, date: plus(10), name: "Régionale du club", place: "Bois", org: `${CODE} - BALISE EXEMPLE`, spec: "Pédestre", epr: "MD", groupe: "Groupe D", dep: "77",
    reg: { url: "https://example.org/inscr", close: plus(5), closed: false } },
  { kind: "c", id: 9002, date: plus(20), name: "Nationale lointaine", place: "Loin", org: "1301 - AUTRE", spec: "Pédestre", epr: "LD", groupe: "Groupe B1", dep: "13" },
  { kind: "c", id: 9003, date: plus(15), name: "Départementale voisine", place: "Près", org: "7798 - VOISIN", spec: "Pédestre", epr: "Sprint", groupe: "Groupe D", dep: "77" },
  { kind: "c", id: 9004, date: plus(15), name: "Régionale ailleurs", place: "Ailleurs", org: "6901 - AILLEURS", spec: "Pédestre", groupe: "Groupe D", dep: "69" },
  { kind: "c", id: 9005, date: plus(-5), name: "Passée", place: "Bois", org: `${CODE} - BALISE EXEMPLE`, spec: "Pédestre", groupe: "Groupe D", dep: "77" },
] };
const provIndex = { races: [{ key: "a1", date_iso: today, name: "Course du jour", org: `${CODE} - BALISE EXEMPLE`, ongoing: 5, runners: 80, results: true },
  { key: "a9005", agenda_id: 9005, date_iso: plus(-5), name: "Passée", org: `${CODE} - BALISE EXEMPLE`, results: false }] };
const clubdir = { ligues: [{ code: "IF", name: "Île-de-France", depts: [{ code: "77", name: "Seine-et-Marne", cdco: true,
  clubs: [{ code: CODE, name: "BALISE EXEMPLE", site: "https://example.org/" }, { code: "7798", name: "VOISIN" }] }] }] };

function fakeAssets({ fail = false } = {}) {
  const files = { [`/data/fr/clubsite/p${packOf(CODE)}.json`]: { [CODE]: digest }, "/data/fr/agenda.json": agenda,
    "/data/prov/pub/index.json": provIndex, "/data/fr/clubdir.json": clubdir };
  return { calls: 0, async fetch(u) {
    this.calls++;
    if (fail) throw new Error("assets down");
    const p = new URL(u).pathname;
    return p in files ? new Response(JSON.stringify(files[p]), { status: 200 }) : new Response("", { status: 404 });
  } };
}
function fakeR2({ fail = false } = {}) {
  const store = new Map([
    ["trainreg/trpub0001.json", { body: { open: true, access: "public", time: "18:30", place: "Parc", note: "Courbes\nsuite", people: [{ name: "Camille Roux" }, { name: "Jules" }] }, meta: { o: "42", a: "public", op: "1", n: "2" } }],
    ["trainreg/trclub001.json", { body: { open: true, access: "club", time: "10:00", place: "Forêt", people: [{ name: "Inès Blanc" }] }, meta: { o: "42", a: "club", op: "1", n: "1" } }],
    ["trainreg/trother01.json", { body: { open: true, access: "public", people: [] }, meta: { o: "7", a: "public", op: "1", n: "0" } }],
    ["analyses-meta/an1.json", { body: {}, meta: { id: "an1", vis: "public", visitors: "1", orgClub: CODE, date: plus(-3), title: "Entraînement bois" } }],
    ["analyses-meta/an2.json", { body: {}, meta: { id: "an2", vis: "club", visitors: "", orgClub: CODE, date: plus(-4), title: "Réservée" } }],
    ["analyses-meta/an3.json", { body: {}, meta: { id: "an3", vis: "password", visitors: "", orgClub: "1301", date: plus(-6), title: "Entraînement à code" } }],
    ["analyses-meta/an4.json", { body: {}, meta: { id: "an4", vis: "public", visitors: "1", orgClub: CODE, draft: "1", date: plus(-1), title: "Brouillon" } }],
    ["analyses-meta/an5.json", { body: {}, meta: { id: "an5", vis: "public", visitors: "1", orgClub: "1301", date: plus(-2), title: "Autre club" } }],
    ["analyses-meta/an6.json", { body: {}, meta: { id: "an6", vis: "public", visitors: "", orgName: `${CODE} - BALISE EXEMPLE`, date: plus(-7), title: "Pour les comptes" } }],
    // the members' area's collections (clubhub.collectMeta): by agenda id, by day and name, an empty one, another club's
    ["clubhub/42/collect/col1.json", { body: {}, meta: { name: "Nationale lointaine", date: plus(20), ag: "9002", state: "open", kind: "race", n: "12" } }],
    ["clubhub/42/collect/col2.json", { body: {}, meta: { name: "La Départementale voisine", date: plus(15), state: "sent", kind: "race", n: "3" } }],
    ["clubhub/42/collect/col3.json", { body: {}, meta: { name: "Régionale du club", date: plus(10), ag: "9001", state: "open", kind: "race", n: "0" } }],
    ["clubhub/7/collect/col4.json", { body: {}, meta: { name: "Régionale du club", date: plus(10), ag: "9001", state: "open", kind: "race", n: "9" } }],
    ["analyses/an1/trace-0-5.json", { body: {}, meta: { vis: "1" } }], ["analyses/an1/trace-0-6.json", { body: {}, meta: { vis: "" } }],
  ]);
  return {
    async get(k) { if (fail) throw new Error("r2 down"); const o = store.get(k); return o ? { json: async () => o.body, customMetadata: o.meta } : null; },
    async list({ prefix }) { if (fail) throw new Error("r2 down"); return { objects: [...store.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key, customMetadata: store.get(key).meta })), truncated: false }; },
  };
}
function fakeD1({ fail = false } = {}) {
  const events = [
    { id: "trpub0001", name: "Entraînement du jeudi", date: plus(3), type: "training", org_id: 42, analysis: null },
    { id: "trclub001", name: "Sortie club", date: plus(5), type: "training", org_id: 42, analysis: null },
    { id: "compet001", name: "Régionale du club", date: plus(10), type: "individual", org_id: 42, race_key: "a9001", place: "Bois", analysis: null },
    { id: "compet002", name: "Course du jour", date: today, type: "individual", org_id: 42, race_key: "a1", place: "Bois", analysis: "an1" },
    { id: "compet003", name: "Passée du club", date: plus(-5), type: "individual", org_id: 42, race_key: "a9005", place: "", analysis: null },
    // trainings without a sign-up list: one past with its analysis (published), one of before the org tie (org_id NULL, the club's number)
    { id: "trnolist1", name: "Séance du mardi", date: plus(-8), type: "training", org_id: 42, analysis: "an3" },
    { id: "trold0001", name: "Ancienne séance", date: plus(7), type: "training", org_id: null, club: `${CODE} - BALISE EXEMPLE` },
    { id: "trother02", name: "Séance voisine", date: plus(7), type: "training", org_id: null, club: "7798 - VOISIN" },
  ];
  // the club's events as sitedata's clubEvents asks them: since, then the org id and / or the club's number « 7799% »
  const clubEv = (sql, args) => {
    const training = !/NOT LIKE 'training%'/.test(sql), since = args[0];
    const orgs = args.filter((a) => typeof a === "number"), likes = args.filter((a) => typeof a === "string" && a.endsWith("%")).map((a) => a.slice(0, -1));
    return events.filter((e) => /^training/.test(e.type) === training && e.date >= since
      && (orgs.includes(e.org_id) || (e.org_id == null && likes.some((l) => String(e.club || "").startsWith(l))))).sort((a, b) => b.date.localeCompare(a.date));
  };
  return { prepare(sql) {
    let args = [];
    const run = () => {
      if (fail) throw new Error("no such table: events");
      if (/FROM entry_forms f\s+JOIN events/.test(sql)) return [{ event_id: "compet001", state: "open", opens: null, closes: null, late_until: null, race_key: "a9001", date: plus(10) }];
      if (/FROM entry_forms WHERE event_id IN/.test(sql)) return [{ event_id: "compet001", state: "open", published_at: null }];
      if (/FROM orgs WHERE UPPER\(cc\)/.test(sql)) return args[0] === "FR" && args[1] === "club" && args[2] === CODE ? [{ id: 42 }] : [];
      if (/LIKE 'training%' AND date >= \?/.test(sql)) return clubEv(sql, args);
      if (/FROM events WHERE org_id = \?/.test(sql)) return events.filter((e) => e.org_id === args[0]);
      if (/FROM org_maps/.test(sql)) return [{ id: 1, name: "Bois public", scale: 10000, standard: "ISOM2017-2", revised: "2024", rights: '{"thumb":{"by":1}}', state: "current" },
        { id: 2, name: "Bois privé", scale: 10000, rights: "{}", state: "current" }];
      return [];
    };
    const st = { bind: (...a) => { args = a; return st; }, all: async () => ({ results: run() }), first: async () => run()[0] || null };
    return st;
  } };
}
const env = (o = {}) => ({ ASSETS: fakeAssets(o.assets), BUCKET: fakeR2(o.r2), DB: fakeD1(o.d1), SITE_URL: "https://ozimut.com" });
const site = (settings = {}, more = {}) => ({ v: 1, kind: "club", name: "Balise Exemple", lang: "fr", org: 42, identity: { org: `${CODE}IF` },
  pages: [{ id: "p", slug: "", blocks: [{ id: "b", type: "ranking", props: { terrain: "For" } }] }], settings: { publicData: { results: true, ranking: "members", minors: "initial" }, hidden: [], ...settings }, ...more });
const ALL = ["agenda", "nextup", "trainings", "tryouts", "weekend", "results", "ranking", "palmares", "figures", "records", "maps", "analyses", "events", "live", "join"];

// ---- every key asked for comes back, nothing else ------------------------------------------------------------------------------
_clear();
let d = await liveData(env(), site(), new Set(ALL), null);
eq(Object.keys(d).sort(), [...ALL].sort(), "the keys asked for");
d = await liveData(env(), site(), new Set(["figures"]), null);
eq(Object.keys(d), ["figures"], "only what is asked");
eq(await liveData(env(), site(), new Set(), null), {}, "nothing asked");

// ---- the agenda ------------------------------------------------------------------------------------------------------------------
_clear();
d = await liveData(env(), site(), ["agenda", "nextup"], null);
const names = d.agenda.map((x) => x.name);
ok(names.includes("Régionale du club") && names.includes("Nationale lointaine") && names.includes("Départementale voisine"), "agenda: organised, national, the département's");
ok(!names.includes("Régionale ailleurs") && !names.includes("Passée"), "agenda: not another région's local race, not a past one");
const own = d.agenda.find((x) => x.name === "Régionale du club");
ok(own.organised && own.entriesOpen && own.href === "ozimut:entry:compet001", "agenda: Ozimut's open form wins over the federation's link");
ok(d.agenda.some((x) => x.id === "otrpub0001" && x.kind === "training"), "agenda: the club's own Orga training");
eq(d.nextup.race?.name, "Régionale du club", "nextup: the next race");
eq(d.nextup.training?.id, "trpub0001", "nextup: the next training");
eq(d.agenda.find((x) => x.id === "a9002")?.entered, 12, "agenda: members signed up, by the collection's agenda id");
eq(d.agenda.find((x) => x.id === "a9003")?.entered, 3, "agenda: members signed up, by day and name");
ok(!("entered" in own) && !d.agenda.find((x) => x.id === "a9004"), "agenda: nothing for an empty collection, nor another club's");
ok(!JSON.stringify(d.agenda).includes("col1"), "agenda: the count only");
_clear();
d = await liveData(env(), { ...site(), org: 0 }, ["agenda"], null, { org: 0, member: false, preview: true });
ok(d.agenda.length && !d.agenda.some((x) => x.entered), "a private preview: no members' counts (its reference org is not its own)");
_clear();
const races = await clubRaces(env(), { org: 42, code: CODE, cc: "fr" });
const r9001 = races.find((x) => x.id === "a9001");
ok(r9001 && r9001.agendaId === "9001" && r9001.organised && r9001.discipline === "For" && r9001.date === plus(10), "clubRaces: the club's calendar races with their agenda id");
ok(races.some((x) => x.agendaId === "9002") && !races.some((x) => x.id === "otrpub0001"), "clubRaces: competitions only, no trainings");

// ---- trainings: public in full (first names), others locked unless a member ---------------------------------------------------
_clear();
d = await liveData(env(), site(), ["trainings", "tryouts"], null);
const pub = d.trainings.find((x) => x.id === "trpub0001"), club = d.trainings.find((x) => x.id === "trclub001");
eq(pub.going, ["Camille", "Jules"], "a public training's first names only");
ok(pub.time === "18:30" && pub.place === "Parc", "a public training whole");
ok(club.locked && !club.going.length && !club.place && club.count === 1, "a club training: its name, day and count only");
ok(!d.trainings.some((x) => x.id === "trother01"), "another club's training never");
eq(d.tryouts.map((x) => x.id), ["trpub0001"], "tryouts: the public ones to come");
const nolist = d.trainings.find((x) => x.id === "trnolist1"), oldOne = d.trainings.find((x) => x.id === "trold0001");
ok(nolist && nolist.noreg && nolist.past && nolist.count === 0 && !nolist.open && !nolist.place && !nolist.going.length, "a training without a list: its name and day");
eq(nolist?.analysis, "ozimut:analysis:an3", "a past training without a list: its published analysis");
ok(oldOne && oldOne.noreg && oldOne.href === "ozimut:training:trold0001", "a training of before the org tie, by the club's number");
ok(!d.trainings.some((x) => x.id === "trother02"), "another club's number never");
d = await liveData(env(), site(), ["trainings"], { id: 5, member: true });
eq(d.trainings.find((x) => x.id === "trclub001").going, ["Inès"], "a member sees the club's training");

// ---- a private preview: its reference club's org, read only --------------------------------------------------------------------
_clear();
const pvSite = { ...site(), org: 0 };
d = await liveData(env(), pvSite, ["trainings", "events"], null, { org: 0, member: false });
ok(!d.trainings.some((x) => x.id === "trpub0001") && d.trainings.some((x) => x.id === "trold0001"), "no org: only the trainings carrying the club's number");
_clear();
d = await liveData(env(), pvSite, ["trainings", "events"], null, { org: 0, member: false, preview: true });
ok(d.trainings.some((x) => x.id === "trpub0001") && d.trainings.find((x) => x.id === "trclub001")?.locked, "preview: the club's trainings, as a visitor");
ok(d.events.some((x) => x.id === "compet001"), "preview: the club's Orga events");
_clear();
d = await liveData(env(), { ...pvSite, identity: { org: "1301" } }, ["trainings"], null, { org: 0, preview: true });
eq(d.trainings, [], "preview: an org not on Ozimut gives nothing org-only (never made)");

// ---- the digest's privacy rules --------------------------------------------------------------------------------------------------
_clear();
d = await liveData(env(), site(), ["weekend", "results", "ranking", "palmares", "records", "figures"], null);
ok(d.ranking === null, "ranking: nobody but members by default");
const resNames = d.results[0].rows.map((x) => x.name);
ok(resNames.includes("Léo D.") && !resNames.includes("Léo Durand"), "a minor shortened");
ok(resNames.includes("Inconnu S."), "an unknown category shortened too");
ok(d.results[0].rows.every((x) => !("id" in x) && !("minor" in x) && !("short" in x)), "the server's fields never sent");
ok(d.weekend.lines.some((x) => x.name === "Léo D."), "weekend: a minor shortened");
ok(/–|-/.test(d.weekend.label) && !/\//.test(d.weekend.label), "weekend: its days in words");
eq(d.palmares.titles.map((x) => x.what), ["Championnat de France MD", "Championnat de France LD"], "palmarès: the championships named");
eq(d.palmares.titles[1].who, "", "palmarès: a name before the public period, to members only");
eq(d.palmares.relays[0].what, "Championnat de France des clubs — N2", "relays named");
eq(d.palmares.titles[0].link, "ozimut:palmares:champ.fmd:2025:D21", "a title links its championship's edition and category");
eq(d.palmares.relays.map((x) => x.link), ["ozimut:palmares:relay.cfc2:2024", "ozimut:palmares:relay.rcH21:2023"], "a relay links its edition");
eq(d.records.find((x) => x.value === 6).who, "Léo D.", "records: a minor shortened");
eq(d.records[0].label, "Le plus de courses cette saison", "records labelled");
d = await liveData(env(), site(), ["season"], null);
ok(d.season && d.season.season === 2026 && d.season.current === true && d.season.disciplines.length === 2, "season: to a visitor, every discipline");
eq(d.season.disciplines[0].m.map((x) => x.name), ["Léo D.", "Hugo Petit"], "season: a minor shortened");
ok(!d.season.disciplines[0].m[0].rid && d.season.disciplines[0].m[1].rid === "fr333", "season: an adult's page linked, never a minor's");
ok(d.season.disciplines[0].w.every((x) => !("id" in x) && !("minor" in x) && !("short" in x)), "season: the server's fields never sent");
d = await liveData(env(), site({ publicData: { results: true }, hidden: ["fr111"] }), ["season"], null);
eq(d.season.disciplines.map((x) => x.terrain), ["For"], "season: a hidden runner left out, a discipline left empty dropped");
eq(d.season.disciplines[0].m.map((x) => x.rank), [1, 2], "season: ranks counted again");
d = await liveData(env(), site({ publicData: { results: false } }), ["season"], null);
ok(d.season === null, "season: off with the results");

d = await liveData(env(), site(), ["ranking", "palmares"], { id: 5, member: true });
ok(d.ranking && d.ranking.terrain === "For" && d.ranking.rows.length === 3, "ranking: a member, the block's discipline");
eq(d.ranking.cup, { place: 12, of: 170, season: 2026 }, "ranking: the cup");
ok(d.ranking.byTerrain?.Spr?.rows.length === 1, "ranking: every discipline under byTerrain");
eq(d.palmares.titles[1].who, "Hugo Petit", "palmarès: a member sees the older names");

d = await liveData(env(), site({ publicData: { results: true, ranking: "public", minors: "full" }, hidden: ["fr111"] }), ["weekend", "results", "ranking", "records", "palmares"], null);
ok(d.ranking && !d.ranking.rows.some((x) => x.name === "Alix Martin"), "ranking public; a hidden runner left out");
ok(!d.results[0].rows.some((x) => x.name === "Alix Martin") && !d.weekend.lines.some((x) => x.name === "Alix Martin"), "hidden: out of results and weekend");
ok(!d.palmares.titles.some((x) => x.who === "Alix Martin"), "hidden: out of the palmarès");
eq(d.weekend.podiums, 1, "weekend: the podiums counted without the hidden runner");
ok(d.results[0].rows.some((x) => x.name === "Léo Durand"), "minors: full names when the site says so");

d = await liveData(env(), site({ publicData: { results: false, ranking: "off" } }), ["weekend", "results", "records", "ranking", "figures"], { id: 5, member: true });
ok(d.weekend === null && d.results.length === 0 && d.records.length === 0, "results off: nothing of them");
ok(d.ranking === null, "ranking off: not even to members");
ok(d.figures && d.figures.members === 40, "figures stay (aggregates)");

// ---- maps, analyses, events, live ------------------------------------------------------------------------------------------------
_clear();
d = await liveData(env(), site(), ["maps", "analyses", "events", "live", "join"], null);
eq(d.maps.map((x) => x.name), ["Bois public"], "maps: those with a public thumbnail only");
eq(d.analyses.map((x) => [x.id, x.access, x.runners]), [["an1", "open", 1], ["an2", "club", undefined], ["an3", "locked", undefined], ["an6", "account", undefined]],
  "analyses: every published one of the club (its events' too), newest first, its access; runners counted only when open");
ok(d.analyses.every((x) => x.href === `ozimut:analysis:${x.id}`), "analyses: Ozimut's page for each");
const ev1 = d.events.find((x) => x.id === "compet001"), ev2 = d.events.find((x) => x.id === "compet002");
ok(ev1.state === "open" && ev1.tabs.includes("inscriptions"), "events: entries open");
ok(ev2.state === "live" && ev2.tabs.includes("resultats") && ev2.tabs.includes("analyse"), "events: today's, with results and analysis");
ok(!d.events.some((x) => /^tr/.test(x.id)), "events: no training");
ok(!d.events.some((x) => x.id === "a9001"), "events: the agenda's competition the Orga event holds is one line");
const passed = d.events.find((x) => x.id === "compet003");
ok(passed && passed.state === "done" && passed.links.resultats === "ozimut:race:500" && passed.links.splits === "ozimut:splits:a9005" && passed.tabs.includes("splits"),
  "events: an Orga event completed by the federation's results (same race key)");
ok(!d.events.some((x) => x.id === "c500"), "events: the digest's line merged, not repeated");
const prov = d.events.find((x) => x.id === "pv77"), natl = d.events.find((x) => x.id === "c501");
ok(prov && prov.state === "done" && prov.href === "ozimut:results:pv77" && natl && natl.level === "Nat." && natl.href === "ozimut:race:501", "events: the digest's organisations");
const order = d.events.map((x) => x.id);
ok(order.indexOf("compet002") < order.indexOf("compet001") && order.indexOf("compet001") < order.indexOf("pv77") && order.indexOf("pv77") < order.indexOf("compet003")
  && order.indexOf("compet003") < order.indexOf("c501"), "events: coming soonest first, then past newest first");
const dn = await liveData(env({ d1: { fail: true } }), { ...site(), org: 1 }, ["events"], null);
ok(dn.events.some((x) => x.id === "a9001" && x.state === "open" && x.links.inscriptions) && dn.events.some((x) => x.id === "c500"),
  "events: a club with no org, no Orga: the agenda's and the federation's organisations");
ok(d.live.on && d.live.race === "Course du jour" && d.live.out === 5, "live: a race of the club under way");
ok(d.join.online === false && Object.keys(d.join).every((k) => ["online", "season"].includes(k)), "join: nothing personal");

// ---- a committee -----------------------------------------------------------------------------------------------------------------
_clear();
d = await liveData(env(), { ...site(), kind: "committee", org: 0, identity: { org: "77" } }, ["calendar", "clubs"], null);
ok(d.calendar.some((x) => x.club === "VOISIN") && d.calendar.some((x) => x.club === "BALISE EXEMPLE"), "committee: its clubs' calendar");
eq(d.clubs.map((x) => [x.id, x.members]), [[CODE, 40], ["7798", 0]], "committee: its clubs and their members");

// ---- failures give empty values -------------------------------------------------------------------------------------------------
_clear();
d = await liveData(env({ assets: { fail: true }, r2: { fail: true }, d1: { fail: true } }), site(), new Set(ALL), { id: 5, member: true });
eq(Object.keys(d).sort(), [...ALL].sort(), "every key even when everything fails");
ok(Array.isArray(d.agenda) && !d.agenda.length && Array.isArray(d.trainings) && !d.trainings.length && Array.isArray(d.events), "lists empty");
ok(d.weekend === null && d.ranking === null && d.live.on === false && d.nextup.training === null, "objects empty");
_clear();
const half = env({ r2: { fail: true } });
d = await liveData(half, site(), ["trainings", "agenda", "results"], null);
ok(!d.trainings.length && d.agenda.length > 0 && d.results.length === 1, "one provider failing leaves the others");

// ---- the cache: a second page within minutes reads nothing again ------------------------------------------------------------------
_clear();
const e2 = env();
await liveData(e2, site(), ["agenda", "results"], null);
const n1 = e2.ASSETS.calls;
await liveData(e2, site(), ["agenda", "results"], null);
eq(e2.ASSETS.calls, n1, "cached per isolate");

// ---- the serving Function's options: the org and membership it knows ------------------------------------------------------------
_clear();
const noOrg = { ...site(), org: undefined };
d = await liveData(env(), noOrg, ["trainings", "ranking"], null, { org: 42, member: true });
ok(d.trainings.find((x) => x.id === "trclub001")?.going?.length === 1 && d.ranking?.rows?.length === 3, "opts: org and member from the caller");
d = await liveData(env(), noOrg, ["ranking"], { id: 9, member: true }, { org: 42, member: false });
ok(d.ranking === null, "opts.member false wins");

// ---- an event sub-site: entrants, start list, results ---------------------------------------------------------------------------
_clear();
const evEnv = env();
const D = evEnv.DB;
evEnv.DB = { prepare(sql) {
  let args = [];
  const run = () => {
    if (/FROM events WHERE id = \?/.test(sql)) return args[0] === "compet002" ? [{ id: "compet002", name: "Course du jour", date: today, race_key: "a1" }] : [];
    if (/SELECT state, classes, published_at FROM entry_forms/.test(sql)) return [{ state: "closed", classes: '[{"id":"c1","name":"H21","course":"A"}]', published_at: "2026-11-30T10:00" }];
    if (/start_s IS NOT NULL/.test(sql)) return [{ first_name: "Alix", last_name: "Martin", club_name: "BALISE", class_id: "c1", start_s: 37800 }];
    if (/FROM entries/.test(sql)) return [{ first_name: "Alix", last_name: "Martin", club_name: "BALISE", club_country: "FR", class_id: "c1" },
      { first_name: "Sam", last_name: "Lee", club_name: "OK Nord", club_country: "SE", class_id: "c1" }];
    return [];
  };
  if (/FROM events WHERE id|entry_forms WHERE event_id = \?|FROM entries/.test(sql)) { const st = { bind: (...a) => { args = a; return st; }, all: async () => ({ results: run() }), first: async () => run()[0] || null }; return st; }
  return D.prepare(sql);
} };
d = await liveData(evEnv, { ...site(), kind: "event" }, ["entries", "startlist", "evresults"], null, { org: 42, event: "compet002" });
ok(d.entries && d.entries.total === 2 && d.entries.nations === 2 && d.entries.rows[0].cat === "H21" && d.entries.rows[0].circuit === "A", "entries: the public list");
ok(!JSON.stringify(d.entries).match(/licence|card|birth|price/), "entries: nothing but names, clubs, classes");
ok(d.startlist.published && d.startlist.days[0].rows[0].time === "10:30:00", "start list: published");
ok(d.evresults === null, "results: none published yet (no list in the provisional copy)");

eq(labelOf("relay.rcD45", "en"), "French Relay Championships by class D45", "labels in English");

console.log(`${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
