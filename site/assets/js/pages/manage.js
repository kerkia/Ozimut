// « Orga » (#/orga, owner 2026-11-12: Orga is the organiser's events, « Gérer » of 2026-11-11 gone as a word; #/gerer still opens it; functions/api/events/[[path]].js, migration 0026): an organiser's events, one
// race or one training each, held by a team whose members all have the same rights. The page opens on the account's events,
// laid out as Arena's competitions (periods, months, today's line); each row carries its tabs as chips, each opening the
// event on that tab. An event: its head (« ✎ Modifier »: the description, the calendar link, deletion), then its tabs —
// Inscriptions et départs (the entries and the start list: pages/entriesorg.js, 2026-11-22), Direct (orgdirect.js), Résultats (deposit.js),
// Analyse (shared.js's organisers' page), Équipe — by its type (TABS). Nobody is added to a team: people ask to join
// (« Rejoindre une équipe », or the event's own address), any member answers. Addresses: ?ev=<id>&onglet=<tab>, ?nouveau=1,
// ?rejoindre=1, ?course=<key> (a competition's event, from the pages of before: orga-horaires, orga-resultats…).

import { html, raw, $, $$, fmt, fmtDate, addDays, normalise } from "../util.js";
import { t, tn, loadArea, locale } from "../i18n.js";
import * as auth from "../auth.js";
import * as data from "../data.js";
import * as country from "../country.js";
import { getProv } from "./provisional.js";
import { confirmBox, alertBox } from "../askbox.js";
import { dateWords } from "../datewords.js";
import { betaTag, betaNote } from "../beta.js";
import { wizard, summary } from "../wizard.js";

export const BASE = "#/orga";
// an event's kind and form (owner, 2026-11-18): a competition (individual, score / rogaine, relay), a public training (open to
// all, often paid and timed) or a club training, each of these individual or score — score only in that the controls are taken
// in any order. The server keeps both in one stored type (functions/_lib/events.js: « individual », « score », « relay »,
// « public », « public-score », « public-intervals », « training », « training-score », « training-intervals »).
const KINDS = { competition: ["individual", "score", "relay"], public: ["individual", "score", "intervals"], training: ["individual", "score", "intervals"] };   // intervals: 2026-12-08
const kindOf = (type) => (/^training/.test(type || "") ? "training" : /^public/.test(type || "") ? "public" : "competition");
const formOf = (type) => (/score$/.test(type || "") ? "score" : /intervals$/.test(type || "") ? "intervals" : type === "relay" ? "relay" : "individual");
// « Tracé » first (owner, 2026-11-12: course setting is the event's too — its own team and secrecy kept, the Tracer's)
// « Annonce » (owner, 2026-12-05): the race announcement, first — it is written before anything else of a competition
const ALL_TABS = ["annonce", "trace", "departs", "direct", "resultats", "analyse", "equipe"];
// the tabs of each type (a relay's results and start list wait for « Résultats » to take relays; a club training has no race
// page; a public training, often timed, has a competition's)
const tabsOf = (ev) => (formOf(ev.type) === "relay" ? ["annonce", "trace", "direct", "analyse", "equipe"] : kindOf(ev.type) === "training" ? ["inscrits", "trace", "analyse", "equipe"] : ALL_TABS);     // « Inscriptions » (2026-11-30): a club training's sign-up list (pages/trainreg.js)
// the steps offered once an event is created: its own tabs (owner, 2026-11-21: a competition's Départs, Direct and Résultats too)
// (the course setting is not a next step since 2026-12-09: it is Compoz's, its setters tie it to the event)
const nextOf = (kind, form) => tabsOfNext({ type: kind === "competition" ? form : kind === "public" ? (form !== "individual" ? `public-${form}` : "public") : "training" });
const tabsOfNext = (ev) => tabsOf(ev).filter((k) => k !== "trace");
const TERRAINS = ["Forêt", "Sprint", "VTT", "Ski"];                    // the data's values (i18n-ignore)
const FORMATS = ["MD", "LD", "Sprint", "Nuit", "Autre"];                // (i18n-ignore)
const today = () => new Date().toLocaleDateString("sv-SE");
/** A time in the reader's language, short: « 22 nov., 20:00 ». */
const fmtWhen = (iso) => new Date(iso).toLocaleString(locale(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const href = (q) => `${BASE}?${new URLSearchParams(q)}`;

async function api(path = "", { method = "GET", body } = {}) {
  const r = await fetch(`api/events${path}`, { method, credentials: "same-origin", cache: "no-store",
    headers: body ? { "Content-Type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || String(r.status)), { code: j.error || String(r.status), status: r.status, data: j });
  return j;
}
const errText = (e) => { const k = `mg.err.${String(e?.code || "").replace(/\s+/g, "_")}`; return t(k) !== k ? t(k) : t("mg.err.other"); };
const kindLabel = (k) => t(`mg.kind.${k}`);
const formLabel = (f) => t(`mg.form.${f}`);
/** « Compétition », « Entraînement de club · Score / rogaine »: the kind, and the form when not individual. */
const typeLabel = (type) => [kindLabel(kindOf(type)), formOf(type) !== "individual" ? formLabel(formOf(type)) : ""].filter(Boolean).join(" · ");
const tabLabel = (k) => t(`mg.tab.${k}`);
// the course setting is still in beta (owner, 2026-11-12): « bêta » after its tab's name
// Chronoz is an alpha (owner, 2026-12-05)
const tabBeta = (k) => (k === "trace" ? html`<sup class="nav-beta" title="${t("beta.mark.tip")}">${t("beta.mark")}</sup>` : k === "chrono" ? html`<sup class="nav-beta nav-alpha" title="${t("alpha.mark.tip")}">${t("alpha.mark")}</sup>` : "");
// the data's discipline and format, in the reader's language
const terrainLabel = (x) => (x ? t(`mg.terrain.${x === TERRAINS[0] ? "For" : x}`) : "");
const formatLabel = (x) => (FORMATS.includes(x) ? t(`mg.format.${x}`) : x || "");
/** The tab an event opens on: the one that fits its day. */
/** The tab an event opens on: the one its day calls for; but when that tab holds nothing yet and another does (with S, the chips'
 *  states), the first that does (owner, 2026-11-12: a coming training with its analysis open and no course setting opened on Tracé). */
const defaultTab = (ev, S = null) => {
  const tabs = tabsOf(ev), d = ev.date, now = today();
  const want = kindOf(ev.type) === "training" ? (d >= now ? "inscrits" : "analyse") : d > now ? "departs" : d === now ? "direct" : "resultats";
  const pick = tabs.includes(want) ? want : tabs[0];
  if (!S) return pick;
  const busy = (k) => k !== "equipe" && !!stateOf(ev, k, S).cls;
  return busy(pick) ? pick : tabs.find(busy) || pick;
};

export async function render(main, r) {
  await loadArea("manage");
  const q = r.query || {};
  main.innerHTML = html`<div class="boot"><div class="spinner"></div></div>`;
  try {
    if (q.nouveau) await createPage(main, q);
    else if (q.rejoindre) await joinPage(main);
    else if (q.ev) await eventPage(main, q.ev, q);
    else if (q.course) await byCourse(main, q);
    else await listPage(main, q);
  } catch (e) {
    main.innerHTML = html`<div class="card"><div class="empty">${e.status === 503 ? t("mg.notReady") : errText(e)}</div></div>`;
  }
  return { title: t("mg.title") };
}

// ---- the states shown on the chips: Résultats' index, the entry forms, the live broadcasts ---------------------------------
async function states() {
  const [idx, bk, bc, tr, an, tg] = await Promise.all([
    getProv("index.json").catch(() => null),
    fetch("api/entries/team", { credentials: "same-origin", cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    fetch("api/live/broadcasts", { credentials: "same-origin", cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    fetch("api/tracer", { credentials: "same-origin", cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    fetch("api/analyses", { credentials: "same-origin", cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    fetch("api/trainings/team", { credentials: "same-origin", cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null)]);
  return { prov: new Map((idx?.races || []).map((x) => [x.key, x])), entries: new Map((bk?.forms || []).map((x) => [x.event, x])),
    live: (bc?.broadcasts || []).filter((b) => b.race), tracer: tr?.events || [], analyses: new Map((an?.analyses || []).map((a) => [a.id, a])),
    train: new Map(Object.entries(tg?.regs || {})) };
}
/** What a tab of an event holds, for its chip: { note, cls } (cls empty: nothing yet). */
function stateOf(ev, k, S) {
  const p = ev.race ? S.prov.get(ev.race) : null;
  let note = "", cls = "";
  if (k === "trace") {
    // a course setting tied to this event that the account sets courses in (the others' are known in the tab itself)
    if (S.tracer.some((x) => x.event === ev.id)) { note = "✓"; cls = "ok"; }
  } else if (k === "departs") {
    // the entries (api/entries/team: the form's state, how many are entered), else a start list published
    const f = S.entries.get(ev.id);
    if (f?.state === "open") { note = `${t("mg.chip.bookOpen")} · ${tn("mg.chip.entered", f.n, { n: f.n })}`; cls = "on"; }
    else if (f?.n) { note = tn("mg.chip.entered", f.n, { n: f.n }); cls = "ok"; }
    else if (p?.startlist) { note = t("mg.chip.startlist"); cls = "ok"; }
  } else if (k === "inscrits") {
    // a club training's sign-up list (api/trainings/team): open or not, how many names
    const g = S.train.get(ev.id);
    if (g?.open) { note = `${t("mg.chip.bookOpen")} · ${tn("mg.chip.entered", g.n, { n: g.n })}`; cls = "on"; }
    else if (g) { note = tn("mg.chip.entered", g.n, { n: g.n }); cls = "ok"; }
  } else if (k === "direct") {
    const b = S.live.find((x) => x.race === ev.race);
    if (b?.last && Date.now() - b.last < 30 * 60e3) { note = "●"; cls = "live"; }
  } else if (k === "resultats") {
    if (p?.docs && !p.soon) { note = tn("mg.chip.runners", p.runners || 0, { n: p.runners || 0 }); cls = "ok"; }
  } else if (k === "analyse") {
    // published, a draft, or a draft opening by itself at a time set (owner, 2026-11-16)
    const a = ev.analysis ? S.analyses.get(ev.analysis) : null;
    if (a?.draft && a.openAt) { note = t("mg.chip.anLater", { when: fmtWhen(a.openAt) }); cls = "later"; }
    else if (a?.draft) { note = t("mg.chip.anDraft"); cls = "draft"; }
    else if (a) { note = t("mg.chip.anLive"); cls = "ok"; }
    else if (ev.analysis) { note = "✓"; cls = "ok"; }
  } else if (k === "equipe") {
    // the team's size is not news (owner, 2026-12-04): the chip shows only while someone asks to join
    if (ev.asks) { note = tn("mg.chip.asks", ev.asks, { n: ev.asks }); cls = "ask"; }
  }
  return { note, cls };
}
function chipOf(ev, k, S) {
  const { note, cls } = stateOf(ev, k, S);
  return html`<a class="mg-chip ${cls}" href="${href({ ev: ev.id, onglet: k })}">${tabLabel(k)}${tabBeta(k)}${note ? html` <span>${note}</span>` : ""}</a>`;
}
const isLinked = (ev) => !!ev.race && !/^d/.test(ev.race);
const linkTag = (ev) => (ev.linkState === "pending" ? html`<span class="tag mg-wait">${t("mg.link.pendingShort")}</span>`
  : isLinked(ev) ? html`<span class="tag tag-in">${t("mg.link.linked")}</span>` : "");

// ---- the list ----------------------------------------------------------------------------------------------------------
const FKEY = "ocn.mg.filters";
const filters = () => { try { return { when: ["today", "soon", "past"], kind: "", ...JSON.parse(sessionStorage.getItem(FKEY) || "{}") }; } catch (e) { return { when: ["today", "soon", "past"], kind: "" }; } };
const saveFilters = (f) => { try { sessionStorage.setItem(FKEY, JSON.stringify(f)); } catch (e) { /* this visit only */ } };

async function listPage(main, q) {
  // an administrator sees every event (owner, 2026-11-22: « je suis admin, je devrais tout voir »; remembered since 2026-11-12,
  // off by default until then): « Tous les événements » ticked unless unticked on this device (a new key: an old « 0 » is not
  // read); the server ignores ?all=1 from anyone else
  const ALL_KEY = "ocn.mg.all2";
  let kept = true;
  try { kept = localStorage.getItem(ALL_KEY) !== "0"; } catch (e) { /* this visit only */ }
  const all = q.tous ? q.tous === "1" : kept;
  const [D, S] = await Promise.all([api(all ? "?all=1" : ""), states()]);
  const f = filters();
  main.innerHTML = html`
    <div class="page-head"><div><h1>${t("mg.title")}</h1><p class="lede">${t("mg.lede")}</p></div>
      <div class="page-actions"><a class="btn btn-sm" href="${href({ rejoindre: 1 })}">${t("mg.join.btn")}</a>
        <a class="btn btn-sm btn-primary" href="${href({ nouveau: 1 })}">+ ${t("mg.new.btn")}</a></div></div>
    <div class="filters mg-filters">
      ${[["today", "agd.when.today"], ["soon", "agd.when.coming"], ["past", "mg.when.past"]].map(([k, l]) => html`<label class="check"><input type="checkbox" data-when="${k}" ${raw(f.when.includes(k) ? "checked" : "")}> ${t(l)}</label>`)}
      <label class="field"><span>${t("mg.f.type")}</span><select id="mg-type"><option value="">${t("mg.f.all")}</option>
        ${Object.keys(KINDS).map((x) => html`<option value="${x}" ${raw(f.kind === x ? "selected" : "")}>${kindLabel(x)}</option>`)}</select></label>
      <label class="field"><span>${t("mg.f.search")}</span><input id="mg-q" style="width:200px"></label>
      ${D.admin ? html`<label class="check" style="margin-left:auto"><input type="checkbox" id="mg-all" ${raw(all ? "checked" : "")}> ${t("mg.f.allEvents")}</label>` : ""}
    </div>
    <section class="card"><div id="mg-list" class="mg-list"></div></section>
    <div id="mg-orphans"></div>
    <div id="mg-mine"></div>`;
  const draw = () => {
    const now = today(), s = normalise($("#mg-q").value || "");
    const period = (e) => (e.date === now ? "today" : e.date > now ? "soon" : "past");
    const list = D.events.filter((e) => f.when.includes(period(e)) && (!f.kind || kindOf(e.type) === f.kind)
      && (!s || normalise(`${e.name} ${e.club} ${e.place}`).includes(s))).sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
    if (!list.length) {
      $("#mg-list").innerHTML = html`<div class="empty">${D.events.length ? t("mg.none.filtered") : t("mg.none")}</div>`;
      return;
    }
    let month = "", line = false;
    const rows = [];
    for (const e of list) {
      const m = e.date.slice(0, 7);
      if (!line && e.date >= now && f.when.includes("past")) { rows.push(html`<div class="mg-now">${t("mg.today", { d: fmtDate(now) })}</div>`); line = true; }
      if (m !== month) { month = m; rows.push(html`<div class="mg-month">${new Date(`${m}-15T12:00:00`).toLocaleDateString(locale(), { month: "long", year: "numeric" })}</div>`); }
      const d = new Date(`${e.date}T12:00:00`);
      rows.push(html`<div class="mg-ev mg-${period(e)}" data-ev="${e.id}" tabindex="0">
        <div class="mg-day"><b>${d.getDate()}</b><span>${d.toLocaleDateString(locale(), { weekday: "short" })}</span></div>
        <div class="mg-name"><a href="${href({ ev: e.id, onglet: defaultTab(e, S) })}"><b>${e.name}</b></a>
          <div class="muted">${[typeLabel(e.type), terrainLabel(e.terrain), e.epreuve !== e.terrain ? formatLabel(e.epreuve) : "", e.club, e.place].filter(Boolean).join(" · ")} ${linkTag(e)}
            ${D.admin && !e.me ? html`<span class="tag">${t("mg.notMember")}</span>` : ""}</div></div>
        <div class="mg-chips">${tabsOf(e).filter((k) => k !== "equipe" || e.asks).map((k) => chipOf(e, k, S))}</div></div>`);
    }
    if (!line && f.when.includes("past")) rows.push(html`<div class="mg-now">${t("mg.today", { d: fmtDate(now) })}</div>`);
    $("#mg-list").innerHTML = html`${rows}`;
    $$(".mg-ev").forEach((el) => {
      const go = () => { const e = D.events.find((x) => x.id === el.dataset.ev); location.hash = href({ ev: e.id, onglet: defaultTab(e, S) }); };
      el.addEventListener("click", (ev) => { if (!ev.target.closest("a")) go(); });
      el.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && !ev.target.closest("a")) go(); });
    });
  };
  $$("[data-when]").forEach((c) => c.addEventListener("change", () => { f.when = $$("[data-when]").filter((x) => x.checked).map((x) => x.dataset.when); saveFilters(f); draw(); }));
  $("#mg-type").addEventListener("change", (e) => { f.kind = e.target.value; saveFilters(f); draw(); });
  $("#mg-q").addEventListener("input", draw);
  $("#mg-all")?.addEventListener("change", (e) => {
    try { localStorage.setItem(ALL_KEY, e.target.checked ? "1" : "0"); } catch (err) { /* this visit only */ }
    location.hash = href({ tous: e.target.checked ? 1 : 0 });
  });
  draw();
  // an administrator's view of every event: the map analyses no event holds any more (owner, 2026-11-22: deleting an event leaves
  // what it published — its analysis stayed in Coach › Analyse with nowhere to manage it), each to its own page, where it can be
  // deleted
  if (D.admin && all) {
    const held = new Set(D.events.map((e) => e.analysis).filter(Boolean)), races = new Set(D.events.map((e) => e.race).filter(Boolean));
    const orphans = [...S.analyses.values()].filter((a) => !held.has(a.id) && !(a.race && races.has(a.race)))
      .sort((a, b) => (b.date || "").localeCompare(a.date || "") || (a.title || "").localeCompare(b.title || ""));
    if (orphans.length) {
      const state = (a) => (a.draft && a.openAt ? t("mg.chip.anLater", { when: fmtWhen(a.openAt) }) : a.draft ? t("mg.chip.anDraft") : t("mg.chip.anLive"));
      $("#mg-orphans").innerHTML = html`<section class="card" style="margin-top:16px"><div class="card-head"><h2>${t("mg.orphans.title", { n: orphans.length })}</h2></div>
        <div class="card-body"><p class="muted" style="margin-top:0">${t("mg.orphans.lede")}</p>
        <div class="table-wrap"><table class="data compact"><thead><tr><th>${t("f.date")}</th><th>${t("mg.orphans.col.title")}</th><th>${t("mg.orphans.col.by")}</th>
          <th class="r">${t("sh.col.courses")}</th><th class="r">${t("ma.col.runners")}</th><th>${t("mg.orphans.col.state")}</th><th></th></tr></thead>
        <tbody>${orphans.map((a) => html`<tr><td class="num">${fmtDate(a.date, "short")}</td><td><b>${a.title || "—"}</b></td><td>${a.ownerName || "—"}</td>
          <td class="r num">${a.courses ?? "—"}</td><td class="r num">${a.runners ?? 0}</td><td>${state(a)}</td>
          <td><a class="btn btn-sm" href="#/orga-analyses?id=${encodeURIComponent(a.id)}">${t("mg.orphans.manage")}</a></td></tr>`)}</tbody></table></div></div></section>`;
    }
  }
  // the requests the account sent, still waiting
  if (D.requests.length) {
    $("#mg-mine").innerHTML = html`<section class="card" style="margin-top:16px"><div class="card-head"><h2>${t("mg.sent.title")}</h2></div>
      <div class="card-body">${D.requests.map((r) => html`<div class="row mg-sent" style="gap:10px;align-items:center;margin:4px 0">
        <span>${fmtDate(r.date, "short")} · <b>${r.name}</b> <span class="muted">${t("mg.sent.at", { d: fmtDate(r.at.slice(0, 10), "short") })}</span></span>
        <button type="button" class="btn btn-sm" data-withdraw="${r.id}" data-event="${r.event}">${t("mg.sent.withdraw")}</button></div>`)}</div></section>`;
    $$("[data-withdraw]").forEach((b) => b.addEventListener("click", async () => {
      try { await api(`/${b.dataset.event}/requests/${b.dataset.withdraw}`, { method: "POST", body: { withdraw: true } }); b.closest(".mg-sent").remove(); }
      catch (e) { alertBox(errText(e)); }
    }));
  }
}

// ---- France's agenda: the competitions an event may be linked to ----------------------------------------------------------
let agendaMemo = null;
const frAgenda = () => (agendaMemo ||= data.countryJson("FR", "agenda.json").catch(() => null));
const asForm = (e) => (/relais/i.test(e.epr || "") ? "relay" : /score|rogaine/i.test(e.epr || "") ? "score" : "individual");
const terrainOf = (e) => e.terrain || (/vtt/i.test(e.spec || "") ? "VTT" : /ski/i.test(e.spec || "") ? "Ski" : /sprint/i.test(e.epr || "") ? "Sprint" : "Forêt");
/**
 * The calendar's competitions of a day, the account's club first, with the events holding them: the agenda's, and — the agenda
 * dropping a race once run — those « Résultats » keeps from FFCO's calendar (its own keys: an organiser may come after the race).
 */
async function candidates(day) {
  const [A, idx] = await Promise.all([frAgenda(), getProv("index.json").catch(() => null)]), club = auth.myClub();
  const code = (o) => { const m = /^\s*(\d{3,4})\b/.exec(String(o || "")); return m ? m[1].padStart(4, "0") : null; };
  const seen = new Set();
  const fromAgenda = (A?.events || []).filter((e) => e.kind === "c" && e.id && !e.cancelled && (e.date === day || (e.end && e.date <= day && e.end >= day)))
    .map((e) => (seen.add(`a${e.id}`), { key: `a${e.id}`, e }));
  const fromProv = (idx?.races || []).filter((r) => r.date_iso === day && /^[afx]/.test(r.key) && !seen.has(r.key) && (r.country || "FR") === "FR")
    .map((r) => ({ key: r.key, e: { name: r.name, date: r.date_iso, place: r.place, org: r.org, epr: r.epreuve, terrain: r.terrain, site: r.site } }));
  const list = [...fromAgenda, ...fromProv].map((x) => ({ ...x, mine: !!club && code(x.e.org) === club }))
    .sort((a, b) => Number(b.mine) - Number(a.mine) || a.e.name.localeCompare(b.e.name));
  const keys = list.map((x) => x.key);
  const H = keys.length ? (await api(`/holders?keys=${keys.slice(0, 200).join(",")}`).catch(() => ({ holders: {} }))).holders : {};
  for (const x of list) x.holder = H[x.key] || null;
  return list;
}
/**
 * A country's known clubs as an event names its organiser (owner, 2026-11-16): France's from FFCO's directory (« 0109 -
 * O'BUGEY », as the agenda writes them), else the country's ranking's names, plus its agenda's organisers and the club the
 * account declared for it. -> { list, mine } (mine: the account's own club there, or "").
 */
const clubMemo = new Map();
function clubsOf(cc) {
  if (!cc) return Promise.resolve({ list: [], mine: "" });
  if (clubMemo.has(cc)) return clubMemo.get(cc);
  const p = (async () => {
    const get = (path) => data.countryJson(cc, path).catch(() => null);
    const [dir, meta, ag] = await Promise.all([cc === "FR" ? get("clubdir.json") : null, get("meta.json"), get("agenda.json")]);
    const names = new Set();
    for (const l of dir?.ligues || []) for (const d of l.depts || []) for (const c of d.clubs || []) names.add(`${c.code} - ${c.name}`);
    if (cc === "FR") { if (!names.size) for (const [k, v] of Object.entries(meta?.names?.clubs || {})) names.add(`${k} - ${v}`); }
    else for (const v of Object.values(meta?.names?.clubs || {})) names.add(String(v));
    for (const e of ag?.events || []) if (e.org && (cc !== "FR" || /^\d{4} - /.test(e.org))) names.add(String(e.org).trim());
    let mine = (auth.session()?.countries || []).find((c) => c.cc === cc && c.status === "ok")?.club?.trim() || "";
    if (cc === "FR") {
      const code = auth.myClub();
      if (code) mine = [...names].find((n) => n.startsWith(`${code} - `)) || (data.clubName(code) !== code ? `${code} - ${data.clubName(code)}` : code);
    }
    if (mine) names.add(mine);
    return { list: [...names].filter(Boolean).sort((a, b) => a.localeCompare(b, locale())), mine };
  })();
  clubMemo.set(cc, p);
  return p;
}
/** Fills a form's club list (and its field when empty, or still the default of before) with a country's clubs. */
async function fillClubs(root, cc, { setDefault = true } = {}) {
  const { list, mine } = await clubsOf(cc);
  const dl = $("datalist[data-clubs]", root), input = $("[data-f=club]", root);
  if (dl) dl.innerHTML = html`${list.map((n) => html`<option value="${n}"></option>`)}`;
  if (input && setDefault && (!input.value || input.value === input.dataset.auto)) { input.value = mine; input.dataset.auto = mine; }
  return mine;
}
const myCountries = () => {
  const s = auth.session();
  const own = (s?.countries || []).filter((c) => c.status === "ok").map((c) => c.cc);
  return s?.admin ? [...new Set([...own, ...country.MEMBERS])] : own.length ? own : s?.lic ? ["FR"] : [];
};

// ---- a new event -----------------------------------------------------------------------------------------------------------
// An assistant since 2026-12-03 (owner: « creating an event should itself be a wizard »; wizard.js): the kind and form, the
// country and day, the federation's calendar (a French competition only), the event's description, what to do next, then a review
// and « Créer l'événement ». It leads straight to the tab chosen, whose own assistant (Inscriptions, Inscriptions et départs,
// Analyse) then opens by itself, the event being new. Nothing chosen in advance (owner, 2026-11-21) but what a competition picked
// in the calendar says; « Annuler » keeps the answers for this browser's session (`sessionStorage ocn.mg.new`).
const NEW_KEY = "ocn.mg.new";
async function createPage(main, q) {
  const cs = myCountries();
  let pre = null;
  if (/^[afx]/.test(q.course || "")) {
    pre = (await frAgenda())?.events?.find((e) => `a${e.id}` === q.course) || null;
    const p = pre ? null : (await getProv("index.json").catch(() => null))?.races?.find((r) => r.key === q.course);
    if (p) pre = { id: null, key: p.key, name: p.name, date: p.date_iso, epr: p.epreuve };
  }
  let kept = null;
  if (!pre) try { kept = JSON.parse(sessionStorage.getItem(NEW_KEY) || "null"); } catch (e) { kept = null; }
  const st = { next: "", kind: pre ? "competition" : "", form: pre ? asForm(pre) : "", cc: pre ? "FR" : cs.includes("FR") ? "FR" : cs[0] || "",
    day: pre?.date || "", pick: pre ? pre.key || `a${pre.id}` : "", list: [], fields: {}, acc: "clubcode", myClub: "", ...(kept || {}) };
  if (!cs.includes(st.cc)) st.cc = cs[0] || "";
  const keep = () => { try { const { list, ...rest } = st; sessionStorage.setItem(NEW_KEY, JSON.stringify(rest)); } catch (e) { /* private mode */ } };
  main.innerHTML = html`
    <a class="back-link" href="${BASE}">‹ ${t("mg.back")}</a>
    ${cs.length ? "" : html`<div class="notice">${t("mg.new.noCountry")}</div>`}
    <div id="mg-wiz" style="margin-top:10px"></div>`;
  const linkable = () => st.cc === "FR" && st.kind === "competition" && !!st.day;
  const picked = () => st.list.find((y) => y.key === st.pick) || null;
  const radios = (name, values, cur, label, hint) => html`<div class="mg-types">${values.map((x) => html`<label class="mg-type"><input type="radio" name="${name}" value="${x}" ${raw(cur === x ? "checked" : "")}>
    <b>${label(x)}</b><span class="muted">${hint(x)}</span></label>`)}</div>`;
  const val = (name) => $(`input[name=${name}]:checked`, $("#mg-wiz"))?.value || "";
  let W = null;
  const steps = [
    { key: "type", label: t("mg.wz.s.type"),
      draw: (body) => {
        body.innerHTML = html`<p class="muted">${t("mg.wz.type.lede")}</p>
          ${radios("mg-kind", Object.keys(KINDS), st.kind, kindLabel, (x) => t(`mg.kind.${x}.hint`))}
          <div class="mg-forms" id="mg-formbox"><h3>${t("mg.f.form")}</h3><div id="mg-forms"></div></div>`;
        const forms = () => {
          const k = val("mg-kind");
          $("#mg-formbox", body).hidden = !k;
          if (!k) return;
          const f = KINDS[k].includes(val("mg-form") || st.form) ? val("mg-form") || st.form : "";
          $("#mg-forms", body).innerHTML = radios("mg-form", KINDS[k], f, formLabel, (x) => t(`mg.form.${x}.hint`));
        };
        $$("input[name=mg-kind]", body).forEach((r) => r.addEventListener("change", forms));
        forms();
      },
      check: () => (!val("mg-kind") ? t("mg.wz.err.kind") : !val("mg-form") ? t("mg.wz.err.form") : null),
      leave: () => { const k = val("mg-kind") || st.kind, f = val("mg-form") || (KINDS[k]?.includes(st.form) ? st.form : "");
        if (k !== st.kind || f !== st.form) W.limit();
        st.kind = k; st.form = f; keep(); } },
    { key: "when", label: t("mg.wz.s.when"),
      draw: (body) => {
        body.innerHTML = html`<p class="muted">${t("mg.wz.when.lede")}</p><div class="filters">
          <label class="field"><span>${t("mg.f.country")}</span><select id="mg-cc">${cs.map((c) => html`<option value="${c}" ${raw(c === st.cc ? "selected" : "")}>${country.name(c)}</option>`)}</select></label>
          <label class="field"><span>${t("mg.f.date")}</span><input type="date" id="mg-day" value="${st.day}"></label></div>`;
        dateWords($("#mg-day", body));
      },
      check: () => (!cs.length ? t("mg.new.noCountry") : !$("#mg-day").value ? t("mg.wz.err.day") : null),
      leave: async () => {
        const cc = $("#mg-cc").value || st.cc, day = $("#mg-day").value || st.day;
        if (cc !== st.cc || day !== st.day) { W.limit(); st.pick = ""; }
        st.cc = cc; st.day = day; keep();
        if (linkable()) { st.list = await candidates(st.day); if (st.pick && st.pick !== "none" && !picked()) st.pick = ""; }
        else { st.list = []; st.pick = ""; }
      } },
    { key: "cal", label: t("mg.wz.s.cal"), skip: () => !linkable(),
      draw: (body) => {
        const opt = (x) => {
          const h = x.holder, state = h ? (h.mine ? t("mg.cand.yours") : h.pending ? t("mg.cand.pendingOther", { by: h.by }) : t("mg.cand.held", { by: h.by }))
            : x.mine ? t("mg.cand.club") : t("mg.cand.admin");
          return html`<label class="mg-opt"><input type="radio" name="mg-pick" value="${x.key}" ${raw(st.pick === x.key ? "checked" : "")}>
            <div><b>${x.e.name}</b>${x.e.epr ? html` · ${x.e.epr}` : ""}<br><span class="muted">${[x.e.place, x.e.org].filter(Boolean).join(" · ")}</span><br>
            <span class="tag ${h ? "" : x.mine ? "tag-in" : "mg-wait"}">${state}</span></div></label>`;
        };
        body.innerHTML = html`<p class="muted">${t("mg.new.s2.hint", { d: fmtDate(st.day) })}</p>
          ${st.list.length ? st.list.map(opt) : html`<p class="muted">${t("mg.new.noneThatDay")}</p>`}
          <label class="mg-opt"><input type="radio" name="mg-pick" value="none" ${raw(st.pick === "none" ? "checked" : "")}>
            <div><b>${t("mg.cand.none")}</b><br><span class="muted">${t("mg.cand.none.hint")}</span></div></label>`;
        const mark = () => $$(".mg-opt", body).forEach((l) => l.classList.toggle("on", !!$("input", l).checked));
        $$("input[name=mg-pick]", body).forEach((r) => r.addEventListener("change", mark)); mark();
      },
      check: () => (val("mg-pick") ? null : t("mg.wz.err.pick")),
      leave: () => { const p = val("mg-pick") || st.pick; if (p !== st.pick) { W.limit(); st.fields = {}; } st.pick = p; keep(); } },
    { key: "desc", label: t("mg.wz.s.desc"), skip: () => !!picked()?.holder,
      draw: async (body) => {
        const x = picked(), training = st.kind === "training";
        body.innerHTML = html`<p class="muted">${t(training ? "mg.wz.desc.training" : x ? "mg.wz.desc.linked" : "mg.wz.desc.lede")}</p><div class="mg-form">${formFields({})}</div>`;
        showFields(body, training);
        $$(".mg-acc", body).forEach((el) => { el.hidden = !training; });
        const acc = $("[data-acc]", body); if (acc) acc.value = st.acc;
        const pin = $("[data-pass]", body); if (pin) pin.value = st.pass || "";
        bindPass(body, () => training);
        st.myClub = await fillClubs(body, st.cc, { setDefault: !x });
        setForm(x ? { name: x.e.name, place: x.e.place, club: x.e.org, terrain: terrainOf(x.e), epreuve: FORMATS.includes(x.e.epr) ? x.e.epr : "", site: x.e.site } : st.fields, body);
        if (!x && !st.fields.club && st.myClub) { const c = $("[data-f=club]", body); if (c && !c.value) c.value = st.myClub; }
        $$("[data-f]", body).forEach((el) => { el.disabled = !!x; });
        const line = $(".mg-train-club", body);
        line.hidden = !(training && st.myClub);
        line.textContent = st.myClub ? t("mg.new.trainingClub", { club: st.myClub }) : "";
      },
      check: () => {
        const root = $("#mg-wiz");
        if (!picked() && !$("[data-f=name]", root)?.value.trim()) return t("mg.wz.err.name");
        if (st.kind === "training" && takesCode($("[data-acc]", root)?.value) && !PASS.test(passOf(root))) return t("mg.err.pass");
        return null;
      },
      leave: () => { const root = $("#mg-wiz"); if (!picked()) st.fields = readForm(root); st.acc = $("[data-acc]", root)?.value || st.acc; st.pass = passOf(root); keep(); } },
    { key: "next", label: t("mg.wz.s.next"), skip: () => !!picked()?.holder,
      draw: (body) => {
        const list = nextOf(st.kind, st.form);
        if (!list.includes(st.next)) st.next = "";
        body.innerHTML = html`<p class="muted">${t("mg.wz.next.lede")}</p>${radios("mg-next", list, st.next, (x) => t(`mg.next.${x}`), (x) => t(`mg.next.${x}.hint`))}`;
      },
      leave: () => { st.next = val("mg-next") || st.next; keep(); } },
    { key: "review", label: t("mg.wz.s.review"),
      draw: (body) => {
        const x = picked(), h = x?.holder, f = x ? { name: x.e.name, place: x.e.place, club: x.e.org } : st.fields, training = st.kind === "training";
        body.innerHTML = h ? html`<p>${h.mine ? t("mg.wz.review.yours") : t("mg.wz.review.held", { by: h.by })}</p>${summary([[t("mg.col.event"), x.e.name, 2]])}`
          : html`<p class="muted">${t("mg.wz.review.lede")}</p>${summary([
            [t("mg.f.type"), `${kindLabel(st.kind)} · ${formLabel(st.form)}`, 0],
            [t("mg.f.country"), country.name(st.cc), 1], [t("mg.f.date"), fmtDate(st.day), 1],
            linkable() ? [t("mg.wz.s.cal"), x ? x.e.name : t("mg.cand.none"), 2] : null,
            [t("mg.f.name"), f.name, 3],
            training ? [t("mg.f.club"), st.myClub, 3] : [t("mg.f.club"), f.club, 3],
            training ? null : [t("mg.f.place"), f.place, 3],
            training ? [t("mg.f.access"), t(`mg.acc.${st.acc}`), 3] : null,
            training && takesCode(st.acc) ? [t("mg.f.pass"), st.pass, 3] : null,
            [t("mg.wz.s.next"), st.next ? t(`mg.next.${st.next}`) : t("mg.next.equipe"), 4]])}`;
      },
      actions: [{ label: t("mg.new.create"), primary: true, run: async () => {
        const x = picked();
        if (!st.kind || !st.form) return t("mg.wz.err.kind");
        if (!st.day) return t("mg.wz.err.day");
        if (linkable() && !st.pick) return t("mg.wz.err.pick");
        if (x?.holder?.mine) { sessionStorage.removeItem(NEW_KEY); location.hash = href({ ev: x.holder.id }); return null; }
        if (x?.holder) {                      // claimed by another team: ask to join it
          try { await api(`/${x.holder.id}/join`, { method: "POST", body: {} }); } catch (e) { return errText(e); }
          sessionStorage.removeItem(NEW_KEY);
          await alertBox(t("mg.join.sent")); location.hash = BASE; return null;
        }
        if (!x && !st.fields.name) return t("mg.wz.err.name");
        const body = { kind: st.kind, form: st.form, country: st.cc, date: st.day, ...(x ? {} : st.fields), ...(x ? { link: x.key } : {}),
          ...(st.kind === "training" ? { club: st.myClub || "" } : {}) };
        try {
          const r = await api("", { method: "POST", body }), e = r.event;
          if (st.kind === "training") await fetch(`api/trainings/${e.id}`, { method: "PUT", credentials: "same-origin", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ access: st.acc || "clubcode", hold: true, ...(takesCode(st.acc) && PASS.test(st.pass || "") ? { pass: st.pass } : {}) }) }).catch(() => {});
          sessionStorage.removeItem(NEW_KEY);
          const next = st.next || "equipe";
          // straight to the next step chosen (owner, 2026-11-16), whose own assistant opens by itself (a new event); the course
          // setting in the Tracer; a link waiting for an administrator: the event's tab chosen all the same, which says the tools wait
          location.hash = href({ ev: e.id, onglet: tabsOf(e).includes(next) ? next : "equipe" });
          return null;
        } catch (e) { return e.code === "held" ? t("mg.err.held", { by: e.data?.holder?.by || "" }) : errText(e); }
      } }] },
  ];
  if (st.pick && linkable()) st.list = await candidates(st.day);
  W = wizard($("#mg-wiz"), { title: t("mg.wz.title"), steps, start: pre ? 2 : 0, onCancel: () => { keep(); location.hash = BASE; } });
}
/**
 * An event's description. A competition's: name, place, organising club (a list of the country's clubs, still free to type),
 * discipline, format, website; a training's: its name alone (owner, 2026-11-16: its club is its creator's). The competition's
 * fields carry `mg-comp`, hidden for a training: hidden fields are not read (readForm).
 */
let formSeq = 0;
function formFields(v) {
  const dl = `mg-clubs-${++formSeq}`;
  return html`<div class="filters" style="margin:0;align-items:flex-start">
    <label class="field" style="flex:2;min-width:240px"><span>${t("mg.f.name")}</span><input data-f="name" value="${v.name || ""}" maxlength="120"></label>
    <label class="field mg-comp"><span>${t("mg.f.place")}</span><input data-f="place" value="${v.place || ""}" maxlength="80"></label>
    <label class="field mg-comp" style="flex:2;min-width:260px"><span>${t("mg.f.club")}</span><input data-f="club" value="${v.club || ""}" maxlength="80"
      list="${dl}" autocomplete="off" placeholder="${t("mg.f.club.ph")}"><datalist id="${dl}" data-clubs></datalist></label>
    <label class="field mg-comp"><span>${t("mg.f.terrain")}</span><select data-f="terrain"><option value=""></option>
      ${TERRAINS.map((x) => html`<option value="${x}" ${raw(v.terrain === x ? "selected" : "")}>${t(`mg.terrain.${x === "Forêt" ? "For" : x}`)}</option>`)}</select></label>
    <label class="field mg-comp"><span>${t("mg.f.format")}</span><select data-f="epreuve"><option value=""></option>
      ${FORMATS.map((x) => html`<option value="${x}" ${raw(v.epreuve === x ? "selected" : "")}>${t(`mg.format.${x}`)}</option>`)}</select></label>
    <label class="field mg-comp" style="flex:2;min-width:240px"><span>${t("mg.f.site")}</span><input data-f="site" type="url" value="${v.site || ""}" placeholder="https://"></label>
    <div class="mg-acc mg-accbox" style="flex:2;min-width:260px" hidden>
      <label class="field"><span>${t("mg.f.access")}</span><select data-acc>
        ${["clubcode", "club", "code", "public"].map((a) => html`<option value="${a}">${t(`mg.acc.${a}`)}</option>`)}</select></label>
      <!-- the training's own code, right under the access that takes one (owner, 2026-12-04) -->
      <label class="field mg-pass" hidden><span>${t("mg.f.pass")}</span><input data-pass maxlength="12" autocapitalize="none" autocomplete="off" spellcheck="false" style="max-width:14em">
        <span class="hint">${t("mg.f.pass.hint")}</span></label></div>
  </div>
  <p class="muted mg-train-club" hidden></p>`;
}
// A training's own code (owner, 2026-12-04: « code de l'entraînement », in the place of the club's): typed under the access
// when the access takes one, a random one proposed
const PASS = /^[a-z0-9]{4,12}$/;
const takesCode = (a) => a === "code" || a === "clubcode";
const newPass = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => "abcdefghjkmnpqrstuvwxyz23456789"[b % 31]).join("");
/** The code field shown under the access while it takes a code (and the training's fields are shown). */
function bindPass(root, training) {
  const sel = $("[data-acc]", root), box = $(".mg-pass", root);
  if (!sel || !box) return;
  const sync = () => {
    box.hidden = !training() || !takesCode(sel.value);
    const inp = $("[data-pass]", box);
    if (!box.hidden && !inp.value) inp.value = newPass();
  };
  sel.addEventListener("change", sync);
  sync();
  return sync;
}
const passOf = (root) => ($("[data-pass]", root)?.value || "").trim().toLowerCase();
/** Shows a training's fields or a competition's. */
function showFields(root, training) {
  $$(".mg-comp", root).forEach((el) => { el.hidden = training; });
}
const readForm = (root = document) => Object.fromEntries($$("[data-f]", root).filter((el) => !el.closest("[hidden]")).map((el) => [el.dataset.f, el.value.trim()]));
const setForm = (v, root = document) => $$("[data-f]", root).forEach((el) => { if (v[el.dataset.f] !== undefined) el.value = v[el.dataset.f] || ""; });

// ---- asking to join a team ---------------------------------------------------------------------------------------------
async function joinPage(main) {
  const D = await api("/find");
  main.innerHTML = html`
    <a class="back-link" href="${BASE}">‹ ${t("mg.back")}</a>
    <div class="page-head"><div><h1>${t("mg.join.title")}</h1><p class="lede">${t("mg.join.lede")}</p></div></div>
    <div class="filters"><label class="field"><span>${t("mg.f.search")}</span><input id="mg-jq" style="width:260px" placeholder="${t("mg.join.ph")}"></label></div>
    <section class="card"><div class="table-wrap" id="mg-jlist"></div></section>`;
  const draw = () => {
    const s = normalise($("#mg-jq").value || "");
    const list = D.events.filter((e) => !s || normalise(`${e.name} ${e.club} ${e.place}`).includes(s));
    $("#mg-jlist").innerHTML = list.length ? html`<table class="data compact"><thead><tr><th>${t("mg.f.date")}</th><th>${t("mg.col.event")}</th>
        <th>${t("mg.f.type")}</th><th>${t("mg.f.club")}</th><th class="r">${t("mg.col.team")}</th><th></th></tr></thead><tbody>
      ${list.map((e) => html`<tr><td class="num">${fmtDate(e.date, "short")}</td><td><b>${e.name}</b>${e.place ? html` <span class="muted">· ${e.place}</span>` : ""}
        ${e.country !== country.current() ? html` ${raw(country.flagImg(e.country))}` : ""}${e.linked ? html` <span class="tag tag-in">${t("mg.link.linked")}</span>` : ""}</td>
        <td>${typeLabel(e.type)}</td><td class="muted">${e.club || "—"}</td><td class="r num">${e.members}</td>
        <td class="r">${e.asked ? html`<span class="muted">${t("mg.join.sentShort")}</span>` : html`<a class="btn btn-sm" href="${href({ ev: e.id })}">${t("mg.join.ask")}</a>`}</td></tr>`)}
      </tbody></table>` : html`<div class="empty">${t("mg.join.none")}</div>`;
  };
  $("#mg-jq").addEventListener("input", draw);
  draw();
}
/** What someone outside a team sees of its event: who runs it, and a way to ask to join. */
function joinScreen(main, D) {
  const ev = D.event;
  main.innerHTML = html`
    <a class="back-link" href="${BASE}">‹ ${t("mg.back")}</a>
    <div class="page-head"><div><h1>${ev.name}</h1><p class="lede meta"><span>${fmtDate(ev.date)}</span><span>${typeLabel(ev.type)}</span>${ev.club ? html`<span>${ev.club}</span>` : ""}${ev.place ? html`<span>${ev.place}</span>` : ""}</p></div></div>
    <section class="card"><div class="card-body">
      <p>${t("mg.join.heldBy", { by: D.holder.by, n: D.holder.n })}</p>
      ${D.asked ? html`<p class="muted">${t("mg.join.sent")}</p><button type="button" class="btn btn-sm" id="mg-withdraw">${t("mg.sent.withdraw")}</button>`
      : html`<label class="field"><span>${t("mg.join.msg")}</span><input id="mg-jmsg" maxlength="300" style="width:min(520px,100%)" placeholder="${t("mg.join.msg.ph")}"></label>
        <div class="row" style="gap:10px;margin-top:10px;align-items:center"><button type="button" class="btn btn-primary" id="mg-jgo">${t("mg.join.ask")}</button>
        <span class="muted" id="mg-jnote"></span></div>`}
    </div></section>`;
  $("#mg-jgo")?.addEventListener("click", async () => {
    try { await api(`/${ev.id}/join`, { method: "POST", body: { message: $("#mg-jmsg").value } }); $("#mg-jnote").textContent = t("mg.join.sent"); $("#mg-jgo").disabled = true; }
    catch (e) { $("#mg-jnote").textContent = errText(e); }
  });
  $("#mg-withdraw")?.addEventListener("click", async () => {
    try { await api(`/${ev.id}/requests/${D.asked}`, { method: "POST", body: { withdraw: true } }); location.hash = BASE; }
    catch (e) { alertBox(errText(e)); }
  });
}

// ---- a competition's event, from an address of before ------------------------------------------------------------------
async function byCourse(main, q) {
  const H = (await api(`/holders?keys=${encodeURIComponent(q.course)}`)).holders[q.course];
  const tab = q.resa ? "departs" : q.onglet;
  if (H && !H.pending) { location.replace(href({ ev: H.id, ...(tab ? { onglet: tab } : {}), ...(q.resa ? { resa: 1 } : {}) })); return; }
  // nobody holds it: create its event (France's agenda), else the list
  if (/^[afx]/.test(q.course)) { location.replace(href({ nouveau: 1, course: q.course })); return; }
  main.innerHTML = html`<div class="notice">${t("mg.course.none")}</div>`;
  await listPage(main.appendChild(document.createElement("div")), {});
}

// ---- one event ---------------------------------------------------------------------------------------------------------
async function eventPage(main, id, q) {
  const [D, mine] = await Promise.all([api(`/${id}`), api("").catch(() => ({ events: [] }))]);
  if (!D.member && !D.admin) return joinScreen(main, D);
  const ev = D.event, tabs = [...tabsOf(ev)];
  // « Chrono » (2026-11-17, owner: Ozimut's race timing; every team's since 2026-12-09, marked alpha), before « Équipe »
  if (tabs.includes("equipe")) tabs.splice(tabs.indexOf("equipe"), 0, "chrono");
  const tab = tabs.includes(q.onglet) ? q.onglet : defaultTab(ev);
  // the events the account works on (its teams', its club's), and always the one shown (owner, 2026-12-01: an event opened from
  // « Tous les événements » by an administrator outside its team was missing, and the chooser showed the first one in its place)
  const others = [...mine.events.filter((e) => e.me && e.id !== ev.id), ev].sort((a, b) => b.date.localeCompare(a.date));
  const pending = ev.linkState === "pending";
  // the event in the bar (owner, 2026-12-05): its chooser — the other events too, so no list of them beside the page any more —,
  // a short line (the club by its number), « Modifier »; the tabs under it in the page; no « ‹ Mes événements »: Orga's name in
  // the bar is the way back (app.placeBarTabs)
  const opt = (e, note) => `${fmtDate(e.date, "short")} · ${e.name}${note ? ` — ${note}` : ""}`;
  main.innerHTML = html`
    <div class="mg-bar" data-bar-title>
      ${others.length > 1 ? html`<select id="mg-switch" class="mg-switch" aria-label="${t("mg.switch")}">${others.map((e) => html`<option value="${e.id}" ${raw(e.id === ev.id ? "selected" : "")}>${opt(e)}</option>`)}</select>`
        : html`<b class="mg-one">${opt(ev)}</b>`}
      <span class="mg-meta muted">${[typeLabel(ev.type), ev.epreuve && ev.epreuve !== ev.terrain ? formatLabel(ev.epreuve) : ev.terrain ? terrainLabel(ev.terrain) : "", clubShort(ev.club)].filter(Boolean).join(" · ")}</span>
      <span class="mg-acts">${linkTag(ev)}${!D.member ? html`<span class="tag">${t("mg.notMember")}</span>` : ""}<button type="button" class="btn btn-sm" id="mg-edit">✎ ${t("mg.edit")}</button></span></div>
    ${pending ? html`<div class="notice">${t(ev.linkWait === "club" ? "mg.link.pendingClub" : "mg.link.pending", { name: D.competition?.name || "" })}</div>` : ""}
    <nav class="page-tabs mg-tabs" role="tablist">${tabs.map((k) => html`<a role="tab" aria-selected="${k === tab}" href="${href({ ev: ev.id, onglet: k })}">${tabLabel(k)}${tabBeta(k)}${k === "equipe" && D.requests.length ? html` <span class="mg-badge">${D.requests.length}</span>` : ""}</a>`)}</nav>
    <div id="mg-panel" class="mg-panel"></div>`;
  document.dispatchEvent(new Event("ocn:bar-title"));
  // each event's state on the tab shown, in the chooser (it replaced the list of trainings, which said it: owner, 2026-12-05)
  if (others.length > 1) states().then((S) => {
    const sel = $("#mg-switch");
    if (!sel) return;
    for (const o of sel.options) {
      const e = others.find((x) => x.id === o.value);
      if (e && tabsOf(e).includes(tab)) o.textContent = opt(e, stateOf(e, tab, S).note);
    }
  }).catch(() => {});
  // another event chosen: the page cleared at once (owner, 2026-12-05: the event before stayed in sight while the next one
  // loaded, under the new name, and looked like nothing had changed)
  $("#mg-switch")?.addEventListener("change", (e) => {
    const o = others.find((x) => x.id === e.target.value);
    const p = $("#mg-panel");
    if (p) p.innerHTML = html`<div class="boot"><div class="spinner"></div></div>`;
    location.hash = href({ ev: o.id, onglet: tabsOf(o).includes(tab) ? tab : defaultTab(o) });
  });
  $("#mg-edit").addEventListener("click", () => editDialog(D));
  const panel = $("#mg-panel");
  if (tab === "equipe") return teamTab(panel, D);
  if (tab === "trace") return traceTab(panel, D);
  if (tab === "inscrits") return (await import("./trainreg.js")).render(panel, ev);
  if (tab === "chrono") return (await import("./chrono.js")).render(panel, { event: ev, opened: D.opened || null });
  // (its calendar row read even while the link waits for approval: the announcement is prefilled from it)
  if (tab === "annonce") return (await import("./annonceorg.js")).render(panel, D, await raceOf({ ...ev, race: ev.race || ev.link }));
  if (pending && tab !== "analyse") { panel.innerHTML = html`<div class="card"><div class="empty">${t("mg.link.waitTools")}</div></div>`; return; }
  if (tab === "analyse") return analysisTab(panel, D, q);
  const race = await raceOf(ev);
  // « Inscriptions et départs » (2026-11-22, docs/clubs/design.md §3): the entries, their start times, the start list — readable
  // after the race day too (pages/entriesorg.js; the start-list deposit of before is its third step's)
  if (tab === "departs") return (await import("./entriesorg.js")).render(panel, ev, D, q, { base: href({ ev: ev.id, onglet: "departs" }), race });
  if (tab === "direct") return (await import("./orgdirect.js")).render(panel, { event: { id: ev.id, key: ev.race, name: ev.name, date: ev.date, org: ev.club } });
  if (tab === "resultats") {
    if (ev.date > today()) { panel.innerHTML = html`<div class="card"><div class="empty">${t("mg.results.later", { d: fmtDate(ev.date) })}</div></div>`; return; }
    // the event's live broadcast first (owner, 2026-12-04: Direct's « Après la course » moved here), then the deposit
    panel.innerHTML = html`<div id="mg-res-live"></div><div id="mg-res-dep"></div>`;
    import("./orgdirect.js").then((m) => m.resultsLine($("#mg-res-live", panel), ev.race)).catch(() => {});
    return (await import("./deposit.js")).render($("#mg-res-dep", panel), { query: { ...q, course: ev.race, orga: "1" }, embedded: true,
      organiser: { key: ev.race, name: ev.name, date_iso: ev.date, place: ev.place, org: ev.club, country: ev.country } });
  }
}
/** A club as the bar's line says it: France's club by its number (« 7707 - OPA Montigny » → « 7707 »), any other whole. */
const clubShort = (c) => { const m = /^\s*(\d{3,4}[A-Z]{0,3})\b/.exec(c || ""); return m ? m[1] : c || ""; };
/** The competition as the organisers' tools take it ({ key, e: the agenda's shape, p: Résultats' race }). */
async function raceOf(ev) {
  const [A, idx] = await Promise.all([/^a\d+$/.test(ev.race || "") ? frAgenda() : null, getProv("index.json").catch(() => null)]);
  const a = A?.events?.find((e) => `a${e.id}` === ev.race);
  return { key: ev.race, e: a || { name: ev.name, date: ev.date, place: ev.place, org: ev.club }, p: (idx?.races || []).find((r) => r.key === ev.race) || null };
}

// ---- Analyse: the event's map analysis, opened here ------------------------------------------------------------------------
async function analysisTab(panel, D, q) {
  const ev = D.event;
  if (ev.analysis) {
    const shared = await import("./shared.js");
    try { return await shared.render(panel, { route: "orgAnalyses", query: { ...q, id: ev.analysis, embed: "1" } }); }
    catch (e) { /* looked at below */ }
    // its analysis could not be drawn: a new one is opened in its place only when it is gone for good. Anything else (the
    // network, a refusal, an error of the page) says so and leaves it: a second analysis made here took the event's place
    // and left the first — its circuits and its runners' traces — without an event (owner, 2026-11-30)
    const gone = await fetch(`api/analyses/${encodeURIComponent(ev.analysis)}?poll=1`, { credentials: "same-origin", cache: "no-store" })
      .then((r) => r.status === 404, () => false);
    if (!gone) {
      panel.innerHTML = html`<section class="card"><div class="card-body"><p>${t("mg.an.failed")}</p>
        <button type="button" class="btn" id="mg-an-retry">${t("mg.an.retry")}</button></div></section>`;
      $("#mg-an-retry").addEventListener("click", () => location.reload());
      return;
    }
  }
  const pending = ev.linkState === "pending";
  // none yet: opened at once for a member (owner, 2026-11-16: a page with one button to click was no use; it stays a draft,
  // seen by the team alone, until published), the button below only when that fails
  if (!pending && D.member) {
    panel.innerHTML = html`<div class="boot"><div class="spinner"></div></div>`;
    let err = null;
    // drawn in place, not by reloading the whole site (owner, 2026-12-04: a blink, then « Chargement » for some 20 s)
    try { ev.analysis = await openAnalysis(ev); return analysisTab(panel, D, q); } catch (e) { err = e; }
    q = { ...q, err };
  }
  panel.innerHTML = html`<section class="card"><div class="card-body">
    <p>${t(kindOf(ev.type) === "training" ? "mg.an.training" : "mg.an.race")}</p>
    <div class="row" style="gap:10px;align-items:center"><button type="button" class="btn btn-primary" id="mg-an-open" ${raw(pending ? "disabled" : "")}>${t("mg.an.open")}</button>
      <span class="muted" id="mg-an-msg">${pending ? t("mg.link.waitTools") : q.err ? errText(q.err) : ""}</span></div></div></section>`;
  $("#mg-an-open").addEventListener("click", async () => {
    try { ev.analysis = await openAnalysis(ev); analysisTab(panel, D, q); } catch (e) { $("#mg-an-msg").textContent = errText(e); }
  });
}
/** The event's map analysis created (a competition's own, or a training's) and kept with the event. */
async function openAnalysis(ev) {
  const body = kindOf(ev.type) === "training" || !ev.race
    ? { kind: "club", event: ev.id, title: ev.name, date: ev.date, vis: "public", country: ev.country, via: "gerer" }
    : { kind: "race", race: ev.race, title: ev.name, date: ev.date, vis: "public", via: "gerer" };
  const r = await fetch("api/analyses", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.id) throw Object.assign(new Error(j.error || r.status), { code: j.error || "other" });
  if (body.kind === "race") await api(`/${ev.id}`, { method: "PUT", body: { analysis: j.id } });
  return j.id;
}

// ---- Tracé: what the course setting tied to the event hands over (owner, 2026-12-09) ------------------------------------------
// Course setting is a module of its own, Compoz (i18n.js SETTER_NAME): the event's team never opens a course setting. Its owner ties
// it to the event — accepted here when the owner is not on the team — and its setters hand over, item by item, what the organisation
// needs (functions/_lib/handover.js): the courses' figures, the control codes, the courses for the timing (written into the event's
// Chronoz), the print files. Never the map, never a control's place.
const xmlEsc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** The timing's courses as IOF XML CourseData 3.0 (codes, lengths, climbs and the classes' courses; no position). */
function iofCourses(title, data) {
  const codes = [...new Set((data.courses || []).flatMap((c) => c.controls || []))].sort((a, b) => a - b);
  return ['<?xml version="1.0" encoding="utf-8"?>',
    `<CourseData xmlns="http://www.orienteering.org/datastandard/3.0" iofVersion="3.0" createTime="${new Date().toISOString()}" creator="Ozimut">`,
    `  <Event><Name>${xmlEsc(title)}</Name></Event>`, "  <RaceCourseData>",
    ...codes.map((c) => `    <Control><Id>${c}</Id></Control>`),
    ...(data.courses || []).map((c) => ["    <Course>", `      <Name>${xmlEsc(c.name)}</Name>`, ...(c.length ? [`      <Length>${c.length}</Length>`] : []), ...(c.climb ? [`      <Climb>${c.climb}</Climb>`] : []),
      '      <CourseControl type="Start"><Control>S1</Control></CourseControl>', ...(c.controls || []).map((k) => `      <CourseControl type="Control"><Control>${k}</Control></CourseControl>`),
      '      <CourseControl type="Finish"><Control>F1</Control></CourseControl>', "    </Course>"].join("\n")),
    ...(data.classes || []).map((k) => `    <ClassCourseAssignment><ClassName>${xmlEsc(k.name)}</ClassName><CourseName>${xmlEsc(k.course)}</CourseName></ClassCourseAssignment>`),
    "  </RaceCourseData>", "</CourseData>", ""].join("\n");
}
async function traceTab(panel, D) {
  const ev = D.event;
  panel.innerHTML = html`<div class="spinner"></div>`;
  const get = (u) => fetch(u, { credentials: "same-origin", cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const T = await get(`api/tracer?event=${encodeURIComponent(ev.id)}`);
  const list = T?.events || [];
  const addr = `${location.origin}${location.pathname}${href({ ev: ev.id })}`;
  const pending = list.filter((x) => x.tie === "pending"), tied = list.filter((x) => x.tie !== "pending");
  const when = (iso) => new Date(iso).toLocaleString(locale(), { dateStyle: "medium", timeStyle: "short" });
  const km = (m) => (m ? `${fmt(m / 1000, 1)} km` : "—");
  const item = (x) => {
    const R = x.released || {};
    return html`<div class="mg-tr-set" data-tr="${x.id}">
      <div class="mg-tr"><div><b>${x.title}</b>${x.encrypted ? html` <span class="tag">${t("mg.tr.encrypted")}</span>` : ""}<div class="muted">${t("mg.tr.by", { by: x.by, n: x.team })}</div></div></div>
      ${R.params ? html`<h3>${t("mg.tr.params")} <span class="muted">${t("mg.tr.at", { at: when(R.params.at) })}</span></h3>
        <div class="table-wrap"><table class="data compact"><thead><tr><th>${t("mg.tr.c.course")}</th><th class="r">${t("mg.tr.c.length")}</th><th class="r">${t("mg.tr.c.climb")}</th><th class="r">${t("mg.tr.c.controls")}</th><th>${t("mg.tr.c.classes")}</th></tr></thead>
        <tbody>${(R.params.data?.courses || []).map((c) => html`<tr><td>${c.name}</td><td class="r num">${c.kind === "score" ? t("mg.tr.score") : km(c.length)}</td><td class="r num">${c.climb ? `${c.climb} m` : "—"}</td><td class="r num">${c.controls}</td><td>${(c.classes || []).join(", ")}</td></tr>`)}</tbody></table></div>` : ""}
      ${R.codes ? html`<h3>${t("mg.tr.codes")} <span class="muted">${t("mg.tr.at", { at: when(R.codes.at) })}</span></h3>
        <div class="table-wrap"><table class="data compact"><thead><tr><th>${t("mg.tr.c.course")}</th><th>${t("mg.tr.c.codes")}</th></tr></thead>
        <tbody>${(R.codes.data?.courses || []).map((c) => html`<tr><td>${c.name}</td><td class="num">${(c.codes || []).join(" · ")}</td></tr>`)}</tbody></table></div>` : ""}
      ${R.timing ? html`<h3>${t("mg.tr.timing")} <span class="muted">${t("mg.tr.at", { at: when(R.timing.at) })}</span></h3>
        <p>${R.timing.pushedAt ? t("mg.tr.chronoDone", { at: when(R.timing.pushedAt) }) : t("mg.tr.chronoWait")}
          <button type="button" class="btn btn-sm" data-iof="${x.id}">${t("mg.tr.iof")}</button></p>` : ""}
      ${R.print ? html`<h3>${t("mg.tr.print")} <span class="muted">${t("mg.tr.at", { at: when(R.print.at) })}</span></h3>
        ${R.print.team ? html`<ul>${(R.print.files || []).map((f) => html`<li><a href="${f.url}">${f.name}</a> <span class="muted">${fmt(f.size / 1048576, 1)} MB</span></li>`)}</ul>`
          : html`<p class="muted">${t("mg.tr.printShop")}</p>`}` : ""}
      ${(x.next || []).length ? html`<p class="muted">${t("mg.tr.next", { list: x.next.map((n) => `${t(`mg.tr.item.${n.item}`)} (${when(n.at)})`).join(", ") })}</p>` : ""}
      ${!Object.keys(R).length && !(x.next || []).length ? html`<p class="muted">${t("mg.tr.nothingYet")}</p>` : ""}
      ${x.published ? html`<p class="muted">${t("mg.tr.published", { at: when(x.published.at) })}</p>` : ""}
    </div>`;
  };
  panel.innerHTML = html`<section class="card"><div class="card-head"><div><h2>${t("mg.tr.title")} ${raw(betaTag())}</h2><div class="hint">${t("mg.tr.hint")}</div></div></div>
    <div class="card-body stack" style="gap:14px">
      ${pending.map((x) => html`<div class="notice mg-tr-ask">${t("mg.tr.ask", { by: x.by, title: x.title })}
        <span class="row" style="gap:8px;margin-top:6px"><button type="button" class="btn btn-sm btn-primary" data-accept="${x.id}">${t("mg.tr.accept")}</button>
        <button type="button" class="btn btn-sm" data-refuse="${x.id}">${t("mg.tr.refuse")}</button></span></div>`)}
      ${tied.length ? html`<div class="mg-trlist">${tied.map(item)}</div>` : html`<p>${t("mg.tr.none")}</p>`}
      <div class="mg-tr-how"><p class="muted">${t("mg.tr.how")}</p>
        <div class="row" style="gap:8px"><input class="mg-addr" value="${addr}" readonly aria-label="${t("mg.team.addr")}"><button type="button" class="btn btn-sm" data-copy-addr>${t("mg.tr.copy")}</button></div></div>
    </div></section>`;
  const tie = async (id, accept) => {
    const r = await fetch(`api/tracer/${encodeURIComponent(id)}/tie`, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accept }) });
    if (!r.ok) { alertBox(t("mg.tr.tieErr")); return; }
    traceTab(panel, D);
  };
  $$("[data-accept]", panel).forEach((b) => b.addEventListener("click", () => tie(b.dataset.accept, true)));
  $$("[data-refuse]", panel).forEach((b) => b.addEventListener("click", async () => { if (await confirmBox(t("mg.tr.refuseAsk"), { ok: t("mg.tr.refuse") })) tie(b.dataset.refuse, false); }));
  $$("[data-iof]", panel).forEach((b) => b.addEventListener("click", () => {
    const x = tied.find((y) => y.id === b.dataset.iof), data = x?.released?.timing?.data;
    if (!data) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([iofCourses(x.title, data)], { type: "application/xml" }));
    a.download = `${String(x.title).replace(/[\\/:*?"<>|]+/g, "-").slice(0, 80) || "courses"}.xml`;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }));
  $("[data-copy-addr]", panel)?.addEventListener("click", async () => {
    const inp = $(".mg-addr", panel);
    try { await navigator.clipboard.writeText(inp.value); } catch (e) { inp.select(); document.execCommand?.("copy"); }
  });
}

// ---- Équipe ------------------------------------------------------------------------------------------------------------------
function teamTab(panel, D) {
  const ev = D.event, addr = `${location.origin}${location.pathname}${href({ ev: ev.id })}`;
  panel.innerHTML = html`
    ${D.requests.length ? html`<section class="card" style="margin-bottom:16px"><div class="card-head"><h2>${t("mg.team.requests")}</h2></div><div class="card-body">
      ${D.requests.map((r) => html`<div class="mg-req" data-req="${r.id}"><div><b>${r.name}</b>${r.club ? html` <span class="muted">· ${r.club}</span>` : ""}
          <span class="muted"> · ${fmtDate(r.at.slice(0, 10), "short")}</span>${r.message ? html`<div class="mg-msg">${r.message}</div>` : ""}</div>
        <div class="row" style="gap:6px"><button type="button" class="btn btn-sm btn-primary" data-accept="1">${t("mg.team.accept")}</button>
          <button type="button" class="btn btn-sm" data-accept="0">${t("mg.team.decline")}</button></div></div>`)}</div></section>` : ""}
    <section class="card"><div class="card-head"><div><h2>${t("mg.team.title")}</h2><div class="hint">${t("mg.team.hint")}</div></div></div>
      <div class="table-wrap"><table class="data compact"><thead><tr><th>${t("mg.team.member")}</th><th>${t("mg.col.club")}</th><th>${t("mg.team.since")}</th><th></th></tr></thead><tbody>
      ${D.team.map((m) => html`<tr><td><b>${m.name}</b>${m.you ? html` <span class="tag">${t("mg.team.you")}</span>` : ""}${m.creator ? html` <span class="muted">${t("mg.team.created")}</span>` : ""}</td>
        <td class="muted">${m.club || "—"}</td><td class="num">${fmtDate(m.joined.slice(0, 10), "short")}</td>
        <td class="r">${D.team.length > 1 ? html`<button type="button" class="btn btn-sm" data-remove="${m.uid}" data-you="${m.you ? 1 : 0}">${t(m.you ? "mg.team.leave" : "mg.team.remove")}</button>` : ""}</td></tr>`)}
      </tbody></table></div>
      <div class="card-body">
        <!-- the event's address to send to whoever should join (owner, 2026-11-16: the way in was a sentence to select) -->
        <div class="row mg-share"><input type="text" id="mg-addr" readonly value="${addr}" aria-label="${t("mg.team.addr")}">
          <button type="button" class="btn btn-sm btn-primary" id="mg-copy">${t("mg.team.copy")}</button><span class="muted" id="mg-copied" aria-live="polite"></span></div>
        <p class="muted" style="margin:8px 0 0">${t("mg.team.how")}</p></div></section>`;
  $("#mg-addr").addEventListener("focus", (e) => e.target.select());
  $("#mg-copy").addEventListener("click", async () => {
    const say = $("#mg-copied");
    const field = $("#mg-addr");
    try { await navigator.clipboard.writeText(addr); say.textContent = `✓ ${t("mg.team.copied")}`; return; } catch (e) { /* refused: the older way */ }
    field.focus(); field.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { /* none */ }
    say.textContent = ok ? `✓ ${t("mg.team.copied")}` : t("mg.team.copyHand");          // else selected: Ctrl+C
  });
  $$("[data-req] [data-accept]").forEach((b) => b.addEventListener("click", async () => {
    try { await api(`/${ev.id}/requests/${b.closest("[data-req]").dataset.req}`, { method: "POST", body: { accept: b.dataset.accept === "1" } }); location.reload(); }
    catch (e) { alertBox(errText(e)); }
  }));
  $$("[data-remove]").forEach((b) => b.addEventListener("click", async () => {
    const you = b.dataset.you === "1", m = D.team.find((x) => String(x.uid) === b.dataset.remove);
    if (!(await confirmBox(you ? t("mg.team.leave.q") : t("mg.team.remove.q", { name: m.name }), { ok: t(you ? "mg.team.leave" : "mg.team.remove") }))) return;
    try { await api(`/${ev.id}/members/${b.dataset.remove}`, { method: "DELETE" }); if (you) location.hash = BASE; else location.reload(); }
    catch (e) { alertBox(errText(e)); }
  }));
}

// ---- « ✎ Modifier »: the description, the calendar link, deletion ----------------------------------------------------------
async function editDialog(D) {
  const ev = D.event, linked = isLinked(ev), canLink = kindOf(ev.type) === "competition" && ev.country === "FR";
  const kind0 = kindOf(ev.type), form0 = formOf(ev.type);
  const dlg = document.createElement("dialog");
  dlg.className = "mg-dialog";
  dlg.innerHTML = html`<form method="dialog" class="mg-dlg">
    <h2>${t("mg.edit.title")}</h2>
    <div class="filters" style="margin:0">
      <label class="field"><span>${t("mg.f.type")}</span><select data-f="kind">${Object.keys(KINDS)
        .map((x) => html`<option value="${x}" ${raw(kind0 === x ? "selected" : "")}>${kindLabel(x)}</option>`)}</select></label>
      <label class="field"><span>${t("mg.f.form")}</span><select data-f="form"></select></label>
      <label class="field"><span>${t("mg.f.date")}</span><input type="date" data-f="date" value="${ev.date}" ${raw(linked ? "disabled" : "")}></label>
    </div>
    <p class="muted" id="mg-dl-kind" hidden></p>
    ${formFields(ev)}
    ${canLink ? html`<div class="mg-sec"><h3>${t("mg.edit.calendar")}</h3><div id="mg-dl-link"></div></div>` : ""}
    <div class="mg-sec row" style="justify-content:space-between;align-items:center;gap:10px">
      <button type="button" class="btn btn-sm mg-danger" id="mg-del">${t("mg.edit.delete")}</button>
      <span class="row" style="gap:8px"><span class="muted" id="mg-dl-msg"></span><button type="button" class="btn btn-sm" id="mg-dl-cancel">${t("dlg.cancel")}</button>
        <button type="button" class="btn btn-sm btn-primary" id="mg-dl-save">${t("mg.edit.save")}</button></span></div></form>`;
  document.body.append(dlg);
  dlg.showModal();
  dateWords($("[data-f=date]", dlg));
  // the kind chosen: its forms, its fields, and a word on what changes (a club training holds no competition)
  const kindSel = $("[data-f=kind]", dlg), formSel = $("[data-f=form]", dlg), note = $("#mg-dl-kind", dlg);
  const syncKind = () => {
    const k = kindSel.value, f = formSel.value || form0;
    formSel.innerHTML = html`${KINDS[k].map((x) => html`<option value="${x}" ${raw(x === f ? "selected" : "")}>${formLabel(x)}</option>`)}`;
    showFields(dlg, k === "training");
    $$(".mg-acc", dlg).forEach((el) => { el.hidden = k !== "training"; });
    syncPass?.();
    if (k !== "training") fillClubs(dlg, ev.country, { setDefault: false });
    const change = k !== kind0 ? (k === "training" ? "toTraining" : kind0 === "training" ? "fromTraining" : "") : "";
    note.hidden = !change;
    note.textContent = change ? t(`mg.edit.kind.${change}`) : "";
  };
  let syncPass = null;
  kindSel.addEventListener("change", syncKind);
  syncKind();
  // a club training's access (who sees its time, place and names, signs up and opens its analysis): the one in force
  let access0 = null, pass0 = "";
  syncPass = bindPass(dlg, () => kindSel.value === "training");
  if (kind0 === "training") fetch(`api/trainings/${ev.id}`, { credentials: "same-origin", cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => {
    const sel = $("[data-acc]", dlg);
    if (j?.access && sel) { access0 = j.access; sel.value = j.access; }
    pass0 = j?.pass || "";
    const pin = $("[data-pass]", dlg); if (pin && pass0) pin.value = pass0;
    syncPass?.();
  }).catch(() => {});
  dlg.addEventListener("close", () => dlg.remove());
  $("#mg-dl-cancel", dlg).addEventListener("click", () => dlg.close());
  const say = (s) => { $("#mg-dl-msg", dlg).textContent = s; };
  // the calendar link: linked (detach), waiting, or a competition of its day to link
  async function drawLink() {
    const box = $("#mg-dl-link", dlg);
    if (!box) return;
    if (linked || ev.linkState === "pending") {
      box.innerHTML = html`<p>${t(linked ? "mg.edit.linkedTo" : "mg.edit.pendingTo", { name: D.competition?.name || "" })}</p>
        <button type="button" class="btn btn-sm" id="mg-unlink">${t("mg.edit.unlink")}</button>`;
      $("#mg-unlink", dlg).addEventListener("click", async () => {
        dlg.close();                       // the question in the page, not behind the dialog
        if (!(await confirmBox(t("mg.edit.unlink.q"), { ok: t("mg.edit.unlink") }))) return;
        try { await api(`/${ev.id}/link`, { method: "POST", body: { key: null } }); location.reload(); } catch (e) { alertBox(errText(e)); }
      });
      return;
    }
    const list = (await candidates(ev.date)).filter((x) => !x.holder || x.holder.mine);
    box.innerHTML = list.length ? html`<label class="field"><span>${t("mg.edit.linkTo")}</span><select id="mg-linksel"><option value=""></option>
        ${list.map((x) => html`<option value="${x.key}">${x.e.name}${x.e.org ? ` · ${x.e.org}` : ""}</option>`)}</select></label>
      <button type="button" class="btn btn-sm" id="mg-link" style="margin-top:6px">${t("mg.edit.link")}</button>`
      : html`<p class="muted">${t("mg.edit.noLink", { d: fmtDate(ev.date) })}</p>`;
    $("#mg-link", dlg)?.addEventListener("click", async () => {
      const key = $("#mg-linksel", dlg).value;
      if (!key) return;
      try { await api(`/${ev.id}/link`, { method: "POST", body: { key } }); location.reload(); } catch (e) { say(errText(e)); }
    });
  }
  drawLink();
  $("#mg-dl-save", dlg).addEventListener("click", async () => {
    if (kindSel.value === "training" && takesCode($("[data-acc]", dlg)?.value) && !PASS.test(passOf(dlg))) { say(t("mg.err.pass")); return; }
    const body = { ...readForm(dlg), country: ev.country };
    if (linked) delete body.date;
    try {
      const saved = await api(`/${ev.id}`, { method: "PUT", body });
      const acc = $("[data-acc]", dlg)?.value, pass = takesCode(acc) ? passOf(dlg) : "";
      if (kindOf(saved.event?.type || "") === "training" && acc && (acc !== access0 || (pass && pass !== pass0))) {
        const r = await fetch(`api/trainings/${ev.id}`, { method: "PUT", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ access: acc, hold: true, ...(pass ? { pass } : {}) }) });
        if (!r.ok) throw Object.assign(new Error("access"), { code: "other" });
      }
      dlg.close();
      location.reload();
    } catch (e) { say(errText(e)); }
  });
  $("#mg-del", dlg).addEventListener("click", async () => {
    dlg.close();
    if (!(await confirmBox(t(/^d/.test(ev.race || "") ? "mg.edit.delete.qOwn" : "mg.edit.delete.q", { name: ev.name }), { ok: t("mg.edit.delete") }))) return;
    try { await api(`/${ev.id}`, { method: "DELETE" }); location.hash = BASE; } catch (e) { alertBox(errText(e)); }
  });
}
