// The .ozmap format, version 2 (docs/mapper/format-v2.md; a prototype of 2026-12-09, read but not yet written by the site): the
// document in Ozimut's own layout, OCAD only at the edges. Three entries of the zip replace version 1's single map.json:
//   map.json     the map itself — title, scale, georeference, colours, inks, symbols, parts, backgrounds, images, the strings the
//                objects refer to, and what no column holds (`objectProps`, unknown fields: nothing is lost);
//   objects.bin  the objects as named columns of variable-length integers (coordinates as differences from the point before);
//   ocad.json    the OCAD section, only for a map that came from an OCAD file or carries OCAD's own data: the file's version
//                and header, its parameter strings, each symbol's place in the file — with objects.bin's `ocad.*` columns, all
//                that writing the map back to OCAD byte for byte needs (mapper/ocadout.js).
// decode(encode(doc)) gives the version 1 document back exactly (the in-memory form the editor, the renderer and the OCAD writer
// use); tools/mapper/t_ozmap2.mjs checks it, and that the OCAD written from either is the same.
//
// objects.bin: "OZO2", a format byte (1), the number of objects, the number of streams, then each stream: its name (a length byte
// and ASCII), its length, its bytes. A reader skips the streams it does not know. Integers are unsigned LEB128 varints, signed
// ones zigzag first; all exact up to 2^53.

const MAGIC = [0x4f, 0x5a, 0x4f, 0x32];                 // "OZO2"
const BIN_VERSION = 1;
export const FORMAT_VERSION = 2;

// ---- varints ---------------------------------------------------------------------------------------------------------------------
class Out {
  constructor() { this.a = new Uint8Array(1024); this.n = 0; }
  byte(b) { if (this.n === this.a.length) { const x = new Uint8Array(this.a.length * 2); x.set(this.a); this.a = x; } this.a[this.n++] = b; }
  u(v) { if (!(v >= 0) || !Number.isSafeInteger(v)) throw new Error(`ozmap2: not an unsigned integer: ${v}`); while (v >= 128) { this.byte((v % 128) | 128); v = Math.floor(v / 128); } this.byte(v); }
  s(v) { if (!Number.isSafeInteger(v)) throw new Error(`ozmap2: not an integer: ${v}`); this.u(v >= 0 ? v * 2 : -v * 2 - 1); }
  bytes(b) { for (const x of b) this.byte(x); }
  done() { return this.a.subarray(0, this.n); }
}
class In {
  constructor(a) { this.a = a; this.p = 0; }
  u() { let v = 0, m = 1, b; do { if (this.p >= this.a.length) throw new Error("ozmap2: stream too short"); b = this.a[this.p++]; v += (b & 127) * m; m *= 128; } while (b & 128); return v; }
  s() { const z = this.u(); return z % 2 ? -(z + 1) / 2 : z / 2; }
  byte() { return this.a[this.p++]; }
}

// ---- the map's images (logos), out of OCAD's parameter strings -------------------------------------------------------------------
// OCAD 11+ keeps a layout image as base64 in a parameter string of type 27 (« name\tr1\ts1\tx…\ty…\tu…\tv…\tF<base64> »). Version 2
// keeps the image as a file of the zip (images/<n>.<ext>), listed with its place in map.json `images`, and the string in the OCAD
// section without it (`head` + the base64 of the file + `tail` gives it back exactly; a string that would not come back the same
// stays whole).
function b64encode(bytes) { let s = ""; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); }
/** OCAD writes base64 in lines (« …\r\n »): the line length, its end and whether the last line ends too, to write it back alike. */
function wrapOf(text) {
  const m = /\r?\n|\r/.exec(text);
  if (!m) return null;
  return { len: m.index, eol: m[0], end: text.endsWith(m[0]) };
}
function wrapped(b64, w) {
  if (!w) return b64;
  const lines = [];
  for (let i = 0; i < b64.length; i += w.len) lines.push(b64.slice(i, i + w.len));
  return lines.join(w.eol) + (w.end ? w.eol : "");
}
function b64decode(text) { const s = atob(text); const out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i); return out; }
const extOf = (b) => (b[0] === 0xff && b[1] === 0xd8 ? "jpg" : b[0] === 0x89 && b[1] === 0x50 ? "png" : b[0] === 0x47 && b[1] === 0x49 ? "gif" : b[0] === 0x42 && b[1] === 0x4d ? "bmp" : "bin");
const codeOf = (s, c, d) => { const p = s.split("\t").slice(1).find((x) => x[0] === c); if (p == null) return d; const v = parseFloat(p.slice(1)); return Number.isFinite(v) ? v : d; };
function takeImage(p, images, files) {
  const s = String(p.str ?? ""), i = s.indexOf("\tF");
  if (p.type !== 27 || i < 0) return p;
  const j = s.indexOf("\t", i + 2), end = j < 0 ? s.length : j, text = s.slice(i + 2, end);
  let bytes;
  try { bytes = b64decode(text); } catch (e) { return p; }
  const wrap = wrapOf(text);
  if (!bytes.length || (wrap && !(wrap.len > 0)) || wrapped(b64encode(bytes), wrap) !== text) return p;
  const file = `images/${images.length}.${extOf(bytes)}`;
  files[file] = bytes;
  images.push({ file, name: s.split("\t")[0], x: codeOf(s, "x", 0), y: codeOf(s, "y", 0), u: codeOf(s, "u", 0.1), v: codeOf(s, "v", 0.1), visible: codeOf(s, "s", 1) !== 0 });
  const q = { ...p, image: file, head: s.slice(0, i + 2), tail: s.slice(end), ...(wrap ? { wrap } : {}) };
  delete q.str;
  return q;
}

// ---- the object keys ----------------------------------------------------------------------------------------------------------
// Every key an object may carry, each held by a column; a bit of the object's mask says it is there. Beyond these, `objectProps`.
const CORE = ["id", "sym", "otp", "ang", "coords"];      // always there
const OPT = [
  // the map's own (Ozimut)
  "text", "part", "draft", "hidden", "src", "srcId",
  // OCAD's own (the OCAD section): where the record lies in the source file, its index entry, what OCAD writes beside it
  "rawAt", "dirty", "objStr", "objStrType", "col", "lineWidth", "diamFlags", "e",
];
const STRINGS = new Set(["text", "part", "src", "srcId", "objStr"]);
const BOOLS = new Set(["draft", "hidden", "dirty"]);
const INTS = new Set(["objStrType", "col", "lineWidth", "diamFlags"]);
const E_KEYS = ["objType", "status", "viewType", "layoutFont", "objIndex"];
// the columns of the OCAD section, named « ocad.<key> » in the file
const OCAD_STREAMS = new Set(["rawAt", "dirty", "objStr", "objStrType", "col", "lineWidth", "diamFlags", "e", "eVal", "eIdx", "eJson"]);
const KNOWN = new Set([...CORE, ...OPT]);
const sameKeys = (o, keys) => Object.keys(o).every((k) => keys.includes(k));

// ---- the document's keys --------------------------------------------------------------------------------------------------------
const DOC_OCAD = ["ocad", "params", "dirty"];          // the OCAD section's
const SYM_OCAD = ["rawAt", "dirty"];

/** The document (version 1's form) as the version 2 entries: { "map.json", "objects.bin", "ocad.json"? } (Uint8Arrays). */
export function encode(doc) {
  const enc = new TextEncoder();
  const objects = doc.objects || [];
  const strings = [], sIndex = new Map();
  const str = (v) => { const k = String(v); let i = sIndex.get(k); if (i == null) { i = strings.length; strings.push(k); sIndex.set(k, i); } return i; };
  const symIndex = new Map((doc.symbols || []).map((s, i) => [s.sym, i]));
  const S = {}, st = (name) => (S[name] ||= new Out());
  const props = [];
  let prevId = 0, px = 0, py = 0, prevPos = 0, prevIdx = 0;
  objects.forEach((o, i) => {
    // the symbol: its place in the table, else the number itself (graphics, layout, a symbol the table lacks)
    const k = symIndex.get(o.sym);
    if (k != null) st("sym").u(k + 1); else { st("sym").u(0); st("symRaw").s(o.sym); }
    if (!Number.isSafeInteger(o.ang) || !Number.isSafeInteger(o.id)) throw new Error("ozmap2: an object without its angle or id");
    st("otp").u(o.otp);
    st("ang").s(o.ang);
    st("id").s(o.id - prevId); prevId = o.id;
    // the points: 0.01 mm, each from the one before (the last point of the object before, for the first); flags apart
    const c = o.coords || [];
    st("n").u(c.length);
    for (const p of c) {
      if (!sameKeys(p, ["x", "y"])) throw new Error("ozmap2: a point with other fields");
      const x = Math.floor(p.x / 256), y = Math.floor(p.y / 256), fx = p.x - x * 256, fy = p.y - y * 256;
      st("xy").s(x - px); st("xy").s(y - py); px = x; py = y;
      if (fx < 16 && fy < 16) st("pf").byte(fx | (fy << 4)); else { st("pf").byte(255); st("pf").byte(fx); st("pf").byte(fy); }
    }
    // the optional keys: a mask, then each one's value in its column
    let mask = 0;
    OPT.forEach((key, b) => { if (o[key] !== undefined) mask += 2 ** b; });
    st("mask").u(mask);
    for (const key of OPT) {
      const v = o[key];
      if (v === undefined) continue;
      if (STRINGS.has(key)) { if (v === null) { st(key).u(0); } else { st(key).u(str(v) + 1); } }
      else if (BOOLS.has(key)) st(key).byte(v === true ? 1 : v === false ? 0 : 2);
      else if (INTS.has(key)) st(key).s(v);
      else if (key === "rawAt") { st("rawAt").s(v[0] - prevPos); st("rawAt").u(v[1]); prevPos = v[0]; }
      else if (key === "e") {
        if (!sameKeys(v, E_KEYS)) throw new Error("ozmap2: an index entry with other fields");
        // the usual entry ({ objType: otp, status: 1, viewType: 0 }) is one byte
        let em = 0;
        if (v.objType !== o.otp) em |= 1;
        if (v.status !== 1) em |= 2;
        if (v.viewType !== 0) em |= 4;
        if (v.layoutFont !== undefined) em |= 8;
        if (v.objIndex !== undefined) em |= 16;
        for (const ek of ["objType", "status", "viewType"]) if (v[ek] === undefined) em |= 32;   // a key missing: the entry kept whole
        if (em & 32) { st("e").byte(32); st("eJson").u(str(JSON.stringify(v))); continue; }
        st("e").byte(em);
        if (em & 1) st("eVal").s(v.objType);
        if (em & 2) st("eVal").s(v.status);
        if (em & 4) st("eVal").s(v.viewType);
        if (em & 8) st("eVal").s(v.layoutFont);
        if (em & 16) { st("eIdx").s(v.objIndex - prevIdx); prevIdx = v.objIndex; }
      }
    }
    // anything else, kept as it is
    const extra = Object.keys(o).filter((x) => !KNOWN.has(x));
    if (extra.length) props.push([i, Object.fromEntries(extra.map((x) => [x, o[x]]))]);
  });

  const bin = new Out();
  bin.bytes(MAGIC); bin.byte(BIN_VERSION); bin.u(objects.length);
  const names = Object.keys(S);
  bin.u(names.length);
  for (const name of names) {
    const a = S[name].done(), nm = enc.encode(OCAD_STREAMS.has(name) ? `ocad.${name}` : name);
    bin.byte(nm.length); bin.bytes(nm); bin.u(a.length); bin.bytes(a);
  }

  // map.json: everything but the objects and the OCAD section
  const map = {};
  for (const [k, v] of Object.entries(doc)) {
    if (k === "objects" || DOC_OCAD.includes(k)) continue;
    if (k === "symbols") map.symbols = (v || []).map((s) => Object.fromEntries(Object.entries(s).filter(([x]) => !SYM_OCAD.includes(x))));
    else map[k] = v;
  }
  map.format = doc.format || "ozimut-map"; map.version = FORMAT_VERSION;
  map.objects = { count: objects.length, file: "objects.bin" };
  map.strings = strings;
  if (props.length) map.objectProps = props;

  // ocad.json: only when the map has OCAD's own data; the images of its parameter strings to the zip's own files
  const ocad = {}, images = [], files = {};
  for (const k of DOC_OCAD) if (doc[k] !== undefined) ocad[k] = k === "params" && Array.isArray(doc.params) ? doc.params.map((p) => takeImage(p, images, files)) : doc[k];
  if (images.length) map.images = images;
  const syms = {};
  (doc.symbols || []).forEach((s, i) => { const x = {}; for (const k of SYM_OCAD) if (s[k] !== undefined) x[k] = s[k]; if (Object.keys(x).length) syms[i] = x; });
  if (Object.keys(syms).length) ocad.symbols = syms;
  const out = { "map.json": enc.encode(JSON.stringify(map)), "objects.bin": bin.done(), ...files };
  if (Object.keys(ocad).length) out["ocad.json"] = enc.encode(JSON.stringify(ocad));
  return out;
}

/** The version 1 document from the version 2 entries ({ "map.json", "objects.bin", "ocad.json"? }, Uint8Arrays). */
export function decode(entries) {
  const dec = new TextDecoder();
  const map = JSON.parse(dec.decode(entries["map.json"]));
  const ocad = entries["ocad.json"] ? JSON.parse(dec.decode(entries["ocad.json"])) : {};
  const strings = map.strings || [];
  const doc = {};
  for (const [k, v] of Object.entries(map)) { if (k === "objects" || k === "strings" || k === "objectProps" || k === "images") continue; doc[k] = v; }
  doc.version = 1;                                     // the in-memory form is version 1's
  for (const k of DOC_OCAD) if (ocad[k] !== undefined) doc[k] = ocad[k];
  if (Array.isArray(doc.params)) doc.params = doc.params.map((p) => {
    if (p.image == null) return p;
    const bytes = entries[p.image];
    if (!bytes) throw Object.assign(new Error(`missing ${p.image}`), { code: "notOzmap" });
    const { image, head, tail, wrap, ...rest } = p;
    return { ...rest, str: head + wrapped(b64encode(bytes), wrap) + tail };
  });
  doc.symbols = (map.symbols || []).map((s, i) => ({ ...s, ...(ocad.symbols?.[i] || {}) }));

  const a = entries["objects.bin"];
  if (!a || a[0] !== MAGIC[0] || a[1] !== MAGIC[1] || a[2] !== MAGIC[2] || a[3] !== MAGIC[3]) throw Object.assign(new Error("objects"), { code: "notOzmap" });
  const head = new In(a); head.p = 4;
  if (head.byte() > BIN_VERSION) throw Object.assign(new Error("newer"), { code: "newer" });
  const N = head.u(), ns = head.u(), S = {};
  for (let i = 0; i < ns; i++) {
    const len = head.byte(), name = dec.decode(a.subarray(head.p, head.p + len)); head.p += len;
    const n = head.u(); S[name.replace(/^ocad\./, "")] = new In(a.subarray(head.p, head.p + n)); head.p += n;
  }
  const none = new In(new Uint8Array(0));
  const st = (name) => S[name] || none;
  const syms = doc.symbols;
  const objects = new Array(N);
  let prevId = 0, px = 0, py = 0, prevPos = 0, prevIdx = 0;
  for (let i = 0; i < N; i++) {
    const k = st("sym").u();
    const o = { sym: k ? syms[k - 1].sym : st("symRaw").s() };
    o.otp = st("otp").u();
    o.ang = st("ang").s();
    o.id = prevId + st("id").s(); prevId = o.id;
    const n = st("n").u(), coords = new Array(n);
    for (let j = 0; j < n; j++) {
      px += st("xy").s(); py += st("xy").s();
      let f = st("pf").byte(), fx, fy;
      if (f === 255) { fx = st("pf").byte(); fy = st("pf").byte(); } else { fx = f & 15; fy = f >> 4; }
      coords[j] = { x: px * 256 + fx, y: py * 256 + fy };
    }
    o.coords = coords;
    const mask = st("mask").u();
    OPT.forEach((key, b) => {
      if (Math.floor(mask / 2 ** b) % 2 !== 1) return;
      if (STRINGS.has(key)) { const r = st(key).u(); o[key] = r ? strings[r - 1] : null; }
      else if (BOOLS.has(key)) { const v = st(key).byte(); o[key] = v === 1 ? true : v === 0 ? false : null; }
      else if (INTS.has(key)) o[key] = st(key).s();
      else if (key === "rawAt") { const pos = prevPos + st("rawAt").s(); o.rawAt = [pos, st("rawAt").u()]; prevPos = pos; }
      else if (key === "e") {
        const em = st("e").byte();
        if (em & 32) { o.e = JSON.parse(strings[st("eJson").u()]); return; }
        const e = { objType: em & 1 ? st("eVal").s() : o.otp, status: em & 2 ? st("eVal").s() : 1, viewType: em & 4 ? st("eVal").s() : 0 };
        if (em & 8) e.layoutFont = st("eVal").s();
        if (em & 16) { e.objIndex = prevIdx + st("eIdx").s(); prevIdx = e.objIndex; }
        o.e = e;
      }
    });
    objects[i] = o;
  }
  for (const [i, extra] of map.objectProps || []) Object.assign(objects[i], extra);
  doc.objects = objects;
  return doc;
}
