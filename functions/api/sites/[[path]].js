// /api/sites — the builder of the clubs' websites (docs/sites/design.md; storage and rules in functions/_lib/sites.js; the page
// « Mon club › Site web », site/assets/js/pages/clubsite.js). Signed-in accounts (the login gate), and among them only those
// sitesAllowed lets in (the administrators while SITES_OPEN is not "1": 403 { error: "forbidden" } otherwise); then the org's
// right: « site » (manager, webmaster), « write » (manager, webmaster, editor). Every write: refused to a demo account
// (403 { error: "demo" }), 3 000 a day an account (429 { error: "too many" }). Before migration 0030: 503 { error: "not ready" }.
// A key is an org's id « 42 » or « 42~3jours » (an event sub-site); a demo site's (« demo-… ») is refused: 403 { error: "demo site" }.
//
//   GET    /api/sites                           -> { open, admin, orgs: [{ org: { id, name, kind, cc, code }, rights: { site, write },
//                                                  sites: [meta] }] } — the orgs where the account may build or write
//   POST   /api/sites                           { org, model: club|small|committee|event, name?, texts? } -> 201 { key, meta,
//                                                  draft: { rev, at, doc } }; texts: { name, short, tagline, lang, theme?,
//                                                  pages: { <page model>: { title, slug, description } }, blocks: { <type>: { <field>:
//                                                  value } } } (the builder's words: no text lives here). Without `name` one is
//                                                  proposed (the org's trainings' name, else its own). 409 { error: "exists", key }
//                                                  | "taken"; 422 { error: "invalid" | "reserved" }
//   GET    /api/sites/name?check=<name>[&key=]  -> { name, ok, error?: "invalid"|"reserved"|"taken" }
//   GET    /api/sites/all                       administrators: -> { sites: [meta summary] }
//   POST   /api/sites/contact                   PUBLIC (no session): { site: "<name>"|"<name>/<sub>", subject, name, mail, message,
//                                                  token (Turnstile) } -> { ok } | 429 { error: "rate" } | 403 { error: "turnstile"
//                                                  | "closed" } | 422 { error: "fields" } | 404 | 503 { error: "unavailable" };
//                                                  mailed to the org's members holding the role the subject routes to (the contact
//                                                  blocks' subjects; managers by default), reply-to the sender; a demo answers ok
//   GET    /api/sites/<key>                     write: -> { meta, url, rights: { site, write }, draft: { rev, at, by, doc },
//                                                  versions: [{ n, at, by, name, note, size }], team: [{ uid, name, roles }],
//                                                  quota: { used, limit } }
//                                                  + pub: the published document (null before a publication)
//   GET    /api/sites/<key>/sample              write: -> { data } — the live blocks' data of this club for the builder's preview
//                                                  (functions/_lib/sitedata.js, as a member of the club sees it)
//   DELETE /api/sites/<key>                     site: the site, its names, uploads, articles (a main site: its sub-sites too)
//   PUT    /api/sites/<key>/draft               site: { doc, base } -> { rev, at, problems } | 409 { error: "conflict", rev, at,
//                                                  by } | 422 { error: "invalid", problems }; body 2 MB at most
//   POST   /api/sites/<key>/publish             site: { note } -> { meta, version } | 422 { error: "invalid", problems: [{ where,
//                                                  what }] } | 403 { error: "suspended" }
//   POST   /api/sites/<key>/unpublish           site: -> { meta }
//   GET    /api/sites/<key>/versions            site: -> { versions }
//   POST   /api/sites/<key>/restore             site: { v } -> { rev, at, doc } (the version as the draft, not published)
//   POST   /api/sites/<key>/name                site: { name } -> { meta } (the old name answers 301); a sub-site: 400 « sub »
//   POST   /api/sites/<key>/img                 write: the image's bytes, then its thumbnail's (`X-Thumb-Length`: how many of the
//                                                  body's last bytes are the thumbnail; 0 or none: no thumbnail); headers X-Width,
//                                                  X-Height, X-Alt, X-Credit (URI-encoded), X-Minors "1" -> 201 { img: { sha, ref:
//                                                  "img:<sha>", url, size, type, w, h, alt, credit, minors, at, by, thumb } } (200
//                                                  with existed: true for a picture already there); 415 « type » (JPEG, PNG, WebP,
//                                                  GIF only — never SVG), 413 « size » (8 MB; thumbnail 600 KB), 413 { error: "quota",
//                                                  used, limit }
//   GET    /api/sites/<key>/media               write: -> { images: [img], quota: { used, limit } }
//   PATCH  /api/sites/<key>/img/<sha>           write: { alt?, credit?, minors? } -> { img }
//   DELETE /api/sites/<key>/img/<sha>           site: -> { ok } | 409 { error: "in use" } (the published site or article shows it)
//   GET    /api/sites/<key>/posts               write: -> { posts: [summary { id, slug, title, summary, state, at, author, cover,
//                                                  cats, pinned, by, updated, mine }] } (an editor: the published and its own)
//   POST   /api/sites/<key>/posts               write: { title, summary, html, cover, cats, slug?, author?, pinned?, at?, tr? }
//                                                  -> 201 { post } (a draft)
//   GET    /api/sites/<key>/posts/<id>          write: -> { post } (whole, html included)
//   PUT    /api/sites/<key>/posts/<id>          site, or its author: the same fields -> { post }; an editor's published article
//                                                  under review: 403 { error: "review" }
//   DELETE /api/sites/<key>/posts/<id>          site, or its author (not a published one under review)
//   POST   /api/sites/<key>/posts/<id>/publish  site: published; an editor: « proposed » when the site's settings.review, else
//                                                  published -> { post }
//   POST   /api/sites/<key>/posts/<id>/unpublish   site, or its author -> { post } (a draft)
//   POST   /api/sites/<key>/posts/<id>/propose  its author (write) -> { post } (proposed)
//   GET    /api/sites/<key>/stats?months=3      site: -> { months: { "<yyyy-mm>": { days: { DD: { <page>: n } }, refs: { host: n } } } }
//   GET    /api/sites/<key>/log                 site: -> { log: [{ at, by, name, what, note?, ref? }] } (the latest first)
//   POST   /api/sites/<key>/sub                 site (main key): { name, model, texts? } -> 201 { key, meta, draft } — an event
//                                                  sub-site at /<site name>/<name>; 409 « taken » (a page or sub-site of that name)
//   POST   /api/sites/<key>/suspend             administrators: { on: true|false, note? } -> { meta }
// The same routes take a sub-site's key.
//
// Private previews (docs/sites/design.md « Private previews »; administrators only, 403 otherwise): a site of no org, key
// « pv-<10 base36> », at a secret address « <name>-<8 base36> », served to anyone who has it (noindex, no referrer).
//   GET    /api/sites/previews                  -> { previews: [meta + url] } (the newest first)
//   POST   /api/sites/previews                  { name, ref?: "7707"|"77"…, model?, texts? } -> 201 { key, meta, url, draft }; ref is
//                                                  the association whose public data the live blocks show (doc.identity.org)
//   POST   /api/sites/<pv-key>/relink           -> { meta, url } — a new secret address; the old one answers 404 from now on
// Every per-key route above takes a « pv-… » key too (draft, img, media, posts, publish, unpublish, versions, restore, log,
// stats, DELETE…), for administrators; « name » and « sub » answer 400 { error: "preview" }. GET /api/sites/all gives the
// previews apart: { sites, previews }.
//
// The newsletter (docs/sites/design.md « Newsletter »; functions/_lib/newsletter.js, whose header lists the routes):
//   POST   /api/sites/subscribe                 PUBLIC: { site, mail, topics, lang, token } (double opt-in) or { site, account: true }
//                                                  (a signed-in member of the club) -> { ok, … }
//   POST   /api/sites/unsubscribe               PUBLIC: RFC 8058's one-click (?site=&t=), the archive page's button (303), JSON
//   *      /api/sites/<key>/letter[/…]          site: the subscribers, the issues (write, test, send or schedule, progress)

import { allow, clientIp, isAdmin, json, readBody, userLang, validEmail, cleanEmail, currentUser } from "../../_lib/api.js";
import * as NL from "../../_lib/newsletter.js";
import { notReady, orgById, orgsOf, ready, rightsOf, roleSet, inForce } from "../../_lib/orgs.js";
import { turnstileOk } from "../../_lib/turnstile.js";
import { sendNow } from "../../_lib/mail.js";
import * as S from "../../_lib/sites.js";
import { liveData } from "../../_lib/sitedata.js";
import { BLOCKS } from "../../../site/assets/js/sitekit/schema.js";

const STATUS = { "not found": 404, conflict: 409, taken: 409, exists: 409, "in use": 409, "too many": 409, invalid: 422, reserved: 422,
  name: 422, quota: 413, size: 413, type: 415, suspended: 403, busy: 503, "no draft": 404, sub: 400, model: 400, org: 400, "no parent": 404, review: 403,
  preview: 400 };
const fail = (r) => json(r, STATUS[r.error] || 400);
const hdr = (request, name, n = 300) => { const v = request.headers.get(name) || ""; try { return decodeURIComponent(v).slice(0, n); } catch (e) { return v.slice(0, n); } };

export async function onRequest(ctx) {
  const { request, env, params } = ctx;
  const parts = [].concat(params.path || []).map(String).filter(Boolean);
  if (!env.BUCKET || !env.DB) return json({ error: "server not configured" }, 500);
  if (parts[0] === "contact" && parts.length === 1) return request.method === "POST" ? contact(ctx) : json({ error: "method" }, 405);
  if (parts[0] === "subscribe" && parts.length === 1) return request.method === "POST" ? NL.subscribeRoute(ctx) : json({ error: "method" }, 405);
  if (parts[0] === "unsubscribe" && parts.length === 1) return request.method === "POST" ? NL.unsubscribeRoute(ctx) : json({ error: "method" }, 405);
  const user = await currentUser(request, env);
  if (!user) return json({ error: "login required" }, 401);
  if (!S.sitesAllowed(env, user)) return json({ error: "forbidden" }, 403);
  if (!(await ready(env))) return json({ error: "not ready" }, 503);
  try { return await route(ctx, user, parts); }
  catch (e) { if (notReady(e)) return json({ error: "not ready" }, 503); throw e; }
}

async function route({ request, env, waitUntil }, user, parts) {
  const method = request.method, url = new URL(request.url), origin = url.origin;
  const admin = isAdmin(env, user);
  if (method !== "GET" && method !== "HEAD") {
    if (user.demo_until) return json({ error: "demo" }, 403);
    if (!(await allow(env, `sites:${user.id}`, 3000, 86400))) return json({ error: "too many" }, 429);
  }

  if (!parts.length) {
    if (method === "GET") return json(await listMine(env, user, admin));
    if (method === "POST") {
      const b = await readBody(request);
      const org = await orgById(env, b?.org);
      if (!org) return json({ error: "org" }, 400);
      if (!(await S.canSite(env, user, org.id, "site"))) return json({ error: "forbidden" }, 403);
      const r = await S.createSite(env, origin, { org: org.id, orgName: org.name, orgCode: org.cc === "FR" && org.kind === "club" ? org.code : "",
        model: String(b?.model || ""), name: String(b?.name || ""), texts: b?.texts || {}, user });
      return r.error ? fail(r) : json({ key: r.meta.key, meta: r.meta, draft: r.draft }, 201);
    }
    return json({ error: "method" }, 405);
  }
  if (parts[0] === "name" && parts.length === 1 && method === "GET") {
    const name = String(url.searchParams.get("check") || "").trim().toLowerCase(), key = String(url.searchParams.get("key") || "");
    const st = await S.nameState(env, origin, name, { key: S.KEY.test(key) ? key : "" });
    return json({ name, ok: !st, ...(st ? { error: st } : {}) });
  }
  if (parts[0] === "all" && parts.length === 1 && method === "GET") {
    if (!admin) return json({ error: "forbidden" }, 403);
    const all = await S.allSites(env);
    return json({ sites: all.filter((x) => !x.preview), previews: all.filter((x) => x.preview).map((x) => ({ ...x, url: `/${x.slug}` })) });
  }
  if (parts[0] === "previews" && parts.length === 1) {
    if (!admin) return json({ error: "forbidden" }, 403);
    if (method === "GET") return json({ previews: (await S.allPreviews(env)).map((m) => ({ ...m, url: `/${m.slug}` })) });
    if (method === "POST") {
      const b = await readBody(request);
      const r = await S.createPreview(env, origin, { name: String(b?.name || ""), ref: String(b?.ref || ""), model: String(b?.model || ""),
        texts: b?.texts && typeof b.texts === "object" ? b.texts : {}, user });
      return r.error ? fail(r) : json({ key: r.meta.key, meta: r.meta, url: `/${r.meta.slug}`, draft: r.draft }, 201);
    }
    return json({ error: "method" }, 405);
  }

  const key = parts[0];
  if (S.DEMO_KEY.test(key)) return json({ error: "demo site" }, 403);
  const pv = S.isPreviewKey(key);
  if (!S.KEY.test(key) && !pv) return json({ error: "not found" }, 404);
  const org = pv ? 0 : S.orgOfKey(key);
  const R = { site: await S.canSite(env, user, pv ? key : org, "site"), write: await S.canSite(env, user, pv ? key : org, "write") };
  R.write = R.write || R.site;
  if (!R.write) return json({ error: "forbidden" }, 403);
  const need = (right) => (R[right] ? null : json({ error: "forbidden" }, 403));
  const meta = await S.loadMeta(env, key);
  const what = parts[1] || "", rest = parts.slice(2);
  if (!meta) return json({ error: "not found" }, 404);
  const base = meta.sub ? `/${(await S.loadMeta(env, String(org)))?.slug || ""}/${meta.sub}` : `/${meta.slug}`;
  const withUrl = (img) => ({ ...img, url: `${base}/_img/${img.sha}` });

  if (!what) {
    if (method === "GET") {
      const draft = await S.loadDraft(env, key);
      const pub = meta.pubRev ? await S.loadPub(env, key).catch(() => null) : null;
      return json({ meta, url: base, rights: R, draft, pub, versions: R.site ? await S.versions(env, key) : [],
        team: pv ? [] : await team(env, org), quota: { used: await S.usedBytes(env, key), limit: S.quota(env) } });
    }
    if (method === "DELETE") return need("site") || json(await S.deleteSite(env, key));
    return json({ error: "method" }, 405);
  }

  switch (what) {
    case "sample": {
      // the builder's preview: the live blocks' data of this club as a signed-in member of it would see them
      if (method !== "GET") break;
      const draft = await S.loadDraft(env, key);
      const doc = draft?.doc;
      if (!doc) return json({ data: {} });
      const need = new Set();
      for (const p of doc.pages || []) for (const b of p.blocks || []) { const k = BLOCKS[b.type]?.data; if (k) need.add(k); }
      // a preview: the association's public data only (no org, nobody a member)
      try { return json({ data: (await liveData(env, doc, need, pv ? null : user, { org, key, member: !pv, origin })) || {} }); }
      catch (e) { return json({ data: {} }); }
    }
    case "draft": {
      if (method !== "PUT") break;
      const deny = need("site"); if (deny) return deny;
      if (Number(request.headers.get("Content-Length") || 0) > 2 * 1024 * 1024) return json({ error: "size" }, 413);
      const b = await readBody(request);
      const r = await S.saveDraft(env, key, b?.doc, b?.base, user);
      return r.error ? fail(r) : json(r);
    }
    case "publish": {
      if (method !== "POST") break;
      const deny = need("site"); if (deny) return deny;
      const b = await readBody(request);
      const r = await S.publish(env, key, user, String(b?.note || ""));
      return r.error ? fail(r) : json(r);
    }
    case "unpublish": {
      if (method !== "POST") break;
      const deny = need("site"); if (deny) return deny;
      const r = await S.unpublish(env, key, user);
      return r.error ? fail(r) : json({ meta: r });
    }
    case "versions": {
      if (method !== "GET") break;
      return need("site") || json({ versions: await S.versions(env, key) });
    }
    case "restore": {
      if (method !== "POST") break;
      const deny = need("site"); if (deny) return deny;
      const r = await S.restore(env, key, (await readBody(request))?.v, user);
      return r.error ? fail(r) : json(r);
    }
    case "name": {
      if (method !== "POST") break;
      const deny = need("site"); if (deny) return deny;
      if (pv) return json({ error: "preview" }, 400);
      const r = await S.rename(env, origin, key, (await readBody(request))?.name, user);
      return r.error ? fail(r) : json({ meta: r });
    }
    case "img": {
      if (method === "POST" && !rest.length) return upload(request, env, key, withUrl, user);
      const sha = rest[0];
      if (!S.SHA.test(String(sha || "")) || rest.length !== 1) return json({ error: "not found" }, 404);
      if (method === "PATCH") {
        const b = await readBody(request) || {};
        const r = await S.patchImage(env, key, sha, { alt: b.alt, credit: b.credit, minors: b.minors === undefined ? undefined : !!b.minors });
        return r.error ? fail(r) : json({ img: withUrl(r.img) });
      }
      if (method === "DELETE") {
        const deny = need("site"); if (deny) return deny;
        const r = await S.deleteImage(env, key, sha);
        return r.error ? fail(r) : json(r);
      }
      break;
    }
    case "media": {
      if (method !== "GET") break;
      return json({ images: (await S.media(env, key)).map(withUrl), quota: { used: await S.usedBytes(env, key), limit: S.quota(env) } });
    }
    case "posts": return posts(request, env, key, meta, user, R, rest);
    case "letter": return NL.letterRoute({ request, env, waitUntil }, { key, meta, user, R, rest, base });   // the newsletter (_lib/newsletter.js)
    case "stats": {
      if (method !== "GET") break;
      return need("site") || json({ months: await S.readStats(env, key, Number(url.searchParams.get("months")) || 3) });
    }
    case "log": {
      if (method !== "GET") break;
      return need("site") || json({ log: await S.readLog(env, key) });
    }
    case "sub": {
      if (method !== "POST") break;
      const deny = need("site"); if (deny) return deny;
      if (meta.sub) return json({ error: "sub" }, 400);
      if (pv) return json({ error: "preview" }, 400);
      const b = await readBody(request);
      const o = await orgById(env, org);
      const r = await S.createSite(env, origin, { org, orgName: String(b?.texts?.name || o?.name || ""), sub: String(b?.name || ""),
        model: String(b?.model || "event"), texts: b?.texts || {}, user });
      return r.error ? fail(r) : json({ key: r.meta.key, meta: r.meta, draft: r.draft }, 201);
    }
    case "relink": {
      if (method !== "POST") break;
      if (!pv) return json({ error: "not found" }, 404);
      const deny = need("site"); if (deny) return deny;
      const r = await S.relinkPreview(env, origin, key, user);
      return r.error ? fail(r) : json({ meta: r, url: `/${r.slug}` });
    }
    case "suspend": {
      if (method !== "POST") break;
      if (!admin) return json({ error: "forbidden" }, 403);
      const b = await readBody(request);
      const r = await S.suspend(env, key, !!b?.on, user, String(b?.note || ""));
      return r.error ? fail(r) : json({ meta: r });
    }
    default: return json({ error: "not found" }, 404);
  }
  return json({ error: "method" }, 405);
}


async function listMine(env, user, admin) {
  const out = [];
  for (const m of await orgsOf(env, user.id)) {
    if (!inForce(m) && !admin) continue;
    const r = rightsOf(m);
    const rights = { site: admin || !!r.site, write: admin || !!r.write || !!r.site };
    if (!rights.write) continue;
    const sites = await S.orgSites(env, m.org.id);
    for (const s of sites) s.url = s.sub ? `/${sites[0]?.slug || ""}/${s.sub}` : `/${s.slug}`;
    out.push({ org: { id: m.org.id, name: m.org.name, kind: m.org.kind, cc: m.org.cc, code: m.org.code }, rights, sites });
  }
  return { open: env.SITES_OPEN === "1", admin, orgs: out };
}

/** Who may build or write: the org's members holding manager, webmaster or editor. */
async function team(env, org) {
  try {
    const { results } = await env.DB.prepare(`SELECT m.user_id, m.roles, m.state, m.until, u.display_name, u.first_name, u.last_name
      FROM org_members m JOIN users u ON u.id = m.user_id WHERE m.org_id = ? AND m.state = 'ok'`).bind(Number(org)).all();
    return (results || []).filter((m) => inForce(m)).map((m) => ({ uid: m.user_id, name: m.display_name || `${m.first_name || ""} ${m.last_name || ""}`.trim(),
      roles: [...roleSet(m.roles)].filter((x) => ["manager", "webmaster", "editor"].includes(x)) })).filter((m) => m.roles.length);
  } catch (e) { return []; }
}

async function upload(request, env, key, withUrl, user) {
  const len = Number(request.headers.get("Content-Length") || 0);
  if (len > S.MAX_IMG + S.MAX_THUMB) return json({ error: "size" }, 413);
  const buf = new Uint8Array(await request.arrayBuffer());
  if (buf.length > S.MAX_IMG + S.MAX_THUMB) return json({ error: "size" }, 413);
  const tl = Math.max(0, Math.floor(Number(request.headers.get("X-Thumb-Length")) || 0));
  if (tl >= buf.length) return json({ error: "size" }, 413);
  const r = await S.putImage(env, key, user, buf.subarray(0, buf.length - tl), {
    w: request.headers.get("X-Width"), h: request.headers.get("X-Height"), alt: hdr(request, "X-Alt"), credit: hdr(request, "X-Credit"),
    minors: request.headers.get("X-Minors") === "1", thumb: tl ? buf.subarray(buf.length - tl) : null,
  });
  if (r.error) return fail(r);
  return json({ img: withUrl(r.img), ...(r.existed ? { existed: true } : {}) }, r.existed ? 200 : 201);
}

async function posts(request, env, key, meta, user, R, rest) {
  const method = request.method, id = rest[0], act = rest[1] || "";
  if (!id) {
    if (method === "GET") {
      const list = (await S.listPosts(env, key)).filter((p) => R.site || p.state === "published" || p.by === user.id).map((p) => ({ ...p, mine: p.by === user.id }));
      return json({ posts: list });
    }
    if (method === "POST") { const r = await S.createPost(env, key, user, await readBody(request)); return r.error ? fail(r) : json(r, 201); }
    return json({ error: "method" }, 405);
  }
  if (!S.POST_ID.test(id) || rest.length > 2) return json({ error: "not found" }, 404);
  const cur = await S.getPost(env, key, id);
  if (!cur) return json({ error: "not found" }, 404);
  const own = cur.by === user.id;
  const review = !!(await S.loadDraft(env, key))?.doc?.settings?.review;
  const locked = !R.site && review && cur.state === "published";    // an editor's published article, under review
  if (!act) {
    if (method === "GET") return R.site || own || cur.state === "published" ? json({ post: cur }) : json({ error: "forbidden" }, 403);
    if (!(R.site || own)) return json({ error: "forbidden" }, 403);
    if (locked) return json({ error: "review" }, 403);
    if (method === "PUT") {
      const b = await readBody(request);
      const r = await S.updatePost(env, key, id, (p) => { Object.assign(p, S.cleanPost(b, {})); if (b && "at" in b) p.atFixed = true; });
      return r.error ? fail(r) : json(r);
    }
    if (method === "DELETE") { const r = await S.deletePost(env, key, id); if (!r.error) await S.appendLog(env, key, user, "post-delete", { ref: cur.slug }); return r.error ? fail(r) : json(r); }
    return json({ error: "method" }, 405);
  }
  if (method !== "POST") return json({ error: "method" }, 405);
  const set = async (state, what) => {
    const r = await S.updatePost(env, key, id, (p) => {
      if (state === "published" && p.state !== "published" && !p.atFixed) p.at = new Date().toISOString();
      p.state = state;
    });
    if (!r.error) await S.appendLog(env, key, user, what, { ref: cur.slug });
    return r.error ? fail(r) : json(r);
  };
  if (act === "publish") {
    if (!(R.site || own)) return json({ error: "forbidden" }, 403);
    return set(R.site || !review ? "published" : "proposed", R.site || !review ? "post-publish" : "post-propose");
  }
  if (act === "unpublish") {
    if (!(R.site || own)) return json({ error: "forbidden" }, 403);
    if (locked) return json({ error: "review" }, 403);
    return set("draft", "post-unpublish");
  }
  if (act === "propose") {
    if (!own && !R.site) return json({ error: "forbidden" }, 403);
    if (cur.state === "published") return json({ post: cur });
    return set("proposed", "post-propose");
  }
  return json({ error: "not found" }, 404);
}

// ---- the public contact form ------------------------------------------------------------------------------------------------------
async function contact({ request, env }) {
  const ip = clientIp(request);
  if (!(await allow(env, `sitecontact:${ip}`, 5, 3600))) return json({ error: "rate" }, 429);
  const b = await readBody(request);
  if (!(await turnstileOk(env, b?.token, ip))) return json({ error: "turnstile" }, 403);
  const clean = (v, n) => String(v ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim().slice(0, n);
  const name = clean(b?.name, 100).replace(/[\r\n]+/g, " "), mail = cleanEmail(b?.mail), subject = clean(b?.subject, 150).replace(/[\r\n]+/g, " ");
  const message = clean(b?.message, 5000);
  if (!name || !validEmail(mail) || message.length < 2) return json({ error: "fields" }, 422);
  const segs = String(b?.site || "").toLowerCase().split("/").filter(Boolean);
  if (!segs.length || segs.length > 2 || !segs.every((s) => /^[a-z0-9-]{1,40}$/.test(s))) return json({ error: "not found" }, 404);
  const origin = new URL(request.url).origin;
  const r = await S.resolve(env, origin, segs);
  if (!r.site || !["page", "notfound"].includes(r.kind)) return json({ error: "not found" }, 404);
  if (r.demo) return json({ ok: true, demo: true });            // a demo site: nothing is sent
  if (r.meta?.preview) return json({ ok: true, preview: true });    // a private preview: nothing is sent either
  if (r.site.settings?.contact === false) return json({ error: "closed" }, 403);
  if (!(await allow(env, `sitecontact-site:${r.key}`, 50, 86400))) return json({ error: "rate" }, 429);
  const role = S.contactRole(r.site, subject);
  let to = await S.holders(env, r.meta.org, role);
  if (!to.length && role !== "manager") to = await S.holders(env, r.meta.org, "manager");
  if (!to.length) return json({ error: "unavailable" }, 503);
  let sent = 0;
  for (const t of to) {
    const m = S.contactMail(userLang(t), { siteName: r.site.name || r.name, siteUrl: `${origin}${r.base}`, subject, name, mail, message });
    if ((await sendNow(env, { to: t.email, replyTo: mail, ...m, kind: "sitecontact" })) === "sent") sent++;
  }
  return sent ? json({ ok: true }) : json({ error: "unavailable" }, 503);
}
