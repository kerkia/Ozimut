// « Mon club › Photos » (docs/sites/design.md « Albums »; drawn by pages/monclub.js: render(panel, org, me)): the club's photo
// albums — the albums as cards, an album's page (its card and settings, the photos to add — many at once, dropped or chosen —,
// each photo's caption, credit, « mineurs » and « autorisation vérifiée », publish, reject, the cover, the order by dragging),
// the photos waiting to be published, the quota. Any member adds photos to an open album; the moderators (manager, webmaster,
// photographer) publish them. Each photo is made here before it is sent (as « Mes cartes » and « Cartes » do): the photo at
// 3 200 px at most, its viewing copy at 2 000 px and its thumbnail at 480 px, re-encoded as JPEG — the camera's EXIF, its
// position among it, never leaves the device. The server: functions/api/clubalbums/[[path]].js. Texts: area clubalbums (ca.*).

import { html, raw, $, $$, fmt, fmtDate } from "../util.js";
import { t, tn, loadArea } from "../i18n.js";
import { confirmBox, alertBox } from "../askbox.js";
import { replaceQuery } from "../app.js";
import { bar, setBar } from "../waitbar.js";

const MAIN = 3200, VIEW = 2000, THUMB = 480, PARALLEL = 2;
const ACCEPT = "image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic";

async function api(path, { method = "GET", body, bytes, headers = {} } = {}) {
  const r = await fetch(`api/clubalbums/${path}`, { method, credentials: "same-origin", cache: "no-store",
    headers: bytes ? { "Content-Type": bytes.type || "image/jpeg", ...headers } : body ? { "Content-Type": "application/json" } : {},
    body: bytes || (body ? JSON.stringify(body) : undefined) });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401) window.dispatchEvent(new Event("cnx:unauthorised"));
  if (!r.ok) throw Object.assign(new Error(j.error || String(r.status)), { code: j.error || String(r.status), status: r.status, data: j });
  return j;
}
const errText = (e) => { const k = `ca.err.${String(e?.code || e?.message || "").replace(/\s+/g, "_")}`; return t(k) !== k ? t(k) : t("ca.err.other"); };
const mb = (n) => t("ca.mb", { n: fmt((n || 0) / 1048576, n > 100 * 1048576 ? 0 : 1) });
const queryOf = () => Object.fromEntries(new URLSearchParams(location.hash.split("?")[1] || ""));
const img = (org, a, sha, v = "thumb") => `api/clubalbums/${org}/${a}/photos/${sha}${v ? "/" + v : ""}`;

function css() {
  if (document.getElementById("clubalbums-css")) return;
  const l = document.createElement("link");
  l.id = "clubalbums-css"; l.rel = "stylesheet"; l.href = new URL("../../clubalbums.css", import.meta.url).href;
  document.head.append(l);
}

// ---- the photo made in the browser ------------------------------------------------------------------------------------------
const toBlob = (c, type, q) => new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("encode"))), type, q));
async function bitmapOf(file) {
  try { return await createImageBitmap(file, { imageOrientation: "from-image" }); }
  catch (e) {
    const u = URL.createObjectURL(file);
    try { const i = new Image(); i.decoding = "async"; i.src = u; await i.decode(); return i; }
    finally { setTimeout(() => URL.revokeObjectURL(u), 1000); }
  }
}
function scaled(src, max) {
  const w = src.width, h = src.height, k = Math.min(1, max / Math.max(w, h));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
  const g = c.getContext("2d");
  g.imageSmoothingQuality = "high";
  g.drawImage(src, 0, 0, c.width, c.height);
  return c;
}
/** { main, view (null when the photo is no larger than a viewing copy), thumb, w, h } — JPEG, no EXIF. */
export async function prepare(file) {
  const bmp = await bitmapOf(file);
  const m = scaled(bmp, MAIN);
  const out = { w: m.width, h: m.height, main: await toBlob(m, "image/jpeg", 0.88) };
  out.view = Math.max(m.width, m.height) > VIEW ? await toBlob(scaled(m, VIEW), "image/jpeg", 0.85) : null;
  out.thumb = await toBlob(scaled(m, THUMB), "image/jpeg", 0.8);
  if (bmp.close) bmp.close();
  return out;
}

// ---- the library ------------------------------------------------------------------------------------------------------------
export async function render(panel, org, me) {
  await loadArea("clubalbums");
  css();
  panel.innerHTML = html`<div class="boot"><div class="spinner"></div></div>`;
  let L;
  try { L = await api(`${org.id}`); }
  catch (e) { panel.innerHTML = html`<div class="notice">${e.status === 503 ? t("ca.notReady") : e.status === 403 ? t("ca.notMember") : errText(e)}</div>`; return; }
  const q = queryOf();
  const home = () => { replaceQuery({ ...queryOf(), alb: null, vue: null }); render(panel, org, me); };
  if (q.alb && L.albums.some((a) => a.id === q.alb)) return albumPage(panel, org, me, q.alb, L, home);
  if (q.vue === "attente" && L.may.manage) return queue(panel, org, me, L, home);
  const mod = L.may.manage;
  panel.innerHTML = html`<section class="card"><div class="card-head"><div><h2>${t("ca.title")}</h2><div class="hint">${t(mod ? "ca.hint.mod" : "ca.hint")}</div></div>
      <div class="row" style="gap:6px">${mod && L.pending ? html`<button type="button" class="btn btn-sm" id="ca-queue">${tn("ca.queue.btn", L.pending)}</button>` : ""}
      ${mod ? html`<button type="button" class="btn btn-sm btn-primary" id="ca-new">${t("ca.new")}</button>` : ""}</div></div>
    <div class="card-body stack" style="gap:10px">
      ${L.quota ? quotaBar(L.quota) : ""}
      <div id="ca-form"></div>
      ${L.albums.length ? html`<div class="ca-grid">${L.albums.map((a) => albumCard(org, a, mod))}</div>`
        : html`<div class="empty">${t(mod ? "ca.none.mod" : "ca.none")}</div>`}</div></section>`;
  $$("[data-alb]", panel).forEach((b) => b.addEventListener("click", () => { replaceQuery({ ...queryOf(), alb: b.dataset.alb }); albumPage(panel, org, me, b.dataset.alb, L, home); }));
  $("#ca-queue", panel)?.addEventListener("click", () => { replaceQuery({ ...queryOf(), vue: "attente" }); queue(panel, org, me, L, home); });
  $("#ca-new", panel)?.addEventListener("click", () => albumForm($("#ca-form", panel), org, null, async (a) => {
    replaceQuery({ ...queryOf(), alb: a.id }); render(panel, org, me);
  }));
}
const quotaBar = (Q) => html`<div class="ca-quota"><progress max="${Q.limit}" value="${Q.used}"></progress><span class="muted">${t("ca.quota", { used: mb(Q.used), limit: mb(Q.limit) })}</span></div>`;
const visTag = (a) => html`<span class="tag ca-vis-${a.visibility}">${t(`ca.vis.${a.visibility}`)}</span>`;
const stateTag = (a) => (a.state === "closed" ? html`<span class="tag ca-closed">${t("ca.state.closed")}</span>` : html`<span class="tag ca-open">${t("ca.state.open")}</span>`);
function albumCard(org, a, mod) {
  const cover = a.appCover || a.cover;
  return html`<button type="button" class="ca-card" data-alb="${a.id}">
    <span class="ca-cover">${cover ? html`<img loading="lazy" alt="" src="${img(org.id, a.id, cover)}" onerror="this.remove()">` : ""}</span>
    <b>${a.title}</b><span class="muted">${a.date ? fmtDate(a.date) : ""}${a.place ? ` · ${a.place}` : ""}</span>
    <span class="ca-tags">${visTag(a)}${stateTag(a)}<span class="tag">${tn("ca.n.published", a.published)}</span>
      ${mod && a.pending ? html`<span class="tag ca-pending">${tn("ca.n.pending", a.pending)}</span>` : ""}</span></button>`;
}

// ---- an album's card: new, or changed --------------------------------------------------------------------------------------
async function albumForm(box, org, a, done) {
  let events = [];
  try { events = (await api(`${org.id}/events`)).events || []; } catch (e) { events = []; }
  const ev = a?.event || null;
  box.innerHTML = html`<form class="ca-form stack" style="gap:8px">
    <h3>${t(a ? "ca.edit" : "ca.new")}</h3>
    <div class="ca-fields">
      <label class="field ca-wide"><span>${t("ca.f.title")}</span><input name="title" required maxlength="120" value="${a?.title || ""}"></label>
      <label class="field"><span>${t("ca.f.date")}</span><input type="date" name="date" required value="${a?.date || new Date().toISOString().slice(0, 10)}"></label>
      <label class="field"><span>${t("ca.f.place")}</span><input name="place" maxlength="120" value="${a?.place || ""}"></label>
      <label class="field"><span>${t("ca.f.event")}</span><select name="event"><option value="">${t("ca.f.event.none")}</option>
        ${events.map((e) => html`<option value="${e.id}" ${ev?.kind === "event" && String(ev.id) === e.id ? raw("selected") : ""}>${e.date ? fmtDate(e.date) + " · " : ""}${e.name}</option>`)}</select></label>
      <label class="field"><span>${t("ca.f.race")}</span><input name="race" maxlength="40" value="${ev?.kind === "race" ? ev.key : ""}" title="${t("ca.f.race.hint")}"></label>
      <label class="field"><span>${t("ca.f.visibility")}</span><select name="visibility">
        ${["members", "public"].map((v) => html`<option value="${v}" ${(a?.visibility || "members") === v ? raw("selected") : ""}>${t(`ca.vis.${v}.long`)}</option>`)}</select></label>
      <label class="field"><span>${t("ca.f.state")}</span><select name="state">
        ${["open", "closed"].map((v) => html`<option value="${v}" ${(a?.state || "open") === v ? raw("selected") : ""}>${t(`ca.state.${v}.long`)}</option>`)}</select></label>
      <label class="field ca-wide"><span>${t("ca.f.text")}</span><textarea name="text" rows="3" maxlength="1200">${a?.text || ""}</textarea></label>
    </div>
    <p class="hint">${t("ca.f.publicHint")}</p>
    <div class="row" style="gap:6px"><button class="btn btn-primary" type="submit">${t(a ? "ca.save" : "ca.create")}</button>
      <button class="btn" type="button" data-cancel>${t("ca.cancel")}</button><span class="ca-msg muted" aria-live="polite"></span></div></form>`;
  const f = $("form", box), msg = $(".ca-msg", box);
  $("[data-cancel]", box).addEventListener("click", () => { box.innerHTML = ""; });
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(f));
    const evName = (events.find((x) => x.id === d.event) || {}).name || "";
    const body = { title: d.title, date: d.date, place: d.place, text: d.text, visibility: d.visibility, state: d.state,
      event: d.event ? { kind: "event", id: d.event, name: evName } : d.race ? { kind: "race", key: d.race.trim() } : null };
    msg.textContent = t("ca.saving");
    try {
      const r = await api(a ? `${org.id}/${a.id}` : `${org.id}`, { method: a ? "PUT" : "POST", body });
      box.innerHTML = "";
      done(r.album);
    } catch (er) { msg.textContent = errText(er); }
  });
  $("input[name=title]", box).focus();
}

// ---- an album ---------------------------------------------------------------------------------------------------------------
async function albumPage(panel, org, me, id, L, back) {
  panel.innerHTML = html`<div class="boot"><div class="spinner"></div></div>`;
  let A;
  try { A = await api(`${org.id}/${id}`); } catch (e) { panel.innerHTML = html`<div class="notice">${errText(e)}</div>`; return; }
  const mod = A.may.manage;
  const st = { sel: null, album: A.album };
  const draw = () => {
    const a = st.album;
    const canAdd = a.state === "open" || mod;
    const evText = a.event ? (a.event.name || a.event.key || "") : "";
    panel.innerHTML = html`<section class="card ca-album"><div class="card-head"><div>
        <button type="button" class="btn btn-sm ca-back" data-back>${t("ca.back")}</button>
        <h2>${a.title}</h2><div class="hint">${[a.date ? fmtDate(a.date) : "", a.place, evText].filter(Boolean).join(" · ")}</div>
        <div class="ca-tags">${visTag(a)}${stateTag(a)}<span class="tag">${tn("ca.n.published", a.counts.published)}</span>
          ${mod && a.counts.pending ? html`<span class="tag ca-pending">${tn("ca.n.pending", a.counts.pending)}</span>` : ""}
          ${mod && a.counts.held ? html`<span class="tag ca-held" title="${t("ca.held.hint")}">${tn("ca.n.held", a.counts.held)}</span>` : ""}</div></div>
        ${mod ? html`<div class="row" style="gap:6px"><button type="button" class="btn btn-sm" data-edit>${t("ca.edit")}</button>
          <button type="button" class="btn btn-sm" data-state>${t(a.state === "open" ? "ca.close" : "ca.reopen")}</button>
          <button type="button" class="btn btn-sm btn-danger" data-del>${t("ca.delete")}</button></div>` : ""}</div>
      <div class="card-body stack" style="gap:12px">
        ${a.text ? html`<p>${a.text}</p>` : ""}
        <div id="ca-form"></div>
        ${mod ? html`<p class="hint ca-siteid">${t("ca.siteId")} <code>${a.id}</code> <button type="button" class="btn btn-sm" data-copyid>${t("ca.copy")}</button>
          ${a.visibility === "members" ? html`<br>${t("ca.siteMembers")}` : ""}</p>` : ""}
        ${canAdd ? dropZone(mod, a) : html`<div class="notice info">${t("ca.closedNote")}</div>`}
        <div id="ca-up"></div>
        ${a.photos.length ? html`<div class="ca-photos" id="ca-photos">${a.photos.map((p) => tile(org, a, p, mod, st.sel === p.sha))}</div>
          ${mod && a.photos.length > 1 ? html`<p class="hint">${t("ca.orderHint")}</p>` : ""}`
          : html`<div class="empty">${t("ca.noPhoto")}</div>`}
        <div id="ca-side"></div></div></section>`;
    bind();
  };
  const refresh = async () => { try { st.album = (await api(`${org.id}/${id}`)).album; } catch (e) { /* keep */ } draw(); };
  const bind = () => {
    const a = st.album;
    $("[data-back]", panel).addEventListener("click", back);
    $("[data-edit]", panel)?.addEventListener("click", () => albumForm($("#ca-form", panel), org, a, (n) => { st.album = n; draw(); }));
    $("[data-state]", panel)?.addEventListener("click", async () => {
      try { st.album = (await api(`${org.id}/${id}`, { method: "PUT", body: { state: a.state === "open" ? "closed" : "open" } })).album; draw(); }
      catch (e) { alertBox(errText(e)); }
    });
    $("[data-del]", panel)?.addEventListener("click", async () => {
      if (!(await confirmBox(t("ca.delete.confirm", { title: a.title, n: a.photos.length }), { ok: t("ca.delete") }))) return;
      try { await api(`${org.id}/${id}`, { method: "DELETE" }); back(); } catch (e) { alertBox(errText(e)); }
    });
    $("[data-copyid]", panel)?.addEventListener("click", () => navigator.clipboard?.writeText(a.id).catch(() => {}));
    bindDrop(panel, (files, opts) => upload(org, a, files, opts, () => $("#ca-up", panel), refresh));
    $$("[data-ph]", panel).forEach((el) => el.addEventListener("click", () => { st.sel = el.dataset.ph; $$("[data-ph]", panel).forEach((x) => x.classList.toggle("on", x === el)); side(); }));
    if (mod) dragOrder($("#ca-photos", panel), async (order) => {
      try { st.album = (await api(`${org.id}/${id}`, { method: "PUT", body: { order } })).album; } catch (e) { alertBox(errText(e)); draw(); }
    });
    if (st.sel) side();
  };
  // the chosen photo's settings, beside the grid
  const side = () => {
    const a = st.album, p = a.photos.find((x) => x.sha === st.sel), box = $("#ca-side", panel);
    if (!p) { box.innerHTML = ""; return; }
    const canEdit = mod || (p.mine && p.status === "pending");
    box.innerHTML = html`<div class="ca-edit card"><div class="ca-edit-pic"><img alt="" src="${img(org.id, a.id, p.sha, "view")}"></div>
      <div class="stack" style="gap:8px">
        <div class="ca-tags">${p.status === "pending" ? html`<span class="tag ca-pending">${t("ca.st.pending")}</span>` : html`<span class="tag ca-ok">${t("ca.st.published")}</span>`}
          ${a.cover === p.sha ? html`<span class="tag">${t("ca.isCover")}</span>` : ""}
          ${p.minors && !p.consent ? html`<span class="tag ca-held">${t("ca.held")}</span>` : ""}</div>
        <p class="muted">${t("ca.by", { who: p.former ? t("ca.former") : p.byName || "—", when: fmtDate(String(p.at).slice(0, 10)) })}${p.w ? ` · ${p.w} × ${p.h}` : ""}</p>
        <label class="field"><span>${t("ca.f.caption")}</span><input data-k="caption" maxlength="300" value="${p.caption || ""}" ${canEdit ? "" : raw("disabled")}></label>
        <label class="field"><span>${t("ca.f.credit")}</span><input data-k="credit" maxlength="80" value="${p.credit || ""}" ${canEdit ? "" : raw("disabled")}></label>
        <label class="check"><input type="checkbox" data-k="minors" ${p.minors ? raw("checked") : ""} ${canEdit ? "" : raw("disabled")}> ${t("ca.f.minors")}</label>
        ${mod ? html`<label class="check"><input type="checkbox" data-k="consent" ${p.consent ? raw("checked") : ""} ${p.minors ? "" : raw("disabled")}> ${t("ca.f.consent")}</label>
          <p class="hint">${t("ca.f.consent.hint")}</p>` : p.minors ? html`<p class="hint">${t("ca.f.minors.hint")}</p>` : ""}
        <div class="row" style="gap:6px;flex-wrap:wrap">
          ${canEdit ? html`<button type="button" class="btn btn-sm${mod && p.status === "pending" ? "" : " btn-primary"}" data-act="save">${t("ca.save")}</button>` : ""}
          ${mod && p.status === "pending" ? html`<button type="button" class="btn btn-sm btn-primary" data-act="publish">${t("ca.publish")}</button>` : ""}
          ${mod && p.status === "published" ? html`<button type="button" class="btn btn-sm" data-act="unpublish">${t("ca.unpublish")}</button>` : ""}
          ${mod && a.cover !== p.sha && p.status === "published" ? html`<button type="button" class="btn btn-sm" data-act="cover">${t("ca.cover")}</button>` : ""}
          ${mod && p.status === "pending" ? html`<button type="button" class="btn btn-sm btn-danger" data-act="reject">${t("ca.reject")}</button>` : ""}
          ${mod && p.status === "published" || (!mod && p.mine && p.status === "pending") ? html`<button type="button" class="btn btn-sm btn-danger" data-act="delete">${t("ca.del")}</button>` : ""}
          <a class="btn btn-sm" href="${img(org.id, a.id, p.sha, "")}" download="photo-${p.sha.slice(0, 8)}.jpg">${t("ca.download")}</a>
          <span class="ca-msg muted" aria-live="polite"></span></div></div></div>`;
    const msg = $(".ca-msg", box);
    const val = (k) => { const el = $(`[data-k=${k}]`, box); return el ? (el.type === "checkbox" ? el.checked : el.value) : undefined; };
    $$("[data-act]", box).forEach((b) => b.addEventListener("click", async () => {
      const act = b.dataset.act;
      try {
        msg.textContent = t("ca.saving");
        if (act === "save") await api(`${org.id}/${a.id}/photos/${p.sha}`, { method: "PUT", body: { caption: val("caption"), credit: val("credit"), minors: val("minors"), ...(mod ? { consent: val("consent") } : {}) } });
        else if (act === "publish" || act === "unpublish") {
          if (act === "publish" && val("minors") && !val("consent") && !(await confirmBox(t("ca.publish.held"), { ok: t("ca.publish") }))) { msg.textContent = ""; return; }
          await api(`${org.id}/${a.id}/photos/${p.sha}`, { method: "PUT", body: { caption: val("caption"), credit: val("credit"), minors: val("minors"), consent: val("consent"), status: act === "publish" ? "published" : "pending" } });
        } else if (act === "cover") await api(`${org.id}/${a.id}`, { method: "PUT", body: { cover: p.sha } });
        else if (act === "reject" || act === "delete") {
          if (!(await confirmBox(t(act === "reject" ? "ca.reject.confirm" : "ca.del.confirm"), { ok: t(act === "reject" ? "ca.reject" : "ca.del") }))) { msg.textContent = ""; return; }
          await api(`${org.id}/${a.id}/photos/${p.sha}`, { method: "DELETE" });
          st.sel = null;
        }
        await refresh();
      } catch (e) { msg.textContent = errText(e); }
    }));
  };
  draw();
}

function tile(org, a, p, mod, on) {
  const badges = [p.status === "pending" ? html`<span class="ca-b ca-b-wait" title="${t("ca.st.pending")}">${t("ca.st.pending.short")}</span>` : "",
    p.minors && !p.consent ? html`<span class="ca-b ca-b-held" title="${t("ca.held.hint")}">${t("ca.held.short")}</span>` : "",
    a.cover === p.sha ? html`<span class="ca-b" title="${t("ca.isCover")}">★</span>` : ""];
  return html`<button type="button" class="ca-ph${on ? " on" : ""}" data-ph="${p.sha}" ${mod ? raw('draggable="true"') : ""} title="${p.caption || ""}">
    <img loading="lazy" alt="${p.caption || ""}" src="${img(org.id, a.id, p.sha)}"><span class="ca-bs">${badges}</span></button>`;
}

// ---- adding photos ----------------------------------------------------------------------------------------------------------
function dropZone(mod, a) {
  return html`<div class="ca-drop" data-drop tabindex="0">
    <p><b>${t("ca.drop")}</b> ${t("ca.drop.or")} <label class="btn btn-sm btn-primary">${t("ca.choose")}<input type="file" multiple accept="${ACCEPT}" hidden data-files></label></p>
    <p class="hint">${t(mod ? "ca.drop.mod" : "ca.drop.member")}</p>
    <div class="ca-drop-opts"><label class="field"><span>${t("ca.f.credit")}</span><input data-credit maxlength="80" placeholder="${t("ca.f.credit.ph")}"></label>
      <label class="check"><input type="checkbox" data-minors> ${t("ca.f.minorsAll")}</label></div></div>`;
}
function bindDrop(root, go) {
  const z = $("[data-drop]", root);
  if (!z) return;
  const opts = () => ({ credit: $("[data-credit]", z).value.trim(), minors: $("[data-minors]", z).checked });
  const take = (list) => { const files = [...list].filter((f) => /^image\//.test(f.type) || /\.(jpe?g|png|webp|heic|heif)$/i.test(f.name)); if (files.length) go(files, opts()); };
  $("[data-files]", z).addEventListener("change", (e) => { take(e.target.files); e.target.value = ""; });
  z.addEventListener("dragover", (e) => { e.preventDefault(); z.classList.add("over"); });
  z.addEventListener("dragleave", () => z.classList.remove("over"));
  z.addEventListener("drop", (e) => { e.preventDefault(); z.classList.remove("over"); take(e.dataTransfer.files); });
}
/** The files sent, PARALLEL at a time: each made here, then the photo, its viewing copy and its thumbnail sent. */
async function upload(org, a, files, opts, boxOf, after) {
  const box = boxOf();
  const rows = files.map((f, i) => ({ f, i, state: "wait", err: "" }));
  box.innerHTML = html`<div class="ca-up card"><div class="ca-up-head"><b>${tn("ca.up.title", files.length)}</b> ${raw(bar(0, "ca-up-bar"))}<span class="muted" data-sum></span></div>
    <ul class="ca-up-list">${rows.map((r) => html`<li data-i="${r.i}"><span class="ca-up-name">${r.f.name}</span><span class="muted" data-st>${t("ca.up.wait")}</span></li>`)}</ul></div>`;
  const total = files.length;
  let done = 0, failed = 0, dup = 0;
  const mark = (r, txt, cls = "") => { const li = $(`li[data-i="${r.i}"]`, box); if (li) { $("[data-st]", li).textContent = txt; li.className = cls; } };
  const one = async (r) => {
    try {
      mark(r, t("ca.up.making"));
      const p = await prepare(r.f);
      mark(r, t("ca.up.sending"));
      const headers = { "X-Width": String(p.w), "X-Height": String(p.h), "X-Credit": encodeURIComponent(opts.credit || ""), ...(opts.minors ? { "X-Minors": "1" } : {}) };
      let sha;
      try { sha = (await api(`${org.id}/${a.id}/photos`, { method: "POST", bytes: p.main, headers })).photo.sha; }
      catch (e) { if (e.code === "already") { dup++; mark(r, t("ca.up.already"), "dup"); return; } throw e; }
      if (p.view) await api(`${org.id}/${a.id}/photos/${sha}/view`, { method: "PUT", bytes: p.view }).catch(() => null);
      await api(`${org.id}/${a.id}/photos/${sha}/thumb`, { method: "PUT", bytes: p.thumb }).catch(() => null);
      mark(r, t("ca.up.done"), "ok");
    } catch (e) { failed++; mark(r, errText(e), "bad"); if (e.code === "quota") rows.forEach((x) => { if (x.state === "wait") x.state = "skip"; }); }
    finally { done++; setBar($(".ca-up-bar", box), done / total); $("[data-sum]", box).textContent = t("ca.up.sum", { done, total }); }
  };
  const queue = rows.slice();
  await Promise.all(Array.from({ length: Math.min(PARALLEL, total) }, async () => {
    while (queue.length) { const r = queue.shift(); if (r.state === "skip") { done++; mark(r, t("ca.err.quota"), "bad"); continue; } r.state = "run"; await one(r); }
  }));
  $("[data-sum]", box).textContent = failed ? t("ca.up.failed", { n: failed }) : dup ? t("ca.up.dups", { n: dup }) : t("ca.up.allDone");
  // the album is drawn again with its new photos; the list and its outcome stay above them
  const keep = box.innerHTML;
  await after();
  const nbox = boxOf();
  if (nbox) nbox.innerHTML = keep;
}

// ---- the order, by dragging ------------------------------------------------------------------------------------------------
function dragOrder(grid, save) {
  if (!grid) return;
  let dragged = null;
  grid.addEventListener("dragstart", (e) => { dragged = e.target.closest("[data-ph]"); if (dragged) { dragged.classList.add("drag"); e.dataTransfer.effectAllowed = "move"; } });
  grid.addEventListener("dragend", () => { dragged?.classList.remove("drag"); dragged = null; });
  grid.addEventListener("dragover", (e) => {
    if (!dragged) return;
    e.preventDefault();
    const over = e.target.closest("[data-ph]");
    if (!over || over === dragged) return;
    const r = over.getBoundingClientRect();
    over.parentNode.insertBefore(dragged, e.clientX > r.left + r.width / 2 ? over.nextSibling : over);
  });
  grid.addEventListener("drop", (e) => { if (!dragged) return; e.preventDefault(); save($$("[data-ph]", grid).map((x) => x.dataset.ph)); });
}

// ---- the photos waiting ----------------------------------------------------------------------------------------------------
async function queue(panel, org, me, L, back) {
  panel.innerHTML = html`<div class="boot"><div class="spinner"></div></div>`;
  let Q;
  try { Q = await api(`${org.id}/pending`); } catch (e) { panel.innerHTML = html`<div class="notice">${errText(e)}</div>`; return; }
  const draw = () => {
    panel.innerHTML = html`<section class="card"><div class="card-head"><div><button type="button" class="btn btn-sm ca-back" data-back>${t("ca.back")}</button>
      <h2>${t("ca.queue")}</h2><div class="hint">${t("ca.queue.hint")}</div></div></div>
      <div class="card-body">${Q.photos.length ? html`<div class="ca-queue">${Q.photos.map((x) => html`<div class="ca-q" data-q="${x.album}/${x.photo.sha}">
          <img loading="lazy" alt="" src="${img(org.id, x.album, x.photo.sha)}">
          <div class="stack" style="gap:4px"><b>${x.title}</b><span class="muted">${t("ca.by", { who: x.photo.byName || "—", when: fmtDate(String(x.photo.at).slice(0, 10)) })}</span>
            ${x.photo.caption ? html`<span>${x.photo.caption}</span>` : ""}
            ${x.photo.minors ? html`<label class="check"><input type="checkbox" data-consent> ${t("ca.f.consent")}</label>` : ""}
            <div class="row" style="gap:6px"><button type="button" class="btn btn-sm btn-primary" data-ok>${t("ca.publish")}</button>
              <button type="button" class="btn btn-sm btn-danger" data-no>${t("ca.reject")}</button><span class="ca-msg muted"></span></div></div></div>`)}</div>`
        : html`<div class="empty">${t("ca.queue.none")}</div>`}</div></section>`;
    $("[data-back]", panel).addEventListener("click", back);
    $$("[data-q]", panel).forEach((row) => {
      const [aid, sha] = row.dataset.q.split("/");
      const msg = $(".ca-msg", row);
      const gone = () => { Q.photos = Q.photos.filter((x) => !(x.album === aid && x.photo.sha === sha)); draw(); };
      $("[data-ok]", row).addEventListener("click", async () => {
        const c = $("[data-consent]", row);
        if (c && !c.checked && !(await confirmBox(t("ca.publish.held"), { ok: t("ca.publish") }))) return;
        try { await api(`${org.id}/${aid}/photos/${sha}`, { method: "PUT", body: { status: "published", ...(c ? { consent: c.checked } : {}) } }); gone(); }
        catch (e) { msg.textContent = errText(e); }
      });
      $("[data-no]", row).addEventListener("click", async () => {
        if (!(await confirmBox(t("ca.reject.confirm"), { ok: t("ca.reject") }))) return;
        try { await api(`${org.id}/${aid}/photos/${sha}`, { method: "DELETE" }); gone(); } catch (e) { msg.textContent = errText(e); }
      });
    });
  };
  draw();
}
