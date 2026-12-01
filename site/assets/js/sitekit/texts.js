// docs/sites/design.md — the kit's own texts, put together: core (sitekit/i18n/core.*), live blocks (live.*) and the
// members' area (members.*). A key is looked up in the reader's language, then English, then French.
import coreFr from "./i18n/core.fr.js";
import coreEn from "./i18n/core.en.js";
import coreDe from "./i18n/core.de.js";
import coreEs from "./i18n/core.es.js";
import liveFr from "./i18n/live.fr.js";
import liveEn from "./i18n/live.en.js";
import liveDe from "./i18n/live.de.js";
import liveEs from "./i18n/live.es.js";
import memFr from "./i18n/members.fr.js";
import memEn from "./i18n/members.en.js";
import memDe from "./i18n/members.de.js";
import memEs from "./i18n/members.es.js";

export const LANGS = ["fr", "en", "de", "es"];

export const TEXTS = {
  fr: { ...coreFr, ...liveFr, ...memFr },
  en: { ...coreEn, ...liveEn, ...memEn },
  de: { ...coreDe, ...liveDe, ...memDe },
  es: { ...coreEs, ...liveEs, ...memEs },
};

// The text of `key` in `lang` (English, then French, then the key itself).
export function text(lang, key) {
  const l = TEXTS[lang] ? lang : "fr";
  const v = TEXTS[l][key] ?? TEXTS.en[key] ?? TEXTS.fr[key];
  return v == null ? key : v;
}
