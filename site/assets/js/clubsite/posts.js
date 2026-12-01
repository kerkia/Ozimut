// Club sites' builder › Actualités: the site's articles by state (drafts, to review, published), and an article's editor —
// title, address, date, author, cover, summary, text, categories, pinned, its other languages' versions —, saved, proposed or
// published by the site's rule: an editor's article waits for a webmaster's review when the site asks for it
// (settings.review), else it is published at once.

import { html, raw, $, $$ } from "../util.js";
import { t, tn } from "../i18n.js";
import { slugify } from "../sitekit/util.js";
import { sites, errText, imgUrl } from "./api.js";
import { ic, toast, when, day } from "./ui.js";
import { richEditor } from "./rich.js";
import { pickImage } from "./upload.js";
import { confirmBox } from "../askbox.js";

const STATES = ["", "draft", "proposed", "published"];
let filter = "";

export async function render(el, S, ctx) {
  if (!S.posts) { el.innerHTML = html`<div class="boot"><div class="spinner"></div></div>`; try { S.posts = (await sites.posts(S.key)).posts || []; } catch (e) { el.innerHTML = html`<div class="notice">${errText(e)}</div>`; return; } }
  const q = new URLSearchParams(location.hash.split("?")[1] || "");
  if (q.get("art")) return editor(el, S, q.get("art") === "new" ? null : q.get("art"), () => render(el, S, ctx));
  const review = !!S.doc.settings?.review;
  const list = () => S.posts.filter((p) => !filter || p.state === filter).sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || String(b.at || b.updated || "").localeCompare(String(a.at || a.updated || "")));
  const count = (s) => S.posts.filter((p) => !s || p.state === s).length;
  el.innerHTML = html`<div class="cs-sec-h"><div><h2>${t("cs.sec.actualites")}</h2><p class="muted">${t(review ? "cs.news.ledeReview" : "cs.news.lede")}</p></div>
      <button type="button" class="btn btn-primary" data-new>${ic("plus", 15)} ${t("cs.news.new")}</button></div>
    <div class="cs-seg cs-filter" role="group">${STATES.map((s) => html`<button type="button" data-f="${s}" aria-pressed="${filter === s}">${t(`cs.news.f.${s || "all"}`)} <span class="muted">${count(s)}</span></button>`)}</div>
    <div class="card"><div data-list></div></div>`;
  const draw = () => {
    const L = list();
    $("[data-list]", el).innerHTML = L.length ? html`<ul class="cs-posts">${L.map((p) => html`<li data-id="${p.id}" tabindex="0">
        <span class="cs-post-cover">${p.cover ? html`<img alt="" loading="lazy" src="${imgUrl(p.cover, S.base, true)}">` : html`<span>${ic("news", 20)}</span>`}</span>
        <span class="grow"><b>${p.title || t("cs.news.untitled")}</b>${p.pinned ? html` <span class="tag">${ic("pin", 11)} ${t("cs.news.pinned")}</span>` : ""}
          <small>${p.summary || ""}</small>
          <small class="muted">${[p.author, p.at ? day(p.at) : "", (p.cats || []).join(", ")].filter(Boolean).join(" · ")}</small></span>
        <span class="tag cs-pst-${p.state}">${t(`cs.news.st.${p.state}`)}</span></li>`)}</ul>`
      : html`<p class="empty">${t(filter ? "cs.news.noneHere" : "cs.news.none")}</p>`;
  };
  draw();
  $$("[data-f]", el).forEach((b) => b.addEventListener("click", () => { filter = b.dataset.f; $$("[data-f]", el).forEach((x) => x.setAttribute("aria-pressed", String(x === b))); draw(); }));
  const open = (id) => { setArt(id); editor(el, S, id, () => { setArt(""); render(el, S, ctx); }); };
  $("[data-new]", el).addEventListener("click", () => open("new"));
  $("[data-list]", el).addEventListener("click", (e) => { const li = e.target.closest("[data-id]"); if (li) open(li.dataset.id); });
  $("[data-list]", el).addEventListener("keydown", (e) => { const li = e.target.closest("[data-id]"); if (li && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); open(li.dataset.id); } });
  return {};
}
function setArt(id) {
  const [path, qs] = location.hash.split("?"); const q = new URLSearchParams(qs || "");
  if (id) q.set("art", id); else q.delete("art");
  history.replaceState(null, "", `${path}${q.toString() ? `?${q}` : ""}`);
}

async function editor(el, S, id, back) {
  if (id === "new") id = null;
  el.innerHTML = html`<div class="boot"><div class="spinner"></div></div>`;
  let P = { title: "", slug: "", summary: "", html: "", cover: "", cats: [], pinned: false, author: "", at: "", state: "draft", tr: {} };
  if (id) { try { P = { ...P, ...(await sites.post(S.key, id)).post }; } catch (e) { el.innerHTML = html`<div class="notice">${errText(e)}</div>`; return; } }
  const langs = (S.doc.langs || []).filter((l) => l !== (S.doc.lang || "fr"));
  const review = !!S.doc.settings?.review;
  let lang = "", slugTouched = !!P.slug, dirty = false, rich;
  const cats = [...new Set((S.posts || []).flatMap((x) => x.cats || []))];
  function draw() {
    const tr = lang ? (P.tr?.[lang] || {}) : null;
    el.innerHTML = html`<div class="cs-sec-h"><div><button type="button" class="btn btn-sm btn-ghost" data-back>‹ ${t("cs.sec.actualites")}</button>
        <h2>${P.title || t("cs.news.new")}</h2><p class="muted">${t(`cs.news.st.${P.state}`)}${P.updated ? ` · ${t("cs.news.saved", { at: when(P.updated) })}` : ""}</p></div>
      <div class="row cs-post-acts">
        <span class="muted" data-dirty></span>
        <button type="button" class="btn" data-save>${t("cs.news.save")}</button>
        ${P.state === "published" ? html`<button type="button" class="btn" data-act="unpublish">${t("cs.news.unpublish")}</button>`
          : S.rights.site || !review ? html`<button type="button" class="btn btn-primary" data-act="publish">${t("cs.news.publish")}</button>`
          : P.state !== "proposed" ? html`<button type="button" class="btn btn-primary" data-act="propose">${t("cs.news.propose")}</button>` : ""}
        ${id ? html`<button type="button" class="cs-icon-btn" data-del title="${t("cs.del")}" aria-label="${t("cs.del")}">${ic("trash")}</button>` : ""}</div></div>
      ${P.state === "proposed" && S.rights.site ? html`<div class="cs-note warn">${ic("info", 15)}<span>${t("cs.news.toReview", { who: P.author || "" })}</span></div>` : ""}
      <div class="cs-post-ed">
        <div class="card"><div class="card-body stack" style="gap:12px">
          ${langs.length ? html`<div class="cs-seg" role="group">${["", ...langs].map((l) => html`<button type="button" data-plang="${l}" aria-pressed="${l === lang}">${(l || S.doc.lang || "fr").toUpperCase()}</button>`)}</div>` : ""}
          <label class="field"><span>${t("cs.news.title")}</span><input type="text" data-k="title" value="${(tr ? tr.title : P.title) || ""}" placeholder="${tr ? P.title : ""}"></label>
          <label class="field"><span>${t("cs.news.summary")}</span><textarea data-k="summary" rows="2" placeholder="${tr ? P.summary : t("cs.news.summaryHint")}">${(tr ? tr.summary : P.summary) || ""}</textarea></label>
          <div class="field"><span class="flabel">${t("cs.news.text")}</span><div data-rich></div></div></div></div>
        <div class="card"><div class="card-body stack" style="gap:12px">
          <label class="field"><span>${t("cs.news.slug")}</span><span class="cs-addr-in"><span>${S.base}/a/</span><input type="text" data-k="slug" value="${P.slug || ""}"></span></label>
          <div class="field"><span class="flabel">${t("cs.news.cover")}</span><div class="cs-imgfield"><button type="button" class="cs-imgthumb" data-cover>${P.cover ? html`<img alt="" src="${imgUrl(P.cover, S.base, true)}">` : html`<span>${ic("media", 22)}</span>`}</button>
            ${P.cover ? html`<button type="button" class="btn btn-sm btn-ghost" data-cover-clear>${t("cs.form.imgClear")}</button>` : ""}</div></div>
          <label class="field"><span>${t("cs.news.date")}</span><input type="date" data-k="at" value="${String(P.at || "").slice(0, 10)}"><small class="hint">${t("cs.news.dateHint")}</small></label>
          <label class="field"><span>${t("cs.news.author")}</span><input type="text" data-k="author" value="${P.author || ""}"></label>
          <label class="field"><span>${t("cs.news.cats")}</span><input type="text" data-k="cats" value="${(P.cats || []).join(", ")}" list="cs-pcats"><datalist id="cs-pcats">${cats.map((c) => html`<option value="${c}">`)}</datalist><small class="hint">${t("cs.news.catsHint")}</small></label>
          <label class="cs-tog"><input type="checkbox" data-k="pinned" ${P.pinned ? "checked" : ""}><span>${t("cs.news.pin")}<small>${t("cs.news.pinHint")}</small></span></label>
        </div></div></div>`;
    rich = richEditor($("[data-rich]", el), (tr ? tr.html : P.html) || "", (v) => edit("html", v), { S, rows: 12, label: t("cs.news.text") });
    bind();
    mark();
  }
  const mark = () => { const d = $("[data-dirty]", el); if (d) d.textContent = dirty ? t("cs.save.dirty") : ""; };
  function edit(k, v) {
    if (lang && ["title", "summary", "html"].includes(k)) { P.tr ||= {}; P.tr[lang] ||= {}; P.tr[lang][k] = v; }
    else {
      P[k] = v;
      if (k === "title" && !slugTouched) { P.slug = slugify(v, 60); const s = $("[data-k=slug]", el); if (s) s.value = P.slug; }
    }
    dirty = true; mark();
  }
  async function save() {
    const body = { title: P.title, slug: P.slug, summary: P.summary, html: P.html, cover: P.cover || "", cats: P.cats || [], pinned: !!P.pinned,
      author: P.author || "", ...(P.at ? { at: P.at } : {}), tr: P.tr || {} };
    const j = id ? await sites.savePost(S.key, id, body) : await sites.addPost(S.key, body);
    const post = j.post || j;
    if (!id) { id = post.id; setArt(id); }
    P = { ...P, ...post };
    dirty = false;
    S.posts = [summary(P), ...(S.posts || []).filter((x) => x.id !== P.id)];
    S.emit("posts");
    return post;
  }
  function bind() {
    $("[data-back]", el).addEventListener("click", async () => {
      if (dirty && !(await confirmBox(t("cs.news.leave"), { ok: t("cs.news.leaveOk") }))) return;
      back();
    });
    $$("[data-plang]", el).forEach((b) => b.addEventListener("click", () => { lang = b.dataset.plang; draw(); }));
    $$("[data-k]", el).forEach((x) => x.addEventListener(x.type === "checkbox" || x.type === "date" ? "change" : "input", () => {
      const k = x.dataset.k;
      if (k === "slug") { slugTouched = true; P.slug = slugify(x.value, 60); dirty = true; mark(); return; }
      if (k === "cats") { edit("cats", x.value.split(",").map((s) => s.trim()).filter(Boolean)); return; }
      edit(k, x.type === "checkbox" ? x.checked : x.value);
    }));
    $("[data-k=slug]", el)?.addEventListener("change", (e) => { e.target.value = P.slug; });
    $("[data-cover]", el).addEventListener("click", async () => { const r = await pickImage(S, P.cover || ""); if (r == null) return; P.cover = r; dirty = true; draw(); });
    $("[data-cover-clear]", el)?.addEventListener("click", () => { P.cover = ""; dirty = true; draw(); });
    $("[data-save]", el).addEventListener("click", async (e) => {
      if (!P.title.trim()) { toast(t("cs.news.needTitle")); return; }
      e.target.disabled = true;
      try { await save(); toast(t("cs.news.savedToast")); draw(); } catch (err) { toast(errText(err)); e.target.disabled = false; }
    });
    $$("[data-act]", el).forEach((b) => b.addEventListener("click", async () => {
      if (!P.title.trim()) { toast(t("cs.news.needTitle")); return; }
      b.disabled = true;
      try {
        if (dirty || !id) await save();
        const j = await sites.postAct(S.key, id, b.dataset.act);
        P = { ...P, ...(j.post || {}) };
        S.posts = [summary(P), ...(S.posts || []).filter((x) => x.id !== P.id)];
        S.emit("posts");
        toast(t(`cs.news.done.${P.state}`));
        draw();
      } catch (err) { toast(errText(err)); b.disabled = false; }
    }));
    $("[data-del]", el)?.addEventListener("click", async () => {
      if (!(await confirmBox(t("cs.news.delAsk", { title: P.title }), { ok: t("cs.del") }))) return;
      try { await sites.delPost(S.key, id); S.posts = (S.posts || []).filter((x) => x.id !== id); S.emit("posts"); toast(t("cs.news.deleted")); back(); }
      catch (err) { toast(errText(err)); }
    });
    el.onkeydown = ((e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); $("[data-save]", el)?.click(); } });
  }
  draw();
}
const summary = (p) => ({ id: p.id, slug: p.slug, title: p.title, summary: p.summary, state: p.state, at: p.at, author: p.author, cover: p.cover,
  cats: p.cats, pinned: p.pinned, updated: p.updated || new Date().toISOString(), mine: true, html: p.html, tr: p.tr });

export { raw, tn };
