// docs/sites/design.md « Rendering » — a club site's page as one HTML document, the same code on the server (the serving
// Function) and in the builder (its preview). Pure string building: no DOM, no fetch, nothing outside sitekit/.
//
// ctx = { lang, state: "before"|"during"|"after"|null, member: bool, user?: { name }, data, posts, post?, base: "/<name>",
//         assets: "/assets/sitekit", build, now, preview?: bool, keep?: query string, stateForced?: bool,
//         turnstile?: site key, parentBase?: "/<parent>", section?: members' section, origin?: "https://ozimut.com",
//         privatePreview?: bool — an administrator's private preview (docs/sites/design.md « Private previews »): a thin bar on
//         every page, noindex/nofollow, no referrer, its contact form sends nothing }
// The block modules get (block, ctx) with ctx.site set, block.props already merged with block.tr[lang]. A renderer returns
// the block's inner HTML (put in a centred container, `.b-in`) or a whole `<section class="b …">` of its own (full
// width: heroes, bands).
import { BLOCKS, PAGE_RESERVED } from "./schema.js";
import { esc, attr, icon, img, href, t, fmtDate, parisDay, toDay } from "./util.js";
import { themeCss, fontLinks, resolveTheme } from "./theme.js";
import { sanitize, plainText } from "./sanitize.js";
import { render as edRender, newsPage, renderPostList } from "./blocks/editorial.js";
export { newsPage, renderPostList };
import { render as liveRender } from "./blocks/live.js";
import { render as comRender } from "./blocks/committee.js";
import { render as evRender } from "./blocks/event.js";
// the blocks added on 2026-12-01 (owner's second list): one module each, any family (looked up by type after the family's)
import { render as linksRender, renderSearch, searchForm } from "./blocks/links.js";
import { render as albumsRender, albumPage } from "./blocks/albums.js";
import { render as newsletterRender } from "./blocks/newsletter.js";
import { letterMain } from "./letter.js";
import { render as domaRender } from "./blocks/doma.js";
import { render as shopRender } from "./blocks/shop.js";
import { render as gamesRender } from "./blocks/games.js";
import { renderMembers } from "./membershell.js";

// The inline scripts a page carries, all in <head>, so that the serving Function can allow them by their hash
// (Content-Security-Policy script-src 'sha256-…'). Change one, and its hash changes with it.
export const THEME_SCRIPT = "(function(){try{var d=document.documentElement;d.className=d.className.replace('no-js','js');var m=localStorage.getItem('ozsite.theme');if(m==='light'||m==='dark')d.setAttribute('data-theme',m);}catch(e){}})();";
export const INLINE_SCRIPTS = [THEME_SCRIPT];

const RENDER = { ed: edRender, live: liveRender, com: comRender, ev: evRender };
const EXTRA = { ...linksRender, ...albumsRender, ...newsletterRender, ...domaRender, ...shopRender, ...gamesRender };
const STATE_WORD = { before: "avant", during: "pendant", after: "apres" };
export const STATE_OF_WORD = { avant: "before", pendant: "during", apres: "after", "après": "after" };   // i18n-ignore (the address's words)

// ---- state, pages ------------------------------------------------------------------------------------------------------
// An event site's state on `now` (Paris day): "before" | "during" | "after"; null for any other site.
export function stateOf(site, now = new Date()) {
  if (!site || !site.event || !site.event.start) return null;
  const day = parisDay(now instanceof Date ? now : new Date(now));
  const end = site.event.end || site.event.start;
  if (day < site.event.start) return "before";
  if (day > end) return "after";
  return "during";
}
// pageOf(site, path) → { kind: "page"|"post"|"members"|"legal"|"none", page?, slug? }. path: "" the home page, "agenda",
// "a/<post>", "membres[/<section>]", "mentions-legales".
export function pageOf(site, path = "") {
  const p = String(path || "").replace(/^\/+|\/+$/g, "").split("?")[0];
  const pages = (site && site.pages) || [];
  if (!p) return pages.length ? { kind: "page", page: pages[0] } : { kind: "none" };
  const [head, ...rest] = p.split("/");
  if (head === "membres") return { kind: "members", section: rest.join("/") };
  if (head === "mentions-legales") return { kind: "legal" };
  if (head === "recherche" && !rest.length) return { kind: "search" };                             // docs/sites/design.md « Search »
  if (head === "a" && rest.length) return { kind: "post", slug: rest.join("/") };
  if (head === "albums" && rest.length <= 1) return { kind: "album", album: rest[0] || "" };     // docs/sites/design.md « Albums »
  if (head === "lettre" && rest.length <= 1) return { kind: "letter", n: Number(rest[0] || 0) };   // docs/sites/design.md « Newsletter »
  if (PAGE_RESERVED.includes(head)) return { kind: "none" };
  const page = pages.find((x, i) => i > 0 && x.slug === p) || pages.find((x) => x.slug === p);
  return page ? { kind: "page", page } : { kind: "none" };
}
const pageSlug = (site, page) => ((site.pages || [])[0] === page ? "" : page.slug);
const pageTitle = (page, lang) => (page && ((page.tr && page.tr[lang] && page.tr[lang].title) || page.title)) || "";
const langOf = (site, lang) => {
  const langs = site.langs && site.langs.length ? site.langs : [site.lang || "fr"];
  return langs.includes(lang) ? lang : (site.lang || langs[0] || "fr");
};
const famLabel = (ctx, fam) => t(ctx, `core.fam.${fam}`);

// ---- blocks ------------------------------------------------------------------------------------------------------------
function propsOf(block, lang, site) {
  const base = block.props || {};
  if (!block.tr || !lang || lang === (site.lang || "fr") || !block.tr[lang]) return base;
  const out = { ...base };
  for (const [k, v] of Object.entries(block.tr[lang])) if (v != null && v !== "") out[k] = v;
  return out;
}
function reserved(ctx) {
  return `<div class="reserved">${icon("lock", { size: 22 })}<div><strong>${esc(t(ctx, "core.members.title"))}</strong>`
    + `<p>${esc(t(ctx, "core.members.text"))}</p></div>`
    + `<a class="btn btn-quiet" href="${esc(href("membres", ctx))}">${esc(t(ctx, "core.members.signin"))}</a></div>`;
}
function placeholderBlock(type, ctx, why) {
  return `<div class="b-ph">${icon("grid", { size: 18 })}<span>${esc(t(ctx, why || "core.preview.missing", { type }))}</span></div>`;
}
// renderBlock(site, block, ctx) → the block's <section> ("" when nothing is to be drawn).
export function renderBlock(site, block, ctx = {}) {
  if (!block || !block.type) return "";
  ctx = ctx.site === site ? ctx : { ...ctx, site };
  const def = BLOCKS[block.type];
  const prev = !!ctx.preview;
  if (block.hidden && !prev) return "";
  if (ctx.state && Array.isArray(block.when) && block.when.length && !block.when.includes(ctx.state) && !prev) return "";
  const fam = def ? def.family : "ed";
  const id = esc(block.id || block.type);
  const label = `${block.type} · ${famLabel(ctx, fam)}`;
  const open = (cls = "") => `<section class="b b-${esc(block.type)}${cls}" data-b="${esc(block.type)}" data-fam="${fam}" id="b-${id}" data-label="${esc(label)}">`;
  const flags = (block.hidden ? " is-hidden" : "") + (ctx.state && Array.isArray(block.when) && block.when.length && !block.when.includes(ctx.state) ? " is-off" : "");
  if (block.members && !ctx.member) return `${open(" b-reserved" + flags)}<div class="b-in">${reserved(ctx)}</div></section>`;
  const fn = def && ((RENDER[fam] && RENDER[fam][block.type]) || EXTRA[block.type]);
  if (!fn) return prev ? `${open(" b-missing" + flags)}<div class="b-in">${placeholderBlock(block.type, ctx)}</div></section>` : "";
  let inner = "";
  try {
    inner = fn({ ...block, props: propsOf(block, ctx.lang, site) }, ctx) || "";
  } catch (e) {
    return prev ? `${open(" b-missing" + flags)}<div class="b-in">${placeholderBlock(block.type, ctx, "core.preview.error")}</div></section>` : "";
  }
  if (!inner) return prev ? `${open(" b-empty-prev" + flags)}<div class="b-in">${placeholderBlock(block.type, ctx, "core.preview.empty")}</div></section>` : "";
  if (/^\s*<section\s+class="b[\s"]/.test(inner)) {
    // a full-width block wrote its own section: give it the attributes it may have left out
    return inner.replace(/^\s*<section\s+class="b([^"]*)"([^>]*)>/, (m, c, rest) => {
      let a = rest;
      if (!/\sdata-b=/.test(a)) a += ` data-b="${esc(block.type)}"`;
      if (!/\sdata-fam=/.test(a)) a += ` data-fam="${fam}"`;
      if (!/\sid=/.test(a)) a += ` id="b-${id}"`;
      if (!/\sdata-label=/.test(a)) a += ` data-label="${esc(label)}"`;
      return `<section class="b${c}${flags}"${a}>`;
    });
  }
  return `${open(flags)}<div class="b-in">${inner}</div></section>`;
}

// ---- posts -------------------------------------------------------------------------------------------------------------
// renderPost(site, post, ctx) → the article's <main> content.
export function renderPost(site, post, ctx = {}) {
  ctx = ctx.site === site ? ctx : { ...ctx, site };
  const L = ctx.lang;
  const tr = (post.tr && post.tr[L]) || {};
  const title = tr.title || post.title || "", html = tr.html || post.html || "";
  const cover = img(post.cover, site, { base: ctx.base });
  const news = newsPage(site);
  const back = news ? href(news.slug, ctx) : href("", ctx);
  const cats = (post.cats || []).map((c) => `<span class="tag">${esc(c)}</span>`).join("");
  return `<article class="post" data-b="post" data-fam="ed" data-label="article">`
    + `<header class="post-head wrap-narrow"><a class="post-back" href="${esc(back)}">${icon("arrow-left", { size: 16 })} ${esc(t(ctx, news ? "core.post.back" : "core.home"))}</a>`
    + (cats ? `<div class="post-cats">${cats}</div>` : "")
    + `<h1 class="post-title">${esc(title)}</h1>`
    + `<p class="post-meta">${post.at ? `<time datetime="${esc(String(post.at).slice(0, 10))}">${esc(fmtDate(post.at, L, "full"))}</time>` : ""}`
    + (post.author ? ` · ${esc(t(ctx, "core.post.by", { author: post.author }))}` : "") + `</p></header>`
    + (cover ? `<figure class="post-cover wrap-wide"><span class="ph"><img src="${esc(cover)}" alt="" loading="eager"></span></figure>` : "")
    + `<div class="post-body prose wrap-narrow">${sanitize(html)}</div>`
    + `<footer class="post-foot wrap-narrow"><a class="btn btn-quiet" href="${esc(back)}">${icon("arrow-left", { size: 16 })} ${esc(t(ctx, news ? "core.post.all" : "core.home"))}</a></footer>`
    + `</article>`;
}
// ---- header and footer -------------------------------------------------------------------------------------------------
function brandMark(site) {
  // a monogram in a compass ring, when the club has no logo yet
  const words = String(site.short || site.name || "O").split(/[\s\-'’]+/).filter((w) => /^[A-Za-z0-9À-ÿ]/.test(w) && !/^(de|du|des|la|le|les|et|d|l|of|the)$/i.test(w));
  const s = esc((words.length > 1 ? words.slice(0, 3).map((w) => w[0]).join("") : (words[0] || "O").slice(0, 3)).toUpperCase());
  return `<svg class="mark" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21" class="mark-ring"/>`
    + `<path class="mark-tick" d="M24 1.5v6M24 40.5v6M1.5 24h6M40.5 24h6"/><path class="mark-flag" d="M13 13h22v22H13z"/><path class="mark-flag2" d="M13 13l22 22V13z"/>`
    + `<text x="24" y="${s.length > 2 ? 28.2 : 29.5}" text-anchor="middle" font-size="${s.length > 2 ? 11.5 : 15}" class="mark-txt">${s}</text></svg>`;
}
function brand(site, ctx) {
  const id = site.identity || {};
  const logo = img(id.logo, site, { base: ctx.base }), dark = img(id.logoDark, site, { base: ctx.base });
  const pic = logo
    ? `<img class="logo logo-light" src="${esc(logo)}" alt="" height="44">${dark ? `<img class="logo logo-dark" src="${esc(dark)}" alt="" height="44">` : ""}`
    : brandMark(site);
  const tag = site.tagline ? `<span class="brand-tag">${esc(site.tagline)}</span>` : "";
  return `<a class="brand" href="${esc(href("", ctx))}" aria-label="${esc(site.name || "")}">${pic}`
    + `<span class="brand-txt"><span class="brand-name">${esc(site.short || site.name || "")}</span>${tag}</span></a>`;
}
function navItems(site, ctx, current) {
  const items = [];
  for (const n of site.nav || []) {
    if (!n || n.hidden) continue;
    const page = (site.pages || []).find((p) => p.slug === n.page) || ((site.pages || [])[0] && n.page === "" ? site.pages[0] : null);
    if (!page || page.hidden) continue;
    const label = (n.tr && n.tr[ctx.lang] && n.tr[ctx.lang].label) || n.label || pageTitle(page, ctx.lang);
    items.push({ label, url: href(pageSlug(site, page), ctx), current: page === current, cta: !!n.cta, members: !!page.members });
  }
  return items;
}
function langSwitch(site, ctx, path) {
  const langs = site.langs || [];
  if (langs.length < 2) return "";
  return `<div class="langs" role="group" aria-label="${esc(t(ctx, "core.lang"))}">` + langs.map((l) => {
    const q = [];
    if (l !== (site.lang || "fr")) q.push(`lang=${l}`);
    if (ctx.keep) for (const part of ctx.keep.split("&")) if (part && !part.startsWith("lang=")) q.push(part);
    const u = `${ctx.base || ""}${path ? "/" + path : ""}` + (q.length ? "?" + q.join("&") : "");
    return `<a href="${esc(u || "/")}" hreflang="${l}" lang="${l}"${l === ctx.lang ? ' aria-current="true" class="on"' : ""}>${l.toUpperCase()}</a>`;
  }).join("") + `</div>`;
}
function header(site, ctx, current, path, layout) {
  const items = navItems(site, ctx, current);
  const nav = items.filter((x) => !x.cta).map((x) => `<li><a href="${esc(x.url)}"${x.current ? ' aria-current="page"' : ""}>${esc(x.label)}${x.members ? icon("lock", { size: 13, cls: "nav-lock" }) : ""}</a></li>`).join("");
  const cta = items.filter((x) => x.cta).map((x) => `<a class="btn btn-primary hd-cta" href="${esc(x.url)}">${esc(x.label)}</a>`).join("");
  const members = site.settings && site.settings.membersArea
    ? `<a class="hd-members" href="${esc(href("membres", ctx))}">${icon("users", { size: 17 })}<span>${esc(t(ctx, "core.membersArea"))}</span></a>` : "";
  const tools = `<div class="hd-tools">${langSwitch(site, ctx, path)}`
    + `<button class="hd-theme" type="button" data-theme-toggle aria-label="${esc(t(ctx, "core.theme"))}" title="${esc(t(ctx, "core.theme"))}">${icon("moon", { size: 18, cls: "i-moon" })}${icon("sun", { size: 18, cls: "i-sun" })}</button>`
    + searchBox(ctx)
    + `${cta}<button class="hd-burger" type="button" data-menu aria-expanded="false" aria-controls="site-nav" aria-label="${esc(t(ctx, "core.menu"))}">${icon("menu", { size: 22, cls: "i-open" })}${icon("close", { size: 22, cls: "i-close" })}</button></div>`;
  const parent = ctx.parentBase || (site.event && site.event.parent ? "/" + site.event.parent : "");
  const util = (parent || members || (site.identity && site.identity.org))
    ? `<div class="hd-util"><div class="hd-util-in">`
      + (parent ? `<a class="hd-parent" href="${esc(parent)}">${icon("arrow-left", { size: 14 })}${esc(t(ctx, "core.parent"))}</a>` : `<span class="hd-org">${site.identity && site.identity.org ? esc(t(ctx, site.kind === "committee" ? "core.affiliatedCom" : "core.affiliated", { org: site.identity.org })) : ""}</span>`)
      + `${members}</div></div>` : "";
  const navHtml = `<nav class="hd-nav" id="site-nav" aria-label="${esc(t(ctx, "core.nav"))}"><ul>${nav}</ul>`
    + `<div class="hd-nav-extra">${searchForm(ctx, { cls: "lk-search hd-search-m", id: "q-menu" })}${members}</div></nav>`;
  return `<header class="hd hd-${esc(layout)}" data-header>${layout === "rail" ? "" : util}<div class="hd-in">${brand(site, ctx)}${navHtml}${tools}</div></header>`;
}
// The header's search: a button that opens the field (a <details>, no script needed); the menu holds its own on phones.
function searchBox(ctx) {
  if (ctx.noSearch) return "";
  return `<details class="hd-search"><summary aria-label="${esc(t(ctx, "lk.search.open"))}" title="${esc(t(ctx, "lk.search.open"))}">${icon("search", { size: 18 })}</summary>`
    + `<div class="hd-search-pop">${searchForm(ctx, { cls: "lk-search", id: "q-head" })}</div></details>`;
}
const SOCIAL = { instagram: "Instagram", facebook: "Facebook", strava: "Strava", youtube: "YouTube" };
export function socialLinks(site, cls = "socials") {
  const s = (site.identity && site.identity.socials) || {};
  const out = Object.keys(SOCIAL).filter((k) => s[k] && /^https:\/\//i.test(s[k]))
    .map((k) => `<a href="${esc(s[k])}" rel="noopener" target="_blank" aria-label="${SOCIAL[k]}" title="${SOCIAL[k]}">${icon(k, { size: 20 })}</a>`).join("");
  return out ? `<div class="${cls}">${out}</div>` : "";
}
function footer(site, ctx) {
  const id = site.identity || {};
  const items = navItems(site, ctx, null);
  const year = String(ctx.now ? new Date(ctx.now).getUTCFullYear() : new Date().getUTCFullYear());
  const parent = ctx.parentBase || (site.event && site.event.parent ? "/" + site.event.parent : "");
  const contactBits = [
    id.address ? `<p class="ft-addr">${icon("pin", { size: 16 })}<span>${esc(id.address).replace(/\n/g, "<br>")}</span></p>` : "",
    id.mail ? `<p>${icon("mail", { size: 16 })}<a href="mailto:${esc(id.mail)}">${esc(id.mail)}</a></p>` : "",
  ].join("");
  return `<footer class="ft"><div class="ft-in">`
    + `<div class="ft-brand">${brand(site, ctx)}${site.tagline ? "" : ""}${contactBits}${socialLinks(site)}</div>`
    + (items.length ? `<nav class="ft-nav" aria-label="${esc(t(ctx, "core.navFoot"))}"><ul>${items.map((x) => `<li><a href="${esc(x.url)}">${esc(x.label)}</a></li>`).join("")}</ul></nav>` : "")
    + `<div class="ft-side">`
    + (site.settings && site.settings.membersArea ? `<a class="btn btn-ghost" href="${esc(href("membres", ctx))}">${icon("lock", { size: 16 })} ${esc(t(ctx, "core.membersArea"))}</a>` : "")
    + (parent ? `<a class="ft-parent" href="${esc(parent)}">${icon("arrow-left", { size: 14 })} ${esc(t(ctx, "core.parent"))}</a>` : "")
    + `<a class="ft-feed" href="${esc((ctx.base || "") + "/feed.xml")}">${icon("rss", { size: 15 })} ${esc(t(ctx, "core.feed"))}</a>`
    + `</div></div><div class="ft-bottom"><div class="ft-bottom-in"><span>© ${year} ${esc(site.name || "")}</span>`
    + `<a href="${esc(href("mentions-legales", ctx))}">${esc(t(ctx, "core.legal"))}</a>`
    + `<a class="ft-oz" href="https://ozimut.com/" rel="noopener">${esc(t(ctx, "core.powered"))} <b><span class="oz-o">O</span>zimut</b></a></div></div></footer>`;
}
function demoBar(site, ctx, path) {
  if (!site.demo) return "";
  const q = (k, v) => {
    const parts = [];
    if (ctx.lang !== (site.lang || "fr")) parts.push(`lang=${ctx.lang}`);
    const st = k === "etat" ? v : (ctx.stateForced && ctx.state ? STATE_WORD[ctx.state] : "");
    if (st) parts.push(`etat=${st}`);
    const vu = k === "vue" ? v : (ctx.member ? "membre" : "");
    if (vu) parts.push(`vue=${vu}`);
    return `${ctx.base || ""}${path ? "/" + path : ""}` + (parts.length ? "?" + parts.join("&") : "");
  };
  let sw = "";
  if (site.kind === "event" && site.event) {
    sw += `<div class="db-seg" role="group" aria-label="${esc(t(ctx, "core.demo.state"))}"><span class="db-lbl">${esc(t(ctx, "core.demo.state"))}</span>`
      + ["before", "during", "after"].map((s) => `<a href="${esc(q("etat", STATE_WORD[s]))}"${ctx.state === s ? ' aria-current="true" class="on"' : ""}>${esc(t(ctx, `core.state.${s}`))}</a>`).join("") + `</div>`;
  }
  if (site.settings && site.settings.membersArea) {
    sw += `<div class="db-seg" role="group"><a href="${esc(q("vue", ""))}"${!ctx.member ? ' aria-current="true" class="on"' : ""}>${esc(t(ctx, "core.demo.visitor"))}</a>`
      + `<a href="${esc(q("vue", "membre"))}"${ctx.member ? ' aria-current="true" class="on"' : ""}>${esc(t(ctx, "core.demo.member"))}</a></div>`;
  }
  return `<div class="demobar" data-demobar><div class="db-in"><p class="db-note"><strong>${esc(t(ctx, "core.demo"))}</strong>`
    + (site.demoNote ? ` — ${esc(site.demoNote)}` : "") + `</p><div class="db-sw">${sw}`
    + `<button type="button" class="db-struct" data-structure aria-pressed="false">${icon("grid", { size: 15 })}${esc(t(ctx, "core.demo.structure"))}</button></div></div></div>`;
}
// A private preview's bar (the demo bar's look): it says the site is a proposal, not published, not to pass on.
function privateBar(ctx) {
  if (!ctx.privatePreview) return "";
  return `<div class="demobar pvbar" data-demobar><div class="db-in"><p class="db-note">${icon("lock", { size: 14 })} <strong>${esc(t(ctx, "core.private"))}</strong>`
    + ` — ${esc(t(ctx, "core.private.note"))}</p><div class="db-sw">`
    + `<button type="button" class="db-struct" data-structure aria-pressed="false">${icon("grid", { size: 15 })}${esc(t(ctx, "core.demo.structure"))}</button></div></div></div>`;
}

// ---- legal and not found -----------------------------------------------------------------------------------------------
function legalMain(site, ctx) {
  const lg = (site.identity && site.identity.legal) || {};
  const row = (k, v) => (v ? `<dt>${esc(t(ctx, k))}</dt><dd>${esc(v)}</dd>` : "");
  return `<section class="b b-legal" data-b="legal" data-fam="ed"><div class="b-in wrap-narrow prose">`
    + `<h1>${esc(t(ctx, "core.legal"))}</h1><h2>${esc(t(ctx, "core.legal.publisher"))}</h2><dl class="legal-dl">`
    + row("core.legal.name", lg.publisher || site.name) + row("core.legal.director", lg.director) + row("core.legal.siret", lg.siret)
    + row("core.legal.address", site.identity && site.identity.address) + row("core.legal.mail", site.identity && site.identity.mail)
    + `</dl><h2>${esc(t(ctx, "core.legal.host"))}</h2><p>${esc(t(ctx, "core.legal.hostText"))}</p>`
    + `<h2>${esc(t(ctx, "core.legal.data"))}</h2><p>${esc(t(ctx, "core.legal.dataText"))}</p>`
    + `<h2>${esc(t(ctx, "core.legal.rights"))}</h2><p>${esc(t(ctx, "core.legal.rightsText"))}</p>`
    + `<p><a href="https://ozimut.com/#/compte/confidentialite" rel="noopener">${esc(t(ctx, "core.legal.privacy"))}</a></p></div></section>`;
}
function notFound(site, ctx) {
  return `<section class="b b-404" data-b="404" data-fam="ed"><div class="b-in nf">`
    + `<svg class="nf-art" viewBox="0 0 200 120" aria-hidden="true"><circle class="nf-c" cx="100" cy="60" r="34"/><path class="nf-x" d="M78 38l44 44M122 38L78 82"/></svg>`
    + `<h1>${esc(t(ctx, "core.nf.title"))}</h1><p>${esc(t(ctx, "core.nf.text"))}</p>`
    + `<a class="btn btn-primary" href="${esc(href("", ctx))}">${esc(t(ctx, "core.home"))}</a></div></section>`;
}

// ---- the document ------------------------------------------------------------------------------------------------------
const pageFams = (page) => new Set((page && page.blocks || []).filter((b) => !b.hidden).map((b) => (BLOCKS[b.type] || {}).family));
function jsonScript(obj) {
  return `<script type="application/json" id="site-data">${JSON.stringify(obj).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029")}</script>`;
}
// The ctx made whole: language, state, base, data.
export function fullCtx(site, ctx = {}) {
  const c = { ...ctx, site };
  c.lang = langOf(site, ctx.lang);
  c.now = ctx.now || new Date();
  if (c.state === undefined) c.state = stateOf(site, c.now);
  c.base = ctx.base != null ? ctx.base : (site.slug ? "/" + site.slug : "");
  c.assets = ctx.assets || "/assets/sitekit";
  c.data = ctx.data || site.demoData || {};
  c.posts = ctx.posts || [];
  if (c.keep == null) {
    const parts = [];
    if (c.lang !== (site.lang || "fr")) parts.push(`lang=${c.lang}`);
    if (site.demo && c.stateForced && c.state) parts.push(`etat=${STATE_WORD[c.state]}`);
    if (site.demo && c.member) parts.push("vue=membre");
    c.keep = parts.join("&");
  }
  return c;
}

// renderPage(site, path, ctx) → { status, title, description, html, noindex, cache }.
export function renderPage(site, path = "", ctx0 = {}) {
  const ctx = fullCtx(site, ctx0);
  const L = ctx.lang;
  const T = resolveTheme(site.theme);
  const route = pageOf(site, path);
  let status = 200, title = site.name || "", desc = site.tagline || "", main = "", page = null, noindex = false, cache = true;
  let fams = new Set(), extra = {};
  const cleanPath = String(path || "").replace(/^\/+|\/+$/g, "");
  if (route.kind === "page" && route.page && !(route.page.hidden && !ctx.preview)) {
    page = route.page;
    const isHome = page === (site.pages || [])[0];
    title = isHome ? `${site.name}${site.tagline ? " — " + site.tagline : ""}` : `${pageTitle(page, L)} — ${site.name}`;
    desc = (page.tr && page.tr[L] && page.tr[L].description) || page.description || site.tagline || "";
    if (page.members && !ctx.member) {
      main = `<section class="b b-reserved" data-b="reserved" data-fam="ed"><div class="b-in">${reserved(ctx)}</div></section>`;
      noindex = true;
    } else {
      const pctx = { ...ctx, page };
      main = (page.blocks || []).map((b) => renderBlock(site, b, pctx)).join("");
      fams = pageFams(page);
      if (page.members) { noindex = true; cache = false; }
    }
  } else if (route.kind === "post") {
    const post = ctx.post || (ctx.posts || []).find((p) => (p.slug || p.id) === route.slug && (!p.state || p.state === "published" || ctx.preview));
    if (post) {
      const tr = (post.tr && post.tr[L]) || {};
      title = `${tr.title || post.title} — ${site.name}`;
      desc = tr.summary || post.summary || plainText(tr.html || post.html || "", 180);
      main = renderPost(site, post, ctx);
      extra.ogImage = img(post.cover, site, { base: ctx.base });
    } else status = 404;
  } else if (route.kind === "members") {
    title = `${t(ctx, "core.membersArea")} — ${site.name}`;
    main = renderMembers(site, { ...ctx, section: route.section || "" }) || "";
    noindex = true; cache = false; fams = new Set(["members"]);
  } else if (route.kind === "legal") {
    title = `${t(ctx, "core.legal")} — ${site.name}`;
    main = legalMain(site, ctx);
  } else if (route.kind === "search") {
    // the site's search (blocks/links.js; ctx.search: the serving Function's results, else searched here; ctx.q: the words)
    title = `${t(ctx, "lk.search.title")}${ctx.q ? " — " + ctx.q : ""} — ${site.name}`;
    main = renderSearch(site, ctx, ctx.search || null);
    noindex = true; cache = false;
  } else if (route.kind === "album") {
    // the club's albums, one album (blocks/albums.js; docs/sites/design.md « Albums »)
    const a = albumPage(site, route.album, ctx);
    title = `${a.title} — ${site.name}`; desc = a.desc || desc; main = a.main; status = a.status || 200;
    if (a.ogImage) extra.ogImage = a.ogImage;
    if (a.members) { noindex = true; cache = false; }
  } else if (route.kind === "letter") {
    // the newsletter's issues, or a link's confirmation / unsubscription (letter.js; ctx.letter from the serving Function)
    const l = letterMain(site, ctx);
    title = `${l.title} — ${site.name}`; main = l.html; status = l.status || 200; noindex = !!(ctx.letter && ctx.letter.mode === "notice"); cache = false;
  } else status = 404;
  if (status === 404) { title = `${t(ctx, "core.nf.title")} — ${site.name}`; main = notFound(site, ctx); noindex = true; }
  if (site.settings && site.settings.index === false) noindex = true;
  if (ctx.privatePreview) noindex = true;

  const live = fams.has("live") || fams.has("com") || fams.has("ev");
  const members = fams.has("members");
  // the newsletter's subscription block, and its page (docs/sites/design.md « Newsletter »)
  const nl = route.kind === "letter" || !!(page && !(page.members && !ctx.member) && (page.blocks || []).some((b) => b.type === "newsletter" && !b.hidden));
  const layout = ["bar", "centered", "overlay", "rail"].includes(T.header) ? T.header : "bar";
  const firstBlock = page && (page.blocks || []).find((b) => !b.hidden && (!b.when || !ctx.state || b.when.includes(ctx.state)));
  const heroTop = !!(firstBlock && firstBlock.type === "hero");
  const origin = ctx.origin || "https://ozimut.com";
  const canon = `${origin}${ctx.base || ""}${cleanPath ? "/" + cleanPath : ""}${L !== (site.lang || "fr") ? "?lang=" + L : ""}`;
  const ogImg = extra.ogImage || img((site.identity || {}).logo, site, { base: ctx.base });
  const bust = ctx.build ? `?v=${encodeURIComponent(ctx.build)}` : "";
  const A = ctx.assets;
  const data = {
    slug: site.slug || (ctx.base || "").replace(/^\//, ""), base: ctx.base || "", org: ctx.org != null ? ctx.org : (site.org || null), lang: L, defaultLang: site.lang || "fr",
    state: ctx.state || null, stateForced: !!ctx.stateForced, demo: !!site.demo, member: !!ctx.member,
    membersArea: !!(site.settings && site.settings.membersArea), kind: site.kind || "club",
    keep: ctx.keep || "", turnstile: ctx.turnstile || "", preview: !!ctx.preview, mode: T.mode,
    texts: clientTexts(ctx),
  };
  if (live && page) {
    const need = new Set((page.blocks || []).map((b) => (BLOCKS[b.type] || {}).data).filter(Boolean));
    data.live = {};
    for (const k of need) if (ctx.data && ctx.data[k] != null) data.live[k] = ctx.data[k];
  }
  if (members) {
    data.section = route.section || "";
    if (site.demo && site.demoData && site.demoData.members) data.members = site.demoData.members;
    if (ctx.user) data.user = { name: ctx.user.name };
  }
  const htmlAttrs = attr({ lang: L, "data-preset": T.preset, "data-header": layout, "data-images": T.images, "data-mode": T.mode,
    "data-theme": T.mode === "dark" ? "dark" : null, class: "no-js" });
  const bodyCls = ["site", `kind-${site.kind || "club"}`, heroTop ? "hero-top" : "", site.demo || ctx.privatePreview ? "has-demo" : "", ctx.preview ? "is-preview" : "",
    ctx.state ? `state-${ctx.state}` : "", route.kind === "members" ? "page-members" : ""].filter(Boolean).join(" ");
  const alt = (site.langs || []).length > 1 ? (site.langs || []).map((l) => `<link rel="alternate" hreflang="${l}" href="${esc(`${origin}${ctx.base || ""}${cleanPath ? "/" + cleanPath : ""}${l !== (site.lang || "fr") ? "?lang=" + l : ""}`)}">`).join("") : "";
  const html = `<!doctype html><html${htmlAttrs}><head><meta charset="utf-8">`
    + `<meta name="viewport" content="width=device-width, initial-scale=1">`
    + `<title>${esc(title)}</title>` + (desc ? `<meta name="description" content="${esc(desc)}">` : "")
    + (ctx.privatePreview ? `<meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer">`
      : noindex ? `<meta name="robots" content="noindex">` : "")
    + `<link rel="canonical" href="${esc(canon)}">${alt}`
    + `<meta property="og:type" content="${route.kind === "post" ? "article" : "website"}"><meta property="og:title" content="${esc(title)}">`
    + (desc ? `<meta property="og:description" content="${esc(desc)}">` : "") + `<meta property="og:url" content="${esc(canon)}">`
    + `<meta property="og:site_name" content="${esc(site.name || "")}">` + (ogImg ? `<meta property="og:image" content="${esc(/^https?:/.test(ogImg) ? ogImg : origin + ogImg)}">` : "")
    + `<meta name="theme-color" content="${esc(T.primary)}">`
    + `<script>${THEME_SCRIPT}</script>`
    + fontLinks(T)
    + `<style id="theme">${themeCss(T)}</style>`
    + `<link rel="stylesheet" href="${esc(A)}/site.css${bust}">`
    + (live ? `<link rel="stylesheet" href="${esc(A)}/live.css${bust}">` : "")
    + (members ? `<link rel="stylesheet" href="${esc(A)}/members.css${bust}">` : "")
    + ((page && !(page.members && !ctx.member) && (page.blocks || []).some((b) => b.type === "shop" && !b.hidden)) ? `<link rel="stylesheet" href="${esc(A)}/shop.css${bust}">` : "")   // the club's shop (docs/sites/design.md « Shop »)
    + (nl ? `<link rel="stylesheet" href="${esc(A)}/newsletter.css${bust}">` : "")
    + `<link rel="alternate" type="application/rss+xml" title="${esc(site.name || "")}" href="${esc((ctx.base || "") + "/feed.xml")}">`
    + `</head><body class="${bodyCls}">`
    + `<a class="skip" href="#main">${esc(t(ctx, "core.skip"))}</a>`
    + demoBar(site, ctx, cleanPath) + privateBar(ctx)
    + header(site, ctx, page, cleanPath, layout)
    + `<main id="main" tabindex="-1">${main}</main>`
    + footer(site, ctx)
    + jsonScript(data)
    + `<script src="${esc(A)}/site.js${bust}" defer></script>`
    + (live ? `<script src="${esc(A)}/live.js${bust}" defer></script>` : "")
    + (members ? `<script src="${esc(A)}/members.js${bust}" defer></script>` : "")
    + ((page && !(page.members && !ctx.member) && (page.blocks || []).some((b) => b.type === "shop" && !b.hidden)) ? `<script src="${esc(A)}/shop.js${bust}" defer></script>` : "")
    + (nl && route.kind !== "letter" ? `<script src="${esc(A)}/newsletter.js${bust}" defer></script>` : "")
    + (ctx.turnstile && page && (page.blocks || []).some((b) => b.type === "contact" || b.type === "shop" || b.type === "newsletter") ? `<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>` : "")
    + `</body></html>`;
  return { status, title, description: desc, html, noindex, cache: cache && !ctx.member && route.kind !== "members" };
}
// The few texts site.js needs (toasts, lightbox, countdown units).
function clientTexts(ctx) {
  const keys = ["core.close", "core.prev", "core.next", "core.contact.sent", "core.contact.demo", "core.contact.preview", "core.contact.error",
    "core.cd.d", "core.cd.h", "core.cd.m", "core.cd.s", "core.copied", "core.demo.structureOn"];
  const o = {};
  for (const k of keys) o[k] = t(ctx, k);
  return o;
}

// ---- feeds -------------------------------------------------------------------------------------------------------------
const xmlEsc = (s) => String(s ?? "").replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[c]);
// renderSitemap(site, posts, { origin, base }) → sitemap.xml
export function renderSitemap(site, posts = [], o = {}) {
  const origin = o.origin || "https://ozimut.com", base = o.base != null ? o.base : (site.slug ? "/" + site.slug : "");
  const urls = [];
  (site.pages || []).forEach((p, i) => { if (!p.hidden && !p.members) urls.push(`${origin}${base}${i === 0 ? "" : "/" + p.slug}`); });
  for (const p of posts || []) if (!p.state || p.state === "published") urls.push(`${origin}${base}/a/${p.slug || p.id}`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`
    + urls.map((u) => `<url><loc>${xmlEsc(u)}</loc></url>`).join("") + `</urlset>\n`;
}
// renderFeed(site, posts, { origin, base, lang }) → feed.xml (RSS 2.0)
export function renderFeed(site, posts = [], o = {}) {
  const origin = o.origin || "https://ozimut.com", base = o.base != null ? o.base : (site.slug ? "/" + site.slug : "");
  const list = (posts || []).filter((p) => !p.state || p.state === "published")
    .sort((a, b) => String(b.at || "").localeCompare(String(a.at || ""))).slice(0, 30);
  const day = (d) => { const x = toDay(d); return x ? x.toUTCString() : ""; };
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>${xmlEsc(site.name)}</title>`
    + `<link>${xmlEsc(origin + base)}</link><description>${xmlEsc(site.tagline || site.name)}</description><language>${xmlEsc(o.lang || site.lang || "fr")}</language>`
    + list.map((p) => `<item><title>${xmlEsc(p.title)}</title><link>${xmlEsc(`${origin}${base}/a/${p.slug || p.id}`)}</link>`
      + `<guid>${xmlEsc(`${origin}${base}/a/${p.slug || p.id}`)}</guid>` + (p.at ? `<pubDate>${day(p.at)}</pubDate>` : "")
      + `<description>${xmlEsc(p.summary || plainText(p.html || "", 300))}</description></item>`).join("")
    + `</channel></rss>\n`;
}
