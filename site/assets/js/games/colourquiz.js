// « Quiz des balises de couleur » (2026-12-01, owner: « enrich Ozimut games with those found online on club sites »; clubs publish
// the theory quizzes of the FFCO's colour-level programme — none of their questions is used here). Five levels, green to purple, each
// a bank of written questions (games/colourbank.<lang>.js: Ozimut's own, the same ids in the four languages) and questions made
// here from Ozimut's own drawings: a map symbol (isom.js, its name the catalogue's `ms.s.<code>`), a control description symbol
// (Purple Pen's, tracer/symbols.js), a map colour, a direction or a bearing on a drawn compass rose, a scale, a pace count, a climb.
// Three modes: « Quiz » (15 questions), « Brevet » (20, 16 to pass: a certificate on screen for a signed-in account) and « Vrai ou
// faux des règles » (statements on the rules and safety). Each answer is followed by its explanation (the engine's `info`).

import { html, raw, fmt, dateFormat, displayName } from "../util.js";
import { t, lang, has } from "../i18n.js";
import * as auth from "../auth.js";
import { loadSymbols, symbol, symbolsFor, symbolName } from "../tracer/symbols.js";
import { cdSymbolSvg } from "../cdsymbol.js";
import { isomSvg } from "../isom.js";
import { shuffle, int, pick } from "./rng.js";
import { COL } from "./mapgen.js";

const BANK = (await import(`./colourbank.${lang()}.js`).catch(() => import("./colourbank.en.js"))).default;
await loadSymbols();

export const LEVELS = ["green", "blue", "yellow", "orange", "purple"];
export const MODES = ["quiz", "brevet", "rules"];
const SHADE = { green: "#2e9e4f", blue: "#2867c9", yellow: "#e9b400", orange: "#f07b14", purple: "#8a2be2" };
const OPTS = ["a", "b", "c", "d"];
const BREVET = { count: 20, pass: 16 };

// ---- the questions made from drawings ----------------------------------------------------------------------------------------

// map symbols by level (ISOM 2017-2's numbers, cumulative): the plainest first
const ISOM_POOL = [
  ["101", "201", "301", "304", "401", "403", "405", "406", "408", "410", "501", "502", "505", "521", "701", "703", "706"],
  ["102", "104", "109", "111", "112", "204", "305", "306", "308", "402", "404", "418", "503", "506", "507", "513.1", "516", "520", "709"],
  ["103", "106", "107", "108", "110", "202", "206", "208", "210", "302", "307", "407", "409", "412", "415", "416", "419", "504", "508", "509", "510", "515", "518", "526", "708"],
  ["105.1", "113", "114", "115", "203.1", "205", "207", "209", "211", "212", "309", "310", "311", "312", "313", "413", "414", "511", "512", "514", "517", "519", "522", "524", "525", "527", "528", "529", "530", "531", "532", "710", "711", "712", "713"],
  ["105.2", "203.2", "213", "214", "215", "303", "513.2", "523", "601", "602", "603", "702", "704", "705", "707", "715"],
];
// control description symbols by level (Purple Pen's ids), cumulative
const CD_POOL = [
  ["1.9", "1.10", "1.12", "2.1", "2.4", "3.1", "4.4", "4.9", "5.1", "5.2", "5.9", "5.11"],
  ["1.2", "1.3", "1.14", "3.4", "3.7", "4.5", "4.7", "5.8", "5.13", "5.17", "10.1", "10.2"],
  ["1.4", "1.6", "1.8", "1.11", "1.13", "2.5", "2.6", "2.8", "3.2", "3.5", "4.3", "4.8", "4.10", "5.4", "5.6", "5.20", "11.7", "8.1", "8.3", "8.4"],
  ["G", "E", "11.9", "11.10", "11.11", "11.12", "11.13", "11.15"],
  ["D", "F"],
];
const COLOURS = { white: "#ffffff", yellow: COL.open, green: COL.green3, blue: "#3d94dd", brown: COL.contour, black: "#111111", purple: COL.course, olive: COL.olive };
const DIRS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

const upTo = (pool, L) => pool.slice(0, L + 1).flat();
const unique = (arr) => [...new Set(arr)];

/** A multiple-choice question from a right answer and candidate wrong ones (distinct labels). */
function choice(r, { text, pic = "", right, wrong, info = "" }) {
  const w = shuffle(r, unique(wrong.filter((x) => x && x !== right))).slice(0, 3);
  if (w.length < 3) return null;
  const labels = shuffle(r, [right, ...w]);
  return { text, pic, labels, answer: labels.indexOf(right), info };
}

function cdIds(L) {
  const out = [];
  for (const x of upTo(CD_POOL, L)) {
    if (/^[A-H]$/.test(x)) out.push(...symbolsFor(x).map((s) => s.id).filter((id) => !/single|deep|high/.test(id)));
    else out.push(x);
  }
  return unique(out).filter((id) => symbol(id));
}

const FAMILIES = {
  colour: { levels: [0, 1], make(r) {
    const keys = Object.keys(COLOURS), k = pick(r, keys);
    return choice(r, { text: t("g.cq.col.q"), right: t(`g.cq.col.${k}`), wrong: keys.map((x) => t(`g.cq.col.${x}`)),
      pic: html`<span class="cq-swatch" style="background:${COLOURS[k]}"></span>`, info: t("g.cq.col.e") });
  } },
  isom: { levels: [0, 4], make(r, L) {
    const pool = upTo(ISOM_POOL, L).filter((c) => has(`ms.s.${c}`) && isomSvg(c));
    const c = pick(r, pool.slice(L ? -ISOM_POOL[L].length * 2 : 0));
    const svg = isomSvg(c, parseFloat(c) >= 700 ? 200 : 168, "cq-isom");
    return choice(r, { text: t("g.cq.isom.q"), pic: svg, right: t(`ms.s.${c}`), wrong: shuffle(r, pool).map((x) => t(`ms.s.${x}`)), info: t("g.cq.isom.e", { n: c }) });
  } },
  cd: { levels: [1, 4], make(r, L) {
    const ids = cdIds(L), id = pick(r, ids), s = symbol(id);
    const same = ids.filter((x) => symbol(x).k === s.k), others = same.length >= 4 ? same : ids;
    const name = (x) => symbolName(symbol(x), lang());
    return choice(r, { text: t("g.cq.cd.q"), pic: html`<span class="lt-syms"><span class="lt-cell">${cdSymbolSvg(s, 64, "lt-sym")}</span></span>`,
      right: name(id), wrong: shuffle(r, others).map(name), info: t("g.cq.cd.e", { c: s.k }) });
  } },
  dir: { levels: [0, 2], make(r, L) {
    const d = int(r, 0, 7), rot = L ? int(r, -3, 3) * 15 : 0;
    const wrong = [DIRS[(d + 4) % 8], DIRS[(d + 1) % 8], DIRS[(d + 7) % 8], DIRS[(d + 2) % 8]].map((x) => t(`g.cq.d.${x}`));
    return choice(r, { text: t(rot ? "g.cq.dir.qRot" : "g.cq.dir.q"), pic: rose(d * 45, rot, false), right: t(`g.cq.d.${DIRS[d]}`), wrong, info: t(rot ? "g.cq.dir.eRot" : "g.cq.dir.e") });
  } },
  bearing: { levels: [2, 4], make(r, L) {
    const step = L === 2 ? 30 : L === 3 ? 10 : 5, b = int(r, 0, 360 / step - 1) * step, rot = L >= 3 ? int(r, -4, 4) * 10 : 0;
    const deg = (x) => t("g.cq.deg", { n: ((x % 360) + 360) % 360 });
    return choice(r, { text: t("g.cq.bear.q"), pic: rose(b, rot, true), right: deg(b), wrong: [deg(b + 180), deg(360 - b), deg(90 - b), deg(b + 90), deg(b - 90)], info: t("g.cq.bear.e") });
  } },
  scale: { levels: [1, 4], make(r, L) {
    const scales = [[10000], [10000, 15000], [10000, 15000, 4000], [15000, 10000, 4000, 5000, 7500]][Math.min(3, L - 1)];
    const s = pick(r, scales);
    if (L >= 3 && r() < 0.5) {                       // the ground to the paper, in mm
      const m = pick(r, s <= 5000 ? [20, 40, 60, 80, 100, 120] : [150, 225, 300, 450, 600, 750]);
      const mm = (m * 1000) / s;
      const lab = (v) => t("g.cq.mm", { n: fmt(v, v % 1 ? 1 : 0) });
      return choice(r, { text: t("g.cq.scale.q2", { m, s: fmt(s) }), right: lab(mm), wrong: [lab(mm * 10), lab(mm / 10), lab(mm * 2), lab(mm / 2)], info: t("g.cq.scale.e", { s: fmt(s), k: fmt(s / 1000, s % 1000 ? 1 : 0) }) });
    }
    const cm = L === 1 ? int(r, 1, 5) : int(r, 2, 16) / 2;
    const m = (cm * s) / 100;
    const lab = (v) => t("g.cq.m", { n: fmt(v, v % 1 ? 1 : 0) });
    return choice(r, { text: t("g.cq.scale.q", { d: t("g.cq.cm", { n: fmt(cm, cm % 1 ? 1 : 0) }), s: fmt(s) }), right: lab(m),
      wrong: [lab(m * 10), lab(m / 10), lab(m * 1.5), lab(m * 2), lab(m / 2)], info: t("g.cq.scale.e", { s: fmt(s), k: fmt(s / 1000, s % 1000 ? 1 : 0) }) });
  } },
  pace: { levels: [2, 4], make(r, L) {
    const p = int(r, 16, 25) * 2;
    if (L >= 3 && r() < 0.5) {
      const d = int(r, 3, 16) * 25, n = Math.round((d * p) / 100);
      const lab = (v) => t("g.cq.m", { n: Math.round(v / 5) * 5 });
      return choice(r, { text: t("g.cq.pace.q2", { p, n }), right: lab((n * 100) / p), wrong: [lab(n), lab(n * 2), lab((n * 100) / p * 1.5), lab((n * 100) / p / 2)], info: t("g.cq.pace.e") });
    }
    const d = int(r, 2, 16) * 25, n = Math.round((d * p) / 100);
    return choice(r, { text: t("g.cq.pace.q", { p, d }), right: String(n), wrong: [String(d), String(Math.round(n * 2)), String(Math.round(n / 2)), String(Math.round((d / p) * 10))], info: t("g.cq.pace.e") });
  } },
  contour: { levels: [3, 4], make(r, L) {
    const e = L === 4 && r() < 0.5 ? 2.5 : 5, k = int(r, 2, 9), h = k * e;
    const lab = (v) => t("g.cq.m", { n: fmt(v, v % 1 ? 1 : 0) });
    return choice(r, { text: t("g.cq.contour.q", { e: fmt(e, e % 1 ? 1 : 0), k }), right: lab(h), wrong: [lab(k), lab((k + 1) * e), lab((k - 1) * e), lab(h * 2)], info: t("g.cq.contour.e") });
  } },
};

/** A compass rose: the map's north lines turned by `rot` degrees, a dot (« you ») in the middle and a control at `ang` degrees
 *  from the north lines' north; `ring`, a ring of ticks every 30° (the bearings). */
function rose(ang, rot, ring) {
  const S = 220, c = S / 2, R = 78, rad = (a) => ((a - 90) * Math.PI) / 180;
  const a = ang + rot, x = c + R * Math.cos(rad(a)), y = c + R * Math.sin(rad(a));
  const lines = [-80, -40, 0, 40, 80].map((o) => { const ux = Math.cos(rad(rot + 90)) * o, uy = Math.sin(rad(rot + 90)) * o, dx = Math.cos(rad(rot)) * 140, dy = Math.sin(rad(rot)) * 140;
    return `<line x1="${c + ux - dx}" y1="${c + uy - dy}" x2="${c + ux + dx}" y2="${c + uy + dy}" stroke="#3d94dd" stroke-width="1.6"/>`; }).join("");
  const nx = c + Math.cos(rad(rot)) * 96, ny = c + Math.sin(rad(rot)) * 96;
  const arrow = `<g transform="translate(${nx} ${ny}) rotate(${rot})"><path d="M0,-9 L6,5 L0,1 L-6,5 Z" fill="#3d94dd"/></g>`;
  const ticks = ring ? Array.from({ length: 12 }, (_, i) => { const t0 = rad(rot + i * 30);
    return `<line x1="${c + 100 * Math.cos(t0)}" y1="${c + 100 * Math.sin(t0)}" x2="${c + 106 * Math.cos(t0)}" y2="${c + 106 * Math.sin(t0)}" stroke="#888" stroke-width="${i % 3 ? 1 : 2}"/>`; }).join("") : "";
  return `<svg class="cq-rose" viewBox="0 0 ${S} ${S}" width="${S}" height="${S}" role="img" aria-label="${t("g.cq.rose")}"><rect width="${S}" height="${S}" fill="#fff"/>
    <clipPath id="cqclip"><rect width="${S}" height="${S}"/></clipPath><g clip-path="url(#cqclip)">${lines}</g>${arrow}${ticks}
    <line x1="${c}" y1="${c}" x2="${x}" y2="${y}" stroke="${COL.course}" stroke-width="2" stroke-dasharray="4 3"/>
    <circle cx="${c}" cy="${c}" r="5" fill="#111"/><circle cx="${x}" cy="${y}" r="11" fill="none" stroke="${COL.course}" stroke-width="2.4"/></svg>`;
}

// ---- the spec ------------------------------------------------------------------------------------------------------------------

function puzzleOf(q) {
  const labels = Object.fromEntries(OPTS.map((o, i) => [o, q.labels[i]]));
  return { options: OPTS, labels, answer: OPTS[q.answer], text: q.text, info: q.info,
    render(stage) { if (q.pic) stage.insertAdjacentHTML("beforeend", html`<div class="cq-pic">${typeof q.pic === "string" ? raw(q.pic) : q.pic}</div>`); } };
}

/** The game's spec for the engine (games/quiz.js runGame): `level` one of LEVELS, `mode` one of MODES. */
export function spec(level = "green", mode = "quiz") {
  if (!LEVELS.includes(level)) level = "green";
  if (!MODES.includes(mode)) mode = "quiz";
  const L = LEVELS.indexOf(level);
  let root = null, order = [];
  if (mode === "rules") {
    return { key: "colour-rules", palmKey: "colour-rules", count: 15, scoring: "count",
      intro: html`<p>${t("g.cq.rules.rules", { n: 15 })}</p>`,
      make(i, r) {
        if (i === 0) order = shuffle(r, BANK.tf.slice());
        const s = order[i % order.length];
        return { options: ["v", "f"], labels: { v: t("g.cq.true"), f: t("g.cq.false") }, answer: s.v ? "v" : "f", text: s.s, info: s.e, render() {} };
      } };
  }
  const count = mode === "brevet" ? BREVET.count : 15;
  const gen = mode === "brevet" ? 7 : 5;
  const fams = Object.entries(FAMILIES).filter(([, f]) => L >= f.levels[0] && L <= f.levels[1]).map(([k]) => k);
  return {
    key: `${mode === "brevet" ? "brevet" : "colour"}-${level}`, count, scoring: "count",
    intro: html`<p><span class="cq-flag" style="--cq:${SHADE[level]}"></span> ${t(mode === "brevet" ? "g.cq.rules.brevet" : "g.cq.rules.quiz", { n: count, lvl: t(`g.cq.lvl.${level}`), pass: BREVET.pass })}</p>
      <p class="muted">${t("g.cq.rules.more")}</p>`,
    onState(st, R) {
      if (st !== "done" || mode !== "brevet" || !root) return;
      const right = R.filter((x) => x.ok).length, el = root;
      queueMicrotask(() => el.querySelector(".g-summary")?.insertAdjacentHTML("afterbegin", certificate(level, right)));
    },
    make(i, r) {
      if (i === 0) {
        // the written questions of the level, else (a short bank) those of the level below; the made ones spread through the run
        const written = shuffle(r, BANK[level].slice()), slots = shuffle(r, Array.from({ length: count }, (_, k) => k < gen));
        let w = 0;
        order = slots.map((made) => (made ? { fam: pick(r, fams) } : { q: written[w++ % written.length] }));
      }
      const o = order[i];
      let q = null;
      if (o.fam) for (let k = 0; k < 6 && !q; k++) { try { q = FAMILIES[k ? pick(r, fams) : o.fam].make(r, L); } catch (e) { console.error(e); } }
      if (!q) { const b = o.q || pick(r, BANK[level]); const labels = shuffle(r, [b.a, ...b.w]); q = { text: b.q, labels, answer: labels.indexOf(b.a), info: b.e }; }
      const p = puzzleOf(q), render = p.render;
      p.render = (stage, api) => { root = api.root; render(stage); };
      return p;
    },
  };
}

/** The brevet's certificate (a signed-in account who passed), or what is missing. */
function certificate(level, right) {
  const of = BREVET.count;
  if (right < BREVET.pass) return html`<p class="cq-cert-fail">${t("g.cq.cert.fail", { n: right, of, need: BREVET.pass })}</p>`;
  const s = auth.session();
  if (!s?.uid || s.demo) return html`<p class="cq-cert-fail">${t("g.cq.cert.login", { n: right, of })}</p>`;
  return html`<div class="cq-cert" style="--cq:${SHADE[level]}">
    <svg class="cq-cert-flag" viewBox="0 0 40 40" aria-hidden="true"><path d="M2 2H38V38Z" fill="#fff"/><path d="M2 2V38H38Z" fill="var(--cq)"/><rect x="1" y="1" width="38" height="38" fill="none" stroke="#333" stroke-width="2"/></svg>
    <p class="cq-cert-k">${t("g.cq.cert.kicker")}</p>
    <h3>${t(`g.cq.brevet.${level}`)}</h3>
    <p class="cq-cert-name">${displayName(s.nom || "")}</p>
    <p>${t("g.cq.cert.done", { date: dateFormat({ day: "numeric", month: "long", year: "numeric" }).format(new Date()), n: right, of })}</p>
    <p class="cq-cert-note">${t("g.cq.cert.note")}</p></div>`;
}

/** For the tests (data/_trtest): the families of made questions and the puzzle they become. */
export const _test = { FAMILIES, puzzleOf };
