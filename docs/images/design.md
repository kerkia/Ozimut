# « Mes images » — the image library (owner, 2026-12-10)

The contract for the account's image library. Change it first, then the code.

## What it is
Each account has a **personal** library of images it places on its maps: partners' and sponsors' logos above all. There is no
club shelf (owner). Managed in **Réglages › « Mes images »** (`#/reglages?onglet=images`), a card shown only to accounts that
have Compoz, Orga or Carto on (`CREATOR_MODULES`); picked from by **Compoz's « Image »**, the **announcement's partners** and
**Carto's layout logos**.

## Built-in images
Copied into every library the first time it is read, in this order: ONF, ANS, FFCO, Ozimut (`BUILTIN` in
`functions/api/images/[[path]].js`; files `site/assets/annonce/logo-onf.jpg`, `logo-ans.jpg`, `ffco.png`,
`site/assets/imagelib/ozimut.png`). From then on they are the account's own images: one deleted stays deleted (`seeded`).

## Storage (R2 `cn-state`, no D1)
- `images/u/<uid>/index.json` — `{ v: 1, seeded, items: [{ id, name, type, w, h, mm, size, v, builtin?, created, updated }] }`, in
  the library's order. `mm` the default printed width, `v` the file's version (raised by a replace). Written with a conditional
  put (etag), retried.
- `images/u/<uid>/<id>` — the image, **PNG or JPEG only** (the browser turns WebP, GIF, BMP and SVG into PNG first; an SVG at
  600 dpi from its own width). 2 MB an image, 200 images an account, 300 uploads an hour.
- Deleted with the account (`api/account/delete.js`).

## API (`/api/images`, signed-in accounts)
`GET` list (seeds once) · `POST` add (body = the image; headers `Content-Type`, `X-Name` URI-encoded, `X-Width`, `X-Height`,
`X-Mm`) · `GET /<id>` the file (asked as `?v=<v>`, cached a year) · `PATCH /<id>` `{ name?, mm? }` · `PUT /<id>` a new file
(v + 1) · `DELETE /<id>` · `PUT /order` `{ ids }`.

## The browser (`site/assets/js/imagelib.js`)
`pick({ multiple, ok, title })` — one dialog: « Parcourir… » or files dropped (added to the library unless « Ajouter à ma
bibliothèque » is unticked), and the library's grid; resolves with the images chosen, loaded: `{ name, type, format, w, h, mm,
bytes, data (base64), lib: { id, v } | null }`. `manage(host)` — the library's own page. Texts: area `i18n/imagelib.*.js`.

## Placing
- **Compoz** (`tracer/imageplace.js`): the image is chosen first, then it follows the mouse at its default printed width
  (printed mm × print scale ÷ map scale), the wheel or + / − resize it (Ctrl + wheel zooms the map), a click places it, Escape
  gives up. Several images: one row, one height (the median), spaced 0.3 × the height. The image is **copied** into the course
  setting as an « image » special: `image: { format, data, px: [w, h], lib? }`. Its corner handles keep its proportions (from
  `px`, else the picture's own size, which an image placed before then takes). The rectangle-first way is gone.
- **The announcement** (`pages/annonceorg.js`, partners step): « Ajouter » opens the picker; files may still be dropped there.
- **Carto** (`mapper/layout.js` `logo`): the picker, one point clicked, the images as OCAD layout images in a row.

## A library image replaced
On opening a course setting, Compoz looks for its images whose `lib.v` is older than the library's and offers to update them
(`imageplace.libraryNews`): one change, each copy keeping its width, its height following the new file's proportions.
