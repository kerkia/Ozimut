// « Entraînements » (#/entrainements, route clubTrainings, Coach; owner, 2026-11-30: in the place of the Framadate polls the
// clubs pass round): the clubs' trainings one may sign up for — each an Orga event of the kind « training » whose team opened
// the sign-up (its tab « Inscriptions », ./trainreg.js) — with their day, time, meeting point (GPS and a map link), a deadline
// in words, a note, and under each who is coming, with their club. One sees the trainings of one's club signed in, those open
// to all, and those whose link one was sent (?e=<event>&code=<code>, kept in this browser; a visitor without an account too),
// and adds a name. A training's organisers also get « Gérer les inscriptions » on its card (owner, 2026-11-30: Orga is not
// offered on a phone): the Orga tab's own panel drawn in the card — settings, link, names. Trainings are created in Orga.
// functions/api/trainings/[[path]].js.
// Addresses: ?e=<event>[&code=<code>] (a training's link: brought into view), &passees=1 (the last two months' too).
import { html, raw, $, dateFormat, displayName } from "../util.js";
import { t, tn, loadArea } from "../i18n.js";
import * as auth from "../auth.js";
import { confirmBox, alertBox } from "../askbox.js";
import { ensurePass } from "../guestpass.js";
import { dateWords } from "../datewords.js";
import * as country from "../country.js";
import * as data from "../data.js";

const BASE = "#/entrainements";
const LS = { codes: "ocn.ct.links", key: "ocn.ct.key", who: "ocn.ct.who" };
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* kept for the page only */ } };
/** The key that makes a visitor's names theirs to take back, kept in this browser. */
function visitorKey() {
  let k = read(LS.key, "");
  if (!/^[A-Za-z0-9]{16,64}$/.test(k)) {
    k = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
    write(LS.key, k);
  }
  return k;
}

/** /api/trainings, with the links this browser holds and, for a visitor, its key. */
export async function api(path = "", opts = {}, again = true) {
  const { method = "GET", body } = opts;
  const headers = body ? { "Content-Type": "application/json" } : {};
  const codes = Object.entries(read(LS.codes, {})).slice(-40).map(([ev, code]) => `${ev}:${code}`).join(",");
  if (codes) headers["X-Training-Codes"] = codes;
  if (!auth.session()) headers["X-Training-Key"] = visitorKey();
  const r = await fetch(`api/trainings${path}`, { method, credentials: "same-origin", cache: "no-store", headers, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  // a visitor's pass ran out: a new one, once
  if (r.status === 401 && j.error === "guest" && again && !auth.session()) { await ensurePass({ force: true }); return api(path, opts, false); }
  if (r.status === 401 && auth.session()) window.dispatchEvent(new Event("cnx:unauthorised"));
  if (!r.ok) throw Object.assign(new Error(j.error || String(r.status)), { code: j.error || String(r.status), status: r.status, data: j });
  return j;
}
export const errText = (e) => { const k = `ct.err.${String(e?.code || "").replace(/\s+/g, "_")}`; return t(k) !== k ? t(k) : t("ct.err.other"); };

// ---- a meeting point as typed: coordinates, or a map's link (its coordinates read when it shows them) ----------------------
const NUM = "(-?\\d{1,3}\\.\\d+)";
const inRange = (lat, lon) => Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
export function parsePoint(v) {
  v = String(v || "").trim();
  if (!v) return { lat: null, lon: null, url: "" };
  if (/^https:\/\//i.test(v)) {
    let dec = v;
    try { dec = decodeURIComponent(v); } catch (e) { /* as typed */ }
    const m = dec.match(new RegExp(`!3d${NUM}!4d${NUM}`)) || dec.match(new RegExp(`/dir/[^?#]*?/${NUM},\\s*${NUM}`))
      || dec.match(new RegExp(`[?&](?:destination|daddr|q|query|ll|center)=${NUM},\\s*${NUM}`, "i"))
      || dec.match(new RegExp(`[?&]mlat=${NUM}&mlon=${NUM}`)) || dec.match(new RegExp(`#map=\\d+/${NUM}/${NUM}`)) || dec.match(new RegExp(`@${NUM},${NUM}`));
    const lat = m ? Number(m[1]) : null, lon = m ? Number(m[2]) : null;
    return m && inRange(lat, lon) ? { lat, lon, url: v } : { lat: null, lon: null, url: v };
  }
  // « 48.4214, 2.6962 », « 48,4214 ; 2,6962 », « N 48.4214 E 2.6962 »
  let s = v.replace(/[°NnEe]/g, " ").trim();
  if (/^-?\d+,\d+\s*[; ]\s*-?\d+,\d+$/.test(s)) s = s.replace(/,/g, ".");
  const m = s.match(/^(-?\d{1,3}(?:\.\d+)?)\s*[,; ]\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (m && inRange(Number(m[1]), Number(m[2]))) return { lat: Number(m[1]), lon: Number(m[2]), url: "" };
  return { error: true };
}
/** A time as typed — « 14:00 », « 14h », « 14h30 », « 1430 », « 9.15 » — as « 14:00 »; "" for none, null when it is not one. */
export function parseTime(v) {
  v = String(v || "").trim().toLowerCase();
  if (!v) return "";
  const m = v.match(/^(\d{1,2})\s*(?:[:h.]\s*(\d{2})?|(\d{2}))?$/);
  const h = m ? Number(m[1]) : 99, min = m ? Number(m[2] || m[3] || 0) : 99;
  return h < 24 && min < 60 ? `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}` : null;
}
/** The map link made from coordinates (one whose coordinates parsePoint reads back). */
export const mapsHref = (p) => (p.lat != null && p.lon != null ? `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lon}` : "");
/** A meeting point's two fields, `gps` and `url` (owner, 2026-11-30): each fills the other while that one is empty or was
 *  filled from it — coordinates give the map's link, a link showing its coordinates gives them. */
export function bindPoint(form) {
  const g = form.elements.gps, u = form.elements.url;
  const fromGps = () => { const p = parsePoint(g.value); return p.lat != null && !p.url ? mapsHref(p) : ""; };
  const fromUrl = () => { const p = /^https:\/\//i.test(u.value.trim()) ? parsePoint(u.value) : {}; return p.lat != null ? coords(p) : ""; };
  let autoU = !u.value.trim() || u.value.trim() === fromGps(), autoG = !g.value.trim() || g.value.trim() === fromUrl();
  if (autoU && !u.value.trim()) u.value = fromGps();
  g.addEventListener("input", () => { autoG = !g.value.trim(); if (autoU) u.value = fromGps(); });
  u.addEventListener("input", () => { autoU = !u.value.trim(); if (autoG) { g.value = fromUrl(); if (autoU) u.value = fromGps(); } });
}
/** What those two fields say: { lat, lon, url }, or { error: "gps" | "url" }. */
export function readPoint(form) {
  const gv = form.elements.gps.value.trim(), uv = form.elements.url.value.trim();
  const p = gv ? parsePoint(gv) : { lat: null, lon: null };
  if (p.error || p.url) return { error: "gps" };
  if (uv && !/^https:\/\/\S+$/i.test(uv)) return { error: "url" };
  return { lat: p.lat, lon: p.lon, url: uv };
}
export const coords = (s) => (s.lat != null && s.lon != null ? `${s.lat.toFixed(5)}, ${s.lon.toFixed(5)}` : "");
export const routeHref = (s) => s.url || (s.lat != null ? `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lon}` : "");
const UA = navigator.userAgent || "";
const ANDROID = /Android/i.test(UA), APPLE = /iPhone|iPad|iPod|Macintosh/i.test(UA);
/** The ways to a meeting point: the map's link, and from its coordinates Google Maps, Waze, Apple's Plans on Apple's devices,
 *  on Android a « geo: » link — the phone then offers every navigation app installed —, OpenStreetMap on a computer. */
function navLinks(s) {
  const L = [], ext = (href, label) => L.push(html`<a class="btn btn-sm" href="${href}" target="_blank" rel="noopener noreferrer">${label}</a>`);
  const google = /^https:\/\/([a-z0-9-]+\.)*(google\.[a-z.]+|goo\.gl)\//i.test(s.url || "");
  if (s.lat != null) {
    const ll = `${s.lat},${s.lon}`;
    ext(google ? s.url : `https://www.google.com/maps/dir/?api=1&destination=${ll}`, "Google Maps");
    ext(`https://waze.com/ul?ll=${encodeURIComponent(ll)}&navigate=yes`, "Waze");
    if (APPLE) ext(`https://maps.apple.com/?daddr=${ll}`, t("ct.nav.apple"));
    if (ANDROID) L.push(html`<a class="btn btn-sm" href="geo:${ll}?q=${ll}">${t("ct.nav.other")}</a>`);
    else if (!APPLE || !navigator.maxTouchPoints) ext(osmHref(s), "OpenStreetMap");
    if (s.url && !google) ext(s.url, t("ct.nav.map"));
  } else if (s.url) ext(s.url, google ? "Google Maps" : t("ct.nav.map"));
  return L;
}
export const osmHref = (s) => (s.lat != null ? `https://www.openstreetmap.org/?mlat=${s.lat}&mlon=${s.lon}#map=16/${s.lat}/${s.lon}` : "");
const dayDate = (iso) => new Date(`${iso}T12:00:00`);
const longDay = (iso) => dateFormat({ weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(dayDate(iso));
export const whenText = (s) => (s.time ? t("ct.when", { day: longDay(s.date), time: s.time }) : longDay(s.date));
/** The link of a training's sign-up, as its organisers hand it out. */
export const linkOf = (ev, code) => `${location.origin}${location.pathname}${BASE}?e=${ev}&code=${code}`;

const AT = () => dateFormat({ day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
/** The names on a training's list; `all`: the reader may take any back (an organiser), and is told when each was added (the
 *  server gives `at` to the team alone). */
export function peopleTable(s, all) {
  if (!s.people.length) return "";
  return html`<div class="table-wrap ct-people"><table class="data"><thead><tr><th class="num">#</th><th>${t("ct.col.name")}</th><th>${t("ct.col.club")}</th><th>${t("ct.col.note")}</th><th></th></tr></thead><tbody>
    ${s.people.map((p, i) => html`<tr class="${p.mine ? "ct-mine" : ""}"><td class="num">${i + 1}</td><td><b>${p.name}</b>${p.org ? html` <span class="tag" title="${t("ct.byOrg.tip")}">${t("ct.byOrg")}</span>` : ""}
        ${p.at ? html`<small class="muted ct-at">${t("ct.at", { d: AT().format(new Date(p.at)) })}</small>` : ""}</td>
      <td>${p.club}</td><td class="ct-pnote">${p.note}</td>
      <td class="ct-x">${p.mine || all ? html`<button class="btn btn-sm" type="button" data-act="leave" data-p="${p.id}" title="${t(p.mine ? "ct.leave.tip" : "ct.remove.tip", { name: p.name })}">${t(p.mine ? "ct.leave" : "ct.remove")}</button>` : ""}</td></tr>`)}
  </tbody></table></div>`;
}
/** The names offered when one adds someone else (owner, 2026-11-30): the runners of the training's own club — France's, to a
 *  reader the server gave the club's number (its members, the team) and who has France's runners —, nobody else's. */
function memberList(code) {
  const id = `ct-dl-${code}`;
  let dl = document.getElementById(id);
  if (!dl) { dl = document.createElement("datalist"); dl.id = id; document.body.append(dl); }
  if (!dl.options.length && auth.session() && data.loadedCountry() === "FR") {
    const from = String(new Date().getFullYear() - 3);
    const names = [...new Set(data.runners().list.filter((r) => data.clubParts(r.club).code === code && !data.isAnon(r.lic) && String(r.last || "") >= from)
      .map((r) => displayName(r.nom)))].sort((a, b) => a.localeCompare(b));
    dl.innerHTML = html`${names.map((n) => html`<option value="${n}"></option>`)}`;
  }
  return dl;
}
document.addEventListener("focusin", (e) => { if (e.target.matches?.("form.ct-join input[name=name][list]")) memberList(e.target.dataset.code); });
// a club member's name chosen: their club written beside it
document.addEventListener("change", (e) => {
  const i = e.target;
  if (!i.matches?.("form.ct-join input[name=name][list]")) return;
  const club = i.form.elements.club;
  if (!club.value && [...memberList(i.dataset.code).options].some((o) => o.value === i.value.trim())) club.value = i.form.dataset.club || "";
});
/** The form that adds a name: `mode` « self » (one's own), « other » (someone else, one's own to take back), « org » (the team's). */
export function joinForm(mode, who, club = null) {
  const list = mode !== "self" && /^\d{4}$/.test(club?.code || "") ? raw(` list="ct-dl-${club.code}" data-code="${club.code}"`) : "";
  return html`<form class="ct-join" data-mode="${mode}" data-club="${club?.name || ""}">
    <label class="field"><span>${t(mode === "self" ? "ct.f.name" : "ct.f.nameOther")}</span><input name="name" maxlength="64" required autocomplete="${mode === "self" ? "name" : "off"}" value="${who.name || ""}"${list}></label>
    <label class="field"><span>${t("ct.f.club")}</span><input name="club" maxlength="80" value="${who.club || ""}" placeholder="${mode === "org" ? "" : t("ct.f.club.ph")}"></label>
    <label class="field ct-f-note"><span>${t("ct.f.note")}</span><input name="note" maxlength="160"></label>
    <span class="row ct-join-btns"><button class="btn btn-primary" type="submit">${t(mode === "self" ? "ct.join" : "ct.joinOther")}</button>
      ${mode === "other" ? html`<button class="btn" type="button" data-act="close">${t("dlg.cancel")}</button>` : ""}<span class="muted ct-msg" role="status"></span></span>
  </form>`;
}
/** A name added from such a form: the training as it then is, or an error said in the form (null). */
export async function submitJoin(form, ev) {
  const mode = form.dataset.mode, msg = $(".ct-msg", form), btn = form.querySelector("[type=submit]");
  const body = { name: form.elements.name.value.trim(), club: form.elements.club.value.trim(), note: form.elements.note.value.trim(), ...(mode === "org" ? { as: "org" } : {}) };
  if (body.name.length < 2) { form.elements.name.focus(); return null; }
  btn.disabled = true;
  msg.textContent = "";
  try {
    const j = await api(`/${ev}/join`, { method: "POST", body });
    if (mode === "self" && !auth.session()) write(LS.who, { name: body.name, club: body.club });
    return j.session;
  } catch (err) {
    msg.textContent = errText(err);
    btn.disabled = false;
    return null;
  }
}
/** A name taken back after a question: the training as it then is, or null. */
export async function leave(s, pid) {
  const p = s.people.find((x) => x.id === pid);
  if (!p) return null;
  if (!(await confirmBox(t(p.mine ? "ct.leave.q" : "ct.remove.q", { name: p.name }), { ok: t(p.mine ? "ct.leave" : "ct.remove") }))) return null;
  try { return (await api(`/${s.id}/leave`, { method: "POST", body: { pid } })).session; }
  catch (err) { alertBox(errText(err)); return null; }
}

export async function render(main, r) {
  await loadArea("clubtrain");
  const q = r.query || {};
  const me = auth.session();
  const title = t("ct.title");
  // a training's link: its code kept in this browser, so that the page shows it again without the link
  const linked = /^[a-z0-9]{6,20}$/.test(q.e || "") ? q.e : null;
  if (linked && /^[a-z2-9]{8,20}$/.test(q.code || "")) write(LS.codes, { ...read(LS.codes, {}), [linked]: q.code });
  main.innerHTML = html`<div class="boot"><div class="spinner"></div></div>`;
  // « Nouvel entraînement » for the accounts that organise (the Orga module shown, an administrator): Orga itself is not
  // offered on a phone (owner, 2026-11-30)
  const organiser = !!me && !me.demo && (me.orga || me.admin);
  const head = () => html`<div class="page-head"><div><h1>${title}</h1><p class="lede">${t("ct.lede")}</p></div>
    ${organiser ? html`<div class="row"><button class="btn btn-primary" type="button" id="ct-new">${t("ct.new")}</button></div>` : ""}</div>`;
  const S = { past: q.passees === "1", data: null, open: {}, managing: {}, focus: linked, gone: false };

  async function load() {
    try { S.data = await api(S.past ? "?past=1" : ""); }
    catch (e) {
      main.innerHTML = html`${head()}<div class="notice">${e.status === 503 ? t("ct.notReady") : errText(e)}</div>`;
      return false;
    }
    // the links that open nothing any more (a code changed, an event deleted or over): forgotten
    if (S.data.stale?.length) {
      const codes = read(LS.codes, {});
      for (const ev of S.data.stale) delete codes[ev];
      write(LS.codes, codes);
    }
    S.gone = !!linked && !S.past && !S.data.sessions.some((s) => s.id === linked);
    return true;
  }
  const selfWho = () => (me ? { name: displayName(S.data.me?.name || ""), club: S.data.me?.club || "" } : { name: "", club: "", ...read(LS.who, {}) });

  function card(s) {
    const past = s.date < S.data.today, managing = s.manage && !!S.managing[s.id];
    const own = s.people.filter((p) => p.mine);
    // the form shown: one's own name while it is not on the list, else the one asked for (someone else's)
    const mode = S.open[s.id] || (!own.length && !past && s.open ? "self" : null);
    const d = dayDate(s.date);
    const nav = navLinks(s);
    return html`<section class="card ct-s ${past ? "ct-past" : ""} ${S.focus === s.id ? "ct-focus" : ""}" id="ct-s-${s.id}" data-s="${s.id}">
      <div class="ct-top">
        <div class="ct-day" aria-hidden="true"><span>${dateFormat({ weekday: "short" }).format(d)}</span><b>${d.getDate()}</b><span>${dateFormat({ month: "short" }).format(d)}</span></div>
        <div class="ct-main">
          <h2>${s.title} ${!s.open ? html`<span class="tag tag-warn">${t("ct.closedTag")}</span>` : ""} ${s.manage || s.access === "public" ? html`<span class="tag" title="${t(`ct.acc.${s.access}.tip`)}">${t(`ct.acc.${s.access}`)}</span>` : ""}</h2>
          <p class="ct-when">${whenText(s)}${s.club ? html` <span class="ct-club">· ${s.club}</span>` : ""}</p>
          ${s.place || coords(s) ? html`<p class="ct-place"><b>${t("ct.place")}</b> ${s.place}${coords(s) ? html` <span class="muted">${coords(s)}</span>` : ""}</p>` : ""}
          ${nav.length ? html`<p class="ct-nav">${nav}</p>` : ""}
          ${s.deadline ? html`<p class="ct-deadline"><b>${t("ct.deadline")}</b> ${s.deadline}</p>` : ""}
          ${s.note ? html`<p class="ct-note">${s.note}</p>` : ""}
        </div>
        ${s.manage ? html`<div class="ct-tools"><button class="btn btn-sm" type="button" data-act="manage" aria-expanded="${managing ? "true" : "false"}">${t(managing ? "ct.manage.close" : "ct.manage")}</button></div>` : ""}
      </div>
      ${managing ? html`<div class="ct-manage" data-manage="${s.id}"></div>` : html`<div class="card-body ct-body">
        <h3>${s.people.length ? tn("ct.count", s.people.length) : t("ct.count.none")}</h3>
        ${peopleTable(s, s.manage)}
        ${own.length && !mode ? html`<p class="ct-in">${t("ct.in", { names: own.map((p) => p.name).join(", ") })}</p>` : ""}
        ${mode ? joinForm(mode, mode === "self" ? selfWho() : { name: "", club: s.clubCode ? "" : selfWho().club }, { code: s.clubCode, name: s.club }) : ""}
        ${mode !== "other" && !past && (own.length || mode === "self") ? html`<p class="ct-more"><button class="btn btn-sm" type="button" data-act="other">${t("ct.addOther")}</button></p>` : ""}
      </div>`}
    </section>`;
  }
  /** The organisers' panels, drawn where a card asks for them (the Orga tab's own page: ./trainreg.js). */
  async function fillManage() {
    for (const box of main.querySelectorAll("[data-manage]:empty")) (await import("./trainreg.js")).render(box, { id: box.dataset.manage }, { compact: true });
  }
  function redraw(s) {
    const i = S.data.sessions.findIndex((x) => x.id === s.id);
    if (i >= 0) { s.clubCode ??= S.data.sessions[i].clubCode; S.data.sessions[i] = s; }
    const el = $(`#ct-s-${s.id}`, main);
    if (el) el.outerHTML = card(s);
    fillManage();
  }
  function draw() {
    const D = S.data, today = D.today;
    const next = D.sessions.filter((s) => s.date >= today), past = D.sessions.filter((s) => s.date < today).reverse();
    main.innerHTML = html`${head()}
      <div class="stack ct-wrap">
        ${S.gone ? html`<div class="notice">${t("ct.err.linkGone")}</div>` : ""}
        ${next.length ? next.map(card) : html`<div class="notice info">${t(me ? "ct.empty" : "ct.empty.guest")}</div>`}
        ${past.length ? html`<h2 class="ct-h">${t("ct.past.title")}</h2>${past.map(card)}` : ""}
        <p class="ct-foot"><button class="btn btn-sm" type="button" id="ct-past">${t(S.past ? "ct.past.hide" : "ct.past.show")}</button></p>
      </div>`;
    fillManage();
    if (S.focus) $(`#ct-s-${S.focus}`, main)?.scrollIntoView({ block: "start", behavior: "auto" });
  }

  /** A new training: an Orga event of the kind « club training » made here, its sign-up opened at once, then its panel. */
  function newDialog() {
    const dlg = document.createElement("dialog");
    dlg.className = "mg-dialog ct-dialog";
    dlg.innerHTML = html`<form method="dialog" class="mg-dlg">
      <h2>${t("ct.new")}</h2>
      <div class="ct-grid">
        <label class="field ct-wide"><span>${t("ct.d.title")}</span><input name="title" maxlength="120" required></label>
        <label class="field"><span>${t("ct.d.date")}</span><input type="date" name="date" required></label>
        <label class="field"><span>${t("ct.d.time")}</span><input name="time" maxlength="8" inputmode="numeric"></label>
        <label class="field ct-wide"><span>${t("ct.d.place")}</span><input name="place" maxlength="160"></label>
        <label class="field"><span>${t("ct.d.gps")}</span><input name="gps" maxlength="60"></label>
        <label class="field"><span>${t("ct.d.url")}</span><input name="url" maxlength="600" inputmode="url"></label>
      </div>
      <div class="mg-sec row" style="justify-content:flex-end;gap:8px"><span class="muted" id="ct-dlg-msg" role="status"></span>
        <button type="button" class="btn btn-sm" id="ct-dlg-cancel">${t("dlg.cancel")}</button>
        <button type="submit" class="btn btn-sm btn-primary">${t("ct.new.create")}</button></div></form>`;
    document.body.append(dlg);
    dlg.showModal();
    const form = $("form", dlg), f = (n) => form.elements[n], say = (m) => { $("#ct-dlg-msg", dlg).textContent = m; };
    dateWords(f("date"));
    bindPoint(form);
    dlg.addEventListener("close", () => dlg.remove());
    $("#ct-dlg-cancel", dlg).addEventListener("click", () => dlg.close());
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const time = parseTime(f("time").value);
      if (f("title").value.trim().length < 3) { say(t("ct.err.title")); f("title").focus(); return; }
      if (!f("date").value) { say(t("ct.err.date")); f("date").focus(); return; }
      if (time === null) { say(t("ct.err.time")); f("time").focus(); return; }
      const pt = readPoint(form);
      if (pt.error) { say(t(`ct.d.${pt.error}.bad`)); f(pt.error).focus(); return; }
      // the event's country: the site's when the account has joined it, else the first it has joined
      const mine = (me.countries || []).filter((c) => c.status === "ok").map((c) => c.cc);
      const cc = mine.includes(country.current()) ? country.current() : mine[0] || (me.lic ? "FR" : country.current());
      say(t("ct.saving"));
      try {
        const r = await fetch("api/events", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kind: "training", form: "individual", country: cc, name: f("title").value.trim(), date: f("date").value, club: S.data?.me?.club || "" }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.event) throw Object.assign(new Error(j.error || String(r.status)), { code: j.error || String(r.status) });
        await api(`/${j.event.id}`, { method: "PUT", body: { time, place: f("place").value, lat: pt.lat, lon: pt.lon, url: pt.url } });
        dlg.close();
        S.managing[j.event.id] = true;
        S.focus = j.event.id;
        if (await load()) draw();
      } catch (err) { say(errText(err)); }
    });
    f("title").focus();
  }

  // the organisers' panel changed the training's settings: its card's head follows, the panel left as it is
  main.addEventListener("ct:changed", async (e) => {
    const id = e.target.closest("[data-s]")?.dataset.s;
    const fresh = await api(S.past ? "?past=1" : "").catch(() => null);
    const s = fresh?.sessions.find((x) => x.id === id), top = $(`#ct-s-${id} .ct-top`, main);
    if (!s || !top) return;
    S.data = fresh;
    const tmp = document.createElement("div");
    tmp.innerHTML = card(s);
    top.replaceWith(tmp.querySelector(".ct-top"));
  });
  const sessionOf = (el) => S.data?.sessions.find((x) => x.id === el.closest("[data-s]")?.dataset.s);
  main.onsubmit = async (e) => {
    const form = e.target.closest("form.ct-join");
    if (!form || form.closest(".ct-manage")) return;       // (the organisers' panel handles its own)
    e.preventDefault();
    const s = sessionOf(form);
    const next = s && await submitJoin(form, s.id);
    if (next) { delete S.open[s.id]; redraw(next); }
  };
  main.onclick = async (e) => {
    const b = e.target.closest("[data-act], #ct-past, #ct-new");
    if (!b || !S.data || b.closest(".ct-manage")) return;
    if (b.id === "ct-new") return newDialog();
    if (b.id === "ct-past") {
      S.past = !S.past;
      history.replaceState(null, "", `${BASE}${S.past ? "?passees=1" : ""}`);
      if (await load()) draw();
      return;
    }
    const s = sessionOf(b), act = b.dataset.act;
    if (!s) return;
    if (act === "manage") {
      // opened: the organisers' panel in the card; closed: the list read again, with what was changed there
      S.managing[s.id] = !S.managing[s.id];
      S.focus = s.id;
      if (S.managing[s.id]) redraw(s); else if (await load()) draw();
      return;
    }
    if (act === "other") { S.open[s.id] = "other"; redraw(s); $(`#ct-s-${s.id} form.ct-join input[name=name]`, main)?.focus(); return; }
    if (act === "close") { delete S.open[s.id]; redraw(s); return; }
    if (act === "leave") { const next = await leave(s, b.dataset.p); if (next) redraw(next); }
  };

  if (await load()) draw();
  return { title };
}
