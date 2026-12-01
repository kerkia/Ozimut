// Club sites' builder › Apparence: the theme (sitekit/theme.js) — a preset, the two colours (picked, or read from the logo),
// warmth, the pair of fonts, the size of the text, the corners, the density, the header, the opening of the home page, the
// motif, the photos' treatment, light or dark — all live on the preview; the contrasts checked in light and dark, with a fix;
// the logo (light and dark).

import { html, raw, $, $$, pctN } from "../util.js";
import { t } from "../i18n.js";
import { PRESETS, FONT_PAIRS, themeVars, fixContrast, resolveTheme } from "../sitekit/theme.js";
import { ic, toast, tt } from "./ui.js";
import { mountPreview } from "./preview.js";
import { pickImage } from "./upload.js";
import { imgUrl } from "./api.js";
import { fromLogo, contrastChecks } from "./colours.js";

const CHOICES = {
  density: ["compact", "regular", "airy"], header: ["bar", "centered", "overlay", "rail"], hero: ["image", "split", "type", "map"],
  motif: ["contours", "north", "flags", "symbols", "none"], images: ["natural", "duotone", "mono"], mode: ["auto", "light", "dark"],
};
let pvPage = "";

/** A preset's look in a small card: its colours, its fonts' names, the org's name. */
export function presetCard(key, name, chosen = false) {
  const P = PRESETS[key], v = themeVars(P, P.mode === "dark"), F = FONT_PAIRS[P.fonts];
  return html`<button type="button" class="cs-preset" data-preset="${key}" aria-pressed="${chosen}">
    <span class="cs-preset-pv" style="${`background:${v["--bg"]};color:${v["--ink"]}`}">
      <span class="cs-preset-band" style="${`background:${v["--band"]};color:${v["--on-band"]}`}"><b>${name}</b></span>
      <span class="cs-preset-sw"><i style="${`background:${v["--primary"]}`}"></i><i style="${`background:${v["--accent"]}`}"></i><i style="${`background:${v["--surface"]};border:1px solid ${v["--line"]}`}"></i></span></span>
    <span class="cs-preset-n"><b>${t(`cs.preset.${key}`)}</b><small>${t(`cs.preset.${key}.d`)}</small><small class="muted">${(F?.display || "").split(",")[0].replace(/'/g, "")}</small></span></button>`;
}

export async function render(el, S) {
  const T = () => S.doc.theme || (S.doc.theme = {});
  const R = () => resolveTheme(T());
  el.innerHTML = html`<div class="cs-seg cs-mobseg" role="group"><button type="button" data-amt="set" aria-pressed="true">${t("cs.app.settings")}</button><button type="button" data-amt="pv" aria-pressed="false">${t("cs.pg.step.apercu")}</button></div>
    <div class="cs-ap" data-amt="set"><div class="cs-col cs-ap-set"></div><section class="cs-col cs-col-pv"></section></div>`;
  const set = $(".cs-ap-set", el);
  const pv = mountPreview($(".cs-col-pv", el), S, {
    path: () => pvPage,
    pagePick: { pages: () => S.doc.pages || [], value: () => pvPage, set: (s) => { pvPage = s; } },
  });
  $(".cs-mobseg", el).addEventListener("click", (e) => { const b = e.target.closest("[data-amt]"); if (!b) return; $(".cs-ap", el).dataset.amt = b.dataset.amt; $$("[data-amt]", e.currentTarget).forEach((x) => x.setAttribute("aria-pressed", String(x === b))); pv.update(true); });

  const sel = (name) => html`<label class="field"><span>${t(`cs.th.${name}`)}</span><select data-th="${name}">${CHOICES[name].map((v) => html`<option value="${v}" ${R()[name] === v ? "selected" : ""}>${t(`cs.th.${name}.${v}`)}</option>`)}</select></label>`;
  function draw() {
    const r = R(), I = S.doc.identity || {};
    const logo = imgUrl(I.logo || "", S.base, true), logoDark = imgUrl(I.logoDark || "", S.base, true);
    set.innerHTML = html`
      <h3 class="cs-h3">${t("cs.app.presets")}</h3>
      <div class="cs-presets">${Object.keys(PRESETS).map((k) => presetCard(k, S.doc.short || S.doc.name || "", r.preset === k))}</div>
      <h3 class="cs-h3">${t("cs.app.colours")}</h3>
      <div class="row cs-colours">
        <label class="field"><span>${t("cs.th.primary")}</span><span class="row" style="gap:6px"><input type="color" data-col="primary" value="${r.primary}"><code>${r.primary}</code></span></label>
        <label class="field"><span>${t("cs.th.accent")}</span><span class="row" style="gap:6px"><input type="color" data-col="accent" value="${r.accent}"><code>${r.accent}</code></span></label>
        <button type="button" class="btn btn-sm" data-fromlogo ${I.logo ? "" : "disabled"} title="${I.logo ? "" : t("cs.app.noLogo")}">${ic("wand", 15)} ${t("cs.app.fromLogo")}</button></div>
      <label class="field"><span>${t("cs.th.warmth")} <small class="muted">${t("cs.th.warmth.h")}</small></span><input type="range" data-num="warmth" min="-1" max="1" step="0.05" value="${r.warmth}"></label>
      <div class="cs-contrast" data-contrast></div>
      <h3 class="cs-h3">${t("cs.app.type")}</h3>
      <label class="field"><span>${t("cs.th.fonts")}</span><select data-th="fonts">${Object.keys(FONT_PAIRS).map((k) => html`<option value="${k}" ${r.fonts === k ? "selected" : ""}>${tt(`cs.font.${k}`, k)}</option>`)}</select></label>
      <label class="field"><span>${t("cs.th.scale")} <b data-v="scale">${pctN(Math.round(r.scale * 100))}</b></span><input type="range" data-num="scale" min="0.9" max="1.15" step="0.01" value="${r.scale}"></label>
      <label class="field"><span>${t("cs.th.radius")} <b data-v="radius">${r.radius} px</b></span><input type="range" data-num="radius" min="0" max="24" step="1" value="${r.radius}"></label>
      <h3 class="cs-h3">${t("cs.app.layout")}</h3>
      <div class="cs-grid2">${["density", "header", "hero", "motif", "images", "mode"].map(sel)}</div>
      <h3 class="cs-h3">${t("cs.app.logo")}</h3>
      <div class="cs-grid2">
        <div class="field"><span class="flabel">${t("cs.app.logoLight")}</span><div class="cs-imgfield"><button type="button" class="cs-imgthumb cs-logo" data-logo="logo">${logo ? html`<img alt="" src="${logo}">` : html`<span>${ic("media", 22)}</span>`}</button>
          ${I.logo ? html`<button type="button" class="btn btn-sm btn-ghost" data-logo-clear="logo">${t("cs.form.imgClear")}</button>` : ""}</div></div>
        <div class="field"><span class="flabel">${t("cs.app.logoDark")}</span><div class="cs-imgfield"><button type="button" class="cs-imgthumb cs-logo dark" data-logo="logoDark">${logoDark ? html`<img alt="" src="${logoDark}">` : html`<span>${ic("media", 22)}</span>`}</button>
          ${I.logoDark ? html`<button type="button" class="btn btn-sm btn-ghost" data-logo-clear="logoDark">${t("cs.form.imgClear")}</button>` : ""}</div></div></div>
      <p class="hint">${t("cs.app.logoHint")}</p>`;
    drawContrast();
    bind();
  }
  function drawContrast() {
    const box = $("[data-contrast]", set); if (!box) return;
    const checks = contrastChecks(themeVars, T());
    const bad = checks.filter((c) => !c.ok);
    box.innerHTML = html`<div class="cs-note ${bad.length ? "warn" : "ok"}">${ic(bad.length ? "alert" : "check", 15)}<span>${bad.length
      ? html`${t("cs.app.contrastBad")} <small>${bad.map((c) => t("cs.app.contrastItem", { what: t(`cs.app.c.${c.what}`), mode: t(`cs.app.mode.${c.mode}`), r: c.ratio.toFixed(1) })).join(" · ")}</small>`
      : t("cs.app.contrastOk")}</span>${bad.length ? html`<button type="button" class="btn btn-sm" data-fixc>${t("cs.app.contrastFix")}</button>` : ""}</div>`;
    $("[data-fixc]", box)?.addEventListener("click", () => {
      const r = R();
      S.change(() => {
        T().primary = fixContrast(r.primary, "#ffffff", 4.5);
        T().accent = fixContrast(r.accent, "#ffffff", 3);
      });
      draw(); toast(t("cs.app.contrastFixed"));
    });
  }
  const put = (k, v, tag = "") => { S.change(() => { T()[k] = v; delete T().look; }, { tag: tag ? `th|${k}` : "" }); };
  function bind() {
    $$("[data-preset]", set).forEach((b) => b.addEventListener("click", () => {
      const P = { ...PRESETS[b.dataset.preset] }; delete P.look;
      S.change(() => { S.doc.theme = P; });
      draw(); toast(t("cs.app.presetSet", { name: t(`cs.preset.${b.dataset.preset}`) }));
    }));
    $$("[data-col]", set).forEach((x) => x.addEventListener("input", () => { put(x.dataset.col, x.value, true); x.nextElementSibling.textContent = x.value; drawContrast(); }));
    $$("[data-num]", set).forEach((x) => x.addEventListener("input", () => {
      const k = x.dataset.num, v = Number(x.value);
      put(k, v, true);
      const lab = $(`[data-v="${k}"]`, set); if (lab) lab.textContent = k === "scale" ? pctN(Math.round(v * 100)) : `${v} px`;
      if (k === "warmth") drawContrast();
    }));
    $$("[data-th]", set).forEach((x) => x.addEventListener("change", () => { put(x.dataset.th, x.value); drawContrast(); if (x.dataset.th === "mode") pv.bar(); }));
    $("[data-fromlogo]", set)?.addEventListener("click", async () => {
      try {
        const p = await fromLogo(imgUrl(S.doc.identity.logo, S.base));
        if (!p) { toast(t("cs.app.fromLogoNone")); return; }
        S.change(() => { Object.assign(T(), p); });
        draw(); toast(t("cs.app.fromLogoDone"));
      } catch (e) { toast(t("cs.app.fromLogoNone")); }
    });
    $$("[data-logo]", set).forEach((b) => b.addEventListener("click", async () => {
      const k = b.dataset.logo, ref = await pickImage(S, S.doc.identity?.[k] || "");
      if (ref == null) return;
      S.change(() => { S.doc.identity ||= {}; if (ref) S.doc.identity[k] = ref; else delete S.doc.identity[k]; });
      draw();
    }));
    $$("[data-logo-clear]", set).forEach((b) => b.addEventListener("click", () => { S.change(() => { delete S.doc.identity[b.dataset.logoClear]; }); draw(); }));
  }
  const off = S.on("change", (c) => { if (!el.isConnected) { off(); pv.destroy(); return; } if (c?.whole) draw(); pv.update(); });
  draw();
  return {};
}

export { raw };
