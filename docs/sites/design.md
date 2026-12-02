# Club sites — the contract

Owner, 2026-12-01 (« implement everything now »), after the study of 2026-11-30 (report
https://claude.ai/artifact/D6wbeuKWJHMn5ZgYWXyccC; prototypes kept in `C:\Kerkia\Ozimut\work\study\club-sites`).
**Change this file first, then the code.**

Every club, committee (CDCO), league or event gets a public website at `ozimut.com/<name>`, made of **pages of blocks**
and a **theme**, built in « Mon club › Site web » by a **webmaster**. Half the blocks are **live**: fed by what Ozimut
already knows, so the site stays alive without anyone writing. A site also has a **members' area** (`/<name>/membres`)
that replaces what clubs keep behind a password today: race sign-ups collected for the club's entries officer, the
members' directory, each member's card, reserved documents, car-sharing and small ads, the club's messages.

## Who sees what (owner, 2026-12-01)

- **The builder is the administrators' only** for now: `SITES_OPEN` (wrangler.toml) "0" → `sitesAllowed(env, user)` is
  the administrators; "1" would open it to the roles below. « Mon club » shows the tab « Site web » to them alone.
- **Published sites and the six demo sites are public**: no account, no guest pass, indexable.
- Nothing about prices or plans is drawn (no `offers.js` use): out of the purchase gate's scope until packaging is decided.

## Addresses

- `/<name>` the home page; `/<name>/<page>` a page; `/<name>/a/<post>` an article; `/<name>/<sub>` an event sub-site
  (and `/<name>/<sub>/<page>`); `/<name>/membres[/<section>]` the members' area; `/<name>/_img/<sha>` an uploaded image;
  `/<name>/sitemap.xml`, `/<name>/feed.xml` (articles), `/<name>/agenda.ics`; `/<name>/mentions-legales`.
  `/<name>/lettre` the newsletter's archive and its confirmation / unsubscribe pages, `/<name>/lettre/<n>` an issue sent.
- A name: `schema.SLUG`, not in `schema.RESERVED`, unique (R2 `site-slug/<name>.json` = `{ key }`, written with
  `onlyIf etagDoesNotMatch "*"`; the trainings' names `trainclub-slug/` are checked too so one club holds one name).
  A renamed site keeps `site-slug/<old>.json` = `{ key, moved: "<new>" }` (a 301).
- `functions/[site]/[[path]].js` serves them. `_middleware.js` lets through, without a session, any GET whose first
  segment matches `SLUG` and is not reserved; the Function answers 404 itself for a name nobody holds (it never falls
  through to the static files).
- `robots.txt`: sites allowed, the app's `/api/`, `/data/`, `/ws/`, `/e/`, `/t/` and every `/*/membres` forbidden, AI
  crawlers refused as before. A site with `settings.index === false` sends `<meta name="robots" content="noindex">`.

## Storage (R2 only, no D1 migration)

A site's **key** is the org's id (`"42"`), `"<org>~<sub>"` for an event sub-site, `"pv-<10 base36>"` for a private preview
(« Private previews » below), or `"demo-<name>"` for a demo.

| Object | What |
| --- | --- |
| `sites/<key>/site.json` | meta `{ key, org, sub, slug, kind, name, state: "draft"\|"published"\|"suspended", draftRev, pubRev, pubAt, by, updated }`; the same in custom metadata so that listing `sites/` gives the index |
| `sites/<key>/draft.json` | the site document being edited (below), `rev` for optimistic writes (PUT with `base`, 409 on a mismatch) |
| `sites/<key>/pub.json` | the published site document: what the Function serves |
| `sites/<key>/v/<n>.json` | each publication's snapshot (the last 30), `{ at, by, note }` in custom metadata |
| `sites/<key>/posts/<id>.json` | an article `{ id, slug, title, summary, html, cover, cats, state: "draft"\|"proposed"\|"published", at, by, author, pinned, tr }`; summary fields in custom metadata |
| `sites/<key>/img/<sha>` (+ `.t`) | an upload (≤ 8 MB, made ≤ 2 400 px by the browser) and its thumbnail; `{ w, h, alt, credit, by, at, minors }` in custom metadata |
| `sites/<key>/stats/<yyyy-mm>.json` | visits by day and page (counts only, written at most once a minute an isolate) |
| `sites/<key>/log.json` | who published / changed what (the last 200 lines) |
| `site-slug/<name>.json` | `{ key }` |

Quota: `SITES_QUOTA_MB` (500) a site, images and posts. The six demos are **files of the repository**, not R2:
`site/assets/sites/demo/<name>/site.json` (+ `posts.json`, images beside them), listed in
`site/assets/sites/demo/index.json` = `{ sites: [{ slug, key, parent? }] }`; the Function reads them through `env.ASSETS`.

## The site document

```
{ v: 1, kind: "club"|"small"|"committee"|"event", name, short, tagline, lang: "fr", langs: ["fr"],
  demo?: true, demoNote?: "…",                      // demo sites: the top bar and its switches
  identity: { logo, logoDark?, mark?, address?, mail?, org?: "9604VA",
              socials: { instagram?, facebook?, strava?, youtube? },
              legal: { publisher, director, siret? } },
  theme: { preset, primary, accent, warmth: -1..1, fonts, scale: 0.9..1.15, radius: 0..24, density: "compact"|"regular"|"airy",
           header: "bar"|"centered"|"overlay"|"rail", hero: "image"|"split"|"type"|"map",
           motif: "contours"|"north"|"flags"|"symbols"|"none", images: "natural"|"duotone"|"mono", mode: "auto"|"light"|"dark" },
  nav: [{ page: "<slug>", label?, hidden? }],       // the menu, in order; label defaults to the page's title
  pages: [{ id, slug, title, description?, hidden?, members?, blocks: [{ id, type, props, hidden?, when?, members?, tr? }] }],
  maps: { "<key>": { w, h, outline: [[x,y]…], water: […], forest: […], lines: […], towns: [{ name, x, y }] } },   // drawn locator maps (areamap, maps, courses, clubs…)
  event?: { start, end, place, parent: "<site name>" },   // event sites: the state before | during | after comes from the dates
  settings: { index: true, membersArea: true, contact: true,
              publicData: { results: true, ranking: "members"|"public"|"off", minors: "initial"|"full", games: "members"|"public" },
              hidden: ["<runner id>"…] },
  demoData?: { … }                                  // demo sites: the live blocks' data, in the shapes of schema.LIVE
}
```

Home page = the first page of `pages` (slug "" in addresses). Blocks, their fields and the live data's shapes are
`site/assets/js/sitekit/schema.js` — **the one source of truth**: a block type or field is added there first.

## Attracting new members: Ozimut's drawings and the map extract (owner, 2026-12-01)

The sites' first job is to bring in new members: running in the forest, a piece of map. A club without photos of its own
still gets them.

- **Ozimut's drawings**: `site/assets/sitekit/art/<name>.svg`, original drawings of Ozimut's own (the demo sites' style,
  no stock or third-party picture, no text in them), usable in **any image field** as the ref `"art:<name>"` (schema.js
  `ART`: `foret` a runner punching at a control in the forest, `poste` a control in the woods, `ecole` children at the
  orienteering school, `sprint` a sprint down an alley, `carte` a map and compass in hand, `nuit` a night race). The
  renderer resolves it to `/assets/sitekit/art/<name>.svg` (`util.img`), the server accepts it (`sites.imageRef`, only the
  names of `ART`), the builder's image picker lists them under the site's own images (« Les dessins d'Ozimut », names
  `cs.art.<name>`). `ART_WIDE` names those with a wide companion `<name>-large.svg` (the scene on the right, faded to the
  left), which a « type » hero draws behind its words in place of the plain one. A new site starts with them
  (`MODEL_PROPS`, applied by the builder's `modelProps` and the server's `newDoc`): the home page's hero `art:foret`
  (a committee's `art:ecole`), the join and school pages' text `art:ecole`.
- **The map extract** (`mapextract`, editorial): a piece of orienteering map beside what one sees on it, for newcomers —
  the club's own extract (`image`, `caption`) or, without one, a map drawn in the site's terrain (`mapKind` auto | forest |
  sprint, `mapSeed`; `mapart.js`, with a course); the legend is the club's (`items`: term, def, `swatch` a map colour) or,
  empty, the kit's own by terrain (`sitekit/i18n/art.<lang>.js`: the six colours and the course in forest, the paved
  area, buildings, olive, parks, walls and the course in sprint). In the home, join and committee home page models.

## Code layout and ownership

| Path | What |
| --- | --- |
| `site/assets/js/sitekit/schema.js` | block catalogue, page and site models, reserved names |
| `site/assets/js/sitekit/util.js` | `esc`, `attr`, `fmtDate(d, lang, style)`, `fmtTime`, `slugify`, `uid`, `icon(name)` (inline SVG, the kit's own icon set), `img(ref, site, opts)` (ref → URL), `href(link, ctx)` (link → URL), `t(ctx, key, vars)` (the kit's own texts) |
| `site/assets/js/sitekit/i18n/<fr|en|de|es>.js` | the texts a public site shows by itself (« Lire la suite », « S'inscrire », day names, empty states…): its own small catalogues, as Chronoz's (`tools/i18n_check.mjs` treats them as catalogues: same keys in the four files) |
| `site/assets/js/sitekit/theme.js` | `PRESETS`, `FONT_PAIRS`, `themeCss(theme)` → the `:root` variables (light, dark), `fontLinks(theme)`, `contrast(a, b)`, `paletteFrom(hex)` |
| `site/assets/js/sitekit/render.js` | `renderPage(site, path, ctx)` → `{ status, title, html }` (a whole document), `renderBlock(site, block, ctx)` → HTML (the builder's preview), `renderPost`, `stateOf(site, now)` |
| `site/assets/js/sitekit/blocks/editorial.js`, `live.js`, `committee.js`, `event.js` | each `export const render = { <type>: (block, ctx) => html }` for its family; pure functions of `(props, ctx)`, no DOM, no fetch |
| `site/assets/js/sitekit/sanitize.js` | HTML allowlist that works without a DOM (the Function cleans `rich` fields and articles on write and again on render) |
| `site/assets/sitekit/site.css`, `live.css`, `members.css` | the public sites' stylesheets (static, cached); every colour through the theme's variables |
| `site/assets/sitekit/site.js` | the public page's script: menu, light/dark, lightbox, filters, forms, the demo bar (structure labels, event state, visitor/member), live blocks that tick, trainings' « Je viens » |
| `site/assets/sitekit/members.js` | the members' area (client), real through `/api/clubhub`, demo through `site.demoData.members` |
| `functions/_lib/sites.js` | storage, names, access (`sitesAllowed`, `canSite`), publication, images, posts, stats, demo loading |
| `functions/_lib/sitedata.js` | `liveData(env, site, need, user)` → `ctx.data` for a real club (demo: `site.demoData`) |
| `functions/_lib/clubhub.js`, `functions/api/clubhub/[[path]].js` | the members' area's storage and API |
| `functions/api/sites/[[path]].js` | the builder's API (its header lists the routes) |
| `functions/[site]/[[path]].js` | serving |
| `site/assets/js/pages/clubsite.js`, `site/assets/js/clubsite/*.js`, `site/assets/clubsite.css` | the builder (« Mon club › Site web »); texts: area `i18n/clubsite.<lang>.js` (keys `cs.*`) |
| `site_clubsite.py` | the per-club public digest the regular build writes (`data/<cc>/clubsite/p<n>.json`) |
| `tools/sites/` | `validate.mjs` (a site document against the schema), `t_render.mjs`, `t_sites.mjs` (tests) |

The Functions import the kit from `site/assets/js/sitekit/` by relative path (one renderer for the server and the
builder's preview). The kit therefore uses no browser API at module level and imports nothing outside itself.

## Rendering

`ctx = { lang, state: "before"|"during"|"after"|null, member: bool, user?: { name }, data, posts, post?, base: "/<name>",
assets: "/assets/sitekit", build, now, preview?: bool }`.

- One document per page: `<html lang>`, title, description, Open Graph, the theme's variables inline, `site.css` (+
  `live.css` when the page holds a live block), the fonts' `<link>`, the header (per `theme.header`), `<main>` = the
  blocks, the footer (« Site propulsé par Ozimut », mentions légales, « Espace membres »), `site.js` deferred, and
  `<script type="application/json" id="site-data">` with what the script needs (state, demo flags, live data it animates).
- Every block is `<section class="b b-<type>" data-b="<type>" data-fam="ed|live|com|ev" id="b-<id>">`; the structure
  view (demo bar, builder) is CSS on those attributes. Blocks never output a colour literal: only theme variables.
- A block marked `members` (or a page) is drawn only when `ctx.member`; else a quiet « réservé aux membres » card.
- Light and dark: `theme.mode` auto follows the visitor (`prefers-color-scheme`), the header's button overrides
  (`data-theme` on `<html>`, kept in localStorage).
- Images: `<img loading="lazy" width height alt>`; `theme.images` duotone/mono by CSS filter on `.ph` wrappers.
- Languages: `?lang=en` (kept by links) when the site lists it; a block's `tr.en` props over `props`.
- Event sites: state from `event.start`/`end` and `ctx.now` (Paris); demo sites may force it with `?etat=avant|pendant|apres`.
- The Function caches a rendered page 5 minutes (Cache API, keyed by path, lang, state, member-or-not) — never a
  members' page; a publication changes the key (`pubRev`).

## Live data (`functions/_lib/sitedata.js`)

For a real club, from what is already public or the club's own: the agenda (`data/<cc>/agenda.json` by organiser, the
club's Orga events), trainings (`trainreg/`, the public ones in full, others as name and date), open entries, the
club digest `data/<cc>/clubsite/p<n>.json` written by `site_clubsite.py` — the season's best (`season`, below), last weekends' results as organisers and the
federation publish them (public period only, anonymised runners never, minors per `publicData.minors`), palmarès from
`champs.json` / `relays.json` / `cfc.json` (club-level lines), figures (aggregates), ranking lines (served only to
signed-in members of the club unless `publicData.ranking` is "public") —, the club's maps whose rights say public
(`orgmaps`), the club's map analyses, its organisations. Only the keys a page's blocks need are loaded.
A runner listed in `settings.hidden` is left out of every block.

**The club's events** are its Orga events tied by `org_id`, and — as Coach › Entraînements lists them — those of before that
tie which carry a French club's number (`org_id` NULL, `events.club` « 7707 … »; `sitedata.js clubEvents`).

- **`agenda`** (`agendaItems`): the agenda's coming competitions the club organises, the national ones, those of its
  département, and its own Orga events the agenda does not hold. **`entered`**: for a real club (an org of its own — never a
  private preview's reference org, nor a demo site, whose items carry their own `entered`), the number of members signed up in
  the members' area's collection for that race — entries not cancelled (a relay: those available), never a name; none when 0.
  A collection is the row's when its `agendaId` (its metadata `ag`) is the row's agenda id, else when it has the same day and
  nearly the same name (`sameName`); read from one listing of `clubhub/<org>/collect/` (the summaries in the custom metadata),
  cached as the other listings.
  The renderer (`live.js agendaBlock`) tags a row by what matters, not by its kind: a competition the club organises is
  highlighted (`.lv-ev.org`, the theme's accent) with « Organisée par le club », a national one gets « National »
  (`level` "Nat."); a training or a club-life row keeps its kind's tag; the other races carry none (the filter chip
  « Déplacements » still sorts them).
- **`trainings`**: the club's training events of the last 400 days and to come (the coming ones and the last ten held). One with
  a sign-up list (`trainreg/`) as before — a « public » one in full (first names only), the others as name, day and count
  (`locked`) unless the visitor is a signed-in member —; one without a list, or whose list never opened, as its name and day
  (`noreg: true`, no names, place, time or count, never open), and once held its analysis when published (`events.analysis`
  among the published analyses). The renderer says nothing of who comes for a `noreg` one.
- **`analyses`**: every published map analysis (not a draft) of the club — by its organising club (`orgClub`, `orgName`) or
  tied to one of the club's events (`events.analysis`) —, newest first, 12 at most, each with its `access` as Coach ›
  Analyses gives it to a visitor: `open` (public and open to visitors), `account` (public), `club` (club), `locked` (a
  password). Only an `open` one counts its runners (traces shared with visitors, tests and coach-only ones apart); the others
  carry a tag (« Avec un compte Ozimut », « Membres du club », « Avec un code ») and the same link, `ozimut:analysis:<id>`:
  Ozimut's own page asks for the sign-in or the code.
- **`events`** (« organisations »): one line a competition, from three sources — the club's Orga events (not trainings, the
  last 400 days and to come), the agenda's coming competitions it organises (`agendaItems`' `organised`, an `a<id>` line with
  its announcement and entries) and the digest's `organised` (below). The same race key (a provisional key and its agenda
  id are one, by the provisional index's `agenda_id`), or the same day and nearly the same name (60 % of the shorter name's
  words), is one line: the first source's, completed by the others' tabs and links. `state` coming | open | live | done; the
  coming ones soonest first, then the past ones newest first. A club site without an org (only its code) still gets the
  agenda's and the federation's. The renderer never features a past one (the archive lists them), and `archive: false` shows
  the coming ones only.
- **The digest's `organised`** (`site_clubsite.py organised`): the competitions the club organised — the federation's of the
  last 3 seasons from the public copy (`pub/competitions.json`, organizer « 7707 - NAME »; `href` `ozimut:race:<id>`, its
  provisional `key` and `splits` when the provisional results hold split times), then the organisers' lists of the last 60
  days whose federation id the public copy does not hold (`href` `ozimut:results:<key>`, `splits`) —, newest first, 30 at
  most: `[{ id, key?, date, name, place, n, format, discipline, level?, href, splits? }]`.
- **`season`** (« Les meilleurs de la saison », owner 2026-12-02; it replaced « le week-end du club » on a new site's home): the
  digest's `season` (`site_clubsite.py season_tops`, from the same pass over the public period's race files as `results`): the
  season is the calendar year of the data's day, the previous one before 1 April; per discipline — forest and sprint, VTT and
  ski only when 6 of the club's runners have a performance there — the best 5 women and 5 men by their season performance, the
  mean of their best 3 Ozimut race scores of the season (the published « score Ozimut », status ok; a PM or abandon is 0 and
  never among the best), 2 scored races at least, ties by more races then name; each runner counted for the club of their
  latest race of the season (sex from the runners' index, else the category's letter); a line { rank, name, cat, value,
  races, best, bestRace?, bestDate } with the digest's `id` / `minor` / `short`. Served as `records` (results-derived: to
  everyone, off with `publicData.results` false; hidden runners out and the ranks counted again, minors « Prénom N. » unless
  `minors` is "full", an adult's page linked by `rid`): `{ season, asOf, current, disciplines: [{ terrain, w, m }] }`, null
  when empty. The block (`disciplines` both | For | Spr, `count` 3, at most 5): a card a discipline, women and men side by
  side (stacked on a phone), medals for the first three, the value, the category and the races counted, the best race in the
  tooltip; « Saison 2026, jusqu'au 30 oct. » while under way, « Saison 2025 » once over; the club's ranking on Ozimut at the
  foot.
- **`results` « lines »** (`view` "lines", owner 2026-12-02; "tabs", the default, unchanged): a headline a race, newest
  first, 6 by default — the date, the race (linked to its results), « n coureurs du club », its circuit podiums when there
  are some (three named with their place, then « +n »), « Résultats → » and « Analyse » when the race has split times —, one
  line on a computer, two at most on a phone (no « Analyse » there). A new site's home page has `season` then `results` in
  this view (`MODEL_PROPS.home`) in the place of `weekend`; existing sites keep their blocks.

## Roles and rights (`functions/_lib/orgs.js`)

`ROLES` gains `webmaster` and `editor`; `RIGHTS` gains `site: [manager, webmaster]`, `write: [manager, webmaster, editor]`
and `entries: [manager, organiser]` (the club's entries officer). Given by invitation link as every role. An article by
an editor is `proposed` when the site's `settings.review` is true, else published.

## The members' area (`/api/clubhub/<org>/…`, R2 `clubhub/<org>/…`)

Signed-in members of the org (`can member`); officers by right. Routes (the file's header lists them exactly):
`me` (state, rights), `card` (one's own: visibility per field, SportIdent cards, emergency contact, photo ref),
`directory` (members with what each allows), `races` (entries right: the club's coming calendar races, the site's `agenda`
items that are competitions — `sitedata.clubRaces` —, offered first when a collection is opened), `collect` (the club's race
collections: create from an agenda event — name, date, place, discipline, level, circuits, deadline; `race.agendaId` the
agenda's id when picked from the calendar, kept in the summary as `ag` —, list; a race typed by hand stays possible), `collect/<id>` (the entries: add for oneself, one's « Mes coureurs » or
a club-mate, with circuit, card, options car-share / lodging / meal, remark; remove one's own), `collect/<id>/export`
(the list in the federation form's order: licence, name, first name, category, circuit, card) and `/sent` (entries
right), `docs` (reserved documents: list, upload, download, delete — site right), `board` (car-sharing and small ads),
`messages` (by group). Writes use the read-modify-write with `onlyIf` of `_lib/trainings.js`. Account deletion removes
one's card, entries to come, posts and messages.

## Demo sites

Four, all invented (names, towns, people, partners; drawn pictures, no photograph of anyone):
`hautvernay` (complete club, preset Sous-bois, with the full members' area in demo mode), `portclement` (small sprint
club), `cdco96` (committee), `hautvernay/3jours` (event, three states, French and English). `site.demo` draws the top
bar: « Site de démonstration », « Voir la structure », and where it applies the event's state and « Visiteur /
Adhérent ». Their members' areas run in the browser on `demoData.members`, nothing is sent.

## The first real sites (owner, 2026-12-01)

OPA Montigny (club 7707IF) and the CDCO 77 get real sites under their real identity: their names, logos, photos, facts
and people as their current public sites show them, their live blocks fed by Ozimut's real data, their members' area
the real one (the club's Ozimut members). Never demo data. Their documents are written outside the repository
(`C:\Kerkia\Ozimut\work\study\club-sites\real\<name>\`: the club's photos are the club's, not for a public repository),
put into R2 as the orgs' drafts by `tools/sites/seed.mjs` (wrangler), and published only when the owner says so.

## Private previews (owner, 2026-12-01)

An administrator prepares a site for an association that is not on Ozimut yet (or whose officers have not taken a role) and
shows it to its president for feedback, at an address only they know, **without becoming a member or webmaster of that
association and without anything appearing publicly under its name**.

- **Key** `pv-<10 lowercase base36 characters>` (crypto random). A preview belongs to no org: `meta.org` 0, `meta.preview`
  true, `meta.ref` an optional club or committee code it shows (« 7707 », « 77 »). The client copies `ref` into
  `doc.identity.org` (the server does so too when the document names none), so the live blocks show that association's
  **public** data exactly as on its real site. The site's `meta.org` stays 0, but the serving Function passes `preview: true`
  and `liveData` looks up the reference code's org **read only** (`SELECT id FROM orgs WHERE UPPER(cc) = ? AND kind = ? AND
  code = ?`; never a row made, 0 on any error), so the trainings, organisations, club maps, albums, members' maps and shop show
  that club's public data; the pictures' routes (`_photo`, `_shop`, `_map`) look up the same org (`sitedata.previewOrg`). The
  visitor is never a member there (no user is passed, the members' area stays empty).
- **Address** `<name>-<8 random base36 characters>` (« opamontigny-7kq2m9xw »), registered in `site-slug/` like any name (so it
  never collides; the plain `<name>` stays free for the association's real site). « Changer le lien » takes a new suffix and
  **deletes** the old name (404, never a 301: a revoked link must die).
- **Who**: administrators only — create, list, edit (the builder's per-key routes accept a `pv-` key), import, publish,
  unpublish, re-link, delete. `canSite` grants every right on a `pv-` key to administrators only.
- **API** (`functions/api/sites/[[path]].js`): `GET /api/sites/previews` → `{ previews: [meta + url] }`; `POST
  /api/sites/previews` `{ name, ref?, model? }` → 201 `{ key, meta, url, draft }`; `POST /api/sites/<pv-key>/relink` →
  `{ meta, url }`; `GET /api/sites/all` → `{ sites, previews }` (apart). `name` (rename) and `sub` refuse a preview.
- **Serving**: a published preview is served at its address to **anyone** (no account, no guest pass), with `X-Robots-Tag:
  noindex, nofollow, noarchive`, `<meta name="robots" content="noindex,nofollow">`, `Referrer-Policy: no-referrer` (also as a
  `<meta name="referrer">`: the secret address never leaks through an outgoing link), `Cache-Control: private, no-store` and no
  Cache API entry (a re-link or an unpublication takes effect at once), an empty sitemap, visits not counted. Nobody is a
  member of a preview: `member` always false, no visitor's account passed to the page; its members' page shows a card saying
  the area will be the association's members' once its real site exists. Its contact form answers ok without sending anything
  (`data-demo="preview"`, the confirmation says so). A thin bar on every page (the demo bar's look): « Aperçu privé —
  proposition de site, non publiée · ne pas diffuser », with « Voir la structure » (`ctx.privatePreview`, render.js).
- **Admin page**: tab « Sites des clubs » (`?onglet=sitesclubs`; `?onglet=sites` is the robots' « Sites » list), module
  `pages/adminsites.js` — the published club sites (from `/api/sites/all`) and the private previews: « Nouvel aperçu privé »
  (name, optional association code), and per preview its address with « Copier le lien », « Importer un site » (the builder's
  `importsite.js` dialog on that key: the preview's earlier articles replaced, then **published at once** and its link shown),
  « Ouvrir », « Changer le lien », « Publier » / « Dépublier », « Supprimer » (in-page confirmations). Texts: area clubsite
  (`cs.pv.*`), the tab's label and lede in the main catalogues.
- Account deletion: as any site (`forgetSiteUser` walks every key, previews included).

## Members' maps (DOMA) (owner, 2026-12-01)

« A DOMA-like block to show members' maps, for members who wish to share, of course. » Nothing is shown unless its owner shares it.

- **Opt-in, map by map**: « Mes cartes › Partager avec mon club » (a map's page, or a selection's bar; `site/assets/js/trace/mymapsclub.js`)
  — the club (one's orgs in force, `orgs.orgsOf`), who sees it (`scope` « members »: the club's signed-in members; « public »:
  every visitor of its site), with or without the routes, one's name in full or shortened (« Prénom N. »: always for a minor —
  `users.child`, or `birth_year` under 18 years ago). Withdrawn at any time (« Retirer le partage »), and with the map, the account.
- **Storage, no migration** (`functions/_lib/clubdoma.js`): each share is a `mymap_links` row whose `map_id` is
  `club:<org>:<map>` (one per map and club; `api/mymaps` `scopeOf` reads it as that map; the library's own links list leaves it
  out), so the viewer is « Mes cartes »' shared-map page, `/#/mes-cartes?partage=<token>&carte=<map>` (a visitor enters as a guest:
  `app.route_`, the guest pass); and R2 `clubdoma/<org>/<uid>-<map>.json` (the summary at sharing — runner's name, scope, traces,
  title, day, place —, custom metadata `t` token, `s` scope, `u`, `m`, `at`, `sh`). API: `GET|POST /api/mymaps/clubs`.
- **Live data** `doma` (`sitedata.js` → `clubdoma.listFor`, kept 30 s an isolate): the public shares, the members' ones too for a
  signed-in member; a share is listed only while its link row exists, its map exists and its owner is a member in force of the club;
  title, date and place read from the map as it is now. Shape: `schema.LIVE.doma`.
- **Block** `doma` (family live, `sitekit/blocks/doma.js`, texts `sitekit/i18n/doma.<lang>.js`): a grid of thumbnails — title, date,
  place, runner, routes, « Membres » on a members' share —, a search (place, map, runner), year and runner selects, a sort
  (`[data-lv-sort]`, `sitekit/live.js sortRows`), « Ouvrir la carte ». In the page model `maps`.
- **Thumbnails** from the site's own address, `/<name>/_map/<token>.t` (`functions/[site]/[[path]].js`, before `resolve`; `_map`
  in `PAGE_RESERVED`): `clubdoma.thumbFor` — the link must be this site's org's, a members' share needs a signed-in member (then
  `private`), the owner still a member; the thumbnail, else the viewing copy; 60 s of cache. Never on a demo or a private preview.
- **Withdrawn = gone at once** from the map's address and its thumbnail (the link row deleted); the site's list follows within the
  data cache (30 s) and an anonymous page's cache (5 min).
- Demo: `hautvernay`'s « Cartes » page, `demoData.doma` (invented maps `doma-1..6.svg`, drawn by `mapart.js` with a route over).
- Tests: `node tools/sites/t_doma.mjs` (node:sqlite for D1).

## Links into Ozimut (owner, 2026-12-01)

« Properly link to Ozimut pages wherever relevant. » A site's links into the app are written `ozimut:<what>[:<arg>]` and turned
into the app's own hash addresses by `site/assets/js/sitekit/ozlinks.js` (`ozPath`, called by `util.href`; its header lists every
kind): `entry:<event>`, `training:<event>`, `trainings[:<address name>]` (the club's trainings list, `#/entrainements?c=`),
`results:<race>`, `race:<federation id>`, `splits:<race>`, `analysis:<id>`, `analyses`, `live[:<id>]`, `agenda[:<id>]`,
`region:<dep,…>` (Arena's competitions of those départements: the Agenda reads `?dep=`), `past`, `club:<code>`, `ranking[:<code>]`,
`runner:<id>`, `palmares[:<what>:<year>[:<cat>]]` (a championship edition and category — `champ.<fmd…ssp>:<year>:<cat>`, « Classements
championnats », `?onglet=crank&rc=&ry=&rk=` —, a relay edition — `relay.<cfc1…ttg|cneH…cneM|crs>:<year>`, « Éditions »
`?onglet=annee&comp=&annee=&rcat=`, or `relay.rc<H21…>:<year>`, « Relais par catégorie » `?onglet=rcat&qv=rank&qy=&qk=`), `games[:<tab>]`, `learn[:<view>]`, `vma`, `mymaps`, `virtuoz`, `orga`, `coach`, `arena`, `stats`;
`join` stays the site's members' area. A kind or argument not understood leads to Ozimut's home page, never to a broken address.

- **Every live block says where to see more** (`live.js` `ozFoot`, `ozSmall`): the agenda (each item's page in Arena, the whole
  agenda), the trainings (each one's sign-up, the club's list), the results (each race's page, its split analysis when the
  provisional index has split times, the club's page in Stats), the weekend, the ranking (the club's ranking), the palmarès (each title
  its championship's edition and category, each relay chip its edition's ranking: the digest line's `link`, made by sitedata from
  its `what`, year and category), the figures, the organisations (each tab — entries, start list, live, results, splits, analysis — a link of its own), the analyses,
  Virtuoz, the live block; the committee's calendar (the département's competitions) and its clubs (each club's page); an event
  site's entrants, counter and start list (its entries or its race on Ozimut).
- **A runner's name links to their page** where a result line carries `rid` (sitedata keeps the digest's `id` as `rid`), never
  for a minor (shortened or not) nor a runner in `settings.hidden` (already left out), nor an anonymised one (never in the digest).
- **Data** (`sitedata.js`): key `club` — `{ cc, code, deps, trainSlug }` (the trainings' address name read from R2
  `trainclub/<org>.json`, never made here) — which the serving Function adds to every page holding a live block, so any block can
  link the club's trainings list; key `regionagenda` — the coming « c » events of the club's département(s) (a committee's own, a
  league's from `clubdir.json`) as AgendaItems with the organiser's name in `club`. Agenda items carry `oz` (their Arena page), the
  results `splits`, the events `links` by tab, entries and start lists `href`.
- **Blocks** (`blocks/links.js`): `ozimut` (« Ozimut pour les membres du club »: a card each for the club's trainings, the
  département's races, the club's page and its ranking in Stats, map analyses, Mes cartes, games, Apprendre, VMA, Virtuoz — each on
  unless its prop `oz<Name>` is false; the club's code and départements from `ctx.data.club`, else `identity.org`) and
  `regionagenda` (the agenda block on `ctx.data.regionagenda`, with the clubs' filter and « Toutes les courses du département sur
  Ozimut »).
- **The trainings page of a new site** (owner, 2026-12-01): the page model `trainings` (club and small sites; committees have
  none) ends with an `ozimut` block titled « S'entraîner aussi chez soi » — trainings, map analyses, Mes cartes, games, Apprendre
  and Virtuoz on; VMA, the département's races, the club's page and ranking off (`clubsite/model.js` and `_lib/sites.js`
  `defaultProps`, the words `cs.d.ozimut.*`). Sites made before are not changed.

## Games leaderboard (owner, 2026-12-01)

« The école de CO's kids' scores in the colour quizzes and the brevet, first name and initial only. » The live block
`gamesboard` (`blocks/games.js`, catalogue `sitekit/i18n/games.<lang>.js`; fields `title`, `intro`, `games`
colour|puzzle|scale|all — colour quizzes and brevets by default —, `count`, 5 by default) shows, for each game and level, the
club's best few, and the brevets passed this season (the calendar year).
- **Data** (`sitedata.js` key `gamesboard`): the club's members in force (D1 `org_members` of the site's org, `state` ok, not
  past `until`, 400 at most; org 0: no data), their best run per game key from R2 `games/<key>/u/<account>.json` — only for the
  accounts R2's listing of `games/<key>/u/` names (one listing a key, kept 5 minutes), one get per member and key at most — the
  keys of the families the site's `gamesboard` blocks ask for: colour `colour-<green…purple>`, `colour-rules`,
  `brevet-<green…purple>`; puzzle `puzzle-<easy|medium|hard>`; scale `scale`. Shape `{ season, boards: [{ key, family, level,
  rows: [{ name, label, at }] }], brevets: [{ name, level, at }] }`, a board's rows best first (20 kept, the block shows `count`).
  `functions/_lib/sitegames.js`, registered as sitedata's provider.
- **Names**: always « Prénom N. » (first name, initial of the last name), whatever the age; never a licence, an account number
  or a full last name.
- **A brevet passed**: a `brevet-<level>` run whose number of right answers (`ceil(value / 1e6)`: the engine's « count »
  scoring keeps right × 1e6 − seconds) is 16 or more (`colourquiz.js` BREVET.pass), dated this season; each member's first
  pass of the season per level.
- **Who sees it**: the club's signed-in members; everyone when `settings.publicData.games` is "public" (Réglages › Données
  publiées). Otherwise the provider answers `{ locked: true }` and the block draws the members' card. A demo site's
  `demoData.gamesboard` (invented names) stands in.

## Search (owner, 2026-12-01)

`/<name>/recherche?q=` (« recherche » in `schema.PAGE_RESERVED`; `sites.classify` kind « search »; noindex, never cached): the
site's own search, the kit's `sitekit/search.js` — `buildIndex(site, posts, { lang })` walks every string of every block's props
(merged with `tr[lang]`; rich fields as plain text; addresses, image refs and choices left out; a documents block's members-only
lines left out), page titles and descriptions, and the published articles (title, summary, body, themes); **members-only pages and
blocks, hidden pages and blocks, drafts are never indexed**, nor live data. `searchIndex(index, q)`: accents and ligatures folded,
a final s / x dropped from words of 4 letters or more, every term found (the last may be a word's beginning), ranked by the
field's weight (page title 8, a block's title 4, short labels 2, text 1, a phrase found whole twice), snippets with the terms in
`<mark>`, grouped Pages / Articles. **Stored with each publication** (`functions/_lib/sitesearch.js` `indexOnPublish`, called by
`sites.publish`: R2 `sites/<key>/search.json`, one index a language of the site); the serving Function (`searchSite`) reads it,
leaves out the articles withdrawn since and adds those published since by title and summary; a demo site, a preview of the
draft or a site published before the search existed is indexed on the fly (kept 10 minutes an isolate). The page is drawn by
`links.js renderSearch`; a search box in every header (a button opening the field, `render.js searchBox`; on phones the field in
the menu) and a `search` block (a large field).

## Albums (owner, 2026-12-01)

« Club albums that club-specific profiles can enrich, and which the club's web site can tap into. » The albums are the club's,
not a site's: they live beside the site (« Mon club › Photos ») and any of the club's sites shows them.

- **Storage** (R2 only, `functions/_lib/clubalbums.js`): `clubalbums/<org>/<album>.json` — the card (title, date, place, `event`
  `{ kind: "event", id, name }` | `{ kind: "race", key }`, text, cover, `visibility` members | public, `state` open | closed), the
  order and every photo's record (`by`, `byName`, `at`, caption, credit, `minors`, `consent` « autorisation vérifiée », `status`
  pending | published, size, w, h, `former`); its summary in custom metadata (one list gives the albums). The photo
  `clubalbums/<org>/<album>/<sha>` as the browser made it (≤ 3 200 px JPEG, EXIF gone), `.v` its viewing copy (≤ 2 000 px), `.t` its
  thumbnail (480 px); `{ by, at }` in the objects' metadata. Quota `ALBUMS_QUOTA_MB` (2 000) a club, every photo and copy.
- **Rights** (`orgs.js` right `albums`: manager, webmaster, photographer — « moderators »): any member in force sees the albums,
  their published photos and its own pending ones, adds photos to an open album (pending; a moderator's arrive published), changes
  or deletes its own pending photos; a moderator creates, changes, closes, deletes albums, publishes, rejects (deletes) and changes
  any photo, ticks « autorisation vérifiée », sets the cover and the order. A demo account reads only.
- **API** `functions/api/clubalbums/[[path]].js` (its header lists the routes): the club's albums, one album, the photos waiting,
  the club's Orga events, photos sent as the body (headers X-Caption, X-Credit, X-Minors, X-Width, X-Height), their copies, edits,
  deletion.
- **What a site shows**: a photo published and, when it shows minors, authorised (`siteVisible`) — never one marked « mineurs »
  without « autorisation vérifiée »; a public album to anyone, a members-only one to a signed-in member of the club. Served from the
  site's own origin at `/<name>/_photo/<album>/<sha>[.v|.t]` (`functions/[site]`: `sitePhoto`; public cached a week, members'
  private), never for a private preview (no org) or a demo. Live data (`sitedata.js`): `albums` (the list, cached as the other
  providers) and `album` (`{ [id]: album }` for `opts.albums`: the album page's id and the `clubalbum` blocks' `props.album`, read
  fresh). Shapes in `schema.LIVE`.
- **Blocks** (`sitekit/blocks/albums.js`, texts `sitekit/i18n/albums.<lang>.js`): `clubalbums` (cards newest first, a filter by year
  with site.js's `data-filter` chips, `count`, a link to all) and `clubalbum` (one album, `album` its id, as a gallery with
  site.js's lightbox). Pages `/<name>/albums` (every album) and `/<name>/albums/<id>` (render.js `pageOf` kind « album »,
  `albumPage`; a members' album never cached nor indexed); `albums` and `_photo` are in `PAGE_RESERVED`. The editorial `albums` block
  (links typed by hand) stays.
- **« Mon club › Photos »** (`pages/clubalbums.js`, `clubalbums.css`, area `clubalbums`, keys `ca.*`; the administrators' only for
  now, as « Site web »): the albums, an album's card and settings, many photos at once (dropped or chosen, made in the browser two at a
  time, a progress bar), each photo's caption, credit, minors, authorisation, publish, reject, cover, download, the order by
  dragging, the photos waiting, the quota, and the album's id for the `clubalbum` block.
- **Members' area** « Photos » (`/<name>/membres/photos`, `site/assets/sitekit/memberphotos.js`, loaded by members.js the first time;
  texts `mem.ph.*`): add photos to an open album from a phone (the camera too), one's photos waiting (removable), the albums. Demo:
  `demoData.members.albums`, nothing sent.
- **Demo**: `tools/sites/sample/albums-demo.json` merged into hautvernay by `tools/sites/albums_demo.mjs` (its page « Photos »,
  `demoData.albums`, `demoData.album`, `demoData.members.albums`).
- **Account deletion** (`forgetUser`): its pending photos go, its published ones stay, « ancien membre ».
- Tests: `node tools/sites/t_albums.mjs`.

## Shop (owner, 2026-12-01)

« A proper shop block is needed. Payments don't need to be managed there initially, but selecting items, managing a basket and a
checkout process to send orders to a shop admin (new role in Mon club) is needed. » The shop is the club's (« Mon club › Boutique »),
any of its sites shows it with the `shop` block. **No payment goes through Ozimut**: the buyer pays the club (transfer, cheque, cash
at the hand-over), the shopkeeper writes how on the order. A club's own shop sells the club's goods to its members and friends — a
real-world sale between people and the club, as race entries — so it is allowed by `tools/offer_check.mjs`, which keeps Ozimut's
own selling inside the purchase gate.

- **Rights** (`orgs.js`): role `shopkeeper`, right `shop` [manager, treasurer, shopkeeper]; administrators always. A demo account
  reads only.
- **Storage** (R2 only, `functions/_lib/clubshop.js`): `clubshop/<org>/settings.json` (open, members only, guests, a buyer's own
  hand-over text allowed, the hand-over occasions `delivery` [{ id, label, date?, note? }] — a past date drops out —, the checkout's
  message, a reply-to address, the numbers' prefix), `products.json` (`{ rev, products }`: id, name, desc, cat, price in cents,
  images, variants [{ id, label, price | null, stock | null }], stock | null — null: not counted —, members, available; a save names the
  revision read, 409 « conflict » otherwise, and each stock the editor read (`stock0`) so a sale made meanwhile is never undone),
  `img/<sha24>.<ext>` (pictures made ≤ 1 200 px in the browser, named by their hash; unused ones swept an hour after), `orders/<id>.json`
  (summary in custom metadata: one list gives the orders) and `seq/<year>.json` (the numbers: « <prefix>-<year>-<nnnn> », the prefix
  the setting else the club's initials, written with `onlyIf` so two orders never share one).
- **An order**: the basket priced by the server from the catalogue (the browser's prices are never read; `expect`, the total it
  showed, gives 409 « changed » when they differ), the counted stock taken in the same conditional write (409 « stock » with what is
  left), states new → confirmed → ready → delivered, or cancelled (the stock given back; taking a cancelled order back takes it again).
  Who may order: a signed-in account (a member of the club when the shop is « members only », and always for a members' product),
  else a visitor with name, e-mail and the Turnstile check when the club accepts guests (a consent box either way); 30 orders an hour an address (10 without an account),
  300 a day a club. Mails (`templates.js` `shopStaffMail`, `shopBuyerMail`, `shopStateMail`, four languages): each holder of the
  right `shop` gets its own (no address shown to another; reply-to the buyer), the buyer a confirmation with the club's message and,
  when the shopkeeper ticks « prévenir l'acheteur », each change of state. **A demo site or a private preview never stores or mails**
  (the server answers `{ ok, demo: true }`; the browser keeps a demo order in localStorage).
- **API** `functions/api/clubshop/[[path]].js` (its header lists the routes): public `GET /<org>/catalogue`, `POST /<org>/order`,
  `GET /<org>/img/<file>` (in `_middleware.js` PUBLIC); a signed-in buyer's `/mine` and `/mine/<id>/cancel` (while « new »); the
  shop's `GET /<org>`, `PUT settings`, `PUT products`, `POST img`, `GET|PATCH orders[/<id>]`.
- **Block** `shop` (family « live », live data `shop` by `sitedata.js`: the public catalogue; `sitekit/blocks/shop.js`, texts
  `sitekit/i18n/shop.<lang>.js`; `site/assets/sitekit/shop.js` + `shop.css`, loaded by render.js only on a page holding the block):
  the products as cards (categories as `data-filter` chips), a product's window (pictures, variant, quantity, stock left), the basket
  (a drawer, kept in localStorage `ozshop.<site>`), the checkout (hand-over, contact, message, consent, Turnstile for a visitor),
  the confirmation with the number, « Mes commandes ». Pictures from the site's own origin `/<name>/_shop/<file>` (cached a year;
  `_shop` in `PAGE_RESERVED`). An older document's `items` (typed by hand) still render when the club has no catalogue.
- **« Mon club › Boutique »** (`pages/clubshop.js`, `clubshop.css`, area `clubshop`, keys `shp.*`; the administrators' only for
  now, as « Site web »): the orders (filters, search, detail, state, payment, internal note, a word to the buyer, CSV), the preparation
  (quantities by item and variant over the open orders, by hand-over occasion, printed or CSV), the items (edited in place, pictures,
  variants, stock, order by drag) and the settings. A mail's link `#/monclub?…&onglet=boutique&commande=<id>` opens the order.
- **Demo**: hautvernay's page « Boutique » and `demoData.shop` (six invented items, drawn SVGs `shop-*.svg`, `demoMe`).
- **Account deletion** (`forgetShopUser`): its orders stay with the club, no longer tied to the account.
- Tests: `node tools/sites/t_shop.mjs`.

## Newsletter (owner, 2026-12-01)

« A newsletter of some form is needed, enabled by photo album and email subscription ». `functions/_lib/newsletter.js` (storage,
routes, sending), `sitekit/letter.js` (the mail, its plain text, the archive pages — one renderer for the builder's preview, the
test, the issue and the site), `sitekit/blocks/newsletter.js` + `site/assets/sitekit/newsletter.js|css` (the form), the builder's
section « Lettre d'information » (`clubsite/newsletter.js`, texts `cs.nl.*`), the kit's texts `sitekit/i18n/newsletter.<lang>.js`.

- **The block** `newsletter` (title, text, topics offered — news, events, results —, a link to the archive): an e-mail, the topics,
  a consent line linking the site's legal page, Turnstile, a hidden robots' field. A signed-in member of the club (`ctx.member`)
  also gets « M'abonner avec l'adresse de mon compte », subscribed at once (`via: "account"`).
- **Double opt-in**: `POST /api/sites/subscribe` (public: `_middleware.js` PUBLIC) `{ site, mail, topics, lang, token }` keeps a
  `pending` record and mails a link `/<name>/lettre?confirmer=<h>.<exp>.<sig>` (HMAC with `SESSION_SECRET|sitesub`, 7 days); the
  page confirms (`state: "ok"`). A pending record older than 7 days is dropped when the list is read; the same address again within
  10 minutes sends nothing (no duplicate record ever: the record's name is the address's hash). Limits: 6 an hour an address, 100 a
  day a site, 600 a day in all. A demo or a private preview answers `{ demo | preview }` and stores and sends nothing.
- **Unsubscribe**: every mail carries `/<name>/lettre?desabonner=<h>.<tok>` (a page with one button — a GET erases nothing, mail
  scanners follow links) and RFC 8058's `List-Unsubscribe` / `List-Unsubscribe-Post` headers pointing at
  `POST /api/sites/unsubscribe?site=<name>&t=<h>.<tok>` (one click). Unsubscribing **erases the record**.
- **Storage** (R2): `sitesub/<key>/s/<h>.json` (h = SHA-256 of key and address, 40 hex: `{ mail, state, topics, lang, tok, at,
  okAt, via }`, the same in custom metadata so one list gives the subscribers), `sitesub/<key>/i/<nnnnnn>.json` (an issue `{ n,
  title, intro, sections, closing, posts, album, agenda, topics, state: draft|scheduled|sending|sent, sendAt, sentAt, total, snap }`, `snap`
  what it showed, for the archive), `sitesub-due/<ms>-<key>-<n>` (a scheduled issue). Deleted with the site. No tracking of any kind.
- **The builder** (right `site`; `GET|DELETE /api/sites/<key>/letter[/subs/<h>]`, `…/letter/albums|agenda`, `POST …/letter/issues`,
  `GET|PUT|DELETE …/letter/issues/<n>`, `POST …/issues/<n>/test|send|cancel`, `GET …/issues/<n>/progress`): the subscribers
  (counted, listed, CSV, one removed), an issue — title, intro and closing (rich text), the site's published articles, one public
  album (its cover and photos from `_lib/clubalbums.js`), the coming dates of the agenda, the topics it is for —, its preview as
  the mail (computer and phone widths), a test to oneself (20 a day), send now or at a time (≤ 90 days), the progress.
- **Sending**: the site published; one message a subscriber (those of its topics; a subscriber without topics gets every issue)
  into `mail_queue`, kind `nl:<key>:<n>`, priority −1, headers packed in the html (`mail.packHeaders`); `mail.isBulk` keeps
  `ACCOUNT_EMAIL_RESERVE` free on Resend's day and goes to Scaleway without waiting 48 h; flushed in bulk by `/api/track`'s hook
  (`newsletterSoon`, every 5 min an isolate, scheduled issues too) and by the progress route. Caps: `NEWSLETTER_MAX` (500)
  recipients an issue (413 `cap`), `NEWSLETTER_MONTH` (2 000) a site a month (429 `month`). An issue goes once.
- **The mail**: tables 600 px wide, the theme's colours, a phone's layout by `@media`, every link and image absolute https, a
  preheader, a plain-text part, the club's name and address, « why you get it », the unsubscribe link, « Lire cette lettre sur le
  site ».
- **Demo**: hautvernay's page « Actualités » has the block; `demoData.newsletter.issues` feeds its archive.
- **The letter that writes itself** (owner, 2026-12-01): « Préparer la lettre du mois » (the list's head, and a draft's form)
  asks for a period — by default the last full month, or since the day after the last issue sent when that was in the last full
  month or since (`letterprefill.defaultPeriod`) — and `POST …/letter/prefill { from, to }` answers, **storing nothing**, what
  `sitekit/letterprefill.js prefillLetter` makes of the site's live data read as its public blocks read it (`liveData`, member
  false: minors « Prénom N. », `settings.hidden` and anonymised runners dropped — checked again there): a title and intro, and
  `sections` [{ id, kind: podiums|records|agenda|trainings|text, title, html }] — the circuit podiums of the period by race
  (the digest's `podium`; a demo's lines without it: places 1-3), the season's records as they stand, the competitions of the
  next 6 weeks (the club's own first, nationals marked, no cancelled or social event), the coming trainings (title and day
  only) —, each link absolute (`ozimut:` through `ozlinks.js`); the period's newest public album (`album`) and the site's
  articles of the period (`posts`), and `agenda: false` (the section replaces the plain list). The builder puts them in the
  newest draft (after `confirmBox` when it holds something) or a new one; nothing is sent. An issue's `sections` are rich text
  the club rewrites, adds or removes (8 at most, `cleanHtml`), shown after the intro in the mail, its plain text and the archive.
  A private preview's builder shows the letter prepared from its reference club's public data, never stored; a demo's prefill
  (the function, from its `demoData` and posts) stores nothing either.
- Tests: `node tools/sites/t_newsletter.mjs`.

## Not in this version

Own domain names, online membership payment, the import assistant for an existing site, widgets for other sites,
packaging (free or paid). The members' collection does not talk to the federation: the officer exports and types.
