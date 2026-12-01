// Club sites' builder: a small rich-text editor for the blocks' « rich » fields and the articles — paragraph style, bold,
// italic, underline, lists, link, an image of the site's library, clearing, and the HTML itself. After Santé's editor
// (pages/nutritionwrite.js), reduced to what a club's page needs. What it gives is cleaned again by the server
// (sitekit/sanitize.js) on writing and on rendering; here, pasted text loses its outside styles.

import { html, raw, $, $$ } from "../util.js";
import { t } from "../i18n.js";
import { pickImage } from "./upload.js";
import { imgUrl } from "./api.js";

const ICON = {
  bold: "M7 4h6a4 4 0 0 1 0 8H7zM7 12h7a4 4 0 0 1 0 8H7z", italic: "M14 4h-4M14 20h-4M15 4 9 20", underline: "M7 4v7a5 5 0 0 0 10 0V4M5 21h14",
  ul: "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01", ol: "M10 6h10M10 12h10M10 18h10M4 4.5 5 4v4M4 14.5c0-1 2-1 2 0 0 .7-2 2-2 2h2",
  link: "M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1",
  unlink: "M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66M3 3l18 18",
  image: "M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5M15.5 9.5h.01", clear: "M6 4h12M12 4l-3 16M3 21 21 3",
  source: "M4 5h16v14H4zM9 10l-2 2 2 2M15 10l2 2-2 2", quote: "M7 7c-2 1-3 3-3 6v4h5v-5H6c0-2 1-3 2-3.5zM17 7c-2 1-3 3-3 6v4h5v-5h-3c0-2 1-3 2-3.5z",
};
const svg = (k) => raw(`<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICON[k]}"/></svg>`);
const CMDS = [["bold", "bold"], ["italic", "italic"], ["underline", "underline"], ["insertUnorderedList", "ul"], ["insertOrderedList", "ol"],
  ["createLink", "link"], ["unlink", "unlink"], ["insertImage", "image"], ["removeFormat", "clear"]];
const BLOCKS = ["p", "h3", "h4", "blockquote"];
const STATES = ["bold", "italic", "underline", "insertUnorderedList", "insertOrderedList"];

let SAN = null;
const sanitizer = () => (SAN ||= import("../sitekit/sanitize.js").then((m) => m.sanitize || m.default || null).catch(() => null));
/** Light cleaning in the browser: scripts, handlers and foreign styles out (the server's sanitizer does the rest). */
function clean(src) {
  const d = new DOMParser().parseFromString(`<div>${src}</div>`, "text/html");
  d.querySelectorAll("script, style, iframe, object, embed, meta, link, form").forEach((n) => n.remove());
  d.querySelectorAll("*").forEach((n) => {
    for (const a of [...n.attributes]) {
      if (/^on/i.test(a.name) || (a.name === "style") || (a.name === "class") || (/^(href|src)$/i.test(a.name) && /^\s*(javascript|data):/i.test(a.value))) n.removeAttribute(a.name);
    }
  });
  return d.body.firstElementChild.innerHTML.replace(/<p><br><\/p>$/, "").trim();
}

/**
 * The editor in host: value (HTML), onChange(html) on every edit (as typed), S (the store: the image library), compact (fewer
 * rows). Returns { set(html), focus() }.
 */
export function richEditor(host, value, onChange, { S, rows = 6, label = "" } = {}) {
  let source = false;
  host.classList.add("cs-rich");
  host.innerHTML = html`<div class="cs-rich-bar" role="toolbar" aria-label="${label || t("cs.rich.bar")}">
      <select data-blk aria-label="${t("cs.rich.style")}">${BLOCKS.map((b) => html`<option value="${b}">${t(`cs.rich.${b}`)}</option>`)}</select>
      ${CMDS.map(([c, i]) => html`<button type="button" data-cmd="${c}" title="${t(`cs.rich.${c}`)}" aria-label="${t(`cs.rich.${c}`)}">${svg(i)}</button>`)}
      <button type="button" data-src title="${t("cs.rich.source")}" aria-label="${t("cs.rich.source")}" aria-pressed="false">${svg("source")}</button></div>
    <div class="cs-rich-body" contenteditable="true" role="textbox" aria-multiline="true" aria-label="${label}" style="min-height:${rows * 1.6}em"></div>
    <textarea class="cs-rich-src" hidden rows="${rows + 2}" spellcheck="false" aria-label="${t("cs.rich.source")}"></textarea>`;
  const body = $(".cs-rich-body", host), src = $(".cs-rich-src", host), barEl = $(".cs-rich-bar", host);
  body.innerHTML = clean(value || "");
  let range = null;
  const keep = () => { const s = getSelection(); if (s.rangeCount && body.contains(s.anchorNode)) range = s.getRangeAt(0).cloneRange(); };
  const back = () => { body.focus(); if (range) { const s = getSelection(); s.removeAllRanges(); s.addRange(range); } };
  const changed = () => onChange(clean(source ? src.value : body.innerHTML));
  const reflect = () => {
    for (const c of STATES) { let on = false; try { on = document.queryCommandState(c); } catch (e) { /* none */ } barEl.querySelector(`[data-cmd="${c}"]`)?.setAttribute("aria-pressed", String(on)); }
    let blk = "p"; try { blk = String(document.queryCommandValue("formatBlock") || "p").toLowerCase().replace(/[<>]/g, ""); } catch (e) { /* none */ }
    $("[data-blk]", barEl).value = BLOCKS.includes(blk) ? blk : "p";
  };
  const exec = (cmd, val = null) => { back(); try { document.execCommand("styleWithCSS", false, false); } catch (e) { /* none */ } document.execCommand(cmd, false, val); keep(); reflect(); changed(); };
  try { document.execCommand("defaultParagraphSeparator", false, "p"); } catch (e) { /* none */ }

  body.addEventListener("input", () => { keep(); changed(); });
  body.addEventListener("keyup", () => { keep(); reflect(); });
  body.addEventListener("mouseup", () => { keep(); reflect(); });
  body.addEventListener("paste", (e) => {
    const h = e.clipboardData?.getData("text/html"), p = e.clipboardData?.getData("text/plain");
    if (!h && !p) return;
    e.preventDefault();
    if (h) document.execCommand("insertHTML", false, clean(h));
    else document.execCommand("insertText", false, p);
    changed();
  });
  src.addEventListener("input", changed);
  $("[data-blk]", barEl).addEventListener("change", (e) => exec("formatBlock", e.target.value));
  barEl.addEventListener("mousedown", (e) => { if (e.target.closest("button")) e.preventDefault(); });
  barEl.addEventListener("click", async (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.hasAttribute("data-src")) {
      source = !source;
      if (source) { src.value = clean(body.innerHTML); } else { body.innerHTML = clean(src.value); changed(); }
      src.hidden = !source; body.hidden = source;
      b.setAttribute("aria-pressed", String(source));
      $$("[data-cmd], [data-blk]", barEl).forEach((x) => { x.disabled = source; });
      return;
    }
    const c = b.dataset.cmd;
    if (c === "createLink") {
      keep();
      const url = await askUrl();
      if (url) exec("createLink", url);
    } else if (c === "insertImage") {
      keep();
      const ref = S ? await pickImage(S, "") : null;
      if (ref) exec("insertHTML", `<img src="${imgUrl(ref, S.base)}" alt="">`);
    } else exec(c);
  });
  // a sanitizer of the kit's own, once it is there, cleans what is kept
  sanitizer();
  return {
    set(v) { body.innerHTML = clean(v || ""); if (source) src.value = body.innerHTML; },
    focus() { (source ? src : body).focus(); },
  };
}

/** An address asked in a small box in the page. */
function askUrl() {
  return new Promise((resolve) => {
    import("./ui.js").then(({ dialog }) => {
      let v = null;
      dialog({
        title: t("cs.rich.createLink"), cls: "small",
        body: html`<label class="field"><span>${t("cs.rich.url")}</span><input type="url" data-u placeholder="https://"></label><p class="hint">${t("cs.rich.urlHint")}</p>`.s,
        foot: html`<button type="button" class="btn" data-close>${t("cs.cancel")}</button><button type="button" class="btn btn-primary" data-ok>${t("cs.ok")}</button>`.s,
        onMount: (d, close) => {
          const go = () => { const u = d.querySelector("[data-u]").value.trim(); v = u && /^(https?:|mailto:|tel:|\/|#)/i.test(u) ? u : u ? `https://${u}` : null; close(); };
          d.querySelector("[data-ok]").addEventListener("click", go);
          d.querySelector("[data-u]").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); go(); } });
        },
        onClose: () => resolve(v),
      });
    });
  });
}
