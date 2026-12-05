// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not
// distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.

// Chrono outside Ozimut's pages: the page the desktop app's hub serves — to its own window, to the arena's other computers
// and to phones. It lists the hub's events, opens one (or makes one), and runs the same window as the Orga tab, linked to
// the hub that served it. `?ev=<id>` opens an event at once, `?role=start|desk|finish|speaker|referee` keeps to that post,
// `?k=<token>` is the hub's key for another computer, `?oz=` what a chronoz:// link brought (app/main.mjs: the event's
// description and its copy's key on Ozimut, taken once). In the app's own window a card lists the events of the Ozimut
// account the app is linked to (app/ozimut.mjs, through window.chronoApp.oz), when its user links it.

import { t, lang, setLang, LANGS, LANG_NAMES } from "../lib/i18n.js";
import { html } from "./kit.js";
import { newId } from "../log.js";
import { listEvents } from "../store.js";
import { formDialog, field, values } from "./kit.js";
import { mountChrono } from "./app.js";
import { watchFull } from "./fullexit.js";

/** The page's themes, ozimut.com's five (css/base.css); the one in use was set by the page before anything was drawn. */
const THEMES = ["light", "clearing", "forest", "undergrowth", "dark"];
const theme = () => document.documentElement.dataset.theme || "light";

export async function standalone(root) {
  document.title = "Chronoz";
  watchFull();
  const q = new URLSearchParams(location.search), k = q.get("k") || "", role = q.get("role") || "all";
  const hubUrl = location.protocol.startsWith("http") ? `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/hub${k ? `?k=${encodeURIComponent(k)}` : ""}` : "";
  const open = (ev, seed = null, cloud = null) => {
    const keep = Object.fromEntries(q); delete keep.oz;
    history.replaceState(null, "", `?${new URLSearchParams({ ...keep, ev })}`);
    return mountChrono(root, { ev, seed, cloud, hubUrl, role, user: "" });
  };
  if (q.get("ev")) {
    let oz = null;
    try { oz = q.get("oz") ? JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(q.get("oz").replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)))) : null; } catch (e) { oz = null; }
    return open(q.get("ev"), oz?.seed || null, oz?.cloud || null);
  }

  let hub = [], network = [];
  const ask = async () => { try { const r = await fetch(`/hub/info${k ? `?k=${encodeURIComponent(k)}` : ""}`); if (r.ok) { const j = await r.json(); hub = j.events || []; network = j.peers?.network || []; } } catch (e) { /* no hub: this browser's own events */ } };
  await ask();
  const mine = await listEvents().catch(() => []);
  const seen = new Set(), all = [...hub, ...mine].filter((e) => !seen.has(e.ev) && seen.add(e.ev));
  root.innerHTML = html`<div class="chr-home"><h1 class="chr-home-title"><img src="/src/img/favicon.svg" alt="" width="34" height="34"> Chronoz</h1><p class="lede">${t("chr.home.lede")}</p>
    <div class="chr-card" id="chr-oz" hidden></div>
    <div class="chr-card"><h3>${t("chr.home.events")}</h3>${all.length ? html`<div class="chr-picks">${all.map((e) => html`<button type="button" class="chr-pick" data-ev="${e.ev}"><b>${e.name || t("chr.untitled")}</b><span>${e.date || ""}</span></button>`)}</div>`
      : html`<p class="chr-empty">${t("chr.home.none")}</p>`}</div>
    <div class="chr-card"><h3>${t("chr.home.new")}</h3><form id="chr-new" class="chr-grid"><label class="chr-f"><span>${t("chr.ev.name")}</span><input name="name" required></label>
      <label class="chr-f"><span>${t("chr.ev.date")}</span><input name="date" type="date" value="${new Date().toISOString().slice(0, 10)}" required></label>
      <label class="chr-f"><span>${t("chr.ev.rules")}</span><select name="country"><option value="FR">${t("chr.rules.fr")}</option><option value="CA">${t("chr.rules.ca")}</option><option value="">${t("chr.rules.iof")}</option></select></label>
      <button type="submit" class="btn btn-primary">${t("chr.create")}</button></form></div>
    <div class="chr-card" id="chr-network"></div>
    <p class="chr-home-doc"><a href="doc.html" target="_blank" rel="noopener">${t("chr.home.doc")}</a>
      <label>${t("chr.home.theme")} <select id="chr-theme">${THEMES.map((th) => html`<option value="${th}" ${th === theme() ? "selected" : ""}>${t(`chr.theme.${th}`)}</option>`)}</select></label>
      <label>${t("chr.home.lang")} <select id="chr-lang">${LANGS.map((l) => html`<option value="${l}" ${l === lang() ? "selected" : ""}>${LANG_NAMES[l]}</option>`)}</select></label></p></div>`.toString();
  root.querySelector("#chr-theme").addEventListener("change", (e) => { document.documentElement.dataset.theme = e.target.value; try { localStorage.setItem("chronoz.theme", e.target.value); } catch (err) { /* this visit only */ } });
  root.querySelector("#chr-lang").addEventListener("change", (e) => setLang(e.target.value));
  root.querySelectorAll("[data-ev]").forEach((b) => b.addEventListener("click", () => { clearInterval(tick); open(b.dataset.ev); }));
  // the events other computers of the arena hold (their app says so on the network): one is joined with its code, once
  const local = /^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(location.host);
  const drawNet = () => {
    const box = root.querySelector("#chr-network");
    if (!box) return false;
    box.hidden = !local;
    box.innerHTML = html`<h3>${t("chr.home.network")}</h3>${network.length ? html`<div class="chr-picks">${network.map((e) => html`<button type="button" class="chr-pick" data-join="${e.ev}"><b>${e.name || t("chr.untitled")}</b><span>${e.date || ""}</span><span>${t("chr.home.from", { names: e.from.join(", ") })}</span></button>`)}</div>`
      : html`<p class="chr-empty">${t("chr.home.networkNone")}</p>`}<p class="chr-dim">${t("chr.home.networkHint")}</p>`.toString();
    box.querySelectorAll("[data-join]").forEach((b) => b.addEventListener("click", () => join(network.find((e) => e.ev === b.dataset.join))));
    return true;
  };
  async function join(e) {
    if (!e) return;
    const ev = await formDialog({ title: t("chr.home.joinTitle", { name: e.name || t("chr.untitled") }), ok: t("chr.home.join"),
      body: html`<p>${t("chr.home.codeAsk", { from: e.from.join(", ") })}</p>${field(t("chr.lan.code"), html`<input name="code" class="chr-lan-in" maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false" required autofocus>`)}`,
      async onOk(dlg) {
        const code = values(dlg).code.toUpperCase().replace(/[^A-Z0-9]/g, "");
        if (code.length < 4) return false;
        dlg.fail(t("chr.home.joining"));
        const r = await fetch(`/hub/join?${new URLSearchParams({ ev: e.ev, code })}`).then((x) => x.json()).catch(() => ({ result: "unreachable" }));
        if (r.result === "ok") return e.ev;
        dlg.fail(t(r.result === "code" ? "chr.home.codeBad" : "chr.home.unreachable"));
        return false;
      } });
    if (ev) { clearInterval(tick); open(ev); }
  }
  drawNet();
  ozCard(root.querySelector("#chr-oz"), (ev, seed, cloud) => { clearInterval(tick); open(ev, seed, cloud); });
  const tick = setInterval(async () => { if (!root.querySelector("#chr-network")) { clearInterval(tick); return; } const was = JSON.stringify(network); await ask(); if (JSON.stringify(network) !== was) drawNet(); }, 3000);
  root.querySelector("#chr-new").addEventListener("submit", (e) => {
    e.preventDefault();
    clearInterval(tick);
    const f = new FormData(e.target);
    open(newId() + newId().slice(0, 3), { name: String(f.get("name")).trim(), date: f.get("date"), country: f.get("country") || "", type: "individual" });
  });
  return null;
}

/** « Depuis Ozimut »: the app's own window only (window.chronoApp.oz). Unlinked, a button links the app to an account (a code
 *  approved in the browser); linked, the account's events in a list, one opened with its description and its copy's key. */
async function ozCard(box, open) {
  const oz = typeof window !== "undefined" && window.chronoApp?.oz;
  if (!box || !oz) return;
  box.hidden = false;
  const say = (inner) => { box.innerHTML = html`<h3>${t("chr.oz.title")}</h3>${inner}`.toString(); };
  const failed = (err) => html`<p class="chr-dim">${t(err === "admin" ? "chr.adminOnly" : err === "gone" ? "chr.oz.gone" : "chr.oz.offline")}</p>`;
  async function draw() {
    const st = await oz("status");
    if (!st?.linked) {
      say(html`<p class="chr-dim">${t("chr.oz.lede")}</p><button type="button" class="btn btn-primary" id="chr-oz-link">${t("chr.oz.link")}</button>`);
      box.querySelector("#chr-oz-link").addEventListener("click", link);
      return;
    }
    say(html`<p class="chr-dim">${t("chr.oz.loading")}</p>`);
    const r = await oz("events");
    if (r?.error === "login") return draw();
    const foot = html`<p class="chr-dim chr-oz-foot">${t("chr.oz.as", { name: r?.name || st.name || "?" })} <button type="button" class="btn btn-sm" id="chr-oz-again">${t("chr.oz.refresh")}</button> <button type="button" class="btn btn-sm" id="chr-oz-out">${t("chr.oz.unlink")}</button></p>`;
    if (r?.error) say(html`${failed(r.error)}${foot}`);
    else if (!r.events.length) say(html`<p class="chr-empty">${t("chr.oz.none")}</p>${foot}`);
    else {
      const today = new Date().toISOString().slice(0, 10), next = r.events.find((e) => e.date >= today) || r.events[0];
      say(html`<div class="chr-grid"><label class="chr-f"><span>${t("chr.oz.event")}</span><select id="chr-oz-ev">${r.events.map((e) => html`<option value="${e.ev}" ${e === next ? "selected" : ""}>${e.date} — ${e.name}${e.club ? ` (${e.club})` : ""}</option>`)}</select></label>
        <button type="button" class="btn btn-primary" id="chr-oz-open">${t("chr.oz.open")}</button></div><p class="chr-dim" id="chr-oz-msg"></p>${foot}`);
      box.querySelector("#chr-oz-open").addEventListener("click", async (ev) => {
        const e = r.events.find((x) => x.ev === box.querySelector("#chr-oz-ev").value);
        if (!e) return;
        ev.target.disabled = true;
        box.querySelector("#chr-oz-msg").textContent = t("chr.oz.opening");
        const k = await oz("open", e.ev);
        if (k?.error === "login") return draw();
        if (k?.error) { ev.target.disabled = false; box.querySelector("#chr-oz-msg").textContent = t(k.error === "admin" ? "chr.adminOnly" : "chr.oz.offline"); return; }
        open(e.ev, { name: e.name, date: e.date, country: e.country, type: e.type, form: e.form, club: e.club, place: e.place, race: e.race }, k.cloud);
      });
    }
    box.querySelector("#chr-oz-again")?.addEventListener("click", draw);
    box.querySelector("#chr-oz-out")?.addEventListener("click", async () => { await oz("unlink"); draw(); });
  }
  async function link() {
    const r = await oz("link");
    if (r?.error) { say(html`${failed(r.error)}<button type="button" class="btn" id="chr-oz-link">${t("chr.oz.link")}</button>`); box.querySelector("#chr-oz-link").addEventListener("click", link); return; }
    say(html`<p>${t("chr.oz.waiting")}</p><p class="chr-oz-code">${r.code.slice(0, 4)} ${r.code.slice(4)}</p><p class="chr-dim">${t("chr.oz.waitHint")}</p>
      <button type="button" class="btn" id="chr-oz-stop">${t("chr.cancel")}</button>`);
    box.querySelector("#chr-oz-stop").addEventListener("click", () => oz("cancel"));
    const w = await oz("wait");
    if (w?.state === "ok") return draw();
    say(html`${failed(w?.error || "gone")}<button type="button" class="btn btn-primary" id="chr-oz-link">${t("chr.oz.link")}</button>`);
    box.querySelector("#chr-oz-link").addEventListener("click", link);
  }
  draw();
}
