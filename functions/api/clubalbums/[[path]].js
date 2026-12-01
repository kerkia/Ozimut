// /api/clubalbums/<org>/… — the club's photo albums (docs/sites/design.md « Albums »; the storage and the rules in
// functions/_lib/clubalbums.js; the pages « Mon club › Photos », site/assets/js/pages/clubalbums.js, and the members' area's
// « Photos », site/assets/sitekit/memberphotos.js). Signed-in members in force of the org (_lib/orgs.js right `member`);
// moderators by the right `albums` (manager, webmaster, photographer; administrators). A demo account reads, never writes.
//   GET    <org>                               { albums: [summaries, newest first], may: { manage, contribute }, quota?: { used,
//                                              limit } and pending: n (moderators) }
//   POST   <org>                               (albums) { title, date, place, event: { kind: "event", id } | { kind: "race", key }
//                                              | null, text, visibility: members|public, state: open|closed } -> 201 { album }
//   GET    <org>/pending                       (albums) the photos waiting: { photos: [{ album, title, photo }] }
//   GET    <org>/events                        (albums) the club's Orga events an album may be of: { events: [{ id, name, date }] }
//   GET    <org>/<album>                       { album: its card and the photos the account may see (moderators: all; others: the
//                                              published ones and their own), may: { manage, contribute } }
//   PUT    <org>/<album>                       (albums) the card's fields, { order: [sha…] }, { cover: sha|"" } -> { album }
//   DELETE <org>/<album>                       (albums) the album and every photo
//   POST   <org>/<album>/photos                a photo as the body (JPEG, WebP or PNG ≤ 12 MB, made by the browser), headers
//                                              X-Caption, X-Credit (encodeURIComponent), X-Minors: 1, X-Width, X-Height -> 201 { photo }
//                                              (pending unless the sender is a moderator; an open album, a moderator any) —
//                                              409 { error: "already", photo } for the same picture twice; 413 { error: "quota" }
//   GET    <org>/<album>/photos/<sha>[/view|/thumb]   the photo (or its copies) to those who may see it
//   PUT    <org>/<album>/photos/<sha>/view|thumb      the viewing copy (≤ 4 MB) and thumbnail (≤ 400 KB): its sender or a moderator
//   PUT    <org>/<album>/photos/<sha>       { caption, credit, minors } (its sender while pending, a moderator any), { consent },
//                                              { status: "published"|"pending" } (moderators) -> { photo }
//   DELETE <org>/<album>/photos/<sha>       a moderator (a rejection too), its sender while pending
// A club holds ALBUMS_QUOTA_MB (wrangler.toml, 2 000 MB by default): every photo and its copies.
import { allow, isAdmin, json, readBody, withUser } from "../../_lib/api.js";
import { orgById, rightsOf, rolesOf, ready as orgsReady } from "../../_lib/orgs.js";
import * as A from "../../_lib/clubalbums.js";

const no = (error, status = 400, more = {}) => json({ error, ...more }, status);
const STATUS = { "not found": 404, forbidden: 403, already: 409, busy: 503, closed: 409, "too many": 409 };
const done = (r, ok = 200) => (r?.error ? no(r.error, STATUS[r.error] || 400, r.photo ? { photo: r.photo } : {}) : json(r, ok));
const nameOf = (u) => `${u.first_name || ""} ${u.last_name || ""}`.trim() || u.display_name || "";
const hdr = (request, k, n) => { try { return decodeURIComponent(request.headers.get(k) || "").slice(0, n); } catch (e) { return ""; } };

function sniff(b) {
  if (!b || b.length < 12) return "";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "image/webp";
  return "";
}
const sha256 = async (bytes) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map((x) => x.toString(16).padStart(2, "0")).join("");

/** The asker's rights in the org: member, mod (administrators: both). Before the right `albums` exists: the managers. */
async function rightsIn(env, user, org) {
  if (isAdmin(env, user)) return { member: true, mod: true };
  const r = rightsOf(await rolesOf(env, user.id, org.id).catch(() => null));
  return { member: !!r.member, mod: !!(r.albums ?? r.manage) && !!r.member };
}

export const onRequest = withUser(async (ctx, user) => {
  const { env } = ctx;
  if (!env.BUCKET) return no("server not configured", 500);
  if (!(await orgsReady(env))) return no("not ready", 503);
  try { return await route(ctx, user); }
  catch (e) { if (/no such (table|column)/i.test(String(e?.message || e))) return no("not ready", 503); throw e; }
});

async function route({ request, env, params }, user) {
  const parts = [].concat(params.path || []).map(String).filter(Boolean);
  const method = request.method;
  const org = await orgById(env, parts.shift());
  if (!org) return no("not found", 404);
  const R = await rightsIn(env, user, org);
  if (!R.member) return no("forbidden", 403);
  const writing = method !== "GET" && method !== "HEAD";
  if (writing && user.demo_until) return no("demo", 403);
  if (writing && !(await allow(env, `albums:${user.id}`, 3000, 86400))) return no("too many", 429);
  const actor = { uid: user.id, name: nameOf(user), mod: R.mod };
  const may = { manage: R.mod, contribute: true };
  const [what, sub, sha, part] = parts;

  // ---- the club's albums
  if (!what) {
    if (method === "GET") {
      const all = (await A.listAlbums(env, org.id)).sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.updated).localeCompare(String(a.updated)));
      const out = { albums: all.map((a) => ({ ...a, pending: R.mod ? a.pending : undefined })), may };
      if (R.mod) { out.quota = { used: await A.usedBytes(env, org.id), limit: A.quota(env) }; out.pending = all.reduce((n, a) => n + a.pending, 0); }
      return json(out);
    }
    if (method === "POST") {
      if (!R.mod) return no("forbidden", 403);
      const f = A.cleanAlbum(await readBody(request));
      if (f.error) return no(f.error);
      if ((await A.listAlbums(env, org.id)).length >= A.MAX_ALBUMS) return no("too many", 409);
      const r = await A.createAlbum(env, org.id, A.newAlbum(org.id, f.fields, actor));
      return r.error ? done(r) : json({ album: A.appView(r.album, actor) }, 201);
    }
    return no("method", 405);
  }
  if (what === "pending" && !sub) {
    if (!R.mod) return no("forbidden", 403);
    const out = [];
    for (const a of (await A.listAlbums(env, org.id)).filter((x) => x.pending > 0).slice(0, 40)) {
      const d = await A.readAlbum(env, org.id, a.id);
      if (d) for (const p of A.ordered(d).filter((x) => x.status === "pending")) out.push({ album: d.id, title: d.title, photo: A.appView({ ...d, photos: { [p.sha]: p }, order: [p.sha] }, actor).photos[0] });
    }
    return json({ photos: out.slice(0, 500) });
  }
  if (what === "events" && !sub) {
    if (!R.mod) return no("forbidden", 403);
    let events = [];
    try {
      events = (await env.DB.prepare("SELECT id, name, date FROM events WHERE org_id = ? AND status = 'active' ORDER BY date DESC LIMIT 200").bind(org.id).all()).results || [];
    } catch (e) { events = []; }
    return json({ events: events.map((e) => ({ id: String(e.id), name: e.name || "", date: e.date || "" })) });
  }

  // ---- one album
  const id = what;
  if (!A.ID.test(id)) return no("not found", 404);
  const doc = await A.readAlbum(env, org.id, id);
  if (!doc) return no("not found", 404);
  if (!sub) {
    if (method === "GET") return json({ album: A.appView(doc, actor), may });
    if (!R.mod) return no("forbidden", 403);
    if (method === "PUT") {
      const b = (await readBody(request)) || {};
      const f = A.cleanAlbum(b, doc);
      if (f.error) return no(f.error);
      const r = await A.mutateAlbum(env, org.id, id, (d) => {
        Object.assign(d, f.fields);
        if ("order" in b) { const o = A.setOrder(d, b.order); if (o.error) return o; }
        if ("cover" in b) { const c = A.setCover(d, String(b.cover || "")); if (c.error) return c; }
        return {};
      });
      if (r.error) return done(r);
      return json({ album: A.appView(await A.readAlbum(env, org.id, id), actor) });
    }
    if (method === "DELETE") return json(await A.deleteAlbum(env, org.id, id));
    return no("method", 405);
  }
  if (sub !== "photos") return no("not found", 404);

  if (!sha) {
    if (method !== "POST") return no("method", 405);
    if (doc.state !== "open" && !R.mod) return no("closed", 409);
    const bytes = new Uint8Array(await request.arrayBuffer());
    if (!bytes.length || bytes.length > A.MAX_PHOTO) return no("size", 413);
    const type = sniff(bytes);
    if (!A.TYPES.includes(type)) return no("type", 415);
    const used = await A.usedBytes(env, org.id), limit = A.quota(env);
    if (used + bytes.length > limit) return no("quota", 413, { used, limit });
    const h = await sha256(bytes);
    if (doc.photos?.[h]) return no("already", 409, { photo: A.appView(doc, actor).photos.find((p) => p.sha === h) || { sha: h } });
    await env.BUCKET.put(A.photoKey(org.id, id, h), bytes, { httpMetadata: { contentType: type }, customMetadata: { by: String(user.id), at: A.nowIso() } });
    const r = await A.mutateAlbum(env, org.id, id, (d) => A.addPhoto(d, { sha: h, size: bytes.length, type,
      w: request.headers.get("X-Width"), h: request.headers.get("X-Height"), caption: hdr(request, "X-Caption", 900),
      credit: hdr(request, "X-Credit", 300), minors: request.headers.get("X-Minors") === "1" }, actor));
    if (r.error) { if (r.error !== "already") await A.dropPhotoFiles(env, org.id, id, h); return done(r); }
    return json({ photo: A.appView({ ...doc, photos: { [h]: r.photo }, order: [h] }, actor).photos[0] }, 201);
  }

  if (!A.SHA.test(sha)) return no("not found", 404);
  const p = doc.photos?.[sha];
  if (!p || !A.appVisible(p, actor)) return no("not found", 404);
  const variant = part === "view" ? "v" : part === "thumb" ? "t" : part ? null : "";
  if (variant === null) return no("not found", 404);

  if (method === "GET") {
    const o = await A.photoObject(env, org.id, id, sha, variant);
    if (!o) return no("not found", 404);
    return new Response(o.body, { headers: { "Content-Type": o.type, "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff",
      ...(o.etag ? { ETag: o.etag } : {}) } });
  }
  const mine = String(p.by) === String(user.id);
  if (method === "PUT" && variant) {
    if (!R.mod && !mine) return no("forbidden", 403);
    const bytes = new Uint8Array(await request.arrayBuffer());
    if (!bytes.length || bytes.length > (variant === "v" ? A.MAX_VIEW : A.MAX_THUMB)) return no("size", 413);
    const type = sniff(bytes);
    if (!A.TYPES.includes(type)) return no("type", 415);
    const used = await A.usedBytes(env, org.id), limit = A.quota(env);
    if (used + bytes.length > limit) return no("quota", 413, { used, limit });
    await env.BUCKET.put(A.photoKey(org.id, id, sha, variant), bytes, { httpMetadata: { contentType: type }, customMetadata: { by: String(p.by || 0), at: A.nowIso() } });
    await A.mutateAlbum(env, org.id, id, (d) => { const x = d.photos?.[sha]; if (!x) return { error: "not found" }; x[variant === "v" ? "view" : "thumb"] = true; return {}; });
    return json({ ok: true });
  }
  if (method === "PUT") {
    const b = (await readBody(request)) || {};
    const r = await A.mutateAlbum(env, org.id, id, (d) => A.editPhoto(d, sha, b, actor));
    if (r.error) return done(r);
    return json({ photo: A.appView({ ...doc, photos: { [sha]: r.photo }, order: [sha] }, actor).photos[0] });
  }
  if (method === "DELETE" && !variant) {
    const r = await A.mutateAlbum(env, org.id, id, (d) => A.removePhoto(d, sha, actor));
    if (r.error) return done(r);
    await A.dropPhotoFiles(env, org.id, id, sha);
    return json({ ok: true });
  }
  return no("method", 405);
}
