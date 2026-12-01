// Tests of the links into Ozimut and the club sites' search (docs/sites/design.md « Links into Ozimut », « Search »):
// every "ozimut:" kind gives the app's address, the live blocks carry their links (never a minor's page), the « ozimut »,
// « regionagenda » and « search » blocks draw, the search finds accented words, ranks, never returns members-only content, and
// its page renders; the serving side's stored index, fresh and withdrawn articles. Invented clubs and people only.
// node tools/sites/t_links.mjs
import { href } from "../../site/assets/js/sitekit/util.js";
import { ozPath, clubFacts } from "../../site/assets/js/sitekit/ozlinks.js";
import { buildIndex, searchIndex, terms, stem, fold } from "../../site/assets/js/sitekit/search.js";
import { renderPage, renderBlock } from "../../site/assets/js/sitekit/render.js";
import { BLOCKS, PAGE_RESERVED, LIVE } from "../../site/assets/js/sitekit/schema.js";
import { searchSite, indexOnPublish, _clear as clearSearch } from "../../functions/_lib/sitesearch.js";
import { liveData, packOf, _clear } from "../../functions/_lib/sitedata.js";

let fails = 0, passes = 0;
const ok = (c, what) => { if (c) passes++; else { fails++; console.error("FAIL:", what); } };
const eq = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), `${what}: ${JSON.stringify(a)} !== ${JSON.stringify(b)}`);

// ---- every "ozimut:" kind ------------------------------------------------------------------------------------------------------
const KINDS = {
  "ozimut:entry:ev12ab": "/#/inscription?ev=ev12ab", "ozimut:training:tr99": "/#/entrainements?e=tr99",
  "ozimut:trainings:balise77": "/#/entrainements?c=balise77", "ozimut:trainings": "/#/entrainements", "ozimut:trainings:": "/#/entrainements",
  "ozimut:results:a9001": "/#/resultats?course=a9001", "ozimut:race:12345": "/#/courses?id=12345", "ozimut:splits:a9001": "/#/analyse-course?course=a9001",
  "ozimut:analysis:an1": "/#/analyses?id=an1", "ozimut:analyses": "/#/analyses", "ozimut:live": "/#/direct", "ozimut:live:812345": "/#/direct/812345",
  "ozimut:live:example.org/12": "/#/direct/example.org/12", "ozimut:agenda": "/#/agenda", "ozimut:agenda:a9001": "/#/agenda?id=9001",
  "ozimut:agenda:9001": "/#/agenda?id=9001", "ozimut:region:77": "/#/agenda?dep=77", "ozimut:region:77,91": "/#/agenda?dep=77,91",
  "ozimut:region:2a": "/#/agenda?dep=2A", "ozimut:past": "/#/agenda?periode=passees", "ozimut:club:7707": "/#/club/7707", "ozimut:club:x": "/#/clubs",
  "ozimut:ranking:7707": "/#/classement?club=7707", "ozimut:ranking": "/#/classement", "ozimut:runner:fr1234567": "/#/coureur/fr1234567",
  "ozimut:runner:bad id": "/#/coureur", "ozimut:palmares": "/#/relais-nationaux", 
  "ozimut:palmares:champ.fmd:2025:H21": "/#/relais-nationaux?onglet=crank&rc=fmd&ry=2025&rk=H21",
  "ozimut:palmares:champ.vsp:2019:": "/#/relais-nationaux?onglet=crank&rc=vsp&ry=2019",
  "ozimut:palmares:champ.fxx:2025:H21": "/#/relais-nationaux", "ozimut:palmares:champ.fmd:25:H21": "/#/relais-nationaux",
  "ozimut:palmares:champ.fmd:2025:<b>": "/#/relais-nationaux?onglet=crank&rc=fmd&ry=2025",
  "ozimut:palmares:relay.cfc2:2024": "/#/relais-nationaux?onglet=annee&comp=cfc&annee=2024&rcat=cfc2",
  "ozimut:palmares:relay.ttg:2023": "/#/relais-nationaux?onglet=annee&comp=cfc&annee=2023&rcat=ttg",
  "ozimut:palmares:relay.cneJ:2022": "/#/relais-nationaux?onglet=annee&comp=cne&annee=2022&rcat=cneJ",
  "ozimut:palmares:relay.crs:2021": "/#/relais-nationaux?onglet=annee&comp=crs&annee=2021&rcat=crs",
  "ozimut:palmares:relay.rcD18:2020": "/#/relais-nationaux?onglet=rcat&qv=rank&qy=2020&qk=rcD18",
  "ozimut:palmares:relay.constructor:2020": "/#/relais-nationaux", "ozimut:palmares:relay.rcX1:2020": "/#/relais-nationaux",
  "ozimut:games": "/#/jeux", "ozimut:games:maze": "/#/jeux?onglet=maze",
  "ozimut:learn": "/#/apprendre", "ozimut:learn:symboles": "/#/apprendre?vue=symboles", "ozimut:learn:test": "/#/apprendre?vue=test",
  "ozimut:learn:definitions": "/#/apprendre", "ozimut:vma": "/#/vma", "ozimut:mymaps": "/#/mes-cartes", "ozimut:virtuoz": "/#/virtuoz",
  "ozimut:orga": "/#/orga", "ozimut:coach": "/#/coach", "ozimut:arena": "/#/agenda", "ozimut:stats": "/#/classement", "ozimut:nothing": "/",
  "ozimut:entry:<script>": "/#/agenda",
};
for (const [link, want] of Object.entries(KINDS)) eq(href(link, { base: "/club" }), want, link);
eq(href("ozimut:join", { base: "/club" }), "/club/membres", "join stays the site's members' area");
eq(href({ label: "x", href: "ozimut:games:maze" }, {}), "/#/jeux?onglet=maze", "a link object");
eq(ozPath("results", "a1"), "/#/resultats?course=a1", "ozPath");
eq(clubFacts({ kind: "club", identity: { org: "9604VA" } }, {}), { code: "9604", deps: ["96"], slug: "", region: "", country: "fr" }, "a club's facts from its code");
eq(clubFacts({ kind: "committee", identity: { org: "CD77" } }, {}).deps, ["77"], "a committee's département");
eq(clubFacts({ kind: "club", identity: { org: "9604VA" } }, { club: { code: "9604", deps: ["96", "97"], trainSlug: "hvo" } }).slug, "hvo", "the data's facts first");
ok(PAGE_RESERVED.includes("recherche"), "« recherche » is no page's name");
ok(BLOCKS.ozimut && BLOCKS.regionagenda && BLOCKS.search && LIVE.club && LIVE.regionagenda, "the new blocks and data keys are in the schema");

// ---- words ------------------------------------------------------------------------------------------------------------------------
eq(fold("Œuvres d'Été"), "oeuvres d'ete", "fold");
eq([stem("Cartes"), stem("jeux"), stem("bus"), stem("classes")], ["carte", "jeu", "bus", "classe"], "stems");
eq(terms("Les cartes de la forêt"), ["carte", "foret"], "terms drop stop words");

// ---- the search ---------------------------------------------------------------------------------------------------------------
const site = {
  v: 1, kind: "club", name: "Balise Exemple", short: "BEX", lang: "fr", langs: ["fr", "en"], slug: "bex", identity: { org: "7799IF" },
  theme: { preset: "foret" }, nav: [{ page: "" }, { page: "club" }, { page: "prive" }],
  settings: { index: true, membersArea: true, publicData: { results: true, ranking: "members", minors: "initial" }, hidden: [] },
  pages: [
    { id: "h", slug: "", title: "Accueil", blocks: [{ id: "b1", type: "hero", props: { title: "Courir en forêt", text: "Le club de la vallée." } },
      { id: "b2", type: "text", props: { title: "Été", body: "<p>Les stages d'<b>été</b> en forêt de Brossac.</p>" }, tr: { en: { title: "Summer", body: "<p>Summer camps in the forest.</p>" } } }] },
    { id: "c", slug: "club", title: "Le club", blocks: [{ id: "b3", type: "faq", props: { title: "Questions", items: [{ q: "Faut-il une boussole ?", a: "<p>Non, nous en prêtons.</p>" }] } },
      { id: "b4", type: "documents", props: { title: "Documents", items: [{ label: "Statuts du club", file: "/x.pdf" }, { label: "Procès-verbal secret", file: "/y.pdf", members: true }] } },
      { id: "b5", type: "text", members: true, props: { title: "Annuaire", body: "<p>Téléphone confidentiel de Zéphyrin</p>" } },
      { id: "b6", type: "cards", props: { title: "Nos cartes", items: [{ title: "Carte du Bois Joli", text: "Une carte de sprint.", image: "img:abc" }] } }] },
    { id: "p", slug: "prive", title: "Page privée", members: true, blocks: [{ id: "b7", type: "text", props: { body: "<p>Zéphyrin et le trésor</p>" } }] },
    { id: "x", slug: "cachee", title: "Cachée", hidden: true, blocks: [{ id: "b8", type: "text", props: { body: "<p>Zéphyrin caché</p>" } }] },
  ],
};
const posts = [
  { id: "p1", slug: "nuit", title: "La nuit des cartes", summary: "Une course de nuit", html: "<p>Frontales et balises réfléchissantes, en forêt.</p>", state: "published", at: "2026-11-02" },
  { id: "p2", slug: "brouillon", title: "Brouillon forêt", html: "<p>forêt</p>", state: "draft", at: "2026-11-03" },
];
const idx = buildIndex(site, posts, { lang: "fr" });
ok(idx.docs.some((d) => d.kind === "page" && d.path === "") && idx.docs.some((d) => d.path === "club"), "public pages indexed");
ok(!idx.docs.some((d) => d.path === "prive" || d.path === "cachee"), "members-only and hidden pages never indexed");
ok(!JSON.stringify(idx).includes("Zéphyrin") && !JSON.stringify(idx).includes("Procès-verbal"), "members-only blocks and documents never indexed");
ok(!JSON.stringify(idx).includes("img:abc") && !JSON.stringify(idx).includes("/x.pdf"), "addresses and image refs left out");
ok(!idx.docs.some((d) => d.path === "a/brouillon"), "a draft article is not indexed");
let r = searchIndex(idx, "foret");
ok(r.total >= 2 && r.pages[0].path === "", "« foret » finds « forêt », the page titled with it first");
ok(r.posts.some((h) => h.path === "a/nuit"), "an article's body found");
ok(/<mark>forêt<\/mark>/i.test(r.pages[0].snippet) || /<mark>/.test(r.pages[0].snippet), "the snippet marks the word");
r = searchIndex(idx, "ÉTÉ");
eq(r.pages.map((h) => h.path), [""], "upper case and accents");
r = searchIndex(idx, "cartes");
ok(r.pages.some((h) => h.path === "club") && r.posts.some((h) => h.path === "a/nuit"), "a plural finds the singular and the plural");
r = searchIndex(idx, "boussole");
eq(r.pages.map((h) => h.path), ["club"], "a FAQ question");
eq(searchIndex(idx, "Zéphyrin").total, 0, "members-only content never found");
eq(searchIndex(idx, "procès verbal").total, 0, "a members-only document never found");
eq(searchIndex(idx, "statut").pages.map((h) => h.path), ["club"], "a document's label");
eq(searchIndex(idx, "bou").total, 1, "the last word may be a word's beginning");
eq(searchIndex(idx, "forêt boussole").total, 0, "every word must be found");
eq(searchIndex(idx, "").total, 0, "nothing asked, nothing found");
ok(searchIndex(idx, "<script>alert(1)</script> foret").pages.every((h) => !h.snippet.includes("<script")), "the snippets are escaped");
const en = buildIndex(site, posts, { lang: "en" });
eq(searchIndex(en, "summer").pages.map((h) => h.path), [""], "another language's props");

// ---- the results page --------------------------------------------------------------------------------------------------------------
let page = renderPage(site, "recherche", { lang: "fr", q: "forêt", posts, now: new Date("2026-12-01T10:00:00Z") });
ok(page.status === 200 && page.noindex && page.cache === false, "the results page: 200, noindex, never cached");
ok(page.html.includes('href="/bex"') && page.html.includes('href="/bex/a/nuit"') && page.html.includes("<mark>"), "it links each hit, marks the words");
ok(page.html.includes('action="/bex/recherche"') && page.html.includes('class="hd-search"'), "a search box in the header");
ok(!page.html.includes("Zéphyrin"), "no members-only text on it");
page = renderPage(site, "recherche", { lang: "fr", posts });
ok(page.html.includes("Tapez un mot"), "no words: an invitation");
page = renderPage(site, "recherche", { lang: "fr", q: "xylophone", posts });
ok(page.html.includes("Aucun résultat"), "nothing found: said");
page = renderPage(site, "recherche", { lang: "en", q: "summer", posts });
ok(page.html.includes('name="lang" value="en"') && page.html.includes("1 result for"), "another language keeps its language");
page = renderPage(site, "recherche", { lang: "fr", q: "x", posts, search: { q: "x", total: 1, pages: [{ kind: "page", path: "club", title: "Le club", snippet: "<mark>x</mark>" }], posts: [] } });
ok(page.html.includes('href="/bex/club"'), "the Function's results drawn as given");

// ---- the serving side: the stored index, articles published or withdrawn since ------------------------------------------------------
function r2() {
  const m = new Map();
  return { m, async get(k) { const v = m.get(k); return v ? { json: async () => JSON.parse(v) } : null; }, async put(k, v) { m.set(k, String(v)); } };
}
const env = { BUCKET: r2() };
await indexOnPublish(env, "42", site, { listPosts: async () => [posts[0]], getPost: async (e, k, id) => posts.find((p) => p.id === id) });
ok(env.BUCKET.m.has("sites/42/search.json"), "the index kept with the publication");
ok(JSON.parse(env.BUCKET.m.get("sites/42/search.json")).byLang.en, "one index a language of the site");
clearSearch();
const resolved = { key: "42", meta: { pubRev: 3 }, demo: false, site, posts: [posts[0]] };
r = await searchSite(env, resolved, "réfléchissantes", "fr");
eq(r.posts.map((h) => h.path), ["a/nuit"], "the stored index finds an article's body");
clearSearch();
r = await searchSite(env, { ...resolved, posts: [] }, "nuit", "fr");
eq(r.posts.length, 0, "an article withdrawn since leaves the results");
clearSearch();
r = await searchSite(env, { ...resolved, posts: [posts[0], { id: "p3", slug: "neuf", title: "Nouvel article sur les jeux", summary: "Des jeux", state: "published" }] }, "jeu", "fr");
eq(r.posts.map((h) => h.path), ["a/neuf"], "an article published since is found by its title");
clearSearch();
r = await searchSite({}, { key: "demo-x", meta: {}, demo: true, site, posts }, "boussole", "fr");
eq(r.pages.map((h) => h.path), ["club"], "a demo site: built on the fly");

// ---- the blocks' links ----------------------------------------------------------------------------------------------------------
const ctx = { lang: "fr", base: "/bex", site, member: false, now: "2026-12-01", data: {
  club: { code: "7799", deps: ["77"], trainSlug: "balise77" },
  agenda: [{ id: "a9001", date: "2026-12-10", name: "Régionale", place: "Bois", kind: "race", discipline: "For", oz: "ozimut:agenda:9001", href: "https://example.org/inscr", entriesOpen: true }],
  trainings: [{ id: "tr1", date: "2026-12-03", time: "18:30", title: "Courbes", place: "Parc", going: [], count: 0, open: true, href: "ozimut:training:tr1" }],
  results: [{ id: "a1", date: "2026-11-28", race: "Régionale", href: "ozimut:results:a1", splits: "ozimut:splits:a1",
    rows: [{ place: 1, name: "Alix Martin", cat: "D21", time: "30:00", rid: "fr111" }, { place: 2, name: "Léo D.", cat: "H14", time: "31:00", minor: true, rid: "fr222" }] }],
  regionagenda: [{ id: "a9003", date: "2026-12-12", name: "Départementale voisine", place: "Près", kind: "race", discipline: "Spr", club: "VOISIN", oz: "ozimut:agenda:9003", href: "ozimut:agenda:9003" }],
  events: [{ id: "e1", date: "2026-11-20", name: "Notre régionale", state: "done", tabs: ["annonce", "resultats", "splits"], links: { resultats: "ozimut:results:a1", splits: "ozimut:splits:a1" }, href: "ozimut:results:a1" }],
} };
const html = (type, props = {}) => renderBlock(site, { id: "t", type, props }, ctx);
let h = html("agenda");
ok(h.includes('href="/#/agenda?id=9001"') && h.includes('href="/#/agenda"'), "agenda: each item and the whole on Ozimut");
h = html("trainings");
ok(h.includes('href="/#/entrainements?e=tr1"') && h.includes('href="/#/entrainements?c=balise77"'), "trainings: each sign-up and the club's list");
h = html("results");
ok(h.includes('href="/#/coureur/fr111"') && !h.includes("fr222"), "results: a runner's page, never a minor's");
ok(h.includes('href="/#/analyse-course?course=a1"') && h.includes('href="/#/resultats?course=a1"') && h.includes('href="/#/club/7799"'), "results: the race's page, its splits, the club's page");
h = html("organisations");
ok(h.includes('href="/#/analyse-course?course=a1"'), "organisations: each tab's page");
h = html("ozimut");
for (const u of ["/#/entrainements?c=balise77", "/#/agenda?dep=77", "/#/club/7799", "/#/classement?club=7799", "/#/analyses", "/#/mes-cartes", "/#/jeux", "/#/apprendre", "/#/vma", "/#/virtuoz"]) ok(h.includes(`href="${u}"`), `ozimut card ${u}`);
h = html("ozimut", { ozGames: false, ozVma: false });
ok(!h.includes('href="/#/jeux"') && !h.includes('href="/#/vma"') && h.includes('href="/#/apprendre"'), "a card turned off is not drawn");
h = html("regionagenda", { title: "Près de chez nous" });
ok(h.includes("Départementale voisine") && h.includes('href="/#/agenda?dep=77"') && h.includes("VOISIN"), "regionagenda: the département's races, the whole on Ozimut");
h = html("search", { title: "Chercher" });
ok(h.includes('action="/bex/recherche"') && h.includes('name="q"'), "the search block");
ok(renderBlock(site, { id: "t", type: "ozimut", props: {}, members: true }, ctx).includes("b-reserved"), "a members-only block stays reserved");
// the palmarès: each title its championship's edition and category, each relay chip its edition's ranking (owner, 2026-12-01)
ctx.data.palmares = { titles: [{ year: 2025, what: "Championnat de France MD", who: "Alix Martin", cat: "D21", medal: 1, link: "ozimut:palmares:champ.fmd:2025:D21" },
  { year: 2024, what: "Championnat de France LD", who: "Hugo Petit", cat: "H45", medal: 2 }],
  relays: [{ year: 2024, what: "CFC — N2", short: "CFC N2", place: 3, link: "ozimut:palmares:relay.cfc2:2024" }, { year: 2023, what: "CNE", short: "CNE H", place: 5 }] };
h = html("palmares", { relays: true });
ok(h.includes('href="/#/relais-nationaux?onglet=crank&amp;rc=fmd&amp;ry=2025&amp;rk=D21"'), "palmarès: a title opens its edition and category");
ok(h.includes('<a class="lv-rchip pod" href="/#/relais-nationaux?onglet=annee&amp;comp=cfc&amp;annee=2024&amp;rcat=cfc2"'), "palmarès: a relay chip opens its edition");
ok(/<span class="lv-rchip"[^>]*><b>/.test(h) && h.includes('<span class="lv-small">Championnat de France LD</span>'), "palmarès: a line without a link stays plain");

// ---- the live data the links need (functions/_lib/sitedata.js) -------------------------------------------------------------------
const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Paris" });
const plus = (n) => { const d = new Date(`${today}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const CODE = "7799";
const files = {
  "/data/fr/agenda.json": { events: [
    { kind: "c", id: 9001, date: plus(10), name: "Régionale du club", place: "Bois", org: `${CODE} - BALISE EXEMPLE`, spec: "Pédestre", groupe: "Groupe D", dep: "77" },
    { kind: "c", id: 9003, date: plus(15), name: "Départementale voisine", place: "Près", org: "7798 - VOISIN", spec: "Pédestre", epr: "Sprint", groupe: "Groupe D", dep: "77" },
    { kind: "c", id: 9004, date: plus(15), name: "Ailleurs", place: "Loin", org: "6901 - AILLEURS", spec: "Pédestre", groupe: "Groupe D", dep: "69" },
    { kind: "c", id: 9005, date: plus(-5), name: "Passée", place: "Bois", org: "7798 - VOISIN", spec: "Pédestre", groupe: "Groupe D", dep: "77" }] },
  [`/data/fr/clubsite/p${packOf(CODE)}.json`]: { [CODE]: { name: "BALISE", results: [{ id: "a1", date: plus(-2), race: "Régionale", href: "ozimut:results:a1",
    rows: [{ name: "Alix Martin", minor: false, id: "fr111", place: 1, cat: "D21", time: 1800 }, { name: "Léo Durand", short: "Léo D.", minor: true, id: "fr222", place: 2, cat: "H14", time: 1900 }] }] } },
  "/data/prov/pub/index.json": { races: [{ key: "a1", splits: true }] },
};
const fenv = {
  ASSETS: { async fetch(u) { const p = new URL(u).pathname; return p in files ? new Response(JSON.stringify(files[p])) : new Response("", { status: 404 }); } },
  BUCKET: { async get(k) { return k === "trainclub/42.json" ? { json: async () => ({ code: "x", slug: "balise77" }) } : null; }, async list() { return { objects: [], truncated: false }; } },
};
_clear();
const real = { v: 1, kind: "club", lang: "fr", org: 42, identity: { org: `${CODE}IF` }, pages: [], settings: { publicData: { results: true } } };
const d = await liveData(fenv, real, ["club", "regionagenda", "results"], null);
eq(d.club, { cc: "fr", code: CODE, deps: ["77"], trainSlug: "balise77" }, "club: its code, département, trainings' name");
ok(d.regionagenda.some((x) => x.name === "Départementale voisine" && x.club === "VOISIN" && x.oz === "ozimut:agenda:9003"), "regionagenda: the département's coming races, the organiser named, their page");
ok(d.regionagenda.some((x) => x.name === "Régionale du club" && x.organised), "regionagenda: the club's own marked");
ok(!d.regionagenda.some((x) => x.name === "Ailleurs" || x.name === "Passée"), "regionagenda: not another département's, not a past one");
const rows = d.results[0].rows;
ok(rows[0].rid === "fr111" && !("id" in rows[0]), "a result line keeps its runner's page as rid");
ok(!rows[1].rid && rows[1].name === "Léo D.", "a minor's line: no rid, the name shortened");
eq(d.results[0].splits, "ozimut:splits:a1", "a race with split times: its analysis");

console.log(`${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
