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
const EXTRA = Object.assign({}, ...(await Promise.all(["links", "albums", "newsletter", "doma", "shop", "games"].map((m) =>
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
// the rows' tags: what matters (organised by the club, national), not « Déplacements » on every race; the members' count
{
  const items = [{ id: "a1", date: "2099-05-02", name: "Régionale maison", kind: "race", discipline: "For", organised: true },
    { id: "a2", date: "2099-05-09", name: "Nationale du Nord", kind: "race", discipline: "For", level: "Nat.", entered: 12 },
    { id: "a3", date: "2099-05-16", name: "Départementale", kind: "race", discipline: "Spr", level: "Dép." },
    { id: "o4", date: "2099-05-20", name: "Séance club", kind: "training", organised: true }];
  for (const view of ["list", "month", "timeline"]) {
    const h = live.agenda({ id: "g", type: "agenda", props: { view } }, { lang: "fr", now: "2099-05-01", data: { agenda: items } });
    const tags = (h.match(/<p class="lv-tags">.*?<\/p>/g) || []).join("|");
    ok(!tags.includes("Déplacements"), `agenda ${view}: no « Déplacements » tag on a row`);
    ok(h.includes("Déplacements"), `agenda ${view}: the « Déplacements » chip kept`);
    ok(/<article class="lv-ev k-own org[^"]*"[^>]*>(?:(?!<\/article>).)*Régionale maison/.test(h) && tags.includes("Organisée par le club"), `agenda ${view}: an organised competition highlighted and tagged`);
    ok(tags.includes('lv-tag-nat">National<'), `agenda ${view}: a national one tagged`);
    ok(h.includes("12 membres inscrits"), `agenda ${view}: the members signed up`);
    ok(!/<article class="lv-ev [^"]*org[^"]*"[^>]*>(?:(?!<\/article>).)*Séance club/.test(h) && tags.includes("Entraînements"), `agenda ${view}: a training keeps its kind, not highlighted`);
  }
  const cal = com.calendar ? com.calendar({ id: "c", type: "calendar", props: {} }, { lang: "fr", now: "2099-05-01", data: { calendar: items.map((x) => ({ ...x, club: "Un club" })) } }) : "";
  ok(!cal || !cal.includes(" org\""), "a committee's calendar: no row marked as the club's");
}
const tr = live.trainings({ id: "t", type: "trainings", props: { signup: true, past: true } }, ctx);
ok(tr.includes('data-lv-join="t1"') && tr.includes("J&#39;y serai") && tr.includes("1 séance passée"), "trainings: join buttons, mine, past");
const ve = ev.volunteers({ id: "v", type: "volunteers", props: {} }, ctx);
ok(ve.includes("data-lv-missing"), "volunteers: missing count");
// the club's data of 2026-12-01: a training without a sign-up list, analyses by access, organisations past and coming
const cx = (data) => ({ lang: "fr", now: sample.now, base: "/hautvernay", data, site: sample.site });
const day = String(sample.now).slice(0, 10);
const trn = live.trainings({ id: "t", type: "trainings", props: { past: true } }, cx({ trainings: [
  { id: "n1", date: "2099-01-05", title: "Sans liste", count: 0, open: false, noreg: true, going: [], time: "", place: "", href: "ozimut:training:n1" }] }));
ok(trn.includes("Sans liste") && !trn.includes("lv-who"), "trainings: one without a sign-up list says nothing of who comes");
const an = live.analyses({ id: "a", type: "analyses", props: {} }, cx({ analyses: [
  { id: "x1", date: "2026-10-01", title: "Ouverte", access: "open", runners: 3, href: "ozimut:analysis:x1" },
  { id: "x2", date: "2026-09-01", title: "Du club", access: "club", href: "ozimut:analysis:x2" },
  { id: "x3", date: "2026-08-01", title: "À code", access: "locked", href: "ozimut:analysis:x3" },
  { id: "x4", date: "2026-07-01", title: "Comptes", access: "account", href: "ozimut:analysis:x4" }] }));
ok(an.includes("3 traces") && an.includes("Membres du club") && an.includes("Avec un code") && an.includes("Avec un compte Ozimut"), "analyses: the access said, tracks only when open");
const evs = { events: [{ id: "e1", date: "2099-03-01", name: "À venir", place: "", state: "coming", tabs: ["annonce"], links: { annonce: "ozimut:agenda:1" }, href: "ozimut:agenda:1" },
  { id: "c9", date: "2025-03-01", name: "Passée fédé", place: "Bois", state: "done", tabs: ["resultats", "splits"], links: { resultats: "ozimut:race:9", splits: "ozimut:splits:a9" }, href: "ozimut:race:9" }] };
const og = live.organisations({ id: "o", type: "organisations", props: {} }, cx(evs));
ok(og.includes("Passée fédé") && og.includes("Temps intermédiaires") && og.includes("courses?id=9"), "organisations: a past one with its results and splits");
const og2 = live.organisations({ id: "o", type: "organisations", props: { archive: false } }, cx(evs));
ok(og2.includes("À venir") && !og2.includes("Passée fédé"), "organisations: archive off, the coming ones only");
// the season's best (owner, 2026-12-02): a card a discipline, women and men, a minor never linked, « Saison 2026 » before April
const ssd = sample.data.season;
const ss = live.season({ id: "s", type: "season", props: {} }, cx({ season: ssd, club: { code: "9604" } }));
ok(ss.includes("Saison 2026") && !ss.includes("jusqu") && ss.includes("Forêt") && ss.includes("Sprint"), "season: the season said, both disciplines");
ok(ss.includes("Femmes") && ss.includes("Hommes") && ss.includes("lv-medal m1") && /7\D012/.test(ss), "season: women and men, medals, the value");
ok(ss.includes("coureur/fr123"), "season: an adult linked to their page");
ok(!/href="[^"]*"[^>]*>Lison T\./.test(ss) && ss.includes("Lison T."), "season: a minor shortened and not linked");
ok(ss.includes("Personne pour l&#39;instant"), "season: an empty column said");
ok(ss.includes("classement?club=9604"), "season: the club's ranking on Ozimut at the bottom");
const ss1 = live.season({ id: "s", type: "season", props: { disciplines: "Spr", count: 1 } }, cx({ season: { ...ssd, current: true, asOf: "2026-10-30" } }));
ok(!ss1.includes("Forêt") && ss1.includes("Noé B.") && /jusqu/.test(ss1), "season: one discipline, « until » the day while under way");
const ss2 = live.season({ id: "s", type: "season", props: { count: 1 } }, cx({ season: ssd }));
ok(!ss2.includes("Lison T.") && ss2.includes("Inès Valadier"), "season: count");
ok(live.season({ id: "s", type: "season", props: {} }, cx({ season: null })) === "", "season: nothing for a visitor without data");
// results « lines »: a headline a race, its podiums (3 named, then « +n »), Résultats → and Analyse
const rl = live.results({ id: "r", type: "results", props: { view: "lines" } }, cx({ results: [
  { id: "a", date: "2026-03-01", race: "Régionale A", href: "ozimut:results:a", splits: "ozimut:splits:a", rows: [
    { place: 1, name: "Un Un", cat: "H21", circuit: "A", podium: true }, { place: 2, name: "Deux Deux", cat: "D21", circuit: "B", podium: true },
    { place: 3, name: "Trois", cat: "H40", circuit: "C", podium: true }, { place: 1, name: "Quatre", cat: "H50", circuit: "D", podium: true },
    { place: 2, name: "Cinq", cat: "D50", circuit: "E", podium: true }, { place: 9, name: "Six", cat: "H35", circuit: "A" }] },
  { id: "b", date: "2026-02-01", race: "Départementale B", href: "ozimut:results:b", rows: [{ place: 12, name: "Sept", cat: "H21", circuit: "A" }] }] }));
ok((rl.match(/class="lv-rl-i"/g) || []).length === 2, "results lines: one item a race");
ok(rl.includes("6 coureurs du club") && rl.includes("+2") && rl.includes("Un Un 1er") && !rl.includes("Trois"), "results lines: runners, 3 podiums named then +2");
ok(rl.includes("Résultats") && rl.includes("Analyse") && !rl.includes("<table"), "results lines: links, no table");
ok(!/lv-rl-p/.test(rl.split('class="lv-rl-i"')[2]), "results lines: no podium, nothing said");
const many = Array.from({ length: 9 }, (_, i) => ({ id: `x${i}`, date: `2026-01-0${i + 1}`, race: `R${i}`, rows: [{ place: 5, name: "N", cat: "H21" }] }));
ok((live.results({ id: "r", type: "results", props: { view: "lines" } }, cx({ results: many })).match(/class="lv-rl-i"/g) || []).length === 6, "results lines: 6 by default");
ok(day.length === 10, "sample.now is a day");
console.log(`${renders} renders, ${checks} checks, ${fails} failed`);
process.exit(fails ? 1 : 0);
