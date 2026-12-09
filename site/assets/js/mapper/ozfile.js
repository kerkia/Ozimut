// The .ozmap file: Ozimut's own map format, a zip holding `map.json` (the document, docs/mapper/model.md), `source.ocd` (the OCAD
// file it came from, when there is one: an OCAD export carries what was not changed through) and `files/<sha-256>` (backgrounds and
// images). Light on purpose — no texts, no page — so that the tools that only read a map (Compoz since 2026-12-09: a Carto map is
// handed over as its document, OCAD written only when a file leaves for other software) need not load Cartographier. Errors carry
// a `code` ("notOzmap", "newer"); the pages word them.

import { FFLATE } from "../vendor.js";
import { encode as encodeV2, decode as decodeV2 } from "./ozmap2.js";

// VERSION: the version written (1 until the owner approves version 2, docs/mapper/format-v2.md); READ: the newest read.
export const EXT = ".ozmap", FORMAT = "ozimut-map", VERSION = 1, READ = 2, TYPE = "application/x-ozimut-map";
export const isOzmapName = (name) => /\.ozmap$/i.test(String(name || ""));
/** A zip whose first entry is map.json (writeOzmap writes it first). */
export const isOzmapBytes = (u8) => !!u8 && u8.length > 38 && u8[0] === 0x50 && u8[1] === 0x4b && u8[2] === 3 && u8[3] === 4
  && u8[26] === 8 && u8[27] === 0 && String.fromCharCode(...u8.subarray(30, 38)) === "map.json";

let loading = null;
function zipLib() {
  if (globalThis.fflate) return Promise.resolve(globalThis.fflate);
  if (typeof document === "undefined") return Promise.reject(new Error("fflate"));
  return (loading ||= new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = FFLATE; s.onload = () => res(globalThis.fflate); s.onerror = () => { loading = null; rej(new Error("fflate")); };
    document.head.appendChild(s);
  }));
}
const fail = (code) => Object.assign(new Error(code), { code });

/** The .ozmap's bytes: the document, the OCAD source, the files ({ sha: { bytes } }). `version` 2: the new layout (ozmap2.js). */
export async function writeOzmap(json, { source = null, files = {}, version = VERSION } = {}) {
  const Z = await zipLib();
  if (version === 2) {
    const entries = { ...encodeV2({ ...json, format: FORMAT }) };
    if (source) entries["source.ocd"] = [source, { level: 0 }];
    for (const [sha, f] of Object.entries(files || {})) entries[`files/${sha}`] = [f.bytes, { level: 0 }];
    for (const k of Object.keys(entries)) if (k.startsWith("images/")) entries[k] = [entries[k], { level: 0 }];
    return Z.zipSync(entries, { level: 6 });
  }
  const enc = new TextEncoder(), live = (k, v) => (k === "inst" || k === "cellKeys" || k === "__rec" ? undefined : v);   // a live document's render objects
  const entries = { "map.json": enc.encode(JSON.stringify({ ...json, format: FORMAT, version: VERSION, saved: new Date().toISOString(), app: "Ozimut — https://ozimut.com" }, live)) };
  if (source) entries["source.ocd"] = [source, { level: 0 }];
  for (const [sha, f] of Object.entries(files || {})) entries[`files/${sha}`] = [f.bytes, { level: 0 }];
  return Z.zipSync(entries, { level: 6 });
}
/** { doc, source, files } from a .ozmap's bytes. */
export async function readOzmap(bytes) {
  const Z = await zipLib();
  let z;
  try { z = Z.unzipSync(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)); } catch (e) { throw fail("notOzmap"); }
  if (!z["map.json"]) throw fail("notOzmap");
  let doc = JSON.parse(new TextDecoder().decode(z["map.json"]));
  if (doc.format !== FORMAT) throw fail("notOzmap");
  if (doc.version > READ) throw fail("newer");
  if (doc.version === 2) doc = decodeV2(z);                // the in-memory form stays version 1's
  const files = {};
  for (const [k, v] of Object.entries(z)) if (k.startsWith("files/")) files[k.slice(6)] = { bytes: v };
  return { doc, source: z["source.ocd"] || null, files };
}

/**
 * The map without the mapper's work in progress, as another tool takes it (owner, 2026-12-09): the objects still waiting as drafts
 * (« Brouillon »), the helper symbols (900 and up: boundaries to confirm, LiDAR helper contours, OpenStreetMap's helpers, which Carto
 * never prints) and the backgrounds (photos, scans, tracks under the drawing). A copy; a map holding nothing but drafts throws
 * `carto_drafts` (a map just generated: accept it first) rather than be handed over blank.
 */
export function published(doc) {
  const all = doc.objects || [];
  const objects = all.filter((o) => o && !o.draft && !(o.sym >= 900000));
  if (!objects.length && all.some((o) => o?.draft)) throw fail("carto_drafts");
  return { ...doc, objects, backgrounds: [] };
}

