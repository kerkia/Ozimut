// « Mon club › Boutique » (docs/sites/design.md « Shop »): the club's shop, drawn by pages/monclub.js as render(panel, org, me) for
// the holders of the right « shop » (manager, treasurer, shopkeeper; administrators). Four views: the orders (filters, an order's
// detail, its state, how it was paid, a note to the buyer by e-mail), the preparation (the quantities to prepare over the open
// orders), the products (a catalogue edited in place, pictures made smaller in the browser, variants, stock, order by drag) and the
// settings (who may order, the delivery options, the checkout's message). No payment is taken: the shopkeeper writes how an order
// was paid. The public side is the site's « shop » block (site/assets/sitekit/shop.js). API: functions/api/clubshop/[[path]].js.
// Texts: the i18n area « clubshop » (keys shp.*).

import { html, mount, $, $$, fmtDate, dateFormat, downloadCsv } from "../util.js";
import { t, tn, loadArea, locale } from "../i18n.js";
import { confirmBox, alertBox } from "../askbox.js";
import { fmtMoney, parseMoney, moneyField } from "../entryprice.js";

const STATES = ["new", "confirmed", "ready", "delivered", "cancelled"];
const OPEN = ["new", "confirmed", "ready"];
const KEEP = "ocn.shop.view";
const IMG_PX = 1200;

async function api(path, { method = "GET", body, raw: bytes, type } = {}) {
  const headers = bytes ? { "Content-Type": type || "application/octet-stream" } : body ? { "Content-Type": "application/json" } : {};
  const r = await fetch(`api/clubshop/${path}`, { method, credentials: "same-origin", cache: "no-store", headers,
    body: bytes || (body ? JSON.stringify(body) : undefined) });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401) window.dispatchEvent(new Event("cnx:unauthorised"));
  if (!r.ok) throw Object.assign(new Error(j.error || String(r.status)), { code: j.error || String(r.status), status: r.status, data: j });
  return j;
}
const errText = (e) => { const k = `shp.err.${String(e?.code || "").replace(/\s+/g, "_")}`; return t(k) !== k ? t(k) : t("shp.err.other"); };
const money = (c) => fmtMoney(c, "EUR", locale());
const when = (iso) => (iso ? dateFormat({ day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" }).format(new Date(iso)) : "—");
const qtyOf = (o) => (o.lines || []).reduce((s, l) => s + l.qty, 0);
const deliveryText = (d) => (!d ? "" : d.label ? `${d.label}${d.date ? ` (${fmtDate(d.date)})` : ""}` : d.text || "");
const fold = (s) => String(s || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
const css = () => {
  if (document.getElementById("clubshop-css")) return;
  const l = document.createElement("link");
  l.id = "clubshop-css"; l.rel = "stylesheet"; l.href = new URL("../../clubshop.css", import.meta.url).href;
  document.head.append(l);
};
const stateTag = (s) => html`<span class="shp-st st-${s}">${t(`shp.state.${s}`)}</span>`;
const stockText = (n) => (n === null || n === undefined ? t("shp.stock.free") : tn("shp.stock.left", n));

/** A picture made at most IMG_PX on its longer side, WebP (JPEG where the browser makes no WebP); small JPEG/WebP kept as they are. */
async function shrink(file) {
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) throw Object.assign(new Error("type"), { code: "type" });
  const k = Math.min(1, IMG_PX / Math.max(bmp.width, bmp.height));
  if (k === 1 && /^image\/(jpeg|webp)$/.test(file.type) && file.size < 600_000) { bmp.close?.(); return file; }
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
  const g = c.getContext("2d");
  g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);   // (a transparent PNG on white: JPEG has no alpha)
  g.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  const blob = (t2) => new Promise((ok) => c.toBlob(ok, t2, 0.86));
  let b = await blob("image/webp");
  if (!b || b.type !== "image/webp") b = await blob("image/jpeg");
  return b;
}

export async function render(panel, org, me) {
  await loadArea("clubshop");
  css();
  const st = { view: "orders", D: null, orders: null, filter: "open", q: "", open: null, edit: null, dirty: false, prepAll: false };
  try { st.view = sessionStorage.getItem(KEEP) || "orders"; } catch (e) { /* none */ }
  const want = new URLSearchParams(location.hash.split("?")[1] || "").get("commande");
  if (want) { st.view = "orders"; st.open = want; st.filter = "all"; }
  const base = `${Number(org.id)}`;

  panel.innerHTML = html`<div class="empty">${t("shp.loading")}</div>`;
  try { st.D = await api(base); }
  catch (e) {
    panel.innerHTML = html`<div class="notice info">${e.status === 403 ? t("shp.notHolder") : errText(e)}</div>`;
    return;
  }
  keepRead(st.D.products);

  function keepRead(products) {
    // what the editor read of each stock, sent back with it: a sale made meanwhile is never undone by a save
    for (const p of products) { p.stock0 = p.stock; for (const v of p.variants || []) v.stock0 = v.stock; }
  }
  async function loadOrders(force) {
    if (st.orders && !force) return;
    st.orders = (await api(`${base}/orders`)).orders || [];
  }

  function draw() {
    const S = st.D.settings;
    const views = [["orders", t("shp.v.orders")], ["prep", t("shp.v.prep")], ["products", t("shp.v.products")], ["settings", t("shp.v.settings")]];
    panel.innerHTML = html`<div class="shp">
      <div class="shp-head">
        <div class="shp-status ${S.open ? "on" : "off"}">${S.open ? t("shp.isOpen") : t("shp.isClosed")}</div>
        <p class="lede">${S.open ? t("shp.lede.open") : t("shp.lede.closed")}</p>
      </div>
      <div class="chips" role="tablist">${views.map(([k, l]) => html`<button type="button" class="chip" data-view="${k}" role="tab"
        aria-pressed="${String(st.view === k)}">${l}${k === "orders" && st.orders ? html` <span class="shp-n">${st.orders.filter((o) => o.state === "new").length || ""}</span>` : ""}</button>`)}</div>
      <div class="shp-body"></div>
    </div>`;
    $$("[data-view]", panel).forEach((b) => b.addEventListener("click", async () => {
      if (st.view === "products" && st.dirty && b.dataset.view !== "products" && !(await confirmBox(t("shp.p.leave"), { ok: t("shp.p.leaveOk") }))) return;
      if (st.view === "products" && b.dataset.view !== "products" && st.dirty) { st.D = await api(base); keepRead(st.D.products); st.dirty = false; st.edit = null; }
      st.view = b.dataset.view;
      try { sessionStorage.setItem(KEEP, st.view); } catch (e) { /* none */ }
      draw();
    }));
    const body = $(".shp-body", panel);
    if (st.view === "orders") drawOrders(body);
    else if (st.view === "prep") drawPrep(body);
    else if (st.view === "products") drawProducts(body);
    else drawSettings(body);
  }

  // ---- orders ---------------------------------------------------------------------------------------------------------------
  async function drawOrders(body) {
    body.innerHTML = html`<div class="empty">${t("shp.loading")}</div>`;
    try { await loadOrders(); } catch (e) { body.innerHTML = html`<div class="notice error">${errText(e)}</div>`; return; }
    const n = st.orders.filter((o) => o.state === "new").length;
    const c = $(".chip[data-view=orders] .shp-n", panel);
    if (c) c.textContent = n || ""; else if (n) $(".chip[data-view=orders]", panel)?.insertAdjacentHTML("beforeend", ` <span class="shp-n">${n}</span>`);
    const filters = [["open", t("shp.o.f.open")], ["all", t("shp.o.f.all")], ...STATES.map((s) => [s, t(`shp.state.${s}`)])];
    const q = fold(st.q);
    const list = st.orders.filter((o) => (st.filter === "all" || (st.filter === "open" ? OPEN.includes(o.state) : o.state === st.filter))
      && (!q || fold(`${o.number} ${o.buyer?.name} ${o.buyer?.email}`).includes(q)));
    body.innerHTML = html`<div class="shp-bar">
        <div class="chips">${filters.map(([k, l]) => html`<button type="button" class="chip chip-sm" data-f="${k}" aria-pressed="${String(st.filter === k)}">${l}</button>`)}</div>
        <input type="search" class="shp-q" placeholder="${t("shp.o.search")}" value="${st.q}" aria-label="${t("shp.o.search")}">
        <button type="button" class="btn btn-sm" data-csv ${list.length ? "" : "disabled"}>${t("shp.o.csv")}</button>
        <button type="button" class="btn btn-sm" data-reload>${t("shp.o.reload")}</button>
      </div>
      ${!st.orders.length ? html`<div class="empty">${t("shp.o.none")}</div>` : !list.length ? html`<div class="empty">${t("shp.o.noneHere")}</div>` : html`
      <div class="shp-orders">
        <div class="table-wrap"><table class="data compact shp-otable">
          <thead><tr><th>${t("shp.o.number")}</th><th>${t("shp.o.date")}</th><th>${t("shp.o.buyer")}</th><th class="num">${t("shp.o.items")}</th>
            <th class="num">${t("shp.o.total")}</th><th>${t("shp.o.delivery")}</th><th>${t("shp.o.state")}</th></tr></thead>
          <tbody>${list.map((o) => html`<tr data-o="${o.id}" tabindex="0" class="${st.open === o.id ? "sel" : ""}">
            <td><b>${o.number}</b></td><td>${when(o.at)}</td><td>${o.buyer?.name || "—"}${o.buyer?.uid ? "" : html` <span class="tag">${t("shp.o.guest")}</span>`}</td>
            <td class="num">${qtyOf(o)}</td><td class="num">${money(o.total)}</td><td>${deliveryText(o.delivery) || "—"}</td>
            <td>${stateTag(o.state)}${o.payment ? html` <span class="shp-paid" title="${o.payment}">✓ ${t("shp.o.paidShort")}</span>` : ""}</td></tr>`)}</tbody>
        </table></div>
        <div class="shp-detail"></div>
      </div>`}`;
    $$("[data-f]", body).forEach((b) => b.addEventListener("click", () => { st.filter = b.dataset.f; drawOrders(body); }));
    const qi = $(".shp-q", body);
    qi.addEventListener("input", () => { st.q = qi.value; clearTimeout(qi._t); qi._t = setTimeout(() => { drawOrders(body); $(".shp-q", body)?.focus(); }, 250); });
    $("[data-reload]", body).addEventListener("click", async () => { st.orders = null; drawOrders(body); });
    $("[data-csv]", body)?.addEventListener("click", () => exportCsv(list));
    $$("tr[data-o]", body).forEach((tr) => {
      const go = () => { st.open = tr.dataset.o; $$("tr.sel", body).forEach((x) => x.classList.remove("sel")); tr.classList.add("sel"); drawDetail(body); };
      tr.addEventListener("click", go);
      tr.addEventListener("keydown", (e) => { if (e.key === "Enter") go(); });
    });
    if (st.open && list.some((o) => o.id === st.open)) drawDetail(body);
  }

  function drawDetail(body) {
    const box = $(".shp-detail", body);
    const o = st.orders.find((x) => x.id === st.open);
    if (!box || !o) return;
    const b = o.buyer || {};
    box.innerHTML = html`<div class="card shp-ocard">
      <div class="card-head"><h3>${t("shp.o.title", { n: o.number })}</h3>${stateTag(o.state)}
        <button type="button" class="shp-x" data-close aria-label="${t("shp.close")}">✕</button></div>
      <div class="card-body">
        <p class="shp-meta">${when(o.at)}${o.site ? html` · ${t("shp.o.from", { site: o.site })}` : ""}</p>
        <table class="data compact shp-lines"><thead><tr><th>${t("shp.o.item")}</th><th class="num">${t("shp.o.qty")}</th>
          <th class="num">${t("shp.o.unit")}</th><th class="num">${t("shp.o.total")}</th></tr></thead>
          <tbody>${o.lines.map((l) => html`<tr><td>${l.name}${l.variantLabel ? html` <span class="muted">· ${l.variantLabel}</span>` : ""}</td>
            <td class="num">${l.qty}</td><td class="num">${money(l.unit)}</td><td class="num">${money(l.total)}</td></tr>`)}</tbody>
          <tfoot><tr><th colspan="3">${t("shp.o.total")}</th><th class="num">${money(o.total)}</th></tr></tfoot></table>
        <dl class="shp-dl">
          <dt>${t("shp.o.buyer")}</dt><dd>${b.name || "—"}${b.uid ? "" : html` <span class="tag">${t("shp.o.guest")}</span>`}</dd>
          ${b.email ? html`<dt>${t("shp.o.email")}</dt><dd><a href="mailto:${b.email}">${b.email}</a></dd>` : ""}
          ${b.phone ? html`<dt>${t("shp.o.phone")}</dt><dd><a href="tel:${b.phone}">${b.phone}</a></dd>` : ""}
          <dt>${t("shp.o.delivery")}</dt><dd>${deliveryText(o.delivery) || "—"}</dd>
          ${o.note ? html`<dt>${t("shp.o.buyerNote")}</dt><dd class="shp-pre">${o.note}</dd>` : ""}
        </dl>
        <div class="shp-form">
          <label class="field"><span>${t("shp.o.state")}</span>
            <select data-k="state">${STATES.map((s) => html`<option value="${s}" ${s === o.state ? "selected" : ""}>${t(`shp.state.${s}`)}</option>`)}</select></label>
          <label class="field"><span>${t("shp.o.payment")}</span>
            <input data-k="payment" maxlength="200" value="${o.payment || ""}"><small>${t("shp.o.paymentHint")}</small></label>
          <label class="field"><span>${t("shp.o.staffNote")}</span>
            <textarea data-k="staffNote" rows="2" maxlength="2000">${o.staffNote || ""}</textarea><small>${t("shp.o.staffNoteHint")}</small></label>
          <label class="field"><span>${t("shp.o.note")}</span>
            <input data-k="note" maxlength="300"><small>${t("shp.o.noteHint")}</small></label>
          <label class="check ${b.email ? "" : "off"}"><input type="checkbox" data-k="notify" ${b.email ? "checked" : "disabled"}> ${t("shp.o.notify")}</label>
          <div class="shp-actions"><button type="button" class="btn btn-primary" data-save>${t("shp.o.save")}</button><span class="shp-msg" role="status"></span></div>
        </div>
        <details class="shp-hist"><summary>${t("shp.o.history")}</summary><ul>${(o.history || []).map((h) => html`<li>${when(h.at)} — ${t(`shp.state.${h.state}`)}${h.name ? html` · ${h.name}` : ""}${h.note === "buyer" ? html` · ${t("shp.o.byBuyer")}` : h.note ? html` · <q>${h.note}</q>` : ""}${h.notified ? html` · ✉` : ""}</li>`)}</ul></details>
      </div></div>`;
    $("[data-close]", box).addEventListener("click", () => { st.open = null; box.innerHTML = ""; $$("tr.sel", body).forEach((x) => x.classList.remove("sel")); });
    const msg = $(".shp-msg", box);
    $("[data-save]", box).addEventListener("click", async (ev) => {
      const v = (k) => $(`[data-k=${k}]`, box);
      const patch = { state: v("state").value, payment: v("payment").value, staffNote: v("staffNote").value, note: v("note").value,
        notify: v("notify").checked && v("state").value !== o.state };
      if (patch.state === "cancelled" && o.state !== "cancelled" && !(await confirmBox(t("shp.o.cancelAsk"), { ok: t("shp.o.cancelOk") }))) return;
      ev.target.disabled = true; msg.textContent = "";
      try {
        const r = await api(`${base}/orders/${o.id}`, { method: "PATCH", body: patch });
        const i = st.orders.findIndex((x) => x.id === o.id);
        st.orders[i] = r.order;
        if (patch.state !== o.state) st.D = await api(base).then((D) => { keepRead(D.products); return D; }).catch(() => st.D);   // (the stock moved)
        drawOrders(body);
        const m = $(".shp-detail .shp-msg", body);
        if (m) m.textContent = r.mailed ? t("shp.o.savedMailed") : t("shp.o.saved");
      } catch (e) {
        ev.target.disabled = false;
        msg.textContent = e.code === "stock" ? t("shp.err.stockBack") : errText(e);
      }
    });
    box.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  function exportCsv(list) {
    const rows = [];
    for (const o of list) for (const l of o.lines) {
      rows.push([o.number, (o.at || "").slice(0, 10), t(`shp.state.${o.state}`), o.buyer?.name || "", o.buyer?.email || "", o.buyer?.phone || "",
        deliveryText(o.delivery), l.name, l.variantLabel || "", l.qty, moneyField(l.unit) || "0", moneyField(l.total) || "0", moneyField(o.total) || "0",
        o.payment || "", o.note || ""]);
    }
    downloadCsv(`${t("shp.csv.file")}-${new Date().toISOString().slice(0, 10)}.csv`,
      ["number", "date", "state", "buyer", "email", "phone", "delivery", "item", "variant", "qty", "unit", "line", "total", "payment", "note"].map((k) => t(`shp.csv.${k}`)), rows);
  }

  // ---- preparation --------------------------------------------------------------------------------------------------------
  async function drawPrep(body) {
    body.innerHTML = html`<div class="empty">${t("shp.loading")}</div>`;
    try { await loadOrders(); } catch (e) { body.innerHTML = html`<div class="notice error">${errText(e)}</div>`; return; }
    const states = st.prepAll ? OPEN : ["new", "confirmed"];
    const deliveries = [...new Set(st.orders.filter((o) => states.includes(o.state)).map((o) => deliveryText(o.delivery)))].sort();
    if (st.prepDel && !deliveries.includes(st.prepDel)) st.prepDel = "";
    const orders = st.orders.filter((o) => states.includes(o.state) && (!st.prepDel || deliveryText(o.delivery) === st.prepDel));
    const sum = new Map();
    for (const o of orders) for (const l of o.lines) {
      const k = `${l.product}|${l.variant || ""}`;
      const s = sum.get(k) || { name: l.name, variant: l.variantLabel || "", qty: 0, nums: [] };
      s.qty += l.qty; s.nums.push(l.qty > 1 ? `${o.number} ×${l.qty}` : o.number);
      sum.set(k, s);
    }
    const rows = [...sum.values()].sort((a, b) => a.name.localeCompare(b.name, locale()) || a.variant.localeCompare(b.variant, locale(), { numeric: true }));
    body.innerHTML = html`<p class="lede">${t("shp.prep.lede")}</p>
      <div class="shp-bar">
        <label class="check"><input type="checkbox" data-all ${st.prepAll ? "checked" : ""}> ${t("shp.prep.withReady")}</label>
        ${deliveries.length > 1 ? html`<label class="field-inline">${t("shp.o.delivery")}
          <select data-del><option value="">${t("shp.prep.allDel")}</option>${deliveries.map((d) => html`<option value="${d}" ${d === st.prepDel ? "selected" : ""}>${d || "—"}</option>`)}</select></label>` : ""}
        <button type="button" class="btn btn-sm" data-print ${rows.length ? "" : "disabled"}>${t("shp.prep.print")}</button>
        <button type="button" class="btn btn-sm" data-csv ${rows.length ? "" : "disabled"}>${t("shp.o.csv")}</button>
      </div>
      ${rows.length ? html`<div class="table-wrap"><table class="data compact shp-prep">
        <thead><tr><th>${t("shp.o.item")}</th><th>${t("shp.p.variant")}</th><th class="num">${t("shp.prep.qty")}</th><th>${t("shp.prep.orders")}</th></tr></thead>
        <tbody>${rows.map((r) => html`<tr><td>${r.name}</td><td>${r.variant || "—"}</td><td class="num"><b>${r.qty}</b></td><td class="shp-nums">${r.nums.join(", ")}</td></tr>`)}</tbody>
        <tfoot><tr><th colspan="2">${tn("shp.prep.nOrders", orders.length)}</th><th class="num">${rows.reduce((s, r) => s + r.qty, 0)}</th><th></th></tr></tfoot>
      </table></div>` : html`<div class="empty">${t("shp.prep.none")}</div>`}`;
    $("[data-all]", body).addEventListener("change", (e) => { st.prepAll = e.target.checked; drawPrep(body); });
    $("[data-del]", body)?.addEventListener("change", (e) => { st.prepDel = e.target.value; drawPrep(body); });
    $("[data-print]", body).addEventListener("click", () => window.print());
    $("[data-csv]", body).addEventListener("click", () => downloadCsv(`${t("shp.prep.file")}-${new Date().toISOString().slice(0, 10)}.csv`,
      [t("shp.o.item"), t("shp.p.variant"), t("shp.prep.qty"), t("shp.prep.orders")], rows.map((r) => [r.name, r.variant, r.qty, r.nums.join(", ")])));
  }

  // ---- products ----------------------------------------------------------------------------------------------------------
  const P = () => st.D.products;
  const imgUrl = (f) => `api/clubshop/${base}/img/${f}`;
  function markDirty(on = true) {
    st.dirty = on;
    const b = $("[data-psave]", panel);
    if (b) { b.disabled = !on; b.classList.toggle("btn-primary", on); }
    const m = $(".shp-pmsg", panel);
    if (m && on) m.textContent = t("shp.p.unsaved");
  }
  function drawProducts(body) {
    const cats = [...new Set(P().map((p) => p.cat).filter(Boolean))];
    body.innerHTML = html`<div class="shp-bar">
        <button type="button" class="btn btn-sm" data-add>＋ ${t("shp.p.add")}</button>
        <button type="button" class="btn btn-sm ${st.dirty ? "btn-primary" : ""}" data-psave ${st.dirty ? "" : "disabled"}>${t("shp.p.save")}</button>
        <span class="shp-pmsg" role="status">${st.dirty ? t("shp.p.unsaved") : ""}</span>
      </div>
      ${P().length ? html`<p class="hint">${t("shp.p.dragHint")}</p>` : html`<div class="empty">${t("shp.p.none")}</div>`}
      <ul class="shp-plist">${P().map((p, i) => html`<li class="shp-prow ${st.edit === i ? "sel" : ""} ${p.available === false ? "off" : ""}" data-i="${i}" draggable="true">
        <span class="shp-grip" aria-hidden="true">⋮⋮</span>
        <span class="shp-thumb">${p.images?.[0] ? html`<img src="${imgUrl(p.images[0])}" alt="" loading="lazy">` : ""}</span>
        <span class="shp-pname"><b>${p.name}</b>${p.cat ? html` <span class="muted">· ${p.cat}</span>` : ""}<br>
          <small>${p.variants?.length ? tn("shp.p.nVariants", p.variants.length) : stockText(p.stock)}${p.members ? html` · ${t("shp.p.membersTag")}` : ""}${p.available === false ? html` · ${t("shp.p.hiddenTag")}` : ""}</small></span>
        <span class="shp-price">${money(p.price)}</span>
        <button type="button" class="btn btn-sm" data-edit="${i}">${t("shp.p.edit")}</button>
      </li>`)}</ul>
      <datalist id="shp-cats">${cats.map((c) => html`<option value="${c}">`)}</datalist>
      <div class="shp-editor"></div>`;
    $("[data-add]", body).addEventListener("click", () => {
      P().push({ id: "", name: "", desc: "", cat: "", price: 0, images: [], variants: [], stock: null, members: false, available: true, _new: true });
      st.edit = P().length - 1; drawProducts(body); $(".shp-editor [data-k=name]", body)?.focus();
    });
    $("[data-psave]", body).addEventListener("click", () => saveProducts(body));
    $$("[data-edit]", body).forEach((b) => b.addEventListener("click", () => { st.edit = Number(b.dataset.edit); drawProducts(body); $(".shp-editor", body)?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }));
    // order by drag (the rows), or Alt + ↑ ↓ on an « Edit » button
    let from = null;
    $$(".shp-prow", body).forEach((li) => {
      li.addEventListener("dragstart", (e) => { from = Number(li.dataset.i); li.classList.add("drag"); e.dataTransfer.effectAllowed = "move"; });
      li.addEventListener("dragend", () => li.classList.remove("drag"));
      li.addEventListener("dragover", (e) => { e.preventDefault(); li.classList.add("over"); });
      li.addEventListener("dragleave", () => li.classList.remove("over"));
      li.addEventListener("drop", (e) => { e.preventDefault(); move(from, Number(li.dataset.i)); });
      $("[data-edit]", li).addEventListener("keydown", (e) => {
        if (!e.altKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
        e.preventDefault(); const i = Number(li.dataset.i); move(i, i + (e.key === "ArrowUp" ? -1 : 1));
        $(`[data-edit="${Math.max(0, Math.min(P().length - 1, i + (e.key === "ArrowUp" ? -1 : 1)))}"]`, body)?.focus();
      });
    });
    function move(a, b) {
      if (a === null || a === b || b < 0 || b >= P().length) return;
      const ed = st.edit !== null ? P()[st.edit] : null;
      const [x] = P().splice(a, 1); P().splice(b, 0, x);
      if (ed) st.edit = P().indexOf(ed);
      markDirty(); drawProducts(body);
    }
    if (st.edit !== null && P()[st.edit]) drawEditor(body, P()[st.edit]);
  }

  function drawEditor(body, p) {
    const box = $(".shp-editor", body);
    const vs = p.variants || [];
    box.innerHTML = html`<div class="card"><div class="card-head"><h3>${p.name || t("shp.p.newTitle")}</h3>
      <button type="button" class="shp-x" data-close aria-label="${t("shp.close")}">✕</button></div>
      <div class="card-body shp-pform">
        <div class="shp-grid2">
          <label class="field"><span>${t("shp.p.name")}</span><input data-k="name" maxlength="120" value="${p.name}" required></label>
          <label class="field"><span>${t("shp.p.cat")}</span><input data-k="cat" maxlength="60" list="shp-cats" value="${p.cat || ""}"></label>
          <label class="field"><span>${t("shp.p.price")}</span><input data-k="price" inputmode="decimal" value="${moneyField(p.price)}"><small>${t("shp.p.priceHint")}</small></label>
          ${vs.length ? "" : html`<label class="field"><span>${t("shp.p.stock")}</span><input data-k="stock" inputmode="numeric" value="${p.stock ?? ""}"><small>${t("shp.p.stockHint")}</small></label>`}
        </div>
        <label class="field"><span>${t("shp.p.desc")}</span><textarea data-k="desc" rows="3" maxlength="2000">${p.desc || ""}</textarea></label>
        <div class="field"><span>${t("shp.p.images")}</span>
          <div class="shp-imgs">${(p.images || []).map((f, j) => html`<figure><img src="${imgUrl(f)}" alt="">
            <figcaption><button type="button" class="btn btn-sm" data-img-left="${j}" ${j ? "" : "disabled"} aria-label="${t("shp.p.imgLeft")}">←</button>
            <button type="button" class="btn btn-sm" data-img-del="${j}" aria-label="${t("shp.p.imgDel")}">✕</button></figcaption></figure>`)}
            ${(p.images || []).length < 6 ? html`<label class="shp-imgadd"><input type="file" accept="image/*" multiple hidden><span>＋ ${t("shp.p.imgAdd")}</span></label>` : ""}</div>
          <small>${t("shp.p.imgHint")}</small><span class="shp-imgmsg" role="status"></span></div>
        <div class="field"><span>${t("shp.p.variants")}</span>
          ${vs.length ? html`<table class="data compact shp-vtable"><thead><tr><th>${t("shp.p.variant")}</th><th>${t("shp.p.vprice")}</th><th>${t("shp.p.stock")}</th><th></th></tr></thead>
            <tbody>${vs.map((v, j) => html`<tr data-v="${j}"><td><input data-vk="label" maxlength="40" value="${v.label}" aria-label="${t("shp.p.variant")}"></td>
              <td><input data-vk="price" inputmode="decimal" value="${v.price === null || v.price === undefined ? "" : moneyField(v.price) || "0"}" placeholder="${moneyField(p.price) || "0"}" aria-label="${t("shp.p.vprice")}"></td>
              <td><input data-vk="stock" inputmode="numeric" value="${v.stock ?? ""}" aria-label="${t("shp.p.stock")}"></td>
              <td><button type="button" class="btn btn-sm" data-vdel="${j}" aria-label="${t("shp.p.vdel")}">✕</button></td></tr>`)}</tbody></table>
            <small>${t("shp.p.variantsHint")}</small>` : html`<small>${t("shp.p.noVariants")}</small>`}
          <div><button type="button" class="btn btn-sm" data-vadd>＋ ${t("shp.p.vadd")}</button></div></div>
        <label class="check"><input type="checkbox" data-k="available" ${p.available !== false ? "checked" : ""}> ${t("shp.p.available")}</label>
        <label class="check"><input type="checkbox" data-k="members" ${p.members ? "checked" : ""}> ${t("shp.p.members")}</label>
        <div class="shp-actions">
          <button type="button" class="btn btn-primary" data-done>${t("shp.p.done")}</button>
          <button type="button" class="btn btn-sm shp-danger" data-pdel>${t("shp.p.delete")}</button>
          <span class="shp-perr" role="alert"></span>
        </div>
      </div></div>`;
    const err = $(".shp-perr", box);
    const read = () => {
      err.textContent = "";
      const g = (k) => $(`[data-k=${k}]`, box);
      p.name = g("name").value.trim(); p.cat = g("cat").value.trim(); p.desc = g("desc").value;
      p.available = g("available").checked; p.members = g("members").checked;
      const price = parseMoney(g("price").value);
      if (price === null) { err.textContent = t("shp.p.badPrice"); return false; }
      p.price = price;
      if (g("stock")) { const s = g("stock").value.trim(); if (s !== "" && !/^\d+$/.test(s)) { err.textContent = t("shp.p.badStock"); return false; } p.stock = s === "" ? null : Number(s); }
      for (const tr of $$("tr[data-v]", box)) {
        const v = vs[Number(tr.dataset.v)];
        v.label = $("[data-vk=label]", tr).value.trim();
        const pr = $("[data-vk=price]", tr).value.trim();
        const vp = pr === "" ? null : parseMoney(pr);
        if (pr !== "" && vp === null) { err.textContent = t("shp.p.badPrice"); return false; }
        v.price = vp;
        const s = $("[data-vk=stock]", tr).value.trim();
        if (s !== "" && !/^\d+$/.test(s)) { err.textContent = t("shp.p.badStock"); return false; }
        v.stock = s === "" ? null : Number(s);
      }
      return true;
    };
    $$("input, textarea", box).forEach((x) => x.addEventListener("input", () => markDirty()));
    $$("input[type=checkbox]", box).forEach((x) => x.addEventListener("change", () => markDirty()));
    $("[data-close]", box).addEventListener("click", () => { if (!read()) return; dropEmpty(); st.edit = null; drawProducts(body); });
    $("[data-done]", box).addEventListener("click", () => {
      if (!read()) return;
      if (!p.name) { err.textContent = t("shp.p.needName"); return; }
      if (vs.some((v) => !v.label)) { err.textContent = t("shp.p.needVariant"); return; }
      st.edit = null; markDirty(); drawProducts(body);
    });
    $("[data-pdel]", box).addEventListener("click", async () => {
      if (!p._new && !(await confirmBox(t("shp.p.deleteAsk", { name: p.name }), { ok: t("shp.p.deleteOk") }))) return;
      P().splice(P().indexOf(p), 1); st.edit = null; markDirty(!p._new || st.dirty); drawProducts(body);
    });
    $("[data-vadd]", box).addEventListener("click", () => {
      if (!read()) return;
      if (!vs.length) p.stock = null;
      vs.push({ id: "", label: "", price: null, stock: null }); p.variants = vs; markDirty(); drawEditor(body, p);
      $$("[data-vk=label]", box).pop()?.focus();
    });
    $$("[data-vdel]", box).forEach((b) => b.addEventListener("click", () => { if (!read()) return; vs.splice(Number(b.dataset.vdel), 1); markDirty(); drawEditor(body, p); }));
    $$("[data-img-del]", box).forEach((b) => b.addEventListener("click", () => { if (!read()) return; p.images.splice(Number(b.dataset.imgDel), 1); markDirty(); drawEditor(body, p); }));
    $$("[data-img-left]", box).forEach((b) => b.addEventListener("click", () => {
      if (!read()) return; const j = Number(b.dataset.imgLeft); [p.images[j - 1], p.images[j]] = [p.images[j], p.images[j - 1]]; markDirty(); drawEditor(body, p);
    }));
    const file = $(".shp-imgadd input", box);
    file?.addEventListener("change", async () => {
      if (!read()) return;
      const m = $(".shp-imgmsg", box);
      const files = [...file.files].slice(0, 6 - (p.images || []).length);
      for (const [k, f] of files.entries()) {
        m.textContent = t("shp.p.imgSending", { n: k + 1, of: files.length });
        try {
          const b = await shrink(f);
          const r = await api(`${base}/img`, { method: "POST", raw: b, type: b.type || "application/octet-stream" });
          (p.images = p.images || []).push(r.file);
        } catch (e) { m.textContent = errText(e); return; }
      }
      markDirty(); drawEditor(body, p);
    });
    function dropEmpty() { if (!p.name && p._new) { P().splice(P().indexOf(p), 1); } }
  }

  async function saveProducts(body) {
    if (st.edit !== null) {
      const done = $(".shp-editor [data-done]", body);
      if (done) { done.click(); if (st.edit !== null) return; }
    }
    const m = $(".shp-pmsg", body);
    const b = $("[data-psave]", body);
    b.disabled = true; m.textContent = t("shp.p.saving");
    const send = P().map(({ _new, ...p }) => p);
    try {
      const r = await api(`${base}/products`, { method: "PUT", body: { products: send, base: st.D.rev } });
      st.D.products = r.products; st.D.rev = r.rev; keepRead(st.D.products);
      st.dirty = false; drawProducts(body);
      const mm = $(".shp-pmsg", body); if (mm) mm.textContent = t("shp.p.saved");
    } catch (e) {
      b.disabled = false;
      if (e.code === "conflict") {
        await alertBox(t("shp.p.conflict"));
        st.D = await api(base); keepRead(st.D.products); st.dirty = false; st.edit = null; drawProducts(body);
      } else m.textContent = errText(e);
    }
  }

  // ---- settings ----------------------------------------------------------------------------------------------------------
  function drawSettings(body) {
    const S = structuredClone(st.D.settings);
    const today = new Date().toISOString().slice(0, 10);
    const drawDel = () => html`${S.delivery.length ? html`<table class="data compact shp-dtable"><thead><tr><th>${t("shp.s.dLabel")}</th><th>${t("shp.s.dDate")}</th><th>${t("shp.s.dNote")}</th><th></th></tr></thead>
      <tbody>${S.delivery.map((d, j) => html`<tr data-d="${j}" class="${d.date && d.date < today ? "past" : ""}">
        <td><input data-dk="label" maxlength="80" value="${d.label}" aria-label="${t("shp.s.dLabel")}"></td>
        <td><input type="date" data-dk="date" value="${d.date || ""}" aria-label="${t("shp.s.dDate")}"></td>
        <td><input data-dk="note" maxlength="200" value="${d.note || ""}" aria-label="${t("shp.s.dNote")}"></td>
        <td><button type="button" class="btn btn-sm" data-ddel="${j}" aria-label="${t("shp.s.dDel")}">✕</button></td></tr>`)}</tbody></table>`
      : html`<p class="muted">${t("shp.s.dNone")}</p>`}`;
    body.innerHTML = html`<div class="card"><div class="card-body shp-sform">
      <label class="check big"><input type="checkbox" data-k="open" ${S.open ? "checked" : ""}> ${t("shp.s.open")}</label>
      <p class="hint">${t("shp.s.openHint")}</p>
      <fieldset><legend>${t("shp.s.who")}</legend>
        <label class="check"><input type="radio" name="shp-who" value="all" ${!S.members ? "checked" : ""}> ${t("shp.s.whoAll")}</label>
        <label class="check"><input type="radio" name="shp-who" value="members" ${S.members ? "checked" : ""}> ${t("shp.s.whoMembers")}</label>
        <label class="check sub"><input type="checkbox" data-k="guests" ${S.guests ? "checked" : ""} ${S.members ? "disabled" : ""}> ${t("shp.s.guests")}</label>
        <p class="hint">${t("shp.s.guestsHint")}</p>
      </fieldset>
      <fieldset><legend>${t("shp.s.delivery")}</legend>
        <p class="hint">${t("shp.s.deliveryHint")}</p>
        <div class="shp-dbox">${drawDel()}</div>
        <button type="button" class="btn btn-sm" data-dadd>＋ ${t("shp.s.dAdd")}</button>
        <label class="check"><input type="checkbox" data-k="other" ${S.other ? "checked" : ""}> ${t("shp.s.other")}</label>
      </fieldset>
      <label class="field"><span>${t("shp.s.message")}</span><textarea data-k="message" rows="4" maxlength="1500">${S.message || ""}</textarea><small>${t("shp.s.messageHint")}</small></label>
      <div class="shp-grid2">
        <label class="field"><span>${t("shp.s.mail")}</span><input type="email" data-k="mail" maxlength="120" value="${S.mail || ""}"><small>${t("shp.s.mailHint")}</small></label>
        <label class="field"><span>${t("shp.s.prefix")}</span><input data-k="prefix" maxlength="8" value="${S.prefix || ""}" placeholder="${st.D.prefix || ""}"><small>${t("shp.s.prefixHint", { ex: `${S.prefix || st.D.prefix || "HVO"}-${today.slice(0, 4)}-0001` })}</small></label>
      </div>
      <div class="shp-actions"><button type="button" class="btn btn-primary" data-ssave>${t("shp.s.save")}</button><span class="shp-smsg" role="status"></span></div>
    </div></div>`;
    const g = (k) => $(`[data-k=${k}]`, body);
    const readDel = () => $$("tr[data-d]", body).forEach((tr) => {
      const d = S.delivery[Number(tr.dataset.d)];
      d.label = $("[data-dk=label]", tr).value.trim(); d.date = $("[data-dk=date]", tr).value || ""; d.note = $("[data-dk=note]", tr).value.trim();
    });
    const bindDel = () => $$("[data-ddel]", body).forEach((b) => b.addEventListener("click", () => {
      readDel(); S.delivery.splice(Number(b.dataset.ddel), 1); mount($(".shp-dbox", body), drawDel()); bindDel();
    }));
    bindDel();
    $("[data-dadd]", body).addEventListener("click", () => {
      readDel(); S.delivery.push({ id: "", label: "", date: "", note: "" });
      mount($(".shp-dbox", body), drawDel()); bindDel(); $$("[data-dk=label]", body).pop()?.focus();
    });
    $$("input[name=shp-who]", body).forEach((r) => r.addEventListener("change", () => { g("guests").disabled = r.value === "members" && r.checked; }));
    $("[data-ssave]", body).addEventListener("click", async (ev) => {
      readDel();
      const m = $(".shp-smsg", body);
      if (S.delivery.some((d) => !d.label && (d.date || d.note))) { m.textContent = t("shp.s.dNeedLabel"); return; }
      const send = { open: g("open").checked, members: $("input[name=shp-who][value=members]", body).checked, guests: g("guests").checked,
        other: g("other").checked, message: g("message").value, mail: g("mail").value.trim(), prefix: g("prefix").value,
        delivery: S.delivery.filter((d) => d.label) };
      if (send.mail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(send.mail)) { m.textContent = t("shp.s.badMail"); return; }
      if (send.open && !st.D.products.length && !(await confirmBox(t("shp.s.openEmpty"), { ok: t("shp.s.openAnyway") }))) return;
      ev.target.disabled = true; m.textContent = "";
      try {
        const r = await api(`${base}/settings`, { method: "PUT", body: { settings: send } });
        st.D.settings = r.settings;
        draw();
        const mm = $(".shp-smsg", panel); if (mm) mm.textContent = t("shp.s.saved");
      } catch (e) { ev.target.disabled = false; m.textContent = errText(e); }
    });
  }

  draw();
}

