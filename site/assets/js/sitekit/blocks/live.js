// docs/sites/design.md — the « live » blocks: fed by Ozimut (ctx.data, shapes in schema.LIVE), never written by the club.
// export const render = { <type>: (block, ctx) => html } — pure functions of (props, ctx): no DOM, no fetch, no browser API.
// Each returns the block's inner HTML (the section wrapper is render.js's). Empty data: a quiet card in the builder's
// preview or for a member, nothing for a plain visitor. The interactions are site/assets/sitekit/live.js's, on data-lv*.
// The small helpers below are shared with committee.js and event.js.
import { esc, t, tn, fmtDate, fmtTime, toDay, parisDay, href, imgTag, heading, paras, icon } from "../util.js";
import { drawMap } from "./mapsvg.js";
import { clubFacts } from "../ozlinks.js";

// ---- shared helpers -----------------------------------------------------------------------------------------------------
export const arr = (v) => (Array.isArray(v) ? v : []);
export const props = (b) => (b && b.props) || {};
export const dataOf = (ctx, key) => (ctx && ctx.data ? ctx.data[key] : undefined);
// Today in Paris ("YYYY-MM-DD"): ctx.now as a day, a Date, an ISO time or a timestamp.
export function today(ctx) {
  const n = ctx && ctx.now;
  if (typeof n === "string" && /^\d{4}-\d{2}-\d{2}$/.test(n)) return n;
  if (n != null && n !== "") { const d = n instanceof Date ? n : new Date(n); if (!isNaN(d)) return parisDay(d); }
  return parisDay(new Date());
}
export const days = (a, b) => { const x = toDay(a), y = toDay(b); return x && y ? Math.round((y - x) / 864e5) : null; };
const loc = (ctx) => ({ fr: "fr-FR", en: "en-GB", de: "de-DE", es: "es-ES" }[(ctx && ctx.lang) || "fr"] || "fr-FR");
export const num = (n, ctx) => (n == null || n === "" || !isFinite(n) ? "" : new Intl.NumberFormat(loc(ctx)).format(+n));
// An ordinal in the reader's language (« 1er », « 3e », « 2nd », « 4. », « 4.º »).
export function ordinal(ctx, n) {
  let cat = "other";
  try { cat = new Intl.PluralRules(loc(ctx), { type: "ordinal" }).select(+n); } catch (e) { /* other */ }
  if (!["one", "two", "few"].includes(cat)) cat = "other";
  return t(ctx, `lv.ord.${cat}`, { n });
}
export const pct = (v, ctx) => (v == null || !isFinite(v) ? "" : new Intl.NumberFormat(loc(ctx), { style: "percent", maximumFractionDigits: 0 }).format(+v));
// A block whose data is empty: a quiet card for the builder's preview and for members, nothing for a visitor.
export function quiet(block, ctx, key = "lv.empty") {
  if (!(ctx && (ctx.preview || ctx.member))) return "";
  return heading(props(block).title) + `<p class="b-empty lv-empty">${icon("info", { size: 18 })}${esc(t(ctx, key))}</p>`;
}
// Members' data shown to someone who is not a signed-in member of the club.
export function membersCard(block, ctx, key = "lv.membersOnly") {
  return heading(props(block).title) + `<div class="lv-members">${icon("lock", { size: 22 })}<div><b>${esc(t(ctx, key))}</b>`
    + `<span>${esc(t(ctx, "lv.membersHow"))}</span></div><a class="lv-btn lv-btn-ghost lv-btn-sm" href="${esc(href("ozimut:join", ctx))}">${esc(t(ctx, "lv.membersArea"))}</a></div>`;
}
// The day tile: « sam. / 5 / déc. ».
export function dtile(date, ctx, cls = "") {
  const lang = ctx.lang || "fr";
  return `<span class="lv-dt${cls ? " " + cls : ""}" aria-hidden="true"><span class="lv-dt-w">${esc(fmtDate(date, lang, "dow"))}</span>`
    + `<span class="lv-dt-d">${esc(fmtDate(date, lang, "day"))}</span><span class="lv-dt-m">${esc(fmtDate(date, lang, "month"))}</span></span>`;
}
// The entry deadline as a badge.
export function deadline(item, ctx) {
  if (!item.deadline) return item.entriesOpen ? `<span class="lv-dl open">${esc(t(ctx, "lv.dl.open"))}</span>` : "";
  const n = days(today(ctx), item.deadline);
  if (n == null) return "";
  if (n < 0 || item.entriesOpen === false) return `<span class="lv-dl closed">${esc(t(ctx, "lv.dl.closed"))}</span>`;
  if (n === 0) return `<span class="lv-dl soon">${esc(t(ctx, "lv.dl.tonight"))}</span>`;
  if (n <= 7) return `<span class="lv-dl soon">${esc(tn(ctx, "lv.dl.in", n))}</span>`;
  return `<span class="lv-dl open">${esc(t(ctx, "lv.dl.until", { d: fmtDate(item.deadline, ctx.lang, "short") }))}</span>`;
}
export const entriesOpenNow = (item, ctx) => !!item.entriesOpen && (!item.deadline || (days(today(ctx), item.deadline) ?? -1) >= 0);
export const discLabel = (d, ctx) => (d ? t(ctx, `lv.disc.${d}`) : "");
// Initials in round tiles (« faces »), colours from the theme by position.
export function faces(names, max = 6) {
  const list = arr(names).filter(Boolean).slice(0, max);
  if (!list.length) return "";
  return `<span class="lv-faces" aria-hidden="true">${list.map((n) => `<i>${esc(String(n).trim().charAt(0).toUpperCase())}</i>`).join("")}</span>`;
}
// A place: a medal for 1-3, the number else; a status word (mp, dnf, dsq, dns) when there is no place.
export function placeCell(place, status, ctx) {
  if (status && status !== "ok") return `<span class="lv-st" title="${esc(t(ctx, `lv.st.${status}.long`))}">${esc(t(ctx, `lv.st.${status}`))}</span>`;
  if (place == null || place === "") return "—";
  const p = +place;
  return p >= 1 && p <= 3 ? `<span class="lv-medal m${p}">${p}</span>` : `<span class="lv-pl">${esc(place)}</span>`;
}
// A category's age (« H21 » 21, « D16 » 16, « M45 » 45), null when none.
export const catAge = (cat) => { const m = /(\d{1,2})/.exec(String(cat || "")); return m ? +m[1] : null; };
export const isJunior = (cat) => { const a = catAge(cat); return a != null && a <= 20; };
export const catSex = (cat) => { const c = String(cat || "").trim().charAt(0).toUpperCase(); return c === "D" || c === "W" || c === "F" ? "w" : c === "H" || c === "M" ? "m" : ""; };
// Buttons that open a meeting point in the visitor's navigation apps.
export function navLinks(o, ctx, short = false) {
  const lat = +o.lat, lon = +o.lon;
  const ok = isFinite(lat) && isFinite(lon) && !!(lat || lon);
  const q = ok ? `${lat},${lon}` : encodeURIComponent(o.place || "");
  if (!q) return "";
  const g = ok ? `https://www.google.com/maps/dir/?api=1&destination=${q}` : `https://www.google.com/maps/search/?api=1&query=${q}`;
  const links = [[g, t(ctx, "lv.nav.route"), "route"]];
  if (ok && !short) links.push([`https://waze.com/ul?ll=${q}&navigate=yes`, "Waze", ""], [`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=16/${lat}/${lon}`, t(ctx, "lv.nav.map"), "map"]);
  return `<span class="lv-navs">${links.map(([u, l, ic]) => `<a class="lv-btn lv-btn-ghost lv-btn-sm" href="${esc(u)}" target="_blank" rel="noopener">${ic ? icon(ic, { size: 16 }) : ""}${esc(l)}</a>`).join("")}</span>`;
}
// The site's contact page (the first page holding a contact block), else its e-mail, else "".
export function contactHref(ctx, subject) {
  const site = ctx && ctx.site;
  const page = site && arr(site.pages).find((p) => arr(p.blocks).some((b) => b.type === "contact"));
  if (page) return href(page.slug || "", ctx);
  const mail = site && site.identity && site.identity.mail;
  return mail ? `mailto:${mail}${subject ? `?subject=${encodeURIComponent(subject)}` : ""}` : "";
}
// A table in its own scrolling box.
export const scroll = (inner, cls = "") => `<div class="lv-scroll${cls ? " " + cls : ""}" tabindex="0">${inner}</div>`;
// Rows beyond `count` folded behind « Voir les n suivants ».
export function more(rowsHtml, count, ctx) {
  const n = +count > 0 ? +count : rowsHtml.length;
  if (rowsHtml.length <= n) return { head: rowsHtml.join(""), button: "" };
  const head = rowsHtml.slice(0, n).join("") + rowsHtml.slice(n).map((r) => r.replace(/^<(\w+)/, "<$1 data-lv-more hidden")).join("");
  return { head, button: `<p class="lv-morebar"><button class="lv-btn lv-btn-ghost lv-btn-sm" type="button" data-lv-showmore>${esc(tn(ctx, "lv.more", rowsHtml.length - n))}</button></p>` };
}
// Filter chips: [[key, label, dotClass?]…], the first pressed.
export function chips(list, ctx, attrName = "data-f", label = "") {
  if (list.length < 2) return "";
  return `<div class="lv-chips" role="group" aria-label="${esc(label || t(ctx, "lv.filter"))}">${list.map(([k, l, dot], i) =>
    `<button class="lv-chip" type="button" ${attrName}="${esc(k)}" aria-pressed="${i === 0}">${dot ? `<i class="lv-dot ${esc(dot)}"></i>` : ""}${esc(l)}</button>`).join("")}</div>`;
}
export const btn = (url, label, cls = "", ic = "") => (url ? `<a class="lv-btn${cls ? " " + cls : ""}" href="${esc(url)}">${ic ? icon(ic, { size: 16 }) : ""}${esc(label)}</a>` : "");
// Links into Ozimut (docs/sites/design.md; addresses: ozlinks.js): « see it on Ozimut » under a block, a small one beside an item,
// the club's facts they need (code, départements, trainings' address), a runner's name linked to their page (never a minor's).
export const ozFoot = (ctx, link, key) => { const u = link ? href(link, ctx) : ""; return u ? `<p class="lv-foot lv-ozfoot"><a class="lv-link" href="${esc(u)}">${icon("external", { size: 15 })}${esc(t(ctx, key))}</a></p>` : ""; };
export const ozSmall = (ctx, link, key = "lk.onOz") => (link ? `<a class="lv-oz" href="${esc(href(link, ctx))}">${esc(t(ctx, key))}${icon("arrow", { size: 13 })}</a>` : "");
export const ozClub = (ctx) => clubFacts(ctx && ctx.site, ctx && ctx.data);
export const runnerName = (x, ctx, key = "name") => (x && x.rid && !x.minor ? `<a class="lv-rn" href="${esc(href(`ozimut:runner:${x.rid}`, ctx))}">${esc(x[key])}</a>` : esc(x && x[key]));
export const timeOf = (v, ctx) => (v ? fmtTime(v, ctx.lang || "fr") : "");
export const json = (v) => esc(JSON.stringify(v));
// Texts the page's script needs, as a data attribute: { name: key } → ` data-texts="{…}"`.
export const texts = (ctx, keys) => ` data-texts="${json(Object.fromEntries(Object.entries(keys).map(([k, key]) => [k, t(ctx, key)])))}"`;
const JOIN_TEXTS = { join: "lv.join", joined: "lv.joined", you: "lv.you", one: "lv.going.one", other: "lv.going.other", name: "lv.f.fullname", club: "lv.club",
  send: "lv.f.send", cancel: "lv.f.cancel", err: "lv.err", guest: "lv.err.guest", fullname: "lv.err.fullname", already: "lv.err.already", ok: "lv.join.ok", left: "lv.join.left" };
export const hashN = (s) => { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
export function tabs(list, ctx, cls = "") {
  if (list.length < 2) return "";
  return `<div class="lv-tabs${cls ? " " + cls : ""}" role="tablist">${list.map((label, i) => `<button class="lv-tab" type="button" role="tab" data-lv-tab="${i}" aria-selected="${i === 0}">${esc(label)}</button>`).join("")}</div>`;
}
export const panel = (i, inner) => `<div class="lv-panel" role="tabpanel" data-lv-panel="${i}"${i ? " hidden" : ""}>${inner}</div>`;

// ---- agenda (shared with the committees' calendar) ----------------------------------------------------------------------
const KINDS = { race: "away", own: "own", training: "training", social: "social" };
export const kindClass = (e) => (e.organised || e.kind === "own" ? "own" : KINDS[e.kind] || "away");
const rowAttrs = (e) => ` data-lv-row data-kind="${kindClass(e)}" data-disc="${esc(e.discipline || "")}"${e.juniors ? " data-jun" : ""}${e.club ? ` data-club="${esc(e.club)}"` : ""} data-date="${esc(e.date)}"${e.end ? ` data-end="${esc(e.end)}"` : ""}`;
// A row's tags say what matters, not its kind: a competition the club organises (highlighted), a national one; a training or
// a club-life row keeps its kind's tag; the other races carry none (the filter chips sort them). A committee's calendar
// (`o.clubs`: each row names its organising club) marks none as organised.
const orgRace = (e) => (e.organised || e.kind === "own") && e.kind !== "training" && e.kind !== "social";
function evTags(e, ctx, mark = true) {
  const tags = [];
  if (mark && orgRace(e)) tags.push(`<span class="lv-tag lv-tag-org"><i class="lv-dot k-own"></i>${esc(t(ctx, "lv.tag.organised"))}</span>`);
  else if (e.kind === "training" || e.kind === "social") tags.push(`<span class="lv-tag"><i class="lv-dot k-${e.kind}"></i>${esc(t(ctx, `lv.kind.${e.kind}`))}</span>`);
  if (e.level === "Nat.") tags.push(`<span class="lv-tag lv-tag-nat">${esc(t(ctx, "lv.tag.national"))}</span>`);
  if (e.juniors) tags.push(`<span class="lv-tag">${esc(t(ctx, "lv.juniors"))}</span>`);
  const dl = deadline(e, ctx);
  return tags.length || dl ? `<p class="lv-tags">${tags.join("")}${dl}</p>` : "";
}
function evRow(e, ctx, o = {}) {
  const k = kindClass(e), open = entriesOpenNow(e, ctx), url = e.href ? href(e.href, ctx) : "";
  const disc = [discLabel(e.discipline, ctx), e.level === "Nat." ? "" : e.level].filter(Boolean).join(" · ");
  const end = e.end && e.end !== e.date ? `<span>${icon("calendar", { size: 15 })}${esc(t(ctx, "lv.until", { d: fmtDate(e.end, ctx.lang, "short") }))}</span>` : "";
  const meta = [];
  if (e.entered) meta.push(`<span>${icon("users", { size: 16 })}${esc(tn(ctx, "lv.entered", +e.entered))}</span>`);
  if (e.seats) meta.push(`<span>${icon("car", { size: 16 })}${esc(tn(ctx, "lv.seats", +e.seats))}</span>`);
  if (e.deadline && open) meta.push(`<span>${icon("clock", { size: 16 })}${esc(t(ctx, "lv.closing", { d: fmtDate(e.deadline, ctx.lang, "short") }))}</span>`);
  const action = (open && url ? btn(url, t(ctx, "lv.enter"), "lv-btn-accent lv-btn-sm") : url ? btn(url, t(ctx, "lv.details"), "lv-btn-ghost lv-btn-sm") : "")
    + (e.oz && href(e.oz, ctx) !== url ? ozSmall(ctx, e.oz) : "");
  const mark = !o.clubs;
  return `<article class="lv-ev k-${k}${mark && orgRace(e) ? " org" : ""}${o.noTile ? " notile" : ""}"${o.noAttrs ? "" : rowAttrs(e)} data-month="${esc(String(e.date).slice(0, 7))}"${o.hidden ? " hidden" : ""}>`
    + (o.noTile ? "" : dtile(e.date, ctx, k === "own" ? "own" : ""))
    + `<div class="lv-ev-main"><h3 class="lv-ev-name">${esc(e.name)}</h3>`
    + `<p class="lv-ev-sub">${disc ? `<span><b>${esc(disc)}</b></span>` : ""}${e.place ? `<span>${icon("pin", { size: 15 })}${esc(e.place)}</span>` : ""}${end}${e.club ? `<span>${icon("flag", { size: 15 })}${esc(e.club)}</span>` : ""}</p>`
    + evTags(e, ctx, mark)
    + (meta.length ? `<p class="lv-ev-meta">${meta.join("")}</p>` : "")
    + `</div>${action ? `<div class="lv-ev-act">${action}</div>` : ""}</article>`;
}
function monthGrid(ym, items, ctx, first) {
  const [y, m] = ym.split("-").map(Number);
  const d1 = new Date(Date.UTC(y, m - 1, 1)), off = (d1.getUTCDay() + 6) % 7, n = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const tday = today(ctx);
  let cells = "";
  for (let i = 0; i < 7; i++) cells += `<span class="lv-cal-dn">${esc(fmtDate(new Date(Date.UTC(2024, 0, 1 + i)), ctx.lang, "dow"))}</span>`;
  for (let i = 0; i < off; i++) cells += `<span class="lv-cal-d out"></span>`;
  for (let d = 1; d <= n; d++) {
    const iso = `${ym}-${String(d).padStart(2, "0")}`;
    const on = items.filter((e) => e.date <= iso && (e.end || e.date) >= iso);
    const cls = `lv-cal-d${iso === tday ? " today" : ""}${iso < tday ? " past" : ""}`;
    cells += on.length
      ? `<button type="button" class="${cls} has" data-day="${iso}" aria-label="${esc(fmtDate(iso, ctx.lang, "long") + " : " + on.map((e) => e.name).join(", "))}"><span>${d}</span><span class="lv-pips">${on.slice(0, 3).map((e) => `<i class="lv-dot k-${kindClass(e)}"></i>`).join("")}</span></button>`
      : `<span class="${cls}"><span>${d}</span></span>`;
  }
  return `<div class="lv-cal" data-month="${ym}"${first ? "" : " hidden"}><div class="lv-cal-h"><button class="lv-ib" type="button" data-cal="-1" aria-label="${esc(t(ctx, "lv.cal.prev"))}">${icon("arrow-left", { size: 18 })}</button>`
    + `<b>${esc(fmtDate(`${ym}-01`, ctx.lang, "monthyear"))}</b><button class="lv-ib" type="button" data-cal="1" aria-label="${esc(t(ctx, "lv.cal.next"))}">${icon("arrow", { size: 18 })}</button></div>`
    + `<div class="lv-cal-g">${cells}</div></div>`;
}
export function agendaBlock(block, ctx, items, o = {}) {
  const p = props(block), tday = today(ctx);
  let list = arr(items).filter((e) => e && e.date && (e.end || e.date) >= tday).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  if (p.scope === "organised") list = list.filter((e) => e.organised || e.kind === "own");
  if (p.scope === "away") list = list.filter((e) => !(e.organised || e.kind === "own"));
  if (!list.length) return quiet(block, ctx, "lv.agenda.empty");
  const view = ["month", "timeline"].includes(p.view) ? p.view : "list";
  let filters = "";
  if (p.filters !== false) {
    const ks = [...new Set(list.map(kindClass))];
    const ds = [...new Set(list.map((e) => e.discipline).filter(Boolean))];
    const f = [["all", t(ctx, "lv.all")], ...["own", "away", "training", "social"].filter((k) => ks.includes(k)).map((k) => [`k:${k}`, t(ctx, `lv.kind.${k}`), `k-${k}`])];
    if (list.some((e) => e.juniors)) f.push(["jun", t(ctx, "lv.juniors")]);
    if (ds.length > 1) for (const d of ds) f.push([`d:${d}`, discLabel(d, ctx)]);
    filters = f.length > 2 ? chips(f, ctx) : "";
    if (o.clubs) {
      const clubs = [...new Set(list.map((e) => e.club).filter(Boolean))].sort((a, b) => a.localeCompare(b, ctx.lang || "fr"));
      if (clubs.length > 1) filters += `<label class="lv-select"><span>${esc(t(ctx, "lv.club"))}</span><select data-lv-club><option value="">${esc(t(ctx, "lv.allClubs"))}</option>${clubs.map((c) => `<option>${esc(c)}</option>`).join("")}</select></label>`;
    }
    if (filters) filters = `<div class="lv-filters">${filters}</div>`;
  }
  const none = `<p class="lv-none" data-lv-none hidden>${esc(t(ctx, "lv.agenda.none"))}</p>`;
  let body = "";
  if (view === "month") {
    const months = [...new Set(list.flatMap((e) => [String(e.date).slice(0, 7), String(e.end || e.date).slice(0, 7)]))].sort().slice(0, 18);
    const cur = tday.slice(0, 7);
    const firstM = months.includes(cur) ? cur : months[0];
    const inMonth = (e, ym) => String(e.date).slice(0, 7) <= ym && String(e.end || e.date).slice(0, 7) >= ym;
    body = `<div class="lv-agm"><div class="lv-cals">${months.map((ym) => monthGrid(ym, list, ctx, ym === firstM)).join("")}`
      + `<p class="lv-cal-lg">${["own", "away", "training", "social"].filter((k) => list.some((e) => kindClass(e) === k)).map((k) => `<span><i class="lv-dot k-${k}"></i>${esc(t(ctx, `lv.kind.${k}`))}</span>`).join("")}</p></div>`
      + `<div class="lv-ag-list" data-lv-list><p class="lv-ag-day" data-lv-daylabel hidden></p>${list.map((e) => evRow(e, ctx, { hidden: !inMonth(e, firstM), clubs: o.clubs })).join("")}${none}</div></div>`;
  } else if (view === "timeline") {
    const rows = list.map((e) => `<li class="k-${kindClass(e)}"${rowAttrs(e)}><span class="lv-tl-when"><b>${esc(fmtDate(e.date, ctx.lang, "short"))}</b><span>${esc(fmtDate(e.date, ctx.lang, "dowlong"))}</span></span>`
      + `<span class="lv-tl-dot" aria-hidden="true"></span>${evRow(e, ctx, { noTile: true, noAttrs: true, clubs: o.clubs })}</li>`);
    const m = more(rows, p.count, ctx);
    body = `<ol class="lv-tl" data-lv-list>${m.head}</ol>${m.button}${none}`;
  } else {
    let cur = "";
    const rows = list.map((e) => {
      const ym = String(e.date).slice(0, 7);
      const head = `<h3 class="lv-ag-month"${ym !== cur ? "" : " hidden"}>${esc(fmtDate(e.date, ctx.lang, "monthyear"))}</h3>`;
      cur = ym;
      return `<div class="lv-ag-item"${rowAttrs(e)}>${head}${evRow(e, ctx, { noAttrs: true, clubs: o.clubs })}</div>`;
    });
    const m = more(rows, p.count, ctx);
    body = `<div class="lv-ag-list" data-lv-list>${m.head}${none}</div>${m.button}`;
  }
  const ics = ctx.base ? `<p class="lv-foot"><a class="lv-link" href="${esc(ctx.base)}/agenda.ics">${icon("calendar", { size: 16 })}${esc(t(ctx, "lv.ics"))}</a></p>` : "";
  const oz = o.noOz ? "" : ozFoot(ctx, o.ozLink || "ozimut:agenda", o.ozKey || "lk.see.agenda");
  return heading(p.title) + `<div class="lv-agenda" data-lv="agenda" data-view="${view}"${texts(ctx, { day: "lv.cal.day", month: "lv.cal.month" })}>${filters}${body}${o.noIcs ? "" : ics}${oz}</div>`;
}

// ---- trainings -------------------------------------------------------------------------------------------------------------
function whoLine(tr, ctx) {
  const n = +tr.count || arr(tr.going).length;
  const names = arr(tr.going);
  const list = names.slice(0, 8).join(", ") + (names.length > 8 ? " " + t(ctx, "lv.andMore", { n: names.length - 8 }) : "");
  return `<span class="lv-cnt">${esc(tn(ctx, "lv.going", n))}</span>${faces(names)}${names.length ? `<span class="lv-names">${esc(list)}</span>` : ""}`;
}
const joinBtn = (tr, ctx, key = "lv.join") => `<button class="lv-btn lv-btn-sm lv-join" type="button" data-lv-join="${esc(tr.id)}" data-label="${esc(t(ctx, key))}" aria-pressed="${!!tr.mine}">${tr.mine ? icon("check", { size: 16 }) + esc(t(ctx, "lv.joined")) : esc(t(ctx, key))}</button>`;
// a training without a sign-up list says nothing of who comes
const whoBox = (tr, ctx, tag = "div") => tr.noreg ? "" : `<${tag} class="lv-who" data-lv-who data-count="${+tr.count || arr(tr.going).length}" data-names="${json(arr(tr.going))}">${whoLine(tr, ctx)}</${tag}>`;
export function trainingRow(tr, ctx, o = {}) {
  const lang = ctx.lang || "fr", past = tr.past || days(today(ctx), tr.date) < 0;
  const canJoin = o.signup && tr.open && !past;
  return `<article class="lv-tr${past ? " past" : ""}" data-lv-tr="${esc(tr.id)}">`
    + `<div class="lv-tr-when"><b>${esc(fmtDate(tr.date, lang, "dowlong"))} ${esc(fmtDate(tr.date, lang, "short"))}</b>${tr.time ? `<span>${esc(timeOf(tr.time, ctx))}</span>` : ""}</div>`
    + `<div class="lv-tr-main">${tr.theme ? `<span class="lv-eyebrow">${esc(tr.theme)}</span>` : ""}<h3>${esc(tr.title || "")}</h3>`
    + (tr.place ? `<p class="lv-place">${icon("pin", { size: 16 })}${esc(tr.place)}</p>` : "")
    + (tr.text ? `<p class="lv-small lv-tr-text">${esc(tr.text)}</p>` : "")
    + (tr.coach ? `<p class="lv-small lv-muted">${esc(t(ctx, "lv.coach", { name: tr.coach }))}</p>` : "")
    + (past ? (tr.analysis ? `<p>${btn(href(tr.analysis, ctx), t(ctx, "lv.replay"), "lv-btn-ghost lv-btn-sm", "route")}</p>` : "") : navLinks(tr, ctx))
    + `</div><div class="lv-tr-who">${whoBox(tr, ctx)}${canJoin ? joinBtn(tr, ctx, o.joinKey) : ""}${!past && tr.href ? ozSmall(ctx, tr.href, "lk.training") : ""}</div></article>`;
}
function trainings(block, ctx) {
  const p = props(block), tday = today(ctx), all = arr(dataOf(ctx, "trainings"));
  const next = all.filter((x) => !x.past && x.date >= tday).sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || "")));
  const past = all.filter((x) => x.past || x.date < tday).sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  if (!next.length && !(p.past && past.length)) return quiet(block, ctx, "lv.tr.empty");
  const m = more(next.map((x) => trainingRow(x, ctx, { signup: p.signup !== false })), p.count, ctx);
  const pastHtml = p.past && past.length
    ? `<details class="lv-past"><summary>${esc(tn(ctx, "lv.tr.past", past.length))}</summary>${past.slice(0, 12).map((x) => trainingRow(x, ctx, {})).join("")}</details>` : "";
  return heading(p.title) + `<div class="lv-trainings" data-lv="trainings"${texts(ctx, JOIN_TEXTS)}>${next.length ? m.head : `<p class="lv-none">${esc(t(ctx, "lv.tr.empty"))}</p>`}${m.button}${pastHtml}</div>`
    + ozFoot(ctx, `ozimut:trainings:${ozClub(ctx).slug}`, "lk.see.trainings");
}

// ---- next up ---------------------------------------------------------------------------------------------------------------
function nextup(block, ctx) {
  const p = props(block), d = dataOf(ctx, "nextup") || {}, tr = d.training, race = d.race, lang = ctx.lang || "fr";
  if (!tr && !race) return quiet(block, ctx);
  const cell = (ic, k, title, sub, extra, acts) => `<div class="lv-nu-c"><span class="lv-nu-k">${icon(ic, { size: 18 })}${esc(t(ctx, k))}</span>`
    + `<p class="lv-nu-t">${title}</p><p class="lv-nu-d">${sub}</p>${extra}${acts ? `<p class="lv-acts">${acts}</p>` : ""}</div>`;
  let h = "";
  if (tr) {
    const when = `${fmtDate(tr.date, lang, "dow")} ${fmtDate(tr.date, lang, "short")}${tr.time ? " · " + timeOf(tr.time, ctx) : ""}`;
    h += cell("start", "lv.nu.training", `${esc(when)} — ${esc(tr.title || "")}`, esc(tr.place || ""), whoBox(tr, ctx, "p"),
      (tr.open ? joinBtn(tr, ctx) : "") + navLinks(tr, ctx, true) + (tr.href ? ozSmall(ctx, tr.href, "lk.training") : ""));
  }
  if (race) {
    const when = `${fmtDate(race.date, lang, "dow")} ${fmtDate(race.date, lang, "short")}`;
    const url = race.href ? href(race.href, ctx) : "", open = entriesOpenNow(race, ctx);
    h += cell("finish", "lv.nu.race", `${esc(when)} — ${esc(race.name || "")}`,
      [race.place, race.entered ? tn(ctx, "lv.entered", +race.entered) : ""].filter(Boolean).map(esc).join(" · "),
      `<p class="lv-tags">${deadline(race, ctx)}</p>`,
      url ? btn(url, t(ctx, open ? "lv.enter" : "lv.details"), open ? "lv-btn-accent lv-btn-sm" : "lv-btn-ghost lv-btn-sm") : "");
  }
  return heading(p.title) + `<div class="lv-nextup${tr && race ? "" : " one"}" data-lv="nextup"${texts(ctx, JOIN_TEXTS)}>${h}</div>`;
}
function tryouts(block, ctx) {
  const p = props(block), tday = today(ctx);
  const list = arr(dataOf(ctx, "tryouts")).filter((x) => x.date >= tday).sort((a, b) => a.date.localeCompare(b.date));
  if (!list.length) return quiet(block, ctx, "lv.tr.empty");
  return heading(p.title) + paras(p.text, "lv-lead") + `<div class="lv-trainings lv-tryouts" data-lv="trainings"${texts(ctx, JOIN_TEXTS)}>${list.slice(0, 6).map((x) => trainingRow(x, ctx, { signup: true, joinKey: "lv.try" })).join("")}</div>`
    + ozFoot(ctx, `ozimut:trainings:${ozClub(ctx).slug}`, "lk.see.trainings");
}
function join(block, ctx) {
  const p = props(block), d = dataOf(ctx, "join") || {};
  const c = contactHref(ctx, t(ctx, "lv.join.subject"));
  return heading(p.title) + `<div class="lv-joincard">${icon("users", { size: 30, cls: "lv-joinic" })}<div>`
    + (d.season ? `<span class="lv-eyebrow">${esc(t(ctx, "lv.join.season", { s: d.season }))}</span>` : "")
    + (p.text ? paras(p.text) : `<p>${esc(t(ctx, d.online ? "lv.join.online" : "lv.join.text"))}</p>`)
    + (d.contact ? `<p class="lv-small lv-muted">${esc(t(ctx, "lv.join.contact", { who: d.contact }))}</p>` : "")
    + `<p class="lv-acts">${d.online ? btn(href("ozimut:join", ctx), t(ctx, "lv.join.btn"), "lv-btn-accent", "arrow") : ""}${c ? btn(c, t(ctx, "lv.join.ask"), d.online ? "lv-btn-ghost" : "lv-btn-accent", "mail") : ""}</p></div></div>`;
}

// ---- results ---------------------------------------------------------------------------------------------------------------
function weekend(block, ctx) {
  const p = props(block), d = dataOf(ctx, "weekend");
  if (!d || (!arr(d.lines).length && !d.races)) return quiet(block, ctx, "lv.wk.empty");
  const lines = arr(d.lines);
  const isPod = (l) => +l.place >= 1 && +l.place <= 3;
  const pods = lines.filter(isPod).sort((a, b) => a.place - b.place);
  const rest = p.podiumsOnly ? [] : lines.filter((l) => !isPod(l));
  const nP = d.podiums != null ? +d.podiums : pods.length;
  const big = `<b>${esc(tn(ctx, "lv.podiums", nP))}</b>${esc(t(ctx, "lv.wk.big", { r: tn(ctx, "lv.runners", +d.runners || 0), c: tn(ctx, "lv.races", +d.races || 0) }))}`;
  const line = (l) => `<li>${placeCell(l.place, null, ctx)}<span class="lv-pod-w"><b>${runnerName(l, ctx)}</b><span>${esc([l.cat, l.race].filter(Boolean).join(" · "))}</span></span>${l.note ? `<span class="lv-pod-t num">${esc(l.note)}</span>` : ""}</li>`;
  return heading(p.title) + `<div class="lv-wk" data-lv="weekend">`
    + `<div class="lv-wk-head">${d.label ? `<span class="lv-eyebrow">${icon("finish", { size: 16 })}${esc(d.label)}</span>` : ""}<p class="lv-wk-big">${big}</p>`
    + `<p class="lv-small lv-muted">${esc(t(ctx, "lv.wk.auto"))}</p>${arr(d.links).length ? `<p class="lv-acts">${arr(d.links).map((l) => btn(href(l.href, ctx), l.label || "", "lv-btn-ghost lv-btn-sm", "arrow")).join("")}</p>` : ""}</div>`
    + `<div class="lv-wk-lines">${pods.length ? `<ol class="lv-pods">${pods.map(line).join("")}</ol>` : ""}${rest.length ? `<ul class="lv-pods lv-pods-rest">${rest.map(line).join("")}</ul>` : ""}</div>`
    + `</div>` + ozFoot(ctx, ozClub(ctx).code ? `ozimut:club:${ozClub(ctx).code}` : "ozimut:past", "lk.see.results");
}
function results(block, ctx) {
  const p = props(block);
  let races = arr(dataOf(ctx, "results")).filter((r) => r && arr(r.rows).length).sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  if (p.juniors) races = races.map((r) => ({ ...r, rows: arr(r.rows).filter((x) => isJunior(x.cat)) })).filter((r) => r.rows.length);
  const lines = p.view === "lines";
  races = races.slice(0, +p.count > 0 ? +p.count : lines ? 6 : 4);
  if (!races.length) return quiet(block, ctx, "lv.res.empty");
  const lang = ctx.lang || "fr";
  const isPodium = (x) => x.podium || (!x.status && +x.place >= 1 && +x.place <= 3 && x.podium !== false && x.circuit);
  if (lines) {
    // a headline a race (owner, 2026-12-02): date · race · the club's runners · its circuit podiums · Résultats →, one line on a
    // computer, two at most on a phone
    const item = (r) => {
      const pods = r.rows.filter(isPodium).sort((a, b) => a.place - b.place || String(a.name).localeCompare(String(b.name)));
      const named = pods.slice(0, 3).map((x) => `${runnerName(x, ctx)} ${esc(ordinal(ctx, x.place))}`).join(", ");
      const extra = pods.length > 3 ? ` ${esc(t(ctx, "lv.rl.more", { n: pods.length - 3 }))}` : "";
      const name = r.href ? `<a href="${esc(href(r.href, ctx))}">${esc(r.race)}</a>` : esc(r.race);
      const an = r.analysis || r.splits;
      return `<li class="lv-rl-i"><span class="lv-rl-d num">${esc(fmtDate(r.date, lang, "short"))}</span>`
        + `<span class="lv-rl-m"><b class="lv-rl-n" title="${esc(r.race)}">${name}</b><span class="lv-rl-c">${esc(tn(ctx, "lv.res.club", r.rows.length))}</span>`
        + (pods.length ? `<span class="lv-rl-p">${icon("trophy", { size: 14 })}${named}${extra}</span>` : "") + `</span>`
        + `<span class="lv-rl-a">${r.href ? `<a class="lv-link" href="${esc(href(r.href, ctx))}">${esc(t(ctx, "lv.rl.results"))}${icon("arrow", { size: 13 })}</a>` : ""}`
        + `${an ? `<a class="lv-link" href="${esc(href(an, ctx))}">${esc(t(ctx, "lk.analysis"))}</a>` : ""}</span></li>`;
    };
    return heading(p.title) + `<ul class="lv-rl">${races.map(item).join("")}</ul>`
      + ozFoot(ctx, ozClub(ctx).code ? `ozimut:club:${ozClub(ctx).code}` : "ozimut:past", "lk.see.results");
  }
  if (p.podiums) {
    // podiums only (owner, 2026-12-01): a short line a race, its podiums on their circuit
    const item = (r) => {
      const pods = r.rows.filter(isPodium).sort((a, b) => a.place - b.place);
      return `<li class="lv-rp"><div class="lv-rp-h"><span class="lv-eyebrow">${esc([fmtDate(r.date, lang, "long"), r.level, r.place].filter(Boolean).join(" · "))}</span>`
        + `<b>${r.href ? `<a href="${esc(href(r.href, ctx))}">${esc(r.race)}</a>` : esc(r.race)}</b><span class="lv-small lv-muted">${esc(tn(ctx, "lv.res.club", r.rows.length))}</span></div>`
        + (pods.length ? `<ol class="lv-rp-p">${pods.map((x) => `<li>${placeCell(x.place, null, ctx)}<span><b>${runnerName(x, ctx)}</b> <span class="lv-small lv-muted">${esc(x.circuit ? (/^(circuit|course|bahn|recorrido)/i.test(x.circuit) ? x.circuit : t(ctx, "lv.res.circuit", { c: x.circuit })) : x.cat || "")}</span></span></li>`).join("")}</ol>`
          : `<p class="lv-small lv-muted">${esc(t(ctx, "lv.res.noPodium"))}</p>`) + `</li>`;
    };
    return heading(p.title) + `<ul class="lv-rps">${races.map(item).join("")}</ul>`
      + ozFoot(ctx, ozClub(ctx).code ? `ozimut:club:${ozClub(ctx).code}` : "ozimut:past", "lk.see.results");
  }
  const table = (r) => {
    const sc = r.rows.some((x) => x.score != null && x.score !== "");
    const ci = r.rows.some((x) => x.circuit);
    return scroll(`<table class="lv-t"><thead><tr><th>${esc(t(ctx, "lv.col.place"))}</th><th>${esc(t(ctx, "lv.col.name"))}</th><th>${esc(t(ctx, "lv.col.cat"))}</th>${ci ? `<th>${esc(t(ctx, "lv.col.circuit"))}</th>` : ""}<th class="r">${esc(t(ctx, "lv.col.time"))}</th>${sc ? `<th class="r">${esc(t(ctx, "lv.col.score"))}</th>` : ""}</tr></thead><tbody>`
      + r.rows.map((x) => `<tr${+x.place === 1 && !x.status ? ' class="hl"' : ""}><td>${placeCell(x.place, x.status, ctx)}</td><td><b>${runnerName(x, ctx)}</b></td><td class="mono">${esc(x.cat || "")}</td>${ci ? `<td>${esc(x.circuit || "")}</td>` : ""}<td class="num r">${esc(typeof x.time === "number" ? fmtTime(x.time) : x.time || "—")}</td>${sc ? `<td class="num r">${x.score ? esc(num(x.score, ctx)) : "—"}</td>` : ""}</tr>`).join("")
      + `</tbody></table>`);
  };
  const panels = races.map((r, i) => panel(i, `<div class="lv-res-h"><div><span class="lv-eyebrow">${esc([fmtDate(r.date, lang, "long"), r.level, r.place].filter(Boolean).join(" · "))}</span><h3>${esc(r.race)}</h3>`
    + `<span class="lv-small lv-muted">${esc(tn(ctx, "lv.res.club", r.rows.length))}</span></div><p class="lv-acts">${r.href ? btn(href(r.href, ctx), t(ctx, "lv.res.full"), "lv-btn-ghost lv-btn-sm", "arrow") : ""}${r.splits ? btn(href(r.splits, ctx), t(ctx, "lk.splits"), "lv-btn-ghost lv-btn-sm", "clock") : ""}${r.analysis ? btn(href(r.analysis, ctx), t(ctx, "lk.analysis"), "lv-btn-ghost lv-btn-sm", "route") : ""}</p></div>${table(r)}`
    + (r.rows.some((x) => x.status === "mp") ? `<p class="lv-note">${esc(t(ctx, "lv.res.mpNote"))}</p>` : ""))).join("");
  return heading(p.title) + `<div class="lv-results" data-lv="tabs">${tabs(races.map((r) => r.race), ctx)}${panels}</div>`
    + ozFoot(ctx, ozClub(ctx).code ? `ozimut:club:${ozClub(ctx).code}` : "ozimut:past", "lk.see.results");
}
// The season's best (owner, 2026-12-02): a card a discipline, women and men side by side, three of each by default.
function season(block, ctx) {
  const p = props(block), d = dataOf(ctx, "season");
  const want = p.disciplines === "For" || p.disciplines === "Spr" ? p.disciplines : "";
  const groups = arr(d && d.disciplines).filter((g) => (!want || g.terrain === want) && (arr(g.w).length || arr(g.m).length));
  if (!groups.length) return quiet(block, ctx, "lv.ss.empty");
  const lang = ctx.lang || "fr", n = Math.min(Math.max(+p.count || 3, 1), 5);
  const when = d.current && d.asOf ? t(ctx, "lv.ss.until", { y: d.season, d: fmtDate(d.asOf, lang, "short") }) : t(ctx, "lv.ss.season", { y: d.season });
  const line = (x, i) => {
    const rank = +x.rank || i + 1;
    const best = x.best ? (x.bestRace ? t(ctx, "lv.ss.best", { v: num(x.best, ctx), race: x.bestRace, d: fmtDate(x.bestDate, lang, "short") }) : t(ctx, "lv.ss.bestOnly", { v: num(x.best, ctx) })) : "";
    return `<li class="lv-ss-r${rank <= 3 ? ` r${rank}` : ""}"${best ? ` title="${esc(best)}"` : ""}>${placeCell(rank, null, ctx)}`
      + `<span class="lv-ss-w"><b>${runnerName(x, ctx)}</b><span class="lv-small lv-muted">${esc([x.cat, x.races ? tn(ctx, "lv.races", +x.races) : ""].filter(Boolean).join(" · "))}</span></span>`
      + `<span class="lv-ss-v num">${esc(num(x.value, ctx))}</span></li>`;
  };
  const col = (list, key) => `<div class="lv-ss-col"><h4 class="lv-ss-sex">${esc(t(ctx, key))}</h4>`
    + (arr(list).length ? `<ol class="lv-ss-list">${arr(list).slice(0, n).map(line).join("")}</ol>` : `<p class="lv-small lv-muted">${esc(t(ctx, "lv.ss.nobody"))}</p>`) + `</div>`;
  const cards = groups.map((g) => `<section class="lv-ss-card"><h3 class="lv-h3">${esc(discLabel(g.terrain, ctx))}</h3><div class="lv-ss-cols">${col(g.w, "lv.ss.w")}${col(g.m, "lv.ss.m")}</div></section>`).join("");
  const code = ozClub(ctx).code;
  return heading(p.title) + `<div class="lv-season" data-lv="season"><p class="lv-ss-head"><span class="lv-eyebrow">${icon("trophy", { size: 16 })}${esc(when)}</span>`
    + `<span class="lv-small lv-muted">${esc(t(ctx, "lv.ss.legend"))}</span></p><div class="lv-ss-grid${groups.length === 1 ? " one" : ""}">${cards}</div></div>`
    + (code ? ozFoot(ctx, `ozimut:ranking:${code}`, "lk.see.ranking") : "");
}
function ranking(block, ctx) {
  const p = props(block), raw = dataOf(ctx, "ranking");
  // the server gives the block's discipline at the top level and the others in byTerrain
  const d = raw && p.terrain && raw.terrain && p.terrain !== raw.terrain && raw.byTerrain && raw.byTerrain[p.terrain] ? { ...raw, ...raw.byTerrain[p.terrain], terrain: p.terrain } : raw;
  const pd = ctx.site && ctx.site.settings && ctx.site.settings.publicData;
  const rule = (pd && pd.ranking) || "members";
  if (rule === "off") return ctx.preview ? quiet(block, ctx, "lv.rk.off") : "";
  if (rule !== "public" && !ctx.member) return membersCard(block, ctx, "lv.rk.members");
  if (!d || !arr(d.rows).length) return quiet(block, ctx, "lv.rk.empty");
  const terr = p.terrain || d.terrain || "For";
  const rows = arr(d.rows).map((r) => `<tr data-lv-row data-sex="${catSex(r.cat)}"${isJunior(r.cat) ? " data-jun" : ""}${catAge(r.cat) >= 35 ? " data-vet" : ""}>`
    + `<td class="num">${esc(r.rank)}</td><td><b>${runnerName(r, ctx)}</b></td><td class="mono">${esc(r.cat || "")}</td><td class="num r">${esc(num(r.value, ctx))}</td>`
    + `<td class="num r ${+r.delta > 0 ? "up" : +r.delta < 0 ? "down" : ""}">${r.delta == null ? "" : esc((+r.delta > 0 ? "+" : +r.delta < 0 ? "−" : "") + num(Math.abs(+r.delta), ctx))}</td></tr>`);
  const m = more(rows, p.count || 15, ctx);
  const filt = chips([["all", t(ctx, "lv.all")], ["jun", t(ctx, "lv.rk.jun")], ["w", t(ctx, "lv.rk.w")], ["m", t(ctx, "lv.rk.m")], ["vet", t(ctx, "lv.rk.vet")]], ctx, "data-f");
  const prog = p.progress !== false && arr(d.progress).length
    ? `<div class="lv-prog">${arr(d.progress).slice(0, 3).map((x) => `<div class="lv-progc"><span class="lv-big up">+${esc(num(x.delta, ctx))}</span><b>${esc(x.name)}</b><span class="lv-small lv-muted">${esc(t(ctx, "lv.rk.prog", { cat: x.cat || "" }))}</span></div>`).join("")}</div>` : "";
  const cup = d.cup && d.cup.place ? `<p class="lv-cup">${icon("trophy", { size: 22 })}<span>${esc(t(ctx, "lv.rk.cup", { p: ordinal(ctx, d.cup.place), of: d.cup.of || "" }))}</span></p>` : "";
  return heading(p.title) + `<div class="lv-ranking" data-lv="ranking">`
    + `<p class="lv-small lv-muted">${esc(t(ctx, "lv.rk.lede", { terr: discLabel(terr, ctx), n: d.ranked || arr(d.rows).length, d: fmtDate(d.asOf, ctx.lang, "full") }))}</p>`
    + prog + filt + scroll(`<table class="lv-t"><thead><tr><th>#</th><th>${esc(t(ctx, "lv.col.name"))}</th><th>${esc(t(ctx, "lv.col.cat"))}</th><th class="r">${esc(t(ctx, "lv.col.index"))}</th><th class="r">${esc(t(ctx, "lv.col.delta"))}</th></tr></thead><tbody data-lv-list>${m.head}</tbody></table>`)
    + `<p class="lv-none" data-lv-none hidden>${esc(t(ctx, "lv.none"))}</p>` + m.button + cup + `</div>`
    + ozFoot(ctx, `ozimut:ranking:${ozClub(ctx).code}`, "lk.see.ranking");
}
function palmares(block, ctx) {
  const p = props(block), d = dataOf(ctx, "palmares") || {}, from = +p.from || 0;
  const titles = arr(d.titles).filter((x) => !from || +x.year >= from).sort((a, b) => b.year - a.year || a.medal - b.medal);
  const relays = p.relays === false ? [] : arr(d.relays).filter((x) => !from || +x.year >= from).sort((a, b) => b.year - a.year);
  if (!titles.length && !relays.length) return quiet(block, ctx, "lv.pal.empty");
  const tl = titles.map((x) => `<li><span class="lv-y">${esc(x.year)}</span><span class="lv-medal m${+x.medal || 0}">${esc(x.medal || "")}</span><span><b>${esc(x.who)}</b>${x.cat ? ` <span class="mono lv-muted">${esc(x.cat)}</span>` : ""}<br>${x.link ? `<a class="lv-small lv-pal-a" href="${esc(href(x.link, ctx))}">${esc(x.what)}</a>` : `<span class="lv-small">${esc(x.what)}</span>`}</span></li>`).join("");
  // relays: one line a year, a small chip a competition (owner, 2026-12-01: the tiles took too much scrolling)
  const years = [...new Set(relays.map((x) => x.year))];
  // a chip with a `link` opens that edition's ranking on Ozimut (the digest's lines; a demo's may have none)
  const chip = (x) => { const tag = x.link ? "a" : "span";
    return `<${tag} class="lv-rchip${+x.place === 1 ? " gold" : +x.place <= 3 ? " pod" : ""}"${x.link ? ` href="${esc(href(x.link, ctx))}"` : ""} title="${esc(x.what + (x.team ? " · " + x.team : ""))}"><b>${esc(ordinal(ctx, x.place))}</b> ${esc(x.short || x.what)}</${tag}>`; };
  const rl = years.map((y) => `<div class="lv-ryear"><span class="lv-y">${esc(y)}</span><span class="lv-rchips">${relays.filter((x) => x.year === y).sort((a, b) => a.place - b.place).map(chip).join("")}</span></div>`).join("");
  return heading(p.title) + `<div class="lv-pal${titles.length && relays.length ? "" : " one"}">${titles.length ? `<div><h3 class="lv-h3">${esc(t(ctx, "lv.pal.titles"))}</h3><ol class="lv-titles">${tl}</ol></div>` : ""}`
    + (relays.length ? `<div><h3 class="lv-h3">${esc(t(ctx, "lv.pal.relays"))}</h3><div class="lv-rlist">${rl}</div></div>` : "") + `</div>` + ozFoot(ctx, "ozimut:palmares", "lk.see.palmares");
}
function bars(seasons, ctx) {
  const W = 560, H = 220, L = 36, T = 16, B = 26, max = Math.max(...seasons.map((s) => +s.members || 0), 1);
  const top = Math.ceil(max / 30) * 30 || 30, bw = (W - L - 8) / seasons.length;
  let s = "";
  for (let v = 0; v <= top; v += top / 3) { const y = T + (H - T - B) * (1 - v / top); s += `<line class="lv-gl" x1="${L}" x2="${W}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}"/><text class="lv-ax" x="${L - 6}" y="${(y + 4).toFixed(1)}" text-anchor="end">${Math.round(v)}</text>`; }
  seasons.forEach((x, i) => {
    const h = (H - T - B) * (+x.members || 0) / top, X = L + 4 + i * bw, last = i === seasons.length - 1;
    s += `<rect class="lv-bar${last ? " last" : ""}" x="${(X + bw * 0.16).toFixed(1)}" y="${(H - B - h).toFixed(1)}" width="${(bw * 0.68).toFixed(1)}" height="${h.toFixed(1)}" rx="2"><title>${esc(x.year)} : ${esc(x.members)}</title></rect>`
      + `<text class="lv-ax" x="${(X + bw / 2).toFixed(1)}" y="${H - 8}" text-anchor="middle">${esc(String(x.year).slice(-2))}</text>`;
    if (last) s += `<text class="lv-lab" x="${(X + bw / 2).toFixed(1)}" y="${(H - B - h - 6).toFixed(1)}" text-anchor="middle">${esc(x.members)}</text>`;
  });
  return `<svg class="lv-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t(ctx, "lv.fig.seasons"))}">${s}</svg>`;
}
function pyramid(rows, ctx) {
  const W = 560, rh = 26, H = rows.length * rh + 30, mid = W / 2, mx = Math.max(...rows.flatMap((r) => [+r.w || 0, +r.m || 0]), 1), g = 50, sc = (mid - g - 40) / mx;
  const tw = rows.reduce((a, r) => a + (+r.w || 0), 0), tm = rows.reduce((a, r) => a + (+r.m || 0), 0);
  let s = `<text class="lv-lab" x="${mid - g}" y="13" text-anchor="end">${esc(t(ctx, "lv.fig.w", { n: tw }))}</text><text class="lv-lab" x="${mid + g}" y="13">${esc(t(ctx, "lv.fig.m", { n: tm }))}</text>`;
  rows.forEach((r, i) => {
    const y = 22 + i * rh, w = (+r.w || 0) * sc, m = (+r.m || 0) * sc;
    s += `<rect class="lv-pw" x="${(mid - g - w).toFixed(1)}" y="${y}" width="${w.toFixed(1)}" height="${rh - 6}" rx="2"/><rect class="lv-pm" x="${mid + g}" y="${y}" width="${m.toFixed(1)}" height="${rh - 6}" rx="2"/>`
      + `<text class="lv-ax" x="${mid}" y="${y + 14}" text-anchor="middle">${esc(r.band)}</text><text class="lv-ax" x="${(mid - g - 6 - w).toFixed(1)}" y="${y + 14}" text-anchor="end">${esc(r.w)}</text><text class="lv-ax" x="${(mid + g + 6 + m).toFixed(1)}" y="${y + 14}">${esc(r.m)}</text>`;
  });
  return `<svg class="lv-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t(ctx, "lv.fig.pyramid"))}">${s}</svg>`;
}
function clubfigures(block, ctx) {
  const p = props(block), d = dataOf(ctx, "figures");
  if (!d || !d.members) return quiet(block, ctx);
  // the federation's licence counts are not public: the club types its own (licensed, youngLicensed); the others are runners
  // who raced in the last 12 months (owner, 2026-12-01: « licenciés » was wrong for them)
  const own = [[+p.licensed || null, "lv.fig.licensed"], [+p.youngLicensed || null, "lv.fig.youngLicensed"]].filter(([v]) => v);
  const tiles = [...own, [d.members, "lv.fig.members"], [d.juniors, "lv.fig.juniors"], [d.women != null ? pct(d.women, ctx) : null, "lv.fig.women"], [d.ranked, "lv.fig.ranked"]]
    .filter(([v]) => v != null && v !== "").map(([v, k]) => `<div class="lv-fig"><b>${esc(typeof v === "number" ? num(v, ctx) : v)}</b><span>${esc(t(ctx, k))}</span></div>`).join("");
  const charts = [];
  if (p.seasons !== false && arr(d.seasons).length > 1) charts.push(`<figure class="lv-chartc"><figcaption>${esc(t(ctx, "lv.fig.seasons"))}</figcaption>${bars(arr(d.seasons).slice(-12), ctx)}</figure>`);
  if (p.pyramid !== false && arr(d.pyramid).length) charts.push(`<figure class="lv-chartc"><figcaption>${esc(t(ctx, "lv.fig.pyramid"))}</figcaption>${pyramid(arr(d.pyramid), ctx)}</figure>`);
  return heading(p.title) + `<div class="lv-figs">${tiles}</div><p class="lv-small lv-muted">${esc(t(ctx, "lv.fig.note"))}</p>${charts.length ? `<div class="lv-charts${charts.length === 1 ? " one" : ""}">${charts.join("")}</div>` : ""}`
    + (ozClub(ctx).code ? ozFoot(ctx, `ozimut:club:${ozClub(ctx).code}`, "lk.see.club") : "");
}
function records(block, ctx) {
  const p = props(block), list = arr(dataOf(ctx, "records"));
  if (!list.length) return quiet(block, ctx);
  return heading(p.title) + `<div class="lv-recs">${list.map((r) => `<div class="lv-rec"><span class="lv-eyebrow">${esc(r.label)}</span><b>${esc(r.value)}</b>${r.who ? `<span class="lv-small lv-muted">${esc(r.who)}</span>` : ""}</div>`).join("")}</div>`;
}

// ---- maps and permanent courses ------------------------------------------------------------------------------------------
// The locator shared by maps (live) and cartotheque (committee): a drawn map, a list, one sheet per map.
export function locator(block, ctx, items, o = {}) {
  const p = props(block), list = arr(items).filter((m) => m && m.id != null);
  if (!list.length) return quiet(block, ctx, "lv.maps.empty");
  const embargoOn = o.embargo !== false;
  const sel = (list.find((m) => !m.embargo) || list[0]).id;
  const kindOf = (m) => (m.embargo && embargoOn ? "emb" : /ISSprOM|ISSOM|sprint/i.test(m.norm || "") || /^1:[1-5] ?000$/.test(String(m.scale || "").replace(/\s/g, " ")) ? "spr" : "for");
  const markers = list.map((m) => ({ id: m.id, x: m.x, y: m.y, w: m.w, h: m.h, kind: m.w ? "area" : "dot", hatch: m.embargo && embargoOn, label: m.name,
    title: [m.name, m.year, m.scale].filter(Boolean).join(", "), cls: `c-${kindOf(m)}${m.id === sel ? " on" : ""}` }));
  const legend = [["for", "lv.maps.forest"], ["spr", "lv.maps.sprint"], ...(embargoOn ? [["emb", "lv.maps.embargo"]] : [])].filter(([k]) => list.some((m) => kindOf(m) === k))
    .map(([k, key]) => `<span><i class="lv-sq c-${k}"></i>${esc(t(ctx, key))}</span>`).join("");
  const c = contactHref(ctx, t(ctx, "lv.maps.ask"));
  const sheet = (m) => {
    const spec = [["lv.maps.scale", m.scale], ["lv.maps.year", m.year], ["lv.maps.norm", m.norm], ["lv.maps.area", m.area], ["lv.maps.mapper", m.mapper], ["lv.maps.club", m.club], ["lv.maps.price", m.price]]
      .filter(([, v]) => v != null && v !== "").map(([k, v]) => `<div><dt>${esc(t(ctx, k))}</dt><dd>${esc(v)}</dd></div>`).join("");
    const emb = m.embargo && embargoOn;
    return `<article class="lv-sheet" data-lv-sheet="${esc(m.id)}"${m.id === sel ? "" : " hidden"}><div class="lv-sheet-th">${imgTag(m.thumb, ctx, { alt: m.name, ratio: "16/10", motif: "contours", seed: hashN(m.id) })}`
      + (emb ? `<div class="lv-emb"><b>${esc(t(ctx, "lv.maps.embargo"))}</b><span>${esc(m.embargo)}</span></div>` : "") + `</div>`
      + `<div class="lv-sheet-b"><h3>${esc(m.name)}</h3><dl class="lv-specs">${spec}</dl>`
      + (m.state && m.state !== "ok" ? `<p class="lv-note">${esc(m.state)}</p>` : "")
      + (o.request && c ? `<p class="lv-acts">${emb ? `<span class="lv-btn lv-btn-sm lv-btn-off" aria-disabled="true">${esc(t(ctx, "lv.maps.ask"))}</span>` : btn(c, t(ctx, "lv.maps.ask"), "lv-btn-accent lv-btn-sm", "mail")}</p>` : "")
      + `</div></article>`;
  };
  return heading(p.title) + paras(p.intro, "lv-lead") + `<div class="lv-loc" data-lv="locator"><div class="lv-loc-map">${drawMap(ctx.site, p.map, markers, { label: p.title || t(ctx, "lv.maps.aria"), labels: list.length <= 14, uid: block.id })}`
    + `<p class="lv-legend">${legend}</p><div class="lv-loclist">${list.map((m) => `<button type="button" data-lv-pick="${esc(m.id)}" aria-pressed="${m.id === sel}"><i class="lv-sq c-${kindOf(m)}"></i>${esc(m.name)}${m.year ? ` <span class="lv-muted">${esc(m.year)}</span>` : ""}</button>`).join("")}</div></div>`
    + `<div class="lv-sheets" aria-live="polite">${list.map(sheet).join("")}</div></div>`;
}
function maps(block, ctx) { return locator(block, ctx, dataOf(ctx, "maps"), { request: props(block).request !== false, embargo: true }); }
export const lvlKey = (l) => String(l).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z]/g, "");
function courses(block, ctx) {
  const p = props(block), list = arr(dataOf(ctx, "courses"));
  if (!list.length) return quiet(block, ctx, "lv.pp.empty");
  const markers = list.map((c, i) => ({ id: c.id, x: c.x, y: c.y, kind: "num", n: i + 1, label: c.name, title: c.name, cls: `s-${c.state || "ok"}` }));
  const levels = [...new Set(list.flatMap((c) => arr(c.levels)))];
  const kinds = [...new Set(list.map((c) => c.kind).filter(Boolean))];
  const f = [["all", t(ctx, "lv.all")], ...levels.map((l) => [`l:${l}`, l, `lvl lvl-${lvlKey(l)}`]), ...(kinds.length > 1 ? kinds.map((k) => [`k:${k}`, k]) : []), ...(list.some((c) => c.pmr) ? [["pmr", t(ctx, "lv.pp.pmr")]] : [])];
  const c = contactHref(ctx, t(ctx, "lv.pp.report"));
  const card = (x, i) => `<article class="lv-pp s-${esc(x.state || "ok")}" data-lv-row data-lv-sheet="${esc(x.id)}" data-levels="${esc(arr(x.levels).join("|"))}" data-kind="${esc(x.kind || "")}"${x.pmr ? " data-pmr" : ""}>`
    + `<span class="lv-pp-n" aria-hidden="true">${i + 1}</span><div><p class="lv-tags">${arr(x.levels).map((l) => `<span class="lv-lvl lvl-${lvlKey(l)}"><i></i>${esc(l)}</span>`).join("")}<span class="lv-state s-${esc(x.state || "ok")}">${esc(t(ctx, `lv.pp.st.${x.state || "ok"}`))}</span></p>`
    + `<h3>${esc(x.name)}</h3><p class="lv-small lv-muted">${esc([x.place, x.km ? t(ctx, "lv.km", { n: num(x.km, ctx) }) : "", x.kind].filter(Boolean).join(" · "))}</p>`
    + (x.text ? `<p class="lv-small">${esc(x.text)}</p>` : "")
    + `<p class="lv-tags">${x.pmr ? `<span class="lv-tag">${esc(t(ctx, "lv.pp.pmr"))}</span>` : ""}${x.app ? `<span class="lv-tag">${icon("compass", { size: 14 })}${esc(t(ctx, "lv.pp.app"))}</span>` : ""}${x.checked ? `<span class="lv-tag lv-muted">${esc(t(ctx, "lv.pp.checked", { d: fmtDate(x.checked, ctx.lang, "short") }))}</span>` : ""}</p>`
    + (p.report && c ? `<p class="lv-acts">${btn(c, t(ctx, "lv.pp.report"), "lv-btn-ghost lv-btn-sm", "alert")}</p>` : "") + `</div></article>`;
  return heading(p.title) + paras(p.intro, "lv-lead") + `<div class="lv-loc lv-courses" data-lv="locator">`
    + (p.filters !== false ? chips(f, ctx, "data-f") : "")
    + `<div class="lv-loc-split"><div class="lv-loc-map">${drawMap(ctx.site, p.map, markers, { label: p.title || t(ctx, "lv.pp.aria"), uid: block.id })}</div>`
    + `<div class="lv-pps" data-lv-list>${list.map(card).join("")}<p class="lv-none" data-lv-none hidden>${esc(t(ctx, "lv.none"))}</p></div></div></div>`;
}

// ---- the club's events, analyses, virtual --------------------------------------------------------------------------------
const TABS = ["annonce", "inscriptions", "departs", "direct", "resultats", "splits", "analyse", "photos"];
function organisations(block, ctx) {
  const p = props(block), lang = ctx.lang || "fr";
  // `archive` false: the coming ones only (none featured from the past either)
  const list = arr(dataOf(ctx, "events")).filter((e) => p.archive !== false || e.state !== "done").sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  if (!list.length) return quiet(block, ctx, "lv.org.empty");
  const coming = list.filter((e) => e.state !== "done");
  const done = list.filter((e) => e.state === "done").reverse();
  const feat = coming.find((e) => e.featured) || coming[0];        // never a past one: those are the archive's
  const urlOf = (e) => (e.sub ? href(e.sub, ctx) : e.href ? href(e.href, ctx) : "");
  const state = (e) => `<span class="lv-state st-${esc(e.state || "coming")}">${e.state === "live" ? icon("live", { size: 14 }) : ""}${esc(t(ctx, `lv.org.st.${e.state || "coming"}`))}</span>`;
  const tabsOf = (e) => arr(e.tabs).filter((x) => TABS.includes(x)).map((x) => (e.links && e.links[x] && href(e.links[x], ctx)
    ? `<a class="lv-tag lv-tag-link" href="${esc(href(e.links[x], ctx))}">${esc(t(ctx, `lv.org.tab.${x}`))}</a>` : `<span class="lv-tag">${esc(t(ctx, `lv.org.tab.${x}`))}</span>`)).join("");
  const big = feat ? `<article class="lv-feat">${imgTag(feat.image, ctx, { alt: feat.name, ratio: "16/9", motif: "contours", seed: hashN(feat.id) })}<div class="lv-feat-b">`
    + `<span class="lv-eyebrow">${esc([fmtDate(feat.date, lang, "long"), feat.level].filter(Boolean).join(" · "))}</span><h3>${esc(feat.name)}</h3>`
    + (feat.place ? `<p class="lv-place">${icon("pin", { size: 16 })}${esc(feat.place)}</p>` : "") + (feat.text ? `<p>${esc(feat.text)}</p>` : "")
    + `<p class="lv-tags">${state(feat)}${tabsOf(feat)}</p>${urlOf(feat) ? `<p class="lv-acts">${btn(urlOf(feat), t(ctx, feat.sub ? "lv.org.site" : "lv.org.open"), "lv-btn-accent", "arrow")}${feat.sub ? `<span class="lv-url">${esc(`ozimut.com${urlOf(feat).split("?")[0]}`)}</span>` : ""}</p>` : ""}</div></article>`
    : `<p class="lv-none">${esc(t(ctx, "lv.org.empty"))}</p>`;
  const row = (e) => `<li class="lv-org"><span class="lv-y">${esc(fmtDate(e.date, lang, "shorty"))}</span><span class="lv-org-n"><b>${esc(e.name)}</b>${e.place || e.text ? `<span class="lv-small lv-muted">${esc([e.place, e.text].filter(Boolean).join(" · "))}</span>` : ""}</span><span class="lv-tags">${state(e)}${e.links ? tabsOf(e) : ""}</span>${urlOf(e) ? btn(urlOf(e), t(ctx, e.state === "done" ? "lv.org.see" : "lv.org.open"), "lv-btn-ghost lv-btn-sm") : "<span></span>"}</li>`;
  const others = coming.filter((e) => e !== feat);
  const past = done.filter((e) => e !== feat);
  const cnt = +p.count > 0 ? +p.count : 6;
  return heading(p.title) + `<div class="lv-orgs">${big}`
    + (others.length ? `<ul class="lv-orglist">${others.slice(0, cnt).map(row).join("")}</ul>` : "")
    + (p.archive !== false && past.length ? `<h3 class="lv-h3">${esc(t(ctx, "lv.org.archive"))}</h3><ul class="lv-orglist past">${past.slice(0, 20).map(row).join("")}</ul>` : "")
    + `</div>`;
}
// A small drawn course (circles, legs and a route) for an analysis without a picture.
function routeArt(seed) {
  let h = seed >>> 0;
  const r = () => ((h = (Math.imul(h, 1103515245) + 12345) >>> 0) / 4294967296);
  const pts = []; for (let i = 0; i < 6; i++) pts.push([30 + r() * 260, 25 + r() * 130]);
  const legs = pts.slice(1).map((q, i) => `<line x1="${pts[i][0].toFixed(0)}" y1="${pts[i][1].toFixed(0)}" x2="${q[0].toFixed(0)}" y2="${q[1].toFixed(0)}"/>`).join("");
  const route = `<path class="lv-art-route" d="M${pts.map((q) => `${(q[0] + r() * 16 - 8).toFixed(0)} ${(q[1] + r() * 16 - 8).toFixed(0)}`).join("L")}"/>`;
  let cont = "";
  for (let k = 1; k <= 5; k++) cont += `<ellipse class="lv-art-c" cx="${(90 + r() * 140).toFixed(0)}" cy="${(70 + r() * 40).toFixed(0)}" rx="${k * 26}" ry="${k * 15}"/>`;
  return `<svg class="lv-art" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect class="lv-art-bg" width="320" height="180"/>${cont}<g class="lv-art-course">${legs}${pts.map((q) => `<circle cx="${q[0].toFixed(0)}" cy="${q[1].toFixed(0)}" r="9"/>`).join("")}</g>${route}</svg>`;
}
// an analysis open to visitors says its tracks; the others who may open it (Ozimut's page asks them to sign in or for the code)
const AN_ACCESS = { account: "lv.an.acc.account", club: "lv.an.acc.club", locked: "lv.an.acc.locked" };
const anAccess = (a, ctx) => (AN_ACCESS[a.access] ? `<span class="lv-tags"><span class="lv-tag">${icon("lock", { size: 14 })}${esc(t(ctx, AN_ACCESS[a.access]))}</span></span>`
  : `<span class="lv-small lv-muted">${icon("route", { size: 15 })}${esc(tn(ctx, "lv.an.runners", +a.runners || 0))}</span>`);
function analyses(block, ctx) {
  const p = props(block), list = arr(dataOf(ctx, "analyses")).slice().sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  if (!list.length) return quiet(block, ctx, "lv.an.empty");
  return heading(p.title) + `<div class="lv-cards">${list.slice(0, +p.count > 0 ? +p.count : 6).map((a) => `<a class="lv-card" href="${esc(href(a.href, ctx))}">`
    + `<span class="lv-card-th">${a.thumb ? imgTag(a.thumb, ctx, { alt: a.title, ratio: "16/9" }) : routeArt(hashN(a.id))}</span><span class="lv-card-b"><span class="lv-eyebrow">${esc(fmtDate(a.date, ctx.lang, "full"))}</span>`
    + `<b>${esc(a.title)}</b>${anAccess(a, ctx)}</span></a>`).join("")}</div>`
    + ozFoot(ctx, "ozimut:analyses", "lk.see.analyses");
}
function virtual(block, ctx) {
  const p = props(block), list = arr(dataOf(ctx, "virtual"));
  if (!list.length) return quiet(block, ctx);
  return heading(p.title) + paras(p.text, "lv-lead") + `<div class="lv-cards">${list.map((v) => `<a class="lv-card lv-virt" href="${esc(href(v.href, ctx))}">`
    + `<span class="lv-card-th">${v.thumb ? imgTag(v.thumb, ctx, { alt: v.name, ratio: "16/9" }) : routeArt(hashN(v.id) + 3)}<span class="lv-badge">Virtuoz 3D</span></span>`
    + `<span class="lv-card-b"><b>${esc(v.name)}</b>${v.km ? `<span class="lv-small lv-muted">${esc(t(ctx, "lv.km", { n: num(v.km, ctx) }))}</span>` : ""}<span class="lv-btn lv-btn-accent lv-btn-sm">${icon("play", { size: 15 })}${esc(t(ctx, "lv.virt.play"))}</span></span></a>`).join("")}</div>`
    + ozFoot(ctx, "ozimut:virtuoz", "lk.see.virtuoz");
}

// ---- live ------------------------------------------------------------------------------------------------------------------
export function liveBlock(block, ctx, d, o = {}) {
  const p = props(block);
  if (!d || !d.on) return quiet(block, ctx, "lv.live.off");
  const STATE = { done: "lv.live.done", out: "lv.live.out", wait: "lv.live.wait", mp: "lv.st.mp", dnf: "lv.st.dnf", dsq: "lv.st.dsq" };
  const rows = arr(d.rows).map((r) => `<tr data-lv-runner data-state="${esc(r.state || "")}"><td><b>${esc(r.name)}</b></td><td class="mono">${esc(r.cat || "")}</td>`
    + `<td><span class="lv-rs rs-${esc(r.state || "")}">${r.state === "out" ? '<i class="lv-pulse"></i>' : ""}${esc(t(ctx, STATE[r.state] || "lv.live.wait"))}</span></td>`
    + `<td class="num r" data-lv-t>${esc(r.time || "—")}</td><td class="num r lv-muted" data-lv-at>${esc(r.at || "")}</td></tr>`).join("");
  const feed = arr(d.passes).slice(0, 8).map((x, i) => `<li${i === 0 ? ' class="fresh"' : ""}><span class="num">${esc(x.time)}</span><b>${esc(x.name)}</b><span>${esc(x.where)}</span></li>`).join("");
  const track = o.tracking && d.tracking ? `<p class="lv-acts">${btn(href(o.trackHref || "/#/direct", ctx), t(ctx, "lv.live.tracking"), "lv-btn-ghost lv-btn-sm", "pin")}</p>` : "";
  const labels = json({ done: t(ctx, "lv.live.done"), out: t(ctx, "lv.live.out"), finish: t(ctx, "lv.live.finish"), radio: t(ctx, "lv.live.radio") });
  return heading(p.title) + `<div class="lv-live" data-lv="live" data-labels="${labels}">`
    + `<div class="lv-live-bar"><span class="lv-onair"><i class="lv-pulse"></i>${esc(t(ctx, "lv.live.on"))}</span>${d.race ? `<b class="lv-live-race">${esc(d.race)}</b>` : ""}`
    + `<span class="lv-live-k"><span>${esc(t(ctx, "lv.live.clock"))}</span><b class="num" data-lv-clock>${esc(d.clock || "—")}</b></span>`
    + `<span class="lv-live-k"><span>${esc(t(ctx, "lv.live.outN"))}</span><b class="num" data-lv-out>${esc(d.out ?? 0)}</b></span>`
    + `<span class="lv-live-k"><span>${esc(t(ctx, "lv.live.doneN"))}</span><b class="num" data-lv-done>${esc(d.done ?? 0)}</b></span></div>`
    + `<div class="lv-live-g">${rows ? scroll(`<table class="lv-t"><thead><tr><th>${esc(t(ctx, "lv.col.name"))}</th><th>${esc(t(ctx, "lv.col.cat"))}</th><th>${esc(t(ctx, "lv.col.state"))}</th><th class="r">${esc(t(ctx, "lv.col.time"))}</th><th class="r">${esc(t(ctx, "lv.col.at"))}</th></tr></thead><tbody data-lv-rows>${rows}</tbody></table>`) : ""}`
    + `<div class="lv-feed"><h3 class="lv-h3">${esc(t(ctx, "lv.live.passes"))}</h3><ol data-lv-feed>${feed || `<li class="lv-muted">—</li>`}</ol></div></div>${track}</div>`
    + (o.noOz ? "" : ozFoot(ctx, d.href || "ozimut:live", "lk.see.live"));
}
const livenow = (block, ctx) => liveBlock(block, ctx, dataOf(ctx, "live"));

export const render = {
  nextup, agenda: (b, ctx) => agendaBlock(b, ctx, dataOf(ctx, "agenda")), trainings, weekend, results, season, ranking, palmares, clubfigures, records,
  maps, courses, organisations, analyses, virtual, livenow, tryouts, join,
};
