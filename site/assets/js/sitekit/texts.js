// docs/sites/design.md — the kit's own texts, put together: core (sitekit/i18n/core.*), live blocks (live.*) the
// members' area (members.*) and the blocks of 2026-12-01 (links, albums, newsletter, doma, shop). A key is looked up in the reader's language, then English, then French.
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

import linksFr from "./i18n/links.fr.js";
import linksEn from "./i18n/links.en.js";
import linksDe from "./i18n/links.de.js";
import linksEs from "./i18n/links.es.js";
import albumsFr from "./i18n/albums.fr.js";
import albumsEn from "./i18n/albums.en.js";
import albumsDe from "./i18n/albums.de.js";
import albumsEs from "./i18n/albums.es.js";
import newsFr from "./i18n/newsletter.fr.js";
import newsEn from "./i18n/newsletter.en.js";
import newsDe from "./i18n/newsletter.de.js";
import newsEs from "./i18n/newsletter.es.js";
import domaFr from "./i18n/doma.fr.js";
import domaEn from "./i18n/doma.en.js";
import domaDe from "./i18n/doma.de.js";
import domaEs from "./i18n/doma.es.js";
import shopFr from "./i18n/shop.fr.js";
import shopEn from "./i18n/shop.en.js";
import shopDe from "./i18n/shop.de.js";
import shopEs from "./i18n/shop.es.js";
import gamesFr from "./i18n/games.fr.js";
import gamesEn from "./i18n/games.en.js";
import gamesDe from "./i18n/games.de.js";
import gamesEs from "./i18n/games.es.js";
import artFr from "./i18n/art.fr.js";
import artEn from "./i18n/art.en.js";
import artDe from "./i18n/art.de.js";
import artEs from "./i18n/art.es.js";

export const LANGS = ["fr", "en", "de", "es"];

export const TEXTS = {
  fr: { ...coreFr, ...liveFr, ...memFr, ...linksFr, ...albumsFr, ...newsFr, ...domaFr, ...shopFr, ...artFr, ...gamesFr },
  en: { ...coreEn, ...liveEn, ...memEn, ...linksEn, ...albumsEn, ...newsEn, ...domaEn, ...shopEn, ...artEn, ...gamesEn },
  de: { ...coreDe, ...liveDe, ...memDe, ...linksDe, ...albumsDe, ...newsDe, ...domaDe, ...shopDe, ...artDe, ...gamesDe },
  es: { ...coreEs, ...liveEs, ...memEs, ...linksEs, ...albumsEs, ...newsEs, ...domaEs, ...shopEs, ...artEs, ...gamesEs },
};

// The text of `key` in `lang` (English, then French, then the key itself).
export function text(lang, key) {
  const l = TEXTS[lang] ? lang : "fr";
  const v = TEXTS[l][key] ?? TEXTS.en[key] ?? TEXTS.fr[key];
  return v == null ? key : v;
}
