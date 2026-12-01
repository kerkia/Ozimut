// /api/clubshop — a club's shop (docs/sites/design.md « Shop »; storage and rules in functions/_lib/clubshop.js). The site's
// « shop » block (site/assets/sitekit/shop.js) reads the catalogue and sends orders; « Mon club › Boutique »
// (site/assets/js/pages/clubshop.js) manages the products and the orders. No payment: the shopkeeper writes how an order was paid.
// Before migration 0030 (orgs): 503 { error: "not ready" }. A demo account's writes: 403 { error: "demo" }.
//
// PUBLIC (the login gate lets them through; the session is read when there is one):
//   GET   /api/clubshop/<org>/catalogue          -> { shop: { org, name, open, members, guests, other, message, currency, delivery,
//                                                  products, cats }, me: { signedIn, member, holder, name?, email? } } | 404
//   POST  /api/clubshop/<org>/order              { lines: [{ product, variant, qty }], delivery: { id } | { text }, note, consent: true,
//                                                  expect? (the total shown, cents), lang, site? (« <name> » or « <name>/<sub> »),
//                                                  name, email, phone? (a visitor; an account's own are taken), token (Turnstile:
//                                                  a visitor) } -> 201 { order } (what the buyer sees of it) | { ok, demo: true }
//                                                  (a demo site or a private preview: nothing stored, nothing mailed)
//                                                  403 { error: "closed" | "members" | "account" | "turnstile" | "demo" }, 429 « rate »,
//                                                  422 « fields » | « consent » | « delivery » | « empty » | « lines » | « qty »,
//                                                  409 { error: "stock", product, variant, left } | « changed » { total } | « gone » |
//                                                  « variant », 404, 503 « busy »
// A signed-in account:
//   GET   /api/clubshop/<org>/mine               -> { orders } (the account's own, the newest first; the shop's note left out)
//   POST  /api/clubshop/<org>/mine/<id>/cancel   -> { order } — while it is « new »; 409 { error: "state" }
// The right « shop » (manager, treasurer, shopkeeper; administrators):
//   GET   /api/clubshop/<org>                    -> { org: { id, name }, settings, products, rev, prefix, rights }
//   PUT   /api/clubshop/<org>/settings           { settings } -> { settings }
//   PUT   /api/clubshop/<org>/products           { products, base } -> { rev, products } | 409 { error: "conflict", rev }
//   POST  /api/clubshop/<org>/img                a picture's bytes (WebP, JPEG, PNG; 2.5 MB) -> 201 { file } | 415 « type » | 413 « size »
//   GET   /api/clubshop/<org>/img/<file>         the picture (anyone: the site shows it too, at /<name>/_shop/<file>)
//   GET   /api/clubshop/<org>/orders             -> { orders } (all, the newest first)
//   GET   /api/clubshop/<org>/orders/<id>        -> { order }
//   PATCH /api/clubshop/<org>/orders/<id>        { state?, payment?, staffNote?, note?, notify? } -> { order, mailed } | 409 « stock »

import { allow, clientIp, currentUser, isAdmin, json, readBody, userLang, validEmail, cleanEmail } from "../../_lib/api.js";
import { can, notReady, orgById, ready } from "../../_lib/orgs.js";
import { turnstileOk } from "../../_lib/turnstile.js";
import { locate } from "../../_lib/sites.js";
import * as K from "../../_lib/clubshop.js";

const STATUS = { "not found": 404, closed: 403, members: 403, account: 403, turnstile: 403, demo: 403, forbidden: 403, rate: 429, fields: 422,
  consent: 422, delivery: 422, empty: 422, lines: 422, qty: 422, stock: 409, changed: 409, gone: 409, variant: 409, conflict: 409, state: 409,
  busy: 503, type: 415, size: 413, "too many": 413 };
const fail = (r) => json(r, STATUS[r.error] || 400);
const LANGS = ["fr", "en", "de", "es"];
const clean = (v, n) => String(v ?? "").replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);

export async function onRequest(ctx) {
  const { request, env, params } = ctx;
  const parts = [].concat(params.path || []).map(String).filter(Boolean);
  if (!env.BUCKET || !env.DB) return json({ error: "server not configured" }, 500);
  const org = Number(parts[0]);
  if (!Number.isInteger(org) || org <= 0 || org >= 1e9) return json({ error: "not found" }, 404);
  const rest = parts.slice(1);
  try {
    if (!(await ready(env))) return json({ error: "not ready" }, 503);
    const user = await currentUser(request, env).catch(() => null);
    return await route(ctx, org, rest, user);
  } catch (e) {
    if (notReady(e)) return json({ error: "not ready" }, 503);
    throw e;
  }
}

async function route({ request, env }, orgId, rest, user) {
  const method = request.method;
  const [a, b, c] = rest;
  // a picture: anyone (the club's site shows it)
  if (a === "img" && b && method === "GET") {
    const o = await K.imageObject(env, orgId, b);
    if (!o) return json({ error: "not found" }, 404);
    return new Response(o.body, { headers: { "Content-Type": o.type, "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" } });
  }
  if (a === "order" && rest.length === 1) return method === "POST" ? order(request, env, orgId, user) : json({ error: "method" }, 405);

  const org = await orgById(env, orgId);
  if (!org) return json({ error: "not found" }, 404);
  const member = !!user && await can(env, user, orgId, "member");
  const holder = !!user && await can(env, user, orgId, "shop");

  if (a === "catalogue" && rest.length === 1 && method === "GET") {
    const [s, p] = await Promise.all([K.loadSettings(env, orgId), K.loadProducts(env, orgId)]);
    if (!p.products.length && !holder) return json({ error: "not found" }, 404);
    return json({ shop: { org: orgId, name: org.name, ...K.publicCatalogue(s, p.products, { member }) },
      me: { signedIn: !!user, member, holder, ...(user ? { name: K_name(user), email: user.email } : {}) } });
  }

  if (!user) return json({ error: "login required" }, 401);
  if (method !== "GET" && method !== "HEAD") {
    if (user.demo_until) return json({ error: "demo" }, 403);
    if (!(await allow(env, `clubshop:${user.id}`, 3000, 86400))) return json({ error: "rate" }, 429);
  }

  if (a === "mine") {
    if (rest.length === 1 && method === "GET") return json({ orders: (await K.listOrders(env, orgId, { by: user.id, max: 200 })).map(K.buyerView) });
    if (rest.length === 3 && c === "cancel" && method === "POST") {
      const r = await K.cancelOwn(env, orgId, b, user);
      return r.error ? fail(r) : json({ order: K.buyerView(r.order) });
    }
    return json({ error: "not found" }, 404);
  }

  if (!holder) return json({ error: "forbidden" }, 403);
  if (!rest.length && method === "GET") {
    const [settings, p] = await Promise.all([K.loadSettings(env, orgId), K.loadProducts(env, orgId)]);
    return json({ org: { id: org.id, name: org.name, code: org.code || "" }, settings, products: p.products, rev: p.rev,
      prefix: K.prefixOf(settings, org), rights: { shop: true, admin: isAdmin(env, user) } });
  }
  if (a === "settings" && rest.length === 1 && method === "PUT") {
    const body = await readBody(request);
    return json({ settings: await K.saveSettings(env, orgId, body?.settings || {}, user) });
  }
  if (a === "products" && rest.length === 1 && method === "PUT") {
    const body = await readBody(request);
    if (!body || !Array.isArray(body.products)) return json({ error: "fields" }, 422);
    const r = await K.saveProducts(env, orgId, body.products, body.base ?? null, user);
    return r.error ? fail(r) : json(r);
  }
  if (a === "img" && rest.length === 1 && method === "POST") {
    const len = Number(request.headers.get("Content-Length") || 0);
    if (len > K.MAX.imgBytes) return json({ error: "size" }, 413);
    const r = await K.putImage(env, orgId, await request.arrayBuffer());
    return r.error ? fail(r) : json(r, r.existed ? 200 : 201);
  }
  if (a === "orders") {
    if (rest.length === 1 && method === "GET") return json({ orders: await K.listOrders(env, orgId) });
    if (rest.length === 2 && method === "GET") {
      const o = await K.getOrder(env, orgId, b);
      return o ? json({ order: o }) : json({ error: "not found" }, 404);
    }
    if (rest.length === 2 && method === "PATCH") {
      const body = await readBody(request) || {};
      const r = await K.changeOrder(env, orgId, b, body, user);
      if (r.error) return fail(r);
      let mailed = false;
      if (r.changed && body.notify) mailed = await K.mailState(env, r.order, { club: org.name, settings: await K.loadSettings(env, orgId), note: clean(body.note, 300) });
      return json({ order: r.order, mailed });
    }
  }
  return json({ error: "not found" }, 404);
}
const K_name = (u) => clean(u.display_name || `${u.first_name || ""} ${u.last_name || ""}`, 80);

// ---- an order ----------------------------------------------------------------------------------------------------------------
async function order(request, env, orgId, user) {
  const ip = clientIp(request);
  const body = await readBody(request);
  if (!body) return json({ error: "fields" }, 422);
  // a demo site or a private preview: nothing is stored, nothing is mailed (the page says so)
  const segs = String(body.site || "").toLowerCase().split("/").filter(Boolean);
  if (segs.length && segs.length <= 2 && segs.every((s) => /^[a-z0-9-]{1,60}$/.test(s))) {
    const loc = await locate(env, new URL(request.url).origin, segs).catch(() => null);
    if (loc?.kind === "site" && (loc.demo || loc.meta?.preview)) return json({ ok: true, demo: true });
  }
  if (user?.demo_until) return json({ error: "demo" }, 403);
  if (!(await allow(env, `clubshop-ip:${ip}`, user ? 30 : 10, 3600))) return json({ error: "rate" }, 429);
  const org = await orgById(env, orgId);
  if (!org) return json({ error: "not found" }, 404);
  const settings = await K.loadSettings(env, orgId);
  if (!settings.open) return json({ error: "closed" }, 403);
  const member = !!user && await can(env, user, orgId, "member");
  if (settings.members && !member) return json({ error: user ? "members" : "account" }, 403);
  if (!user && !settings.guests) return json({ error: "account" }, 403);
  if (!body.consent) return json({ error: "consent" }, 422);
  const lang = LANGS.includes(body.lang) ? body.lang : user ? userLang(user) : "fr";
  let buyer;
  if (user) {
    buyer = { uid: user.id, name: K_name(user) || clean(body.name, 100), email: user.email, lang: userLang(user) || lang,
      ...(clean(body.phone, 30) ? { phone: clean(body.phone, 30) } : {}) };
  } else {
    if (!(await turnstileOk(env, body.token, ip))) return json({ error: "turnstile" }, 403);
    const name = clean(body.name, 100), email = cleanEmail(body.email);
    if (name.length < 2 || !validEmail(email)) return json({ error: "fields" }, 422);
    buyer = { name, email, lang, ...(clean(body.phone, 30) ? { phone: clean(body.phone, 30) } : {}) };
  }
  if (!(await allow(env, `clubshop-org:${orgId}`, 300, 86400))) return json({ error: "rate" }, 429);
  const r = await K.createOrder(env, orgId, { lines: body.lines, buyer, delivery: body.delivery, note: body.note, expect: body.expect,
    site: segs.join("/") }, { member, settings, org });
  if (r.error) return fail(r);
  await K.mailNewOrder(env, orgId, r.order, { club: org.name, settings });
  return json({ order: K.buyerView(r.order) }, 201);
}
