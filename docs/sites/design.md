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
              publicData: { results: true, ranking: "members"|"public"|"off", minors: "initial"|"full" },
              hidden: ["<runner id>"…] },
  demoData?: { … }                                  // demo sites: the live blocks' data, in the shapes of schema.LIVE
}
```

Home page = the first page of `pages` (slug "" in addresses). Blocks, their fields and the live data's shapes are
`site/assets/js/sitekit/schema.js` — **the one source of truth**: a block type or field is added there first.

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
club digest `data/<cc>/clubsite/p<n>.json` written by `site_clubsite.py` — last weekends' results as organisers and the
federation publish them (public period only, anonymised runners never, minors per `publicData.minors`), palmarès from
`champs.json` / `relays.json` / `cfc.json` (club-level lines), figures (aggregates), ranking lines (served only to
signed-in members of the club unless `publicData.ranking` is "public") —, the club's maps whose rights say public
(`orgmaps`), the map analyses open to visitors, Orga events of the club. Only the keys a page's blocks need are loaded.
A runner listed in `settings.hidden` is left out of every block.

## Roles and rights (`functions/_lib/orgs.js`)

`ROLES` gains `webmaster` and `editor`; `RIGHTS` gains `site: [manager, webmaster]`, `write: [manager, webmaster, editor]`
and `entries: [manager, organiser]` (the club's entries officer). Given by invitation link as every role. An article by
an editor is `proposed` when the site's `settings.review` is true, else published.

## The members' area (`/api/clubhub/<org>/…`, R2 `clubhub/<org>/…`)

Signed-in members of the org (`can member`); officers by right. Routes (the file's header lists them exactly):
`me` (state, rights), `card` (one's own: visibility per field, SportIdent cards, emergency contact, photo ref),
`directory` (members with what each allows), `collect` (the club's race collections: create from an agenda event —
name, date, place, circuits, deadline —, list), `collect/<id>` (the entries: add for oneself, one's « Mes coureurs » or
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
  **public** data exactly as on its real site; `site.org` stays 0, so nothing org-only is read (trainings by org id, the
  members' area, Orga events: empty — that is fine).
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

## Not in this version

Own domain names, online membership payment, the import assistant for an existing site, widgets for other sites,
packaging (free or paid). The members' collection does not talk to the federation: the officer exports and types.
