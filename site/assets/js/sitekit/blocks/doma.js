// docs/sites/design.md « Members' maps (DOMA) » — the « doma » block: the maps of « Mes cartes » that members chose to share with the
// club (owner, 2026-12-01), as DOMA's archives show them: a grid of thumbnails, each with its title, date, place, runner and number of
// routes; filters by year and runner, a search on place, title and runner, a sort. « Ouvrir » opens the map with its routes in
// Ozimut's shared-map page (/#/mes-cartes?partage=<token>&carte=<map>; a visitor enters as a guest there). The thumbnails are served
// from the site's own address (<site>/_map/<token>.t, functions/[site]/[[path]].js). A demo item carries its thumb and href itself.
// export const render = { doma: (block, ctx) => html } — pure: no DOM, no fetch. Filters and sort: site/assets/sitekit/live.js.
import { esc, t, tn, fmtDate, imgTag, heading, paras, icon, placeholder } from "../util.js";
import { arr, props, dataOf, quiet, more, num } from "./live.js";

const TOKEN = /^[a-z2-9]{8,40}$/;
const yearOf = (d) => (/^\d{4}/.test(String(d || "")) ? String(d).slice(0, 4) : "");
const sel = (attr, label, all, values) => `<label class="lv-select"><span>${esc(label)}</span><select ${attr}><option value="">${esc(all)}</option>`
  + values.map((v) => `<option value="${esc(v)}">${esc(v)}</option>`).join("") + `</select></label>`;

/** A shared map's card. */
function card(x, ctx) {
  const base = ctx.parentBase || ctx.base || "";
  const real = TOKEN.test(String(x.token || ""));
  const open = real ? `/#/mes-cartes?partage=${encodeURIComponent(x.token)}${x.map ? `&carte=${encodeURIComponent(x.map)}` : ""}` : String(x.href || "");
  const title = x.title || t(ctx, "dm.untitled");
  const alt = t(ctx, "dm.thumbAlt", { title });
  const thumb = real && x.thumb ? `<span class="ph"><img src="${esc(`${base}/_map/${x.token}.t`)}" alt="${esc(alt)}" loading="lazy" decoding="async"></span>`
    : typeof x.thumb === "string" && x.thumb ? imgTag(x.thumb, ctx, { alt }) : placeholder("contours");
  const where = [x.place, x.region && x.region !== x.place ? x.region : ""].filter(Boolean).join(" · ");
  const runs = +x.runs > 0 ? tn(ctx, "dm.runs", +x.runs, { n: num(+x.runs, ctx) }) : t(ctx, "dm.noRuns");
  const q = [title, x.place, x.region, x.runner].filter(Boolean).join(" ").toLowerCase();
  const tag = /^(\/|https:)/.test(open) ? "a" : "div";
  return `<${tag} class="lv-card lv-doma-c" data-lv-row data-date="${esc(x.date || "")}" data-cat="${esc(yearOf(x.date))}" data-club="${esc(x.runner || "")}"`
    + ` data-title="${esc(title.toLowerCase())}" data-q="${esc(q)}"${tag === "a" ? ` href="${esc(open)}"` : ""}>`
    + `<span class="lv-card-th lv-doma-th">${thumb}${x.scope === "members" ? `<span class="lv-badge lv-doma-mb" title="${esc(t(ctx, "dm.membersTip"))}">${icon("lock", { size: 13 })}${esc(t(ctx, "dm.members"))}</span>` : ""}</span>`
    + `<span class="lv-card-b"><span class="lv-eyebrow">${esc([x.date ? fmtDate(x.date, ctx.lang, "full") : "", x.discipline ? t(ctx, `lv.disc.${x.discipline}`) : ""].filter(Boolean).join(" · "))}</span>`
    + `<b>${esc(title)}</b>${where ? `<span class="lv-small lv-muted">${icon("pin", { size: 15 })}${esc(where)}</span>` : ""}`
    + `<span class="lv-small lv-doma-who">${x.runner ? `<span>${icon("users", { size: 15 })}${esc(x.runner)}</span>` : ""}<span class="lv-muted">${icon("route", { size: 15 })}${esc(runs)}</span></span>`
    + (tag === "a" ? `<span class="lv-btn lv-btn-ghost lv-btn-sm">${esc(t(ctx, "dm.open"))}</span>` : "") + `</span></${tag}>`;
}

function doma(block, ctx) {
  const p = props(block);
  const list = arr(dataOf(ctx, "doma")).filter((x) => x && (x.title || x.token || x.thumb)).slice()
    .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")) || String(a.title || "").localeCompare(String(b.title || "")));
  if (!list.length) return quiet(block, ctx, "dm.empty");
  const m = more(list.map((x) => card(x, ctx)), +p.count > 0 ? +p.count : 12, ctx);
  let filters = "";
  if (p.filters !== false && list.length > 1) {
    const years = [...new Set(list.map((x) => yearOf(x.date)).filter(Boolean))].sort().reverse();
    const runners = [...new Set(list.map((x) => x.runner).filter(Boolean))].sort((a, b) => a.localeCompare(b, ctx.lang || "fr"));
    filters = `<div class="lv-filters">`
      + `<label class="lv-select lv-search"><span>${esc(t(ctx, "dm.find"))}</span><input type="search" data-lv-q placeholder="${esc(t(ctx, "dm.findPh"))}"></label>`
      + (years.length > 1 ? sel("data-lv-cat", t(ctx, "dm.year"), t(ctx, "dm.allYears"), years) : "")
      + (runners.length > 1 ? sel("data-lv-club", t(ctx, "dm.runner"), t(ctx, "dm.allRunners"), runners) : "")
      + `<label class="lv-select"><span>${esc(t(ctx, "dm.sort"))}</span><select data-lv-sort>`
      + ["new", "old", "title", "runner"].map((k) => `<option value="${k}">${esc(t(ctx, `dm.sort.${k}`))}</option>`).join("") + `</select></label></div>`;
  }
  return heading(p.title) + paras(p.intro, "lv-lead")
    + `<div class="lv-doma" data-lv="doma"><p class="lv-small lv-muted lv-doma-n">${esc(tn(ctx, "dm.count", list.length, { n: num(list.length, ctx) }))}</p>`
    + filters + `<div class="lv-cards lv-doma-g" data-lv-sorted>${m.head}</div>`
    + `<p class="lv-none" data-lv-none hidden>${esc(t(ctx, "dm.none"))}</p>${m.button}</div>`;
}

export const render = { doma };
