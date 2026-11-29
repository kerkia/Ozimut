// A runner's window over a race's results (owner, 2026-10-30: « Résultats » and « Analyse de course », as « En direct » since
// 2026-10-26): a name in a table opens it instead of leading to the runner's page, which is Stats' — Arena's pages never
// lead into another module. ✕, « Fermer », Échap or a tap beside it close it; on a phone it takes the whole screen.
// Two parts, on one scrolling page:
// - « Sa course » (owner, 2026-11-29, after OrientLive's runner view), when the window is opened from a race: the summary
//   (time, place among the class's ranked runners, gap to the winner, time lost to mistakes and their number, best and worst
//   legs, the status when not OK), and with split times the place after each control as a chart (the gap to the leader
//   under it) and the split table — control, leg time and its rank, cumulative time and the rank there, the gap to the best
//   there, the time lost on the leg (mistakes in red). The definitions are the split analysis's (pages/splits.js,
//   trace/legs.js: the leg's reference time, the runner's usual pace, a mistake past both thresholds); a link opens the
//   analysis with the runner picked;
// - the runner over time, for the method chosen in Arena only (a licensee recognised): in each discipline the runner has a
//   value in or raced in over 3 years (the race's own first), their value today, their place overall and in their category,
//   their races and mispunch rate over 12 months, their podiums and wins over 3 years.
// Mark a name with `data-runner-pop="<licence>"` (empty for a runner not recognised: the race part alone; and `data-name`,
// `data-club`, `data-cat`, `data-terrain`); `bindRunnerPop(main, terrainOf, raceOf)` opens the window on a click, raceOf(button)
// giving the race's context: { cls (a class of a results document, prov/model.py), row (the runner in it), name (the class as
// shown), err ({ pct, s }: the mistake rule), href (the analysis with the runner picked) or onCompare() }.

import { html, raw, fmt, fmtDate, fmtCat, ord, pctN, addDays } from "./util.js";
import { t, tn } from "./i18n.js";
import * as data from "./data.js";
import * as store from "./store.js";
import { cnLabel, freezeAttrs } from "./ui.js";
import { loadRanking } from "./pages/ranking.js";
import { refLegs, legLoss, ERR } from "./trace/legs.js";
import { isScoreClass } from "./arenatabs.js";
import { loadECharts, raceRankChart } from "./charts.js";

const TERRAINS = ["For", "Spr", "VTT", "Ski"];
const rankings = new Map(), facts = new Map();
const rankingOf = (terrain, m) => {
  const k = `${terrain}|${m}`;
  if (!rankings.has(k)) rankings.set(k, loadRanking([m], terrain, data.latestMonth()).catch(() => null));
  return rankings.get(k);
};

/** A runner's figures in each discipline for method m: { month, out: [{ terrain, cn, rank, n, cat, catRank, catN, pm, podiums, wins }] }. */
export function runnerFacts(lic, m) {
  const k = `${data.loadedCountry()}|${lic}|${m}`;
  if (!facts.has(k)) facts.set(k, (async () => {
    const [races, ...rks] = await Promise.all([data.runnerRaces(lic).catch(() => []), ...TERRAINS.map((tr) => rankingOf(tr, m))]);
    const month = data.latestMonth(), from3 = addDays(month, -3 * 365);
    const out = TERRAINS.map((terrain, i) => {
      const rk = rks[i], me = rk?.rows.find((r) => r.lic === String(lic)), cn = me?.cn[m] ?? null;
      const last3 = races.filter((r) => r[data.R.terrain] === terrain && r[data.R.date] > from3);
      if (cn == null && !last3.length) return null;
      const all = cn == null ? [] : rk.rows.filter((r) => r.cn[m] != null), cat = cn != null && me.cat ? all.filter((r) => r.cat === me.cat) : [];
      return { terrain, cn, rank: me?.rank[m] ?? null, n: all.length, cat: me?.cat || "", catRank: cat.length ? 1 + cat.filter((r) => r.cn[m] > cn).length : null,
        catN: cat.length, pm: data.pmRate(races, terrain, month), podiums: last3.filter((r) => r[data.R.place] && r[data.R.place] <= 3).length,
        wins: last3.filter((r) => r[data.R.place] === 1).length };
    }).filter(Boolean);
    return { month, out };
  })());
  return facts.get(k);
}

/** The figures' blocks (the discipline `terrain` first), or a line saying there are none. */
export async function factsHtml(lic, terrain) {
  if (!lic || !data.isPrivateLoaded()) return html`<p class="muted lv-pop-none">${t("lv.pop.noRank")}</p>`;
  const m = store.arenaMethod(), f = await runnerFacts(lic, m);
  const list = [...f.out].sort((a, b) => (b.terrain === terrain) - (a.terrain === terrain));
  return list.length ? html`<div class="lv-pop-sub muted">${t("lv.pop.asOf", { cn: cnLabel(m), d: fmtDate(f.month) })}</div>
    ${list.map((d) => html`<div class="lv-pop-d${d.terrain === terrain ? " here" : ""}">
      <div class="lv-pop-dh"><span>${t(`terrain.${d.terrain}`)}</span><b>${d.cn != null ? fmt(d.cn) : html`<span class="muted">${t("rn.unranked")}</span>`}</b></div>
      ${d.cn != null ? html`<div>${t("lv.pop.rank", { r: ord(d.rank), n: fmt(d.n) })}${d.catRank ? html` · ${t("lv.pop.catRank", { r: ord(d.catRank), n: fmt(d.catN), cat: fmtCat(d.cat) })}` : ""}</div>` : ""}
      <div class="muted">${tn("lv.pop.races", d.pm.n)}${d.pm.n ? ` · ${t("lv.pop.pm", { p: pctN((100 * d.pm.pm) / d.pm.n) })}` : ""} · ${tn("lv.pop.pods", d.podiums)}${
        d.wins ? ` ${tn("lv.pop.wins", d.wins)}` : ""}</div></div>`)}`
    : html`<p class="muted lv-pop-none">${t("lv.pop.nothing")}</p>`;
}

// ---- the runner's race ------------------------------------------------------------------------------------------------
const clock = (s) => {
  if (s == null) return "—";
  if (s < 0) return `−${clock(-s)}`;
  s = Math.round(s);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}` : `${m}:${String(sec).padStart(2, "0")}`;
};
const signed = (s) => (s == null ? "" : `${s >= 0 ? "+" : "−"}${clock(Math.abs(s))}`);
const ST = { mp: "status.pm", dnf: "status.abandon", dsq: "status.disqualifie", ot: "status.hors_delai", dns: "status.dns", nc: "status.nc", run: "ra.running" };
const stWord = (s) => (ST[s] ? t(ST[s]) : "—");
// the finish's cumulative time: a finisher's, and a mispunched runner's when the list gives it (as splits.js)
const finishAt = (r) => ((r.status === "ok" || r.status === "mp") && r.time_s != null ? r.time_s : null);
const rankOf = (vals, v) => (v == null ? null : 1 + vals.filter((x) => x != null && x < v).length);

/** The runner's race in their class: { status, time, place, n, gap, legs: null | [{ i, ctl, code, leg, legRank, legN, cum, cumRank,
 *  cumN, gap, lost, mistake, best }], lost, mistakes, bestLeg, worstLeg } — the legs only when the class has split times for them. */
export function raceStats(cls, row, err = ERR, score = false) {
  const ok = (r) => r.status === "ok" && r.time_s != null;
  const fin = cls.runners.filter(ok), win = fin.length ? Math.min(...fin.map((r) => r.time_s)) : null;
  const out = { status: row.status || "ok", time: ok(row) ? row.time_s : null, place: row.place ?? null,
    n: cls.runners.filter((r) => r.place != null).length || fin.length, gap: ok(row) && win != null ? row.time_s - win : null, legs: null };
  // a score race (a rogaine): placed by points; its controls in the order taken are the analysis's (no legs to compare)
  if (score || isScoreClass(cls)) {
    out.score = true;
    out.gap = null;
    out.taken = row.n ?? (row.splits ? row.splits.filter((x) => x != null).length : null);
    out.pts = row.pts ?? null;
    return out;
  }
  if (!row.splits?.some((x) => x != null)) return out;
  const n = cls.controls?.length || Math.max(...cls.runners.map((r) => r.splits?.length || 0));
  const codes = cls.controls || [];
  const R = cls.runners.filter((r) => r.splits).map((r) => {
    const cum = [...r.splits.slice(0, n), finishAt(r)];
    while (cum.length < n + 1) cum.splice(cum.length - 1, 0, null);
    const legs = cum.map((c, i) => (c != null && (i === 0 || cum[i - 1] != null) ? c - (i ? cum[i - 1] : 0) : null));
    return { r, cum, legs };
  });
  const me = R.find((x) => x.r === row);
  if (!me) return out;
  const L = n + 1, ref = refLegs(R.map((x) => x.legs), L), loss = legLoss(me.legs, ref, err);
  out.legs = Array.from({ length: L }, (_, i) => {
    const legs = R.map((x) => x.legs[i]), cums = R.map((x) => x.cum[i]);
    const best = legs.filter((v) => v != null && v > 0), bestCum = cums.filter((v) => v != null);
    const leg = me.legs[i], cum = me.cum[i];
    return { i, ctl: i === n ? null : i + 1, code: i === n ? "" : String(codes[i] ?? ""), leg, legRank: rankOf(legs, leg), legN: best.length,
      cum, cumRank: rankOf(cums, cum), cumN: bestCum.length, gap: cum == null || !bestCum.length ? null : cum - Math.min(...bestCum),
      lost: loss[i].lost, mistake: loss[i].mistake, best: leg != null && best.length && leg === Math.min(...best) };
  });
  const mis = out.legs.filter((l) => l.mistake);
  out.mistakes = mis.length;
  out.lost = mis.reduce((s, l) => s + l.lost, 0);
  const ranked = out.legs.filter((l) => l.legRank != null);
  out.bestLeg = ranked.length ? ranked.reduce((a, b) => (b.legRank < a.legRank ? b : a)) : null;
  // the worst leg: the most time lost on a mistake, else the worst leg rank
  out.worstLeg = mis.length ? mis.reduce((a, b) => (b.lost > a.lost ? b : a)) : ranked.length > 1 ? ranked.reduce((a, b) => (b.legRank > a.legRank ? b : a)) : null;
  return out;
}

// a leg named by the control it leads to: « → 5 (54) », « → Arrivée »
const legName = (l) => `→ ${l.ctl == null ? t("spl.finish") : l.code && l.code !== String(l.ctl) ? `${l.ctl} (${l.code})` : l.ctl}`;
const tile = (label, value, sub = "", cls = "") => html`<div class="rp-tile${cls ? ` ${cls}` : ""}"><div class="rp-tl">${label}</div><div class="rp-tv">${value}</div>${
  sub ? html`<div class="rp-ts muted">${sub}</div>` : ""}</div>`;

/** The race part of the window (its chart drawn by drawRace once in the page). */
export function raceHtml(ctx) {
  const s = ctx.stats || (ctx.stats = raceStats(ctx.cls, ctx.row, ctx.err || ERR, !!ctx.score));
  const ok = s.status === "ok" && s.time != null;
  const tiles = [
    tile(t("rp.time"), ok ? clock(s.time) : html`<span class="rp-st">${stWord(s.status)}</span>`,
      !ok && s.legs ? t("rp.lastAt", { c: (s.legs.filter((l) => l.cum != null).pop() || {}).ctl ?? "—" }) : ""),
    tile(t("rp.place"), s.place != null ? ord(s.place) : "—", s.n ? t("rp.ofN", { n: fmt(s.n) }) : ""),
    ...(s.score ? [] : [tile(t("rp.gap"), s.gap != null ? (s.gap ? signed(s.gap) : "0:00") : "—", s.gap === 0 ? t("rp.winner") : "")]),
  ];
  if (s.score && s.taken != null) tiles.push(tile(t("sh.score.col.n"), fmt(s.taken)));
  if (s.score && s.pts != null) tiles.push(tile(t("spl.sc.pts"), fmt(s.pts)));
  if (s.legs) {
    tiles.push(tile(t("rp.lost"), s.lost ? clock(s.lost) : "0:00", s.mistakes ? tn("rp.mistakes", s.mistakes) : t("rp.noMistake"), s.mistakes ? "bad" : ""));
    if (s.bestLeg) tiles.push(tile(t("rp.bestLeg"), ord(s.bestLeg.legRank), legName(s.bestLeg), s.bestLeg.legRank === 1 ? "good" : ""));
    if (s.worstLeg) tiles.push(tile(t("rp.worstLeg"), s.worstLeg.mistake ? signed(s.worstLeg.lost) : ord(s.worstLeg.legRank), legName(s.worstLeg),
      s.worstLeg.mistake ? "bad" : ""));
  }
  const rule = t("spl.err.rule", { p: fmt((ctx.err || ERR).pct), s: fmt((ctx.err || ERR).s) });
  const table = s.legs ? html`<div class="rp-tw"><table class="data compact rp-t"${raw(freezeAttrs(1, 1))}><thead><tr>
      <th>${t("lv.punch.ctl")}</th><th class="r" title="${t("rp.legRank.hint")}">${t("lv.punch.leg")}</th>
      <th class="r" title="${t("rp.cumRank.hint")}">${t("lv.punch.cum")}</th><th class="r" title="${t("rp.gap.hint")}">${t("lv.behind")}</th>
      <th class="r" title="${t("rp.lost.hint")}">${t("spl.lost")}</th></tr></thead>
    <tbody>${s.legs.map((l) => html`<tr${raw(l.mistake ? ' class="rp-err"' : "")}>
      <td class="rp-c">${l.ctl == null ? t("spl.finish") : html`<b>${l.ctl}</b>${l.code && l.code !== String(l.ctl) ? html` <span class="muted">${l.code}</span>` : ""}`}</td>
      <td class="r num">${l.leg == null ? "—" : html`<span class="${l.best ? "rp-best" : l.mistake ? "rp-bad" : ""}">${clock(l.leg)}</span> <span class="rp-rk">${l.legRank ?? ""}</span>`}</td>
      <td class="r num">${l.cum == null ? "—" : html`${clock(l.cum)} <span class="rp-rk">${l.cumRank ?? ""}</span>`}</td>
      <td class="r num">${l.gap == null ? "" : l.gap ? signed(l.gap) : html`<span class="rp-best">0:00</span>`}</td>
      <td class="r num">${l.lost == null ? "" : l.mistake ? html`<b class="rp-bad">${signed(l.lost)}</b>` : Math.abs(l.lost) < 0.5 ? ""
        : html`<span class="muted">${signed(l.lost)}</span>`}</td></tr>`)}</tbody></table></div>` : "";
  const go = ctx.href ? html`<a class="btn btn-sm" href="${ctx.href}">${t("rp.toAnalysis")} →</a>`
    : ctx.onCompare ? html`<button type="button" class="btn btn-sm" data-rp-compare>${t("rp.toAnalysis")}</button>` : "";
  return html`<section class="rp">
    <div class="rp-h"><span>${t("rp.title")}</span>${ctx.name ? html` <span class="muted">· ${ctx.name}</span>` : ""}</div>
    <div class="rp-tiles">${tiles}</div>
    ${s.legs ? html`<div class="lv-pop-st">${t("rp.chart")}</div><div class="rp-chart" role="img" aria-label="${t("rp.chart")}"></div>
      <div class="lv-pop-st">${t("rp.splits")}</div>${table}
      <p class="muted rp-foot">${t("rp.foot", { rule })}</p>`
    : html`<p class="muted rp-foot">${t(s.score ? "rp.scoreNote" : s.status === "run" ? "rp.noSplitsYet" : "rp.noSplits")}</p>`}
    ${go ? html`<div class="rp-go">${go}</div>` : ""}</section>`;
}

/** Draws the race part's chart in `root` (once its HTML is there). */
export async function drawRace(root, ctx) {
  const el = root?.querySelector(".rp-chart"), s = ctx?.stats;
  if (!el || !s?.legs) return;
  try { await loadECharts(); } catch (e) { el.remove(); return; }
  if (!el.isConnected) return;
  raceRankChart(el, { categories: s.legs.map((l) => (l.ctl == null ? t("rp.finShort") : String(l.ctl))),
    names: s.legs.map((l) => (l.ctl == null ? t("spl.finish") : `${t("lv.punch.ctl")} ${l.ctl}${l.code && l.code !== String(l.ctl) ? ` (${l.code})` : ""}`)),
    place: s.legs.map((l) => l.cumRank), gap: s.legs.map((l) => l.gap), placeName: t("rp.chart.place"), gapName: t("rp.chart.gap"),
    fmtGap: (v) => (v ? signed(v) : "0:00"), fmtPlace: (v) => ord(v) });
}

/** Open the window for a runner: { lic, name, club, cat, terrain, race? } (race: raceOf's context). */
export async function openRunnerPop(main, x) {
  let dlg = main.querySelector("#rn-pop");
  if (!dlg) {
    dlg = document.createElement("dialog");
    dlg.id = "rn-pop"; dlg.className = "lv-pop";
    dlg.innerHTML = `<div class="lv-pop-in"></div>`;
    dlg.addEventListener("click", (e) => {
      if (e.target === dlg || e.target.closest("[data-pop-close]")) { dlg.close(); return; }
      if (e.target.closest("[data-rp-compare]")) { const f = dlg._compare; dlg.close(); f?.(); return; }
      if (e.target.closest(".rp-go a")) dlg.close();
    });
    main.append(dlg);
  }
  const race = x.race || null;
  dlg.classList.toggle("rp-wide", !!race);
  dlg._compare = race?.onCompare || null;
  const head = html`<div class="lv-pop-h"><div><div class="lv-pop-n">${x.name}</div><div class="muted">${x.club || ""}${x.cat ? ` · ${fmtCat(x.cat)}` : ""}</div></div>
    <button type="button" class="lv-pop-x" data-pop-close aria-label="${t("lv.pop.close")}" title="${t("lv.pop.close")}">✕</button></div>`;
  const foot = html`<div class="lv-pop-f"><button type="button" class="btn btn-sm btn-primary" data-pop-close>${t("lv.pop.close")}</button></div>`;
  const want = Symbol("pop");
  dlg._want = want;
  let mid = "";
  try { mid = race ? raceHtml(race) : ""; } catch (e) { console.error(e); mid = ""; }
  const over = (body) => (race ? html`<div class="lv-pop-st rp-over">${t("rp.overall")}</div>${body}` : body);
  const inner = dlg.querySelector(".lv-pop-in");
  inner.innerHTML = html`${head}${mid}${x.lic || !race ? over(html`<p class="muted">${t("lv.loading")}</p>`) : ""}${foot}`;
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
  if (race) drawRace(inner, race);
  if (!x.lic && race) return;
  const body = await factsHtml(x.lic, x.terrain);
  if (dlg._want !== want) return;
  const at = inner.querySelector(".rp-over") || null;
  if (at) {
    // only the overall part is replaced: the chart already drawn stays
    while (at.nextElementSibling && !at.nextElementSibling.classList.contains("lv-pop-f")) at.nextElementSibling.remove();
    at.insertAdjacentHTML("afterend", String(body));
  } else inner.innerHTML = html`${head}${body}${foot}`;
}

/** Names marked data-runner-pop in `main` open the window; raceOf(button) gives the race's context, or null. */
export function bindRunnerPop(main, terrainOf = () => null, raceOf = () => null) {
  main.addEventListener("click", (e) => {
    const b = e.target.closest("[data-runner-pop]");
    if (!b || e.target.closest("#rn-pop")) return;
    e.preventDefault();
    let race = null;
    try { race = raceOf(b); } catch (err) { race = null; }
    if (!b.dataset.runnerPop && !race) return;
    openRunnerPop(main, { lic: b.dataset.runnerPop || "", name: b.dataset.name || b.textContent.trim(), club: b.dataset.club || "",
      cat: b.dataset.cat || "", terrain: b.dataset.terrain || terrainOf(), race });
  });
}
