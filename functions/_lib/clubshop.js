// A club's shop (docs/sites/design.md « Shop »; owner, 2026-12-01): the club's catalogue (kit, compasses, SI cards…), the
// basket and orders its site's « shop » block sends, and « Mon club › Boutique » where the holders of the right « shop »
// (manager, treasurer, shopkeeper: _lib/orgs.js) manage the products and the orders. No payment here: an order says what the
// buyer wants and how it will be handed over; the shopkeeper writes how it was paid (« payé en espèces », « virement reçu »).
// A real-world sale between the club and its members, like a race entry: never anything of Ozimut's (the purchase gate's
// tools/offer_check.mjs allows these files for that reason).
//
// R2 (cn-state), every key built here from checked parts (an org id, ORDER_ID, IMG_FILE, a year):
//   clubshop/<org>/settings.json     { open, members, guests, other, delivery: [{ id, label, date?, note? }], message, mail,
//                                    prefix, currency } — written by the shop's holders
//   clubshop/<org>/products.json     { rev, at, by, products: [Product] } — the catalogue, in the shopkeeper's order
//   clubshop/<org>/orders/<id>.json  an Order; { n, st, at, by, tot, q, nm } in custom metadata (one R2 list lists them)
//   clubshop/<org>/seq/<year>.json   { n } — the year's last order number, taken with onlyIf (never twice)
//   clubshop/<org>/img/<file>        a product's picture (WebP / JPEG / PNG made ≤ 1 200 px by the browser)
//
// Product = { id, name, desc, cat, price (cents), images: [file], variants: [{ id, label, price (cents|null: the product's),
//   stock (n|null: not counted) }], stock (n|null; a product without variants), members (orders by the club's members only),
//   available }
// Order = { id, number « <prefix>-<year>-<nnnn> », org, at, updated, buyer: { uid?, name, email, phone?, lang }, lines: [{
//   product, variant, name, variantLabel, qty, unit, total }], total, currency, delivery: { id?, label, date?, text? }, note,
//   state: new|confirmed|ready|delivered|cancelled, history: [{ at, state, by, name, note?, notified? }], payment, staffNote,
//   site? (the site's address it came from) }
// Prices are the catalogue's, always computed here: what a browser sends as a price is never read.

import { isAdmin, nowIso, parisToday, siteUrl, userLang, validEmail, cleanEmail } from "./api.js";
import { RIGHTS, roleSet, inForce } from "./orgs.js";
import { sendOrQueue } from "./mail.js";
import { shopStaffMail, shopBuyerMail, shopStateMail } from "./templates.js";

export const PFX = "clubshop/";
export const ORDER_ID = /^[a-z0-9]{12}$/;
export const ITEM_ID = /^[a-z0-9]{8}$/;
export const IMG_FILE = /^[a-f0-9]{24}\.(webp|jpg|png)$/;
export const STATES = ["new", "confirmed", "ready", "delivered", "cancelled"];
export const OPEN_STATES = ["new", "confirmed", "ready"];
export const IMG_TYPES = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png" };
export const MAX = { products: 200, variants: 30, images: 6, lines: 40, qty: 99, price: 1_000_000, stock: 99_999, imgBytes: 2_500_000,
  imgs: 600, delivery: 20, orders: 2000 };
const JSON_TYPE = { httpMetadata: { contentType: "application/json" } };
const ALPHA = "abcdefghijkmnpqrstuvwxyz23456789";
export const uid = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => ALPHA[b % ALPHA.length]).join("");
const key = (org, rest) => `${PFX}${Number(org)}/${rest}`;
const okOrg = (org) => Number.isInteger(Number(org)) && Number(org) > 0 && Number(org) < 1e9;
const wait = (i) => new Promise((r) => setTimeout(r, 10 + Math.random() * 30 * i));
const line = (v, n) => String(v ?? "").replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const para = (v, n) => String(v ?? "").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f<>]/g, " ").trim().slice(0, n);
const int = (v, lo, hi) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : null; };
const stockOf = (v) => (v === null || v === undefined || v === "" ? null : int(v, 0, MAX.stock));
const nameOf = (u) => (u ? line(u.display_name || `${u.first_name || ""} ${u.last_name || ""}`, 80) : "");

async function getJson(env, k) {
  const o = await env.BUCKET.get(k);
  if (!o) return null;
  try { return { v: await o.json(), etag: o.etag, custom: o.customMetadata || {} }; } catch (e) { return null; }
}
const putJson = (env, k, v, opts = {}) => env.BUCKET.put(k, JSON.stringify(v), { ...JSON_TYPE, ...opts });

// ---- settings ------------------------------------------------------------------------------------------------------------
export const DEFAULTS = () => ({ open: false, members: false, guests: false, other: true, delivery: [], message: "", mail: "", prefix: "", currency: "EUR" });
/** The settings as the shopkeeper sent them, every field checked (unknown ones dropped). */
export function cleanSettings(src, prev = DEFAULTS()) {
  const s = { ...DEFAULTS(), ...prev };
  const b = src && typeof src === "object" ? src : {};
  for (const f of ["open", "members", "guests", "other"]) if (f in b) s[f] = !!b[f];
  if ("message" in b) s.message = para(b.message, 1500);
  if ("mail" in b) { const m = cleanEmail(b.mail); s.mail = m && validEmail(m) ? m : ""; }
  if ("prefix" in b) s.prefix = String(b.prefix || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  if (Array.isArray(b.delivery)) {
    s.delivery = b.delivery.filter((d) => d && typeof d === "object" && line(d.label, 80)).slice(0, MAX.delivery).map((d) => ({
      id: ITEM_ID.test(String(d.id || "")) ? d.id : uid(8), label: line(d.label, 80),
      ...(/^\d{4}-\d{2}-\d{2}$/.test(String(d.date || "")) ? { date: d.date } : {}), ...(line(d.note, 200) ? { note: line(d.note, 200) } : {}) }));
  }
  s.currency = "EUR";
  return s;
}
export async function loadSettings(env, org) {
  if (!okOrg(org)) return DEFAULTS();
  const r = await getJson(env, key(org, "settings.json"));
  return cleanSettings(r?.v || {}, DEFAULTS());
}
export async function saveSettings(env, org, src, user) {
  const prev = await loadSettings(env, org);
  const s = cleanSettings(src, prev);
  await putJson(env, key(org, "settings.json"), { ...s, at: nowIso(), by: user?.id || 0 });
  return s;
}

// ---- the catalogue -----------------------------------------------------------------------------------------------------
/** The products as the shopkeeper sent them, checked: ids kept when well formed, names required, prices in whole cents. */
export function cleanProducts(src) {
  const list = Array.isArray(src) ? src : [];
  const seen = new Set();
  const out = [];
  for (const p of list) {
    if (!p || typeof p !== "object" || !line(p.name, 120)) continue;
    let id = ITEM_ID.test(String(p.id || "")) && !seen.has(p.id) ? p.id : uid(8);
    seen.add(id);
    const vseen = new Set();
    const variants = (Array.isArray(p.variants) ? p.variants : []).filter((v) => v && typeof v === "object" && line(v.label, 40)).slice(0, MAX.variants)
      .map((v) => {
        const vid = ITEM_ID.test(String(v.id || "")) && !vseen.has(v.id) ? v.id : uid(8);
        vseen.add(vid);
        const price = v.price === null || v.price === undefined || v.price === "" ? null : int(v.price, 0, MAX.price);
        return { id: vid, label: line(v.label, 40), price, stock: stockOf(v.stock) };
      });
    out.push({
      id, name: line(p.name, 120), desc: para(p.desc, 2000), cat: line(p.cat, 60), price: int(p.price, 0, MAX.price) ?? 0,
      images: (Array.isArray(p.images) ? p.images : []).map(String).filter((f) => IMG_FILE.test(f)).slice(0, MAX.images),
      variants, stock: variants.length ? null : stockOf(p.stock), members: !!p.members, available: p.available !== false,
    });
    if (out.length >= MAX.products) break;
  }
  return out;
}
export async function loadProducts(env, org) {
  if (!okOrg(org)) return { rev: 0, products: [], etag: null };
  const r = await getJson(env, key(org, "products.json"));
  return { rev: Number(r?.v?.rev) || 0, at: r?.v?.at || "", products: Array.isArray(r?.v?.products) ? r.v.products : [], etag: r?.etag || null };
}
/** The catalogue replaced: { rev } | { error: "conflict", rev }. `base`: the revision the editor read (null: no check). */
export async function saveProducts(env, org, src, base, user) {
  const clean = cleanProducts(src);
  // what the editor read of each stock (`stock0`), so that a sale made meanwhile is never undone by an edit: the change the
  // shopkeeper made is applied to the stock as it is now
  const read = new Map();
  for (const p of Array.isArray(src) ? src : []) {
    if (!p || !ITEM_ID.test(String(p.id || ""))) continue;
    if ("stock0" in p) read.set(p.id, stockOf(p.stock0));
    for (const v of Array.isArray(p.variants) ? p.variants : []) if (v && ITEM_ID.test(String(v.id || "")) && "stock0" in v) read.set(`${p.id}|${v.id}`, stockOf(v.stock0));
  }
  const merge = (now, mine, was) => (mine !== null && was !== null && was !== undefined && now !== null && now !== undefined
    ? Math.max(0, Math.min(MAX.stock, now + (mine - was))) : mine);
  for (let i = 0; i < 8; i++) {
    if (i) await wait(i);
    const cur = await loadProducts(env, org);
    if (base != null && Number(base) !== cur.rev) return { error: "conflict", rev: cur.rev };
    const products = clean.map((p) => {
      const old = cur.products.find((x) => x.id === p.id);
      if (!old) return p;
      const out = { ...p, variants: p.variants.map((v) => {
        const ov = (old.variants || []).find((x) => x.id === v.id);
        return ov && read.has(`${p.id}|${v.id}`) ? { ...v, stock: merge(ov.stock, v.stock, read.get(`${p.id}|${v.id}`)) } : v;
      }) };
      if (!p.variants.length && read.has(p.id)) out.stock = merge(old.stock, p.stock, read.get(p.id));
      return out;
    });
    const next = { rev: cur.rev + 1, at: nowIso(), by: user?.id || 0, products };
    const put = await putJson(env, key(org, "products.json"), next, cur.etag ? { onlyIf: { etagMatches: cur.etag } } : { onlyIf: { etagDoesNotMatch: "*" } });
    if (put) { await sweepImages(env, org, products).catch(() => {}); return { rev: next.rev, products }; }
  }
  return { error: "busy" };
}
const priceOf = (p, v) => (v && v.price !== null && v.price !== undefined ? v.price : p.price);
/** What a visitor of the site sees: the products on sale (a members' product with its flag), the settings the checkout needs. */
export function publicCatalogue(settings, products, { member = false } = {}) {
  const today = parisToday();
  return {
    open: !!settings.open, members: !!settings.members, guests: !!settings.guests && !settings.members, other: !!settings.other,
    message: settings.message || "", currency: "EUR",
    delivery: (settings.delivery || []).filter((d) => !d.date || d.date >= today).map((d) => ({ id: d.id, label: d.label, ...(d.date ? { date: d.date } : {}), ...(d.note ? { note: d.note } : {}) })),
    products: products.filter((p) => p.available !== false).map((p) => ({
      id: p.id, name: p.name, ...(p.desc ? { desc: p.desc } : {}), ...(p.cat ? { cat: p.cat } : {}), price: p.price, images: p.images || [],
      ...(p.variants?.length ? { variants: p.variants.map((v) => ({ id: v.id, label: v.label, price: priceOf(p, v), ...(v.stock !== null && v.stock !== undefined ? { left: v.stock } : {}) })) } : {}),
      ...(!p.variants?.length && p.stock !== null && p.stock !== undefined ? { left: p.stock } : {}),
      ...(p.members ? { members: true } : {}),
    })),
    cats: [...new Set(products.filter((p) => p.available !== false && p.cat).map((p) => p.cat))],
    member: !!member,
  };
}

// ---- pricing an order (the server's own prices) --------------------------------------------------------------------------
/**
 * The basket priced from the catalogue: lines [{ product, variant, qty }] (anything else a line carries is ignored) ->
 * { lines: [{ product, variant, name, variantLabel, qty, unit, total }], total, qty } or { error: "empty"|"lines"|"gone"|
 * "variant"|"members"|"stock"|"qty", product?, variant?, left? }.
 */
export function priceLines(products, lines, { member = false } = {}) {
  if (!Array.isArray(lines) || !lines.length) return { error: "empty" };
  if (lines.length > MAX.lines) return { error: "lines" };
  const want = new Map();
  for (const l of lines) {
    if (!l || typeof l !== "object") return { error: "lines" };
    const q = Number(l.qty);
    if (!Number.isInteger(q) || q < 1 || q > MAX.qty) return { error: "qty", product: String(l.product || "") };
    const k = `${l.product}|${l.variant || ""}`;
    want.set(k, (want.get(k) || 0) + q);
  }
  const out = [];
  let total = 0, qty = 0;
  for (const [k, q] of want) {
    const [pid, vid] = k.split("|");
    const p = products.find((x) => x.id === pid);
    if (!p || p.available === false) return { error: "gone", product: pid };
    if (p.members && !member) return { error: "members", product: pid };
    let v = null;
    if (p.variants?.length) {
      v = p.variants.find((x) => x.id === vid);
      if (!v) return { error: "variant", product: pid, variant: vid };
    } else if (vid) return { error: "variant", product: pid, variant: vid };
    if (q > MAX.qty) return { error: "qty", product: pid };
    const stock = v ? v.stock : p.stock;
    if (stock !== null && stock !== undefined && q > stock) return { error: "stock", product: pid, variant: vid, left: stock };
    const unit = priceOf(p, v);
    out.push({ product: pid, variant: vid, name: p.name, variantLabel: v ? v.label : "", qty: q, unit, total: unit * q });
    total += unit * q; qty += q;
  }
  return { lines: out, total, qty };
}
/** The stock of `lines` taken from (sign -1) or given back to (+1) the products, in place; counted stock only. */
export function moveStock(products, lines, sign) {
  for (const l of lines) {
    const p = products.find((x) => x.id === l.product);
    if (!p) continue;
    const v = l.variant ? (p.variants || []).find((x) => x.id === l.variant) : null;
    const tgt = v || (p.variants?.length ? null : p);
    if (!tgt || tgt.stock === null || tgt.stock === undefined) continue;
    tgt.stock = Math.max(0, Math.min(MAX.stock, tgt.stock + sign * l.qty));
  }
}
/** Read the catalogue, `fn(products)` (-> { error } or anything), write it back only if nobody wrote meanwhile. */
async function withProducts(env, org, fn) {
  for (let i = 0; i < 16; i++) {
    if (i) await wait(i);
    const cur = await loadProducts(env, org);
    const r = await fn(cur.products);
    if (r?.error) return r;
    const put = await putJson(env, key(org, "products.json"), { rev: cur.rev, at: cur.at, products: cur.products, stockAt: nowIso() },
      cur.etag ? { onlyIf: { etagMatches: cur.etag } } : { onlyIf: { etagDoesNotMatch: "*" } });
    if (put) return r || {};
  }
  return { error: "busy" };
}

// ---- numbers ---------------------------------------------------------------------------------------------------------------
/** The prefix of the club's order numbers: the setting, else the initials of its name (« Haut-Vernay Orientation » → HVO). */
export function prefixOf(settings, org) {
  if (settings?.prefix) return settings.prefix;
  const words = String(org?.name || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toUpperCase().split(/[^A-Z0-9]+/)
    .filter((w) => w && !/^(DE|DU|DES|LA|LE|LES|ET|D|L|CLUB|OF|THE)$/.test(w));
  const p = (words.length > 1 ? words.map((w) => w[0]).join("") : (words[0] || "").slice(0, 3)).slice(0, 4);
  return p.length >= 2 ? p : (String(org?.code || "").replace(/[^A-Z0-9]/gi, "").toUpperCase().slice(0, 6) || "OZ");
}
/** The next order number of the year (never twice, whatever arrives at once). */
export async function nextNumber(env, org, prefix, year = parisToday().slice(0, 4)) {
  for (let i = 0; i < 40; i++) {
    if (i) await wait(Math.min(i, 8));
    const cur = await getJson(env, key(org, `seq/${year}.json`));
    const n = (Number(cur?.v?.n) || 0) + 1;
    const put = await putJson(env, key(org, `seq/${year}.json`), { n }, cur ? { onlyIf: { etagMatches: cur.etag } } : { onlyIf: { etagDoesNotMatch: "*" } });
    if (put) return `${prefix}-${year}-${String(n).padStart(4, "0")}`;
  }
  throw new Error("busy");
}

// ---- orders ------------------------------------------------------------------------------------------------------------
const orderCustom = (o) => {
  const c = { n: o.number, st: o.state, at: o.at, by: o.buyer?.uid ? String(o.buyer.uid) : "", tot: String(o.total), q: String(o.lines.reduce((s, l) => s + l.qty, 0)),
    nm: line(o.buyer?.name, 60) };
  return c;
};
export async function getOrder(env, org, id) {
  if (!okOrg(org) || !ORDER_ID.test(String(id || ""))) return null;
  return (await getJson(env, key(org, `orders/${id}.json`)))?.v || null;
}
async function putOrder(env, org, o, opts = {}) {
  return putJson(env, key(org, `orders/${o.id}.json`), o, { customMetadata: orderCustom(o), ...opts });
}

/**
 * An order made: the basket priced from the catalogue, the stock taken (refused when short), a number given, the order stored.
 * input = { lines, buyer: { uid?, name, email, phone?, lang }, delivery: { id? | text? }, note, expect? (the total the browser
 * showed: 409 « changed » when the catalogue's is another), site? }, ctx = { member, settings, org (the org row) }.
 * -> { order } | { error, ... }.
 */
export async function createOrder(env, orgId, input, { member = false, settings, org } = {}) {
  if (!okOrg(orgId)) return { error: "not found" };
  settings = settings || await loadSettings(env, orgId);
  // the delivery chosen: one of the club's (still to come), or a text of the buyer's when the club allows it
  const opts = publicCatalogue(settings, [], {}).delivery;
  const d = input?.delivery || {};
  let delivery = null;
  if (d.id) { const x = opts.find((o) => o.id === d.id); if (x) delivery = { id: x.id, label: x.label, ...(x.date ? { date: x.date } : {}) }; }
  else if (settings.other && line(d.text, 200)) delivery = { label: "", text: line(d.text, 200) };
  if (!delivery && (opts.length || settings.other)) return { error: "delivery" };
  if (!delivery) delivery = { label: "", text: "" };
  let priced = null;
  const r = await withProducts(env, orgId, (products) => {
    priced = priceLines(products, input?.lines, { member });
    if (priced.error) return priced;
    if (input?.expect !== undefined && input.expect !== null && Number(input.expect) !== priced.total) return { error: "changed", total: priced.total };
    moveStock(products, priced.lines, -1);
    return {};
  });
  if (r.error) return r;
  try {
    const number = await nextNumber(env, orgId, prefixOf(settings, org));
    const at = nowIso();
    const o = {
      id: uid(12), number, org: Number(orgId), at, updated: at, buyer: input.buyer, lines: priced.lines, total: priced.total, currency: "EUR",
      delivery, note: para(input?.note, 1000), state: "new", history: [{ at, state: "new", by: input.buyer?.uid || 0, name: input.buyer?.name || "" }],
      payment: "", staffNote: "", ...(input?.site ? { site: line(input.site, 90) } : {}),
    };
    const put = await putOrder(env, orgId, o, { onlyIf: { etagDoesNotMatch: "*" } });
    if (!put) throw new Error("order id taken");
    return { order: o };
  } catch (e) {
    await withProducts(env, orgId, (products) => { moveStock(products, priced.lines, +1); }).catch(() => {});
    return { error: "busy" };
  }
}

/** The orders, the newest first: every one (the shop's holders) or the buyer's own (`by`: an account id). */
export async function listOrders(env, org, { by = null, max = MAX.orders } = {}) {
  if (!okOrg(org)) return [];
  const objs = [];
  let cursor;
  do {
    const r = await env.BUCKET.list({ prefix: key(org, "orders/"), cursor, limit: 1000, include: ["customMetadata"] });
    objs.push(...r.objects);
    cursor = r.truncated ? r.cursor : undefined;
  } while (cursor && objs.length < 20000);
  const mine = by == null ? objs : objs.filter((o) => o.customMetadata?.by === String(by));
  mine.sort((a, b) => String(b.customMetadata?.at || "").localeCompare(String(a.customMetadata?.at || "")));
  const pick = mine.slice(0, max);
  const out = [];
  for (let i = 0; i < pick.length; i += 16) {
    const got = await Promise.all(pick.slice(i, i + 16).map((o) => getJson(env, o.key).then((x) => x?.v || null).catch(() => null)));
    out.push(...got.filter(Boolean));
  }
  return out;
}
/** What the buyer sees of their order: the shop's internal note left out. */
export const buyerView = (o) => { const { staffNote, ...rest } = o; return { ...rest, history: (o.history || []).map((h) => ({ at: h.at, state: h.state })) }; };

/**
 * An order changed by the shop's holders: { state?, payment?, staffNote?, note? (a line of the history) }. Leaving « cancelled »
 * takes the stock again (refused when short); entering it gives the stock back. -> { order, changed } | { error }.
 */
export async function changeOrder(env, org, id, b, user) {
  if (!ORDER_ID.test(String(id || ""))) return { error: "not found" };
  for (let i = 0; i < 10; i++) {
    if (i) await wait(i);
    const cur = await getJson(env, key(org, `orders/${id}.json`));
    if (!cur) return { error: "not found" };
    const o = cur.v, from = o.state;
    const to = b?.state && STATES.includes(b.state) ? b.state : from;
    if (to !== from) {
      if (to === "cancelled") {
        const r = await withProducts(env, org, (products) => { moveStock(products, o.lines, +1); });
        if (r.error) return r;
      } else if (from === "cancelled") {
        const r = await withProducts(env, org, (products) => {
          for (const l of o.lines) {
            const p = products.find((x) => x.id === l.product);
            const v = p && l.variant ? (p.variants || []).find((x) => x.id === l.variant) : null;
            const s = v ? v.stock : p && !p.variants?.length ? p.stock : null;
            if (s !== null && s !== undefined && l.qty > s) return { error: "stock", product: l.product, variant: l.variant, left: s };
          }
          moveStock(products, o.lines, -1);
          return {};
        });
        if (r.error) return r;
      }
    }
    const at = nowIso();
    if ("payment" in (b || {})) o.payment = line(b.payment, 200);
    if ("staffNote" in (b || {})) o.staffNote = para(b.staffNote, 2000);
    const hnote = line(b?.note, 300);
    if (to !== from || hnote) o.history = [...(o.history || []), { at, state: to, by: user?.id || 0, name: nameOf(user), ...(hnote ? { note: hnote } : {}), ...(to !== from && b?.notify ? { notified: true } : {}) }].slice(-60);
    o.state = to; o.updated = at;
    const put = await putOrder(env, org, o, { onlyIf: { etagMatches: cur.etag } });
    if (put) return { order: o, changed: to !== from, from };
    // the write lost: undo the stock moved for it, then read again
    if (to !== from && to === "cancelled") await withProducts(env, org, (products) => { moveStock(products, o.lines, -1); }).catch(() => {});
    else if (to !== from && from === "cancelled") await withProducts(env, org, (products) => { moveStock(products, o.lines, +1); }).catch(() => {});
  }
  return { error: "busy" };
}
/** The buyer cancels their own order while it is still « new ». */
export async function cancelOwn(env, org, id, user) {
  const o = await getOrder(env, org, id);
  if (!o || !user || Number(o.buyer?.uid) !== Number(user.id)) return { error: "not found" };
  if (o.state !== "new") return { error: "state" };
  return changeOrder(env, org, id, { state: "cancelled", note: "buyer" }, user);
}

// ---- images ------------------------------------------------------------------------------------------------------------------
export function sniffImage(b) {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b.length > 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "image/webp";
  return "";
}
/** A picture kept: its bytes checked by their magic number, named by its hash. -> { file } | { error: "type"|"size"|"too many" }. */
export async function putImage(env, org, bytes) {
  const b = new Uint8Array(bytes);
  if (!b.length || b.length > MAX.imgBytes) return { error: "size" };
  const type = sniffImage(b);
  if (!type) return { error: "type" };
  const hex = [...new Uint8Array(await crypto.subtle.digest("SHA-256", b))].map((x) => x.toString(16).padStart(2, "0")).join("").slice(0, 24);
  const file = `${hex}.${IMG_TYPES[type]}`;
  const k = key(org, `img/${file}`);
  if (await env.BUCKET.head(k)) return { file, existed: true };
  const n = (await env.BUCKET.list({ prefix: key(org, "img/"), limit: 1000 })).objects.length;
  if (n >= MAX.imgs) return { error: "too many" };
  await env.BUCKET.put(k, b, { httpMetadata: { contentType: type, cacheControl: "public, max-age=31536000, immutable" } });
  return { file };
}
export async function imageObject(env, org, file) {
  if (!okOrg(org) || !IMG_FILE.test(String(file || ""))) return null;
  const o = await env.BUCKET.get(key(org, `img/${file}`));
  if (!o) return null;
  return { body: o.body, type: o.httpMetadata?.contentType || "image/webp", etag: o.httpEtag || o.etag };
}
/** The pictures no product shows any more, deleted (an hour after their upload: an editor may not have saved yet). */
async function sweepImages(env, org, products) {
  const used = new Set(products.flatMap((p) => p.images || []));
  const r = await env.BUCKET.list({ prefix: key(org, "img/"), limit: 1000 });
  const old = Date.now() - 3600e3;
  const gone = r.objects.filter((o) => !used.has(o.key.split("/").pop()) && (!o.uploaded || new Date(o.uploaded).getTime() < old)).map((o) => o.key);
  if (gone.length) await env.BUCKET.delete(gone);
}

// ---- the mails ---------------------------------------------------------------------------------------------------------------
/** The org's members holding the right « shop » in force, with a confirmed address: [{ email, lang, first_name }] (10 at most). */
export async function shopHolders(env, org) {
  const { results } = await env.DB.prepare(`SELECT u.email, u.lang, u.first_name, m.roles, m.state, m.until FROM org_members m JOIN users u ON u.id = m.user_id
    WHERE m.org_id = ? AND m.state = 'ok' AND u.status = 'active' AND u.email_verified = 1`).bind(Number(org)).all();
  const roles = RIGHTS.shop || ["manager"];
  return (results || []).filter((m) => inForce(m) && roles.some((r) => roleSet(m.roles).has(r))).slice(0, 10)
    .map((m) => ({ email: m.email, lang: m.lang, first_name: m.first_name }));
}
/** A new order told: each holder of the right « shop » gets a mail of their own (no address seen by another), the buyer its
 *  confirmation. Failures never fail the order. -> { staff: n, buyer: bool }. */
export async function mailNewOrder(env, org, o, { club, settings }) {
  const out = { staff: 0, buyer: false };
  const link = `${siteUrl(env)}/#/monclub?org=${Number(org)}&onglet=boutique&commande=${o.id}`;
  try {
    for (const h of await shopHolders(env, org)) {
      const m = shopStaffMail(env, h, o, { club, link });
      if ((await sendOrQueue(env, { to: h.email, ...m, kind: "shop-order", priority: 1, ...(o.buyer?.email ? { replyTo: o.buyer.email } : {}) })) ) out.staff++;
    }
  } catch (e) { /* told later by the list */ }
  try {
    if (o.buyer?.email) {
      const m = shopBuyerMail(env, o.buyer, o, { club, message: settings?.message || "" });
      await sendOrQueue(env, { to: o.buyer.email, ...m, kind: "shop-confirm", priority: 1, ...(settings?.mail ? { replyTo: settings.mail } : {}) });
      out.buyer = true;
    }
  } catch (e) { /* the order stands */ }
  return out;
}
export async function mailState(env, o, { club, settings, note = "" }) {
  if (!o.buyer?.email) return false;
  try {
    const m = shopStateMail(env, o.buyer, o, { club, note });
    await sendOrQueue(env, { to: o.buyer.email, ...m, kind: "shop-state", priority: 1, ...(settings?.mail ? { replyTo: settings.mail } : {}) });
    return true;
  } catch (e) { return false; }
}

// ---- the site's block (functions/_lib/sitedata.js « shop ») --------------------------------------------------------------------
/** ctx.data.shop for a real club's page: its public catalogue (null: the club has no shop yet). */
export async function shopData(env, org, member) {
  if (!okOrg(org) || !env.BUCKET) return null;
  const [s, p] = await Promise.all([loadSettings(env, org), loadProducts(env, org)]);
  if (!p.products.length) return null;
  return { org: Number(org), ...publicCatalogue(s, p.products, { member }) };
}

// ---- an account deleted (functions/api/account/delete.js) ------------------------------------------------------------------------
/** The account's orders keep the club's record (a sale), but no longer say who it was beyond the name and e-mail the order took. */
export async function forgetShopUser(env, userId) {
  if (!env.BUCKET || !userId) return;
  let cursor;
  do {
    const r = await env.BUCKET.list({ prefix: PFX, cursor, limit: 1000, include: ["customMetadata"] });
    for (const o of r.objects) {
      if (!/\/orders\/[a-z0-9]{12}\.json$/.test(o.key) || o.customMetadata?.by !== String(userId)) continue;
      const cur = await getJson(env, o.key);
      if (!cur?.v) continue;
      cur.v.buyer = { ...cur.v.buyer, uid: 0 };
      await env.BUCKET.put(o.key, JSON.stringify(cur.v), { ...JSON_TYPE, customMetadata: orderCustom(cur.v) });
    }
    cursor = r.truncated ? r.cursor : undefined;
  } while (cursor);
}

export { userLang, isAdmin };
