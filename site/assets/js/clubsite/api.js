// Club sites' builder: the calls to functions/api/sites/[[path]].js (docs/sites/design.md). Every route the builder uses is
// named here and nowhere else, so that a change of the server's routes is one change here.

import { t } from "../i18n.js";

const BASE = "api/sites";

export async function call(path = "", { method = "GET", body, bytes, type, headers = {}, keepalive = false } = {}) {
  const r = await fetch(`${BASE}${path}`, {
    method, credentials: "same-origin", cache: "no-store", keepalive,
    headers: bytes ? { "Content-Type": type || bytes.type || "application/octet-stream", ...headers }
      : body !== undefined ? { "Content-Type": "application/json", ...headers } : headers,
    body: bytes || (body !== undefined ? JSON.stringify(body) : undefined),
  });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401) window.dispatchEvent(new Event("cnx:unauthorised"));
  if (!r.ok) throw Object.assign(new Error(j.error || String(r.status)), { code: j.error || String(r.status), status: r.status, data: j });
  return j;
}

/** An error in the interface's words: cs.err.<code>, else a general one. */
export const errText = (e) => {
  const k = `cs.err.${String(e?.code || e?.message || "").replace(/[^\w-]+/g, "_")}`;
  const s = t(k);
  return s !== k ? s : t("cs.err.other");
};

const k = (key) => `/${encodeURIComponent(key)}`;

export const sites = {
  /** The orgs where the account may build: { open, admin, orgs: [{ org, rights: { site, write }, sites: [meta] }] }. */
  list: () => call(""),
  /** A name's state: { name, ok, error?: "invalid"|"reserved"|"taken" }. */
  checkName: (name, key = "") => call(`/name?${new URLSearchParams({ check: name, ...(key ? { key } : {}) })}`),
  /** A new site: { org, model, name, texts } → { key, meta, draft: { rev, at, doc } }. */
  create: (body) => call("", { method: "POST", body }),
  /** A site: { meta, url, rights, draft: { rev, at, by, doc }, versions, team, quota } (pub: the published document, when given). */
  get: (key) => call(k(key)),
  saveDraft: (key, doc, base, opts = {}) => call(`${k(key)}/draft`, { method: "PUT", body: { doc, base }, ...opts }),
  publish: (key, note) => call(`${k(key)}/publish`, { method: "POST", body: { note } }),
  unpublish: (key) => call(`${k(key)}/unpublish`, { method: "POST", body: {} }),
  versions: (key) => call(`${k(key)}/versions`),
  restore: (key, v) => call(`${k(key)}/restore`, { method: "POST", body: { v } }),
  rename: (key, name) => call(`${k(key)}/name`, { method: "POST", body: { name } }),
  // images: the picture's bytes then its thumbnail's in one body (X-Thumb-Length: the thumbnail's share)
  upload: async (key, blob, thumb, meta = {}) => {
    const body = thumb ? new Blob([blob, thumb], { type: blob.type }) : blob;
    const enc = (v) => encodeURIComponent(String(v ?? ""));
    return call(`${k(key)}/img`, { method: "POST", bytes: body, type: blob.type, headers: {
      "X-Thumb-Length": String(thumb ? thumb.size : 0), "X-Width": String(meta.w || 0), "X-Height": String(meta.h || 0),
      "X-Alt": enc(meta.alt), "X-Credit": enc(meta.credit), "X-Minors": meta.minors ? "1" : "0" } });
  },
  media: (key) => call(`${k(key)}/media`),
  setMedia: (key, sha, body) => call(`${k(key)}/img/${sha}`, { method: "PATCH", body }),
  delMedia: (key, sha) => call(`${k(key)}/img/${sha}`, { method: "DELETE" }),
  // articles
  posts: (key) => call(`${k(key)}/posts`),
  post: (key, id) => call(`${k(key)}/posts/${encodeURIComponent(id)}`),
  addPost: (key, post) => call(`${k(key)}/posts`, { method: "POST", body: post }),
  savePost: (key, id, post) => call(`${k(key)}/posts/${encodeURIComponent(id)}`, { method: "PUT", body: post }),
  delPost: (key, id) => call(`${k(key)}/posts/${encodeURIComponent(id)}`, { method: "DELETE" }),
  postAct: (key, id, act) => call(`${k(key)}/posts/${encodeURIComponent(id)}/${act}`, { method: "POST", body: {} }),   // publish | unpublish | propose
  // the rest
  stats: (key, months = 3) => call(`${k(key)}/stats?months=${months}`),
  /** The club's live data for the preview: { data } (functions/_lib/sitedata.js). */
  sample: (key) => call(`${k(key)}/sample`),
  log: (key) => call(`${k(key)}/log`),
  addSub: (key, body) => call(`${k(key)}/sub`, { method: "POST", body }),
  remove: (key) => call(k(key), { method: "DELETE" }),
  // administrators: every site, and the private previews (docs/sites/design.md « Private previews »)
  /** { sites: [meta summary], previews: [meta summary + url] }. */
  all: () => call("/all"),
  /** { previews: [meta + url] }. */
  previews: () => call("/previews"),
  /** A new private preview: { name, ref? } → { key, meta, url, draft }. */
  addPreview: (body) => call("/previews", { method: "POST", body }),
  /** A new secret address for a preview (the old one dies): → { meta, url }. */
  relink: (key) => call(`${k(key)}/relink`, { method: "POST", body: {} }),
  // the newsletter (functions/_lib/newsletter.js letterRoute): subscribers, issues, sending
  /** { subscribers, issues, offered, open, limits: { perIssue, perMonth, monthUsed }, mail: { daily, reserve, scaleway } }. */
  letter: (key) => call(`${k(key)}/letter`),
  letterUnsub: (key, h) => call(`${k(key)}/letter/subs/${encodeURIComponent(h)}`, { method: "DELETE" }),
  letterAlbums: (key) => call(`${k(key)}/letter/albums`),
  letterAgenda: (key) => call(`${k(key)}/letter/agenda`),
  letterPrefill: (key, body = {}) => call(`${k(key)}/letter/prefill`, { method: "POST", body }),
  letterNew: (key, body = {}) => call(`${k(key)}/letter/issues`, { method: "POST", body }),
  letterIssue: (key, n) => call(`${k(key)}/letter/issues/${n}`),
  letterSave: (key, n, body) => call(`${k(key)}/letter/issues/${n}`, { method: "PUT", body }),
  letterDel: (key, n) => call(`${k(key)}/letter/issues/${n}`, { method: "DELETE" }),
  /** act: test | send (body { at? }: a time to come schedules it) | cancel. */
  letterAct: (key, n, act, body = {}) => call(`${k(key)}/letter/issues/${n}/${act}`, { method: "POST", body }),
  letterProgress: (key, n) => call(`${k(key)}/letter/issues/${n}/progress`),
};

/** An image's address for the builder: an upload is served at <site's base>/_img/<sha> (".t" its thumbnail). */
export function imgUrl(ref, base, thumb = false) {
  if (!ref) return "";
  if (ref.startsWith("img:")) return `${base || ""}/_img/${ref.slice(4)}${thumb ? ".t" : ""}`;
  if (ref.startsWith("art:")) return /^art:[a-z][a-z0-9-]{0,30}$/.test(ref) ? `/assets/sitekit/art/${ref.slice(4)}.svg` : "";   // Ozimut's drawings
  return ref;
}
