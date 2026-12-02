// Club sites (docs/sites/design.md): the block catalogue — the one source of truth for the renderer (sitekit/blocks/*.js),
// the builder (pages/clubsite.js builds each block's settings form from `fields`) and the demo sites (validated against it).
// Data only: no text shown to anyone lives here (names and labels are i18n keys, `cs.b.<type>` and `cs.f.<field>`).
//
// A field is [name, type, options?]. Types:
//   text   one line            long   plain paragraph(s)        rich   sanitised HTML (sitekit/sanitize)
//   image  an image ref        link   { label, href }           bool   number   date ("YYYY-MM-DD")   time ("HH:MM")
//   color  "#rrggbb"           page   a page's slug             select { options: [...] }
//   list   { of: [fields] }    rows of sub-fields
// An image ref is a string: "/assets/sites/demo/<slug>/<file>" (a file of the repository, demo sites), "img:<sha>" (the
// site's own upload, served at /<slug>/_img/<sha>) or "" (none: the block draws its themed placeholder).
// Or "art:<name>": one of Ozimut's own drawings (ART below), served at /assets/sitekit/art/<name>.svg, for any club
// without pictures of its own.
// A link href is a page slug of the site ("agenda"), "#<anchor>", an absolute https address, or "ozimut:<what>" (resolved
// by the renderer: "ozimut:entry:<event>", "ozimut:training:<event>", "ozimut:results:<race>", "ozimut:join", and every kind
// sitekit/ozlinks.js lists: "ozimut:trainings:<name>", "ozimut:splits:<race>", "ozimut:club:<code>", "ozimut:games"…).
//
// family: "ed" written by the club · "live" fed by Ozimut · "com" committees' live blocks · "ev" event sites' live blocks.
// data: the key of ctx.data the block reads (its shape is in LIVE below). Every live block also takes `title` and, where it
// lists things, `count`. Every block of any family may carry, beside `props`: `hidden`, `when` (["before","during","after"]:
// event sites, shown in those states only), `members` (true: signed-in club members only) and `tr` ({ en: { …props } }:
// the same props in another language of the site, merged over `props` when that language is read).

const L = (of) => ["list", { of }];
const S = (...options) => ["select", { options }];
const LINK = "link", IMG = "image", T = "text", LONG = "long", RICH = "rich", B = "bool", N = "number";

export const BLOCKS = {
  // ---- editorial -------------------------------------------------------------------------------------------------
  hero: { family: "ed", fields: [["kicker", T], ["title", T], ["text", LONG], ["cta", LINK], ["cta2", LINK], ["image", IMG],
    ["style", ...S("theme", "image", "split", "type", "map")], ["mapSeed", N], ["mapKind", ...S("forest", "sprint")]] },
  banner: { family: "ed", fields: [["text", T], ["link", LINK], ["tone", ...S("accent", "primary", "plain")]] },
  text: { family: "ed", fields: [["title", T], ["body", RICH], ["image", IMG], ["imageSide", ...S("right", "left")], ["narrow", B]] },
  image: { family: "ed", fields: [["image", IMG], ["alt", T], ["caption", T], ["credit", T], ["wide", B]] },
  gallery: { family: "ed", fields: [["title", T], ["layout", ...S("grid", "strip", "mosaic")],
    ["images", ...L([["image", IMG], ["alt", T], ["caption", T], ["credit", T]])]] },
  albums: { family: "ed", fields: [["title", T], ["items", ...L([["title", T], ["date", "date"], ["cover", IMG], ["count", N], ["href", T]])]] },
  cards: { family: "ed", fields: [["title", T], ["intro", LONG], ["columns", ...S("3", "2", "4")],
    ["items", ...L([["title", T], ["text", LONG], ["image", IMG], ["icon", T], ["link", LINK]])]] },
  doors: { family: "ed", fields: [["title", T], ["items", ...L([["title", T], ["text", LONG], ["icon", T], ["link", LINK]])]] },
  cta: { family: "ed", fields: [["title", T], ["text", LONG], ["cta", LINK], ["cta2", LINK], ["tone", ...S("primary", "accent", "plain")]] },
  steps: { family: "ed", fields: [["title", T], ["intro", LONG], ["items", ...L([["title", T], ["text", LONG]])]] },
  faq: { family: "ed", fields: [["title", T], ["items", ...L([["q", T], ["a", RICH]])]] },
  prices: { family: "ed", fields: [["title", T], ["intro", LONG], ["rows", ...L([["label", T], ["price", T], ["note", T]])],
    ["footnote", LONG], ["cta", LINK]] },
  schedule: { family: "ed", fields: [["title", T], ["intro", LONG], ["rows", ...L([["day", T], ["time", T], ["title", T], ["place", T], ["note", T]])]] },
  table: { family: "ed", fields: [["title", T], ["intro", LONG], ["columns", T /* « ; » separated */], ["rows", ...L([["cells", T /* « ; » separated */]])], ["footnote", LONG]] },
  documents: { family: "ed", fields: [["title", T], ["items", ...L([["label", T], ["file", T], ["date", "date"], ["note", T], ["members", B]])]] },
  video: { family: "ed", fields: [["title", T], ["url", T], ["poster", IMG], ["caption", T]] },
  team: { family: "ed", fields: [["title", T], ["intro", LONG], ["people", ...L([["name", T], ["role", T], ["photo", IMG], ["text", LONG]])]] },
  partners: { family: "ed", fields: [["title", T], ["items", ...L([["name", T], ["logo", IMG], ["href", T], ["tier", T]])]] },
  timeline: { family: "ed", fields: [["title", T], ["items", ...L([["year", T], ["title", T], ["text", LONG]])]] },
  quote: { family: "ed", fields: [["text", LONG], ["author", T], ["role", T], ["image", IMG]] },
  figures: { family: "ed", fields: [["title", T], ["items", ...L([["value", T], ["label", T]])]] },
  lexicon: { family: "ed", fields: [["title", T], ["items", ...L([["term", T], ["def", LONG]])]] },
  // A piece of orienteering map with what one sees on it, for newcomers: the club's own extract (image) or a drawn one
  // (sitekit/mapart.js, by mapKind); items: the legend (empty: the kit's own, sitekit/i18n/art.*, by terrain).
  mapextract: { family: "ed", fields: [["title", T], ["intro", LONG], ["image", IMG], ["caption", T], ["mapKind", ...S("auto", "forest", "sprint")],
    ["mapSeed", N], ["items", ...L([["term", T], ["def", LONG], ["swatch", ...S("none", "open", "forest", "forest2", "water", "contour", "black", "course", "olive", "paved", "building")]])]] },
  // the club's shop (docs/sites/design.md « Shop »): the catalogue of « Mon club › Boutique », a basket and the order sent to the
  // shopkeeper; `category` keeps one category of products, `items` (the display-only list of before 2026-12-01) is drawn only
  // while the club's catalogue is empty
  shop: { family: "live", data: "shop", fields: [["title", T], ["intro", LONG], ["category", T], ["items", ...L([["name", T], ["price", T], ["image", IMG], ["note", T]])]] },
  notices: { family: "ed", fields: [["title", T], ["items", ...L([["tag", T], ["title", T], ["text", LONG]])]] },   // small ads, « Vie du club »
  posts: { family: "ed", fields: [["title", T], ["count", N], ["layout", ...S("cards", "list", "featured")], ["category", T]] },   // the site's articles
  contact: { family: "ed", fields: [["title", T], ["intro", LONG], ["subjects", ...L([["label", T], ["to", ...S("manager", "webmaster", "organiser", "coach", "treasurer")]])]] },
  location: { family: "ed", fields: [["title", T], ["address", LONG], ["lat", N], ["lon", N], ["access", RICH]] },
  social: { family: "ed", fields: [["title", T]] },                              // the links of site.identity.socials
  alerts: { family: "ed", fields: [["title", T], ["text", LONG]] },              // « follow the club »: its calendar feed and news feed
  // the club's newsletter (blocks/newsletter.js; docs/sites/design.md « Newsletter »): the subscription form, the topics the club
  // offers (none ticked: one subscription to everything), a link to the issues sent (/<name>/lettre)
  newsletter: { family: "ed", fields: [["title", T], ["text", LONG], ["topicNews", B], ["topicEvents", B], ["topicResults", B], ["showArchive", B]] },
  programme: { family: "ed", fields: [["title", T], ["days", ...L([["day", T], ["items", ...L([["time", T], ["title", T], ["text", LONG]])]])]] },
  stages: { family: "ed", fields: [["title", T], ["items", ...L([["tag", T], ["title", T], ["date", T], ["place", T], ["text", LONG], ["image", IMG], ["facts", T /* « ; » separated */], ["tone", ...S("a", "b", "c")]])]] },
  countdown: { family: "ed", fields: [["title", T], ["date", "date"], ["time", "time"], ["done", T]] },
  lodging: { family: "ed", fields: [["title", T], ["intro", LONG], ["items", ...L([["name", T], ["kind", T], ["text", LONG], ["distance", T], ["href", T]])]] },
  areamap: { family: "ed", fields: [["title", T], ["intro", LONG], ["map", T /* key of site.maps */],
    ["markers", ...L([["label", T], ["x", N], ["y", N], ["kind", T], ["text", LONG], ["link", LINK]])]] },
  html: { family: "ed", fields: [["html", RICH]] },

  // ---- live: fed by Ozimut (demo sites: site.demoData) ---------------------------------------------------------------
  nextup: { family: "live", data: "nextup", fields: [["title", T]] },                       // next training + next race, a strip
  agenda: { family: "live", data: "agenda", fields: [["title", T], ["count", N], ["view", ...S("list", "month", "timeline")], ["filters", B], ["scope", ...S("all", "organised", "away")]] },
  trainings: { family: "live", data: "trainings", fields: [["title", T], ["count", N], ["signup", B], ["past", B]] },
  weekend: { family: "live", data: "weekend", fields: [["title", T], ["podiumsOnly", B]] },
  // view « lines » (owner, 2026-12-02): a short line a race — date, name, the club's runners, its circuit podiums, links
  results: { family: "live", data: "results", fields: [["title", T], ["count", N], ["juniors", B], ["podiums", B], ["view", ...S("tabs", "lines")]] },   // podiums: a line a race, its circuit podiums
  // the season's best women and men by discipline (owner, 2026-12-02): « both » every discipline the club has, else one
  season: { family: "live", data: "season", fields: [["title", T], ["disciplines", ...S("both", "For", "Spr")], ["count", N]] },
  ranking: { family: "live", data: "ranking", fields: [["title", T], ["count", N], ["terrain", ...S("For", "Spr", "VTT", "Ski")], ["progress", B]] },
  palmares: { family: "live", data: "palmares", fields: [["title", T], ["relays", B], ["from", N]] },
  // the members' best scores in Ozimut's games (blocks/games.js; docs/sites/design.md « Games leaderboard »): « colour » the
  // colour levels' quizzes and certificates, « puzzle » the map puzzles, « scale » scale and distance, « all » these three
  gamesboard: { family: "live", data: "gamesboard", fields: [["title", T], ["intro", LONG], ["games", ...S("colour", "puzzle", "scale", "all")], ["count", N]] },
  clubfigures: { family: "live", data: "figures", fields: [["title", T], ["licensed", N], ["youngLicensed", N], ["pyramid", B], ["seasons", B]] },   // licensed: the club's own count
  records: { family: "live", data: "records", fields: [["title", T]] },
  maps: { family: "live", data: "maps", fields: [["title", T], ["intro", LONG], ["map", T /* key of site.maps */], ["request", B]] },
  courses: { family: "live", data: "courses", fields: [["title", T], ["intro", LONG], ["map", T], ["filters", B], ["report", B]] },   // parcours permanents
  organisations: { family: "live", data: "events", fields: [["title", T], ["count", N], ["archive", B]] },
  analyses: { family: "live", data: "analyses", fields: [["title", T], ["count", N]] },
  doma: { family: "live", data: "doma", fields: [["title", T], ["intro", LONG], ["count", N], ["filters", B]] },   // members' maps they chose to share (blocks/doma.js)
  virtual: { family: "live", data: "virtual", fields: [["title", T], ["text", LONG]] },
  livenow: { family: "live", data: "live", fields: [["title", T]] },
  tryouts: { family: "live", data: "tryouts", fields: [["title", T], ["text", LONG]] },      // « première séance »: the trainings open to newcomers
  join: { family: "live", data: "join", fields: [["title", T], ["text", LONG]] },            // « adhérer en ligne » (shown as a request to the club for now)
  // the club's photo albums (blocks/albums.js; docs/sites/design.md « Albums »): the albums as cards (/<name>/albums/<id> each),
  // and one album as a gallery (`album`: its id, « Mon club › Photos » gives it)
  clubalbums: { family: "live", data: "albums", fields: [["title", T], ["intro", LONG], ["count", N], ["years", B]] },
  clubalbum: { family: "live", data: "album", fields: [["title", T], ["album", T], ["layout", ...S("grid", "mosaic", "strip")], ["count", N], ["link", B]] },
  // links into Ozimut (blocks/links.js; docs/sites/design.md « Links into Ozimut »): cards to the app's tools for the club's members
  ozimut: { family: "live", data: "club", fields: [["title", T], ["intro", LONG], ["ozTrainings", B], ["ozAgenda", B], ["ozClub", B], ["ozRanking", B],
    ["ozAnalyses", B], ["ozMymaps", B], ["ozGames", B], ["ozLearn", B], ["ozVma", B], ["ozVirtuoz", B]] },
  regionagenda: { family: "live", data: "regionagenda", fields: [["title", T], ["intro", LONG], ["count", N], ["view", ...S("list", "month", "timeline")], ["filters", B]] },   // the coming competitions of the club's département(s)
  search: { family: "ed", fields: [["title", T], ["intro", LONG]] },                         // a big search field: the site's search (/<name>/recherche)

  // ---- committees ---------------------------------------------------------------------------------------------------
  clubs: { family: "com", data: "clubs", fields: [["title", T], ["intro", LONG], ["map", T], ["finder", B]] },
  calendar: { family: "com", data: "calendar", fields: [["title", T], ["count", N], ["view", ...S("list", "month")], ["filters", B]] },
  challenge: { family: "com", data: "challenge", fields: [["title", T], ["intro", LONG], ["count", N]] },
  schools: { family: "com", data: "schools", fields: [["title", T], ["intro", LONG], ["map", T]] },
  gear: { family: "com", data: "gear", fields: [["title", T], ["intro", LONG], ["booking", B]] },
  formations: { family: "com", data: "formations", fields: [["title", T], ["intro", LONG]] },
  squad: { family: "com", data: "squad", fields: [["title", T], ["intro", LONG]] },
  cartotheque: { family: "com", data: "maps", fields: [["title", T], ["intro", LONG], ["map", T], ["embargo", B]] },

  // ---- event sites ----------------------------------------------------------------------------------------------------
  evcounter: { family: "ev", data: "entries", fields: [["title", T], ["tiers", B]] },
  entrants: { family: "ev", data: "entries", fields: [["title", T], ["count", N]] },
  evstart: { family: "ev", data: "startlist", fields: [["title", T]] },
  evlive: { family: "ev", data: "live", fields: [["title", T], ["tracking", B]] },
  evresults: { family: "ev", data: "evresults", fields: [["title", T], ["overall", B]] },
  volunteers: { family: "ev", data: "volunteers", fields: [["title", T], ["intro", LONG]] },
  rideshare: { family: "ev", data: "rides", fields: [["title", T], ["intro", LONG]] },
};

// The shape of ctx.data, key by key. Everything is optional: a block whose data is missing or empty draws its empty state
// (« rien à afficher pour l'instant ») on a real site and nothing at all for a visitor when `props.hideEmpty` is not false.
// Dates are "YYYY-MM-DD", times "HH:MM", durations seconds. `href` values are links as above.
export const LIVE = {
  nextup: "{ training: Training|null, race: AgendaItem|null }",
  agenda: "[AgendaItem] = { id, date, end?, name, place, kind: 'race'|'training'|'own'|'social', discipline: 'For'|'Spr'|'VTT'|'Ski'|'Raid', level?: 'Dép.'|'Rég.'|'Nat.'|'Int.', organised?: bool, deadline?: date, entriesOpen?: bool, entered?: n (club members entered), seats?: n (carpool seats offered), juniors?: bool, href? }",
  trainings: "[Training] = { id, date, time, title, theme?, text? (what the session holds), place, lat?, lon?, coach?, going: [first names], count, open: bool, mine?: bool, analysis?: href, past?: bool, locked?: bool (a non-member sees its name, day and count), noreg?: bool (no sign-up list: its name and day only) }",
  weekend: "{ label, races: n, runners: n, podiums: n, lines: [{ place, name, cat, race, note? }], links: [{ label, href }] } — names as the organisers publish them, minors as « Prénom N. »",
  results: "[{ id, date, race, place: where, level?, rows: [{ place, name, cat, circuit?, time, score?, status? }], href? }]",
  season: "{ season, asOf, current: bool (the season under way: shown « until » asOf), disciplines: [{ terrain: 'For'|'Spr'|'VTT'|'Ski', w: [Line], m: [Line] }] } — results-derived, shown to everyone unless publicData.results is false; Line = { rank, name, cat, value (the mean of the runner's best 3 Ozimut scores of the season), races (scored races), best?, bestRace?, bestDate? }",
  ranking: "{ asOf, terrain, ranked: n, rows: [{ rank, name, cat, value, delta? }], progress: [{ name, cat, delta }], cup?: { place, of }, byTerrain?: { [terrain]: { asOf, ranked, rows, progress } } } — members only unless site.settings.publicData.ranking is 'public'",
  palmares: "{ titles: [{ year, what, who, cat?, medal: 1|2|3, link?: 'ozimut:palmares:champ.<k>:<year>:<cat>' }], relays: [{ year, what, place, team?, link?: 'ozimut:palmares:relay.<cat>:<year>' }] }",
  gamesboard: "{ locked?: true (not a member, scores not public), season, boards: [{ key, family: 'colour'|'brevet'|'puzzle'|'scale', level, rows: [{ name: 'Prénom N.', label, at }] }], brevets: [{ name, level, at }] } — the club's members' best per game key, names always first name and initial; members only unless site.settings.publicData.games is 'public'",
  figures: "{ members, juniors, women (share 0-1), ranked, seasons: [{ year, members }], pyramid: [{ band, w, m }] }",
  records: "[{ label, value, who? }]",
  maps: "[{ id, name, year, scale, norm?, mapper?, area?, x, y, w?, h? (place on site.maps[map], 0-1), thumb?: image, embargo?: text, club?, price?, state? }]",
  courses: "[{ id, name, place, x, y, levels: [text], km?, kind: 'forêt'|'parc'|'urbain', pmr?: bool, state: 'ok'|'work'|'closed', checked?: date, text?, app?: bool }]",
  events: "[{ id, date, name, place, level?, state: 'coming'|'open'|'live'|'done', tabs: ['annonce','inscriptions','departs','direct','resultats','splits','analyse','photos'], links?: { [tab]: href }, text?, image?, href?, featured?: bool, sub?: site slug }] — a real club's: its Orga events, the agenda's coming competitions it organises and the competitions it organised (the digest's `organised`), one line each, coming soonest first then past newest first",
  analyses: "[{ id, date, title, access?: 'open'|'account'|'club'|'locked' (open to visitors, to accounts, to the club's members, with a code; none = open), runners?: n (open ones only), thumb?: image, href }]",
  doma: "[{ id, token?, map?, title, date, place?, country?, region?, discipline?, runner, runs: n, traces: bool, scope: 'members'|'public', thumb: bool|image, href? }] — maps of « Mes cartes » their owners shared with the club (_lib/clubdoma.js): opened at /#/mes-cartes?partage=<token>, the thumbnail at <site>/_map/<token>.t; a demo item gives thumb and href itself",
  virtual: "[{ id, name, thumb?: image, km?, href }]",
  live: "{ on: bool, race?, clock?, out: n, done: n, rows: [{ name, cat, state, time?, at? }], passes: [{ time, name, where }], tracking?: bool } — the page's script keeps a demo one ticking",
  tryouts: "[Training] (those open to newcomers)",
  join: "{ contact?: text, season?, online: bool }",
  albums: "[{ id, title, date, place?, count: n (photos the site shows), members?: bool (members only), coverSha? (a real club's: served at <site>/_photo/<id>/<sha>.t) | cover?: image (a demo's) }] — newest first; a members-only album to members only",
  album: "{ [album id]: { id, title, date, place?, text?, event?: { kind, name }, members?: bool, coverSha?, photos: [{ sha? (a real club's: <site>/_photo/<id>/<sha>[.v|.t]) | thumb?, view? (a demo's: images), w?, h?, caption?, credit?, former?: bool }] } } — published photos only, never one showing minors whose authorisation was not checked",
  club: "{ code? (the club's 4 digits), deps?: [département code], region?: name, trainSlug? (its trainings' address name), cc } — what the links into Ozimut need (blocks/links.js, ozlinks.js); any live page also gets it",
  regionagenda: "[AgendaItem + { club? (the organiser) }] — the coming competitions of the club's département(s) (a committee: its own; a league: its départements)",
  clubs: "[{ id, name, town, x, y, members, school?: bool, days?: text, site?: href, text? }]",
  calendar: "[AgendaItem + { club }]",
  challenge: "{ season, stages: [{ date, name, state }], rows: [{ rank, name, club, cat, points, stages: [n|null] }], clubs: [{ rank, club, points }] }",
  schools: "{ count, rows: [{ name, town, x, y, year }], meets: [{ date, name, place, who }] }",
  gear: "{ items: [{ id, name, note? }], weeks: [label], taken: { [item id]: [{ week, by }] } }",
  formations: "[{ id, date, title, place, seats, taken, text? }]",
  squad: "{ members: [{ name, cat, club }], camps: [{ date, name, place }] }",
  entries: "{ total, clubs, nations, tiers: [{ until, label, price }], byStage?: [{ label, n }], options?: [{ label, n }], rows: [{ name, club, cat, circuit?, nation? }] }",
  startlist: "{ published: bool, at?, days: [{ label, rows: [{ time, name, club, cat, circuit }] }] }",
  evresults: "{ stages: [{ label, classes: [{ name, rows: [{ place, name, club, time, status? }] }] }], overall?: [{ name, rows: [...] }], links: [{ label, href }] }",
  volunteers: "{ tasks: [{ id, name }], slots: [label], need: { [task]: [n per slot] }, have: { [task]: [n per slot] } }",
  rides: "[{ kind: 'offer'|'ask', from, when, seats?, text? }]",
  shop: "{ org, open: bool, members: bool (orders by members only), guests: bool (visitors without an account may order), other: bool (a hand-over of the buyer's own words), message?, currency: 'EUR', delivery: [{ id, label, date?, note? }], products: [{ id, name, desc?, cat?, price (cents), images: [file of /<name>/_shop/ or a demo's /assets/… path], variants?: [{ id, label, price, left? }], left?, members?: bool }], cats: [text] } — null when the club sells nothing (functions/_lib/clubshop.js)",
};

// Page models: what « Ajouter une page » and the first-run assistant offer. blocks: [type, …] with the catalogue's defaults.
export const PAGE_MODELS = {
  home: ["hero", "nextup", "season", "results", "mapextract", "posts", "agenda", "cta", "clubfigures", "partners"],
  club: ["text", "timeline", "team", "palmares", "clubfigures", "documents"],
  join: ["text", "mapextract", "steps", "tryouts", "prices", "join", "faq", "contact"],
  school: ["text", "cards", "schedule", "team", "results"],
  trainings: ["schedule", "trainings", "analyses", "ozimut"],          // « ozimut »: « S'entraîner aussi chez soi » (clubsite/model.js modelProps)
  agenda: ["agenda"],
  results: ["weekend", "results", "ranking", "records"],
  maps: ["maps", "courses", "virtual", "doma"],
  events: ["organisations", "cta"],
  news: ["posts"],
  partners: ["partners", "cta"],
  contact: ["contact", "location", "social"],
  // committees
  comHome: ["hero", "doors", "calendar", "mapextract", "figures", "posts", "challenge", "partners"],
  comClubs: ["clubs"], comCalendar: ["calendar"], comCourses: ["steps", "courses"], comSchools: ["text", "schools", "contact"],
  comChallenge: ["challenge"], comFormations: ["formations", "squad"], comGear: ["gear"], comMaps: ["cartotheque"],
  // events
  evHome: ["hero", "countdown", "banner", "stages", "evcounter", "evlive", "evresults", "posts", "partners"],
  evProgramme: ["programme"], evInfo: ["documents", "table", "faq"], evEntries: ["evcounter", "entrants", "evstart"],
  evCome: ["areamap", "lodging", "rideshare"], evLive: ["evlive", "evresults"], evHelp: ["volunteers"],
};

// Ozimut's own drawings (site/assets/sitekit/art/<name>.svg, original work): usable in any image field as "art:<name>".
export const ART = ["foret", "poste", "ecole", "sprint", "carte", "nuit"];
// those with a wide companion (<name>-large.svg: the scene on the right, faded to the left) that a « type » hero draws behind its words
export const ART_WIDE = ["foret"];
// Props a page model gives some of its blocks beyond the catalogue's defaults (both the builder and the server apply them).
export const MODEL_PROPS = {
  home: { hero: { image: "art:foret" }, season: { count: 3 }, results: { view: "lines", count: 6 } },
  comHome: { hero: { image: "art:ecole" } },
  join: { text: { image: "art:ecole", imageSide: "right" } },
  school: { text: { image: "art:ecole", imageSide: "right" } },
};

export const SITE_MODELS = {
  club: ["home", "club", "join", "school", "trainings", "agenda", "results", "maps", "events", "news", "partners", "contact"],
  small: ["home", "club", "trainings", "join", "agenda", "maps"],
  committee: ["comHome", "comClubs", "comCalendar", "comCourses", "comSchools", "comChallenge", "comFormations", "comGear", "comMaps", "club", "contact"],
  event: ["evHome", "evProgramme", "evInfo", "evEntries", "evCome", "evLive", "evHelp", "partners", "contact"],
};

// Names nobody may take as a site's address: every top-level path of ozimut.com and every head of the app's hash routes
// (so that ozimut.com/agenda can become a real page one day), plus words that would mislead.
export const RESERVED = ("api assets auth push data e t z ws c s u p index offline partage robots sitemap favicon manifest sw static cdn www mail "
  + "classement categories coureur progression comparer course courses agenda clubs club apercu documentation methodes comparer-clubs "
  + "reseau compte reglages monclub contact admin resultats recemment provisoires analyse-course temps-inter direct inscription horaire "
  + "horaires mes-inscriptions deposer analyse analyse-solo analyse-perso mes-cartes entrainements suivi mes-traces famille envoi analyses "
  + "analyse-carte analyse-orga orga gerer carto cartographier virtuoz pixel virtually analyse-club analyse-competition relais "
  + "relais-nationaux jeux vma ia modules coach stats arena apprendre definitions symboles sante nutrition redaction tarifs "
  + "conditions-de-vente changements ozimut chronoz folloz ffco iof lifco federation ligue demo test site sites membres member members "
  + "login logout signin signup register account aide help support legal mentions-legales confidentialite privacy about a-propos "
  + "blog news actualites shop boutique app apps download status").split(" ");

// A page's own reserved slugs inside a site (the serving Function answers them itself).
export const PAGE_RESERVED = ["membres", "a", "_img", "_map", "_demo", "sitemap.xml", "feed.xml", "agenda.ics", "mentions-legales", "recherche", "albums", "_photo", "_shop", "lettre"];

export const SLUG = /^[a-z0-9][a-z0-9-]{2,39}$/;
export const blockDef = (type) => BLOCKS[type] || null;
export const isLive = (type) => !!BLOCKS[type] && BLOCKS[type].family !== "ed";
