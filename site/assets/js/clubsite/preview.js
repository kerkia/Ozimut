// Club sites' builder: the live preview — the page drawn by the public sites' own renderer (sitekit/render.js, the one the
// server serves with) into an <iframe srcdoc>, at a computer's, a tablet's or a phone's width, light or dark, as a visitor or a
// member, with the blocks' names over them (« Structure »). Drawn again a moment after each change, in a second frame swapped
// in once drawn (no flash), the scroll kept. A click on a block in the preview chooses it in the builder.

import { html, raw, $, $$ } from "../util.js";
import { t } from "../i18n.js";
import { ic, blockName, esc } from "./ui.js";
import { blockDef } from "../sitekit/schema.js";

const WIDTH = { desktop: 1280, tablet: 820, phone: 390 };
const prefs = { device: typeof matchMedia === "function" && matchMedia("(max-width: 700px)").matches ? "phone" : "desktop", scheme: "light", structure: false, member: false, lang: "", state: "" };
let RENDER = null;
const renderer = () => (RENDER ||= import("../sitekit/render.js").catch((e) => { RENDER = null; throw e; }));

/**
 * The preview in host. opts: path() → the page's slug to draw, selected() → the block chosen, onPick(id), pagePick (a page
 * selector in the bar: { pages(), value(), set(slug) }). Returns { update(now?), scrollTo(id), destroy() }.
 */
export function mountPreview(host, S, opts = {}) {
  host.classList.add("cs-pv");
  const multi = () => (S.doc.langs || []).length > 1;
  const isEvent = () => S.doc.kind === "event" || !!S.doc.event;
  host.innerHTML = html`<div class="cs-pv-bar"></div><div class="cs-pv-stage"><div class="cs-pv-sizer"><iframe title="${t("cs.pv.title")}" class="cs-pv-frame on"></iframe><iframe title="${t("cs.pv.title")}" class="cs-pv-frame" aria-hidden="true" tabindex="-1"></iframe></div><div class="cs-pv-msg" hidden></div></div>`;
  const bar = $(".cs-pv-bar", host), stage = $(".cs-pv-stage", host), sizer = $(".cs-pv-sizer", host), msg = $(".cs-pv-msg", host);
  const frames = $$("iframe", host);
  let shown = 0, timer = 0, gen = 0, dead = false;

  function drawBar() {
    const pp = opts.pagePick;
    bar.innerHTML = html`
      ${pp ? html`<select class="cs-pv-page" aria-label="${t("cs.pv.page")}">${pp.pages().map((p) => html`<option value="${p.slug}" ${p.slug === pp.value() ? "selected" : ""}>${p.title}</option>`)}</select>` : ""}
      <span class="cs-pv-url" title="${S.url(opts.path?.() || "")}">${ic("lock", 13)}<span>${`ozimut.com${S.base}${opts.path?.() ? `/${opts.path()}` : ""}`}</span></span>
      <span class="cs-seg" role="group" aria-label="${t("cs.pv.device")}">${["desktop", "tablet", "phone"].map((k) => html`<button type="button" data-dev="${k}" aria-pressed="${prefs.device === k}" title="${t(`cs.pv.${k}`)}" aria-label="${t(`cs.pv.${k}`)}">${ic(k)}</button>`)}</span>
      <span class="cs-seg" role="group" aria-label="${t("cs.pv.scheme")}">${[["light", "sun"], ["dark", "moon"]].map(([k, i]) => html`<button type="button" data-sch="${k}" aria-pressed="${scheme() === k}" ${forced() ? "disabled" : ""} title="${t(`cs.pv.${k}`)}" aria-label="${t(`cs.pv.${k}`)}">${ic(i)}</button>`)}</span>
      ${multi() ? html`<select class="cs-pv-lang" aria-label="${t("cs.pv.lang")}">${(S.doc.langs || []).map((l) => html`<option value="${l}" ${l === (prefs.lang || S.doc.lang) ? "selected" : ""}>${l.toUpperCase()}</option>`)}</select>` : ""}
      ${isEvent() ? html`<select class="cs-pv-state" aria-label="${t("cs.pv.state")}">${["", "before", "during", "after"].map((k) => html`<option value="${k}" ${k === prefs.state ? "selected" : ""}>${t(`cs.pv.state.${k || "auto"}`)}</option>`)}</select>` : ""}
      <button type="button" class="cs-chip" data-member aria-pressed="${prefs.member}" title="${t("cs.pv.member.tip")}">${ic("users", 14)} ${t("cs.pv.member")}</button>
      <button type="button" class="cs-chip" data-struct aria-pressed="${prefs.structure}" title="${t("cs.pv.structure.tip")}">${ic("structure", 14)} ${t("cs.pv.structure")}</button>
      <a class="cs-icon-btn" href="${S.base}${opts.path?.() ? `/${opts.path()}` : ""}?apercu=1" target="_blank" rel="noopener" title="${t("cs.pv.open")}" aria-label="${t("cs.pv.open")}">${ic("ext")}</a>`;
  }
  const forced = () => ["light", "dark"].includes(S.doc.theme?.mode);
  const scheme = () => (forced() ? S.doc.theme.mode : prefs.scheme);

  bar.addEventListener("click", (e) => {
    const dv = e.target.closest("[data-dev]"); if (dv) { prefs.device = dv.dataset.dev; drawBar(); fit(); return; }
    const sc = e.target.closest("[data-sch]"); if (sc && !sc.disabled) { prefs.scheme = sc.dataset.sch; drawBar(); dress(frames[shown]); return; }
    if (e.target.closest("[data-struct]")) { prefs.structure = !prefs.structure; drawBar(); dress(frames[shown]); return; }
    if (e.target.closest("[data-member]")) { prefs.member = !prefs.member; drawBar(); update(true); }
  });
  bar.addEventListener("change", (e) => {
    if (e.target.matches(".cs-pv-page")) { opts.pagePick.set(e.target.value); drawBar(); update(true, true); }
    if (e.target.matches(".cs-pv-lang")) { prefs.lang = e.target.value; update(true); }
    if (e.target.matches(".cs-pv-state")) { prefs.state = e.target.value; update(true); }
  });

  // the frame at the device's width, scaled down to the stage
  function fit() {
    const w = WIDTH[prefs.device], avail = Math.max(200, stage.clientWidth - (prefs.device === "desktop" ? 0 : 24));
    const s = Math.min(1, avail / w), h = Math.max(300, stage.clientHeight);
    sizer.style.width = `${Math.round(w * s)}px`;
    sizer.style.height = `${h}px`;
    sizer.dataset.device = prefs.device;
    for (const f of frames) { f.style.width = `${w}px`; f.style.height = `${Math.round(h / s)}px`; f.style.transform = `scale(${s})`; }
  }
  const ro = new ResizeObserver(() => fit());
  ro.observe(stage);

  /** The builder's own marks in the frame: the scheme forced, the blocks' names, the one chosen. */
  function dress(f) {
    const d = f?.contentDocument;
    if (!d?.documentElement) return;
    d.documentElement.setAttribute("data-theme", scheme());
    d.documentElement.classList.toggle("cs-structure", prefs.structure);
    const sel = opts.selected?.();
    for (const sec of d.querySelectorAll("[data-b]")) {
      const id = (sec.id || "").replace(/^b-/, "");
      const def = blockDef(sec.dataset.b);
      sec.setAttribute("data-cs-name", `${def && def.family !== "ed" ? "⚡ " : "✎ "}${blockName(sec.dataset.b)}`);
      sec.classList.toggle("cs-sel", !!sel && id === sel);
    }
  }
  const STYLE = `<style id="cs-pv-style">[data-b]{cursor:pointer;position:relative}
    [data-b]:hover{outline:2px dashed rgba(232,100,28,.55);outline-offset:-2px}
    [data-b].cs-sel{outline:3px solid #e8641c;outline-offset:-3px}
    html.cs-structure [data-b]{outline:1px dashed rgba(28,128,187,.6);outline-offset:-1px}
    html.cs-structure [data-b]::before{content:attr(data-cs-name);position:absolute;top:6px;left:6px;z-index:50;font:600 12px/1.6 system-ui,sans-serif;background:#1c80bb;color:#fff;padding:1px 8px;border-radius:999px;pointer-events:none}
    html.cs-structure [data-b][data-fam=ed]::before{background:#52514e}</style>`;

  async function draw() {
    const my = ++gen;
    let R;
    try { R = await renderer(); }
    catch (e) { msg.hidden = false; msg.textContent = t("cs.pv.noRenderer"); return; }
    if (dead || my !== gen) return;
    const lang = multi() && prefs.lang ? prefs.lang : S.doc.lang || "fr";
    const ctx = {
      lang, state: prefs.state || null, member: prefs.member, data: S.doc.demoData || S.sample || {},
      posts: (S.posts || []).filter((p) => p.state !== "deleted"), base: S.base, assets: "/assets/sitekit",
      build: "", now: new Date(), preview: true,
    };
    if (isEvent() && !prefs.state && R.stateOf) { try { ctx.state = R.stateOf(S.doc, ctx.now); } catch (e) { /* none */ } }
    let out;
    try { out = R.renderPage(S.doc, opts.path?.() || "", ctx); }
    catch (e) { console.error(e); msg.hidden = false; msg.textContent = t("cs.pv.failed"); return; }
    msg.hidden = true;
    let doc = typeof out === "string" ? out : out?.html || "";
    doc = doc.includes("</head>") ? doc.replace("</head>", `${STYLE}</head>`) : STYLE + doc;
    const cur = frames[shown], next = frames[1 - shown];
    let y = 0;
    try { y = keepTop ? 0 : cur.contentWindow?.scrollY || 0; } catch (e) { y = 0; }
    keepTop = false;
    next.onload = () => {
      if (my !== gen) return;
      const w = next.contentWindow, d = next.contentDocument;
      dress(next);
      try { w.scrollTo(0, y); } catch (e) { /* none */ }
      d.addEventListener("click", onClick, true);
      d.addEventListener("submit", (e) => e.preventDefault(), true);
      // swapped once its pictures have had a moment
      requestAnimationFrame(() => {
        next.classList.add("on"); next.removeAttribute("aria-hidden"); next.removeAttribute("tabindex");
        cur.classList.remove("on"); cur.setAttribute("aria-hidden", "true"); cur.setAttribute("tabindex", "-1");
        shown = 1 - shown;
        if (pendingScroll) { scrollTo(pendingScroll); pendingScroll = null; }
      });
    };
    next.srcdoc = doc;
  }
  let keepTop = false, pendingScroll = null;
  function onClick(e) {
    const a = e.target.closest("a, button, form, input, select, label, summary");
    const sec = e.target.closest("[data-b]");
    if (a && !a.closest("details")) e.preventDefault();
    if (a && a.matches("a") && !sec) {
      // a menu link: the page it names, if it is one of the site's
      const href = a.getAttribute("href") || "";
      const m = href.startsWith(S.base) ? href.slice(S.base.length).match(/^\/?([^/?#]*)/) : null;
      if (m && opts.onPage) opts.onPage(m[1] || "");
      return;
    }
    if (sec) { e.preventDefault(); opts.onPick?.((sec.id || "").replace(/^b-/, "")); }
  }
  function scrollTo(id) {
    const d = frames[shown]?.contentDocument;
    const el = d?.getElementById(`b-${id}`);
    if (!el) { pendingScroll = id; return; }
    el.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }
  /** Draw again: now (true) or after a moment; top (true): from the page's top (another page). */
  function update(now = false, top = false) {
    if (top) keepTop = true;
    clearTimeout(timer);
    if (now) draw(); else timer = setTimeout(draw, 300);
  }
  drawBar(); fit(); draw();
  return {
    update, scrollTo, bar: drawBar,
    mark: () => dress(frames[shown]),
    destroy() { dead = true; ro.disconnect(); clearTimeout(timer); },
  };
}

export { esc, raw };
