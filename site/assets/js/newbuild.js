// A tab of the build before a deploy (owner, 2026-12-09: Cartographier's « Données nationales » and « OpenStreetMap » said
// « error loading dynamically imported module …/assets/v/<build>/js/mapper/data/bdtopo.js »): each deploy publishes its code
// under a folder of its own name (tools/front_build.mjs), the folder before goes, and a module the page has not loaded yet
// can no longer be had. A change of page reloads (app.js route_); inside a page — a tool holding work — the failure is
// said as what it is, with a button that keeps the work (the callbacks given to beforeReload) and reloads.
import { t } from "./i18n.js";
import { esc } from "./util.js";

/** The error a module of a build no longer served gives (Chromium, Firefox, Safari; the site's page served in its place). */
export const isModuleGone = (e) => /dynamically imported module|module script|Importing a module|MIME/i.test(String(e?.message || e || ""));

const before = new Set();
/** fn() (may return a promise) runs before the reload: a tool's save. Returns the way to take it back. */
export function beforeReload(fn) { before.add(fn); return () => before.delete(fn); }

let shown = null;
/** The notice, once: « Ozimut has been updated », and the button that saves and reloads. */
export function offerReload() {
  if (shown?.isConnected) return;
  shown = document.createElement("div");
  shown.className = "newbuild";
  shown.setAttribute("role", "alert");
  shown.innerHTML = `<span>${esc(t("app.newBuild.text"))}</span><button type="button" class="btn btn-primary">${esc(t("app.newBuild.reload"))}</button>`;
  const btn = shown.querySelector("button");
  btn.addEventListener("click", async () => {
    btn.disabled = true;
    for (const fn of before) { try { await fn(); } catch (e) { console.warn("before reload", e); } }
    location.reload();
  });
  document.body.appendChild(shown);
}

/** e is a module gone: the notice shown, true (the caller then says nothing else); else false. */
export function moduleGone(e) {
  if (!isModuleGone(e)) return false;
  offerReload();
  return true;
}

// a failure nobody caught (an import in a click's handler…)
window.addEventListener("unhandledrejection", (ev) => { if (isModuleGone(ev.reason)) offerReload(); });
