// The club's photo albums (docs/sites/design.md « Albums »; owner, 2026-12-01: « club albums that club-specific profiles can
// enrich, and which the club's web site can tap into »). Storage and rules, R2 only (no D1 migration):
//   clubalbums/<org>/<album>.json        an album: its card (title, day, place, the event it is of, text, cover, visibility
//                                        members | public, state open | closed), the order of its photos and every photo's
//                                        record (who, when, caption, credit, minors and whether their authorisation was
//                                        checked, status pending | published, size); its summary in the custom metadata so
//                                        that one list gives the club's albums and a site's albums block
//   clubalbums/<org>/<album>/<sha>       a photo as the browser made it (≤ 3 200 px, JPEG or WebP: re-encoding drops the
//                                        camera's EXIF, its GPS position among it); <sha> its SHA-256
//   clubalbums/<org>/<album>/<sha>.v     its viewing copy (≤ 2 000 px)        …/<sha>.t its thumbnail (≤ 480 px)
// Each photo object's custom metadata { by, at } (the listing that sums the quota and finds an account's photos).
//
// Who may do what (functions/_lib/orgs.js RIGHTS.albums: manager, webmaster, photographer — « moderators » here):
//   - any member in force of the club lists the albums, sees their published photos and its own pending ones, adds photos to an
//     open album (pending until a moderator publishes them; a moderator's own arrive published), changes or deletes its own
//     pending photos;
//   - a moderator creates, changes, closes and deletes albums, publishes, rejects (deletes) and changes any photo, ticks
//     « autorisation vérifiée » on a photo showing minors, sets the cover and the order.
// What a club's website shows (siteVisible): the published photos of an album, never one marked « mineurs » whose
// authorisation was not checked; a members-only album only to a signed-in member of the club; a public album to anyone.
// An account deleted: its pending photos go, its published ones stay credited « ancien membre ».

import { mutateJson, readJson } from "./clubhub.js";

export const ROOT = "clubalbums/";
export const prefix = (org) => `${ROOT}${org}/`;
export const albumKey = (org, id) => `${ROOT}${org}/${id}.json`;
export const photoKey = (org, id, sha, v = "") => `${ROOT}${org}/${id}/${sha}${v ? "." + v : ""}`;
export const ID = /^[a-z2-9]{8,16}$/;
export const SHA = /^[a-f0-9]{64}$/;
export const VARIANTS = ["", "v", "t"];
export const VISIBILITY = ["members", "public"];
export const STATES = ["open", "closed"];
export const MAX_ALBUMS = 300;
export const MAX_PHOTOS = 1000;
export const MAX_PHOTO = 12 * 1024 * 1024, MAX_VIEW = 4 * 1024 * 1024, MAX_THUMB = 400 * 1024;
export const TYPES = ["image/jpeg", "image/webp", "image/png"];
/** A club's quota in bytes (every photo and its copies): env ALBUMS_QUOTA_MB, 2 000 MB by default. */
export const quota = (env) => Math.max(1, Number(env?.ALBUMS_QUOTA_MB) || 2000) * 1024 * 1024;

const ALPHA = "abcdefghijkmnpqrstuvwxyz23456789";
export const newId = (n = 10) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => ALPHA[b % ALPHA.length]).join("");
export const nowIso = () => new Date().toISOString();
const text = (v, max) => String(v ?? "").replace(/[\u0000-\u0008\u000b-\u001f\u007f<>]/g, " ").replace(/[ \t]+/g, " ").trim().slice(0, max);
const line = (v, max) => text(v, max).replace(/\s+/g, " ").trim();
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const JSON_TYPE = { httpMetadata: { contentType: "application/json" } };

// ---- an album's card -------------------------------------------------------------------------------------------------------
/** The event an album is of: { kind: "event", id, name? } (an Orga event) or { kind: "race", key } (a race's key), else null. */
export function cleanEvent(e) {
  if (!e || typeof e !== "object") return null;
  if (e.kind === "event" && /^\d{1,12}$/.test(String(e.id || ""))) return { kind: "event", id: String(e.id), name: line(e.name, 140) };
  if (e.kind === "race" && /^[A-Za-z0-9_.:-]{1,40}$/.test(String(e.key || ""))) return { kind: "race", key: String(e.key), name: line(e.name, 140) };
  return null;
}
/** An album's fields as sent, checked over `was` (the album as it is): { fields } or { error }. */
export function cleanAlbum(b, was = null) {
  b = b && typeof b === "object" ? b : {};
  const out = {};
  const has = (k) => !was || k in b;
  if (has("title")) { out.title = line(b.title, 120); if (out.title.length < 2) return { error: "title" }; }
  if (has("date")) { out.date = DAY.test(String(b.date || "")) ? String(b.date) : ""; if (!was && !out.date) return { error: "date" }; }
  if (has("place")) out.place = line(b.place, 120);
  if (has("text")) out.text = text(b.text, 1200);
  if (has("event")) out.event = cleanEvent(b.event);
  if (has("visibility")) out.visibility = VISIBILITY.includes(b.visibility) ? b.visibility : "members";
  if (has("state")) out.state = STATES.includes(b.state) ? b.state : "open";
  return { fields: out };
}
export function newAlbum(org, fields, actor) {
  return { v: 1, id: newId(), org: Number(org), title: "", date: "", place: "", text: "", event: null, visibility: "members", state: "open",
    cover: "", order: [], photos: {}, by: actor.uid || 0, created: nowIso(), updated: nowIso(), ...fields };
}

// ---- photos ------------------------------------------------------------------------------------------------------------------
/** May the photo be shown on the club's website (whatever the album's visibility)? Published, and its minors' authorisation
 *  checked when it shows minors. */
export const siteVisible = (p) => !!p && p.status === "published" && (!p.minors || !!p.consent);
/** May the viewer see the photo in the app (Mon club, the members' area)? actor = { uid, mod }. */
export const appVisible = (p, actor) => !!p && (actor.mod || p.status === "published" || (!!actor.uid && String(p.by) === String(actor.uid)));
/** The photos in their order (those the order forgot after, by date). */
export function ordered(doc) {
  const all = Object.values(doc.photos || {});
  const pos = new Map((doc.order || []).map((s, i) => [s, i]));
  return all.sort((a, b) => (pos.has(a.sha) ? pos.get(a.sha) : 1e9) - (pos.has(b.sha) ? pos.get(b.sha) : 1e9) || String(a.at).localeCompare(String(b.at)));
}
/** The cover the site may show: the album's cover when it is visible there, else its first visible photo. */
export function siteCover(doc) {
  const c = doc.photos?.[doc.cover];
  if (siteVisible(c)) return c.sha;
  return ordered(doc).find(siteVisible)?.sha || "";
}
const photoFields = (b, mod, mine) => {
  const out = {};
  if ("caption" in b) out.caption = line(b.caption, 300);
  if ("credit" in b) out.credit = line(b.credit, 80);
  if ("minors" in b) out.minors = !!b.minors;
  if (mod && "consent" in b) out.consent = !!b.consent;
  if (!mod && !mine) return null;
  return out;
};

/**
 * A photo added: { photo } or { error: "closed" | "already" | "too many" }. p = { sha, size, type, w, h, caption, credit,
 * minors }; actor = { uid, name, mod } (a moderator's photo arrives published, and may come into a closed album).
 */
export function addPhoto(doc, p, actor) {
  if (doc.state !== "open" && !actor.mod) return { error: "closed" };
  doc.photos ||= {};
  if (doc.photos[p.sha]) return { error: "already", photo: doc.photos[p.sha] };
  if (Object.keys(doc.photos).length >= MAX_PHOTOS) return { error: "too many" };
  const photo = { sha: p.sha, by: actor.uid || 0, byName: line(actor.name, 80), at: nowIso(), size: Number(p.size) || 0,
    type: TYPES.includes(p.type) ? p.type : "image/jpeg", w: Math.max(0, Math.round(Number(p.w) || 0)), h: Math.max(0, Math.round(Number(p.h) || 0)),
    caption: line(p.caption, 300), credit: line(p.credit, 80), minors: !!p.minors, consent: false,
    status: actor.mod ? "published" : "pending", view: false, thumb: false };
  doc.photos[p.sha] = photo;
  doc.order = [...(doc.order || []).filter((s) => s !== p.sha), p.sha];
  return { photo };
}
/** A photo's caption, credit, minors (its contributor while pending, a moderator any), consent and status (a moderator). */
export function editPhoto(doc, sha, b, actor) {
  const p = doc.photos?.[sha];
  if (!p) return { error: "not found" };
  const mine = !!actor.uid && String(p.by) === String(actor.uid) && p.status === "pending";
  const f = photoFields(b || {}, actor.mod, mine);
  if (!f) return { error: "forbidden" };
  if ("status" in (b || {})) {
    if (!actor.mod) return { error: "forbidden" };
    if (!["published", "pending"].includes(b.status)) return { error: "status" };
    f.status = b.status;
  }
  if (f.minors === false) f.consent = false;              // nothing to authorise any more
  Object.assign(p, f);
  if (f.status === "published" && !p.publishedAt) { p.publishedAt = nowIso(); p.publishedBy = actor.uid || 0; }
  return { photo: p };
}
/** May the actor delete the photo (a moderator: any — a rejection too; its contributor: while it is pending)? */
export function mayDelete(doc, sha, actor) {
  const p = doc.photos?.[sha];
  if (!p) return false;
  return actor.mod || (!!actor.uid && String(p.by) === String(actor.uid) && p.status === "pending");
}
export function removePhoto(doc, sha, actor) {
  if (!doc.photos?.[sha]) return { error: "not found" };
  if (!mayDelete(doc, sha, actor)) return { error: "forbidden" };
  delete doc.photos[sha];
  doc.order = (doc.order || []).filter((s) => s !== sha);
  if (doc.cover === sha) doc.cover = "";
  return { removed: sha };
}
/** The order set (the shas it names that the album holds, then the others as they were). */
export function setOrder(doc, order) {
  if (!Array.isArray(order)) return { error: "order" };
  const have = new Set(Object.keys(doc.photos || {}));
  const seen = new Set();
  const out = [];
  for (const s of order) if (have.has(s) && !seen.has(s)) { seen.add(s); out.push(s); }
  for (const p of ordered(doc)) if (!seen.has(p.sha)) out.push(p.sha);
  doc.order = out;
  return {};
}
export function setCover(doc, sha) {
  if (sha && !doc.photos?.[sha]) return { error: "cover" };
  doc.cover = sha || "";
  return {};
}

// ---- views ---------------------------------------------------------------------------------------------------------------------
const pub = (p, actor) => ({ sha: p.sha, at: p.at, w: p.w, h: p.h, size: p.size, caption: p.caption, credit: p.credit, minors: p.minors, consent: p.consent,
  status: p.status, by: actor.mod || String(p.by) === String(actor.uid) ? p.by : undefined, byName: p.byName || "", former: !!p.former,
  mine: !!actor.uid && String(p.by) === String(actor.uid), view: !!p.view, thumb: !!p.thumb });
/** The album as the app shows it to `actor` ({ uid, mod }): the photos it may see, in order. */
export function appView(doc, actor) {
  const photos = ordered(doc).filter((p) => appVisible(p, actor)).map((p) => pub(p, actor));
  return { id: doc.id, title: doc.title, date: doc.date, place: doc.place, text: doc.text, event: doc.event, visibility: doc.visibility,
    state: doc.state, cover: doc.cover && appVisible(doc.photos[doc.cover], actor) ? doc.cover : (photos.find((p) => p.status === "published") || photos[0])?.sha || "",
    created: doc.created, updated: doc.updated, photos,
    counts: counts(doc) };
}
export function counts(doc) {
  const all = Object.values(doc.photos || {});
  return { published: all.filter((p) => p.status === "published").length, pending: all.filter((p) => p.status === "pending").length,
    site: all.filter(siteVisible).length, held: all.filter((p) => p.status === "published" && p.minors && !p.consent).length };
}
/** The album's summary kept in its object's custom metadata (R2 takes 2 KB: the text fields shortened). */
export function albumMeta(doc) {
  const c = counts(doc);
  return { id: doc.id, title: String(doc.title || "").slice(0, 120), date: doc.date || "", place: String(doc.place || "").slice(0, 80),
    vis: doc.visibility, state: doc.state, n: String(c.published), p: String(c.pending), s: String(c.site), cover: siteCover(doc),
    acover: doc.cover && doc.photos?.[doc.cover] ? doc.cover : (ordered(doc)[0]?.sha || ""), ev: doc.event ? `${doc.event.kind}:${doc.event.id || doc.event.key}` : "",
    t: doc.updated || "" };
}
/** An album summary from a listed object. */
export function summaryOf(o) {
  const c = o.customMetadata || {};
  const id = c.id || o.key.split("/").pop().replace(/\.json$/, "");
  return { id, title: c.title || "", date: c.date || "", place: c.place || "", visibility: VISIBILITY.includes(c.vis) ? c.vis : "members",
    state: STATES.includes(c.state) ? c.state : "open", published: Number(c.n) || 0, pending: Number(c.p) || 0, site: Number(c.s) || 0,
    cover: c.cover || "", appCover: c.acover || "", event: c.ev || "", updated: c.t || "" };
}

/** The albums a club's site shows: { id, title, date, place, cover (sha), count, members }, newest first; members-only ones to a
 *  member only; albums without a photo the site may show left out. */
export function siteAlbums(summaries, member) {
  return summaries.filter((a) => a.site > 0 && (a.visibility === "public" || member))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.updated).localeCompare(String(a.updated)))
    .map((a) => ({ id: a.id, title: a.title, date: a.date, place: a.place, coverSha: a.cover, count: a.site, members: a.visibility === "members" }));
}
/** One album as a site shows it (null when the visitor may not see it): the photos the site may show. */
export function siteAlbum(doc, member) {
  if (!doc || !(doc.visibility === "public" || member)) return null;
  const photos = ordered(doc).filter(siteVisible).map((p) => ({ sha: p.sha, w: p.w, h: p.h, caption: p.caption,
    credit: p.credit || (p.former ? "" : p.byName || ""), former: !!p.former && !p.credit }));
  if (!photos.length) return null;
  return { id: doc.id, title: doc.title, date: doc.date, place: doc.place, text: doc.text, event: doc.event ? { kind: doc.event.kind, name: doc.event.name || "" } : null,
    coverSha: siteCover(doc), members: doc.visibility === "members", photos };
}

// ---- R2 ----------------------------------------------------------------------------------------------------------------------
export const readAlbum = (env, org, id) => (ID.test(String(id || "")) ? readJson(env, albumKey(org, id)) : Promise.resolve(null));
/** Read-modify-write of an album (fn returns what the caller gets; { error } stops). */
export const mutateAlbum = (env, org, id, fn) => mutateJson(env, albumKey(org, id), fn, null, albumMeta);
export async function createAlbum(env, org, doc) {
  const put = await env.BUCKET.put(albumKey(org, doc.id), JSON.stringify(doc), { ...JSON_TYPE, customMetadata: albumMeta(doc), onlyIf: { etagDoesNotMatch: "*" } });
  return put ? { album: doc } : { error: "busy" };
}
async function listAll(env, pfx, max = 50000) {
  const out = [];
  let cursor;
  do {
    const r = await env.BUCKET.list({ prefix: pfx, cursor, limit: 1000, include: ["customMetadata"] });
    out.push(...r.objects);
    cursor = r.truncated ? r.cursor : undefined;
  } while (cursor && out.length < max);
  return out;
}
/** The club's albums' summaries (one list). */
export async function listAlbums(env, org) {
  const objs = await listAll(env, prefix(org));
  return objs.filter((o) => /^clubalbums\/[^/]+\/[a-z2-9]+\.json$/.test(o.key)).map(summaryOf);
}
/** The bytes the club's albums hold (every photo and its copies). */
export async function usedBytes(env, org) {
  let n = 0;
  for (const o of await listAll(env, prefix(org))) if (!o.key.endsWith(".json")) n += Number(o.size) || 0;
  return n;
}
/** A photo's object (a variant falls back to the next larger: thumbnail → view → photo). */
export async function photoObject(env, org, id, sha, v = "") {
  if (!ID.test(String(id)) || !SHA.test(String(sha)) || !VARIANTS.includes(v)) return null;
  const tries = v === "t" ? ["t", "v", ""] : v === "v" ? ["v", ""] : [""];
  for (const x of tries) {
    const o = await env.BUCKET.get(photoKey(org, id, sha, x));
    if (o) {
      const type = TYPES.includes(o.httpMetadata?.contentType) ? o.httpMetadata.contentType : "image/jpeg";
      return { body: o.body, type, etag: o.httpEtag || o.etag || "", size: o.size };
    }
  }
  return null;
}
export const dropPhotoFiles = (env, org, id, sha) => env.BUCKET.delete(VARIANTS.map((v) => photoKey(org, id, sha, v)));
export async function deleteAlbum(env, org, id) {
  const keys = (await listAll(env, `${prefix(org)}${id}/`)).map((o) => o.key);
  for (let i = 0; i < keys.length; i += 500) await env.BUCKET.delete(keys.slice(i, i + 500));
  await env.BUCKET.delete(albumKey(org, id));
  return { ok: true };
}

/**
 * The photo a club site serves at /<name>/_photo/<album>/<sha>[.v|.t]: { body, type, etag, pub } or null — only a photo the
 * site may show (published, minors authorised), of a public album, or of a members-only one to a member (pub false).
 */
export async function sitePhoto(env, org, id, sha, v, member) {
  if (!org || !ID.test(String(id)) || !SHA.test(String(sha))) return null;
  const doc = await readAlbum(env, org, id);
  if (!doc || !(doc.visibility === "public" || member)) return null;
  if (!siteVisible(doc.photos?.[sha])) return null;
  const o = await photoObject(env, org, id, sha, v);
  return o ? { ...o, pub: doc.visibility === "public" } : null;
}

// ---- for the club sites' live data (functions/_lib/sitedata.js) -----------------------------------------------------------------
export async function albumsForSite(env, org, member) {
  if (!env.BUCKET || !org) return [];
  return siteAlbums(await listAlbums(env, org), member);
}
/** { [id]: album as the site shows it } for the ids asked (8 at most). */
export async function albumsById(env, org, ids, member) {
  const out = {};
  if (!env.BUCKET || !org) return out;
  for (const id of [...new Set((ids || []).map(String))].filter((x) => ID.test(x)).slice(0, 8)) {
    try { const a = siteAlbum(await readAlbum(env, org, id), member); if (a) out[id] = a; } catch (e) { /* none */ }
  }
  return out;
}

// ---- an account deleted --------------------------------------------------------------------------------------------------------
/** In one album: the account's pending photos go (returned, for their files), its published ones stay, « ancien membre ». */
export function forgetInAlbum(doc, uid) {
  const gone = [];
  let changed = false;
  for (const p of Object.values(doc.photos || {})) {
    if (String(p.by) !== String(uid)) continue;
    if (p.status === "pending") { delete doc.photos[p.sha]; gone.push(p.sha); }
    else { p.by = 0; p.byName = ""; p.former = true; }
    changed = true;
  }
  if (gone.length) { doc.order = (doc.order || []).filter((s) => !gone.includes(s)); if (gone.includes(doc.cover)) doc.cover = ""; }
  return { changed, gone };
}
export async function forgetUser(env, uid) {
  if (!env.BUCKET || !uid) return;
  const objs = await listAll(env, ROOT);
  // albums holding the account's photos, found by the photos' own metadata
  const touched = new Set();
  for (const o of objs) {
    const m = /^clubalbums\/([^/]+)\/([a-z2-9]+)\/([a-f0-9]{64})$/.exec(o.key);
    if (m && String(o.customMetadata?.by) === String(uid)) touched.add(`${m[1]}/${m[2]}`);
  }
  for (const k of touched) {
    const [org, id] = k.split("/");
    let gone = [];
    await mutateAlbum(env, org, id, (d) => { const r = forgetInAlbum(d, uid); gone = r.gone; return r.changed ? {} : { unchanged: true }; });
    for (const sha of gone) await dropPhotoFiles(env, org, id, sha);
  }
  // its published photos' objects: no account named any more
  for (const o of objs) {
    if (String(o.customMetadata?.by) !== String(uid) || o.key.endsWith(".json")) continue;
    const obj = await env.BUCKET.get(o.key);
    if (obj) await env.BUCKET.put(o.key, await obj.arrayBuffer(), { httpMetadata: obj.httpMetadata, customMetadata: { ...obj.customMetadata, by: "0" } });
  }
  return touched.size;
}
