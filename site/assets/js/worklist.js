// The list page of a creator's tool (owner, 2026-12-09): Carto's maps and Compoz's course settings land on a page of their own,
// a card a map or course setting — its picture, its name, its facts, what can be done with it —, with « new » and « import » on
// top and files dropped anywhere on it. Opening one opens the tool's editor in full window; the editor's ✕ comes back here, the
// one left marked. The two pages (pages/mapper.js, pages/tracer.js) give the texts, the facts and the actions; this draws them.
//
// mountList(host, cfg) → { refresh(selected), set(items) }
//   cfg: { cls, title, lede, note, newLabel, importLabel, importAccept, dropHint, searchPh, loading, empty, noMatch, offline,
//          placeholder (svg, or it → svg), load() → { items, offline }, errText(e), thumb(it) → url|"", name(it), facts(it) → [lines (strings)],
//          tags(it) → [{ text, cls, tip }], actions(it) → [{ k, label, primary, danger, tip, icon }], onNew(), onImport(files),
//          onAction(k, it), selected }

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const fold = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function mountList(host, cfg) {
  let items = [], offline = false, q = "", selected = cfg.selected || null;
  host.innerHTML = `
    <div class="wl ${esc(cfg.cls || "")}">
      <div class="page-head"><div><h1>${esc(cfg.title)}</h1>${cfg.lede ? `<p class="lede">${esc(cfg.lede)}</p>` : ""}</div>
        <div class="wl-acts"><button type="button" class="btn btn-sm btn-primary" data-wl="new">＋ ${esc(cfg.newLabel)}</button>
          <button type="button" class="btn btn-sm" data-wl="import">⇩ ${esc(cfg.importLabel)}</button>
          <input type="file" hidden data-wl-file${cfg.importAccept ? ` accept="${esc(cfg.importAccept)}"` : ""} multiple></div></div>
      ${cfg.note ? `<p class="wl-note muted">${esc(cfg.note)}</p>` : ""}
      <div class="wl-tools" hidden><input type="search" class="wl-q" placeholder="${esc(cfg.searchPh)}" aria-label="${esc(cfg.searchPh)}"><span class="muted wl-count"></span></div>
      <p class="wl-off notice" hidden>${esc(cfg.offline || "")}</p>
      <div class="wl-grid" aria-live="polite"><div class="muted">${esc(cfg.loading)}</div></div>
      <p class="wl-drop muted">${esc(cfg.dropHint)}</p>
    </div>`;
  const root = host.querySelector(".wl"), grid = root.querySelector(".wl-grid"), file = root.querySelector("[data-wl-file]");
  root.querySelector('[data-wl="new"]').addEventListener("click", () => cfg.onNew());
  root.querySelector('[data-wl="import"]').addEventListener("click", () => { file.value = ""; file.click(); });
  file.addEventListener("change", () => { const f = [...file.files]; if (f.length) cfg.onImport(f); });
  root.querySelector(".wl-q").addEventListener("input", (e) => { q = e.target.value; draw(); });
  // files dropped anywhere on the page: imported (the page decides what they make)
  root.addEventListener("dragover", (e) => { if ([...(e.dataTransfer?.types || [])].includes("Files")) { e.preventDefault(); root.classList.add("over"); } });
  root.addEventListener("dragleave", (e) => { if (e.target === root) root.classList.remove("over"); });
  root.addEventListener("drop", (e) => {
    root.classList.remove("over");
    const f = [...(e.dataTransfer?.files || [])];
    if (!f.length) return;
    e.preventDefault();
    cfg.onImport(f);
  });
  grid.addEventListener("click", (e) => {
    const b = e.target.closest("[data-k]"), card = e.target.closest("[data-id]");
    if (!card) return;
    const it = items.find((x) => x.id === card.dataset.id);
    if (!it) return;
    if (b) { e.preventDefault(); cfg.onAction(b.dataset.k, it, b); return; }
    if (e.target.closest("[data-open]")) { e.preventDefault(); cfg.onAction("open", it); }
  });

  function draw() {
    const shown = q ? items.filter((it) => fold([cfg.name(it), ...cfg.facts(it)].join(" ")).includes(fold(q))) : items;
    root.querySelector(".wl-tools").hidden = items.length < 6;
    root.querySelector(".wl-count").textContent = q ? `${shown.length} / ${items.length}` : "";
    root.querySelector(".wl-off").hidden = !offline;
    if (!items.length) { grid.innerHTML = `<div class="wl-empty">${cfg.empty}</div>`; return; }
    if (!shown.length) { grid.innerHTML = `<div class="muted">${esc(cfg.noMatch)}</div>`; return; }
    grid.innerHTML = shown.map((it) => {
      const src = cfg.thumb(it), tags = cfg.tags(it) || [], acts = cfg.actions(it) || [];
      return `<article class="wl-card${it.id === selected ? " sel" : ""}" data-id="${esc(it.id)}">
        <button type="button" class="wl-thumb" data-open aria-label="${esc(cfg.name(it))}">${src ? `<img src="${esc(src)}" alt="" loading="lazy">` : ""}<span class="wl-ph"${src ? " hidden" : ""}>${(typeof cfg.placeholder === "function" ? cfg.placeholder(it) : cfg.placeholder) || ""}</span></button>
        <div class="wl-body">
          <h2 class="wl-name"><a href="#" data-open>${esc(cfg.name(it))}</a></h2>
          ${tags.length ? `<p class="wl-tags">${tags.map((g) => `<span class="tag ${esc(g.cls || "")}"${g.tip ? ` title="${esc(g.tip)}"` : ""}>${esc(g.text)}</span>`).join("")}</p>` : ""}
          ${cfg.facts(it).filter(Boolean).map((l) => `<p class="wl-fact">${esc(l.charAt(0).toUpperCase() + l.slice(1))}</p>`).join("")}
          <div class="wl-btns">${acts.map((a) => `<button type="button" class="btn btn-sm${a.primary ? " btn-primary" : ""}${a.danger ? " wl-danger" : ""}" data-k="${esc(a.k)}"${a.tip ? ` title="${esc(a.tip)}"` : ""}>${a.icon ? `${a.icon} ` : ""}${esc(a.label)}</button>`).join("")}</div>
        </div></article>`;
    }).join("");
    // a picture that does not come (none made yet, offline): the drawing in its place
    grid.querySelectorAll(".wl-thumb img").forEach((img) => img.addEventListener("error", () => { img.remove(); img.parentElement?.querySelector(".wl-ph")?.removeAttribute("hidden"); }, { once: true }));
    const s = selected && grid.querySelector(".wl-card.sel");
    if (s) s.scrollIntoView({ block: "nearest" });
  }
  async function refresh(sel = selected) {
    selected = sel;
    try { const r = await cfg.load(); items = r.items || []; offline = !!r.offline; }
    catch (e) { grid.innerHTML = `<div class="notice bad">${esc(cfg.errText(e))}</div>`; return; }
    if (!host.isConnected) return;
    draw();
  }
  refresh();
  return { refresh, root, items: () => items };
}
/** A word at the window's bottom for a few seconds (the team's dialogs say « saved » this way from the list). */
export function toast(msg, ms = 4200) {
  if (!msg) return;
  let el = document.getElementById("wl-toast");
  if (!el) { el = document.createElement("div"); el.id = "wl-toast"; el.className = "wl-toast"; el.setAttribute("role", "status"); document.body.appendChild(el); }
  el.textContent = msg; el.hidden = false;
  clearTimeout(el._t); el._t = setTimeout(() => { el.hidden = true; }, ms);
}
