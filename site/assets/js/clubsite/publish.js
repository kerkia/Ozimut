// Club sites' builder › Publication: what changed since the published version (pages, blocks, theme, settings), the draft
// seen as visitors will see it (/<name>?apercu=1), « Publier » with a note, the publications kept (each can come back as the
// draft), and « Dépublier ».

import { html, raw, $, $$ } from "../util.js";
import { t, tn } from "../i18n.js";
import { sites, errText } from "./api.js";
import { ic, toast, when, blockName } from "./ui.js";
import { diffs } from "./model.js";
import { confirmBox } from "../askbox.js";

export async function render(el, S, ctx) {
  const D = S.pub ? diffs(S.doc, S.pub) : null;
  const st = S.meta.state || "draft";
  el.innerHTML = html`<div class="cs-sec-h"><div><h2>${t("cs.sec.publication")}</h2><p class="muted">${t("cs.pub.lede")}</p></div></div>
    <div class="cs-dash">
      <section class="card cs-c7"><div class="card-head"><div><h2>${t("cs.pub.changes")}</h2><div class="hint">${S.meta.pubAt ? t("cs.pub.since", { at: when(S.meta.pubAt) }) : t("cs.state.never")}</div></div>
        ${D ? html`<span class="tag ${D.length ? "cs-warn" : "cs-good"}">${D.length ? tn("cs.pub.n", D.length) : t("cs.state.pubUpToDate")}</span>` : ""}</div>
        <div class="card-body">${!S.meta.pubRev ? html`<p>${t("cs.pub.first")}</p>`
          : D == null ? html`<p class="muted">${t("cs.pub.unknown")}</p>`
          : D.length ? html`<ul class="cs-diff">${D.map((d) => html`<li class="${d.k}"><span class="cs-dk">${d.k === "add" ? "+" : d.k === "del" ? "−" : "~"}</span>
              <span class="grow">${t(`cs.diff.${d.what}`, { ...(d.vars || {}), block: d.type ? blockName(d.type) : "" })}</span>
              ${d.page || d.sec ? html`<button type="button" class="btn btn-sm btn-ghost" data-go="${JSON.stringify(d.sec ? { sec: d.sec } : { sec: "pages", page: d.page, block: d.block })}">${t("cs.see")}</button>` : ""}</li>`)}</ul>`
          : html`<p class="muted">${t("cs.pub.none")}</p>`}</div></section>
      <section class="card cs-c5"><div class="card-head"><h2>${t("cs.pub.do")}</h2></div><div class="card-body stack" style="gap:10px">
        <p class="cs-state-big"><span class="cs-dot ${st}"></span>${t(`cs.state.site.${st}`)}</p>
        <a class="btn" href="${S.base}?apercu=1" target="_blank" rel="noopener">${ic("ext", 15)} ${t("cs.pub.preview")}</a>
        <label class="field"><span>${t("cs.pub.note")}</span><input type="text" data-note maxlength="300" placeholder="${t("cs.pub.notePh")}"></label>
        <div data-problems></div>
        <button type="button" class="btn btn-primary" data-publish ${st === "suspended" ? "disabled" : ""}>${ic("publish", 15)} ${S.meta.pubRev ? t("cs.pub.publish") : t("cs.pub.publishFirst")}</button>
        ${st === "published" ? html`<button type="button" class="btn btn-ghost cs-danger" data-unpub>${t("cs.pub.unpublish")}</button>` : ""}
        <p class="hint">${t("cs.pub.hint")}</p></div></section>
      <section class="card cs-c12"><div class="card-head"><div><h2>${t("cs.pub.versions")}</h2><div class="hint">${t("cs.pub.versionsHint")}</div></div></div>
        <div class="card-body" data-versions></div></section>
    </div>`;
  $$("[data-go]", el).forEach((b) => b.addEventListener("click", () => { const g = JSON.parse(b.dataset.go); ctx.go(g.sec, g); }));
  const drawVersions = () => {
    const V = S.versions || [];
    $("[data-versions]", el).innerHTML = V.length ? html`<table class="data compact"><thead><tr><th>${t("cs.pub.v")}</th><th>${t("cs.team.when")}</th><th>${t("cs.team.whom")}</th><th>${t("cs.pub.note")}</th><th></th></tr></thead>
      <tbody>${V.map((v) => html`<tr><td class="num">${v.n}${v.n === S.meta.pubRev ? html` <span class="tag cs-good">${t("cs.pub.online")}</span>` : ""}</td><td class="num">${when(v.at)}</td><td>${v.name || ""}</td><td>${v.note || ""}</td>
        <td class="r"><button type="button" class="btn btn-sm" data-restore="${v.n}">${t("cs.pub.restore")}</button></td></tr>`)}</tbody></table>`
      : html`<p class="muted">${t("cs.pub.noVersions")}</p>`;
    $$("[data-restore]", el).forEach((b) => b.addEventListener("click", async () => {
      if (!(await confirmBox(t("cs.pub.restoreAsk", { n: b.dataset.restore }), { ok: t("cs.pub.restore") }))) return;
      b.disabled = true;
      try {
        await S.flush();
        const j = await sites.restore(S.key, Number(b.dataset.restore));
        S.replace(j.doc || S.doc, j.rev);
        toast(t("cs.pub.restored", { n: b.dataset.restore }));
        render(el, S, ctx);
      } catch (e) { toast(errText(e)); b.disabled = false; }
    }));
  };
  drawVersions();
  if (!S.versions?.length && S.meta.pubRev) sites.versions(S.key).then((j) => { S.versions = j.versions || []; if (el.isConnected) drawVersions(); }).catch(() => {});

  $("[data-publish]", el).addEventListener("click", async (e) => {
    e.target.disabled = true;
    const box = $("[data-problems]", el);
    box.innerHTML = "";
    try {
      await S.flush();
      if (S.status === "conflict" || S.status === "error") throw Object.assign(new Error("unsaved"), { code: "unsaved" });
      const j = await sites.publish(S.key, $("[data-note]", el).value.trim());
      S.meta = { ...S.meta, ...(j.meta || {}) };
      S.pub = structuredClone(S.doc);
      S.versions = [{ n: j.version, at: new Date().toISOString(), name: "", note: $("[data-note]", el).value.trim() }, ...(S.versions || [])];
      S.emit("published");
      toast(t("cs.pub.done"));
      render(el, S, ctx);
    } catch (err) {
      e.target.disabled = false;
      if (err.code === "invalid" && err.data?.problems?.length) {
        box.innerHTML = html`<div class="cs-note warn">${ic("alert", 15)}<span>${t("cs.pub.problems")}<ul>${err.data.problems.slice(0, 12).map((p) => html`<li>${problemText(S, p)}</li>`)}</ul></span></div>`;
      } else toast(errText(err));
    }
  });
  $("[data-unpub]", el)?.addEventListener("click", async () => {
    if (!(await confirmBox(t("cs.pub.unpublishAsk"), { ok: t("cs.pub.unpublish") }))) return;
    try { const j = await sites.unpublish(S.key); S.meta = { ...S.meta, ...(j.meta || {}) }; S.emit("published"); toast(t("cs.pub.unpublished")); render(el, S, ctx); }
    catch (e) { toast(errText(e)); }
  });
  return {};
}

/** A problem the server found, in words: where (« pages.3.blocks.2 ») turned into the page's and the block's names. */
function problemText(S, p) {
  const m = /^pages\.(\d+)(?:\.blocks\.(\d+))?/.exec(p.where || "");
  const page = m ? S.doc.pages?.[+m[1]] : null, block = page && m[2] != null ? page.blocks?.[+m[2]] : null;
  const wk = `cs.prob.where.${p.where}`;
  const where = page ? `${page.title || ""}${block ? ` › ${blockName(block.type)}` : ""}` : t(wk) !== wk ? t(wk) : p.where;
  const k = `cs.prob.${p.what}`, s = t(k);
  return t("cs.prob.line", { where, what: s === k ? p.what : s });
}

export { raw };
