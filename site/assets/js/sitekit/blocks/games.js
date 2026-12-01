// docs/sites/design.md « Games leaderboard » — the « gamesboard » block: the club's members' best scores in Ozimut's games (the
// colour levels' quizzes and certificates, the map puzzles, scale and distance) and the certificates passed this season, names
// always as « Prénom N. » (the data's: functions/_lib/sitegames.js, a demo's demoData.gamesboard).
// export const render = { gamesboard: (block, ctx) => html } — pure: no DOM, no fetch.
import { esc, t, heading, paras, fmtDate } from "../util.js";
import { arr, props, dataOf, quiet, membersCard, ozFoot } from "./live.js";

const LEVELS = ["green", "blue", "yellow", "orange", "purple"];
const FAMS = { colour: ["colour", "brevet"], puzzle: ["puzzle"], scale: ["scale"], all: ["colour", "brevet", "puzzle", "scale"] };
const TAB = { colour: "colourquiz", puzzle: "mappuzzle", scale: "scale", all: "" };

/** A board's title: « Quiz Vert », « Brevet Bleu », « Règles : vrai ou faux », « Puzzle de carte · 9 pièces », « Échelle et distances ». */
function title(b, ctx) {
  if (b.family === "colour" && b.level === "rules") return t(ctx, "gb.rules");
  if (b.family === "colour" || b.family === "brevet") return t(ctx, `gb.${b.family}`, { lvl: t(ctx, `gb.lvl.${b.level}`) });
  if (b.family === "puzzle") return t(ctx, `gb.puzzle.${b.level}`);
  return t(ctx, "gb.scale");
}
const flag = (level) => (LEVELS.includes(level) ? `<i class="lv-gb-flag ${level}" aria-hidden="true"></i>` : "");

function gamesboard(block, ctx) {
  const p = props(block), which = FAMS[p.games] ? p.games : "colour", fams = FAMS[which];
  const rule = ctx.site && ctx.site.settings && ctx.site.settings.publicData && ctx.site.settings.publicData.games;
  if (!ctx.member && rule !== "public") return membersCard(block, ctx, "gb.members");
  const d = dataOf(ctx, "gamesboard");
  if (!d || Array.isArray(d) || d.locked) return d && d.locked ? membersCard(block, ctx, "gb.members") : quiet(block, ctx, "gb.empty");
  const count = Math.max(1, Math.min(20, +p.count || 5));
  const boards = arr(d.boards).filter((b) => fams.includes(b.family) && arr(b.rows).length);
  const brevets = fams.includes("brevet") ? arr(d.brevets) : [];
  if (!boards.length && !brevets.length) return quiet(block, ctx, "gb.empty");
  const lang = ctx.lang || "fr";
  const br = brevets.length ? `<div class="lv-gb-brevets"><h3 class="lv-h3">${esc(t(ctx, "gb.brevets", { y: d.season || "" }))}</h3><div class="lv-rchips">`
    + brevets.map((x) => `<span class="lv-rchip lv-gb-pass" title="${esc(t(ctx, "gb.brevet", { lvl: t(ctx, `gb.lvl.${x.level}`) }) + (x.at ? " · " + fmtDate(x.at, lang) : ""))}">${flag(x.level)}${esc(x.name)}</span>`).join("")
    + `</div></div>` : "";
  const cards = boards.map((b) => `<div class="lv-gb-card"><h3 class="lv-gb-h">${flag(b.level)}${esc(title(b, ctx))}</h3><ol class="lv-gb-list">`
    + arr(b.rows).slice(0, count).map((r, i) => `<li${i < 3 ? ` class="m${i + 1}"` : ""}><span class="lv-gb-n">${esc(r.name)}</span><span class="lv-gb-s">${esc(r.label || "")}</span></li>`).join("")
    + `</ol></div>`).join("");
  return heading(p.title) + paras(p.intro, "lv-lead")
    + `<div class="lv-gb">${br}${cards ? `<div class="lv-gb-grid">${cards}</div>` : ""}<p class="lv-small lv-muted">${esc(t(ctx, "gb.names"))}</p></div>`
    + ozFoot(ctx, TAB[which] ? `ozimut:games:${TAB[which]}` : "ozimut:games", "gb.see");
}

export const render = { gamesboard };
