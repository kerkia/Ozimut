// Dump a map's symbols and objects (map mm, flags kept) and its course setting to JSON: an .ozmap (Carto's document, the packages'
// map since 2026-12-09; no course setting in it) or an OCAD file.
// node --import ../mapper/shim.mjs dump.mjs <file.ozmap|file.ocd> <out.json>   (from tools/virtually; build.py reads it)
import { readFileSync, writeFileSync } from "node:fs";
import { readOcad } from "../../site/assets/js/tracer/vmap/ocad.js";
import { readOzmap, isOzmapBytes } from "../../site/assets/js/mapper/ozfile.js";

const [, , file, out] = process.argv;
const bytes = new Uint8Array(readFileSync(file));
async function fromOzmap() {
  // the document's records are OCAD's (docs/mapper/model.md): the same JSON as an OCAD file's dump — the helper symbols kept (build.py
  // reads 993, the passages), only a Carto map's drafts not yet accepted left out
  const doc = (await readOzmap(bytes)).doc, rw = doc.realWorld;
  doc.objects = doc.objects.filter((o) => !o.draft);
  const realWorld = rw ? Object.fromEntries(["x", "y", "angle", "grid", "paperGrid", "on", "zone"].map((k) => [k, rw[k] ?? (k === "on" ? true : 0)])) : null;
  return { map: { scale: doc.scale, realWorld, courseSetting: null }, version: doc.ocad?.version || 2018,
    records: { symbols: doc.symbols, objects: doc.objects.map((o) => ({ e: o.e || { viewType: 0 }, o })) } };
}
const { map, version, records } = isOzmapBytes(bytes) ? await fromOzmap() : readOcad(bytes);
const syms = records.symbols.map((s) => ({ sym: s.sym, otp: s.otp, desc: s.description, status: s.status, elts: s.otp === 1 ? (s.elts || []).map((e) => e.coords.map((p) => [p.x >> 8, p.y >> 8])) : undefined }));
const objs = [];
for (const { e, o } of records.objects) {
  if (!o.coords?.length) continue;
  objs.push({ sym: o.sym, otp: o.otp, ang: o.ang, view: e.viewType, c: o.coords.map((p) => [p.x >> 8, p.y >> 8, p.x & 255, p.y & 255]), text: o.text || undefined });
}
const cs = map.courseSetting;
writeFileSync(out, JSON.stringify({ version, scale: map.scale, realWorld: map.realWorld, syms, objs, courseSetting: cs }));
console.log(file, "v", version, "scale", map.scale, "rw", JSON.stringify(map.realWorld), "syms", syms.length, "objs", objs.length,
  "courses", cs ? cs.courses?.map((c) => c.name).join(", ") : "none", "controls", cs?.controls?.length);
