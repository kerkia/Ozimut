// /api/images — « Mes images » (owner, 2026-12-10): each account's library of images it places on its maps — sponsors' and
// partners' logos above all — managed in Réglages › « Mes images » and picked from by Compoz's « Image », the announcement's
// partners and Carto's layout logos. Personal only (owner: no club shelf). Contract: docs/images/design.md.
// R2 only (cn-state, binding BUCKET), no D1:
//   images/u/<user>/index.json   { v: 1, seeded, items: [{ id, name, type, w, h, mm, size, v, builtin?, created, updated }] }
//                                in the library's order; `mm` the default printed width, `v` the file's version (1, 2… on replace)
//   images/u/<user>/<id>         the image: PNG or JPEG only (the browser turns WebP, GIF, BMP and SVG into PNG before sending)
// The four built-in logos (ONF, ANS, FFCO, Ozimut: BUILTIN) are copied into an account's library the first time it is read
// (`seeded`): from then on they are the account's own images, so one deleted stays deleted.
//
//   GET    /api/images              { items }   (seeds the built-ins once)
//   POST   /api/images              the image as the body; headers Content-Type (image/png | image/jpeg), X-Name (URI-encoded),
//                                   X-Width, X-Height (pixels, read by the browser), X-Mm (default width in mm) -> { item }
//   GET    /api/images/<id>         the image (cached: the browser asks for /api/images/<id>?v=<v>)
//   PATCH  /api/images/<id>         { name?, mm? } -> { item }
//   PUT    /api/images/<id>         a new file for it (same headers as POST; its name kept unless X-Name) -> { item } (v + 1)
//   DELETE /api/images/<id>         -> { ok }
//   PUT    /api/images/order        { ids } -> { items }
// The account's deletion removes them all (api/account/delete.js).

import { allow, currentUser, json, nowIso } from "../../_lib/api.js";
import { randomBytes } from "../../_lib/crypto.js";

const MAX_BYTES = 2 * 1024 * 1024;
const MAX_COUNT = 200;
const TYPES = ["image/png", "image/jpeg"];
const ALPHA = "abcdefghijkmnpqrstuvwxyz23456789";
const newId = () => Array.from(randomBytes(12), (b) => ALPHA[b % 32]).join("");
const ID = /^[a-z2-9]{8,40}$/;
const clean = (s, n) => String(s ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);
const mmOf = (v, d = 25) => { const x = Number(v); return Number.isFinite(x) && x >= 2 && x <= 400 ? Math.round(x * 10) / 10 : d; };
const px = (v) => { const x = Math.round(Number(v)); return Number.isFinite(x) && x > 0 && x <= 20000 ? x : null; };

/** The logos every library starts with, in this order (files served by the site itself). */
export const BUILTIN = [
  { key: "onf", name: "ONF — Office national des forêts", file: "/assets/annonce/logo-onf.jpg", type: "image/jpeg", w: 736, h: 277, mm: 30 },
  { key: "ans", name: "Agence nationale du sport", file: "/assets/annonce/logo-ans.jpg", type: "image/jpeg", w: 354, h: 167, mm: 25 },
  { key: "ffco", name: "FFCO", file: "/assets/annonce/ffco.png", type: "image/png", w: 272, h: 218, mm: 20 },
  { key: "ozimut", name: "Ozimut", file: "/assets/imagelib/ozimut.png", type: "image/png", w: 452, h: 128, mm: 30 },
];

const iKey = (uid) => `images/u/${uid}/index.json`;
const fKey = (uid, id) => `images/u/${uid}/${id}`;

async function readIndex(env, uid) {
  const o = await env.BUCKET.get(iKey(uid));
  if (!o) return { idx: { v: 1, seeded: false, items: [] }, etag: null };
  try { return { idx: JSON.parse(await o.text()), etag: o.etag }; } catch (e) { return { idx: { v: 1, seeded: true, items: [] }, etag: o.etag }; }
}
/** Changes the index with `fn(idx)` and writes it only if nobody wrote it meanwhile (two tabs at once), up to 8 tries. */
async function mutate(env, uid, fn) {
  for (let i = 0; i < 8; i++) {
    const { idx, etag } = await readIndex(env, uid);
    const out = await fn(idx);
    if (out === false) return idx;
    const put = await env.BUCKET.put(iKey(uid), JSON.stringify(idx), {
      httpMetadata: { contentType: "application/json" }, onlyIf: etag ? { etagMatches: etag } : { etagDoesNotMatch: "*" } });
    if (put) return idx;
  }
  throw new Error("busy");
}
/** The built-ins copied in, once. */
async function seed(env, request, uid) {
  const files = [];
  for (const b of BUILTIN) {
    try {
      const res = await env.ASSETS.fetch(new URL(b.file, request.url));
      if (res.ok) files.push({ b, buf: await res.arrayBuffer() });
    } catch (e) { /* a file missing: left out */ }
  }
  const now = nowIso(), add = [];
  for (const { b, buf } of files) {
    const id = newId();
    await env.BUCKET.put(fKey(uid, id), buf, { httpMetadata: { contentType: b.type } });
    add.push({ id, name: b.name, type: b.type, w: b.w, h: b.h, mm: b.mm, size: buf.byteLength, v: 1, builtin: b.key, created: now, updated: now });
  }
  let used = false;
  const idx = await mutate(env, uid, (x) => {
    if (x.seeded) return false;
    x.items = [...add, ...(x.items || [])];
    x.seeded = used = true;
  });
  if (!used && add.length) await env.BUCKET.delete(add.map((a) => fKey(uid, a.id)));   // another request seeded first
  return idx;
}

async function bodyBytes(request) {
  const len = Number(request.headers.get("Content-Length") || 0);
  if (len > MAX_BYTES) return null;
  const buf = await request.arrayBuffer();
  return buf.byteLength > MAX_BYTES || !buf.byteLength ? null : buf;
}
/** PNG or JPEG, by their first bytes (the Content-Type alone is the browser's word). */
function sniff(buf) {
  const b = new Uint8Array(buf, 0, Math.min(8, buf.byteLength));
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b[0] === 0xff && b[1] === 0xd8) return "image/jpeg";
  return null;
}
const nameHeader = (request) => { try { return clean(decodeURIComponent(request.headers.get("X-Name") || ""), 120); } catch (e) { return ""; } };

export async function onRequest(ctx) {
  const { request, env, params } = ctx;
  if (!env.BUCKET) return json({ error: "server not configured" }, 500);
  const user = await currentUser(request, env);
  if (!user) return json({ error: "login required" }, 401);
  const uid = user.id, method = request.method;
  const parts = [].concat(params.path || []).map(String);
  const nostore = { "Cache-Control": "private, no-store" };
  try {
    if (!parts.length) {
      if (method === "GET") {
        let { idx } = await readIndex(env, uid);
        if (!idx.seeded) idx = await seed(env, request, uid);
        return json({ items: idx.items || [] }, 200, nostore);
      }
      if (method !== "POST") return json({ error: "method" }, 405);
      if (!(await allow(env, `images:${uid}`, 300, 3600))) return json({ error: "rate" }, 429);
      const buf = await bodyBytes(request);
      if (!buf) return json({ error: "size" }, 413);
      const type = sniff(buf);
      if (!type) return json({ error: "type" }, 415);
      const w = px(request.headers.get("X-Width")), h = px(request.headers.get("X-Height"));
      if (!w || !h) return json({ error: "size" }, 400);
      const id = newId(), now = nowIso();
      const item = { id, name: nameHeader(request) || "image", type, w, h, mm: mmOf(request.headers.get("X-Mm")), size: buf.byteLength, v: 1, created: now, updated: now };
      let full = false;
      await mutate(env, uid, (idx) => { if ((idx.items || []).length >= MAX_COUNT) { full = true; return false; } idx.seeded = true; idx.items = [...(idx.items || []), item]; });
      if (full) return json({ error: "full" }, 409);
      await env.BUCKET.put(fKey(uid, id), buf, { httpMetadata: { contentType: type } });
      return json({ item });
    }
    if (parts[0] === "order" && parts.length === 1) {
      if (method !== "PUT") return json({ error: "method" }, 405);
      let body = null;
      try { body = await request.json(); } catch (e) { /* below */ }
      const ids = Array.isArray(body?.ids) ? body.ids.map(String) : null;
      if (!ids) return json({ error: "ids" }, 400);
      const idx = await mutate(env, uid, (x) => {
        const at = new Map(ids.map((id, i) => [id, i]));
        x.items = [...(x.items || [])].sort((a, b) => (at.get(a.id) ?? 1e9) - (at.get(b.id) ?? 1e9));
      });
      return json({ items: idx.items });
    }
    const id = parts[0];
    if (!ID.test(id) || parts.length > 1) return json({ error: "not found" }, 404);
    if (method === "GET") {
      const obj = await env.BUCKET.get(fKey(uid, id));
      if (!obj) return json({ error: "not found" }, 404);
      return new Response(obj.body, { headers: { "Content-Type": obj.httpMetadata?.contentType || "application/octet-stream",
        "Cache-Control": "private, max-age=31536000, immutable" } });   // the browser asks with ?v=: a new file, a new address
    }
    const { idx } = await readIndex(env, uid);
    if (!(idx.items || []).some((x) => x.id === id)) return json({ error: "not found" }, 404);
    if (method === "PATCH") {
      let body = null;
      try { body = await request.json(); } catch (e) { /* below */ }
      if (!body || typeof body !== "object") return json({ error: "body" }, 400);
      let item = null;
      await mutate(env, uid, (x) => {
        item = (x.items || []).find((i) => i.id === id);
        if (!item) return false;
        if (body.name != null) item.name = clean(body.name, 120) || item.name;
        if (body.mm != null) item.mm = mmOf(body.mm, item.mm);
        item.updated = nowIso();
      });
      return item ? json({ item }) : json({ error: "not found" }, 404);
    }
    if (method === "PUT") {
      if (!(await allow(env, `images:${uid}`, 300, 3600))) return json({ error: "rate" }, 429);
      const buf = await bodyBytes(request);
      if (!buf) return json({ error: "size" }, 413);
      const type = sniff(buf);
      if (!type) return json({ error: "type" }, 415);
      const w = px(request.headers.get("X-Width")), h = px(request.headers.get("X-Height"));
      if (!w || !h) return json({ error: "size" }, 400);
      await env.BUCKET.put(fKey(uid, id), buf, { httpMetadata: { contentType: type } });
      let item = null;
      const name = nameHeader(request);
      await mutate(env, uid, (x) => {
        item = (x.items || []).find((i) => i.id === id);
        if (!item) return false;
        Object.assign(item, { type, w, h, size: buf.byteLength, v: (item.v || 1) + 1, updated: nowIso() });
        if (name) item.name = name;
        delete item.builtin;
      });
      return json({ item });
    }
    if (method === "DELETE") {
      await mutate(env, uid, (x) => { x.items = (x.items || []).filter((i) => i.id !== id); });
      await env.BUCKET.delete(fKey(uid, id));
      return json({ ok: true });
    }
    return json({ error: "method" }, 405);
  } catch (e) {
    return json({ error: e.message === "busy" ? "busy" : "server" }, e.message === "busy" ? 409 : 500);
  }
}
