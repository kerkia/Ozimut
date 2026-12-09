// Orga › an event › « Chrono » (owner, 2026-11-17; every event team's since 2026-12-09, an alpha): Ozimut's race timing, in the event's
// tab. Chrono itself is free software with a repository of its own (github.com/kerkia/Chronoz, MPL 2.0); the site
// carries a copy of it, site/assets/js/chrono/ (tools/chrono_sync.mjs — never edited here), with its own texts, helpers
// and stylesheet. This page is the site's side: it loads that copy for the event shown and stops it when the tab is left.
// Chrono takes its language from the page (<html lang>, which i18n.js sets) and its colours from the site's tokens.

import { html } from "../util.js";
import { t, tn, locale } from "../i18n.js";
import * as auth from "../auth.js";
import * as offers from "../offers.js";

let running = null;

function style() {
  if (document.getElementById("chrono-css")) return Promise.resolve();
  return new Promise((ok) => {
    const l = document.createElement("link");
    l.id = "chrono-css"; l.rel = "stylesheet"; l.href = new URL("../chrono/css/chrono.css", import.meta.url).href;
    l.onload = l.onerror = ok;
    document.head.append(l);
  });
}

/** « Lancer Chronoz » (owner, 2026-12-05): the desktop app opened on this event by its chronoz:// link — the event's
 *  description and the key that lets the app copy the race with Ozimut (api/chrono …/token), so that it starts on the
 *  event as the tab holds it. A browser says nothing when no app takes the link: a line then says what to do. */
async function launch(panel, event, ct) {
  const note = panel.querySelector("#chrono-app-note"), ev = `e${event.id}`;
  let token = "";
  try {
    const r = await fetch(`/api/chrono/${encodeURIComponent(ev)}/token`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    if (r.ok) token = (await r.json()).token || "";
  } catch (e) { /* the app opens the event without its copy on Ozimut */ }
  const seed = { name: event.name || "", date: event.date || "", country: event.country || "", type: event.type || "", form: event.form || "",
    club: event.club || "", place: event.place || "", race: event.race || null };
  const b64 = btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(seed)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const q = new URLSearchParams({ ev, base: location.origin, seed: b64, ...(token ? { token } : {}) });
  let left = false;
  const away = () => { left = true; };
  window.addEventListener("blur", away, { once: true });
  location.href = `chronoz://open?${q}`;
  note.hidden = false; note.textContent = ct("chr.app.launching");
  setTimeout(() => { window.removeEventListener("blur", away); if (!left) note.textContent = ct("chr.app.launchNone"); else note.hidden = true; }, 3000);
}

/** `event`: the Orga event `{ id, name, date, country, type, club, race, place }`; `opened`: what its club's plan opens (the
 *  events API's answer) — the line about timing a competition is offers.js's (docs/billing/design.md, chronoCompetition). */
export async function render(panel, { event, opened = null }) {
  // Chrono's own texts (its catalogues, in the page's language)
  const [{ t: ct }] = await Promise.all([import("../chrono/lib/i18n.js"), style()]);
  if (running) { try { await running.stop(); } catch (e) { /* gone */ } running = null; }
  const me = auth.session();
  if (!me) { panel.innerHTML = html`<p class="note">${ct("chr.adminOnly")}</p>`.toString(); return; }
  panel.innerHTML = html`${offers.eventNote({ ...event, opened }, { kind: event.kind, form: event.form })}<p class="chr-beta">${ct("chr.beta")} <button type="button" class="btn btn-sm btn-primary" id="chrono-app-run">${ct("chr.app.launch")}</button> <button type="button" class="btn btn-sm" id="chrono-app-dl">${ct("chr.app.get")}</button></p><p class="chr-dim" id="chrono-app-note" hidden></p><div id="chrono-courses" class="chr-dim" hidden></div><div id="chrono-root" class="chr-in-tab"></div>`.toString();
  courses(panel, event).catch(() => {});
  panel.querySelector("#chrono-app-dl").addEventListener("click", async () => (await import("../chrono/ui/prepare.js")).appDialog());
  panel.querySelector("#chrono-app-run").addEventListener("click", () => launch(panel, event, ct));
  const root = panel.querySelector("#chrono-root");
  const { mountChrono } = await import("../chrono/ui/app.js");
  // the event's id in Chrono is the Orga event's: every member's browser opens the same log
  const mine = await mountChrono(root, { ev: `e${event.id}`, seed: event, session: true, user: me.name || me.nom || "" });
  running = mine;
  // the tab left (another tab, another page): the readers are released and the last operations written
  const watch = new MutationObserver(() => { if (!root.isConnected) { watch.disconnect(); if (running === mine) running = null; mine.stop(); } });
  watch.observe(document.getElementById("main") || document.body, { childList: true, subtree: true });
}

/** The courses the event's course settings handed over for the timing (owner, 2026-12-09; Compoz, functions/_lib/handover.js):
 *  written into this log by themselves once released; said here, and written again on demand. */
async function courses(panel, event) {
  const box = panel.querySelector("#chrono-courses");
  const url = `/api/chrono/${encodeURIComponent(`e${event.id}`)}/courses`;
  const r = await fetch(url, { credentials: "same-origin" });
  const list = r.ok ? (await r.json()).settings || [] : [];
  const when = (iso) => new Date(iso).toLocaleString(locale(), { dateStyle: "medium", timeStyle: "short" });
  const shown = list.filter((x) => x.released);
  if (!shown.length) { if (list.length) { box.hidden = false; box.textContent = t("mg.tr.chronoNone"); } return; }
  box.hidden = false;
  box.innerHTML = html`${shown.map((x) => html`<p>${tn("mg.tr.chronoFrom", x.courses, { title: x.title })} ${x.pushedAt ? t("mg.tr.chronoAt", { at: when(x.pushedAt) }) : ""}</p>`)}
    <button type="button" class="btn btn-sm" id="chrono-courses-go">${t("mg.tr.chronoAgain")}</button>`.toString();
  box.querySelector("#chrono-courses-go").addEventListener("click", async (e) => {
    e.target.disabled = true;
    await fetch(url, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: "{}" }).catch(() => null);
    courses(panel, event).catch(() => {});
  });
}
