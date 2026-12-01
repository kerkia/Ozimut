// Club sites' builder › Lettre d'information (docs/sites/design.md « Newsletter »; the server: functions/_lib/newsletter.js): the
// subscribers (counted, listed, exported as CSV, one removed), the issues — written here (title, intro, articles of the site, one
// of the club's public albums, the coming dates, a closing), previewed exactly as the mail (the kit's letter.js, desktop or phone
// width), sent as a test to oneself, sent to every subscriber or scheduled, their sending followed —, and how the mail quotas work.
// « Préparer la lettre du mois » (POST …/letter/prefill, sitekit/letterprefill.js) makes or fills a draft from the club's data
// of a period, as parts the club rewrites. The « site » right (manager, webmaster); a private preview has no newsletter, but
// shows a prepared letter (nothing stored).

import { html, $, $$, downloadCsv } from "../util.js";
import { t, tn } from "../i18n.js";
import { renderLetter, TOPICS } from "../sitekit/letter.js";
import { defaultPeriod } from "../sitekit/letterprefill.js";
import { sites, errText } from "./api.js";
import { ic, toast, when, day } from "./ui.js";
import { richEditor } from "./rich.js";
import { confirmBox } from "../askbox.js";

let tab = "issues";

export async function render(el, S, ctx) {
  if (String(S.key).startsWith("pv-")) { previewOnly(el, S); return {}; }
  el.innerHTML = html`<div class="boot"><div class="spinner"></div></div>`;
  let L;
  try { L = await sites.letter(S.key); } catch (e) { el.innerHTML = html`<div class="notice">${errText(e)}</div>`; return {}; }
  if (!S.posts) { try { S.posts = (await sites.posts(S.key)).posts || []; } catch (e) { S.posts = []; } }
  const q = new URLSearchParams(location.hash.split("?")[1] || "");
  if (q.get("ln")) return issue(el, S, L, Number(q.get("ln")), () => render(el, S, ctx), ctx);

  const ok = L.subscribers.filter((s) => s.state === "ok"), pending = L.subscribers.filter((s) => s.state !== "ok");
  const lim = L.limits || {}, mail = L.mail || {};
  el.innerHTML = html`<div class="cs-sec-h"><div><h2>${t("cs.sec.lettre")}</h2><p class="muted">${t("cs.nl.lede")}</p></div>
      <div class="row"><button type="button" class="btn btn-primary" data-prep>${ic("mail", 15)} ${t("cs.nl.pf.btn")}</button>
      <button type="button" class="btn" data-new>${ic("plus", 15)} ${t("cs.nl.new")}</button></div></div>
    <div data-prepbox></div>
    ${L.open ? "" : html`<div class="notice info">${t("cs.nl.closed")} <button type="button" class="btn btn-sm" data-pages>${t("cs.sec.pages")}</button></div>`}
    <div class="cs-nl-figs">
      <div class="card cs-nl-fig"><b>${ok.length}</b><span>${tn("cs.nl.subs", ok.length)}</span>${pending.length ? html`<small class="muted">${tn("cs.nl.pending", pending.length)}</small>` : ""}</div>
      <div class="card cs-nl-fig"><b>${lim.monthUsed || 0} / ${lim.perMonth || 0}</b><span>${t("cs.nl.month")}</span><small class="muted">${t("cs.nl.perIssue", { n: lim.perIssue || 0 })}</small></div>
    </div>
    <details class="card cs-nl-quota"><summary>${ic("info", 16)} ${t("cs.nl.quota.h")}</summary>
      <p>${t("cs.nl.quota.text", { daily: mail.daily || 90, reserve: mail.reserve || 20 })}</p>
      <p>${t(mail.scaleway ? "cs.nl.quota.tem" : "cs.nl.quota.noTem")}</p><p class="muted">${t("cs.nl.quota.privacy")}</p></details>
    <div class="cs-seg cs-filter" role="group">
      <button type="button" data-tab="issues" aria-pressed="${tab === "issues"}">${t("cs.nl.tab.issues")} <span class="muted">${L.issues.length}</span></button>
      <button type="button" data-tab="subs" aria-pressed="${tab === "subs"}">${t("cs.nl.tab.subs")} <span class="muted">${L.subscribers.length}</span></button></div>
    <div class="card" data-body></div>`;
  $("[data-pages]", el)?.addEventListener("click", () => ctx.go("pages"));
  $("[data-new]", el).addEventListener("click", async () => {
    try { const r = await sites.letterNew(S.key, { agenda: true }); setLn(r.issue.n); issue(el, S, L, r.issue.n, () => render(el, S, ctx), ctx); }
    catch (e) { toast(errText(e)); }
  });
  $("[data-prep]", el).addEventListener("click", () => periodBox($("[data-prepbox]", el), S, L, async (fill) => {
    // the open draft (the newest) is filled, after a confirmation when it holds something; else a new draft
    const open = L.issues.find((x) => x.state === "draft");
    let n = 0;
    try {
      if (open) {
        const cur = (await sites.letterIssue(S.key, open.n)).issue;
        if (hasContent(cur) && !(await confirmBox(t("cs.nl.pf.ask", { n: open.n }), { ok: t("cs.nl.pf.replace") }))) return;
        await sites.letterSave(S.key, open.n, fillOf(fill)); n = open.n;
      } else n = (await sites.letterNew(S.key, fillOf(fill))).issue.n;
    } catch (e) { toast(errText(e)); return; }
    toast(t("cs.nl.pf.done")); setLn(n); issue(el, S, L, n, () => render(el, S, ctx), ctx);
  }));
  $$("[data-tab]", el).forEach((b) => b.addEventListener("click", () => { tab = b.dataset.tab; render(el, S, ctx); }));
  const body = $("[data-body]", el);
  if (tab === "subs") drawSubs(body, S, L, () => render(el, S, ctx));
  else drawIssues(body, S, L, (n) => { setLn(n); issue(el, S, L, n, () => render(el, S, ctx), ctx); });
  return {};
}

function setLn(n) {
  const [path, qs] = location.hash.split("?"); const q = new URLSearchParams(qs || "");
  if (n) q.set("ln", String(n)); else q.delete("ln");
  history.replaceState(null, "", `${path}${q.toString() ? `?${q}` : ""}`);
}
const stateTag = (x) => html`<span class="tag cs-nl-st-${x.state}">${t(`cs.nl.st.${x.state}`)}</span>`;

function drawIssues(body, S, L, open) {
  body.innerHTML = L.issues.length ? html`<ul class="cs-posts cs-nl-issues">${L.issues.map((x) => html`<li data-n="${x.n}" tabindex="0">
      <span class="cs-post-cover"><span>${ic("mail", 20)}</span></span>
      <span class="grow"><b>${t("cs.nl.no", { n: x.n })} · ${x.title || t("cs.nl.untitled")}</b>
        <small class="muted">${x.state === "sent" ? t("cs.nl.sentOn", { at: when(x.sentAt), n: x.total }) : x.state === "scheduled" ? t("cs.nl.schedOn", { at: when(x.sendAt) }) : x.at ? t("cs.nl.madeOn", { at: day(x.at) }) : ""}</small></span>
      ${stateTag(x)}</li>`)}</ul>` : html`<p class="empty">${t("cs.nl.none")}</p>`;
  body.addEventListener("click", (e) => { const li = e.target.closest("[data-n]"); if (li) open(Number(li.dataset.n)); });
  body.addEventListener("keydown", (e) => { const li = e.target.closest("[data-n]"); if (li && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); open(Number(li.dataset.n)); } });
}

function drawSubs(body, S, L, again) {
  const list = L.subscribers.slice().sort((a, b) => String(b.at).localeCompare(String(a.at)));
  body.innerHTML = html`<div class="row cs-nl-subs-h"><span class="muted grow">${t("cs.nl.subsNote")}</span>
      <button type="button" class="btn btn-sm" data-csv ${list.length ? "" : "disabled"}>${ic("download", 15)} ${t("cs.nl.csv")}</button></div>
    ${list.length ? html`<div class="table-wrap"><table class="data cs-nl-subs"><thead><tr><th>${t("cs.nl.col.mail")}</th><th>${t("cs.nl.col.topics")}</th>
      <th>${t("cs.nl.col.state")}</th><th>${t("cs.nl.col.since")}</th><th>${t("cs.nl.col.via")}</th><th></th></tr></thead><tbody>
      ${list.map((s) => html`<tr><td>${s.mail}</td><td>${(s.topics.length ? s.topics : ["all"]).map((k) => t(`cs.nl.topic.${k}`)).join(", ")}</td>
        <td>${t(s.state === "ok" ? "cs.nl.sub.ok" : "cs.nl.sub.pending")}</td><td>${day(s.okAt || s.at)}</td><td>${t(`cs.nl.via.${s.via === "account" ? "account" : "form"}`)}</td>
        <td><button type="button" class="cs-icon-btn" data-del="${s.h}" title="${t("cs.nl.remove")}" aria-label="${t("cs.nl.remove")}">${ic("trash", 16)}</button></td></tr>`)}
      </tbody></table></div>` : html`<p class="empty">${t("cs.nl.noSubs")}</p>`}`;
  $("[data-csv]", body)?.addEventListener("click", () => downloadCsv(`${(S.meta.slug || "site")}-abonnes.csv`,
    [t("cs.nl.col.mail"), t("cs.nl.col.topics"), t("cs.nl.col.state"), t("cs.nl.col.since"), t("cs.nl.col.via")],
    list.map((s) => [s.mail, s.topics.join(" "), s.state, String(s.okAt || s.at || "").slice(0, 10), s.via])));
  $$("[data-del]", body).forEach((b) => b.addEventListener("click", async () => {
    const s = list.find((x) => x.h === b.dataset.del);
    if (!(await confirmBox(t("cs.nl.removeAsk", { mail: s?.mail || "" }), { ok: t("cs.nl.remove") }))) return;
    try { await sites.letterUnsub(S.key, b.dataset.del); toast(t("cs.nl.removed")); again(); } catch (e) { toast(errText(e)); }
  }));
}

// ---- one issue ---------------------------------------------------------------------------------------------------------------
async function issue(el, S, L, n, back, ctx) {
  el.innerHTML = html`<div class="boot"><div class="spinner"></div></div>`;
  let X, albums = [], agenda = [], prog = null;
  try {
    const [r, a, g] = await Promise.all([sites.letterIssue(S.key, n), sites.letterAlbums(S.key).catch(() => ({ albums: [] })), sites.letterAgenda(S.key).catch(() => ({ agenda: [] }))]);
    X = r.issue; prog = r.progress; albums = a.albums || []; agenda = g.agenda || [];
  } catch (e) { el.innerHTML = html`<div class="notice">${errText(e)}</div>`; return {}; }
  const site = S.pub || S.doc;
  const editable = X.state === "draft";
  const published = (S.posts || []).filter((p) => p.state === "published");
  const offered = L.offered?.length ? L.offered : [];
  let width = 640, dirty = false, timer = 0, poll = 0;
  const parts = () => X.snap || {
    posts: (X.posts || []).map((id) => published.find((p) => p.id === id)).filter(Boolean),
    album: albums.find((a) => a.id === X.album) ? { ...albums.find((a) => a.id === X.album), photos: [] } : null,
    agenda: X.agenda ? agenda : [],
  };
  const mailOf = () => renderLetter(site, { ...X, sentAt: X.sentAt || new Date().toISOString() }, parts(),
    { origin: location.origin, base: S.base, lang: site.lang || "fr", unsub: `${location.origin}${S.base}/lettre`, web: `${location.origin}${S.base}/lettre/${X.n}` });

  el.innerHTML = html`<div class="cs-sec-h"><div><button type="button" class="btn btn-sm btn-ghost" data-back>‹ ${t("cs.sec.lettre")}</button>
      <h2>${t("cs.nl.no", { n: X.n })} · ${X.title || t("cs.nl.untitled")}</h2><p class="muted">${t(`cs.nl.st.${X.state}`)}<span data-dirty></span></p></div>
      <div class="row cs-post-acts">
        ${editable ? html`<button type="button" class="btn" data-save>${t("cs.save")}</button>` : ""}
        <button type="button" class="btn" data-test>${ic("mail", 15)} ${t("cs.nl.test")}</button>
        ${editable ? html`<button type="button" class="btn btn-primary" data-send>${ic("publish", 15)} ${t("cs.nl.send")}</button>` : ""}
        ${X.state === "scheduled" ? html`<button type="button" class="btn" data-cancel>${t("cs.nl.unschedule")}</button>` : ""}
        ${X.state !== "sending" ? html`<button type="button" class="cs-icon-btn" data-del title="${t("cs.nl.del")}" aria-label="${t("cs.nl.del")}">${ic("trash", 17)}</button>` : ""}
      </div></div>
    <div class="cs-nl-ed">
      <div class="cs-nl-form card">${editable ? form() : sentInfo()}</div>
      <div class="cs-nl-pv card"><div class="row"><b class="grow">${t("cs.nl.pv")}</b>
        <span class="cs-seg" role="group"><button type="button" data-w="640" aria-pressed="true" title="${t("cs.nl.pv.desk")}">${ic("desktop", 16)}</button><button type="button" data-w="375" aria-pressed="false" title="${t("cs.nl.pv.phone")}">${ic("phone", 16)}</button></span></div>
        <p class="muted cs-nl-subj" data-subj></p>
        <iframe class="cs-nl-frame" title="${t("cs.nl.pv")}" sandbox="allow-popups allow-popups-to-escape-sandbox" referrerpolicy="no-referrer"></iframe></div></div>`;

  function form() {
    const topics = X.topics || [];
    return html`<label class="field"><span>${t("cs.nl.f.title")}</span><input type="text" data-f="title" maxlength="160" value="${X.title || ""}"></label>
      <div class="field"><span class="flabel">${t("cs.nl.f.intro")}</span><div data-rich="intro"></div></div>
      ${(X.sections || []).map((x, i) => html`<fieldset class="cs-nl-set cs-nl-part" data-part="${i}"><legend>${t("cs.nl.part", { n: i + 1 })}</legend>
        <div class="row"><input type="text" class="grow" data-ptitle maxlength="120" value="${x.title || ""}" aria-label="${t("cs.nl.partTitle")}" placeholder="${t("cs.nl.partTitle")}">
          <button type="button" class="cs-icon-btn" data-pdel title="${t("cs.nl.partDel")}" aria-label="${t("cs.nl.partDel")}">${ic("trash", 16)}</button></div>
        <div data-prich></div></fieldset>`)}
      <div class="row"><button type="button" class="btn btn-sm" data-padd>${ic("plus", 14)} ${t("cs.nl.partAdd")}</button>
        <button type="button" class="btn btn-sm" data-prefill>${ic("mail", 14)} ${t("cs.nl.pf.btn")}</button></div>
      <div data-prepbox></div>
      <fieldset class="cs-nl-set"><legend>${t("cs.nl.f.posts")}</legend>
        ${published.length ? published.slice(0, 30).map((p) => html`<label class="cs-chk"><input type="checkbox" data-post="${p.id}" ${(X.posts || []).includes(p.id) ? "checked" : ""}>
          <span>${p.title || t("cs.news.untitled")} <small class="muted">${p.at ? day(p.at) : ""}</small></span></label>`) : html`<p class="muted">${t("cs.nl.noPosts")}</p>`}</fieldset>
      <label class="field"><span>${t("cs.nl.f.album")}</span><select data-f="album"><option value="">${t("cs.nl.noAlbum")}</option>
        ${albums.map((a) => html`<option value="${a.id}" ${a.id === X.album ? "selected" : ""}>${a.title}${a.date ? ` · ${day(a.date)}` : ""}</option>`)}</select>
        ${albums.length ? "" : html`<small class="muted">${t("cs.nl.albumsNone")}</small>`}</label>
      <label class="cs-chk"><input type="checkbox" data-f="agenda" ${X.agenda ? "checked" : ""}><span>${t("cs.nl.f.agenda")} <small class="muted">${tn("cs.nl.agendaN", agenda.length)}</small></span></label>
      ${offered.length > 1 ? html`<fieldset class="cs-nl-set"><legend>${t("cs.nl.f.topics")}</legend>${offered.map((k) => html`<label class="cs-chk"><input type="checkbox" data-topic="${k}" ${!topics.length || topics.includes(k) ? "checked" : ""}><span>${t(`cs.nl.topic.${k}`)}</span></label>`)}
        <small class="muted">${t("cs.nl.topicsNote")}</small></fieldset>` : ""}
      <div class="field"><span class="flabel">${t("cs.nl.f.closing")}</span><div data-rich="closing"></div></div>
      <div class="cs-nl-when"><span>${t("cs.nl.later")}</span><input type="date" data-day><input type="time" data-time value="18:00">
        <button type="button" class="btn" data-sched>${t("cs.nl.schedule")}</button></div>`;
  }
  function sentInfo() {
    const p = prog;
    return html`<p>${X.state === "scheduled" ? t("cs.nl.schedOn", { at: when(X.sendAt) }) : X.sentAt ? t("cs.nl.sentOn", { at: when(X.sentAt), n: X.total }) : ""}</p>
      ${p ? html`<div class="cs-nl-prog" data-prog>${progHtml(p)}</div>` : ""}
      ${X.state === "sent" ? html`<p><a class="btn btn-sm" href="${S.base}/lettre/${X.n}" target="_blank" rel="noopener">${ic("ext", 15)} ${t("cs.nl.online")}</a></p>` : ""}
      ${X.state === "scheduled" ? html`<p class="muted">${t("cs.nl.schedNote")}</p>` : ""}`;
  }
  const progHtml = (p) => html`<progress max="${p.total || 1}" value="${p.sent}"></progress>
    <p>${t("cs.nl.prog", { sent: p.sent, queued: p.queued, failed: p.failed, total: p.total })}</p>`;

  const frame = $(".cs-nl-frame", el);
  const draw = () => {
    const m = mailOf();
    $("[data-subj]", el).textContent = t("cs.nl.subject", { s: m.subject });
    frame.style.width = `${width}px`;
    frame.srcdoc = m.html;
  };
  const changed = () => { dirty = true; $("[data-dirty]", el).textContent = ` · ${t("cs.nl.unsaved")}`; clearTimeout(timer); timer = setTimeout(draw, 250); };
  if (editable) {
    richEditor($('[data-rich="intro"]', el), X.intro || "", (v) => { X.intro = v; changed(); }, { S, rows: 5, label: t("cs.nl.f.intro") });
    richEditor($('[data-rich="closing"]', el), X.closing || "", (v) => { X.closing = v; changed(); }, { S, rows: 3, label: t("cs.nl.f.closing") });
    $('[data-f="title"]', el).addEventListener("input", (e) => { X.title = e.target.value; changed(); });
    $$("[data-part]", el).forEach((box) => {
      const i = Number(box.dataset.part), x = X.sections[i];
      richEditor($("[data-prich]", box), x.html || "", (v) => { x.html = v; changed(); }, { S, rows: 5, label: x.title || t("cs.nl.part", { n: i + 1 }) });
      $("[data-ptitle]", box).addEventListener("input", (e) => { x.title = e.target.value; changed(); });
      $("[data-pdel]", box).addEventListener("click", async () => { X.sections.splice(i, 1); if (await save()) issue(el, S, L, X.n, back, ctx); });
    });
    $("[data-padd]", el).addEventListener("click", async () => {
      X.sections = [...(X.sections || []), { id: `s${Date.now().toString(36)}`, kind: "text", title: "", html: "" }];
      if (await save()) issue(el, S, L, X.n, back, ctx);
    });
    $("[data-prefill]", el).addEventListener("click", () => periodBox($("[data-prepbox]", el), S, L, async (fill) => {
      if (hasContent(X) && !(await confirmBox(t("cs.nl.pf.ask", { n: X.n }), { ok: t("cs.nl.pf.replace") }))) return;
      Object.assign(X, fillOf(fill));
      if (await save()) { toast(t("cs.nl.pf.done")); issue(el, S, L, X.n, back, ctx); }
    }));
    $('[data-f="album"]', el).addEventListener("change", (e) => { X.album = e.target.value; changed(); });
    $('[data-f="agenda"]', el).addEventListener("change", (e) => { X.agenda = e.target.checked; changed(); });
    $$("[data-post]", el).forEach((c) => c.addEventListener("change", () => { X.posts = $$("[data-post]:checked", el).map((x) => x.dataset.post); changed(); }));
    $$("[data-topic]", el).forEach((c) => c.addEventListener("change", () => {
      const on = $$("[data-topic]:checked", el).map((x) => x.dataset.topic);
      X.topics = on.length === offered.length ? [] : on; changed();
    }));
  }
  const save = async () => {
    if (!editable) return true;
    try {
      const r = await sites.letterSave(S.key, X.n, { title: X.title, intro: X.intro, sections: X.sections || [], closing: X.closing, posts: X.posts, album: X.album, agenda: X.agenda, topics: X.topics });
      Object.assign(X, r.issue); dirty = false; $("[data-dirty]", el).textContent = ""; return true;
    } catch (e) { toast(errText(e)); return false; }
  };
  $$("[data-w]", el).forEach((b) => b.addEventListener("click", () => { width = Number(b.dataset.w); $$("[data-w]", el).forEach((x) => x.setAttribute("aria-pressed", String(x === b))); draw(); }));
  $("[data-back]", el).addEventListener("click", async () => { clearInterval(poll); if (dirty) await save(); setLn(0); back(); });
  $("[data-save]", el)?.addEventListener("click", async () => { if (await save()) toast(t("cs.nl.saved")); });
  $("[data-test]", el).addEventListener("click", async () => {
    if (!(await save())) return;
    try { await sites.letterAct(S.key, X.n, "test"); toast(t("cs.nl.testSent")); } catch (e) { toast(errText(e)); }
  });
  const count = L.subscribers.filter((s) => s.state === "ok" && (!X.topics?.length || !s.topics.length || s.topics.some((k) => X.topics.includes(k)))).length;
  $("[data-send]", el)?.addEventListener("click", async () => {
    if (!(await save())) return;
    if (!(await confirmBox(tn("cs.nl.sendAsk", count), { ok: t("cs.nl.send") }))) return;
    try { const r = await sites.letterAct(S.key, X.n, "send"); toast(tn("cs.nl.queued", r.queued)); issue(el, S, L, X.n, back, ctx); }
    catch (e) { toast(sendErr(e)); }
  });
  $("[data-sched]", el)?.addEventListener("click", async () => {
    const d = $("[data-day]", el).value, h = $("[data-time]", el).value || "18:00";
    if (!d) { toast(t("cs.nl.dayFirst")); return; }
    if (!(await save())) return;
    try { await sites.letterAct(S.key, X.n, "send", { at: new Date(`${d}T${h}:00`).toISOString() }); toast(t("cs.nl.scheduled")); issue(el, S, L, X.n, back, ctx); }
    catch (e) { toast(sendErr(e)); }
  });
  $("[data-cancel]", el)?.addEventListener("click", async () => {
    try { await sites.letterAct(S.key, X.n, "cancel"); issue(el, S, L, X.n, back, ctx); } catch (e) { toast(errText(e)); }
  });
  $("[data-del]", el)?.addEventListener("click", async () => {
    if (!(await confirmBox(t(X.state === "sent" ? "cs.nl.delSentAsk" : "cs.nl.delAsk"), { ok: t("cs.nl.del") }))) return;
    try { await sites.letterDel(S.key, X.n); clearInterval(poll); setLn(0); back(); } catch (e) { toast(errText(e)); }
  });
  // the sending followed while messages wait in the queue
  if (prog && prog.queued) poll = setInterval(async () => {
    if (!el.isConnected) { clearInterval(poll); return; }
    try { const r = await sites.letterProgress(S.key, X.n); prog = r.progress; const box = $("[data-prog]", el); if (box && prog) box.innerHTML = progHtml(prog); if (!prog?.queued) clearInterval(poll); } catch (e) { /* next time */ }
  }, 10000);
  draw();
  return {};
}
// ---- « Préparer la lettre du mois » ------------------------------------------------------------------------------------------
const parisDay = () => new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Paris" });
const plain = (h) => String(h || "").replace(/<[^>]*>/g, "").trim();
/** Does a draft hold anything the club wrote or chose? */
const hasContent = (x) => !!(x && (String(x.title || "").trim() || plain(x.intro) || plain(x.closing) || (x.sections || []).some((s) => plain(s.html) || s.title)
  || (x.posts || []).length || x.album));
/** What a prepared letter puts in a draft (its closing and topics stay the club's). */
const fillOf = (f) => ({ title: f.title, intro: f.intro, sections: f.sections, posts: f.posts, album: f.album, agenda: f.agenda });
/** The period's fields (by default the last full month, or since the last issue sent) and « Préparer »: go(prepared). */
function periodBox(box, S, L, go) {
  const last = (L.issues || []).filter((x) => x.state === "sent" && x.sentAt).map((x) => x.sentAt).sort().pop() || "";
  const p = defaultPeriod(last, parisDay());
  box.innerHTML = html`<div class="card cs-nl-prep"><p><b>${t("cs.nl.pf.btn")}</b></p><p class="muted">${t("cs.nl.pf.lede")}</p>
    <div class="row"><label class="field"><span>${t("cs.nl.pf.from")}</span><input type="date" data-pfrom value="${p.from}"></label>
      <label class="field"><span>${t("cs.nl.pf.to")}</span><input type="date" data-pto value="${p.to}"></label></div>
    <div class="row"><button type="button" class="btn btn-primary" data-pgo>${t("cs.nl.pf.go")}</button><button type="button" class="btn" data-pno>${t("cs.cancel")}</button></div></div>`;
  $("[data-pno]", box).addEventListener("click", () => { box.innerHTML = ""; });
  $("[data-pgo]", box).addEventListener("click", async (e) => {
    e.target.disabled = true;
    try {
      const f = await sites.letterPrefill(S.key, { from: $("[data-pfrom]", box).value, to: $("[data-pto]", box).value });
      const c = f.counts || {};
      if (!f.sections?.length && !f.posts?.length && !f.album) toast(t("cs.nl.pf.empty"));
      else if (c.podiums || c.agenda || c.trainings) toast(t("cs.nl.pf.found", { p: c.podiums || 0, a: c.agenda || 0, tr: c.trainings || 0 }));
      box.innerHTML = "";
      await go(f);
    } catch (err) { toast(errText(err)); e.target.disabled = false; }
  });
}
/** A private preview: the letter Ozimut would prepare from the reference club's public data, shown and never stored. */
function previewOnly(el, S) {
  const site = S.pub || S.doc;
  el.innerHTML = html`<div class="cs-sec-h"><div><h2>${t("cs.sec.lettre")}</h2><p class="muted">${t("cs.nl.preview")}</p></div></div>
    <div class="notice info">${t("cs.nl.pf.preview")}</div><div data-prepbox></div><div data-pv></div>`;
  const ask = () => periodBox($("[data-prepbox]", el), S, { issues: [] }, async (f) => {
    const m = renderLetter(site, { n: 1, title: f.title, intro: f.intro, sections: f.sections, at: new Date().toISOString() }, { posts: f.parts?.posts || [], album: f.parts?.album || null, agenda: [] },
      { origin: location.origin, base: S.base, lang: site.lang || "fr", unsub: `${location.origin}${S.base}/lettre`, web: `${location.origin}${S.base}/lettre` });
    const pv = $("[data-pv]", el);
    pv.innerHTML = html`<div class="cs-nl-pv card"><p class="muted cs-nl-subj">${t("cs.nl.subject", { s: m.subject })}</p>
      <iframe class="cs-nl-frame" title="${t("cs.nl.pv")}" sandbox="allow-popups allow-popups-to-escape-sandbox" referrerpolicy="no-referrer"></iframe>
      <p><button type="button" class="btn" data-again>${t("cs.nl.pf.btn")}</button></p></div>`;
    const fr = $(".cs-nl-frame", pv); fr.style.width = "640px"; fr.srcdoc = m.html;
    $("[data-again]", pv).addEventListener("click", ask);
  });
  ask();
}
function sendErr(e) {
  const d = e.data || {};
  if (e.code === "cap") return t("cs.nl.err.cap", { n: d.count, max: d.max });
  if (e.code === "month") return t("cs.nl.err.month", { used: d.used, limit: d.limit });
  if (e.code === "nobody") return t("cs.nl.err.nobody");
  if (e.code === "unpublished") return t("cs.nl.err.unpublished");
  return errText(e);
}
export { TOPICS };
