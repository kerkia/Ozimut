// docs/sites/design.md « Search » — a club site's own search, pure (no DOM, no fetch): the index of a published site
// document and its articles, and a query against it. The serving Function (functions/_lib/sitesearch.js) keeps the index
// with the publication (sites/<key>/search.json) and asks it; the builder's preview and the demo sites build it on the fly.
//
//   buildIndex(site, posts, { lang }) → { v: 1, lang, docs: [{ kind: "page"|"post", path, title, at?, f: [[weight, text]…] }] }
//   searchIndex(index, q, { max }) → { q, terms, total, pages: [hit], posts: [hit] },
//     hit = { kind, path, title, at?, score, snippet (HTML: escaped text, the terms in <mark>) }
//
// What is indexed: every page that is neither hidden nor members-only, every block that is neither hidden nor members-only
// (each string of its props, walked whatever the block type — an album's or a shop's item titles too —, rich fields as plain
// text, addresses, image refs and choices left out), in the language asked (a block's `tr[lang]` over its props); the
// published articles (title, summary, body). Live data is not: it changes by the hour and has its own pages on Ozimut.
// Matching: lower case, accents and ligatures folded, a light French plural rule (final s / x dropped from words of 4 letters
// or more), every term of the query found (the last one may be the beginning of a word). Ranking: the fields' weights
// (title 8, a block's title 4, a short label 2, text 1) times the matches, a phrase found whole counts double.
import { plainText } from "./sanitize.js";
import { esc } from "./util.js";

export const VERSION = 1;
const W_TITLE = 8, W_HEAD = 4, W_LABEL = 2, W_TEXT = 1;
// props that are never words to find: addresses, image refs, choices, numbers' units
const SKIP = new Set(["image", "images", "cover", "logo", "logoDark", "photo", "poster", "thumb", "href", "url", "file", "map", "mapSeed", "mapKind",
  "style", "tone", "layout", "icon", "columns", "imageSide", "view", "scope", "terrain", "kind", "to", "lat", "lon", "x", "y", "w", "h",
  "page", "date", "time", "count", "narrow", "wide", "filters", "signup", "past", "from", "tier", "embargo", "html_raw"]);
const HEADS = new Set(["title", "q", "term", "name", "label", "kicker"]);
const LABELS = new Set(["caption", "tag", "role", "author", "place", "day", "category", "alt", "credit"]);
const MAX_FIELDS = 3000;

// ---- words ---------------------------------------------------------------------------------------------------------------
/** Lower case, accents and ligatures folded: « Œuvres Été » → « oeuvres ete ». */
export const fold = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
  .replace(/œ/g, "oe").replace(/æ/g, "ae").replace(/ß/g, "ss");
/** A word's stem: folded, a final s or x dropped (a word of 4 letters or more): « Cartes » → « carte », « jeux » → « jeu ». */
export const stem = (w) => { const f = fold(w); return f.length >= 4 && /[sx]$/.test(f) && !/ss$/.test(f) ? f.slice(0, -1) : f; };
const WORD = /[\p{L}\p{N}]+/gu;
export const words = (s) => String(s ?? "").match(WORD) || [];
const STOP = new Set(["le", "la", "les", "de", "des", "du", "un", "une", "et", "a", "au", "aux", "en", "l", "d", "the", "of", "and", "der", "die", "das", "y", "el", "los"]);
/** The query's terms (stems), stop words left out unless nothing else is left. */
export function terms(q) {
  const all = words(String(q || "").slice(0, 200)).map(stem).filter(Boolean);
  const kept = all.filter((w) => !STOP.has(w));
  return [...new Set(kept.length ? kept : all)].slice(0, 8);
}

// ---- the index -----------------------------------------------------------------------------------------------------------
const looksAddress = (s) => /^(\/|img:|https?:|ozimut:|mailto:|tel:|#)/i.test(s);
function collect(v, key, out, depth = 0) {
  if (v == null || depth > 6 || out.length > MAX_FIELDS) return;
  if (typeof v === "string") {
    const s = v.trim();
    if (!s || SKIP.has(key) || looksAddress(s)) return;
    const text = /<[a-z!/]/i.test(s) ? plainText(s) : s;
    if (!text) return;
    const w = HEADS.has(key) ? W_HEAD : LABELS.has(key) ? W_LABEL : W_TEXT;
    out.push([w, text]);
    return;
  }
  if (Array.isArray(v)) { for (const x of v) collect(x, key, out, depth + 1); return; }
  if (typeof v === "object") for (const [k, x] of Object.entries(v)) if (!SKIP.has(k) && k !== "tr") collect(x, k, out, depth + 1);
}
const propsIn = (block, lang, site) => {
  const base = block.props || {};
  const tr = block.tr && lang !== (site.lang || "fr") && block.tr[lang];
  if (!tr) return base;
  const out = { ...base };
  for (const [k, v] of Object.entries(tr)) if (v != null && v !== "") out[k] = v;
  return out;
};
const pageTitle = (page, lang) => (page.tr && page.tr[lang] && page.tr[lang].title) || page.title || "";

/** The index of a site document and its published articles (posts: with html when known, else title and summary). */
export function buildIndex(site, posts = [], { lang } = {}) {
  lang = lang || site?.lang || "fr";
  const docs = [];
  (site?.pages || []).forEach((page, i) => {
    if (!page || page.hidden || page.members) return;
    const f = [];
    const title = pageTitle(page, lang);
    if (title) f.push([W_TITLE, title]);
    const desc = (page.tr && page.tr[lang] && page.tr[lang].description) || page.description;
    if (desc) f.push([W_LABEL, desc]);
    for (const b of page.blocks || []) {
      if (!b || b.hidden || b.members || b.type === "html" && !b.props) continue;
      const p = propsIn(b, lang, site);
      // a documents block's members-only lines stay out
      const clean = b.type === "documents" ? { ...p, items: (p.items || []).filter((x) => !x || !x.members) } : p;
      collect(clean, "", f);
    }
    docs.push({ kind: "page", path: i === 0 ? "" : page.slug, title: title || site.name || "", f: f.map(([w, t]) => [w, String(t).slice(0, 4000)]) });
  });
  for (const p of posts || []) {
    if (!p || (p.state && p.state !== "published")) continue;
    const tr = (p.tr && p.tr[lang]) || {};
    const title = tr.title || p.title || "";
    const f = [[W_TITLE, title]];
    if (tr.summary || p.summary) f.push([W_LABEL, tr.summary || p.summary]);
    if (tr.html || p.html) f.push([W_TEXT, plainText(tr.html || p.html).slice(0, 12000)]);
    for (const c of p.cats || []) f.push([W_LABEL, c]);
    docs.push({ kind: "post", path: `a/${p.slug || p.id}`, title, ...(p.at ? { at: String(p.at).slice(0, 10) } : {}), f });
  }
  return { v: VERSION, lang, docs };
}

// ---- a query ----------------------------------------------------------------------------------------------------------------
// The stems of a text's words, with each word's position in the text (for the snippet).
function scan(text) {
  const out = [];
  for (const m of String(text).matchAll(WORD)) out.push({ s: stem(m[0]), i: m.index, n: m[0].length });
  return out;
}
const hitWord = (s, term, last) => s === term || (last && term.length >= 3 && s.startsWith(term));
/** HTML of a text's passage round its first match, the matching words in <mark>. */
export function snippet(text, ts, size = 180) {
  const toks = scan(text);
  const first = toks.find((x) => ts.some((t, j) => hitWord(x.s, t, j === ts.length - 1)));
  const from = first ? Math.max(0, first.i - Math.round(size / 3)) : 0;
  let start = from;
  if (start > 0) { const sp = text.indexOf(" ", start); start = sp > 0 && sp - start < 20 ? sp + 1 : start; }
  const end = Math.min(text.length, start + size);
  let html = "", at = start;
  for (const x of toks) {
    if (x.i < start || x.i + x.n > end) continue;
    if (!ts.some((t, j) => hitWord(x.s, t, j === ts.length - 1))) continue;
    html += esc(text.slice(at, x.i)) + `<mark>${esc(text.slice(x.i, x.i + x.n))}</mark>`;
    at = x.i + x.n;
  }
  html += esc(text.slice(at, end));
  return (start > 0 ? "… " : "") + html.trim() + (end < text.length ? " …" : "");
}

/** The documents matching the query, ranked, with snippets. */
export function searchIndex(index, q, { max = 30 } = {}) {
  const ts = terms(q);
  const out = { q: String(q || "").slice(0, 200), terms: ts, total: 0, pages: [], posts: [] };
  if (!ts.length || !index || !Array.isArray(index.docs)) return out;
  const phrase = fold(String(q || "").trim());
  const hits = [];
  for (const d of index.docs) {
    const found = new Set();
    let score = 0, best = null, bestScore = 0;
    for (const [w, text] of d.f || []) {
      const toks = scan(text);
      let fs = 0;
      ts.forEach((t, j) => {
        const n = toks.filter((x) => hitWord(x.s, t, j === ts.length - 1)).length;
        if (n) { found.add(t); fs += w * Math.min(n, 5); }
      });
      if (fs && phrase.length > 3 && ts.length > 1 && fold(text).includes(phrase)) fs *= 2;
      score += fs;
      if (fs && (w < W_TITLE || !best) && fs >= bestScore * (w < W_TITLE ? 1 : 2)) { best = text; bestScore = fs; }
    }
    if (found.size < ts.length) continue;
    const textForSnippet = best && best !== d.title ? best : ((d.f || []).find(([w]) => w < W_TITLE) || [0, ""])[1];
    hits.push({ kind: d.kind, path: d.path, title: d.title, ...(d.at ? { at: d.at } : {}), score, snippet: textForSnippet ? snippet(textForSnippet, ts) : "" });
  }
  hits.sort((a, b) => b.score - a.score || String(b.at || "").localeCompare(String(a.at || "")) || a.title.localeCompare(b.title));
  out.total = hits.length;
  out.pages = hits.filter((h) => h.kind === "page").slice(0, max);
  out.posts = hits.filter((h) => h.kind === "post").slice(0, max);
  return out;
}
