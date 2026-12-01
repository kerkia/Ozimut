// docs/sites/design.md « Links into Ozimut » — where an "ozimut:<what>[:<arg>]" link of a club site leads in the app.
// Pure (no import): util.href() calls ozPath() for every "ozimut:" link but "ozimut:join" (the site's own members' area).
// Every address is the app's own hash route, as its pages read them (site/assets/js/app.js and the pages' modules):
//
//   entry:<event>        /#/inscription?ev=<event>             an Orga event's entry form (Arena)
//   training:<event>     /#/entrainements?e=<event>            one club training's sign-up (Coach)
//   trainings[:<name>]   /#/entrainements[?c=<name>]           the club's trainings list (its address name, trainclub-slug/)
//   results:<race>       /#/resultats?course=<race>            a race of « Résultats » (its start list too, before the race)
//   race:<id>            /#/courses?id=<id>                    a competition of the federation's results (Stats)
//   splits:<race>        /#/analyse-course?course=<race>       its split-time analysis (Arena › Analyse)
//   analysis:<id>        /#/analyses?id=<id>                   a map analysis (Coach › Analyse)
//   analyses             /#/analyses                           the map analyses' list
//   live[:<id>]          /#/direct[/<id>]                      « En direct », a live race
//   agenda[:<id>]        /#/agenda[?id=<n>]                    Arena's competitions, one chosen ("a123" or "123")
//   region:<dep,…>       /#/agenda?dep=<dep,…>                 Arena's competitions of the club's départements
//   past                 /#/agenda?periode=passees             the last 60 days' races
//   club:<code>          /#/club/<code>                        the club's page in Stats
//   ranking[:<code>]     /#/classement[?club=<code>]           the ranking, the club's runners
//   runner:<id>          /#/coureur/<id>                       a runner's page (never a minor's: the blocks decide)
//   palmares             /#/relais-nationaux                   the national relays' and championships' palmarès
//   palmares:champ.<k>:<year>:<cat>   /#/relais-nationaux?onglet=crank&rc=<k>&ry=<year>&rk=<cat>   a championship's edition and category
//   palmares:relay.<cat>:<year>       /#/relais-nationaux?onglet=annee&comp=<cfc|cne|crs>&annee=<year>&rcat=<cat>   a relay edition
//   palmares:relay.rc<H21>:<year>     /#/relais-nationaux?onglet=rcat&qv=rank&qy=<year>&qk=rc<H21>   the relay by category's edition
//   games[:<tab>]        /#/jeux[?onglet=<tab>]                Coach › Jeux
//   learn[:<view>]       /#/apprendre[?vue=definitions|symboles|test]
//   vma                  /#/vma
//   mymaps               /#/mes-cartes
//   virtuoz              /#/virtuoz
//   orga                 /#/orga                               the organisers' events
//   coach | arena | stats | modules   the modules' homes
// Anything else: "/" (Ozimut's home page).

const enc = encodeURIComponent;
const q = (k, v) => (v ? `?${k}=${enc(v)}` : "");
const LEARN = ["definitions", "symboles", "test"];
const GAME = /^[a-z][a-z0-9]{1,30}$/;
const ID = /^[A-Za-z0-9_.~/-]{1,80}$/;
// the palmarès (pages/relayhistory.js): championships « fmd » … « ssp », the relays' categories and the competition each is of
const CHAMP = /^[fvs](md|ld|sp|nu)$/;
const RELAY = { cfc1: "cfc", cfc2: "cfc", cfc3: "cfc", cfc4: "cfc", ttg: "cfc", cneH: "cne", cneD: "cne", cneJ: "cne", cneM: "cne", crs: "crs" };

/** "champ.fmd:2025:H21", "relay.cfc1:2024", "relay.rcH21:2023" → the palmarès page's view of that edition (else the page). */
function palmares(a) {
  const P = "/#/relais-nationaux";
  const [what = "", y = "", cat = ""] = a.split(":");
  const [kind, k = ""] = what.split(".");
  if (!/^(19|20)\d{2}$/.test(y)) return P;
  if (kind === "champ" && CHAMP.test(k)) return `${P}?onglet=crank&rc=${k}&ry=${y}${/^[A-Za-z0-9]{1,10}$/.test(cat) ? `&rk=${enc(cat)}` : ""}`;
  if (kind === "relay" && Object.hasOwn(RELAY, k)) return `${P}?onglet=annee&comp=${RELAY[k]}&annee=${y}&rcat=${k}`;
  if (kind === "relay" && /^rc[HD]\d{1,2}$/.test(k)) return `${P}?onglet=rcat&qv=rank&qy=${y}&qk=${k}`;
  return P;
}

/** "ozimut:<what>:<arg>" → [what, arg]; the arg may hold ":" (a live id « host/12 » never does, an agenda id never does). */
export function ozSplit(s) {
  const rest = String(s || "").replace(/^ozimut:/, "");
  const i = rest.indexOf(":");
  return i < 0 ? [rest, ""] : [rest.slice(0, i), rest.slice(i + 1)];
}

/** The app's address of an "ozimut:" link's kind and argument. */
export function ozPath(what, arg = "") {
  const a = String(arg || "").trim();
  const ok = ID.test(a);
  switch (what) {
    case "entry": return ok ? `/#/inscription?ev=${enc(a)}` : "/#/agenda";
    case "training": return ok ? `/#/entrainements?e=${enc(a)}` : "/#/entrainements";
    case "trainings": return `/#/entrainements${/^[a-z0-9][a-z0-9-]{2,39}$/.test(a) ? q("c", a) : ""}`;
    case "results": return ok ? `/#/resultats?course=${enc(a)}` : "/#/agenda?periode=passees";
    case "race": return ok ? `/#/courses?id=${enc(a)}` : "/#/courses";
    case "splits": return ok ? `/#/analyse-course?course=${enc(a)}` : "/#/analyse-course";
    case "analysis": return ok ? `/#/analyses?id=${enc(a)}` : "/#/analyses";
    case "analyses": return "/#/analyses";
    case "live": return ok ? `/#/direct/${a.split("/").map(enc).join("/")}` : "/#/direct";
    case "agenda": { const n = a.replace(/^a/, ""); return /^\d{1,12}$/.test(n) ? `/#/agenda?id=${n}` : "/#/agenda"; }
    case "region": { const d = a.split(",").map((x) => x.trim().toUpperCase()).filter((x) => /^[0-9A-Z]{1,3}$/.test(x)).slice(0, 20); return d.length ? `/#/agenda?dep=${d.join(",")}` : "/#/agenda"; }
    case "past": return "/#/agenda?periode=passees";
    case "club": return /^\d{4}$/.test(a) ? `/#/club/${a}` : "/#/clubs";
    case "ranking": return `/#/classement${/^\d{4}$/.test(a) ? q("club", a) : ""}`;
    case "runner": return /^[a-z]{2}\d{1,9}$/.test(a) ? `/#/coureur/${a}` : "/#/coureur";
    case "palmares": return a ? palmares(a) : "/#/relais-nationaux";
    case "games": return `/#/jeux${GAME.test(a) ? q("onglet", a) : ""}`;
    case "learn": return `/#/apprendre${LEARN.includes(a) && a !== "definitions" ? q("vue", a) : ""}`;
    case "vma": return "/#/vma";
    case "mymaps": return "/#/mes-cartes";
    case "virtuoz": return "/#/virtuoz";
    case "orga": return "/#/orga";
    case "coach": return "/#/coach";
    case "arena": return "/#/agenda";
    case "stats": return "/#/classement";
    case "modules": return "/#/modules";
    default: return "/";
  }
}

/** A club's code (« 9604VA » → « 9604 »), its département (« 96 ») — from site.identity.org or ctx.data.club. */
export function clubFacts(site, data) {
  const d = (data && data.club) || {};
  const raw = String((site && site.identity && site.identity.org) || "").trim().toUpperCase();
  const committee = site && site.kind === "committee";
  const code = d.code || (!committee && /^\d{4}/.test(raw) ? raw.slice(0, 4) : "");
  const deps = Array.isArray(d.deps) && d.deps.length ? d.deps
    : committee ? (/^(\d{2,3}|2[AB])$/.test(raw.replace(/^CD(CO)?\s*/, "")) ? [raw.replace(/^CD(CO)?\s*/, "")] : [])
    : code ? [code.slice(0, 2)] : [];
  return { code, deps, slug: d.trainSlug || "", region: d.region || "", country: d.cc || "fr" };
}
