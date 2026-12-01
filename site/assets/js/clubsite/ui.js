// Club sites' builder (docs/sites/design.md; pages/clubsite.js): the small pieces every section uses — icons, toasts, dialogs,
// copying, a few formats. The dialogs are drawn in the page (never the browser's confirm/alert: askbox.js says why).

import { html, raw, esc, fmt, dateFormat } from "../util.js";
import { t } from "../i18n.js";

// ---- icons (24 × 24, stroked with currentColor) ----------------------------------------------------------------------------
const P = {
  dash: "M4 13h7V4H4zM13 20h7V11h-7zM13 4v5h7V4zM4 20h7v-5H4z",
  pages: "M7 3.5h7l4 4v13H7zM14 3.5v4h4M4 7v14h10",
  palette: "M12 3.5a8.5 8.5 0 1 0 0 17c1.2 0 1.8-.8 1.8-1.7 0-1.3-1.1-1.6-1.1-2.7 0-.9.7-1.6 1.6-1.6h2.2a3.5 3.5 0 0 0 3.5-3.6C20 6.8 16.4 3.5 12 3.5zM7.5 12h.01M9 8h.01M14.5 7.5h.01",
  news: "M4 5.5h13v13a1.5 1.5 0 0 0 3 0V9h-3M7 9h7M7 12.5h7M7 16h4",
  media: "M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5M15.5 9.5h.01",
  team: "M9 8.5a3.2 3.2 0 1 0 0-.01M3 19.5c.6-3.3 3-5 6-5s5.4 1.7 6 5M15.5 5.6a3 3 0 0 1 0 5.8M17.5 14.7c1.9.6 3.2 2.2 3.5 4.8",
  gear: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.6-2-3.4-2.4 1a7.4 7.4 0 0 0-2.6-1.5L14 2.5h-4l-.4 2.5A7.4 7.4 0 0 0 7 6.5l-2.4-1-2 3.4 2 1.6a7.6 7.6 0 0 0 0 3l-2 1.6 2 3.4 2.4-1a7.4 7.4 0 0 0 2.6 1.5l.4 2.5h4l.4-2.5a7.4 7.4 0 0 0 2.6-1.5l2.4 1 2-3.4z",
  publish: "M12 15V4M7.5 8.5 12 4l4.5 4.5M4.5 15v4.5h15V15",
  wand: "M4 20 14 10M14.5 4.5v2M18.5 8.5h2M17.3 5.7l1.4-1.4M11 6.5l1 1M16.5 13l1 1",
  ext: "M14 4.5h5.5V10M19.5 4.5 11 13M17.5 14v4.5a1.5 1.5 0 0 1-1.5 1.5H6a1.5 1.5 0 0 1-1.5-1.5V8A1.5 1.5 0 0 1 6 6.5h4.5",
  grip: "M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01",
  up: "M12 19V5M6 11l6-6 6 6", down: "M12 5v14M6 13l6 6 6-6",
  copy: "M8 8h11v11H8zM5 16V5h11",
  mail: "M3.5 6h17v12h-17zM3.5 6.5l8.5 6.5 8.5-6.5",
  trash: "M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 12.5h9l1-12.5M10 11v5M14 11v5",
  eye: "M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12zM12 9.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6z",
  eyeoff: "M3 3l18 18M10.6 5.6A9.7 9.7 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a15 15 0 0 1-2.7 3.4M6.6 6.6C3.9 8.3 2.5 12 2.5 12s3.5 6.5 9.5 6.5a9.6 9.6 0 0 0 4.4-1.1M9.9 10a2.8 2.8 0 0 0 4 4",
  lock: "M5 10.5h14v10H5zM8 10.5V7.5a4 4 0 0 1 8 0v3",
  unlock: "M5 10.5h14v10H5zM8 10.5V7.5a4 4 0 0 1 7.8-1.2",
  plus: "M12 5v14M5 12h14", x: "M6 6l12 12M18 6 6 18", check: "M4.5 12.5l4.5 4.5 10.5-10.5",
  undo: "M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3", redo: "M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3",
  desktop: "M3.5 5h17v11h-17zM9 20h6M12 16v4", tablet: "M6 3.5h12v17H6zM11 17.5h2", phone: "M8 3h8v18H8zM11 18h2",
  sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6",
  moon: "M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z",
  structure: "M4 4h16v5H4zM4 11h7v9H4zM13 11h7v4h-7zM13 17h7v3h-7z",
  qr: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2z",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.2 1.2M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.2-1.2",
  bolt: "M13 3 5 13.5h6L10 21l8-10.5h-6z", pen: "M15.5 4.5l4 4L9 19H5v-4zM13.5 6.5l4 4",
  upload: "M12 16V4M7 8.5 12 4l4.5 4.5M4.5 15v4.5h15V15", download: "M12 4v11M7 10.5l5 5 5-5M4.5 19.5h15",
  info: "M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 11v5.5M12 7.8v.1",
  alert: "M12 4 2.8 19.5h18.4zM12 10v4.5M12 17.2v.1",
  search: "M10.5 4.5a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM15 15l5 5",
  pin: "M12 21s-6.5-6.2-6.5-11.2a6.5 6.5 0 0 1 13 0C18.5 14.8 12 21 12 21zM12 7.5a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6z",
  globe: "M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM3.5 12h17M12 3.5c2.4 2.3 3.6 5.1 3.6 8.5s-1.2 6.2-3.6 8.5c-2.4-2.3-3.6-5.1-3.6-8.5S9.6 5.8 12 3.5z",
  calendar: "M3.5 5h17v15.5h-17zM3.5 10h17M8 3v4M16 3v4", star: "M12 3.8l2.5 5.2 5.7.7-4.2 3.9 1.1 5.6-5.1-2.8-5.1 2.8 1.1-5.6-4.2-3.9 5.7-.7z",
  chevron: "M9.5 6l6 6-6 6", chevdown: "M6 9.5l6 6 6-6", users: "M9 8.5a3.2 3.2 0 1 0 0-.01M3 19.5c.6-3.3 3-5 6-5s5.4 1.7 6 5",
};
/** An icon's SVG (raw HTML). */
export const ic = (name, size = 18) => raw(`<svg class="cs-ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[name] || ""}"/></svg>`);

// ---- toasts ----------------------------------------------------------------------------------------------------------------
/** A short message at the window's bottom; action { label, fn } adds a button (« Annuler »). */
export function toast(msg, action = null) {
  let box = document.getElementById("cs-toasts");
  if (!box) { box = document.createElement("div"); box.id = "cs-toasts"; box.className = "cs-toasts"; box.setAttribute("aria-live", "polite"); document.body.append(box); }
  const el = document.createElement("div");
  el.className = "cs-toast";
  el.setAttribute("role", "status");
  el.innerHTML = html`<span>${msg}</span>${action ? html`<button type="button" class="btn btn-sm">${action.label}</button>` : ""}`;
  if (action) el.querySelector("button").addEventListener("click", () => { el.remove(); action.fn(); });
  box.append(el);
  setTimeout(() => el.remove(), action ? 7000 : 3500);
}

// ---- dialogs ---------------------------------------------------------------------------------------------------------------
/**
 * A dialog drawn in the page: { title, body (html), foot (html, else a « Fermer »), cls: "wide"|"small", onMount(d, close) }.
 * Returns { el, close }. Escape, the ✕ and a click beside it close it; [data-close] inside closes it too.
 */
export function dialog({ title, body, foot = null, cls = "", onMount, onClose } = {}) {
  const d = document.createElement("dialog");
  d.className = `cs-dlg ${cls}`;
  d.innerHTML = html`<div class="cs-dlg-h"><h2>${title}</h2><button type="button" class="cs-icon-btn" data-close aria-label="${t("cs.close")}" title="${t("cs.close")}">${ic("x")}</button></div>
    <div class="cs-dlg-b">${raw(String(body ?? ""))}</div>
    <div class="cs-dlg-f">${raw(foot != null ? String(foot) : html`<button type="button" class="btn" data-close>${t("cs.close")}</button>`.s)}</div>`;
  let done = false;
  const close = (v) => {
    if (done) return; done = true;
    try { d.close(); } catch (e) { /* closed */ }
    d.remove();
    onClose?.(v);
  };
  d.addEventListener("click", (e) => {
    if (e.target.closest("[data-close]")) { close(); return; }
    if (e.target === d) {
      const r = d.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
    }
  });
  d.addEventListener("cancel", (e) => { e.preventDefault(); close(); });
  document.body.append(d);
  try { d.showModal(); } catch (e) { d.setAttribute("open", ""); }
  onMount?.(d, close);
  (d.querySelector(".cs-dlg-b input, .cs-dlg-b select, .cs-dlg-b textarea") || d.querySelector(".cs-dlg-f .btn-primary") || d.querySelector("[data-close]"))?.focus();
  return { el: d, close };
}

// ---- copying, formats ------------------------------------------------------------------------------------------------------
/** The text put on the clipboard; else the input given selected (Ctrl+C). */
export async function copy(text, input = null) {
  try { await navigator.clipboard.writeText(text); toast(t("cs.copied")); }
  catch (e) { if (input) { input.select(); toast(t("cs.copySelect")); } }
}
/** « 26 nov. 2026, 21:14 » in the interface's language. */
export function when(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d)) return String(iso);
  return dateFormat({ day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(d);
}
export const day = (iso) => {
  const d = iso ? new Date(String(iso).length === 10 ? `${iso}T12:00:00` : iso) : null;
  return d && !isNaN(d) ? dateFormat({ day: "numeric", month: "long", year: "numeric" }).format(d) : "";
};
export const mb = (bytes) => t("cs.mb", { n: fmt((bytes || 0) / 1048576, (bytes || 0) < 10485760 ? 1 : 0) });
export { esc };

/** A label for a block type, page model… : t(key) or the fallback when the key is missing. */
export const tt = (key, fallback = "") => { const s = t(key); return s === key ? fallback : s; };
/** A block's name in the interface's language. */
export const blockName = (type) => tt(`cs.b.${type}`, type);
