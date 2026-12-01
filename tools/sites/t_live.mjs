// Tests of the club sites' live blocks (docs/sites/design.md): every block of the families live, com and ev renders
// without throwing — with no data, with the reference data of tools/sites/sample/live-data.json, for a visitor, a member
// and the builder's preview, in the four languages — and leaves no key, « undefined », « NaN » or object in its HTML.
// The four catalogues live.<lang>.js hold the same keys. Run: node tools/sites/t_live.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { BLOCKS } from "../../site/assets/js/sitekit/schema.js";
import { render as live } from "../../site/assets/js/sitekit/blocks/live.js";
import { render as com } from "../../site/assets/js/sitekit/blocks/committee.js";
import { render as ev } from "../../site/assets/js/sitekit/blocks/event.js";
import fr from "../../site/assets/js/sitekit/i18n/live.fr.js";
import en from "../../site/assets/js/sitekit/i18n/live.en.js";
import de from "../../site/assets/js/sitekit/i18n/live.de.js";
import es from "../../site/assets/js/sitekit/i18n/live.es.js";

const here = dirname(fileURLToPath(import.meta.url));
const sample = JSON.parse(readFileSync(join(here, "sample", "live-data.json"), "utf8"));
const R = { live, com, ev };
// the blocks of 2026-12-01: one module each, any family (render.js looks them up by type after the family's)
const EXTRA = Object.assign({}, ...(await Promise.all(["links", "albums", "newsletter", "doma", "shop"].map((m) =>
  import(`../../site/assets/js/sitekit/blocks/${m}.js`).then((x) => x.render || {}).catch(() => ({}))))));

let fails = 0, checks = 0;
const ok = (c, msg) => { checks++; if (!c) { fails++; console.error("FAIL " + msg); } };

// every live / committee / event block type has its renderer, and nothing more
for (const [type, def] of Object.entries(BLOCKS)) {
  if (def.family === "ed") continue;
  ok(typeof (R[def.family][type] || EXTRA[type]) === "function", `${type}: no renderer in ${def.family}`);
}
for (const [fam, r] of Object.entries(R)) for (const type of Object.keys(r)) ok(BLOCKS[type] && BLOCKS[type].family === fam, `${fam}.${type}: not in schema.BLOCKS`);

// the four catalogues hold the same keys and the same {placeholders}
const cats = { fr, en, de, es };
const ph = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join(",");
for (const [lang, c] of Object.entries(cats)) {
  for (const k of Object.keys(fr)) {
    ok(k in c, `live.${lang}.js: missing ${k}`);
    if (k in c) ok(ph(c[k]) === ph(fr[k]), `live.${lang}.js: ${k} placeholders ${ph(c[k])} ≠ ${ph(fr[k])}`);
  }
  for (const k of Object.keys(c)) ok(k in fr, `live.${lang}.js: ${k} not in live.fr.js`);
}

// the props each block is tried with: its defaults, then every select option and bool flipped
function variants(type) {
  const out = [{ title: "Titre du bloc" }];
  for (const [name, kind, opt] of BLOCKS[type].fields) {
    if (kind === "select") for (const o of opt.options) out.push({ title: "T", [name]: o });
    if (kind === "bool") out.push({ [name]: true }, { [name]: false });
    if (kind === "number") out.push({ [name]: 2 });
    if (name === "map") out.push({ map: "vernaie" }, { map: "absente" });
  }
  return out;
}
const bad = (html) => {
  const s = String(html);
  const m = s.match(/undefined|NaN|\[object Object\]|>\s*lv\.[a-zA-Z.]+|"lv\.[a-zA-Z]+\.[a-zA-Z.]+"/);
  return m ? m[0] : "";
};
const settingsFor = (rule) => ({ ...sample.site, settings: { ...sample.site.settings, publicData: { ...sample.site.settings.publicData, ranking: rule } } });

let renders = 0;
for (const [type, def] of Object.entries(BLOCKS)) {
  if (def.family === "ed") continue;
  const fn = R[def.family][type];
  if (!fn) continue;
  for (const lang of ["fr", "en", "de", "es"]) {
    for (const who of [{ member: false }, { member: true }, { preview: true }]) {
      for (const data of [{}, sample.data]) {
        for (const props of variants(type)) {
          for (const rule of type === "ranking" ? ["members", "public", "off"] : ["members"]) {
            const ctx = { lang, now: sample.now, base: "/hautvernay", data, site: settingsFor(rule), ...who };
            const block = { id: "b1", type, props };
            let html;
            try { html = fn(block, ctx); } catch (e) { ok(false, `${type} ${lang} ${JSON.stringify(who)} ${data === sample.data ? "data" : "empty"} ${JSON.stringify(props)}: threw ${e.stack}`); continue; }
            renders++;
            ok(typeof html === "string", `${type}: returned ${typeof html}`);
            const b = bad(html);
            ok(!b, `${type} ${lang} ${JSON.stringify(props)}: « ${b} » in the HTML`);
            if (data === sample.data && !(type === "ranking" && rule === "off" && !who.preview)) ok(html.length > 80, `${type} ${lang}: nearly empty with data (${html.length})`);
            if (data !== sample.data && !who.member && !who.preview && type !== "ranking" && type !== "join") ok(html === "", `${type}: visitor sees « ${html.slice(0, 60)} » without data`);
          }
        }
      }
    }
  }
}
// the members' rule of the ranking
const rk = (member, rule) => live.ranking({ id: "r", type: "ranking", props: {} }, { lang: "fr", now: sample.now, data: sample.data, site: settingsFor(rule), member });
ok(rk(false, "members").includes("lv-members") && !rk(false, "members").includes("Lucas"), "ranking: a visitor sees the members' card");
ok(rk(true, "members").includes("Lucas"), "ranking: a member sees the ranking");
ok(rk(false, "public").includes("Lucas"), "ranking: public for all");
ok(rk(true, "off") === "", "ranking: off draws nothing");
// a few contents
const ctx = { lang: "fr", now: sample.now, base: "/hautvernay", data: sample.data, site: sample.site };
const ag = live.agenda({ id: "a", type: "agenda", props: { view: "month" } }, ctx);
ok(/data-month="2026-12"(?![^>]*hidden)/.test(ag), "agenda month: December shown first");
ok(ag.includes("Clôture dans 1 jour"), "agenda: deadline badge");
ok(!ag.includes("Nocturne urbaine") || ag.includes("Inscriptions closes"), "agenda: closed entries said");
const tr = live.trainings({ id: "t", type: "trainings", props: { signup: true, past: true } }, ctx);
ok(tr.includes('data-lv-join="t1"') && tr.includes("J&#39;y serai") && tr.includes("1 séance passée"), "trainings: join buttons, mine, past");
const ve = ev.volunteers({ id: "v", type: "volunteers", props: {} }, ctx);
ok(ve.includes("data-lv-missing"), "volunteers: missing count");
console.log(`${renders} renders, ${checks} checks, ${fails} failed`);
process.exit(fails ? 1 : 0);
