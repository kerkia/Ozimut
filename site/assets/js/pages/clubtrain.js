// « Entraînements » (#/entrainements, route clubTrainings, Coach; owner, 2026-11-30: in the place of the Framadate polls the
// clubs pass round): a club's training sessions — name, day, time, meeting point (GPS and a map link), a deadline in words,
// a note — and under each who is coming, with their club. The club's members see them signed in; anyone else through the
// club's link, whose code opens them (?club=<org>&code=<code>, kept in this browser; a visitor without an account too), and
// adds a name. The club's organisers add, change and delete the sessions here, add or take back anyone's name, and hand the
// link out (copied, or in their own mail application: Ozimut sends nothing). functions/api/trainings/[[path]].js.
// Addresses: ?club=<org> (an account in several clubs), &code=<code> (the club's link), &s=<session> (one session brought
// into view), &passees=1 (the last two months' too).
import { html, raw, $, $$, dateFormat, displayName } from "../util.js";
import { t, tn, loadArea } from "../i18n.js";
import * as auth from "../auth.js";
import { confirmBox, alertBox } from "../askbox.js";
import { dateWords } from "../datewords.js";
import { ensurePass } from "../guestpass.js";

const BASE = "#/entrainements";
const LS = { codes: "ocn.ct.codes", key: "ocn.ct.key", who: "ocn.ct.who" };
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

async function api(path = "", opts = {}, again = true) {
  const { method = "GET", body, org } = opts;
  const headers = body ? { "Content-Type": "application/json" } : {};
  const code = org ? read(LS.codes, {})[org]?.code : null;
  if (code) headers["X-Training-Code"] = code;
  if (!auth.session()) headers["X-Training-Key"] = visitorKey();
  const r = await fetch(`api/trainings${path}`, { method, credentials: "same-origin", cache: "no-store", headers, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  // a visitor's pass ran out: a new one, once
  if (r.status === 401 && j.error === "guest" && again && !auth.session()) { await ensurePass({ force: true }); return api(path, opts, false); }
  if (r.status === 401 && auth.session()) window.dispatchEvent(new Event("cnx:unauthorised"));
  if (!r.ok) throw Object.assign(new Error(j.error || String(r.status)), { code: j.error || String(r.status), status: r.status, data: j });
  return j;
}
const errText = (e) => { const k = `ct.err.${String(e?.code || "").replace(/\s+/g, "_")}`; return t(k) !== k ? t(k) : t("ct.err.other"); };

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
const coords = (s) => (s.lat != null && s.lon != null ? `${s.lat.toFixed(5)}, ${s.lon.toFixed(5)}` : "");
const routeHref = (s) => s.url || (s.lat != null ? `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lon}` : "");
const osmHref = (s) => (s.lat != null ? `https://www.openstreetmap.org/?mlat=${s.lat}&mlon=${s.lon}#map=16/${s.lat}/${s.lon}` : "");

const dayDate = (iso) => new Date(`${iso}T12:00:00`);
const longDay = (iso) => dateFormat({ weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(dayDate(iso));
const whenText = (s) => (s.time ? t("ct.when", { day: longDay(s.date), time: s.time }) : longDay(s.date));

export async function render(main, r) {
  await loadArea("clubtrain");
  const q = r.query || {};
  const me = auth.session();
  const title = t("ct.title");
  // the club's link: its code kept in this browser, so that the page opens again without it
  if (/^\d{1,9}$/.test(q.club || "") && /^[a-z2-9]{8,20}$/.test(q.code || "")) {
    const codes = read(LS.codes, {});
    codes[q.club] = { code: q.code, name: codes[q.club]?.name || "" };
    write(LS.codes, codes);
  }
  main.innerHTML = html`<div class="boot"><div class="spinner"></div></div>`;
  const head = (lede, extra = "") => html`<div class="page-head"><div><h1>${title}</h1><p class="lede">${lede}</p></div>${extra}</div>`;
  let mine = { clubs: [], me: { name: "", club: "" } };
  if (me) {
    try { mine = await api(""); }
    catch (e) {
      main.innerHTML = html`${head(t("ct.lede"))}<div class="notice">${e.status === 503 ? t("ct.notReady") : errText(e)}</div>`;
      return { title };
    }
  }
  // the clubs offered: one's own, then those whose link this browser holds
  const held = read(LS.codes, {});
  const offered = [...mine.clubs.map((c) => ({ id: c.id, name: c.name })),
    ...Object.entries(held).filter(([id]) => !mine.clubs.some((c) => String(c.id) === id)).map(([id, v]) => ({ id: Number(id), name: v.name || "", link: true }))];
  const org = /^\d{1,9}$/.test(q.club || "") ? Number(q.club) : offered[0]?.id;
  if (!org) {
    main.innerHTML = html`${head(t("ct.lede"))}<div class="notice info">${raw(t(me ? "ct.none" : "ct.none.guest"))}</div>`;
    return { title };
  }

  const S = { org, past: q.passees === "1", data: null, open: {}, focus: /^[a-z2-9]{6,16}$/.test(q.s || "") ? q.s : null };
  const selfWho = () => (me ? { name: displayName(mine.me.name), club: mine.me.club } : { name: "", club: "", ...read(LS.who, {}) });
  const linkOf = (sid) => `${location.origin}${location.pathname}${BASE}?club=${S.org}&code=${S.data.code}${sid ? `&s=${sid}` : ""}`;
  const mailto = (subject, lines) => `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.filter((x) => x != null).join("\r\n"))}`;

  async function load() {
    try { S.data = await api(`/${S.org}${S.past ? "?past=1" : ""}`, { org: S.org }); }
    catch (e) {
      main.innerHTML = html`${head(t("ct.lede"), clubPick())}<div class="notice">${e.status === 503 ? t("ct.notReady") : errText(e)}</div>`;
      bindPick();
      return false;
    }
    // a link whose code the club has changed since: forgotten, and said
    if (held[S.org] && !S.data.rights.code) { const codes = read(LS.codes, {}); delete codes[S.org]; write(LS.codes, codes); S.stale = true; }
    else if (held[S.org]) { const codes = read(LS.codes, {}); if (codes[S.org]) { codes[S.org].name = S.data.club.name; write(LS.codes, codes); } }
    return true;
  }

  function clubPick() {
    const list = offered.some((c) => c.id === S.org) ? offered : [...offered, { id: S.org, name: S.data?.club?.name || "" }];
    if (list.length < 2) return "";
    return html`<label class="field ct-pick"><span>${t("ct.club")}</span><select id="ct-club">${list.map((c) => html`<option value="${c.id}" ${raw(c.id === S.org ? "selected" : "")}>${c.name || t("ct.clubNo", { n: c.id })}</option>`)}</select></label>`;
  }
  function bindPick() {
    $("#ct-club", main)?.addEventListener("change", (e) => { location.hash = `${BASE}?club=${e.target.value}`; });
  }

  // ---- one session ---------------------------------------------------------------------------------------------------------
  function joinForm(s, mode) {
    const who = mode === "self" ? selfWho() : { name: "", club: mode === "org" ? S.data.club.name : selfWho().club };
    return html`<form class="ct-join" data-mode="${mode}">
      <label class="field"><span>${t(mode === "self" ? "ct.f.name" : "ct.f.nameOther")}</span><input name="name" maxlength="64" required autocomplete="name" value="${who.name}"></label>
      <label class="field"><span>${t("ct.f.club")}</span><input name="club" maxlength="80" list="ct-clubs" value="${who.club || ""}" placeholder="${t("ct.f.club.ph")}"></label>
      <label class="field ct-f-note"><span>${t("ct.f.note")}</span><input name="note" maxlength="160"></label>
      <span class="row ct-join-btns"><button class="btn btn-primary" type="submit">${t(mode === "self" ? "ct.join" : "ct.joinOther")}</button>
        ${mode === "self" ? "" : html`<button class="btn" type="button" data-act="close">${t("dlg.cancel")}</button>`}<span class="muted ct-msg" role="status"></span></span>
    </form>`;
  }
  function card(s) {
    const organise = S.data.rights.organise, past = s.date < S.data.today;
    const own = s.people.filter((p) => p.mine);
    // the form shown: one's own name while it is not on the list, else the one asked for (someone else's)
    const mode = S.open[s.id] || (!own.length && !past ? "self" : null);
    const d = dayDate(s.date);
    const route = routeHref(s), osm = osmHref(s);
    return html`<section class="card ct-s ${past ? "ct-past" : ""} ${S.focus === s.id ? "ct-focus" : ""}" id="ct-s-${s.id}" data-s="${s.id}">
      <div class="ct-top">
        <div class="ct-day" aria-hidden="true"><span>${dateFormat({ weekday: "short" }).format(d)}</span><b>${d.getDate()}</b><span>${dateFormat({ month: "short" }).format(d)}</span></div>
        <div class="ct-main">
          <h2>${s.title} ${organise || s.access === "public" ? html`<span class="tag" title="${t(`ct.acc.${s.access}.tip`)}">${t(`ct.acc.${s.access}`)}</span>` : ""}</h2>
          <p class="ct-when">${whenText(s)}</p>
          ${s.place || route || osm ? html`<p class="ct-place"><b>${t("ct.place")}</b> ${s.place}${coords(s) ? html` <span class="muted">${coords(s)}</span>` : ""}
            ${route ? html`<a href="${route}" target="_blank" rel="noopener noreferrer">${t("ct.route")}</a>` : ""}
            ${osm ? html`<a href="${osm}" target="_blank" rel="noopener noreferrer">OpenStreetMap ↗</a>` : ""}</p>` : ""}
          ${s.deadline ? html`<p class="ct-deadline"><b>${t("ct.deadline")}</b> ${s.deadline}</p>` : ""}
          ${s.note ? html`<p class="ct-note">${s.note}</p>` : ""}
          ${s.byName ? html`<p class="muted ct-by">${t("ct.by", { name: displayName(s.byName) })}</p>` : ""}
        </div>
        ${organise ? html`<div class="ct-tools">
          <button class="btn btn-sm" type="button" data-act="edit">${t("ct.edit")}</button>
          <button class="btn btn-sm" type="button" data-act="copy" title="${t("ct.dup.tip")}">${t("ct.dup")}</button>
          <a class="btn btn-sm" href="${mailto(t("ct.mail.subject", { title: s.title, day: whenText(s) }), [t("ct.mail.hello"), "", s.title, whenText(s),
            s.place || coords(s) ? `${t("ct.place")} ${[s.place, coords(s)].filter(Boolean).join(" · ")}` : null, route || null,
            s.deadline ? `${t("ct.deadline")} ${s.deadline}` : null, s.note ? "" : null, s.note || null, "", t("ct.mail.join"), linkOf(s.id)])}" title="${t("ct.mail.tip")}">${t("ct.mail")}</a>
          <button class="btn btn-sm ct-danger" type="button" data-act="delete">${t("ct.delete")}</button></div>` : ""}
      </div>
      <div class="card-body ct-body">
        <h3>${s.people.length ? tn("ct.count", s.people.length) : t("ct.count.none")}</h3>
        ${s.people.length ? html`<div class="table-wrap ct-people"><table class="data"><thead><tr><th class="num">#</th><th>${t("ct.col.name")}</th><th>${t("ct.col.club")}</th><th>${t("ct.col.note")}</th><th></th></tr></thead><tbody>
          ${s.people.map((p, i) => html`<tr class="${p.mine ? "ct-mine" : ""}"><td class="num">${i + 1}</td><td><b>${p.name}</b>${p.org ? html` <span class="tag" title="${t("ct.byOrg.tip")}">${t("ct.byOrg")}</span>` : ""}</td>
            <td>${p.club}</td><td class="ct-pnote">${p.note}</td>
            <td class="ct-x">${p.mine || organise ? html`<button class="btn btn-sm" type="button" data-act="leave" data-p="${p.id}" title="${t(p.mine ? "ct.leave.tip" : "ct.remove.tip", { name: p.name })}">${t(p.mine ? "ct.leave" : "ct.remove")}</button>` : ""}</td></tr>`)}
        </tbody></table></div>` : ""}
        ${own.length && !mode ? html`<p class="ct-in">${t("ct.in", { names: own.map((p) => p.name).join(", ") })}</p>` : ""}
        ${mode ? joinForm(s, mode) : ""}
        ${mode !== "other" && mode !== "org" && (organise || (!past && (own.length || mode === "self"))) ? html`<p class="ct-more">
          <button class="btn btn-sm" type="button" data-act="${organise ? "org" : "other"}">${t(organise ? "ct.addOrg" : "ct.addOther")}</button></p>` : ""}
      </div>
    </section>`;
  }
  function redraw(s) {
    const i = S.data.sessions.findIndex((x) => x.id === s.id);
    if (i >= 0) S.data.sessions[i] = s;
    const el = $(`#ct-s-${s.id}`, main);
    if (el) el.outerHTML = card(s);
  }

  // ---- the page ------------------------------------------------------------------------------------------------------------
  function draw() {
    const D = S.data, organise = D.rights.organise, today = D.today;
    const next = D.sessions.filter((s) => s.date >= today), past = D.sessions.filter((s) => s.date < today).reverse();
    const all = organise ? linkOf() : "";
    main.innerHTML = html`
      ${head(t(organise ? "ct.lede.org" : "ct.lede.club", { club: D.club.name }), html`<div class="row ct-acts">${clubPick()}
        ${organise ? html`<button class="btn btn-primary" type="button" id="ct-new">${t("ct.new")}</button>` : ""}</div>`)}
      <datalist id="ct-clubs"><option value="${D.club.name}"></option></datalist>
      <div class="stack ct-wrap">
        ${organise ? html`<section class="card ct-link"><div class="card-head"><h2>${t("ct.link.title")}</h2></div><div class="card-body">
          <p class="muted">${t("ct.link.lede")}</p>
          <div class="row mg-share"><input id="ct-url" readonly value="${all}" aria-label="${t("ct.link.title")}">
            <button class="btn btn-sm" type="button" id="ct-copy">${t("ct.link.copy")}</button>
            <a class="btn btn-sm" href="${mailto(t("ct.mail.all.subject", { club: D.club.name }), [t("ct.mail.hello"), "", t("ct.mail.all.body", { club: D.club.name }), all])}">${t("ct.mail")}</a>
            <button class="btn btn-sm" type="button" id="ct-renew" title="${t("ct.link.renew.tip")}">${t("ct.link.renew")}</button>
            <span class="muted" id="ct-link-msg" role="status"></span></div></div></section>` : ""}
        ${S.stale ? html`<div class="notice">${t("ct.err.codeGone", { club: D.club.name })}</div>` : ""}
        ${next.length ? next.map(card) : html`<div class="notice info">${t(organise ? "ct.empty.org" : D.rights.member || D.rights.code ? "ct.empty" : "ct.empty.out", { club: D.club.name })}</div>`}
        ${past.length ? html`<h2 class="ct-h">${t("ct.past.title")}</h2>${past.map(card)}` : ""}
        <p class="ct-foot"><button class="btn btn-sm" type="button" id="ct-past">${t(S.past ? "ct.past.hide" : "ct.past.show")}</button>
          ${D.rights.member || organise || !D.rights.code ? "" : html`<span class="muted">${t("ct.viaLink", { club: D.club.name })}</span>`}</p>
      </div>`;
    bindPick();
    if (S.focus) { $(`#ct-s-${S.focus}`, main)?.scrollIntoView({ block: "start", behavior: "auto" }); }
  }

  // ---- a session added, changed, copied -------------------------------------------------------------------------------------
  function sessionDialog(s, { copy = false } = {}) {
    const isNew = !s || copy;
    const v = s || { access: "clubcode", title: "", date: "", time: "", place: "", lat: null, lon: null, url: "", deadline: "", note: "" };
    // a copy: a week later (a weekly training), from today on
    let date = v.date;
    if (copy) { const d = dayDate(v.date); do { d.setDate(d.getDate() + 7); } while (d.toLocaleDateString("en-CA") < S.data.today); date = d.toLocaleDateString("en-CA"); }
    const dlg = document.createElement("dialog");
    dlg.className = "mg-dialog ct-dialog";
    dlg.innerHTML = html`<form method="dialog" class="mg-dlg">
      <h2>${t(isNew ? "ct.dlg.new" : "ct.dlg.edit")}</h2>
      <div class="ct-grid">
        <label class="field ct-wide"><span>${t("ct.d.title")}</span><input name="title" maxlength="120" required value="${v.title}" placeholder="${t("ct.d.title.ph")}"></label>
        <label class="field"><span>${t("ct.d.date")}</span><input type="date" name="date" required value="${date}"></label>
        <label class="field"><span>${t("ct.d.time")}</span><input name="time" maxlength="8" inputmode="numeric" value="${v.time || ""}" placeholder="14:00"></label>
        <label class="field ct-wide"><span>${t("ct.d.place")}</span><input name="place" maxlength="160" value="${v.place || ""}" placeholder="${t("ct.d.place.ph")}"></label>
        <label class="field ct-wide"><span>${t("ct.d.point")}</span><input name="point" maxlength="600" value="${v.url || coords(v)}" placeholder="${t("ct.d.point.ph")}">
          <small class="muted" id="ct-point-msg"></small></label>
        <label class="field ct-wide"><span>${t("ct.d.deadline")}</span><input name="deadline" maxlength="120" value="${v.deadline || ""}" placeholder="${t("ct.d.deadline.ph")}">
          <small class="muted">${t("ct.d.deadline.hint")}</small></label>
        <label class="field ct-wide"><span>${t("ct.d.access")}</span><select name="access">${["clubcode", "club", "code", "public"]
          .map((a) => html`<option value="${a}" ${raw((v.access || "clubcode") === a ? "selected" : "")}>${t(`ct.acc.${a}.tip`)}</option>`)}</select></label>
        <label class="field ct-wide"><span>${t("ct.d.note")}</span><textarea name="note" maxlength="1500" rows="4">${v.note || ""}</textarea></label>
      </div>
      <div class="mg-sec row" style="justify-content:flex-end;gap:8px"><span class="muted" id="ct-dlg-msg" role="status"></span>
        <button type="button" class="btn btn-sm" id="ct-dlg-cancel">${t("dlg.cancel")}</button>
        <button type="submit" class="btn btn-sm btn-primary">${t(isNew ? "ct.dlg.add" : "ct.dlg.save")}</button></div></form>`;
    document.body.append(dlg);
    dlg.showModal();
    const form = $("form", dlg), f = (n) => form.elements[n];
    dateWords(f("date"));
    const pointMsg = () => {
      const p = parsePoint(f("point").value), box = $("#ct-point-msg", dlg);
      box.textContent = p.error ? t("ct.d.point.bad") : p.lat != null ? t("ct.d.point.ok", { c: coords(p) }) : p.url ? t("ct.d.point.link") : "";
      box.classList.toggle("ct-bad", !!p.error);
      return p;
    };
    f("point").addEventListener("input", pointMsg);
    pointMsg();
    dlg.addEventListener("close", () => dlg.remove());
    $("#ct-dlg-cancel", dlg).addEventListener("click", () => dlg.close());
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const say = (m) => { $("#ct-dlg-msg", dlg).textContent = m; };
      const p = pointMsg();
      if (p.error) { f("point").focus(); return; }
      if (!f("date").value) { say(t("ct.err.date")); f("date").focus(); return; }
      const time = parseTime(f("time").value);
      if (time === null) { say(t("ct.err.time")); f("time").focus(); return; }
      const body = { access: f("access").value, title: f("title").value, date: f("date").value, time, place: f("place").value, lat: p.lat, lon: p.lon, url: p.url,
        deadline: f("deadline").value, note: f("note").value };
      say(t("ct.saving"));
      try {
        const j = await api(isNew ? `/${S.org}` : `/${S.org}/${s.id}`, { method: isNew ? "POST" : "PUT", body, org: S.org });
        dlg.close();
        S.focus = j.session.id;
        if (isNew) S.data.sessions.push(j.session); else S.data.sessions[S.data.sessions.findIndex((x) => x.id === s.id)] = j.session;
        S.data.sessions.sort((a, b) => (a.date + (a.time || "99")).localeCompare(b.date + (b.time || "99")));
        draw();
      } catch (err) { say(errText(err)); }
    });
    f("title").focus();
  }

  // ---- what the page's buttons do ------------------------------------------------------------------------------------------
  const sessionOf = (el) => S.data?.sessions.find((x) => x.id === el.closest("[data-s]")?.dataset.s);
  main.onsubmit = async (e) => {
    const form = e.target.closest("form.ct-join");
    if (!form) return;
    e.preventDefault();
    const s = sessionOf(form), mode = form.dataset.mode, msg = $(".ct-msg", form);
    const body = { name: form.elements.name.value.trim(), club: form.elements.club.value.trim(), note: form.elements.note.value.trim(), ...(mode === "org" ? { as: "org" } : {}) };
    if (body.name.length < 2) { form.elements.name.focus(); return; }
    form.querySelector("[type=submit]").disabled = true;
    msg.textContent = "";
    try {
      const j = await api(`/${S.org}/${s.id}/join`, { method: "POST", body, org: S.org });
      if (mode === "self" && !me) write(LS.who, { name: body.name, club: body.club });
      delete S.open[s.id];
      redraw(j.session);
    } catch (err) {
      msg.textContent = errText(err);
      form.querySelector("[type=submit]").disabled = false;
    }
  };
  main.onclick = async (e) => {
    const b = e.target.closest("[data-act], #ct-new, #ct-copy, #ct-renew, #ct-past");
    if (!b || !S.data) return;
    if (b.id === "ct-new") return sessionDialog(null);
    if (b.id === "ct-past") {
      S.past = !S.past;
      history.replaceState(null, "", `${BASE}?club=${S.org}${S.past ? "&passees=1" : ""}`);
      if (await load()) draw();
      return;
    }
    if (b.id === "ct-copy") {
      const inp = $("#ct-url", main), say = (m) => { $("#ct-link-msg", main).textContent = m; };
      try { await navigator.clipboard.writeText(inp.value); say(t("ct.link.copied")); }
      catch (err) { inp.focus(); inp.select(); say(t("ct.link.select")); }
      return;
    }
    if (b.id === "ct-renew") {
      if (!(await confirmBox(t("ct.link.renew.q"), { ok: t("ct.link.renew") }))) return;
      try { S.data.code = (await api(`/${S.org}/code`, { method: "POST", org: S.org })).code; draw(); $("#ct-link-msg", main).textContent = t("ct.link.renewed"); }
      catch (err) { alertBox(errText(err)); }
      return;
    }
    const s = sessionOf(b), act = b.dataset.act;
    if (!s) return;
    if (act === "edit") return sessionDialog(s);
    if (act === "copy") return sessionDialog(s, { copy: true });
    if (act === "other" || act === "org") { S.open[s.id] = act; redraw(s); $(`#ct-s-${s.id} form.ct-join input[name=name]`, main)?.focus(); return; }
    if (act === "close") { delete S.open[s.id]; redraw(s); return; }
    if (act === "delete") {
      if (!(await confirmBox(t(s.people.length ? "ct.delete.q.people" : "ct.delete.q", { title: s.title, n: s.people.length }), { ok: t("ct.delete") }))) return;
      try {
        await api(`/${S.org}/${s.id}`, { method: "DELETE", org: S.org });
        S.data.sessions = S.data.sessions.filter((x) => x.id !== s.id);
        draw();
      } catch (err) { alertBox(errText(err)); }
      return;
    }
    if (act === "leave") {
      const p = s.people.find((x) => x.id === b.dataset.p);
      if (!p) return;
      if (!(await confirmBox(t(p.mine ? "ct.leave.q" : "ct.remove.q", { name: p.name }), { ok: t(p.mine ? "ct.leave" : "ct.remove") }))) return;
      try { redraw((await api(`/${S.org}/${s.id}/leave`, { method: "POST", body: { pid: p.id }, org: S.org })).session); }
      catch (err) { alertBox(errText(err)); }
    }
  };

  if (await load()) draw();
  return { title };
}
