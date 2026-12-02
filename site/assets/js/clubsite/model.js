// Club sites' builder: the site document's rules on the browser's side (docs/sites/design.md « The site document »): blocks
// made from the catalogue (sitekit/schema.js) with their defaults, pages from the page models, a new site from a site model,
// the menu kept in step with the pages, the differences between the draft and the published site, and the site's health.

import { BLOCKS, PAGE_MODELS, SITE_MODELS, PAGE_RESERVED, MODEL_PROPS, blockDef, isLive } from "../sitekit/schema.js";
import { slugify, uid } from "../sitekit/util.js";

const ON_BY_DEFAULT = new Set(["filters", "signup", "finder", "relays", "pyramid", "seasons", "tiers", "overall", "request"]);
// the « ozimut » block: every card on when added by hand (as the renderer reads a missing prop); on a new site's trainings page
// (owner, 2026-12-01) « S'entraîner aussi chez soi »: the tools one trains with at home, VMA, the races and the club's pages off
const OZ_CARDS = ["ozTrainings", "ozAgenda", "ozClub", "ozRanking", "ozAnalyses", "ozMymaps", "ozGames", "ozLearn", "ozVma", "ozVirtuoz"];
const OZ_AT_HOME = new Set(["ozTrainings", "ozAnalyses", "ozMymaps", "ozGames", "ozLearn", "ozVirtuoz"]);
/** The « ozimut » block of a page model (« trainings »: its own title, intro and cards), else nothing to change. */
export function modelProps(model, type, texts = {}) {
  const art = (MODEL_PROPS[model] && MODEL_PROPS[model][type]) || {};   // a model's drawings (schema.js MODEL_PROPS)
  if (type !== "ozimut" || model !== "trainings") return { ...art };
  const out = Object.fromEntries(OZ_CARDS.map((k) => [k, OZ_AT_HOME.has(k)]));
  if (texts["d.ozimut.title"]) out.title = texts["d.ozimut.title"];
  if (texts["d.ozimut.intro"]) out.intro = texts["d.ozimut.intro"];
  return out;
}
const COUNTS = { agenda: 6, results: 4, season: 3, ranking: 10, posts: 3, trainings: 4, organisations: 6, analyses: 4, calendar: 8, challenge: 10, entrants: 20, gamesboard: 5 };

/** The catalogue's defaults of a block, its texts (« texts », keys without the « cs. » prefix) in the site's language. */
export function defaultProps(type, texts = {}, site = {}) {
  const def = blockDef(type);
  const p = {};
  if (!def) return p;
  for (const [name, kind, opt] of def.fields) {
    if (kind === "select") p[name] = opt.options[0];
    else if (kind === "bool") p[name] = ON_BY_DEFAULT.has(name);
    else if (kind === "list") p[name] = [];
    else if (name === "count") p[name] = COUNTS[type] || 5;
  }
  const title = texts[`bt.${type}`];
  if (title && def.fields.some(([n]) => n === "title")) p.title = title;
  // a few blocks start with words, so that a new page reads as a page
  const d = (k) => texts[`d.${type}.${k}`] || "";
  if (type === "hero") Object.assign(p, { title: site.name || d("title"), text: site.tagline || d("text"), kicker: d("kicker"), cta: { label: d("cta"), href: "" } });
  if (type === "text") Object.assign(p, { body: d("body") ? `<p>${d("body")}</p>` : "" });
  if (type === "cta") Object.assign(p, { text: d("text"), cta: { label: d("cta"), href: "contact" } });
  if (type === "steps") p.items = [1, 2, 3].map((i) => ({ title: d(`s${i}`), text: d(`s${i}t`) })).filter((x) => x.title);
  if (type === "faq") p.items = [1, 2].map((i) => ({ q: d(`q${i}`), a: d(`a${i}`) ? `<p>${d(`a${i}`)}</p>` : "" })).filter((x) => x.q);
  if (type === "contact") p.subjects = [["manager", "s1"], ["webmaster", "s2"]].map(([to, k]) => ({ label: d(k), to })).filter((x) => x.label);
  if (type === "banner") p.text = d("text");
  if (type === "ozimut") for (const k of OZ_CARDS) p[k] = true;
  return p;
}

export const newBlock = (type, texts, site) => ({ id: uid("b"), type, props: defaultProps(type, texts, site) });

/** A page from a page model: { id, slug, title, blocks }. */
export function pageFromModel(model, texts = {}, site = {}, taken = new Set()) {
  const title = texts[`pm.${model}`] || model;
  const page = { id: uid("p"), slug: uniqueSlug(texts[`ps.${model}`] || slugify(title), taken), title, model, blocks: [] };
  page.blocks = (PAGE_MODELS[model] || []).filter((tp) => BLOCKS[tp]).map((tp) => { const b = newBlock(tp, texts, site); Object.assign(b.props, modelProps(model, tp, texts)); return b; });
  return page;
}

/** A slug free among the site's pages. */
export function uniqueSlug(s, taken = new Set()) {
  let base = slugify(s) || "page", n = 1, out = base;
  while (taken.has(out) || PAGE_RESERVED.includes(out)) out = `${base}-${++n}`;
  taken.add(out);
  return out;
}

/** A whole new site document. models: the page models chosen (the first is the home page). */
export function newSite({ kind, name, short, tagline = "", lang = "fr", theme, models, texts, org = null }) {
  const site = { name, tagline };
  const taken = new Set();
  const pages = models.map((m, i) => {
    const p = pageFromModel(m, texts, site, taken);
    if (i === 0) { taken.delete(p.slug); p.slug = ""; }
    return p;
  });
  // the buttons of the home page lead somewhere real
  const join = pages.find((p) => p.model === "join") || pages.find((p) => p.model === "contact");
  for (const p of pages) for (const b of p.blocks) if (b.type === "hero" && b.props.cta && join) b.props.cta.href = join.slug;
  const doc = {
    v: 1, kind, name, short: short || name, tagline, lang, langs: [lang],
    identity: { logo: "", org: org || undefined, socials: {}, legal: { publisher: name, director: "" } },
    theme: { ...theme },
    nav: [], pages, maps: {},
    settings: { index: true, membersArea: true, contact: true, review: false,
      publicData: { results: true, ranking: "members", minors: "initial", games: "members" }, hidden: [] },
  };
  delete doc.theme.look;
  syncNav(doc);
  return doc;
}

/** The menu follows the pages: their order, their slugs; an item's own label and hidden flag kept. */
export function syncNav(doc) {
  const old = new Map((doc.nav || []).map((n) => [n.page, n]));
  doc.nav = (doc.pages || []).map((p) => {
    const n = old.get(p.slug) || {};
    const o = { page: p.slug };
    if (n.label) o.label = n.label;
    if (n.hidden) o.hidden = true;
    return o;
  });
}
export const inMenu = (doc, page) => !(doc.nav || []).find((n) => n.page === page.slug)?.hidden;
export function setInMenu(doc, page, on) {
  const n = (doc.nav || []).find((x) => x.page === page.slug);
  if (n) { if (on) delete n.hidden; else n.hidden = true; }
}
/** A page's slug changed: the menu and the links to it follow. */
export function renameSlug(doc, page, slug) {
  const old = page.slug;
  page.slug = slug;
  for (const n of doc.nav || []) if (n.page === old) n.page = slug;
  if (!old) return;
  walkLinks(doc, (l) => { if (l.href === old) l.href = slug; });
}
/** Every link object { label, href } of the document's blocks. */
export function walkLinks(doc, fn) {
  const visit = (v) => {
    if (Array.isArray(v)) v.forEach(visit);
    else if (v && typeof v === "object") { if ("href" in v && "label" in v) fn(v); Object.values(v).forEach(visit); }
  };
  for (const p of doc.pages || []) for (const b of p.blocks || []) { visit(b.props); visit(b.tr); }
}
/** Pages are in order: the first one has the home page's empty slug, the others one of their own. */
export function fixHome(doc) {
  const taken = new Set((doc.pages || []).map((p) => p.slug).filter(Boolean));
  (doc.pages || []).forEach((p, i) => {
    if (i === 0 && p.slug) { /* the first page keeps its slug: the home page's address is the site's */ }
    if (i > 0 && !p.slug) renameSlug(doc, p, uniqueSlug(p.title || "page", taken));
  });
}

/** Every image ref ("img:<sha>") the document and the articles use, with where. */
export function imageUses(doc, posts = []) {
  const uses = new Map();
  const add = (ref, where) => { if (typeof ref === "string" && ref.startsWith("img:")) { const s = ref.slice(4); if (!uses.has(s)) uses.set(s, []); uses.get(s).push(where); } };
  const scan = (v, where) => {
    if (typeof v === "string") { add(v, where); for (const m of v.matchAll(/\/_img\/([a-f0-9]{16,64})/g)) add(`img:${m[1]}`, where); }
    else if (Array.isArray(v)) v.forEach((x) => scan(x, where));
    else if (v && typeof v === "object") Object.values(v).forEach((x) => scan(x, where));
  };
  scan(doc.identity || {}, { kind: "identity" });
  for (const p of doc.pages || []) for (const b of p.blocks || []) scan([b.props, b.tr], { kind: "block", page: p.id, block: b.id, title: p.title, type: b.type });
  for (const x of posts || []) scan([x.cover, x.html, x.tr], { kind: "post", post: x.id, title: x.title });
  return uses;
}

// ---- the differences between the draft and the published site -----------------------------------------------------------
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
/** [{ k: "add"|"mod"|"del", what, page?, block?, type?, sec? }] — `what` a key of the cs.diff.* texts, `vars` its words. */
export function diffs(draft, pub) {
  const out = [];
  if (!pub) return [{ k: "add", what: "never" }];
  const P = pub.pages || [];
  for (const pg of draft.pages || []) {
    const old = P.find((x) => x.id === pg.id);
    if (!old) { out.push({ k: "add", what: "pageAdd", vars: { page: pg.title }, page: pg.id }); continue; }
    if (old.title !== pg.title) out.push({ k: "mod", what: "pageTitle", vars: { page: pg.title }, page: pg.id });
    if (old.slug !== pg.slug) out.push({ k: "mod", what: "pageSlug", vars: { page: pg.title }, page: pg.id });
    if (!!old.members !== !!pg.members) out.push({ k: "mod", what: pg.members ? "pageMembers" : "pageOpen", vars: { page: pg.title }, page: pg.id });
    if ((old.description || "") !== (pg.description || "")) out.push({ k: "mod", what: "pageDesc", vars: { page: pg.title }, page: pg.id });
    for (const b of pg.blocks || []) {
      const ob = (old.blocks || []).find((x) => x.id === b.id);
      if (!ob) out.push({ k: "add", what: "blockAdd", type: b.type, vars: { page: pg.title }, page: pg.id, block: b.id });
      else if (!!ob.hidden !== !!b.hidden) out.push({ k: "mod", what: b.hidden ? "blockHide" : "blockShow", type: b.type, vars: { page: pg.title }, page: pg.id, block: b.id });
      else if (!same(ob.props, b.props) || !same(ob.tr, b.tr) || !same(ob.when, b.when) || !!ob.members !== !!b.members) out.push({ k: "mod", what: "blockMod", type: b.type, vars: { page: pg.title }, page: pg.id, block: b.id });
    }
    for (const ob of old.blocks || []) if (!(pg.blocks || []).some((x) => x.id === ob.id)) out.push({ k: "del", what: "blockDel", type: ob.type, vars: { page: pg.title }, page: pg.id });
    const ids = (pg.blocks || []).map((b) => b.id).filter((id) => (old.blocks || []).some((x) => x.id === id));
    const oids = (old.blocks || []).map((b) => b.id).filter((id) => ids.includes(id));
    if (ids.join() !== oids.join()) out.push({ k: "mod", what: "blockOrder", vars: { page: pg.title }, page: pg.id });
  }
  for (const op of P) if (!(draft.pages || []).some((x) => x.id === op.id)) out.push({ k: "del", what: "pageDel", vars: { page: op.title } });
  const order = (d) => (d.pages || []).map((p) => p.id).filter((id) => P.some((x) => x.id === id) && (draft.pages || []).some((x) => x.id === id)).join();
  if (order(draft) !== order(pub)) out.push({ k: "mod", what: "pageOrder" });
  if (!same(draft.nav, pub.nav) && order(draft) === order(pub)) out.push({ k: "mod", what: "menu", sec: "pages" });
  if (!same(draft.theme, pub.theme)) out.push({ k: "mod", what: "theme", sec: "apparence" });
  if (!same(draft.identity, pub.identity) || draft.name !== pub.name || draft.tagline !== pub.tagline || draft.short !== pub.short) out.push({ k: "mod", what: "identity", sec: "reglages" });
  if (!same(draft.settings, pub.settings) || !same(draft.langs, pub.langs) || draft.lang !== pub.lang || !same(draft.event, pub.event)) out.push({ k: "mod", what: "settings", sec: "reglages" });
  return out;
}

// ---- health ----------------------------------------------------------------------------------------------------------------
/** [{ ok, what (cs.health.* key), vars, go: { sec, page?, block? } }] */
export function health(doc, { posts = null, media = null, now = new Date() } = {}) {
  const out = [];
  const yearNow = now.getFullYear(), seasonStart = now.getMonth() >= 8 ? yearNow : yearNow - 1;
  // the last article
  if (posts) {
    const pub = posts.filter((p) => p.state === "published").map((p) => p.at).filter(Boolean).sort();
    const last = pub[pub.length - 1];
    const days = last ? Math.floor((now - new Date(last)) / 86400000) : null;
    const usesPosts = (doc.pages || []).some((p) => (p.blocks || []).some((b) => b.type === "posts" && !b.hidden));
    if (usesPosts) out.push(last == null ? { ok: false, what: "noPost", go: { sec: "actualites" } }
      : { ok: days <= 60, what: days <= 60 ? "postRecent" : "postOld", vars: { n: days }, go: { sec: "actualites" } });
  }
  // pages without blocks
  const emptyPages = (doc.pages || []).filter((p) => !(p.blocks || []).some((b) => !b.hidden));
  out.push(emptyPages.length ? { ok: false, what: "emptyPages", vars: { n: emptyPages.length, pages: emptyPages.map((p) => p.title).join(", ") }, go: { sec: "pages", page: emptyPages[0].id } }
    : { ok: true, what: "pagesFull" });
  // images without alternative text: in the blocks, and the uploads used
  let noAlt = 0, first = null;
  for (const p of doc.pages || []) for (const b of p.blocks || []) {
    const pr = b.props || {};
    if (b.type === "image" && pr.image && !pr.alt) { noAlt++; first ||= { page: p.id, block: b.id }; }
    if (b.type === "gallery") for (const it of pr.images || []) if (it.image && !it.alt) { noAlt++; first ||= { page: p.id, block: b.id }; }
  }
  if (media) {
    const used = imageUses(doc, posts || []);
    for (const m of media) if (used.has(m.sha) && !m.alt) noAlt++;
  }
  out.push(noAlt ? { ok: false, what: "noAlt", vars: { n: noAlt }, go: first ? { sec: "pages", ...first } : { sec: "medias" } } : { ok: true, what: "altOk" });
  // legal notice
  const L = doc.identity?.legal || {};
  out.push(L.publisher && L.director ? { ok: true, what: "legalOk" } : { ok: false, what: "legalMissing", go: { sec: "reglages" } });
  // prices of a past season
  for (const p of doc.pages || []) for (const b of p.blocks || []) {
    if (b.type !== "prices" || b.hidden) continue;
    const years = [...JSON.stringify(b.props || {}).matchAll(/\b(20\d\d)\b/g)].map((m) => +m[1]);
    if (years.length && Math.max(...years) < seasonStart) out.push({ ok: false, what: "pricesOld", vars: { year: Math.max(...years), page: p.title }, go: { sec: "pages", page: p.id, block: b.id } });
  }
  // the menu
  const off = (doc.pages || []).filter((p, i) => i > 0 && !inMenu(doc, p) && !p.members);
  if (off.length) out.push({ ok: true, info: true, what: "offMenu", vars: { pages: off.map((p) => p.title).join(", ") }, go: { sec: "pages", page: off[0].id } });
  return out;
}

/** The share of live blocks (they keep themselves up to date). */
export function counts(doc) {
  let blocks = 0, live = 0;
  for (const p of doc.pages || []) for (const b of p.blocks || []) { blocks++; if (isLive(b.type)) live++; }
  return { pages: (doc.pages || []).length, blocks, live };
}

export { SITE_MODELS, PAGE_MODELS };

/** The words the server makes a site with (POST /api/sites, …/sub: `texts`), in the site's language. */
export function serverTexts(texts, model, { name = "", short = "", tagline = "", lang = "fr", theme = null } = {}) {
  const models = SITE_MODELS[model] || [];
  const pages = {}, blocks = {};
  for (const m of models) {
    pages[m] = { title: texts[`pm.${m}`] || m, slug: texts[`ps.${m}`] || "", description: "" };
    for (const tp of PAGE_MODELS[m] || []) if (BLOCKS[tp] && !blocks[tp]) blocks[tp] = { ...defaultProps(tp, texts, { name, tagline }), ...modelProps(m, tp, texts) };
  }
  const out = { name, short: short || name, tagline, lang, pages, blocks };
  if (theme) { out.theme = { ...theme }; delete out.theme.look; }
  return out;
}
