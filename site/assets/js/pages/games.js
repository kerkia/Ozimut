// « Jeux »: training games on generated maps, one tab each (after the games catalogued by O'Mate: Ben Brown's
// orienteering games and Rapid Route, Laby's maze). Nothing leaves the browser: the maps, the relief and the drawn
// photos are made here, from a seed. Administrators only for now (2026-10-13).

import { html, $, $$ } from "../util.js";
import { t, loadArea } from "../i18n.js";
import { pageTabs, tabFrom, bindPageTabs } from "../ui.js";
import { runGame } from "../games/quiz.js";

// key, module, export name, levels [[key, label key]] (a level restarts the game with another spec)
const ALL = [
  ["rapid", "rapidroute.js", "spec", [["sprint", "g.rapid.sprint"], ["maze", "g.rapid.maze"]]],
  ["memory", "mapmemory.js", "spec", [["easy", "g.lvl.easy"], ["medium", "g.lvl.medium"], ["hard", "g.lvl.hard"]]],
  ["contour", "contour.js", "spec"],
  ["updown", "updown.js", "spec"],
  ["matching", "matching.js", "spec"],
  ["spot", "spot.js", "spec"],
  ["coursechoice", "coursechoice.js", "spec"],
  ["gaffle", "coursechoice.js", "gaffleSpec"],
  ["forestroute", "forestroute.js", "spec"],
  ["photo", "photomemory.js", "spec"],
  ["trailo", "trailo.js", "spec"],
  ["maze", "maze.js", "spec", [["small", "g.lvl.small"], ["medium", "g.lvl.medium"], ["large", "g.lvl.large"]]],
  // « Quel poste ? » (2026-11-10): « Apprendre »'s training, no settings; Débutant (the quiz's groups) and Avancé (drawn at random)
  ["learntest", "learntest.js", "spec", [["beginner", "g.lvl.beginner"], ["advanced", "g.lvl.advanced"]]],
  // (2026-12-01, after the theory quizzes, map puzzles and distance exercises of clubs' sites — nothing of theirs used; texts in the
  // area catalogue i18n/games.<lang>.js): the colour-level quiz has a second row of choices, its modes (MODES)
  ["colourquiz", "colourquiz.js", "spec", [["green", "g.cq.lvl.green"], ["blue", "g.cq.lvl.blue"], ["yellow", "g.cq.lvl.yellow"], ["orange", "g.cq.lvl.orange"], ["purple", "g.cq.lvl.purple"]]],
  ["mappuzzle", "mappuzzle.js", "spec", [["easy", "g.pz.l9"], ["medium", "g.pz.l16"], ["hard", "g.pz.l25"]]],
  ["scale", "scale.js", "spec"],
  // (« Virtually », a tab here on 2026-11-10, is a Coach page of its own since 2026-11-11: pages/virtually.js; app.js sends
  // #/jeux?onglet=virtually there)
];

// a game's second row of choices: [key, label key, the level row hidden]
const MODES = { colourquiz: [["quiz", "g.cq.mode.quiz"], ["brevet", "g.cq.mode.brevet"], ["rules", "g.cq.mode.rules", true]] };

export async function render(main, { query }) {
  await loadArea("games");
  const GAMES = ALL;
  const tabs = GAMES.map(([k]) => [k, t(`g.${k}.tab`)]);
  // the page opens on its games as tiles, one a game (owner, 2026-10-31: every game in sight at once; on a computer too the
  // same day); a tile opens its game (?onglet=), the browser's back button comes back here
  if (!tabs.some(([k]) => k === query.onglet)) {
    main.innerHTML = html`<div class="mod-tiles-page" data-mod="coach">
      <div class="mod-tiles-head"><p>${t("g.lede")}</p></div>
      <div class="mod-tiles g-tiles">${tabs.map(([k, label]) => html`<a class="mod-tile g-tile" href="#/jeux?onglet=${k}"><b>${label}</b><span>${t(`g.${k}.desc`)}</span></a>`)}</div>
    </div>`;
    return { title: t("nav.games") };
  }
  const tab = tabFrom(tabs, query);
  main.innerHTML = html`
    <div class="page-head"><div><h1>${t("nav.games")}</h1><p class="lede">${t("g.lede")}</p></div></div>
    ${pageTabs(tabs, tab)}
    ${GAMES.map(([k, , , levels]) => html`<div data-panel="${k}" class="g-panel" hidden>
      <div class="g-head"><p class="g-desc">${t(`g.${k}.desc`)}</p>
        ${MODES[k] ? html`<div class="seg g-modes" role="group">${MODES[k].map(([mk, lab], i) => html`<button type="button" data-mode="${mk}" aria-pressed="${i === 0}">${t(lab)}</button>`)}</div>` : ""}
        ${levels ? html`<div class="seg g-levels" role="group">${levels.map(([lk, lab], i) => html`<button type="button" data-level="${lk}" aria-pressed="${i === 0}">${t(lab)}</button>`)}</div>` : ""}</div>
      <div class="g-root card"><div class="card-body" data-game="${k}"></div></div>
    </div>`)}`;
  const running = new Map();                      // game key -> {stop}
  const modeOf = (k) => $(`[data-panel="${k}"] .g-modes [aria-pressed="true"]`, main)?.dataset.mode;
  const start = async (k, level) => {
    const [, file, name, levels] = GAMES.find((g) => g[0] === k);
    const mode = modeOf(k), md = MODES[k]?.find(([mk]) => mk === mode);
    const root = $(`[data-game="${k}"]`, main);
    running.get(k)?.stop();
    root.innerHTML = html`<div class="boot"><div class="spinner"></div></div>`;
    try {
      const mod = await import(`../games/${file}`);
      if (!root.isConnected) return;
      const spec = mod[name](level ?? levels?.[0]?.[0], mode);
      const lv = md?.[2] ? null : levels?.find(([lk]) => lk === (level ?? levels[0][0]));
      spec.palmTitle = [t(`g.${k}.tab`), md && t(md[1]), lv && t(lv[1])].filter(Boolean).join(" · ");
      // « Quel poste ? »: its line of rules and its levels hidden while a run is under way (owner, 2026-11-10: no time to read
      // them, and the question needs the room)
      if (k === "learntest") {
        const head = $(".g-head", root.closest(".g-panel")), was = spec.onState;
        spec.onState = (st, ...a) => { if (head) head.hidden = st === "play"; was?.(st, ...a); };
      }
      running.set(k, runGame(root, spec));
      // a game whose pictures need credits (« Quel poste ? »'s photos) lists them under it
      if (mod.creditsHtml && !$(".lt-credits", root.closest(".g-panel"))) root.closest(".g-root").insertAdjacentHTML("afterend", mod.creditsHtml());
    } catch (e) {
      console.error(e);
      root.innerHTML = html`<div class="empty">${t("err.load")}<br><span class="muted">${String(e.message || e)}</span></div>`;
    }
  };
  // a mode: the level row hidden when the mode has none (« Vrai ou faux des règles »), the game started again
  const showLevels = (k) => { const md = MODES[k]?.find(([mk]) => mk === modeOf(k)), row = $(`[data-panel="${k}"] .g-levels`, main); if (row) row.hidden = !!md?.[2]; };
  $$(".g-modes button", main).forEach((b) => b.addEventListener("click", () => {
    const k = b.closest("[data-panel]").dataset.panel;
    $$("button", b.parentElement).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    showLevels(k);
    start(k, $(`[data-panel="${k}"] .g-levels [aria-pressed="true"]`, main)?.dataset.level);
  }));
  $$(".g-levels button", main).forEach((b) => b.addEventListener("click", () => {
    const panel = b.closest("[data-panel]"), k = panel.dataset.panel;
    $$("button", b.parentElement).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    start(k, b.dataset.level);
  }));
  // the game's tab in sight in the row of twelve (a phone shows three or four)
  $('.page-tabs [aria-selected="true"]', main)?.scrollIntoView({ inline: "center", block: "nearest" });
  bindPageTabs(main, tabs, tab, (k) => { if (!running.has(k)) start(k, $(`[data-panel="${k}"] .g-levels [aria-pressed="true"]`, main)?.dataset.level); });
  return { title: t("nav.games"), cleanup: () => running.forEach((g) => g.stop()) };
}
