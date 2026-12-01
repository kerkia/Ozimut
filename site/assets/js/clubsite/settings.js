// Club sites' builder › Réglages: the site's address (renamed after a check: the old one leads to the new one), its name and
// identity, its languages, the search engines, the legal notice, the contact form, the members' area, what of the club's
// results and rankings is public (and for minors), the runners left out of every block, the event's dates, and the event
// sub-sites (ozimut.com/<name>/<event>, made from the event model).

import { html, raw, $, $$, debounce } from "../util.js";
import { t, LANG_NAMES } from "../i18n.js";
import { SLUG, RESERVED } from "../sitekit/schema.js";
import { slugify } from "../sitekit/util.js";
import { sites, errText } from "./api.js";
import { ic, toast } from "./ui.js";
import { serverTexts } from "./model.js";
import { siteTexts } from "./texts.js";
import { confirmBox } from "../askbox.js";
import * as auth from "../auth.js";

const LANGS = ["fr", "en", "de", "es"];
const SOCIALS = ["instagram", "facebook", "strava", "youtube"];

/** A name's state: "" when free, else "invalid" | "reserved" | "taken" | "same". */
export async function checkName(name, key = "", current = "") {
  if (name === current) return "same";
  if (!SLUG.test(name)) return "invalid";
  if (RESERVED.includes(name)) return "reserved";
  try { const j = await sites.checkName(name, key); return j.ok ? "" : j.error || "taken"; }
  catch (e) { return "error"; }
}

export async function render(el, S, ctx) {
  const D = () => S.doc;
  const isSub = !!S.meta.sub;
  const isEvent = D().kind === "event" || !!D().event;
  const subs = (S.subsMeta || []).filter((s) => s.sub);
  const I = () => (D().identity ||= {}), SET = () => (D().settings ||= {}), PD = () => (SET().publicData ||= {});
  const v = (x) => x ?? "";
  el.innerHTML = html`<div class="cs-sec-h"><div><h2>${t("cs.sec.reglages")}</h2><p class="muted">${t("cs.set.lede")}</p></div></div>
    <div class="cs-dash">
    ${!isSub ? html`<section class="card cs-c6"><div class="card-head"><div><h2>${t("cs.set.address")}</h2><div class="hint">${t("cs.set.addressHint")}</div></div></div><div class="card-body stack" style="gap:8px">
      <label class="field"><span>${t("cs.set.name")}</span><span class="cs-addr-in"><span>${S.host()}/</span><input type="text" data-name value="${S.meta.slug || ""}" autocomplete="off" spellcheck="false"></span></label>
      <div class="row"><span class="cs-namest" data-namest></span><span class="cs-sp"></span><button type="button" class="btn btn-sm btn-primary" data-rename disabled>${t("cs.set.rename")}</button></div></div></section>` : ""}
    <section class="card cs-c6"><div class="card-head"><h2>${t("cs.set.identity")}</h2></div><div class="card-body cs-grid2">
      <label class="field cs-span2"><span>${t("cs.set.siteName")}</span><input type="text" data-d="name" value="${v(D().name)}"></label>
      <label class="field"><span>${t("cs.set.short")}</span><input type="text" data-d="short" value="${v(D().short)}"></label>
      <label class="field"><span>${t("cs.set.tagline")}</span><input type="text" data-d="tagline" value="${v(D().tagline)}"></label>
      <label class="field cs-span2"><span>${t("cs.set.postal")}</span><textarea rows="2" data-i="address">${v(I().address)}</textarea></label>
      <label class="field"><span>${t("cs.set.mail")}</span><input type="email" data-i="mail" value="${v(I().mail)}"></label>
      <label class="field"><span>${t("cs.set.orgCode")}</span><input type="text" data-i="org" value="${v(I().org)}"></label>
      ${SOCIALS.map((k) => html`<label class="field"><span>${t(`cs.set.soc.${k}`)}</span><input type="url" data-soc="${k}" value="${v(I().socials?.[k])}" placeholder="https://"></label>`)}</div></section>
    <section class="card cs-c6"><div class="card-head"><div><h2>${t("cs.set.langs")}</h2><div class="hint">${t("cs.set.langsHint")}</div></div></div><div class="card-body stack" style="gap:10px">
      <label class="field"><span>${t("cs.set.mainLang")}</span><select data-mainlang>${LANGS.map((l) => html`<option value="${l}" ${l === (D().lang || "fr") ? "selected" : ""}>${LANG_NAMES[l]}</option>`)}</select></label>
      <div class="cs-chips">${LANGS.map((l) => html`<label class="cs-chipbox"><input type="checkbox" data-lang="${l}" ${(D().langs || [D().lang || "fr"]).includes(l) ? "checked" : ""} ${l === (D().lang || "fr") ? "disabled" : ""}>${LANG_NAMES[l]}</label>`)}</div></div></section>
    <section class="card cs-c6"><div class="card-head"><h2>${t("cs.set.visibility")}</h2></div><div class="card-body stack" style="gap:10px">
      <label class="cs-tog"><input type="checkbox" data-s="index" ${SET().index !== false ? "checked" : ""}><span>${t("cs.set.index")}<small>${t("cs.set.indexHint")}</small></span></label>
      <label class="cs-tog"><input type="checkbox" data-s="contact" ${SET().contact !== false ? "checked" : ""}><span>${t("cs.set.contact")}<small>${t("cs.set.contactHint")}</small></span></label>
      <label class="cs-tog"><input type="checkbox" data-s="membersArea" ${SET().membersArea !== false ? "checked" : ""}><span>${t("cs.set.membersArea")}<small>${t("cs.set.membersAreaHint")}</small></span></label></div></section>
    <section class="card cs-c6"><div class="card-head"><div><h2>${t("cs.set.legal")}</h2><div class="hint">${t("cs.set.legalHint")}</div></div></div><div class="card-body cs-grid2">
      <label class="field"><span>${t("cs.set.publisher")}</span><input type="text" data-l="publisher" value="${v(I().legal?.publisher)}"></label>
      <label class="field"><span>${t("cs.set.director")}</span><input type="text" data-l="director" value="${v(I().legal?.director)}"></label>
      <label class="field"><span>${t("cs.set.siret")}</span><input type="text" data-l="siret" value="${v(I().legal?.siret)}" inputmode="numeric"></label></div></section>
    <section class="card cs-c6"><div class="card-head"><div><h2>${t("cs.set.data")}</h2><div class="hint">${t("cs.set.dataHint")}</div></div></div><div class="card-body stack" style="gap:10px">
      <label class="cs-tog"><input type="checkbox" data-pd="results" ${PD().results !== false ? "checked" : ""}><span>${t("cs.set.results")}</span></label>
      <label class="field"><span>${t("cs.set.ranking")}</span><select data-pd="ranking">${["members", "public", "off"].map((k) => html`<option value="${k}" ${(PD().ranking || "members") === k ? "selected" : ""}>${t(`cs.set.ranking.${k}`)}</option>`)}</select></label>
      <label class="field"><span>${t("cs.set.games")}</span><select data-pd="games">${["members", "public"].map((k) => html`<option value="${k}" ${(PD().games || "members") === k ? "selected" : ""}>${t(`cs.set.games.${k}`)}</option>`)}</select></label>
      <label class="field"><span>${t("cs.set.minors")}</span><select data-pd="minors">${["initial", "full"].map((k) => html`<option value="${k}" ${(PD().minors || "initial") === k ? "selected" : ""}>${t(`cs.set.minors.${k}`)}</option>`)}</select></label>
      <div class="field"><span class="flabel">${t("cs.set.hidden")}</span><small class="hint">${t("cs.set.hiddenHint")}</small>
        <div class="row" style="gap:6px"><input type="text" data-hid-in placeholder="${t("cs.set.hiddenPh")}" style="flex:1 1 160px"><button type="button" class="btn btn-sm" data-hid-add>${t("cs.set.hiddenAdd")}</button></div>
        <ul class="cs-hidden" data-hid></ul></div></div></section>
    ${isEvent ? html`<section class="card cs-c6"><div class="card-head"><h2>${t("cs.set.event")}</h2></div><div class="card-body cs-grid2">
      <label class="field"><span>${t("cs.set.evStart")}</span><input type="date" data-ev="start" value="${v(D().event?.start)}"></label>
      <label class="field"><span>${t("cs.set.evEnd")}</span><input type="date" data-ev="end" value="${v(D().event?.end)}"></label>
      <label class="field cs-span2"><span>${t("cs.set.evPlace")}</span><input type="text" data-ev="place" value="${v(D().event?.place)}"></label></div></section>` : ""}
    ${!isSub && S.rights.site ? html`<section class="card cs-c6"><div class="card-head"><div><h2>${t("cs.set.subs")}</h2><div class="hint">${t("cs.set.subsHint")}</div></div></div><div class="card-body stack" style="gap:10px">
      ${subs.length ? html`<ul class="cs-subs">${subs.map((s) => html`<li><b>${s.name || s.sub}</b> <span class="muted">${S.host()}${S.base}/${s.sub}</span></li>`)}</ul>` : html`<p class="muted">${t("cs.set.noSubs")}</p>`}
      <div class="cs-grid2"><label class="field"><span>${t("cs.set.subTitle")}</span><input type="text" data-sub-title></label>
        <label class="field"><span>${t("cs.set.subName")}</span><span class="cs-addr-in"><span>${S.base}/</span><input type="text" data-sub-name autocomplete="off"></span></label></div>
      <div class="row"><span class="muted" data-sub-st></span><span class="cs-sp"></span><button type="button" class="btn btn-sm btn-primary" data-sub-add>${ic("plus", 14)} ${t("cs.set.subAdd")}</button></div></div></section>` : ""}
    ${auth.session()?.admin && S.rights.site ? html`<section class="card cs-c6"><div class="card-head"><div><h2>${t("cs.imp.set")}</h2><div class="hint">${t("cs.imp.setHint")}</div></div>
      <button type="button" class="btn btn-sm" data-import>${ic("upload", 14)} ${t("cs.imp.set")}</button></div></section>` : ""}
    </div>`;
  $("[data-import]", el)?.addEventListener("click", async () => (await import("./importsite.js")).openImport({ org: ctx.org, S, onDone: () => ctx.restart?.() }));

  const ch = (fn, tag) => S.change(fn, { tag });
  $$("[data-d]", el).forEach((x) => x.addEventListener("input", () => ch(() => { D()[x.dataset.d] = x.value; }, `set|${x.dataset.d}`)));
  $$("[data-i]", el).forEach((x) => x.addEventListener("input", () => ch(() => { I()[x.dataset.i] = x.value; }, `set|i.${x.dataset.i}`)));
  $$("[data-soc]", el).forEach((x) => x.addEventListener("change", () => ch(() => { I().socials ||= {}; const u = x.value.trim(); if (u) I().socials[x.dataset.soc] = /^https:\/\//.test(u) ? u : `https://${u.replace(/^http:\/\//, "")}`; else delete I().socials[x.dataset.soc]; x.value = I().socials[x.dataset.soc] || ""; })));
  $$("[data-l]", el).forEach((x) => x.addEventListener("input", () => ch(() => { I().legal ||= {}; I().legal[x.dataset.l] = x.value; }, `set|l.${x.dataset.l}`)));
  $$("[data-s]", el).forEach((x) => x.addEventListener("change", () => ch(() => { SET()[x.dataset.s] = x.checked; })));
  $$("[data-pd]", el).forEach((x) => x.addEventListener("change", () => ch(() => { PD()[x.dataset.pd] = x.type === "checkbox" ? x.checked : x.value; })));
  $$("[data-ev]", el).forEach((x) => x.addEventListener("change", () => ch(() => { D().event ||= {}; D().event[x.dataset.ev] = x.value; })));
  $("[data-mainlang]", el).addEventListener("change", (e) => { ch(() => { D().lang = e.target.value; D().langs = [...new Set([e.target.value, ...(D().langs || [])])]; }); render(el, S, ctx); });
  $$("[data-lang]", el).forEach((x) => x.addEventListener("change", () => ch(() => {
    const L = new Set(D().langs || [D().lang || "fr"]);
    if (x.checked) L.add(x.dataset.lang); else L.delete(x.dataset.lang);
    D().langs = LANGS.filter((l) => L.has(l) || l === D().lang);
  })));
  // runners left out
  const drawHidden = () => {
    const box = $("[data-hid]", el);
    box.innerHTML = html`${(SET().hidden || []).map((id) => html`<li><code>${id}</code><button type="button" class="cs-icon-btn" data-hid-del="${id}" aria-label="${t("cs.del")}" title="${t("cs.del")}">${ic("x", 14)}</button></li>`)}`;
    $$("[data-hid-del]", box).forEach((b) => b.addEventListener("click", () => { ch(() => { SET().hidden = (SET().hidden || []).filter((x) => x !== b.dataset.hidDel); }); drawHidden(); }));
  };
  drawHidden();
  $("[data-hid-add]", el).addEventListener("click", () => {
    const inp = $("[data-hid-in]", el), id = inp.value.trim().replace(/\s+/g, "");
    if (!/^[A-Za-z0-9_-]{1,40}$/.test(id)) { toast(t("cs.set.hiddenBad")); return; }
    ch(() => { SET().hidden = [...new Set([...(SET().hidden || []), id])]; });
    inp.value = ""; drawHidden();
  });

  // the address
  const nameIn = $("[data-name]", el);
  if (nameIn) {
    const st = $("[data-namest]", el), go = $("[data-rename]", el);
    const check = debounce(async () => {
      const n = nameIn.value.trim().toLowerCase();
      const r = await checkName(n, S.key, S.meta.slug);
      if (nameIn.value.trim().toLowerCase() !== n) return;
      st.dataset.st = r || "free";
      st.textContent = t(`cs.name.${r || "free"}`, { name: n });
      go.disabled = !!r;
    }, 350);
    nameIn.addEventListener("input", () => { nameIn.value = nameIn.value.toLowerCase().replace(/[^a-z0-9-]/g, ""); st.textContent = "…"; go.disabled = true; check(); });
    go.addEventListener("click", async () => {
      const n = nameIn.value.trim();
      if (!(await confirmBox(t("cs.set.renameAsk", { old: S.meta.slug, name: n }), { ok: t("cs.set.rename") }))) return;
      go.disabled = true;
      try {
        await S.flush();
        const j = await sites.rename(S.key, n);
        S.meta = { ...S.meta, ...(j.meta || {}), slug: n }; S.base = `/${n}`;
        toast(t("cs.set.renamed", { name: n }));
        ctx.redrawStrip?.();
        render(el, S, ctx);
      } catch (e) { toast(errText(e)); go.disabled = false; }
    });
  }
  // a sub-site
  const subT = $("[data-sub-title]", el), subN = $("[data-sub-name]", el);
  if (subT) {
    let touched = false;
    const sst = $("[data-sub-st]", el);
    subT.addEventListener("input", () => { if (!touched) subN.value = slugify(subT.value, 40); });
    subN.addEventListener("input", () => { touched = true; subN.value = subN.value.toLowerCase().replace(/[^a-z0-9-]/g, ""); });
    $("[data-sub-add]", el).addEventListener("click", async (e) => {
      const name = subN.value.trim(), title = subT.value.trim();
      if (!title || !SLUG.test(name)) { sst.textContent = t("cs.set.subBad"); return; }
      if ((D().pages || []).some((p) => p.slug === name)) { sst.textContent = t("cs.set.subTaken"); return; }
      e.target.disabled = true;
      try {
        const texts = serverTexts(await siteTexts(D().lang || "fr"), "event", { name: title, lang: D().lang || "fr", theme: D().theme });
        const j = await sites.addSub(S.key, { name, model: "event", texts });
        toast(t("cs.set.subMade", { name: title }));
        const [path, qs] = location.hash.split("?"); const q = new URLSearchParams(qs || "");
        q.set("ss", j.key); q.set("sw", "pages");
        history.replaceState(null, "", `${path}?${q}`);
        ctx.restart?.();
      } catch (err) { sst.textContent = errText(err); e.target.disabled = false; }
    });
  }
  return {};
}

export { raw };
