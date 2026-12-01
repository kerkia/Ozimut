// docs/sites/design.md — the « editorial » blocks (family "ed" of schema.js): written by the club. Each renderer is
// (block, ctx) → HTML: the block's inner content, or a whole `<section class="b …">` for a full-width one. Pure strings.
import { esc, icon, img, imgTag, href, hasLink, linkLabel, t, fmtDate, fmtTime, paras, heading, placeholder, motifSvg, toDay } from "../util.js";
import { sanitize, plainText } from "../sanitize.js";
import { forestMap, sprintMap, areaMap } from "../mapart.js";
import { resolveTheme } from "../theme.js";
import { ART_WIDE } from "../schema.js";

const list = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : []);
const semi = (s) => String(s || "").split(";").map((x) => x.trim());
export const hashSeed = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) % 100000 || 1; };
// « La forêt se lit *comme une carte.* » → the starred part in the accent colour.
export const em = (s) => esc(s).replace(/\*([^*]+)\*/g, '<em class="hl">$1</em>').replace(/\n/g, "<br>");
const themeOf = (ctx) => resolveTheme((ctx.site && ctx.site.theme) || {});
export function btn(link, ctx, cls = "btn-primary", arrow = false) {
  if (!hasLink(link)) return "";
  const u = href(link, ctx), label = linkLabel(link, "") || t(ctx, "core.more");
  const ext = /^https?:/i.test(u);
  return `<a class="btn ${cls}" href="${esc(u)}"${ext ? ' rel="noopener" target="_blank"' : ""}>${esc(label)}${arrow && !ext ? icon("arrow", { size: 18 }) : ""}${ext ? icon("external", { size: 15 }) : ""}</a>`;
}
const head = (title, intro, cls = "") => (title || intro ? `<header class="b-head${cls ? " " + cls : ""}">${heading(title)}${intro ? `<div class="b-intro">${paras(intro)}</div>` : ""}</header>` : "");
const full = (type, cls, inner) => `<section class="b b-${type}${cls ? " " + cls : ""}">${inner}</section>`;
const kindOfMap = (ctx, p) => p.mapKind || (themeOf(ctx).preset === "sprint" ? "sprint" : "forest");
// the map extract's own legend, by terrain (keys of sitekit/i18n/art.*), and the swatches a legend line may show
const MX_KEY = { forest: ["open", "forest", "forest2", "water", "contour", "black", "course"], sprint: ["paved", "building", "olive", "open", "black", "course"] };
const MX_SWATCH = ["open", "forest", "forest2", "water", "contour", "black", "course", "olive", "paved", "building"];
const clock = (v, lang) => (/^\d{1,2}:\d{2}$/.test(v || "") ? fmtTime(v, lang) : (v || ""));

// A small drawn map in the theme's terrain (forest, or sprint for the sprint preset): the picture of an article or a card
// that has none.
export function miniMap(site, seed, cls = "") {
  const sprint = resolveTheme((site && site.theme) || {}).preset === "sprint";
  const art = sprint ? sprintMap(seed, { w: 480, h: 300, course: false }) : forestMap(seed, { w: 480, h: 300, cell: 26, levels: 9, course: false });
  return `<span class="ph ph-mapped${cls ? " " + cls : ""}" aria-hidden="true">${art}</span>`;
}

// ---- the news list (also used by render.js) ------------------------------------------------------------------------------
export function newsPage(site) {
  return (site.pages || []).find((p, i) => i > 0 && (p.blocks || []).some((b) => b.type === "posts" && !b.hidden)) || null;
}
export function renderPostList(site, posts, ctx = {}, o = {}) {
  const L = ctx.lang;
  let items = (posts || []).filter((p) => !p.state || p.state === "published");
  if (o.category) items = items.filter((p) => (p.cats || []).includes(o.category));
  items = items.slice().sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || String(b.at || "").localeCompare(String(a.at || "")));
  if (o.count) items = items.slice(0, o.count);
  if (!items.length) return "";
  const layout = ["cards", "list", "featured"].includes(o.layout) ? o.layout : "cards";
  const motif = resolveTheme(site.theme).motif;
  const card = (p, i) => {
    const tr = (p.tr && p.tr[L]) || {};
    const title = tr.title || p.title || "", sum = tr.summary || p.summary || plainText(tr.html || p.html || "", 170);
    const u = href(`a/${p.slug || p.id}`, ctx);
    const big = layout === "featured" && i === 0;
    const cover = img(p.cover, site, { base: ctx.base, thumb: !big && String(p.cover || "").startsWith("img:") });
    const pic = cover ? `<span class="ph"><img src="${esc(cover)}" alt="" loading="lazy"></span>` : miniMap(site, hashSeed(p.id || title));
    const cat = (p.cats || [])[0];
    return `<article class="pc${big ? " pc-big" : ""}${p.pinned ? " pinned" : ""}"><a class="pc-link" href="${esc(u)}">`
      + (layout === "list" ? "" : `<div class="pc-img">${pic}</div>`)
      + `<div class="pc-body">${cat ? `<span class="kicker">${esc(cat)}</span>` : ""}<h3 class="pc-title">${esc(title)}</h3>`
      + (sum ? `<p class="pc-sum">${esc(sum)}</p>` : "")
      + `<p class="pc-meta">${p.at ? `<time datetime="${esc(String(p.at).slice(0, 10))}">${esc(fmtDate(p.at, L, "full"))}</time>` : ""}</p></div></a></article>`;
  };
  return `<div class="posts posts-${layout}">${items.map(card).join("")}</div>`;
}

// ---- hero --------------------------------------------------------------------------------------------------------------
function heroText(p, ctx) {
  return `<div class="hero-txt">`
    + (p.kicker ? `<p class="kicker hero-kicker"><span class="kflag" aria-hidden="true"></span><span>${esc(p.kicker)}</span></p>` : "")
    + (p.title ? `<h1 class="hero-title">${em(p.title)}</h1>` : "")
    + (p.text ? `<div class="hero-lede">${paras(p.text)}</div>` : "")
    + (hasLink(p.cta) || hasLink(p.cta2) ? `<div class="hero-cta">${btn(p.cta, ctx, "btn-primary btn-lg", true)}${btn(p.cta2, ctx, "btn-ghost btn-lg")}</div>` : "")
    + `</div>`;
}
function hero(b, ctx) {
  const p = b.props || {};
  const T = themeOf(ctx);
  let style = p.style && p.style !== "theme" ? p.style : T.hero || "map";
  if (!["image", "split", "type", "map"].includes(style)) style = "map";
  if (style === "image" && !p.image) style = "map";
  const seed = +p.mapSeed || hashSeed((ctx.site && ctx.site.name) || "o");
  if (style === "map") {
    const kind = kindOfMap(ctx, p);
    const art = kind === "sprint" ? sprintMap(seed, { w: 1600, h: 1000, controls: 7, fit: "xMaxYMid slice" }) : forestMap(seed, { w: 1800, h: 1120, controls: 7, startX: 1440, startY: 930, R: 30, hills: 11, levels: 16, fit: "xMaxYMid slice", box: [860, 150, 1700, 960], minD: 200 });
    return full("hero", `hero-map hero-${kind}`, `<div class="hero-art">${art}</div><div class="hero-fade"></div><div class="b-in">${heroText(p, ctx)}</div>`);
  }
  if (style === "image") {
    return full("hero", "hero-image", `<div class="hero-art">${imgTag(p.image, ctx, { alt: "", cls: "hero-ph" })}</div><div class="hero-veil"></div><div class="b-in">${heroText(p, ctx)}</div>`);
  }
  if (style === "split") {
    const pic = p.image ? imgTag(p.image, ctx, { alt: "" }) : `<span class="ph ph-map">${kindOfMap(ctx, p) === "sprint" ? sprintMap(seed, { w: 900, h: 900 }) : forestMap(seed, { w: 900, h: 900, controls: 5 })}</span>`;
    return full("hero", "hero-split", `<div class="b-in">${heroText(p, ctx)}<div class="hero-pic">${pic}</div></div>`);
  }
  // type: a poster of words over the motif — or over the block's picture when it has one (a light illustration behind
  // the words, which stay in ink: the image hero's dark veil is for photographs)
  if (p.image) {
    const art = /^art:([a-z0-9-]+)$/.exec(p.image), back = art && ART_WIDE.includes(art[1]) ? `art:${art[1]}-large` : p.image;
    return full("hero", "hero-type has-backdrop", `<div class="hero-art hero-backdrop">${imgTag(back, ctx, { alt: "", cls: "hero-ph" })}</div><div class="b-in">${heroText(p, ctx)}</div>`);
  }
  return full("hero", "hero-type", `<div class="hero-art hero-motif">${motifSvg(T.motif === "none" ? "contours" : T.motif, seed)}</div><div class="b-in">${heroText(p, ctx)}</div>`);
}

// ---- the blocks --------------------------------------------------------------------------------------------------------
export const render = {
  hero,

  banner(b, ctx) {
    const p = b.props || {};
    if (!p.text) return "";
    const tone = ["accent", "primary", "plain"].includes(p.tone) ? p.tone : "accent";
    const link = hasLink(p.link) ? `<a class="banner-link" href="${esc(href(p.link, ctx))}">${esc(linkLabel(p.link, t(ctx, "core.more")))}${icon("arrow", { size: 16 })}</a>` : "";
    return full("banner", `tone-${tone}`, `<div class="b-in"><p class="banner-txt">${icon("info", { size: 18 })}<span>${em(p.text)}</span></p>${link}</div>`);
  },

  text(b, ctx) {
    const p = b.props || {};
    if (!p.title && !p.body && !p.image) return "";
    const body = `<div class="text-body">${heading(p.title)}<div class="prose">${sanitize(p.body || "")}</div></div>`;
    if (!p.image) return `<div class="text${p.narrow ? " narrow" : ""}">${body}</div>`;
    return `<div class="text text-img side-${p.imageSide === "left" ? "left" : "right"}">${body}<figure class="text-pic">${imgTag(p.image, ctx, { alt: "" })}</figure></div>`;
  },

  image(b, ctx) {
    const p = b.props || {};
    if (!p.image) return "";
    const fig = `<figure class="fig${p.wide ? " wide" : ""}">${imgTag(p.image, ctx, { alt: p.alt || "" })}`
      + (p.caption || p.credit ? `<figcaption>${esc(p.caption || "")}${p.credit ? ` <span class="credit">© ${esc(p.credit)}</span>` : ""}</figcaption>` : "") + `</figure>`;
    return p.wide ? full("image", "is-wide", fig) : fig;
  },

  gallery(b, ctx) {
    const p = b.props || {};
    const items = list(p.images).filter((x) => x.image);
    if (!items.length) return "";
    const layout = ["grid", "strip", "mosaic"].includes(p.layout) ? p.layout : "grid";
    const g = `g-${esc(b.id || "x")}`;
    const tiles = items.map((x) => {
      const big = img(x.image, ctx.site, { base: ctx.base });
      const cap = [x.caption, x.credit ? `© ${x.credit}` : ""].filter(Boolean).join(" — ");
      return big ? `<a class="gal-item" href="${esc(big)}" data-lightbox="${g}" data-caption="${esc(cap)}">${imgTag(x.image, ctx, { alt: x.alt || x.caption || "" })}</a>`
        : `<span class="gal-item">${imgTag("", ctx)}</span>`;
    }).join("");
    return `${heading(p.title)}<div class="gallery gal-${layout}">${tiles}</div>`;
  },

  albums(b, ctx) {
    const p = b.props || {};
    const items = list(p.items);
    if (!items.length) return "";
    return `${heading(p.title)}<div class="grid g-3">` + items.map((a, i) => {
      const u = a.href ? href(a.href, ctx) : "";
      const inner = `<div class="alb-img">${imgTag(a.cover, ctx, { alt: "", seed: i + 3 })}</div>`
        + `<div class="alb-body"><h3>${esc(a.title || "")}</h3><p class="muted">${a.date ? esc(fmtDate(a.date, ctx.lang, "full")) : ""}`
        + `${a.count ? ` · ${icon("camera", { size: 14 })} ${+a.count}` : ""}</p></div>`;
      return u ? `<a class="alb card" href="${esc(u)}">${inner}</a>` : `<div class="alb card">${inner}</div>`;
    }).join("") + `</div>`;
  },

  cards(b, ctx) {
    const p = b.props || {};
    const items = list(p.items);
    if (!items.length) return "";
    const cols = ["2", "3", "4"].includes(String(p.columns)) ? String(p.columns) : "3";
    return head(p.title, p.intro) + `<div class="grid g-${cols}">` + items.map((c) => {
      const top = c.image ? `<div class="card-img">${imgTag(c.image, ctx, { alt: "" })}</div>` : (c.icon && icon(c.icon) ? `<span class="card-ic">${icon(c.icon, { size: 26 })}</span>` : "");
      const link = hasLink(c.link) ? `<a class="card-more" href="${esc(href(c.link, ctx))}">${esc(linkLabel(c.link, t(ctx, "core.more")))}${icon("arrow", { size: 16 })}</a>` : "";
      return `<article class="card${c.image ? " has-img" : ""}">${top}<div class="card-body"><h3>${esc(c.title || "")}</h3>${paras(c.text)}${link}</div></article>`;
    }).join("") + `</div>`;
  },

  doors(b, ctx) {
    const p = b.props || {};
    const items = list(p.items);
    if (!items.length) return "";
    return heading(p.title) + `<div class="doors">` + items.map((d) => {
      const u = hasLink(d.link) ? href(d.link, ctx) : "";
      const inner = `<span class="door-ic">${icon(d.icon && icon(d.icon) ? d.icon : "compass", { size: 26 })}</span><h3>${esc(d.title || "")}</h3>${paras(d.text)}`
        + (u ? `<span class="door-go">${esc(linkLabel(d.link, t(ctx, "core.more")))}${icon("arrow", { size: 17 })}</span>` : "");
      return u ? `<a class="door" href="${esc(u)}">${inner}</a>` : `<div class="door">${inner}</div>`;
    }).join("") + `</div>`;
  },

  cta(b, ctx) {
    const p = b.props || {};
    if (!p.title && !p.text) return "";
    const tone = ["primary", "accent", "plain"].includes(p.tone) ? p.tone : "primary";
    const plain = tone === "plain";
    return full("cta", `tone-${tone}`, `<div class="b-in"><div class="cta-box"><div class="cta-art" aria-hidden="true">${motifSvg("contours", hashSeed(p.title || "c"))}</div>`
      + `<div class="cta-txt">${p.title ? `<h2 class="b-title">${em(p.title)}</h2>` : ""}${paras(p.text)}</div>`
      + `<div class="cta-btns">${btn(p.cta, ctx, plain ? "btn-primary btn-lg" : "btn-on btn-lg", true)}${btn(p.cta2, ctx, plain ? "btn-ghost btn-lg" : "btn-on-ghost btn-lg")}</div></div></div>`);
  },

  steps(b, ctx) {
    const p = b.props || {};
    const items = list(p.items);
    if (!items.length) return "";
    return head(p.title, p.intro) + `<ol class="steps">` + items.map((s, i) =>
      `<li class="step"><span class="step-n" aria-hidden="true"><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17"/></svg><b>${i + 1}</b></span>`
      + `<div class="step-txt"><h3>${esc(s.title || "")}</h3>${paras(s.text)}</div></li>`).join("") + `</ol>`;
  },

  faq(b, ctx) {
    const p = b.props || {};
    const items = list(p.items).filter((x) => x.q);
    if (!items.length) return "";
    return `<div class="faq-wrap">${heading(p.title)}<div class="faq">` + items.map((f, i) =>
      `<details${i === 0 ? " open" : ""}><summary><span>${esc(f.q)}</span>${icon("plus", { size: 18, cls: "faq-ic" })}</summary><div class="prose">${sanitize(f.a || "")}</div></details>`).join("") + `</div></div>`;
  },

  prices(b, ctx) {
    const p = b.props || {};
    const rows = list(p.rows).filter((r) => r.label || r.price);
    if (!rows.length) return "";
    return `<div class="prices">${head(p.title, p.intro)}<div class="price-list">` + rows.map((r) =>
      `<div class="price-row"><div class="pr-label"><strong>${esc(r.label || "")}</strong>${r.note ? `<span class="muted">${esc(r.note)}</span>` : ""}</div>`
      + `<span class="pr-dots" aria-hidden="true"></span><span class="pr-price">${esc(r.price || "")}</span></div>`).join("")
      + `</div>${p.footnote ? `<div class="footnote">${paras(p.footnote)}</div>` : ""}${hasLink(p.cta) ? `<div class="b-foot">${btn(p.cta, ctx, "btn-primary", true)}</div>` : ""}</div>`;
  },

  schedule(b, ctx) {
    const p = b.props || {};
    const rows = list(p.rows);
    if (!rows.length) return "";
    return head(p.title, p.intro) + `<div class="sched">` + rows.map((r) =>
      `<div class="sched-row"><div class="sched-when"><span class="sched-day">${esc(r.day || "")}</span><span class="sched-time">${esc(clock(r.time, ctx.lang))}</span></div>`
      + `<div class="sched-what"><strong>${esc(r.title || "")}</strong>${r.place ? `<span class="muted">${icon("pin", { size: 14 })}${esc(r.place)}</span>` : ""}</div>`
      + (r.note ? `<span class="sched-note tag">${esc(r.note)}</span>` : "") + `</div>`).join("") + `</div>`;
  },

  table(b, ctx) {
    const p = b.props || {};
    const cols = p.columns ? semi(p.columns) : [];
    const rows = list(p.rows).map((r) => semi(r.cells));
    if (!cols.length && !rows.length) return "";
    return head(p.title, p.intro) + `<div class="tbl-wrap"><table class="tbl">`
      + (cols.length ? `<thead><tr>${cols.map((c) => `<th scope="col">${esc(c)}</th>`).join("")}</tr></thead>` : "")
      + `<tbody>${rows.map((r) => `<tr>${r.map((c, i) => (i === 0 ? `<th scope="row">${esc(c)}</th>` : `<td>${esc(c)}</td>`)).join("")}</tr>`).join("")}</tbody></table></div>`
      + (p.footnote ? `<div class="footnote">${paras(p.footnote)}</div>` : "");
  },

  documents(b, ctx) {
    const p = b.props || {};
    const items = list(p.items).filter((d) => d.label);
    if (!items.length) return "";
    return heading(p.title) + `<ul class="docs">` + items.map((d) => {
      const locked = d.members && !ctx.member;
      const url = d.file ? (img(d.file, ctx.site, { base: ctx.base }) || href(d.file, ctx)) : "";
      const ext = (String(d.file || "").match(/\.([a-z0-9]{2,4})(?:$|\?)/i) || [])[1];
      const meta = [d.date ? fmtDate(d.date, ctx.lang, "full") : "", d.note || ""].filter(Boolean).join(" · ");
      const inner = `<span class="doc-ic">${icon(locked ? "lock" : "file", { size: 20 })}${ext ? `<b>${esc(ext.toUpperCase())}</b>` : ""}</span>`
        + `<span class="doc-txt"><strong>${esc(d.label)}</strong>${meta ? `<span class="muted">${esc(meta)}</span>` : ""}</span>`
        + `<span class="doc-go">${locked ? `<span class="tag">${esc(t(ctx, "core.doc.members"))}</span>` : icon("download", { size: 18 })}</span>`;
      return `<li>${locked || !url ? `<div class="doc${locked ? " locked" : ""}">${inner}</div>` : `<a class="doc" href="${esc(url)}" rel="noopener"${/^https?:/.test(url) ? ' target="_blank"' : " download"}>${inner}</a>`}</li>`;
    }).join("") + `</ul>`;
  },

  video(b, ctx) {
    const p = b.props || {};
    if (!p.url) return "";
    const u = String(p.url);
    let embed = "";
    const yt = u.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,15})/);
    const vm = u.match(/vimeo\.com\/(?:video\/)?(\d{5,12})/);
    if (yt) embed = `https://www.youtube-nocookie.com/embed/${yt[1]}?autoplay=1&rel=0`;
    else if (vm) embed = `https://player.vimeo.com/video/${vm[1]}?autoplay=1&dnt=1`;
    const safe = /^https:\/\//i.test(u) ? u : "";
    return heading(p.title) + `<figure class="video">`
      + `<a class="video-poster" href="${esc(safe)}" rel="noopener" target="_blank"${embed ? ` data-embed="${esc(embed)}"` : ""} aria-label="${esc(t(ctx, "core.video.play"))}">`
      + `${imgTag(p.poster, ctx, { alt: "" })}<span class="video-play">${icon("play", { size: 30 })}</span></a>`
      + `<figcaption>${p.caption ? esc(p.caption) + " · " : ""}<span class="muted">${esc(t(ctx, embed ? "core.video.consent" : "core.video.out"))}</span></figcaption></figure>`;
  },

  team(b, ctx) {
    const p = b.props || {};
    const people = list(p.people).filter((x) => x.name);
    if (!people.length) return "";
    const initials = (n) => n.split(/\s+/).map((w) => w[0] || "").join("").slice(0, 2).toUpperCase();
    return head(p.title, p.intro) + `<div class="team">` + people.map((x) =>
      `<article class="person">${x.photo ? `<div class="person-pic">${imgTag(x.photo, ctx, { alt: x.name })}</div>` : `<div class="person-pic person-init" aria-hidden="true"><span>${esc(initials(x.name))}</span></div>`}`
      + `<div><h3>${esc(x.name)}</h3>${x.role ? `<p class="person-role">${esc(x.role)}</p>` : ""}${paras(x.text, "muted")}</div></article>`).join("") + `</div>`;
  },

  partners(b, ctx) {
    const p = b.props || {};
    const items = list(p.items).filter((x) => x.name || x.logo);
    if (!items.length) return "";
    const tiers = [];
    for (const x of items) { const k = x.tier || ""; let g = tiers.find((y) => y.k === k); if (!g) tiers.push(g = { k, list: [] }); g.list.push(x); }
    return heading(p.title) + tiers.map((g, gi) => `${g.k ? `<p class="kicker tier-k">${esc(g.k)}</p>` : ""}<div class="partners${gi === 0 && tiers.length > 1 ? " first" : ""}">`
      + g.list.map((x) => {
        const inner = x.logo ? imgTag(x.logo, ctx, { alt: x.name || "", cls: "logo-ph" }) : `<span class="partner-name">${esc(x.name)}</span>`;
        const u = x.href && /^https?:\/\//i.test(x.href) ? x.href : "";
        return u ? `<a class="partner" href="${esc(u)}" rel="noopener" target="_blank" title="${esc(x.name || "")}">${inner}</a>` : `<div class="partner" title="${esc(x.name || "")}">${inner}</div>`;
      }).join("") + `</div>`).join("");
  },

  timeline(b, ctx) {
    const p = b.props || {};
    const items = list(p.items);
    if (!items.length) return "";
    return heading(p.title) + `<ol class="tl">` + items.map((x) =>
      `<li><span class="tl-year">${esc(x.year || "")}</span><div class="tl-body"><h3>${esc(x.title || "")}</h3>${paras(x.text, "muted")}</div></li>`).join("") + `</ol>`;
  },

  quote(b, ctx) {
    const p = b.props || {};
    if (!p.text) return "";
    return `<figure class="quote${p.image ? " has-img" : ""}">${p.image ? `<div class="quote-pic">${imgTag(p.image, ctx, { alt: p.author || "" })}</div>` : ""}`
      + `<div><svg class="quote-mark" viewBox="0 0 40 30" aria-hidden="true"><path d="M2 30V18C2 8 8 2 17 0l2 4c-5 2-8 6-8 11h7v15zM22 30V18c0-10 6-16 15-18l2 4c-5 2-8 6-8 11h7v15z"/></svg>`
      + `<blockquote>${paras(p.text)}</blockquote>${p.author ? `<figcaption><strong>${esc(p.author)}</strong>${p.role ? `<span class="muted"> · ${esc(p.role)}</span>` : ""}</figcaption>` : ""}</div></figure>`;
  },

  figures(b, ctx) {
    const p = b.props || {};
    const items = list(p.items).filter((x) => x.value);
    if (!items.length) return "";
    return heading(p.title) + `<div class="figs">` + items.map((x) => `<div class="fig-n"><span class="fig-v">${esc(x.value)}</span><span class="fig-l">${esc(x.label || "")}</span></div>`).join("") + `</div>`;
  },

  lexicon(b, ctx) {
    const p = b.props || {};
    const items = list(p.items).filter((x) => x.term);
    if (!items.length) return "";
    return heading(p.title) + `<dl class="lex">` + items.map((x) => `<div class="lex-i"><dt>${esc(x.term)}</dt><dd>${esc(x.def || "")}</dd></div>`).join("") + `</dl>`;
  },

  // A piece of map for newcomers: the club's extract, else one drawn in the site's terrain, beside what one sees on it
  // (the club's own legend, else the kit's: sitekit/i18n/art.*).
  mapextract(b, ctx) {
    const p = b.props || {};
    const kind = p.mapKind === "forest" || p.mapKind === "sprint" ? p.mapKind : kindOfMap(ctx, {});
    const seed = +p.mapSeed || hashSeed(((ctx.site && ctx.site.name) || "o") + "·mx");
    const own = img(p.image, ctx.site, { base: ctx.base });
    const pic = own ? `<img src="${esc(own)}" alt="${esc(p.caption || t(ctx, "art.mx.alt"))}" loading="lazy" decoding="async">`
      : kind === "sprint" ? sprintMap(seed, { w: 900, h: 720, controls: 5, label: t(ctx, "art.mx.alt") })
        : forestMap(seed, { w: 900, h: 720, controls: 5, cell: 22, label: t(ctx, "art.mx.alt") });
    let items = list(p.items).filter((x) => x.term);
    if (!items.length) items = MX_KEY[kind].map((k) => ({ term: t(ctx, `art.mx.${kind}.${k}.t`), def: t(ctx, `art.mx.${kind}.${k}.d`), swatch: k }));
    const cap = p.caption || (own ? "" : t(ctx, "art.mx.drawn"));
    const sw = (x) => (x.swatch && x.swatch !== "none" && MX_SWATCH.includes(x.swatch) ? `<span class="mx-sw mx-sw-${x.swatch}" aria-hidden="true"></span>` : "");
    return head(p.title, p.intro) + `<div class="mx${own ? " mx-own" : ""}"><figure class="mx-map"><div class="mx-paper">${pic}</div>${cap ? `<figcaption>${esc(cap)}</figcaption>` : ""}</figure>`
      + `<dl class="mx-key">` + items.map((x) => `<div class="mx-i"><dt>${sw(x)}<span>${esc(x.term)}</span></dt>${x.def ? `<dd>${esc(x.def)}</dd>` : ""}</div>`).join("") + `</dl></div>`;
  },

  shop(b, ctx) {
    const p = b.props || {};
    const items = list(p.items).filter((x) => x.name);
    if (!items.length) return "";
    return head(p.title, p.intro) + `<div class="grid g-4 shop">` + items.map((x, i) =>
      `<article class="card shop-i"><div class="card-img">${imgTag(x.image, ctx, { alt: x.name, motif: "flags", seed: i + 1 })}</div><div class="card-body">`
      + `<h3>${esc(x.name)}</h3>${x.price ? `<p class="shop-price">${esc(x.price)}</p>` : ""}${x.note ? `<p class="muted">${esc(x.note)}</p>` : ""}</div></article>`).join("") + `</div>`;
  },

  notices(b, ctx) {
    const p = b.props || {};
    const items = list(p.items).filter((x) => x.title || x.text);
    if (!items.length) return "";
    return heading(p.title) + `<div class="notices">` + items.map((x) =>
      `<article class="notice">${x.tag ? `<span class="tag tag-accent">${esc(x.tag)}</span>` : ""}<h3>${esc(x.title || "")}</h3>${paras(x.text, "muted")}</article>`).join("") + `</div>`;
  },

  posts(b, ctx) {
    const p = b.props || {};
    const site = ctx.site || {};
    const html = renderPostList(site, ctx.posts, ctx, { layout: p.layout, count: +p.count || 0, category: p.category || "" });
    if (!html) return ctx.preview ? `${heading(p.title)}<p class="b-empty">${esc(t(ctx, "core.posts.empty"))}</p>` : "";
    const news = newsPage(site);
    const all = news && ctx.page !== news && +p.count ? `<a class="btn btn-ghost btn-sm" href="${esc(href(news.slug, ctx))}">${esc(t(ctx, "core.post.all"))}${icon("arrow", { size: 16 })}</a>` : "";
    return `<header class="b-head row">${heading(p.title)}${all}</header>${html}`;
  },

  contact(b, ctx) {
    const p = b.props || {};
    const site = ctx.site || {};
    if (site.settings && site.settings.contact === false) return "";
    const subj = list(p.subjects).filter((s) => s.label);
    const id = esc(b.id || "c");
    const mail = site.identity && site.identity.mail;
    return `<div class="contact"><div class="contact-side">${heading(p.title || t(ctx, "core.contact.title"))}${paras(p.intro)}`
      + (mail ? `<p class="contact-line">${icon("mail", { size: 18 })}<a href="mailto:${esc(mail)}">${esc(mail)}</a></p>` : "")
      + (site.identity && site.identity.address ? `<p class="contact-line">${icon("pin", { size: 18 })}<span>${esc(site.identity.address).replace(/\n/g, "<br>")}</span></p>` : "") + `</div>`
      + `<form class="form" data-contact method="post" action="/api/sites/contact"${site.demo ? " data-demo" : ctx.privatePreview ? ' data-demo="preview"' : ""} novalidate>`
      + `<input type="hidden" name="site" value="${esc(site.slug || (ctx.base || "").replace(/^\//, ""))}">`
      + (subj.length ? `<label class="fld"><span>${esc(t(ctx, "core.contact.subject"))}</span><select name="subject" id="${id}-s">${subj.map((s, i) => `<option value="${i}">${esc(s.label)}</option>`).join("")}</select></label>` : "")
      + `<div class="fld-row"><label class="fld"><span>${esc(t(ctx, "core.contact.name"))}</span><input name="name" autocomplete="name" required maxlength="120"></label>`
      + `<label class="fld"><span>${esc(t(ctx, "core.contact.mail"))}</span><input name="mail" type="email" autocomplete="email" required maxlength="200"></label></div>`
      + `<label class="fld"><span>${esc(t(ctx, "core.contact.message"))}</span><textarea name="message" rows="6" required maxlength="5000"></textarea></label>`
      + `<label class="hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>`
      + (ctx.turnstile ? `<div class="cf-turnstile" data-sitekey="${esc(ctx.turnstile)}"></div>` : "")
      + `<div class="form-foot"><button class="btn btn-primary btn-lg" type="submit">${icon("mail", { size: 18 })}${esc(t(ctx, "core.contact.send"))}</button>`
      + `<p class="form-note muted">${esc(t(ctx, "core.contact.privacy"))}</p></div><p class="form-msg" role="status" aria-live="polite"></p></form></div>`;
  },

  location(b, ctx) {
    const p = b.props || {};
    const lat = +p.lat, lon = +p.lon, has = isFinite(lat) && isFinite(lon) && !!(lat || lon);
    if (!p.address && !has && !p.access) return "";
    const coords = has ? `${lat.toFixed(5)},${lon.toFixed(5)}` : "";
    const osm = has ? `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=16/${lat}/${lon}` : "";
    const gm = has ? `https://www.google.com/maps/dir/?api=1&destination=${coords}` : (p.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.address)}` : "");
    return `<div class="loc"><div class="loc-card">${heading(p.title)}${p.address ? `<p class="loc-addr">${icon("pin", { size: 20 })}<span>${esc(p.address).replace(/\n/g, "<br>")}</span></p>` : ""}`
      + (has ? `<p class="loc-gps mono">${esc(coords)}</p>` : "")
      + `<div class="loc-btns">${gm ? `<a class="btn btn-primary" href="${esc(gm)}" rel="noopener" target="_blank">${icon("route", { size: 17 })}${esc(t(ctx, "core.loc.route"))}</a>` : ""}`
      + (osm ? `<a class="btn btn-ghost" href="${esc(osm)}" rel="noopener" target="_blank">${icon("map", { size: 17 })}OpenStreetMap</a>` : "") + `</div>`
      + (p.access ? `<div class="loc-access prose">${sanitize(p.access)}</div>` : "") + `</div>`
      + `<div class="loc-art" aria-hidden="true">${forestMap(hashSeed(p.address || coords), { w: 700, h: 480, course: false })}<span class="loc-pin">${icon("pin", { size: 44, weight: 2 })}</span></div></div>`;
  },

  social(b, ctx) {
    const p = b.props || {};
    const s = (ctx.site && ctx.site.identity && ctx.site.identity.socials) || {};
    const names = { instagram: "Instagram", facebook: "Facebook", strava: "Strava", youtube: "YouTube" };
    const ks = Object.keys(names).filter((k) => s[k] && /^https:\/\//i.test(s[k]));
    if (!ks.length) return "";
    return heading(p.title) + `<div class="social">` + ks.map((k) => `<a class="social-i" href="${esc(s[k])}" rel="noopener" target="_blank">${icon(k, { size: 26 })}<span>${names[k]}</span>${icon("external", { size: 14 })}</a>`).join("") + `</div>`;
  },

  alerts(b, ctx) {
    const p = b.props || {};
    const base = ctx.base || "";
    const origin = ctx.origin || "https://ozimut.com";
    const ics = `${base}/agenda.ics`, webcal = `webcal://${origin.replace(/^https?:\/\//, "")}${ics}`;
    return `<div class="alerts"><div class="alerts-ic">${icon("bolt", { size: 26 })}</div><div class="alerts-txt">${heading(p.title || t(ctx, "core.alerts.title"))}${paras(p.text)}</div><div class="alerts-btns">`
      + `<a class="btn btn-primary" href="${esc(webcal)}">${icon("calendar", { size: 17 })}${esc(t(ctx, "core.alerts.ics"))}</a>`
      + `<a class="btn btn-ghost" href="${esc(base + "/feed.xml")}">${icon("rss", { size: 17 })}${esc(t(ctx, "core.alerts.rss"))}</a></div></div>`;
  },

  programme(b, ctx) {
    const p = b.props || {};
    const days = list(p.days).filter((d) => d.day || list(d.items).length);
    if (!days.length) return "";
    const id = esc(b.id || "p");
    const many = days.length > 1;
    const tabs = many ? `<div class="tabs" role="tablist" data-tabs="${id}">${days.map((d, i) => `<button type="button" role="tab" id="${id}-t${i}" aria-controls="${id}-p${i}" aria-selected="${i === 0}"${i ? ' tabindex="-1"' : ""}>${esc(d.day || String(i + 1))}</button>`).join("")}</div>` : "";
    return heading(p.title) + tabs + days.map((d, i) =>
      `<div class="prog"${many ? ` role="tabpanel" id="${id}-p${i}" aria-labelledby="${id}-t${i}"${i ? " hidden" : ""}` : ""}>`
      + (many ? "" : `<h3 class="prog-day">${esc(d.day || "")}</h3>`)
      + list(d.items).map((x) => `<div class="prog-row"><span class="prog-time">${esc(clock(x.time, ctx.lang))}</span>`
        + `<div class="prog-what"><strong>${esc(x.title || "")}</strong>${paras(x.text, "muted")}</div></div>`).join("") + `</div>`).join("");
  },

  stages(b, ctx) {
    const p = b.props || {};
    const items = list(p.items);
    if (!items.length) return "";
    return heading(p.title) + `<div class="stages">` + items.map((s, i) => {
      const tone = ["a", "b", "c"].includes(s.tone) ? s.tone : ["a", "b", "c"][i % 3];
      const sprint = /sprint|ville|urba|city|stadt|ciudad/i.test(`${s.title} ${s.tag} ${s.facts}`);
      const seed = hashSeed(s.title || "s") + i;
      const art = s.image ? imgTag(s.image, ctx, { alt: "" }) : `<span class="ph ph-map">${sprint ? sprintMap(seed, { w: 600, h: 380, controls: 4 }) : forestMap(seed, { w: 600, h: 380, controls: 3, cell: 18, levels: 10 })}</span>`;
      const facts = semi(s.facts).filter(Boolean);
      return `<article class="stage tone-${tone}"><div class="stage-top"><p class="kicker">${esc([s.tag, s.date].filter(Boolean).join(" · "))}</p>`
        + `<h3 class="stage-title">${esc(s.title || "")}</h3>${s.place ? `<p class="stage-place">${icon("pin", { size: 15 })}${esc(s.place)}</p>` : ""}${paras(s.text, "muted")}</div>`
        + `<div class="stage-art">${art}</div>`
        + (facts.length ? `<dl class="stage-facts">${facts.map((f) => { const m = f.match(/^(\S+(?:\s[a-zA-Z%]{1,3})?)\s+(.*)$/); return `<div><dd>${esc(m ? m[1] : f)}</dd><dt>${esc(m ? m[2] : "")}</dt></div>`; }).join("")}</dl>` : "")
        + `</article>`;
    }).join("") + `</div>`;
  },

  countdown(b, ctx) {
    const p = b.props || {};
    const day = toDay(p.date);
    if (!day) return "";
    const tm = /^\d{1,2}:\d{2}$/.test(p.time || "") ? p.time.padStart(5, "0") : "00:00";
    const iso = `${p.date}T${tm}:00${parisOffset(p.date)}`;
    const now = ctx.now ? new Date(ctx.now) : new Date();
    const left = Math.max(0, Math.floor((Date.parse(iso) - now.getTime()) / 1000));
    const done = left === 0;
    const d = Math.floor(left / 86400), h = Math.floor((left % 86400) / 3600), m = Math.floor((left % 3600) / 60), s = left % 60;
    const cell = (v, u) => `<span class="cd-c"><b data-cd="${u}">${String(v).padStart(2, "0")}</b><small>${esc(t(ctx, `core.cd.${u}`))}</small></span>`;
    return `<div class="cd" data-countdown="${esc(iso)}"${done ? " data-done" : ""}><div class="cd-head">${p.title ? `<p class="kicker cd-k">${esc(p.title)}</p>` : ""}`
      + `<p class="cd-when">${esc(fmtDate(p.date, ctx.lang, "long"))}${p.time ? ` · ${esc(fmtTime(p.time, ctx.lang))}` : ""}</p></div>`
      + `<div class="cd-cells"${done ? " hidden" : ""}>${cell(d, "d")}${cell(h, "h")}${cell(m, "m")}${cell(s, "s")}</div>`
      + `<p class="cd-done"${done ? "" : " hidden"}>${esc(p.done || t(ctx, "core.cd.done"))}</p></div>`;
  },

  lodging(b, ctx) {
    const p = b.props || {};
    const items = list(p.items).filter((x) => x.name);
    if (!items.length) return "";
    const ic = (k) => (/camp|tente|tent|zelt/i.test(k) ? "tent" : /gîte|gite|hôtel|hotel|chambre|bed|lodg|herberge|albergue/i.test(k) ? "bed" : /parking|car/i.test(k) ? "car" : "pin");
    return head(p.title, p.intro) + `<div class="grid g-3 lodging">` + items.map((x) => {
      const u = x.href && /^https?:\/\//i.test(x.href) ? x.href : "";
      return `<article class="card lodge"><div class="card-body"><p class="lodge-top"><span class="card-ic">${icon(ic(x.kind || ""), { size: 22 })}</span>${x.kind ? `<span class="tag">${esc(x.kind)}</span>` : ""}${x.distance ? `<span class="lodge-d mono">${esc(x.distance)}</span>` : ""}</p>`
        + `<h3>${esc(x.name)}</h3>${paras(x.text, "muted")}${u ? `<a class="card-more" href="${esc(u)}" rel="noopener" target="_blank">${esc(t(ctx, "core.lodging.site"))}${icon("external", { size: 15 })}</a>` : ""}</div></article>`;
    }).join("") + `</div>`;
  },

  areamap(b, ctx) {
    const p = b.props || {};
    const map = ctx.site && ctx.site.maps && ctx.site.maps[p.map];
    const marks = list(p.markers);
    if (!map) return ctx.preview ? `${heading(p.title)}<p class="b-empty">${esc(t(ctx, "core.map.missing", { key: p.map || "?" }))}</p>` : (marks.length ? head(p.title, p.intro) + legend(marks, ctx) : "");
    return head(p.title, p.intro) + `<div class="amap" data-amap><div class="amap-art">${areaMap(map, marks, { label: p.title || "" })}</div>${legend(marks, ctx)}</div>`;
  },

  html(b, ctx) {
    const p = b.props || {};
    const h = sanitize(p.html || "");
    return h ? `<div class="prose">${h}</div>` : "";
  },
};

function legend(marks, ctx) {
  if (!marks.length) return "";
  return `<ol class="amap-list">` + marks.map((m, i) => `<li data-mk="${i}" tabindex="0"><span class="amap-n">${i + 1}</span><div><strong>${esc(m.label || "")}</strong>`
    + `${m.kind ? ` <span class="tag">${esc(m.kind)}</span>` : ""}${paras(m.text, "muted")}`
    + `${hasLink(m.link) ? `<a class="card-more" href="${esc(href(m.link, ctx))}">${esc(linkLabel(m.link, t(ctx, "core.more")))}${icon("arrow", { size: 15 })}</a>` : ""}</div></li>`).join("") + `</ol>`;
}
// Paris's UTC offset on a day: +02:00 from the last Sunday of March to the last Sunday of October.
export function parisOffset(day) {
  const d = toDay(day);
  if (!d) return "+01:00";
  const y = d.getUTCFullYear();
  const lastSun = (m) => { const x = new Date(Date.UTC(y, m + 1, 0)); x.setUTCDate(x.getUTCDate() - x.getUTCDay()); return x; };
  return d >= lastSun(2) && d < lastSun(9) ? "+02:00" : "+01:00";
}
