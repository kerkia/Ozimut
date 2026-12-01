// docs/sites/design.md — the committees' live blocks (CDCO, leagues): clubs on a map, the departmental calendar, the
// challenge, schools, shared equipment, training courses, the departmental squad, the map library.
// export const render = { <type>: (block, ctx) => html } — pure functions, the interactions in site/assets/sitekit/live.js.
import { esc, t, tn, fmtDate, heading, paras, icon, href } from "../util.js";
import { drawMap, mapOf, place } from "./mapsvg.js";
import { arr, props, dataOf, quiet, agendaBlock, locator, scroll, num, btn, today, ozClub } from "./live.js";

const initials = (s) => String(s || "").split(/[\s'-]+/).filter((w) => /^[A-ZÀ-Ý]/.test(w)).map((w) => w[0]).join("").slice(0, 4) || String(s || "?").slice(0, 2).toUpperCase();
const ext = (u) => (/^https?:\/\//i.test(u || "") ? u : "");

function clubs(block, ctx) {
  const p = props(block), list = arr(dataOf(ctx, "clubs"));
  if (!list.length) return quiet(block, ctx, "lv.clubs.empty");
  const m = mapOf(ctx.site, p.map);
  const markers = list.map((c) => ({ id: c.id, x: c.x, y: c.y, kind: "club", n: c.id && String(c.id).length <= 4 ? c.id : initials(c.name), label: c.name, title: `${c.name}, ${c.town || ""}` }));
  const total = list.reduce((a, c) => a + (+c.members || 0), 0), schools = list.filter((c) => c.school).length;
  const card = (c) => {
    const pt = place(m, c.x, c.y) || [0, 0];
    return `<article class="lv-club" data-lv-sheet="${esc(c.id)}" data-x="${pt[0].toFixed(0)}" data-y="${pt[1].toFixed(0)}" tabindex="-1">`
      + `<div class="lv-club-h"><span class="lv-club-logo">${esc(c.id && String(c.id).length <= 4 ? c.id : initials(c.name))}</span><div><h3>${esc(c.name)}</h3><span class="lv-small lv-muted">${icon("pin", { size: 14 })}${esc(c.town || "")}</span></div></div>`
      + `<dl class="lv-specs">${c.members ? `<div><dt>${esc(t(ctx, "lv.clubs.members"))}</dt><dd>${esc(num(c.members, ctx))}</dd></div>` : ""}<div><dt>${esc(t(ctx, "lv.clubs.school"))}</dt><dd>${c.school ? `<span class="lv-state s-ok">${esc(t(ctx, "lv.yes"))}</span>` : esc(t(ctx, "lv.no"))}</dd></div>${c.days ? `<div class="wide"><dt>${esc(t(ctx, "lv.clubs.days"))}</dt><dd>${esc(c.days)}</dd></div>` : ""}</dl>`
      + (c.text ? `<p class="lv-small">${esc(c.text)}</p>` : "")
      + (c.site || /^\d{4}$/.test(String(c.id || "")) ? `<p class="lv-acts">${c.site ? btn(href(c.site, ctx), t(ctx, "lv.clubs.site"), "lv-btn-ghost lv-btn-sm", "external") : ""}${/^\d{4}$/.test(String(c.id || "")) ? btn(href(`ozimut:club:${c.id}`, ctx), t(ctx, "lk.clubPage"), "lv-btn-ghost lv-btn-sm", "flag") : ""}</p>` : "") + `</article>`;
  };
  const towns = [...new Map([...arr(m.towns).map((tw) => [tw.name, [tw.x, tw.y]]), ...list.map((c) => [c.town, place(m, c.x, c.y)])].filter(([n, pt]) => n && pt)).entries()]
    .sort((a, b) => a[0].localeCompare(b[0], ctx.lang || "fr"));
  const finder = p.finder !== false && towns.length > 1
    ? `<div class="lv-finder"><label class="lv-select"><span>${icon("search", { size: 16 })}${esc(t(ctx, "lv.clubs.finder"))}</span><select data-lv-town><option value="">${esc(t(ctx, "lv.clubs.pick"))}</option>`
      + towns.map(([n, pt]) => `<option value="${esc(n)}" data-x="${(+pt[0]).toFixed(0)}" data-y="${(+pt[1]).toFixed(0)}">${esc(n)}</option>`).join("")
      + `</select></label><p class="lv-finder-out" data-lv-found aria-live="polite" data-tpl="${esc(t(ctx, "lv.clubs.nearest"))}"></p></div>` : "";
  return heading(p.title) + paras(p.intro, "lv-lead") + `<div class="lv-loc lv-clubs" data-lv="locator">`
    + `<p class="lv-small lv-muted">${esc(t(ctx, "lv.clubs.sum", { c: tn(ctx, "lv.clubs.n", list.length), m: num(total, ctx), s: schools }))}</p>`
    + `<div class="lv-loc-split"><div class="lv-loc-map">${drawMap(ctx.site, p.map, markers, { label: p.title || t(ctx, "lv.clubs.aria"), labels: true, skipTowns: list.map((c) => c.town), uid: block.id })}${finder}</div>`
    + `<div class="lv-clubcards">${list.map(card).join("")}</div></div></div>`;
}

function calendar(block, ctx) {
  const deps = ozClub(ctx).deps;
  return agendaBlock(block, ctx, dataOf(ctx, "calendar"), { clubs: true, ozLink: deps.length ? `ozimut:region:${deps.join(",")}` : "ozimut:agenda", ozKey: "lk.see.region" });
}

function challenge(block, ctx) {
  const p = props(block), d = dataOf(ctx, "challenge");
  if (!d || (!arr(d.rows).length && !arr(d.stages).length)) return quiet(block, ctx, "lv.ch.empty");
  const stages = arr(d.stages), rows = arr(d.rows);
  const strip = stages.length ? `<ol class="lv-stages">${stages.map((s, i) => `<li class="st-${esc(s.state || "coming")}"><span class="lv-stage-n">${i + 1}</span><b>${esc(s.name)}</b><span>${esc(fmtDate(s.date, ctx.lang, "short"))} · ${esc(t(ctx, `lv.ch.st.${s.state || "coming"}`))}</span></li>`).join("")}</ol>` : "";
  const cats = [...new Set(rows.map((r) => r.cat).filter(Boolean))].sort();
  const clubsL = [...new Set(rows.map((r) => r.club).filter(Boolean))].sort();
  const sel = (attr, label, opts, all) => `<label class="lv-select"><span>${esc(label)}</span><select ${attr}>${all ? `<option value="">${esc(all)}</option>` : ""}${opts.map((o) => `<option>${esc(o)}</option>`).join("")}</select></label>`;
  const cat0 = cats.length > 1 ? cats[0] : "";   // one category at a time: places are counted within it
  const filters = rows.length ? `<div class="lv-filters">${cats.length > 1 ? sel("data-lv-cat", t(ctx, "lv.col.cat"), cats, "") : ""}${clubsL.length > 1 ? sel("data-lv-club", t(ctx, "lv.club"), clubsL, t(ctx, "lv.allClubs")) : ""}`
    + `<label class="lv-select lv-search"><span>${icon("search", { size: 16 })}${esc(t(ctx, "lv.search"))}</span><input type="search" data-lv-q autocomplete="off"></label></div>` : "";
  const n = stages.length || Math.max(0, ...rows.map((r) => arr(r.stages).length));
  const table = rows.length ? scroll(`<table class="lv-t"><thead><tr><th>#</th><th>${esc(t(ctx, "lv.col.name"))}</th><th>${esc(t(ctx, "lv.club"))}</th><th>${esc(t(ctx, "lv.col.cat"))}</th>`
    + Array.from({ length: n }, (_, i) => `<th class="r" title="${esc(stages[i] ? stages[i].name : "")}">${i + 1}</th>`).join("") + `<th class="r">${esc(t(ctx, "lv.ch.points"))}</th></tr></thead><tbody data-lv-list>`
    + rows.map((r) => `<tr data-lv-row data-cat="${esc(r.cat || "")}" data-club="${esc(r.club || "")}" data-q="${esc(String(r.name || "").toLowerCase())}"${+r.rank === 1 ? ' class="hl"' : ""}${cat0 && r.cat !== cat0 ? " hidden" : ""}><td class="num">${esc(r.rank)}</td><td><b>${esc(r.name)}</b></td><td>${esc(r.club || "")}</td><td class="mono">${esc(r.cat || "")}</td>`
      + Array.from({ length: n }, (_, i) => { const v = arr(r.stages)[i]; return `<td class="num r${v == null ? " lv-muted" : ""}">${v == null ? "—" : esc(v)}</td>`; }).join("") + `<td class="num r"><b>${esc(num(r.points, ctx))}</b></td></tr>`).join("")
    + `</tbody></table>`) + `<p class="lv-none" data-lv-none hidden>${esc(t(ctx, "lv.none"))}</p>` : "";
  const cl = arr(d.clubs).length ? `<h3 class="lv-h3">${esc(t(ctx, "lv.ch.clubs"))}</h3>` + scroll(`<table class="lv-t lv-t-narrow"><thead><tr><th>#</th><th>${esc(t(ctx, "lv.club"))}</th><th class="r">${esc(t(ctx, "lv.ch.points"))}</th></tr></thead><tbody>`
    + arr(d.clubs).map((c) => `<tr${+c.rank === 1 ? ' class="hl"' : ""}><td class="num">${esc(c.rank)}</td><td><b>${esc(c.club)}</b></td><td class="num r">${esc(num(c.points, ctx))}</td></tr>`).join("") + `</tbody></table>`) : "";
  return heading(p.title) + paras(p.intro, "lv-lead") + `<div class="lv-challenge" data-lv="ranking">${d.season ? `<span class="lv-eyebrow">${esc(t(ctx, "lv.ch.season", { s: d.season }))}</span>` : ""}${strip}${filters}${table}${cl}</div>`;
}

function schools(block, ctx) {
  const p = props(block), d = dataOf(ctx, "schools");
  if (!d || (!arr(d.rows).length && !d.count)) return quiet(block, ctx);
  const rows = arr(d.rows);
  const markers = rows.map((r, i) => ({ id: `s${i}`, x: r.x, y: r.y, kind: "dot", label: r.name, title: `${r.name}, ${r.town || ""}` }));
  const map = rows.some((r) => r.x != null) ? `<div class="lv-loc-map">${drawMap(ctx.site, p.map, markers, { label: p.title || t(ctx, "lv.sc.aria"), uid: block.id, skipTowns: rows.map((r) => r.town) })}</div>` : "";
  const table = rows.length ? scroll(`<table class="lv-t"><thead><tr><th>${esc(t(ctx, "lv.sc.school"))}</th><th>${esc(t(ctx, "lv.sc.town"))}</th><th class="r">${esc(t(ctx, "lv.sc.since"))}</th></tr></thead><tbody>`
    + rows.map((r, i) => `<tr data-lv-sheet="s${i}"><td><b>${esc(r.name)}</b></td><td>${esc(r.town || "")}</td><td class="num r">${esc(r.year || "")}</td></tr>`).join("") + `</tbody></table>`) : "";
  const meets = arr(d.meets).length ? `<h3 class="lv-h3">${esc(t(ctx, "lv.sc.meets"))}</h3><ul class="lv-orglist">${arr(d.meets).map((x) => `<li class="lv-org"><span class="lv-y">${esc(fmtDate(x.date, ctx.lang, "shorty"))}</span><span class="lv-org-n"><b>${esc(x.name)}</b><span class="lv-small lv-muted">${esc([x.place, x.who].filter(Boolean).join(" · "))}</span></span></li>`).join("")}</ul>` : "";
  return heading(p.title) + paras(p.intro, "lv-lead") + `<div class="lv-loc lv-schools" data-lv="locator">`
    + (d.count ? `<p class="lv-bigline"><b>${esc(num(d.count, ctx))}</b> ${esc(t(ctx, "lv.sc.count"))}</p>` : "")
    + `<div class="lv-loc-split${map ? "" : " one"}">${map}<div>${table}${meets}</div></div></div>`;
}

function gear(block, ctx) {
  const p = props(block), d = dataOf(ctx, "gear");
  if (!d || !arr(d.items).length) return quiet(block, ctx);
  const weeks = arr(d.weeks), taken = d.taken || {};
  const grid = scroll(`<table class="lv-t lv-grid"><thead><tr><th>${esc(t(ctx, "lv.gear.item"))}</th>${weeks.map((w) => `<th class="c">${esc(w)}</th>`).join("")}</tr></thead><tbody>`
    + arr(d.items).map((it) => `<tr><th scope="row" class="lv-item"><b>${esc(it.name)}</b>${it.note ? `<small>${esc(it.note)}</small>` : ""}</th>`
      + weeks.map((w, i) => { const r = arr(taken[it.id]).find((x) => +x.week === i);
        return `<td class="c">${r ? `<span class="lv-cell taken" title="${esc(r.by)}">${esc(r.by)}</span>` : p.booking !== false ? `<button class="lv-cell free" type="button" data-lv-cell data-item="${esc(it.id)}" data-week="${i}" aria-label="${esc(`${it.name}, ${w} : ${t(ctx, "lv.gear.free")}`)}">${esc(t(ctx, "lv.gear.free"))}</button>` : `<span class="lv-cell free">${esc(t(ctx, "lv.gear.free"))}</span>`}</td>`; }).join("")
      + `</tr>`).join("") + `</tbody></table>`, "lv-scroll-x");
  const form = p.booking !== false ? `<form class="lv-form lv-gearform" data-lv-gearform data-ok="${esc(t(ctx, "lv.gear.ok"))}" data-real="${esc(t(ctx, "lv.gear.real"))}" data-busy="${esc(t(ctx, "lv.gear.busy"))}">`
    + `<div class="lv-form-row"><label class="lv-field"><span>${esc(t(ctx, "lv.gear.item"))}</span><select name="item">${arr(d.items).map((it) => `<option value="${esc(it.id)}">${esc(it.name)}</option>`).join("")}</select></label>`
    + `<label class="lv-field"><span>${esc(t(ctx, "lv.gear.week"))}</span><select name="week">${weeks.map((w, i) => `<option value="${i}">${esc(w)}</option>`).join("")}</select></label></div>`
    + `<div class="lv-form-row"><label class="lv-field"><span>${esc(t(ctx, "lv.club"))}</span><input name="club" maxlength="40" required></label><label class="lv-field"><span>${esc(t(ctx, "lv.gear.for"))}</span><input name="what" maxlength="80"></label></div>`
    + `<p class="lv-acts"><button class="lv-btn lv-btn-accent" type="submit">${esc(t(ctx, "lv.gear.ask"))}</button></p><p class="lv-form-out" role="status" hidden></p></form>` : "";
  return heading(p.title) + paras(p.intro, "lv-lead") + `<div class="lv-gear" data-lv="gear">${grid}<p class="lv-legend"><span><i class="lv-cell-sq taken"></i>${esc(t(ctx, "lv.gear.taken"))}</span><span><i class="lv-cell-sq free"></i>${esc(t(ctx, "lv.gear.free"))}</span></p>${form}</div>`;
}

function formations(block, ctx) {
  const p = props(block), tday = today(ctx);
  const list = arr(dataOf(ctx, "formations")).filter((f) => !f.date || f.date >= tday).sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  if (!list.length) return quiet(block, ctx, "lv.fm.empty");
  const row = (f) => {
    const seats = +f.seats || 0, taken = Math.min(+f.taken || 0, seats || Infinity), full = seats && taken >= seats;
    return `<article class="lv-fm" data-lv-fm="${esc(f.id)}"><div class="lv-tr-when"><b>${esc(fmtDate(f.date, ctx.lang, "short"))}</b><span>${esc(fmtDate(f.date, ctx.lang, "dowlong"))}</span></div>`
      + `<div><h3>${esc(f.title)}</h3>${f.text ? `<p class="lv-small">${esc(f.text)}</p>` : ""}${f.place ? `<p class="lv-place">${icon("pin", { size: 15 })}${esc(f.place)}</p>` : ""}</div>`
      + `<div class="lv-seats">${seats ? `<span class="lv-small"><b class="num" data-lv-taken>${esc(taken)}</b>/${esc(seats)} ${esc(t(ctx, "lv.fm.taken"))}${full ? " · " + esc(t(ctx, "lv.fm.full")) : ""}</span><span class="lv-meter"><i style="width:${seats ? Math.min(100, Math.round(taken / seats * 100)) : 0}%"${full ? ' class="full"' : ""}></i></span>` : ""}`
      + `<button class="lv-btn lv-btn-sm ${full ? "lv-btn-ghost" : "lv-btn-accent"}" type="button" data-lv-fmbtn aria-expanded="false">${esc(t(ctx, full ? "lv.fm.wait" : "lv.fm.signup"))}</button></div>`
      + `<form class="lv-form lv-inline" data-lv-fmform hidden data-ok="${esc(t(ctx, full ? "lv.fm.okWait" : "lv.fm.ok"))}"><div class="lv-form-row"><label class="lv-field"><span>${esc(t(ctx, "lv.f.name"))}</span><input name="name" maxlength="64" required autocomplete="name"></label>`
      + `<label class="lv-field"><span>${esc(t(ctx, "lv.club"))}</span><input name="club" maxlength="80"></label></div><p class="lv-acts"><button class="lv-btn lv-btn-sm" type="submit">${esc(t(ctx, "lv.fm.confirm"))}</button></p><p class="lv-form-out" role="status" hidden></p></form></article>`;
  };
  return heading(p.title) + paras(p.intro, "lv-lead") + `<div class="lv-fms" data-lv="formations" data-real="${esc(t(ctx, "lv.fm.real"))}">${list.map(row).join("")}</div>`;
}

function squad(block, ctx) {
  const p = props(block), d = dataOf(ctx, "squad");
  if (!d || (!arr(d.members).length && !arr(d.camps).length)) return quiet(block, ctx);
  const members = arr(d.members).map((m) => `<div class="lv-person"><span class="lv-av">${esc(initials(m.name))}</span><span><b>${esc(m.name)}</b><span class="lv-small lv-muted">${esc([m.cat, m.club].filter(Boolean).join(" · "))}</span></span></div>`).join("");
  const camps = arr(d.camps).length ? `<h3 class="lv-h3">${esc(t(ctx, "lv.sq.camps"))}</h3><ul class="lv-orglist">${arr(d.camps).map((c) => `<li class="lv-org"><span class="lv-y">${esc(fmtDate(c.date, ctx.lang, "shorty"))}</span><span class="lv-org-n"><b>${esc(c.name)}</b><span class="lv-small lv-muted">${esc(c.place || "")}</span></span></li>`).join("")}</ul>` : "";
  return heading(p.title) + paras(p.intro, "lv-lead") + `<div class="lv-squad">${members ? `<div class="lv-people">${members}</div>` : ""}${camps}</div>`;
}

function cartotheque(block, ctx) {
  const p = props(block);
  return locator(block, ctx, dataOf(ctx, "maps"), { request: true, embargo: p.embargo !== false });
}

export const render = { clubs, calendar, challenge, schools, gear, formations, squad, cartotheque };
