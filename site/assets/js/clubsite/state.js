// Club sites' builder: the site being built — its draft document, the published one, undo and redo, and the autosave (1.5 s
// after a change, PUT …/draft with the revision it was based on; another editor's save meanwhile answers 409 and the webmaster
// chooses whose version stays). Every section changes the document through change() and listens with on().

import { t } from "../i18n.js";
import { sites, errText } from "./api.js";
import { dialog, toast, when, ic } from "./ui.js";
import { html } from "../util.js";

const SAVE_MS = 1500, MERGE_MS = 1800, UNDO_MAX = 80;
const clone = (x) => (x == null ? x : structuredClone(x));

export function createStore(D) {
  const S = {
    key: D.key || D.meta?.key,
    meta: D.meta || {},
    base: D.url || (D.meta?.slug ? `/${D.meta.slug}` : ""),
    doc: D.draft?.doc || D.doc || {},
    pub: D.pub || D.published || null,
    rev: D.draft?.rev ?? D.rev ?? D.meta?.draftRev ?? 0,
    versions: D.versions || [],
    team: D.team || [],
    rights: D.rights || { site: true, write: true },
    quota: D.quota || null,
    subs: D.subs || [],
    posts: null, media: null, sample: null,
    status: "saved",              // saved | dirty | saving | error | conflict
    savedAt: null,
    sel: { page: null, block: null },
  };
  const undo = [], redo = [];
  let timer = 0, lastTag = "", lastAt = 0, gen = 0;
  const L = new Map();
  const emit = (ev, x) => (L.get(ev) || []).forEach((fn) => { try { fn(x); } catch (e) { console.error(e); } });

  S.on = (ev, fn) => { if (!L.has(ev)) L.set(ev, new Set()); L.get(ev).add(fn); return () => L.get(ev).delete(fn); };
  S.emit = emit;

  /** Change the document: fn(doc) edits it in place. tag (a field's id): the edits of one field within a moment are one undo. */
  S.change = (fn, { tag = "", silent = false } = {}) => {
    const now = Date.now();
    if (!(tag && tag === lastTag && now - lastAt < MERGE_MS)) {
      undo.push(clone(S.doc));
      if (undo.length > UNDO_MAX) undo.shift();
    }
    lastTag = tag; lastAt = now;
    redo.length = 0;
    fn(S.doc);
    touched(silent);
  };
  /** Replace the whole document (a version restored, the other editor's taken). */
  S.replace = (doc, rev) => {
    S.doc = doc; if (rev != null) S.rev = rev;
    undo.length = 0; redo.length = 0;
    S.status = "saved"; emit("status", S.status); emit("change", { whole: true });
  };
  function touched(silent = false) {
    gen++;
    S.status = "dirty"; emit("status", S.status);
    if (!silent) emit("change", {});
    clearTimeout(timer);
    timer = setTimeout(save, SAVE_MS);
  }
  S.canUndo = () => undo.length > 0;
  S.canRedo = () => redo.length > 0;
  S.undo = () => { if (!undo.length) return; redo.push(clone(S.doc)); S.doc = undo.pop(); lastTag = ""; touched(); emit("change", { whole: true }); };
  S.redo = () => { if (!redo.length) return; undo.push(clone(S.doc)); S.doc = redo.pop(); lastTag = ""; touched(); emit("change", { whole: true }); };

  let inflight = null;
  async function save({ force = false, keepalive = false } = {}) {
    clearTimeout(timer);
    if (S.status !== "dirty" && !force) return;
    if (inflight) { await inflight.catch(() => {}); if (S.status !== "dirty" && !force) return; }
    const doc = S.doc, base = S.rev, g = gen;
    S.status = "saving"; emit("status", S.status);
    inflight = sites.saveDraft(S.key, doc, base, { keepalive });
    try {
      const j = await inflight;
      S.rev = j.rev ?? j.draftRev ?? (S.rev + 1);
      if (j.meta) S.meta = { ...S.meta, ...j.meta };
      S.savedAt = new Date().toISOString();
      S.status = g === gen ? "saved" : "dirty";
      emit("status", S.status); emit("saved", j);
      if (S.status === "dirty") timer = setTimeout(save, SAVE_MS);
    } catch (e) {
      if (e.status === 409) { S.status = "conflict"; emit("status", S.status); conflict(e.data || {}); }
      else { S.status = "error"; emit("status", S.status); toast(errText(e)); timer = setTimeout(() => { if (S.status === "error") { S.status = "dirty"; save(); } }, 15000); }
    } finally { inflight = null; }
  }
  S.save = save;
  /** Saved now (before a publication, when leaving). */
  S.flush = () => (S.status === "dirty" || S.status === "error" ? save() : inflight || Promise.resolve());

  function conflict(d) {
    const theirs = d.doc || null, rev = d.rev ?? d.draftRev;
    dialog({
      title: t("cs.conflict.title"),
      body: html`<p>${t("cs.conflict.text", { who: d.by || t("cs.someone"), at: d.updated ? when(d.updated) : "" })}</p><p class="muted">${t("cs.conflict.hint")}</p>`.s,
      foot: html`<button type="button" class="btn" data-theirs>${t("cs.conflict.theirs")}</button><button type="button" class="btn btn-primary" data-mine>${ic("check")} ${t("cs.conflict.mine")}</button>`.s,
      onMount: (dlg, close) => {
        dlg.querySelector("[data-mine]").addEventListener("click", () => { close(); if (rev != null) S.rev = rev; S.status = "dirty"; save({ force: true }); });
        dlg.querySelector("[data-theirs]").addEventListener("click", async () => {
          close();
          try {
            let doc = theirs, r = rev;
            if (!doc) { const j = await sites.get(S.key); doc = j.draft; r = j.rev ?? j.meta?.draftRev; S.meta = j.meta || S.meta; }
            S.replace(doc, r);
            toast(t("cs.conflict.took"));
          } catch (e) { toast(errText(e)); }
        });
      },
      onClose: () => { if (S.status === "conflict") { S.status = "dirty"; emit("status", S.status); } },
    });
  }

  // keep what was typed when the page goes away
  const away = () => { if (S.status === "dirty") save({ keepalive: true }); };
  window.addEventListener("pagehide", away);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") away(); });
  S.dispose = () => { window.removeEventListener("pagehide", away); clearTimeout(timer); L.clear(); };

  // ---- helpers on the document ---------------------------------------------------------------------------------------------
  S.page = (id) => (S.doc.pages || []).find((p) => p.id === id) || null;
  S.curPage = () => S.page(S.sel.page) || (S.doc.pages || [])[0] || null;
  S.findBlock = (id) => {
    for (const p of S.doc.pages || []) { const b = (p.blocks || []).find((x) => x.id === id); if (b) return { page: p, block: b }; }
    return null;
  };
  S.slug = () => S.meta.slug || "";
  S.url = (path = "") => `${location.origin}${S.base}${path ? `/${path}` : ""}`;
  S.host = () => location.host.replace(/^www\./, "");
  return S;
}
