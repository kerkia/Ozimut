// Club sites' builder › Tableau de bord: the address (copy, QR code for a poster), the state (changes in the draft against the
// published site), the site's health (computed: the last article's age, empty pages, images without a text, the legal notice,
// a price list of a past season), the visits of the last 30 days (counts only, no cookie), the latest of the log, the figures.

import { html, raw, $, fmt } from "../util.js";
import { t, tn } from "../i18n.js";
import { sites } from "./api.js";
import { ic, dialog, copy, when, toast, tt, mb } from "./ui.js";
import { diffs, health, counts } from "./model.js";
import { loadMedia } from "./upload.js";

const DAYS = 30;
const HINT = new Set(["noPost", "postOld", "emptyPages", "noAlt", "legalMissing", "pricesOld", "offMenu"]);   // the checks with a second line

/** Visits by day over the last 30 days, pages and sources, from the stats' months. */
export function visits(months = {}, now = new Date()) {
  const byDay = [], pages = new Map(), refs = new Map();
  for (let i = DAYS - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86400000);
    const ym = d.toISOString().slice(0, 7), dd = d.toISOString().slice(8, 10);
    const day = months[ym]?.days?.[dd] || {};
    let n = 0;
    for (const [pg, c] of Object.entries(day)) { n += +c || 0; pages.set(pg, (pages.get(pg) || 0) + (+c || 0)); }
    byDay.push({ day: d.toISOString().slice(0, 10), n });
  }
  for (const m of Object.values(months)) for (const [h, c] of Object.entries(m.refs || {})) refs.set(h, (refs.get(h) || 0) + (+c || 0));
  return { byDay, total: byDay.reduce((a, x) => a + x.n, 0), pages: [...pages].sort((a, b) => b[1] - a[1]).slice(0, 6), refs: [...refs].sort((a, b) => b[1] - a[1]).slice(0, 6) };
}
function chart(byDay) {
  const W = 600, H = 150, pl = 30, pb = 20, pt = 10, max = Math.max(5, ...byDay.map((x) => x.n));
  const nice = Math.ceil(max / 5) * 5, N = byDay.length;
  const x = (i) => pl + (i / Math.max(1, N - 1)) * (W - pl - 8), y = (v) => pt + (1 - v / nice) * (H - pt - pb);
  const line = byDay.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(d.n).toFixed(1)}`).join(" ");
  const grid = [0, nice / 2, nice].map((v) => `<line x1="${pl}" x2="${W - 8}" y1="${y(v)}" y2="${y(v)}" class="cs-grid"/><text x="${pl - 6}" y="${y(v) + 4}" text-anchor="end" class="cs-axis">${fmt(v)}</text>`).join("");
  const lab = [0, Math.floor(N / 2), N - 1].map((i) => `<text x="${x(i)}" y="${H - 4}" text-anchor="middle" class="cs-axis">${byDay[i]?.day.slice(8, 10)}/${byDay[i]?.day.slice(5, 7)}</text>`).join("");
  return raw(`<svg class="cs-spark" viewBox="0 0 ${W} ${H}" role="img" aria-label="${t("cs.dash.chartAlt")}">${grid}<path d="${line} L${x(N - 1)} ${y(0)} L${x(0)} ${y(0)} Z" class="cs-area"/><path d="${line}" class="cs-line"/>${lab}</svg>`);
}
const bars = (rows, label) => html`<div class="cs-bars">${rows.map(([k, n]) => html`<div class="cs-bar"><span class="cs-bar-t"><i style="width:${Math.round((n / Math.max(1, rows[0][1])) * 100)}%"></i><span>${label(k)}</span></span><b>${fmt(n)}</b></div>`)}</div>`;

export async function render(el, S, { go }) {
  const D = S.doc;
  const url = S.url(), host = `${S.host()}${S.base}`;
  const n = S.pub ? diffs(S.doc, S.pub).length : null;
  const c = counts(D);
  const pageTitle = (slug) => (slug === "" || slug === "/" ? (D.pages?.[0]?.title || t("cs.pg.home")) : (D.pages || []).find((p) => p.slug === slug)?.title || slug);
  el.innerHTML = html`<div class="cs-sec-h"><div><h2>${t("cs.sec.tableau")}</h2><p class="muted">${t("cs.dash.lede")}</p></div></div>
    <div class="cs-dash">
      <section class="card cs-c7"><div class="card-body cs-addrcard"><div class="cs-qr" data-qr title="${t("cs.dash.qr")}"></div>
        <div class="stack" style="gap:8px"><span class="cs-kicker">${t("cs.dash.addr")}</span><div class="cs-bigaddr">${host}</div>
        <div class="row">${S.meta.pubRev ? html`<span class="tag cs-good">${ic("check", 12)} ${t("cs.state.published")}</span>` : html`<span class="tag">${t("cs.state.never")}</span>`}
          ${n ? html`<span class="tag cs-warn">${tn("cs.dash.drafts", n)}</span>` : ""}
          ${S.meta.pubAt ? html`<span class="muted">${t("cs.dash.lastPub", { at: when(S.meta.pubAt), who: S.meta.byName || "" })}</span>` : ""}</div>
        <div class="row"><button type="button" class="btn btn-sm" data-copy>${ic("copy", 15)} ${t("cs.dash.copy")}</button>
          <button type="button" class="btn btn-sm" data-qrbig>${ic("qr", 15)} ${t("cs.dash.qrPoster")}</button>
          ${S.rights.site ? html`<button type="button" class="btn btn-sm" data-go="publication">${ic("publish", 15)} ${t("cs.dash.seeChanges")}</button>` : ""}</div></div></div></section>
      <section class="card cs-c5"><div class="card-head"><div><h2>${t("cs.dash.health")}</h2><div class="hint">${t("cs.dash.healthHint")}</div></div><span class="tag" data-hscore></span></div>
        <div class="card-body"><ul class="cs-check" data-health></ul></div></section>
      <section class="card cs-c8"><div class="card-head"><div><h2>${t("cs.dash.visits")}</h2><div class="hint">${t("cs.dash.visitsHint")}</div></div></div>
        <div class="card-body" data-visits><div class="boot"><div class="spinner"></div></div></div></section>
      <section class="card cs-c4"><div class="card-head"><h2>${t("cs.dash.figures")}</h2></div><div class="card-body">
        <div class="cs-stats"><div class="cs-stat"><b>${c.pages}</b><span>${tn("cs.dash.pages", c.pages)}</span></div><div class="cs-stat"><b>${c.blocks}</b><span>${tn("cs.dash.blocks", c.blocks)}</span></div>
          <div class="cs-stat"><b class="cs-live">${c.live}</b><span>${t("cs.dash.liveBlocks")}</span></div><div class="cs-stat"><b data-nposts>…</b><span>${t("cs.dash.posts")}</span></div>
          ${S.quota ? html`<div class="cs-stat"><b>${mb(S.quota.used)}</b><span>${t("cs.dash.of", { limit: mb(S.quota.limit) })}</span></div>` : ""}</div>
        <p class="muted">${c.blocks ? t("cs.dash.liveShare", { pct: Math.round((c.live / c.blocks) * 100) }) : ""}</p></div></section>
      ${S.rights.site ? html`<section class="card cs-c12"><div class="card-head"><h2>${t("cs.dash.log")}</h2></div><div class="card-body" data-log><div class="boot"><div class="spinner"></div></div></div></section>` : ""}
    </div>`;

  import("../phonelink.js").then(({ qrSvg }) => qrSvg(url)).then((svg) => { const q = $("[data-qr]", el); if (q) q.innerHTML = svg; }).catch(() => {});
  $("[data-copy]", el).addEventListener("click", () => copy(url));
  $("[data-qrbig]", el).addEventListener("click", async () => {
    const { qrSvg } = await import("../phonelink.js");
    const svg = await qrSvg(url);
    dialog({ title: t("cs.dash.qrTitle"), cls: "small",
      body: html`<div class="cs-qrbig">${raw(svg)}</div><p class="cs-center"><b>${host}</b></p><p class="hint cs-center">${t("cs.dash.qrHint")}</p>`.s,
      foot: html`<button type="button" class="btn" data-close>${t("cs.close")}</button><button type="button" class="btn btn-primary" data-dl>${ic("download", 15)} ${t("cs.dash.qrSave")}</button>`.s,
      onMount: (d) => d.querySelector("[data-dl]").addEventListener("click", () => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
        a.download = `qr-${(S.meta.slug || "site")}.svg`;
        a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      }) });
  });
  el.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => go(b.dataset.go)));

  // health: drawn now, again once the articles and the library are known
  const drawHealth = () => {
    const H = health(S.doc, { posts: S.posts, media: S.media });
    const box = $("[data-health]", el); if (!box) return;
    const good = H.filter((h) => h.ok).length;
    $("[data-hscore]", el).textContent = t("cs.dash.score", { ok: good, n: H.length });
    box.innerHTML = html`${H.map((h) => html`<li class="${h.info ? "info" : h.ok ? "ok" : "todo"}"><span class="cs-ic">${h.ok ? "✓" : "!"}</span>
      <span class="grow">${t(`cs.health.${h.what}`, h.vars || {})}${HINT.has(h.what) ? html`<small>${t(`cs.health.${h.what}.h`, h.vars || {})}</small>` : ""}</span>
      ${h.go && (!h.ok || h.info) ? html`<button type="button" class="btn btn-sm" data-fix="${JSON.stringify(h.go)}">${t(h.ok ? "cs.see" : "cs.fix")}</button>` : ""}</li>`)}`;
    box.querySelectorAll("[data-fix]").forEach((b) => b.addEventListener("click", () => { const g = JSON.parse(b.dataset.fix); go(g.sec, g); }));
    const np = $("[data-nposts]", el); if (np) np.textContent = S.posts ? String(S.posts.filter((p) => p.state === "published").length) : "…";
  };
  drawHealth();
  const off = S.on("posts", () => { if (!el.isConnected) return off(); drawHealth(); });
  loadMedia(S).then(() => el.isConnected && drawHealth());
  if (!S.posts) sites.posts(S.key).then((j) => { S.posts = j.posts || []; if (el.isConnected) drawHealth(); }).catch(() => {});

  // visits
  if (S.rights.site) {
    sites.stats(S.key, 2).then((j) => {
      const v = visits(j.months || {});
      const box = $("[data-visits]", el); if (!box) return;
      box.innerHTML = !v.total ? html`<p class="empty">${t("cs.dash.noVisits")}</p>` : html`
        <div class="cs-stats"><div class="cs-stat"><b>${fmt(v.total)}</b><span>${t("cs.dash.visitsN")}</span></div>
          <div class="cs-stat"><b>${fmt(Math.round(v.total / DAYS))}</b><span>${t("cs.dash.perDay")}</span></div></div>
        ${chart(v.byDay)}
        <div class="cs-dash cs-dash-in"><div class="cs-c6"><h3 class="cs-h3">${t("cs.dash.topPages")}</h3>${bars(v.pages, pageTitle)}</div>
          <div class="cs-c6"><h3 class="cs-h3">${t("cs.dash.refs")}</h3>${v.refs.length ? bars(v.refs, (h) => h || t("cs.dash.direct")) : html`<p class="muted">${t("cs.dash.noRefs")}</p>`}</div></div>`;
    }).catch(() => { const box = $("[data-visits]", el); if (box) box.innerHTML = html`<p class="empty">${t("cs.dash.noVisits")}</p>`; });
    sites.log(S.key).then((j) => {
      const box = $("[data-log]", el); if (!box) return;
      const L = (j.log || []).slice(0, 8);
      box.innerHTML = L.length ? html`<ul class="cs-log">${L.map((x) => html`<li><span class="muted">${when(x.at)}</span> <b>${x.name || ""}</b> ${tt(`cs.log.${x.what}`, x.what)}${x.ref ? html` <span class="muted">· ${x.ref}</span>` : ""}${x.note ? html` — <i>${x.note}</i>` : ""}</li>`)}</ul>
        <button type="button" class="btn btn-sm btn-ghost" data-go2="equipe">${t("cs.dash.allLog")}</button>` : html`<p class="muted">${t("cs.dash.noLog")}</p>`;
      box.querySelector("[data-go2]")?.addEventListener("click", () => go("equipe"));
    }).catch(() => { const box = $("[data-log]", el); if (box) box.innerHTML = ""; });
  } else $("[data-visits]", el).closest(".card").remove();
  return {};
}

export { toast };
