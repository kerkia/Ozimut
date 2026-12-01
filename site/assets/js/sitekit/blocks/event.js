// docs/sites/design.md — the event sites' live blocks: entries counter, entrants, start lists, live results, results by
// stage, volunteers, car-sharing. export const render = { <type>: (block, ctx) => html } — pure functions; the
// interactions in site/assets/sitekit/live.js.
import { esc, t, tn, fmtDate, heading, paras, icon, href } from "../util.js";
import { arr, props, dataOf, quiet, scroll, num, btn, today, more, tabs, panel, placeCell, liveBlock, contactHref, ozFoot } from "./live.js";

const search = (ctx, key = "lv.search") => `<label class="lv-select lv-search"><span>${icon("search", { size: 16 })}${esc(t(ctx, key))}</span><input type="search" data-lv-q autocomplete="off"></label>`;
const q = (...v) => esc(v.filter(Boolean).join(" ").toLowerCase());

function evcounter(block, ctx) {
  const p = props(block), d = dataOf(ctx, "entries");
  if (!d || !d.total) return quiet(block, ctx, "lv.ent.empty");
  const tday = today(ctx), tiers = arr(d.tiers);
  const cur = tiers.findIndex((x) => !x.until || x.until >= tday);
  const kpi = (v, k) => (v ? `<div class="lv-fig"><b>${esc(num(v, ctx))}</b><span>${esc(t(ctx, k))}</span></div>` : "");
  const tierHtml = p.tiers !== false && tiers.length ? `<ol class="lv-tiers">${tiers.map((x, i) => `<li class="${i < cur || cur < 0 ? "past" : i === cur ? "now" : ""}">`
    + `<b>${esc(x.label)}</b><span class="lv-tier-p">${esc(x.price || "")}</span><span class="lv-small">${x.until ? esc(t(ctx, "lv.ent.until", { d: fmtDate(x.until, ctx.lang, "short") })) : ""}</span>`
    + (i === cur ? `<span class="lv-tag lv-tag-now">${esc(t(ctx, "lv.ent.now"))}</span>` : "") + `</li>`).join("")}</ol>` : "";
  const mx = Math.max(1, ...arr(d.byStage).map((s) => +s.n || 0));
  const stages = arr(d.byStage).length ? `<div class="lv-hbars">${arr(d.byStage).map((s) => `<div class="lv-hbar"><span>${esc(s.label)}</span><span class="lv-hbar-t"><i style="width:${Math.round((+s.n || 0) / mx * 100)}%"></i></span><b class="num">${esc(num(s.n, ctx))}</b></div>`).join("")}</div>` : "";
  const opts = arr(d.options).length ? `<p class="lv-tags">${arr(d.options).map((o) => `<span class="lv-tag">${esc(o.label)} · <b>${esc(num(o.n, ctx))}</b></span>`).join("")}</p>` : "";
  return heading(p.title) + `<div class="lv-counter"><div class="lv-figs lv-figs-big">${kpi(d.total, "lv.ent.total")}${kpi(d.clubs, "lv.ent.clubs")}${kpi(d.nations, "lv.ent.nations")}</div>${tierHtml}${stages}${opts}</div>`
    + (d.href ? ozFoot(ctx, d.href, d.open === false ? "lk.see.event" : "lk.see.entries") : "");
}

function entrants(block, ctx) {
  const p = props(block), d = dataOf(ctx, "entries");
  const rows = arr(d && d.rows);
  if (!rows.length) return quiet(block, ctx, "lv.ent.empty");
  const nat = rows.some((r) => r.nation), ci = rows.some((r) => r.circuit);
  const sorted = rows.slice().sort((a, b) => String(a.cat || "").localeCompare(String(b.cat || "")) || String(a.name).localeCompare(String(b.name), ctx.lang || "fr"));
  const trs = sorted.map((r) => `<tr data-lv-row data-q="${q(r.name, r.club, r.cat, r.nation)}"><td><b>${esc(r.name)}</b></td><td>${esc(r.club || "")}</td><td class="mono">${esc(r.cat || "")}</td>${ci ? `<td>${esc(r.circuit || "")}</td>` : ""}${nat ? `<td class="mono">${esc(r.nation || "")}</td>` : ""}</tr>`);
  const m = more(trs, p.count || 50, ctx);
  return heading(p.title) + `<div class="lv-entrants" data-lv="search"><div class="lv-filters">${search(ctx, "lv.ent.find")}<span class="lv-small lv-muted">${esc(tn(ctx, "lv.ent.n", d.total || rows.length))}</span></div>`
    + scroll(`<table class="lv-t"><thead><tr><th>${esc(t(ctx, "lv.col.name"))}</th><th>${esc(t(ctx, "lv.club"))}</th><th>${esc(t(ctx, "lv.col.cat"))}</th>${ci ? `<th>${esc(t(ctx, "lv.col.circuit"))}</th>` : ""}${nat ? `<th>${esc(t(ctx, "lv.col.nation"))}</th>` : ""}</tr></thead><tbody data-lv-list>${m.head}</tbody></table>`)
    + `<p class="lv-none" data-lv-none hidden>${esc(t(ctx, "lv.none"))}</p>${m.button}</div>` + (d.href ? ozFoot(ctx, d.href, d.open === false ? "lk.see.event" : "lk.see.entries") : "");
}

function evstart(block, ctx) {
  const p = props(block), d = dataOf(ctx, "startlist");
  if (!d) return quiet(block, ctx, "lv.start.empty");
  if (!d.published) {
    return heading(p.title) + `<p class="lv-notice">${icon("clock", { size: 20 })}<span>${esc(d.at ? t(ctx, "lv.start.when", { d: fmtDate(d.at, ctx.lang, "long") }) : t(ctx, "lv.start.soon"))}</span></p>`;
  }
  const dd = arr(d.days).filter((x) => arr(x.rows).length);
  if (!dd.length) return quiet(block, ctx, "lv.start.empty");
  const table = (x) => scroll(`<table class="lv-t"><thead><tr><th>${esc(t(ctx, "lv.col.start"))}</th><th>${esc(t(ctx, "lv.col.name"))}</th><th>${esc(t(ctx, "lv.club"))}</th><th>${esc(t(ctx, "lv.col.cat"))}</th><th>${esc(t(ctx, "lv.col.circuit"))}</th></tr></thead><tbody data-lv-list>`
    + arr(x.rows).slice().sort((a, b) => String(a.time).localeCompare(String(b.time))).map((r) => `<tr data-lv-row data-q="${q(r.name, r.club, r.cat, r.circuit)}"><td class="num"><b>${esc(r.time)}</b></td><td>${esc(r.name)}</td><td>${esc(r.club || "")}</td><td class="mono">${esc(r.cat || "")}</td><td>${esc(r.circuit || "")}</td></tr>`).join("")
    + `</tbody></table>`);
  return heading(p.title) + `<div class="lv-start" data-lv="tabs search"><div class="lv-filters">${search(ctx, "lv.ent.find")}</div>${tabs(dd.map((x) => x.label), ctx)}${dd.map((x, i) => panel(i, table(x))).join("")}<p class="lv-none" data-lv-none hidden>${esc(t(ctx, "lv.none"))}</p></div>`
    + (d.href ? ozFoot(ctx, d.href, "lk.see.startlist") : "");
}

function evlive(block, ctx) {
  const p = props(block);
  return liveBlock(block, ctx, dataOf(ctx, "live"), { tracking: p.tracking !== false });
}

function evresults(block, ctx) {
  const p = props(block), d = dataOf(ctx, "evresults");
  if (!d) return quiet(block, ctx, "lv.res.empty");
  const groups = arr(d.stages).filter((s) => arr(s.classes).length).map((s) => ({ label: s.label, classes: arr(s.classes) }));
  // the overall ranking, once there is one, is what a multi-day event's visitors look for first: its tab leads
  if (p.overall !== false && arr(d.overall).length) groups.unshift({ label: t(ctx, "lv.evr.overall"), classes: arr(d.overall) });
  if (!groups.length) return quiet(block, ctx, "lv.res.empty");
  const table = (c) => scroll(`<table class="lv-t"><thead><tr><th>${esc(t(ctx, "lv.col.place"))}</th><th>${esc(t(ctx, "lv.col.name"))}</th><th>${esc(t(ctx, "lv.club"))}</th><th class="r">${esc(t(ctx, "lv.col.time"))}</th></tr></thead><tbody>`
    + arr(c.rows).map((r) => `<tr${+r.place === 1 && !r.status ? ' class="hl"' : ""}><td>${placeCell(r.place, r.status, ctx)}</td><td><b>${esc(r.name)}</b></td><td>${esc(r.club || "")}</td><td class="num r">${esc(r.time || "—")}</td></tr>`).join("") + `</tbody></table>`);
  const body = groups.map((g, i) => panel(i, `<div class="lv-chips lv-cls" role="group" aria-label="${esc(t(ctx, "lv.evr.class"))}">${g.classes.map((c, j) => `<button class="lv-chip" type="button" data-lv-cls="${j}" aria-pressed="${j === 0}">${esc(c.name)}</button>`).join("")}</div>`
    + g.classes.map((c, j) => `<div class="lv-clsbox" data-lv-clsbox="${j}"${j ? " hidden" : ""}>${g.classes.length === 1 ? `<h3 class="lv-h3">${esc(c.name)}</h3>` : ""}${table(c)}</div>`).join(""))).join("");
  const links = arr(d.links).length ? `<p class="lv-acts">${arr(d.links).map((l) => btn(href(l.href, ctx), l.label || "", "lv-btn-ghost lv-btn-sm", "arrow")).join("")}</p>` : "";
  return heading(p.title) + `<div class="lv-evres" data-lv="tabs">${tabs(groups.map((g) => g.label), ctx)}${body}${links}</div>`;
}

function volunteers(block, ctx) {
  const p = props(block), d = dataOf(ctx, "volunteers");
  if (!d || !arr(d.tasks).length || !arr(d.slots).length) return quiet(block, ctx);
  const slots = arr(d.slots), need = d.need || {}, have = d.have || {};
  let missing = 0;
  const rows = arr(d.tasks).map((tk) => `<tr><th scope="row" class="lv-item"><b>${esc(tk.name)}</b></th>` + slots.map((s, i) => {
    const n = +(arr(need[tk.id])[i] || 0), h = +(arr(have[tk.id])[i] || 0);
    if (!n) return `<td class="c"><span class="lv-cell none">—</span></td>`;
    missing += Math.max(0, n - h);
    const full = h >= n;
    return `<td class="c"><button class="lv-cell vol${full ? " full" : h < n / 2 ? " short" : ""}" type="button" data-lv-vol data-need="${n}" data-have="${h}" aria-pressed="false"${full ? " disabled" : ""} aria-label="${esc(`${tk.name}, ${s} : ${h}/${n}`)}">`
      + `<span class="num"><b data-lv-have>${h}</b>/${n}</span><span class="lv-meter"><i style="width:${Math.round(Math.min(1, h / n) * 100)}%"></i></span><span class="lv-cell-a">${esc(t(ctx, full ? "lv.vol.full" : "lv.vol.me"))}</span></button></td>`;
  }).join("") + `</tr>`).join("");
  const c = contactHref(ctx, t(ctx, "lv.vol.subject"));
  return heading(p.title) + paras(p.intro, "lv-lead") + `<div class="lv-vol" data-lv="volunteers" data-me="${esc(t(ctx, "lv.vol.mine"))}" data-ok="${esc(t(ctx, "lv.vol.ok"))}" data-real="${esc(t(ctx, "lv.vol.real"))}">`
    + `<p class="lv-bigline">${missing ? `<b data-lv-missing>${esc(num(missing, ctx))}</b> ${esc(t(ctx, "lv.vol.missing"))}` : esc(t(ctx, "lv.vol.none"))}</p>`
    + scroll(`<table class="lv-t lv-grid"><thead><tr><th>${esc(t(ctx, "lv.vol.task"))}</th>${slots.map((s) => `<th class="c">${esc(s)}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table>`, "lv-scroll-x")
    + (c ? `<p class="lv-acts">${btn(c, t(ctx, "lv.vol.write"), "lv-btn-ghost lv-btn-sm", "mail")}</p>` : "") + `</div>`;
}

function rideshare(block, ctx) {
  const p = props(block), list = arr(dataOf(ctx, "rides"));
  if (!list.length) return quiet(block, ctx, "lv.ride.none");
  const card = (r) => `<li class="lv-ride ${r.kind === "ask" ? "ask" : "offer"}">${icon(r.kind === "ask" ? "users" : "car", { size: 22 })}<div><b>${esc(r.from)}</b><span class="lv-small">${esc(r.when || "")}${r.seats ? " · " + esc(tn(ctx, "lv.ride.seats", +r.seats)) : ""}</span>${r.text ? `<span class="lv-small lv-muted">${esc(r.text)}</span>` : ""}</div>`
    + `<button class="lv-btn lv-btn-ghost lv-btn-sm" type="button" data-lv-ride>${esc(t(ctx, r.kind === "ask" ? "lv.ride.answer" : "lv.ride.book"))}</button></li>`;
  const offers = list.filter((r) => r.kind !== "ask"), asks = list.filter((r) => r.kind === "ask");
  const col = (key, items, add) => `<div><h3 class="lv-h3">${esc(t(ctx, key))} <span class="lv-muted">${items.length}</span></h3>${items.length ? `<ul class="lv-rides">${items.map(card).join("")}</ul>` : `<p class="lv-none">${esc(t(ctx, "lv.ride.none"))}</p>`}<p class="lv-acts"><button class="lv-btn lv-btn-sm" type="button" data-lv-ride="${add}">${icon("plus", { size: 16 })}${esc(t(ctx, add === "offer" ? "lv.ride.offer" : "lv.ride.ask"))}</button></p></div>`;
  return heading(p.title) + paras(p.intro, "lv-lead") + `<div class="lv-rideshare" data-lv="rides" data-msg="${esc(t(ctx, "lv.ride.how"))}">${col("lv.ride.offers", offers, "offer")}${col("lv.ride.asks", asks, "ask")}</div>`;
}

export const render = { evcounter, entrants, evstart, evlive, evresults, volunteers, rideshare };
