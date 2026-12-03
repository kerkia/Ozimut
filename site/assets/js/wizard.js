// The organisers' assistants (owner, 2026-12-03): a new map analysis to publish, a club training's sign-up to open, a
// competition's entries to open. One frame for all three, drawn in the page in place of what it prepares: the steps named
// along the top (those reached may be clicked to go back), the step's own fields, and at the bottom « ‹ Précédent »,
// « Suivant › » (refused with the reason while the step is not complete) and « Annuler »; the last step lists every choice
// and ends with its own buttons (publish, open). Going back never checks, and keeps what was typed. Each step keeps what it
// holds (`leave`, the caller's: saved as a draft on the server) when it is left, so « Annuler » keeps every answer given.
import { html, raw, $, $$ } from "./util.js";
import { t } from "./i18n.js";

/** Has this browser shown the assistant `key` already? (Opened by itself on the page's first visit only.) */
export function seen(key) { try { return localStorage.getItem(`ocn.wz.${key}`) === "1"; } catch (e) { return true; } }
export function markSeen(key) { try { localStorage.setItem(`ocn.wz.${key}`, "1"); } catch (e) { /* private mode */ } }

/**
 * host: the element the assistant is drawn in. steps: [{ key, label, draw(body), check?() -> message | null (may be async),
 * leave?() -> Promise (keeps what the step holds; a thrown error is shown and the move refused) }]; the last step's
 * `actions`: [{ label, primary, run() -> message | null (async; a message keeps the assistant open) }]. onCancel(): after the
 * current step was kept. title: the frame's heading. -> { go(i), close(), say(msg), busy(on) }.
 */
export function wizard(host, { title, steps, onCancel, start = 0 }) {
  let i = Math.max(0, Math.min(start, steps.length - 1)), reached = i, closed = false;
  host.innerHTML = html`<section class="card wz" aria-label="${title}">
    <div class="wz-head"><h2>${title}</h2><span class="muted wz-count" id="wz-count"></span></div>
    <ol class="wz-steps" id="wz-steps"></ol>
    <div class="wz-body" id="wz-body"></div>
    <div class="wz-err" id="wz-err" role="alert"></div>
    <div class="wz-foot" id="wz-foot"></div></section>`;
  const root = $(".wz", host), body = $("#wz-body", host), err = $("#wz-err", host);
  // (its own listeners: the page's handlers on `host` stay as they are; a form's Enter never submits it)
  root.addEventListener("submit", (e) => e.preventDefault());
  const say = (m) => { err.textContent = m || ""; err.hidden = !m; };
  let working = false;
  const busy = (on) => { working = on; $$("#wz-foot button, #wz-steps button", host).forEach((b) => { if (on) b.disabled = true; }); if (!on) draw(); };

  function draw() {
    if (closed) return;
    $("#wz-count", host).textContent = t("wz.count", { i: i + 1, n: steps.length });
    $("#wz-steps", host).innerHTML = steps.map((s, j) => html`<li class="${j === i ? "on" : j <= reached ? "done" : ""}">
      <button type="button" data-step="${j}" ${raw(j <= reached && j !== i ? "" : "disabled")} ${raw(j === i ? 'aria-current="step"' : "")}>
        <span class="wz-n">${j < i || (j <= reached && j !== i) ? "✓" : j + 1}</span><span class="wz-l">${s.label}</span></button></li>`).join("");
    const last = i === steps.length - 1, s = steps[i];
    $("#wz-foot", host).innerHTML = html`<button type="button" class="btn" data-wz="cancel" title="${t("wz.cancel.tip")}">${t("wz.cancel")}</button>
      <span class="wz-gap"></span>
      ${i ? html`<button type="button" class="btn" data-wz="prev">‹ ${t("wz.prev")}</button>` : ""}
      ${last ? (s.actions || []).map((a, k) => html`<button type="button" class="btn ${a.primary ? "btn-primary" : ""}" data-wact="${k}">${a.label}</button>`)
        : html`<button type="button" class="btn btn-primary" data-wz="next">${t("wz.next")} ›</button>`}`;
  }
  async function show(j) {
    i = j; reached = Math.max(reached, j);
    say("");
    draw();
    body.innerHTML = "";
    await steps[i].draw(body);
    body.querySelector("input:not([type=hidden]):not([disabled]), select, textarea")?.focus({ preventScroll: true });
    host.scrollIntoView({ block: "nearest" });
  }
  /** The current step kept (and checked, moving on); false when it may not be left. */
  async function leaveStep(check) {
    const s = steps[i];
    if (check && s.check) { const m = await s.check(); if (m) { say(m); return false; } }
    if (s.leave) { try { await s.leave(); } catch (e) { say(e.message || String(e)); return false; } }
    return true;
  }
  async function go(j) {
    if (working || j === i || j < 0 || j >= steps.length) return;
    busy(true);
    const ok = await leaveStep(j > i);
    busy(false);
    if (ok) await show(j);
  }
  root.addEventListener("click", async (e) => {
    const b = e.target.closest("button");
    if (!b || working || !root.contains(b)) return;
    if (b.dataset.step != null) return go(Number(b.dataset.step));
    if (b.dataset.wz === "next") return go(i + 1);
    if (b.dataset.wz === "prev") return go(i - 1);
    if (b.dataset.wz === "cancel") {
      busy(true);
      const ok = await leaveStep(false);
      busy(false);
      if (ok) { close(); onCancel?.(); }
      return;
    }
    if (b.dataset.wact != null) {
      const a = steps[i].actions[Number(b.dataset.wact)];
      busy(true);
      let m = null;
      try { m = await a.run(); } catch (x) { m = x.message || String(x); }
      if (closed) return;
      busy(false);
      if (m) say(m);
    }
  });
  function close() { closed = true; root.remove(); }
  show(i);
  return { go, close, say, busy, redraw: () => show(i), get step() { return i; } };
}

/** The last step's summary: [label, value, step index] rows, each with « Modifier » leading back to its step. */
export function summary(rows) {
  return html`<dl class="wz-sum">${rows.filter(Boolean).map(([label, value, step]) => html`<div><dt>${label}</dt><dd>${value || html`<span class="muted">—</span>`}</dd>
    ${step != null ? html`<button type="button" class="btn btn-sm" data-step="${step}">${t("wz.edit")}</button>` : ""}</div>`)}</dl>`;
}
