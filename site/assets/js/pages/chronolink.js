// #/chronoz?lien=<code> (owner, 2026-12-05): the desktop app Chronoz asks to see the account's events. The app opened this
// page in the computer's browser with the code it shows; the signed-in account compares the two and says yes, and the app
// then receives its device key (functions/_lib/chronokeys.js). Its texts are Chronoz's own catalogue (chrono/lib/i18n.js),
// as the Chrono tab's. Administrators only, as timing is for now.

import { html } from "../util.js";
import * as auth from "../auth.js";

export async function render(main, { query = {} } = {}) {
  const { t: ct } = await import("../chrono/lib/i18n.js");
  const code = String(query.lien || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  const card = (inner) => { main.innerHTML = html`<section class="card" style="max-width:560px;margin:24px auto"><div class="card-body stack">
    <h1>${ct("chr.link.title")}</h1>${inner}</div></section>`.toString(); };
  const me = auth.session();
  if (!me?.admin) { card(html`<p class="notice">${ct("chr.adminOnly")}</p>`); return { title: ct("chr.link.title") }; }
  let state = "gone";
  try { const r = await fetch(`/api/chrono/link/${code}`, { cache: "no-store" }); if (r.ok) state = (await r.json()).state; } catch (e) { /* below */ }
  if (state !== "pending") { card(html`<p class="notice">${ct(state === "done" ? "chr.link.done" : "chr.link.gone")}</p>`); return { title: ct("chr.link.title") }; }
  card(html`<p>${ct("chr.link.ask")}</p>
    <p style="font:600 28px/1.2 ui-monospace,monospace;letter-spacing:4px;text-align:center">${code.slice(0, 4)} ${code.slice(4)}</p>
    <p class="hint">${ct("chr.link.check")}</p>
    <div class="row" style="gap:8px"><button type="button" class="btn btn-primary" id="chl-ok">${ct("chr.link.ok")}</button>
      <button type="button" class="btn" id="chl-no">${ct("chr.link.no")}</button></div><p id="chl-msg" class="hint"></p>`);
  main.querySelector("#chl-no").addEventListener("click", () => card(html`<p>${ct("chr.link.refused")}</p>`));
  main.querySelector("#chl-ok").addEventListener("click", async (e) => {
    e.target.disabled = true;
    let res = "error";
    try {
      const r = await fetch(`/api/chrono/link/${code}`, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label: navigator.platform || "" }) });
      res = r.ok ? (await r.json()).result : "error";
    } catch (err) { /* below */ }
    if (res === "ok") card(html`<p class="notice ok">${ct("chr.link.linked")}</p>`);
    else if (res === "gone" || res === "done") card(html`<p class="notice">${ct(`chr.link.${res}`)}</p>`);
    else { e.target.disabled = false; main.querySelector("#chl-msg").textContent = ct("chr.link.error"); }
  });
  return { title: ct("chr.link.title") };
}
