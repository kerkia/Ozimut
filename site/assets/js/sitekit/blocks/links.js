// docs/sites/design.md « Links into Ozimut », « Search » — the blocks that lead into the app and the site's own search.
// export const render = { <type>: (block, ctx) => html }; renderSearch(site, ctx, results) draws the page /<name>/recherche.
//   ozimut        cards to Ozimut's tools for the club's members (trainings, the département's competitions, the club's page and
//                 ranking, map analyses, Mes cartes, games, Apprendre, VMA, Virtuoz), each on or off in its props
//   regionagenda  the coming competitions of the club's département(s) (ctx.data.regionagenda), « see all on Ozimut »
//   search        a big search field
// Pure functions of (props, ctx): no DOM, no fetch. The addresses are ozlinks.js's.
import { esc, t, tn, href, icon, heading, paras, fmtDate } from "../util.js";
import { clubFacts } from "../ozlinks.js";
import { buildIndex, searchIndex } from "../search.js";
import { props, dataOf, quiet, agendaBlock, ozFoot } from "./live.js";

// ---- « Ozimut pour les membres du club » ----------------------------------------------------------------------------------------
// [prop, icon, link (from the club's facts), needs]
const CARDS = [
  ["ozTrainings", "start", (c) => `ozimut:trainings:${c.slug}`],
  ["ozAgenda", "calendar", (c) => (c.deps.length ? `ozimut:region:${c.deps.join(",")}` : "ozimut:agenda")],
  ["ozClub", "flag", (c) => (c.code ? `ozimut:club:${c.code}` : "")],
  ["ozRanking", "trophy", (c) => (c.code ? `ozimut:ranking:${c.code}` : "ozimut:ranking")],
  ["ozAnalyses", "route", () => "ozimut:analyses"],
  ["ozMymaps", "map", () => "ozimut:mymaps"],
  ["ozGames", "compass", () => "ozimut:games"],
  ["ozLearn", "control", () => "ozimut:learn"],
  ["ozVma", "bolt", () => "ozimut:vma"],
  ["ozVirtuoz", "tree", () => "ozimut:virtuoz"],
];
function ozimut(block, ctx) {
  const p = props(block), c = clubFacts(ctx.site, ctx.data);
  const items = CARDS.filter(([k]) => p[k] !== false).map(([k, ic, fn]) => [k, ic, fn(c)]).filter(([, , l]) => l);
  if (!items.length) return quiet(block, ctx);
  return heading(p.title) + paras(p.intro, "lv-lead") + `<div class="lk-cards">${items.map(([k, ic, l]) =>
    `<a class="lk-card" href="${esc(href(l, ctx))}"><span class="lk-ic">${icon(ic, { size: 24 })}</span><span class="lk-b"><b>${esc(t(ctx, `lk.oz.${k}`))}</b>`
    + `<span class="lv-small lv-muted">${esc(t(ctx, `lk.oz.${k}.d`))}</span></span>${icon("chevron", { size: 18, cls: "lk-go" })}</a>`).join("")}</div>`
    + `<p class="lv-small lv-muted lk-note">${esc(t(ctx, "lk.oz.note"))}</p>`;
}

// ---- the département's competitions -------------------------------------------------------------------------------------------
function regionagenda(block, ctx) {
  const p = props(block), c = clubFacts(ctx.site, ctx.data);
  const link = c.deps.length ? `ozimut:region:${c.deps.join(",")}` : "ozimut:agenda";
  const inner = agendaBlock({ ...block, props: { ...p, title: "" } }, ctx, dataOf(ctx, "regionagenda"), { clubs: true, noIcs: true, noOz: true });
  if (!inner) return "";
  return heading(p.title) + paras(p.intro, "lv-lead") + inner + ozFoot(ctx, link, "lk.see.region");
}

// ---- the site's search ------------------------------------------------------------------------------------------------------------
// The form: GET <base>/recherche?q=…, the address's language and demo switches kept as hidden fields.
export function searchForm(ctx, { q = "", cls = "lk-search", autofocus = false, id = "" } = {}) {
  const hidden = String(ctx.keep || "").split("&").filter(Boolean).map((kv) => { const [k, v = ""] = kv.split("="); return `<input type="hidden" name="${esc(k)}" value="${esc(decodeURIComponent(v))}">`; }).join("");
  const fid = id || `q-${cls}`;
  return `<form class="${esc(cls)}" role="search" method="get" action="${esc(`${ctx.base || ""}/recherche`)}"><label class="lk-sr" for="${esc(fid)}">${esc(t(ctx, "lk.search.label"))}</label>`
    + `<input id="${esc(fid)}" type="search" name="q" value="${esc(q)}" placeholder="${esc(t(ctx, "lk.search.ph"))}" autocomplete="off" maxlength="200"${autofocus ? " autofocus" : ""}>`
    + `${hidden}<button type="submit" aria-label="${esc(t(ctx, "lk.search.go"))}" title="${esc(t(ctx, "lk.search.go"))}">${icon("search", { size: 18 })}</button></form>`;
}
function search(block, ctx) {
  const p = props(block);
  return heading(p.title) + paras(p.intro, "lv-lead") + searchForm(ctx, { cls: "lk-search lk-search-big", id: `q-${block.id || "b"}` });
}

/** The results' page's <main> content. results: the Function's (searchIndex's shape); none given, the site is searched here. */
export function renderSearch(site, ctx, results) {
  const q = String(ctx.q || (results && results.q) || "").trim();
  const r = results || (q ? searchIndex(buildIndex(site, ctx.posts || [], { lang: ctx.lang }), q) : null);
  const hit = (h) => `<li class="lk-hit"><a href="${esc(href(h.path, ctx))}"><span class="lk-hit-t">${esc(h.title)}</span>`
    + (h.at ? `<span class="lv-small lv-muted"> · ${esc(fmtDate(h.at, ctx.lang, "full"))}</span>` : "") + `</a>`
    + (h.snippet ? `<p class="lk-snip">${h.snippet}</p>` : "") + `</li>`;
  const group = (key, list) => (list.length ? `<h2 class="lk-group">${esc(t(ctx, key))} <span class="lv-muted">${list.length}</span></h2><ol class="lk-hits">${list.map(hit).join("")}</ol>` : "");
  let body;
  if (!q) body = `<p class="lv-muted">${esc(t(ctx, "lk.search.empty"))}</p>`;
  else if (!r || !r.total) body = `<p class="lk-count">${esc(t(ctx, "lk.search.none", { q }))}</p><p class="lv-muted">${esc(t(ctx, "lk.search.hint"))}</p>`;
  else body = `<p class="lk-count" role="status">${esc(tn(ctx, "lk.search.n", r.total, { q }))}</p>` + group("lk.search.pages", r.pages || []) + group("lk.search.posts", r.posts || []);
  return `<section class="b b-searchres" data-b="searchres" data-fam="ed"><div class="b-in wrap-narrow">`
    + `<h1>${esc(t(ctx, "lk.search.title"))}</h1>${searchForm(ctx, { q, cls: "lk-search lk-search-big", id: "q-page", autofocus: !q })}`
    + `<div class="lk-results">${body}</div></div></section>`;
}

export const render = { ozimut, regionagenda, search };
