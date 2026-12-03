// The Bleu's and the Jaune's rules (owner, 2026-12-03) on the « Carte du jour » of a run of days: every day must get its six
// courses, the Bleu's controls on a visible track or seen from it, the Jaune's off the paths.   node tools/virtually/t_easycourses.mjs [days]
import { build } from "../../site/assets/js/games/vgenworker.js";
import { dayOpts } from "../../site/assets/js/games/vgenpack.js";
const days = +(process.argv[2] || 10);
let fail = 0;
for (let k = 0; k < days; k++) {
  const d = new Date(Date.UTC(2026, 11, 1 + k)), key = d.toISOString().slice(0, 10).replace(/-/g, "");
  const { courses, ms } = build(dayOpts(key));
  const ids = courses.map((c) => c.id), miss = ["blue", "yellow", "orange_md", "orange_ld", "violet_md", "violet_ld"].filter((i) => !ids.includes(i));
  if (miss.length) fail++;
  const kinds = (id) => (courses.find((c) => c.id === id)?.controls.slice(1, -1).map((p) => p.feature).join(" ") || "—");
  console.log(key, `${(ms / 1000).toFixed(1)} s`, miss.length ? `MISSING ${miss.join(",")}` : "6 courses",
    `| blue ${(courses.find((c) => c.id === "blue")?.length / 1000).toFixed(1)} km: ${kinds("blue")} | yellow: ${kinds("yellow")}`);
}
process.exit(fail ? 1 : 0);
