// Club sites' builder: the first-run assistant — what the site is (a club, a small club, a committee, an event) and its
// language, its look (one of the six presets, shown with the club's own name, the colours picked or read from the logo), its
// pages (the site model's, each can be left out), its address (checked as it is typed: free, taken, reserved) — then the site
// is made and Pages opens. « Revoir l'assistant » runs it again on a site: the look and pages to add, nothing taken away.

import { html, raw, $, $$, debounce } from "../util.js";
import { t, lang as uiLang, LANG_NAMES } from "../i18n.js";
import { SITE_MODELS, PAGE_MODELS, SLUG, isLive } from "../sitekit/schema.js";
import { PRESETS } from "../sitekit/theme.js";
import { slugify } from "../sitekit/util.js";
import { sites, errText } from "./api.js";
import { ic, dialog, toast, tt, blockName } from "./ui.js";
import { presetCard } from "./appearance.js";
import { fromLogo } from "./colours.js";
import { newSite, serverTexts, pageFromModel, syncNav } from "./model.js";
import { siteTexts } from "./texts.js";
import { checkName } from "./settings.js";
import { createStore } from "./state.js";
import { uploadImage } from "./upload.js";
import * as auth from "../auth.js";

const KINDS = ["club", "small", "committee", "event"];
const PRESET_OF = { club: "sousbois", small: "sprint", committee: "institution", event: "carte" };
const LANGS = ["fr", "en", "de", "es"];
const STEPS = ["kind", "look", "pages", "name"];

function stepper(host, st, { steps, onDone, doneLabel, orgName }) {
  let i = 0, nameState = "";
  const draw = () => {
    const k = steps[i];
    host.innerHTML = html`<div class="cs-wz">
      <ol class="cs-wz-steps">${steps.map((s, j) => html`<li class="${j === i ? "on" : j < i ? "done" : ""}"><span>${j + 1}</span>${t(`cs.wz.step.${s}`)}</li>`)}</ol>
      <div class="cs-wz-body">${body(k)}</div>
      <div class="cs-wz-foot"><button type="button" class="btn" data-back ${i === 0 ? "hidden" : ""}>‹ ${t("cs.back")}</button><span class="cs-sp"></span>
        <span class="muted" data-wz-msg></span>
        <button type="button" class="btn btn-primary" data-next>${i === steps.length - 1 ? doneLabel : `${t("cs.next")} ›`}</button></div></div>`;
    bind(k);
  };
  function body(k) {
    if (k === "kind") return html`<h2>${t("cs.wz.kind.title")}</h2><p class="muted">${t("cs.wz.kind.lede")}</p>
      <div class="cs-wz-grid">${KINDS.map((x) => html`<button type="button" class="cs-wz-card" data-kind="${x}" aria-pressed="${st.kind === x}"><b>${t(`cs.kind.${x}`)}</b><small>${t(`cs.kind.${x}.d`)}</small></button>`)}</div>
      ${st.fixedLang ? "" : html`<label class="field" style="max-width:280px;margin-top:14px"><span>${t("cs.wz.lang")}</span><select data-wlang>${LANGS.map((l) => html`<option value="${l}" ${l === st.lang ? "selected" : ""}>${LANG_NAMES[l]}</option>`)}</select></label>`}`;
    if (k === "look") return html`<h2>${t("cs.wz.look.title")}</h2><p class="muted">${t("cs.wz.look.lede")}</p>
      <div class="cs-presets">${Object.keys(PRESETS).map((p) => presetCard(p, orgName, st.preset === p))}</div>
      <div class="row cs-colours" style="margin-top:14px">
        <label class="field"><span>${t("cs.th.primary")}</span><input type="color" data-wcol="primary" value="${st.primary}"></label>
        <label class="field"><span>${t("cs.th.accent")}</span><input type="color" data-wcol="accent" value="${st.accent}"></label>
        <label class="btn btn-sm">${ic("wand", 15)} ${st.logoFile ? t("cs.wz.logoAgain") : t("cs.wz.logo")}<input type="file" accept="image/png,image/jpeg,image/webp" hidden data-wlogo></label>
        ${st.logoUrl ? html`<img class="cs-wz-logo" alt="" src="${st.logoUrl}">` : ""}</div>
      <p class="hint">${t("cs.wz.logoHint")}</p>`;
    if (k === "pages") return html`<h2>${t("cs.wz.pages.title")}</h2><p class="muted">${t("cs.wz.pages.lede")}</p>
      <ul class="cs-wz-pages">${SITE_MODELS[st.kind].map((m, j) => html`<li><label class="cs-tog"><input type="checkbox" data-wpage="${m}" ${st.pages.has(m) ? "checked" : ""} ${j === 0 && !st.redo ? "disabled" : ""}>
        <span><b>${tt(`cs.pm.${m}`, m)}</b>${j === 0 && !st.redo ? html` <span class="tag">${t("cs.pg.home")}</span>` : ""}<small>${tt(`cs.pmd.${m}`, "")}</small>
        <small class="cs-badges">${(PAGE_MODELS[m] || []).map((b) => html`<span class="cs-badge ${isLive(b) ? "live" : "ed"}" title="${blockName(b)}">${isLive(b) ? "⚡" : "✎"}</span>`)}</small></span></label></li>`)}</ul>`;
    if (k === "name") return html`<h2>${t("cs.wz.name.title")}</h2><p class="muted">${t("cs.wz.name.lede")}</p>
      <label class="field" style="max-width:460px"><span>${t("cs.set.name")}</span><span class="cs-addr-in"><span>${location.host}/</span><input type="text" data-wname value="${st.name}" autocomplete="off" spellcheck="false"></span></label>
      <p class="cs-namest" data-namest></p><p class="hint">${t("cs.wz.name.hint")}</p>`;
    return "";
  }
  function bind(k) {
    $("[data-back]", host).addEventListener("click", () => { i--; draw(); });
    const next = $("[data-next]", host);
    next.addEventListener("click", async () => {
      if (k === "name" && nameState) return;
      if (i < steps.length - 1) { i++; draw(); return; }
      next.disabled = true;
      $("[data-wz-msg]", host).textContent = t("cs.wz.making");
      try { await onDone(st); } catch (e) { $("[data-wz-msg]", host).textContent = errText(e); next.disabled = false; }
    });
    $$("[data-kind]", host).forEach((b) => b.addEventListener("click", () => {
      st.kind = b.dataset.kind; st.preset = PRESET_OF[st.kind];
      const P = PRESETS[st.preset]; st.primary = st.logoColours?.primary || P.primary; st.accent = st.logoColours?.accent || P.accent;
      st.pages = new Set(SITE_MODELS[st.kind]);
      $$("[data-kind]", host).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    }));
    $("[data-wlang]", host)?.addEventListener("change", (e) => { st.lang = e.target.value; });
    $$("[data-preset]", host).forEach((b) => b.addEventListener("click", () => {
      st.preset = b.dataset.preset;
      if (!st.logoColours) { st.primary = PRESETS[st.preset].primary; st.accent = PRESETS[st.preset].accent; }
      draw();
    }));
    $$("[data-wcol]", host).forEach((x) => x.addEventListener("input", () => { st[x.dataset.wcol] = x.value; }));
    $("[data-wlogo]", host)?.addEventListener("change", async (e) => {
      const f = e.target.files[0]; if (!f) return;
      st.logoFile = f; st.logoUrl = URL.createObjectURL(f);
      try { const p = await fromLogo(f); if (p) { st.logoColours = p; st.primary = p.primary; st.accent = p.accent; st.warmth = p.warmth; toast(t("cs.app.fromLogoDone")); } else toast(t("cs.app.fromLogoNone")); }
      catch (err) { toast(t("cs.app.fromLogoNone")); }
      draw();
    });
    $$("[data-wpage]", host).forEach((x) => x.addEventListener("change", () => { if (x.checked) st.pages.add(x.dataset.wpage); else st.pages.delete(x.dataset.wpage); }));
    const nin = $("[data-wname]", host);
    if (nin) {
      const out = $("[data-namest]", host);
      const check = debounce(async () => {
        const n = nin.value;
        const r = await checkName(n);
        if (n !== nin.value) return;
        nameState = r === "error" ? "" : r;
        out.dataset.st = r || "free";
        out.textContent = t(`cs.name.${r || "free"}`, { name: n });
        next.disabled = !!nameState;
      }, 350);
      nin.addEventListener("input", () => { nin.value = nin.value.toLowerCase().replace(/[^a-z0-9-]/g, ""); st.name = nin.value; next.disabled = true; out.textContent = "…"; check(); });
      check();
    }
  }
  draw();
}

/** No site yet: the assistant in the panel; onDone(key, section) once made. */
export function wizard(panel, { org, entry, onDone }) {
  const kind = { league: "committee", committee: "committee", federation: "committee" }[org.kind] || "club";
  const lang = org.cc && { FR: "fr", ES: "es", DE: "de", AT: "de", CH: "fr", BE: "fr", GB: "en", IE: "en", CA: "en", US: "en" }[org.cc] || uiLang();
  const P = PRESETS[PRESET_OF[kind]];
  const st = { kind, lang, preset: PRESET_OF[kind], primary: P.primary, accent: P.accent, warmth: P.warmth, pages: new Set(SITE_MODELS[kind]),
    name: slugify(org.name, 40), logoFile: null, logoUrl: "" };
  if (!SLUG.test(st.name)) st.name = slugify(`club-${org.name}`, 40);
  panel.innerHTML = html`<div class="cs-wz-wrap"><div class="cs-wz-intro"><h2>${ic("wand", 22)} ${t("cs.wz.title")}</h2><p class="muted">${t("cs.wz.lede", { club: org.name })}</p>
    ${auth.session()?.admin ? html`<button type="button" class="btn btn-sm" data-import>${ic("upload", 15)} ${t("cs.wz.orImport")}</button>` : ""}</div><div data-wz></div></div>`;
  $("[data-import]", panel)?.addEventListener("click", async () => (await import("./importsite.js")).openImport({ org, onDone: (key) => onDone(key, "pages") }));
  stepper($("[data-wz]", panel), st, {
    steps: STEPS, doneLabel: t("cs.wz.make"), orgName: org.name,
    onDone: async (s) => {
      const texts = await siteTexts(s.lang);
      const theme = { ...PRESETS[s.preset], primary: s.primary, accent: s.accent, ...(s.warmth != null && s.logoColours ? { warmth: s.warmth } : {}) };
      delete theme.look;
      const j = await sites.create({ org: org.id, model: s.kind, name: s.name, texts: serverTexts(texts, s.kind, { name: org.name, lang: s.lang, theme }) });
      // the server made the site from the whole model; the pages chosen, the look and the logo go in its draft
      const models = SITE_MODELS[s.kind].filter((m, i) => i === 0 || s.pages.has(m));
      const doc = newSite({ kind: s.kind, name: org.name, lang: s.lang, theme, models, texts });
      const given = j.draft?.doc || {};
      doc.identity = { ...(given.identity || {}), ...doc.identity, org: given.identity?.org || doc.identity.org, legal: { ...(given.identity?.legal || {}), ...doc.identity.legal } };
      if (!doc.identity.org) delete doc.identity.org;
      const S = createStore({ key: j.key, meta: j.meta, draft: j.draft, url: `/${j.meta?.slug || s.name}` });
      if (s.logoFile) { try { const up = await uploadImage(S, s.logoFile, { alt: org.name }); doc.identity.logo = up.ref; } catch (e) { /* the logo can come later */ } }
      await sites.saveDraft(j.key, doc, j.draft?.rev ?? 1);
      S.dispose();
      toast(t("cs.wz.made", { name: s.name }));
      onDone(j.key, "pages");
    },
  });
}

/** The assistant again on a site: its look and pages to add. */
export async function redo(S, after) {
  const P = PRESETS[S.doc.theme?.preset] || PRESETS.sousbois;
  const kind = S.doc.kind || "club";
  const texts = await siteTexts(S.doc.lang || "fr");
  const have = new Set((S.doc.pages || []).map((p) => p.title));
  const st = { kind, lang: S.doc.lang || "fr", fixedLang: true, redo: true, preset: S.doc.theme?.preset || "sousbois", primary: S.doc.theme?.primary || P.primary,
    accent: S.doc.theme?.accent || P.accent, pages: new Set(), name: S.meta.slug };
  const d = dialog({ title: t("cs.wz.redoTitle"), cls: "wide", body: html`<p class="muted">${t("cs.wz.redoLede")}</p><div data-wz></div>`.s, foot: "" });
  d.el.querySelector(".cs-dlg-f").remove();
  stepper(d.el.querySelector("[data-wz]"), st, {
    steps: ["kind", "look", "pages"], doneLabel: t("cs.wz.apply"), orgName: S.doc.short || S.doc.name || "",
    onDone: async (s) => {
      const theme = { ...(S.doc.theme || {}), ...PRESETS[s.preset], primary: s.primary, accent: s.accent };
      delete theme.look;
      const add = SITE_MODELS[s.kind].filter((m) => s.pages.has(m) && !have.has(texts[`pm.${m}`]));
      S.change((doc) => {
        doc.kind = s.kind; doc.theme = theme;
        const taken = new Set(doc.pages.map((p) => p.slug));
        for (const m of add) doc.pages.push(pageFromModel(m, texts, { name: doc.name, tagline: doc.tagline }, taken));
        syncNav(doc);
      });
      d.close();
      toast(add.length ? t("cs.wz.added", { n: add.length }) : t("cs.wz.applied"));
      after?.();
    },
  });
}

export { raw };
