// « Échelle et distances » (2026-12-01, after the distance exercises of clubs' « coin technique » pages — none of theirs used): a run
// of quick rounds on maps drawn here (mapgen.js) — the length of a leg judged against the map's scale bar, the double paces it takes,
// where to stop after a number of paces counted along a bearing, and the map-to-ground arithmetic of a scale.

import { html, $, fmt, pctN } from "../util.js";
import { t } from "../i18n.js";
import { forestMap, sprintMap, COL } from "./mapgen.js";
import { mapCanvas, drawCourse, leg, framed } from "./common.js";
import { int, range, pick, shuffle } from "./rng.js";
import { LETTERS } from "./quiz.js";

const TOL = 0.15;
const KINDS = ["est", "est", "est", "pace", "pace", "rev", "rev", "comp", "comp", "comp"];
const m = (v) => t("g.cq.m", { n: fmt(Math.round(v)) });

/** The scale bar in the map's bottom left corner: a round length 50-130 px long. */
function scaleBar(ctx, view, h) {
  const len = [10, 20, 25, 50, 100, 200, 250].find((L) => L * view.scale >= 50) || 250, px = len * view.scale;
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.fillRect(8, h - 36, px + 24, 28);
  ctx.strokeStyle = "#111"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(18, h - 14); ctx.lineTo(18 + px, h - 14);
  for (const x of [18, 18 + px / 2, 18 + px]) { ctx.moveTo(x, h - 19); ctx.lineTo(x, h - 9); }
  ctx.stroke();
  ctx.fillStyle = "#111"; ctx.font = "bold 12px system-ui, sans-serif"; ctx.textAlign = "center";
  ctx.fillText(m(len), 18 + px / 2, h - 22);
  ctx.restore();
}

/** A typed answer (metres or double paces): right within TOL of `real`. */
function typed(stage, api, real, unit, puzzle) {
  const row = document.createElement("form");
  row.className = "row sc-in";
  row.innerHTML = html`<input type="number" inputmode="decimal" min="0" step="any" required aria-label="${t(`g.sc.in.${unit}`)}"><span>${t(`g.sc.in.${unit}`)}</span><button class="btn btn-primary" type="submit">${t("g.validate")}</button>`;
  stage.append(row);
  const inp = $("input", row);
  setTimeout(() => inp.focus({ preventScroll: true }), 50);
  row.addEventListener("submit", (e) => {
    e.preventDefault();
    const v = Number(String(inp.value).replace(",", "."));
    if (!Number.isFinite(v) || v <= 0) return;
    inp.disabled = true; $("button", row).disabled = true;
    const off = (v - real) / real, show = unit === "m" ? m : (x) => fmt(Math.round(x));
    puzzle.info = t("g.sc.info", { real: show(real), yours: show(v), pct: (off >= 0 ? "+" : "−") + pctN(Math.round(Math.abs(off) * 100)) });
    api.done({ ok: Math.abs(off) <= TOL, choice: show(v) });
  });
}

export function spec() {
  let maps = null, kinds = [];
  const mapOf = (r, sprint) => {
    maps ||= {};
    return (maps[sprint ? "s" : "f"] ||= sprint ? sprintMap(int(r, 0, 2 ** 31), { w: 700, h: 700 }) : forestMap(int(r, 0, 2 ** 31), { w: 900, h: 900, features: 1, relief: range(r, 20, 32) }));
  };
  return {
    key: "scale", count: KINDS.length, scoring: "count",
    intro: t("g.sc.rules", { n: KINDS.length, tol: Math.round(TOL * 100) }),
    make(i, r) {
      if (i === 0) kinds = shuffle(r, KINDS);
      const kind = kinds[i], sprint = r() < 0.4, p = int(r, 16, 25) * 2;
      if (kind === "comp") {
        const s = pick(r, [4000, 5000, 7500, 10000, 15000]), mm = int(r, 8, 60), real = (mm * s) / 1000;
        const labels = shuffle(r, [real, real * 10, real / 10, real * 1.5].map((x) => m(x)));
        const right = m(real), opts = LETTERS.slice(0, 4);
        return { options: opts, labels: Object.fromEntries(opts.map((o, k) => [o, labels[k]])), answer: opts[labels.indexOf(right)],
          text: t("g.sc.comp.q", { s: fmt(s), mm }), info: t("g.cq.scale.e", { s: fmt(s), k: fmt(s / 1000, s % 1000 ? 1 : 0) }), render() {} };
      }
      const map = mapOf(r, sprint), size = sprint ? 340 : 560, PX = 420;
      if (kind === "rev") {
        const D = sprint ? range(r, 60, 170) : range(r, 120, 320), n = Math.round((D * p) / 100);
        const fs = shuffle(r, [0.55, 0.75, 1.35, 1.65]).slice(0, 3).concat(1).sort((a, b) => a - b);
        const ang = range(r, 0, Math.PI * 2), ux = Math.cos(ang), uy = Math.sin(ang), far = D * fs[3];
        const a = [range(r, size / 2, map.w - size / 2) - (ux * far) / 2, range(r, size / 2, map.h - size / 2) - (uy * far) / 2];
        const pts = fs.map((f) => [a[0] + ux * D * f, a[1] + uy * D * f]);
        const letters = shuffle(r, LETTERS.slice(0, 4)), answer = letters[fs.indexOf(1)];
        return { options: LETTERS.slice(0, 4), labels: {}, answer, text: t("g.sc.rev.q", { p, n }),
          info: t("g.sc.rev.info", { d: m(D) }),
          render(stage) {
            const [c, ctx, view] = mapCanvas(map, a[0] + (ux * far) / 2, a[1] + (uy * far) / 2, size, PX);
            const P = (q) => [(q[0] - view.x) * view.scale, (q[1] - view.y) * view.scale];
            const [x0, y0] = P(a), [x1, y1] = P([a[0] + ux * (far + 25), a[1] + uy * (far + 25)]);
            ctx.save(); ctx.strokeStyle = COL.course; ctx.lineWidth = 2;
            ctx.beginPath();                                    // the start triangle, its tip along the bearing
            for (let k = 0; k < 3; k++) { const th = ang + (k * 2 * Math.PI) / 3; ctx.lineTo(x0 + 11 * Math.cos(th), y0 + 11 * Math.sin(th)); }
            ctx.closePath(); ctx.stroke(); ctx.setLineDash([6, 4]);
            ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.setLineDash([]);
            pts.forEach((q, k) => { const [x, y] = P(q);
              ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.fill(); ctx.strokeStyle = "#111"; ctx.lineWidth = 1.5; ctx.stroke();
              ctx.fillStyle = "#111"; ctx.font = "bold 12px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(letters[k], x, y + 0.5); });
            ctx.restore();
            scaleBar(ctx, view, PX);
            stage.append(framed(c, ""));
          } };
      }
      let L = null;
      for (let k = 0; k < 5 && !L; k++) L = leg(r, map, sprint ? 60 : 130, sprint ? 200 : 420, 40);
      if (!L) L = [[map.w / 2 - 80, map.h / 2], [map.w / 2 + 80, map.h / 2]];
      const real = Math.hypot(L[1][0] - L[0][0], L[1][1] - L[0][1]);
      const puzzle = {
        answer: null, labels: {},
        text: kind === "pace" ? t("g.sc.pace.q", { p }) : t("g.sc.est.q"),
        answerText: kind === "pace" ? fmt(Math.round((real * p) / 100)) : m(real),
        render(stage, api) {
          // the window inside the map (beyond its edge nothing is drawn)
          const clamp = (v, n) => Math.min(n - size / 2, Math.max(size / 2, v));
          const [c, ctx, view, o] = mapCanvas(map, clamp((L[0][0] + L[1][0]) / 2, map.w), clamp((L[0][1] + L[1][1]) / 2, map.h), size, PX);
          drawCourse(ctx, L, view, { ...o, numbers: false, finish: false });
          scaleBar(ctx, view, PX);
          stage.append(framed(c, ""));
          typed(stage, api, kind === "pace" ? (real * p) / 100 : real, kind === "pace" ? "steps" : "m", puzzle);
        },
      };
      return puzzle;
    },
  };
}
