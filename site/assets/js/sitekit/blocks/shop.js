// docs/sites/design.md « Shop » — the club's shop block (schema.js `shop`, family live, data « shop »): the catalogue of « Mon
// club › Boutique » as a grid of products; the product's page, the basket and the checkout are drawn in the browser by
// assets/sitekit/shop.js from the block's data (`data-shop` on .shop-data: the catalogue with its pictures' addresses, the
// texts, the site's flags). A pure function of (props, ctx): no DOM, no fetch. A document of before 2026-12-01 kept its own
// list of items (`items`, display only): drawn as it was while the club's catalogue is empty.
import { esc, icon, imgTag, locale, t, heading, paras } from "../util.js";
import { TEXTS } from "../texts.js";

const list = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : []);
/** A price in cents, in the reader's language (« 38 € », « 12,50 € »). */
export function money(cents, lang, cur = "EUR") {
  const n = (Number(cents) || 0) / 100;
  try { return new Intl.NumberFormat(locale(lang), { style: "currency", currency: cur, minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(n); }
  catch (e) { return `${n.toFixed(2)} ${cur}`; }
}
/** A product picture's address: a demo's file of the repository as it is, a club's upload under the site's /_shop/. */
export function shopImg(file, ctx) {
  const f = String(file || "");
  if (f.startsWith("/assets/")) return f;
  return /^[a-f0-9]{24}\.(webp|jpg|png)$/.test(f) ? `${ctx.base || ""}/_shop/${f}` : "";
}
const slug = (s) => String(s || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "x";
/** The lowest and highest price of a product (its variants'). */
function range(p) {
  const v = list(p.variants);
  const prices = v.length ? v.map((x) => Number(x.price ?? p.price) || 0) : [Number(p.price) || 0];
  return [Math.min(...prices), Math.max(...prices)];
}
/** Nothing left of the product (every counted stock at 0). */
const soldOut = (p) => {
  const v = list(p.variants);
  if (v.length) return v.every((x) => x.left === 0);
  return p.left === 0;
};
const leftOf = (p) => {
  const v = list(p.variants);
  if (v.length) { const c = v.filter((x) => typeof x.left === "number"); return c.length === v.length ? c.reduce((s, x) => s + x.left, 0) : null; }
  return typeof p.left === "number" ? p.left : null;
};
const CART = `<svg class="ic" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4h2.5l2.2 11.2a1.5 1.5 0 0 0 1.5 1.2h8.4a1.5 1.5 0 0 0 1.5-1.1L21 8H6.3"/><circle cx="9.5" cy="20" r="1.3"/><circle cx="17" cy="20" r="1.3"/></svg>`;

// the texts the browser needs (every « shop.* » key, the reader's language over English over French)
function clientTexts(lang) {
  const out = {};
  for (const L of ["fr", "en", lang]) for (const [k, v] of Object.entries(TEXTS[L] || {})) if (k.startsWith("shop.")) out[k] = v;
  return out;
}

function legacy(p, ctx) {
  const items = list(p.items).filter((x) => x.name);
  if (!items.length) return "";
  return `<header class="b-head">${heading(p.title)}${p.intro ? `<div class="b-intro">${paras(p.intro)}</div>` : ""}</header>`
    + `<div class="shop-grid">` + items.map((x, i) => `<article class="shop-card shop-old"><div class="shop-pick">`
      + `<span class="shop-img">${imgTag(x.image, ctx, { alt: x.name, motif: "flags", seed: i + 1 })}</span>`
      + `<span class="shop-name">${esc(x.name)}</span>${x.price ? `<span class="shop-price">${esc(x.price)}</span>` : ""}`
      + `${x.note ? `<span class="shop-note">${esc(x.note)}</span>` : ""}</div></article>`).join("") + `</div>`
    + `<p class="shop-hint muted">${esc(t(ctx, "shop.legacy.note"))}</p>`;
}

export const render = {
  shop(b, ctx) {
    const p = b.props || {};
    const S = ctx.data && ctx.data.shop;
    const site = ctx.site || {};
    if (!S || !list(S.products).length) return legacy(p, ctx);
    const L = ctx.lang || "fr";
    const cat = String(p.category || "").trim();
    const products = list(S.products).filter((x) => !cat || x.cat === cat);
    if (!products.length) return legacy(p, ctx);
    const cats = cat ? [] : [...new Set(products.map((x) => x.cat).filter(Boolean))];
    const pics = (x) => (Array.isArray(x.images) ? x.images : []).map((f) => shopImg(f, ctx)).filter(Boolean);
    const data = {
      org: Number(S.org) || 0, site: (ctx.base || "").replace(/^\//, ""), lang: L, demo: !!site.demo, preview: !!ctx.privatePreview,
      builder: !!ctx.preview, member: !!ctx.member, turnstile: ctx.turnstile || "",
      shop: { ...S, products: products.map((x) => ({ ...x, images: pics(x) })) }, texts: clientTexts(L),
    };
    const card = (x, i) => {
      const [lo, hi] = range(x), out = soldOut(x), left = leftOf(x), img = pics(x)[0] || "";
      const price = lo === hi ? money(lo, L) : t(ctx, "shop.from", { price: money(lo, L) });
      const badge = out ? `<span class="tag shop-badge is-out">${esc(t(ctx, "shop.soldOut"))}</span>`
        : x.members ? `<span class="tag tag-primary shop-badge">${icon("lock", { size: 12 })}${esc(t(ctx, "shop.members"))}</span>`
          : left !== null && left <= 5 ? `<span class="tag tag-accent shop-badge">${esc(t(ctx, "shop.left", { n: left }))}</span>` : "";
      return `<article class="shop-card${out ? " is-out" : ""}" data-shopcat="${esc(slug(x.cat))}" data-p="${esc(x.id)}">`
        + `<button type="button" class="shop-pick" data-shop-open="${esc(x.id)}" aria-haspopup="dialog">`
        + `<span class="shop-img">${img ? `<span class="ph"><img src="${esc(img)}" alt="" loading="lazy" decoding="async"></span>` : imgTag("", ctx, { motif: "flags", seed: i + 3 })}${badge}</span>`
        + `<span class="shop-name">${esc(x.name)}</span><span class="shop-price">${esc(price)}</span></button></article>`;
    };
    const flags = [!S.open ? `<p class="shop-flag">${icon("info", { size: 16 })}${esc(t(ctx, "shop.closed"))}</p>` : "",
      S.open && S.members ? `<p class="shop-flag">${icon("lock", { size: 16 })}${esc(t(ctx, "shop.membersShop"))}</p>` : ""].join("");
    return `<div class="shop" data-shop-root>`
      + `<header class="b-head row shop-head"><div>${heading(p.title)}${p.intro ? `<div class="b-intro">${paras(p.intro)}</div>` : ""}</div>`
      + `<div class="shop-tools"><button type="button" class="btn btn-ghost btn-sm" data-shop-mine hidden>${icon("file", { size: 16 })}${esc(t(ctx, "shop.mine"))}</button>`
      + `<button type="button" class="btn btn-primary btn-sm shop-cartbtn" data-shop-cart>${CART}<span>${esc(t(ctx, "shop.cart"))}</span><span class="shop-count" data-shop-count>0</span></button></div></header>`
      + flags
      + (cats.length > 1 ? `<div class="chips" data-filter="shopcat"><button type="button" class="chip" data-value="*" aria-pressed="true">${esc(t(ctx, "shop.all"))}</button>`
        + cats.map((c) => `<button type="button" class="chip" data-value="${esc(slug(c))}" aria-pressed="false">${esc(c)}</button>`).join("") + `</div>` : "")
      + `<div class="shop-grid">${products.map(card).join("")}</div>`
      + `<div class="shop-data" hidden data-shop="${esc(JSON.stringify(data))}"></div></div>`;
  },
};
