// « Puzzle de carte » (2026-12-01, after the map puzzles clubs offer young runners — none of theirs used): a forest or sprint map drawn
// here (mapgen.js) with a course in purple, cut into 9, 16 or 25 square pieces and shuffled; the runner swaps pieces (a drag onto
// another, or a tap on one then on another) until the map is whole. The clock runs until the last piece is in place.

import { html, $, $$ } from "../util.js";
import { t } from "../i18n.js";
import { forestMap, sprintMap, passable } from "./mapgen.js";
import { mapCanvas, drawCourse } from "./common.js";
import { int, range, shuffle } from "./rng.js";

export const LEVELS = [["easy", "g.pz.l9"], ["medium", "g.pz.l16"], ["hard", "g.pz.l25"]];
const SIDE = { easy: 3, medium: 4, hard: 5 };
const fmtS = (ms) => `${(ms / 1000).toFixed(1).replace(".", ",")} s`;

/** A map window with a looping course of `n` controls, drawn on a canvas: its picture as a data URL. */
function picture(r) {
  const sprint = r() < 0.5;
  const map = sprint ? sprintMap(int(r, 0, 2 ** 31)) : forestMap(int(r, 0, 2 ** 31), { features: 1.3, relief: range(r, 22, 34) });
  const size = sprint ? 260 : 380, cx = range(r, size / 2 + 10, map.w - size / 2 - 10), cy = range(r, size / 2 + 10, map.h - size / 2 - 10);
  const pts = [];
  for (let k = 0; k < 400 && pts.length < 6; k++) {
    const p = [range(r, cx - size / 2 + 28, cx + size / 2 - 28), range(r, cy - size / 2 + 28, cy + size / 2 - 28)];
    if (passable(map, p[0], p[1]) && pts.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > size / 5)) pts.push(p);
  }
  pts.sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx));
  pts.push(pts[0].map((v, i) => v + (i ? 12 : -12)));                       // the finish beside the start
  const [c, ctx, view, o] = mapCanvas(map, cx, cy, size, 480, { contours: true });
  drawCourse(ctx, pts, view, { ...o, radius: sprint ? 8 : 9 });
  return c.toDataURL("image/png");
}

export function spec(level = "easy") {
  if (!SIDE[level]) level = "easy";
  const n = SIDE[level], N = n * n;
  return {
    key: `puzzle-${level}`, count: 1, scoring: "time",
    intro: t("g.pz.rules", { n: N }),
    palmScore: (R) => (R[0]?.ok ? { value: R[0].ms / 1000, higher: false, label: fmtS(R[0].ms), extra: t(`g.pz.l${N}`) } : { value: NaN }),
    make(i, r) {
      const src = picture(r);
      // shuffled, with few pieces left in place
      let order = [];
      for (let k = 0; k < 60; k++) { order = shuffle(r, [...Array(N).keys()]); if (order.filter((p, j) => p === j).length <= Math.floor(N / 8)) break; }
      let swaps = 0, done = false;
      const puzzle = {
        answer: null, labels: {}, answerText: t("g.pz.answer"),
        render(stage, api) {
          const wrap = document.createElement("div");
          wrap.className = "pz-wrap";
          wrap.innerHTML = html`<div class="pz-board" style="--n:${n}">${order.map((p, j) => html`<button type="button" class="pz-cell" data-at="${j}" aria-label="${t("g.pz.alt")}"></button>`)}</div>
            <div class="row g-tools"><span class="muted">${t("g.pz.hint")}</span><span class="spacer"></span><button type="button" class="btn btn-sm pz-give">${t("g.pz.giveup")}</button></div>`;
          stage.append(wrap);
          const board = $(".pz-board", wrap), cells = $$(".pz-cell", wrap);
          const paint = () => cells.forEach((c, j) => {
            const p = order[j], x = p % n, y = Math.floor(p / n);
            c.style.backgroundImage = `url(${src})`;
            c.style.backgroundSize = `${n * 100}% ${n * 100}%`;
            c.style.backgroundPosition = `${(x / (n - 1)) * 100}% ${(y / (n - 1)) * 100}%`;
          });
          paint();
          const whole = () => order.every((p, j) => p === j);
          const swap = (a, b) => {
            if (a === b || done) return;
            [order[a], order[b]] = [order[b], order[a]];
            swaps++;
            paint();
            if (whole()) { done = true; board.classList.add("pz-whole"); api.done({ ok: true, choice: t("g.pz.done", { n: swaps }) }); }
          };
          let sel = null, drag = null;
          const select = (j) => { cells.forEach((c, k) => c.classList.toggle("pz-sel", k === j)); sel = j; };
          board.addEventListener("pointerdown", (e) => {
            const c = e.target.closest(".pz-cell");
            if (!c || done) return;
            e.preventDefault();
            drag = { j: +c.dataset.at, x: e.clientX, y: e.clientY, moved: false, el: c };
            board.setPointerCapture(e.pointerId);
          });
          board.addEventListener("pointermove", (e) => {
            if (!drag) return;
            const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
            if (!drag.moved && Math.hypot(dx, dy) < 6) return;
            drag.moved = true;
            drag.el.classList.add("pz-drag");
            drag.el.style.transform = `translate(${dx}px, ${dy}px)`;
          });
          const end = (e) => {
            if (!drag) return;
            const d = drag; drag = null;
            d.el.classList.remove("pz-drag"); d.el.style.transform = "";
            if (!d.moved) {                                     // a tap: choose, or swap with the one chosen
              if (sel == null) select(d.j);
              else { const a = sel; select(null); swap(a, d.j); }
              return;
            }
            const under = document.elementFromPoint(e.clientX, e.clientY)?.closest(".pz-cell");
            select(null);
            if (under && board.contains(under)) swap(d.j, +under.dataset.at);
          };
          board.addEventListener("pointerup", end);
          board.addEventListener("pointercancel", () => { if (drag) { drag.el.classList.remove("pz-drag"); drag.el.style.transform = ""; drag = null; } });
          $(".pz-give", wrap).addEventListener("click", () => { if (!done) { done = true; api.done({ ok: false, choice: t("g.pz.gaveup") }); } });
          puzzle._show = () => { order = [...Array(N).keys()]; paint(); board.classList.add("pz-whole"); $(".pz-give", wrap).disabled = true; };
        },
        solution() { puzzle._show?.(); },
        get info() { return t("g.pz.swaps", { n: swaps }); },
      };
      return puzzle;
    },
  };
}
