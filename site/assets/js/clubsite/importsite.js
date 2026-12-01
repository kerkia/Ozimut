// Club sites' builder: « Importer un site » (administrators; owner, 2026-12-01 — how the first real clubs' sites are loaded).
// Several files at once, or a folder: one site.json (a site document, docs/sites/design.md), its pictures, and an optional
// posts.json (an array of articles). In both, a picture is written "file:<file name>" — any image field at any depth,
// identity.logo / logoDark / mark, and <img src="file:…"> inside rich text: each is sent to the site's library (made
// ≤ 2 400 px with its thumbnail, as Médias does; its alt the block's own `alt` when it has one) and replaced by its
// "img:<sha>" (in rich text its address). The articles are created as drafts; then the draft is saved. Nothing is published.
// A site that does not exist yet is created first (POST /api/sites, the model from doc.kind, the document's name proposed
// as the address). An administrator's private preview (docs/sites/design.md « Private previews ») is given by its `key`: its
// earlier articles are replaced, `ref` (the association's code) becomes doc.identity.org, and with `publish` the site is
// published at once and its address shown.

import { html, raw, $ } from "../util.js";
import { t } from "../i18n.js";
import { slugify } from "../sitekit/util.js";
import { SITE_MODELS } from "../sitekit/schema.js";
import { sites, errText } from "./api.js";
import { dialog, ic } from "./ui.js";
import { createStore } from "./state.js";
import { uploadImage } from "./upload.js";
import { bar, setBar } from "../waitbar.js";
import { confirmBox } from "../askbox.js";

const IMG = /\.(jpe?g|png|webp|gif)$/i;
const REF = /^file:(.+)$/;
const SRC = /(src\s*=\s*["'])file:([^"']+)(["'])/gi;
const base = (n) => decodeURIComponent(String(n).split(/[\\/]/).pop()).trim().toLowerCase();

/** Every "file:" name of a value, with the alt beside it when its object has one. */
function collect(v, out, alt = "") {
  if (typeof v === "string") {
    const m = REF.exec(v.trim());
    if (m) { const k = base(m[1]); if (!out.get(k)) out.set(k, alt); }       // the first alt text found
    for (const x of v.matchAll(SRC)) { const k = base(x[2]); if (!out.has(k)) out.set(k, ""); }
  } else if (Array.isArray(v)) v.forEach((x) => collect(x, out, ""));
  else if (v && typeof v === "object") { const a = typeof v.alt === "string" ? v.alt : ""; for (const x of Object.values(v)) collect(x, out, a); }
}
/** The value with its "file:" names replaced (map: name → sha; a name not sent: "" for a ref, the <img> left out). */
function replace(v, map, imgBase) {
  if (typeof v === "string") {
    const m = REF.exec(v.trim());
    if (m) { const sha = map.get(base(m[1])); return sha ? `img:${sha}` : ""; }
    if (!v.includes("file:")) return v;
    return v.replace(/<img\b[^>]*>/gi, (tag) => {
      let gone = false;
      const out = tag.replace(SRC, (all, a, name, z) => { const sha = map.get(base(name)); if (!sha) { gone = true; return all; } return `${a}${imgBase}/_img/${sha}${z}`; });
      return gone ? "" : out;
    });
  }
  if (Array.isArray(v)) return v.map((x) => replace(x, map, imgBase));
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, replace(x, map, imgBase)]));
  return v;
}
const readJson = async (f) => { try { return JSON.parse(await f.text()); } catch (e) { throw Object.assign(new Error("json"), { code: "json", name: f.name }); } };

/**
 * The dialog. ctx: { org } and, to replace an existing site's draft, { S } (the store of the site open) — or { key } (an existing
 * site by its key, no org: a private preview), with { ref } (copied into doc.identity.org) and { publish } (published once
 * imported, its address shown); onDone(key) once imported (the summary closed).
 */
export function openImport({ org = null, S = null, key: siteKey = "", ref = "", publish = false, onDone }) {
  let files = [];
  const d = dialog({
    title: t("cs.imp.title"), cls: "wide",
    body: html`<p class="muted">${t("cs.imp.lede")}</p>
      <div class="row" style="margin:12px 0">
        <label class="btn">${ic("upload", 15)} ${t("cs.imp.files")}<input type="file" multiple hidden data-files accept=".json,image/jpeg,image/png,image/webp,image/gif"></label>
        <label class="btn">${ic("pages", 15)} ${t("cs.imp.folder")}<input type="file" hidden data-folder webkitdirectory multiple></label>
        <span class="muted" data-picked></span></div>
      <div data-imp-msg></div><div data-imp-wait></div><div data-imp-sum></div>`.s,
    foot: html`<button type="button" class="btn" data-close>${t("cs.cancel")}</button><button type="button" class="btn btn-primary" data-go disabled>${t("cs.imp.go")}</button>`.s,
    // a site given by its key: its list is drawn again however the dialog is closed once the import is done
    onClose: () => { if (finished && siteKey) onDone?.(finished); },
  });
  const el = d.el, go = $("[data-go]", el), msg = $("[data-imp-msg]", el), wait = $("[data-imp-wait]", el);
  const take = (list) => {
    files = [...list];
    $("[data-picked]", el).textContent = t("cs.imp.picked", { n: files.length, img: files.filter((f) => IMG.test(f.name)).length });
    const site = files.find((f) => f.name.toLowerCase() === "site.json");
    msg.innerHTML = site ? "" : html`<div class="cs-note warn">${ic("alert", 15)}<span>${t("cs.imp.noSite")}</span></div>`.s;
    go.disabled = !site;
  };
  $("[data-files]", el).addEventListener("change", (e) => take(e.target.files));
  $("[data-folder]", el).addEventListener("change", (e) => take(e.target.files));
  const step = (label, frac) => { wait.innerHTML = html`<div class="cs-wait">${raw(bar(frac))}<span>${label}</span></div>`.s; };

  let finished = null;
  go.addEventListener("click", async () => {
    if (finished) { d.close(); if (!siteKey) onDone?.(finished); return; }
    if ((S || siteKey) && !(await confirmBox(t(siteKey ? "cs.pv.replaceAsk" : "cs.imp.replaceAsk"), { ok: t("cs.imp.replace") }))) return;
    go.disabled = true; msg.innerHTML = "";
    const sum = { images: 0, missing: [], failed: [], posts: 0, problems: 0 };
    let key = S?.key || siteKey, store = S, made = null, own = null, link = "";
    try {
      const doc = await readJson(files.find((f) => f.name.toLowerCase() === "site.json"));
      const pf = files.find((f) => f.name.toLowerCase() === "posts.json");
      const pj = pf ? await readJson(pf) : [];
      const posts = Array.isArray(pj) ? pj : Array.isArray(pj?.posts) ? pj.posts : null;
      if (!posts) throw Object.assign(new Error("json"), { code: "json", name: pf.name });
      // a site given by its key (a private preview): its store, its earlier articles dropped (the import replaces them)
      if (!store && siteKey) {
        step(t("cs.imp.saving"), null);
        const g = await sites.get(siteKey);
        own = createStore({ key: siteKey, meta: g.meta, draft: g.draft, url: g.url });
        store = own;
        for (const p of (await sites.posts(siteKey)).posts || []) await sites.delPost(siteKey, p.id).catch(() => {});
      }
      // the site, made first when there is none
      if (!store) {
        step(t("cs.imp.creating"), null);
        const model = SITE_MODELS[doc.kind] ? doc.kind : "club";
        const texts = { name: doc.name || org.name, short: doc.short || "", tagline: doc.tagline || "", lang: doc.lang || "fr" };
        const want = slugify(doc.slug || doc.short || doc.name || org.name, 40);
        try { made = await sites.create({ org: org.id, model, name: want, texts }); }
        catch (e) { if (["taken", "reserved", "invalid"].includes(e.code)) made = await sites.create({ org: org.id, model, texts }); else throw e; }
        key = made.key;
        store = createStore({ key, meta: made.meta, draft: made.draft, url: `/${made.meta?.slug || want}` });
      }
      // the pictures
      const want = new Map();
      collect(doc, want); collect(posts, want);
      const byName = new Map(files.filter((f) => IMG.test(f.name)).map((f) => [base(f.name), f]));
      const map = new Map();
      let i = 0;
      for (const [name, alt] of want) {
        i++;
        step(t("cs.imp.images", { i, n: want.size }), i / (want.size + 1));
        const f = byName.get(name);
        if (!f) { sum.missing.push(name); continue; }
        try { const up = await uploadImage(store, f, { alt }); map.set(name, up.sha); sum.images++; }
        catch (e) { sum.failed.push(`${name} (${errText(e)})`); }
      }
      const imgBase = store.base;
      const out = replace(doc, map, imgBase);
      delete out.demo; delete out.demoNote; delete out.demoData;
      if (ref) out.identity = { ...(out.identity && typeof out.identity === "object" ? out.identity : {}), org: ref };
      // the articles, as drafts
      i = 0;
      for (const p of posts) {
        i++;
        step(t("cs.imp.posts", { i, n: posts.length }), i / (posts.length + 1));
        const q = replace(p, map, imgBase);
        const body = { title: q.title || "", slug: q.slug || "", summary: q.summary || "", html: q.html || "", cover: q.cover || "", cats: q.cats || [],
          pinned: !!q.pinned, author: q.author || "", ...(q.at ? { at: q.at } : {}), tr: q.tr || {} };
        try { await sites.addPost(key, body); sum.posts++; } catch (e) { sum.failed.push(`${q.title || "?"} (${errText(e)})`); }
      }
      // the draft
      step(t("cs.imp.saving"), null);
      if (S) await S.flush().catch(() => {});
      const rev = S ? S.rev : own ? own.rev : made?.draft?.rev ?? 1;
      let r;
      try { r = await sites.saveDraft(key, out, rev); }
      catch (e) { if (e.status === 409 && e.data?.rev != null) r = await sites.saveDraft(key, out, e.data.rev); else throw e; }
      sum.problems = (r.problems || []).length;
      if (S) { S.replace(out, r.rev); S.posts = null; S.media = null; }
      else store.dispose();
      // published at once (a private preview: its link must work as soon as it is handed over)
      if (publish) {
        step(t("cs.pv.publishing"), null);
        const pr = await sites.publish(key, "import");
        link = `${location.origin}/${pr.meta?.slug || ""}`;
      }
      setBar($("progress", wait), 1);
      wait.innerHTML = "";
      $("[data-imp-sum]", el).innerHTML = html`<div class="cs-note ok">${ic("check", 15)}<span><b>${t("cs.imp.done")}</b>
        <small>${t("cs.imp.sumImages", { n: sum.images })} · ${t("cs.imp.sumPosts", { n: sum.posts })}${sum.problems ? ` · ${t("cs.imp.sumProblems", { n: sum.problems })}` : ""}</small></span></div>
        ${sum.missing.length ? html`<div class="cs-note warn">${ic("alert", 15)}<span>${t("cs.imp.sumMissing", { n: sum.missing.length })}<small>${sum.missing.join(", ")}</small></span></div>` : ""}
        ${sum.failed.length ? html`<div class="cs-note warn">${ic("alert", 15)}<span>${t("cs.imp.sumFailed", { n: sum.failed.length })}<small>${sum.failed.join(" · ")}</small></span></div>` : ""}
        ${link ? html`<div class="cs-note ok">${ic("check", 15)}<span><b>${t("cs.pv.published")}</b> <a href="${link}" target="_blank" rel="noopener noreferrer">${link}</a></span></div>` : ""}`.s;
      go.textContent = t(siteKey ? "cs.close" : "cs.imp.open"); go.disabled = false;
      const cancel = el.querySelector(".cs-dlg-f [data-close]"); if (cancel) cancel.textContent = t("cs.close");
      finished = key;
    } catch (e) {
      wait.innerHTML = "";
      msg.innerHTML = html`<div class="cs-note warn">${ic("alert", 15)}<span>${e.code === "json" ? t("cs.imp.badJson", { name: e.name || "" }) : errText(e)}</span></div>`.s;
      go.disabled = false;
      if ((made || own) && !S) store?.dispose?.();
    }
  });
}
