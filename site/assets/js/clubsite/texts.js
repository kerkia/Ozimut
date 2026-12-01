// Club sites' builder: the words a new site, page or block starts with, in the SITE's language (not the interface's: a German
// webmaster may build a French club's site). They are the area's own catalogue entries cs.pm.* (page titles), cs.ps.* (page
// addresses), cs.bt.* (block titles) and cs.d.* (first words), read from i18n/clubsite.<lang>.js, the French ones beneath.
// Returned without the « cs. » prefix ({ "pm.home": …, "bt.agenda": … }): the map the server also gets as `texts`.

const LANGS = ["fr", "en", "de", "es"];
const PREFIXES = ["cs.pm.", "cs.ps.", "cs.bt.", "cs.d."];
const cache = new Map();

async function table(lang) {
  const m = await import(`../i18n/clubsite.${lang}.js`).catch(() => null);
  return m?.default || {};
}

export function siteTexts(lang = "fr") {
  const l = LANGS.includes(lang) ? lang : "fr";
  if (!cache.has(l)) {
    cache.set(l, (async () => {
      const [fr, own] = await Promise.all([table("fr"), l === "fr" ? null : table(l)]);
      const all = { ...fr, ...(own || {}) }, out = {};
      for (const [k, v] of Object.entries(all)) if (PREFIXES.some((p) => k.startsWith(p)) && !k.startsWith("cs.pmd.")) out[k.slice(3)] = v;
      return out;
    })());
  }
  return cache.get(l);
}
