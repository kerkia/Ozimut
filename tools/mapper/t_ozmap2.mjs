// The .ozmap version 2 codec (site/assets/js/mapper/ozmap2.js) on OCAD files: decode(encode(doc)) is the document again, the OCAD
// file written from either is the same (untouched, laid out again, every record changed), and the same for the document made as a
// map drawn in Ozimut (no source file: every object new, with drafts, provenance and parts). Sizes against version 1 and OCAD.
// Run: node --import ./tools/mapper/shim.mjs tools/mapper/t_ozmap2.mjs <file.ocd> [more files…]
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fromOcad } from "../../site/assets/js/mapper/doc.js";
import { encode, decode } from "../../site/assets/js/mapper/ozmap2.js";
import { writeOcadDoc } from "../../site/assets/js/mapper/ocadout.js";

const fflate = createRequire(import.meta.url)("../../site/assets/vendor/fflate@0.8.2/umd/index.js");
let fails = 0;
const ok = (c, msg) => { console.log(`${c ? "ok  " : "FAIL"} ${msg}`); if (!c) fails++; };
const canon = (v) => (Array.isArray(v) ? v.map(canon) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v);
const same = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));
const eqBytes = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const kb = (n) => `${(n / 1024).toFixed(0)} KB`;
const firstDiff = (a, b) => { const A = canon(a), B = canon(b); for (const k of Object.keys(A)) if (JSON.stringify(A[k]) !== JSON.stringify(B[k])) return k; return null; };

function sizes(doc, source, label) {
  const v1 = fflate.gzipSync(new TextEncoder().encode(JSON.stringify(doc)), { level: 6 }).length;
  const entries = encode(doc);
  const v2 = fflate.zipSync(Object.fromEntries(Object.entries(entries)), { level: 6 }).length;
  const ocd = writeOcadDoc(doc, source, { version: 2018 });
  const og = fflate.gzipSync(ocd, { level: 6 }).length;
  const parts = Object.entries(entries).map(([k, v]) => `${k} ${kb(fflate.gzipSync(v, { level: 6 }).length)}`).join(", ");
  console.log(`     ${label}: v1 ${kb(v1)}, v2 ${kb(v2)} (${parts}), OCAD gz ${kb(og)} — v2 = ${Math.round((100 * v2) / og)} % of OCAD, ${Math.round((100 * v2) / v1)} % of v1`);
}

for (const f of process.argv.slice(2)) {
  console.log(`== ${f}`);
  const src = new Uint8Array(readFileSync(f));
  const doc = JSON.parse(JSON.stringify(fromOcad(src, "t")));          // as Carto stores it (no render objects)
  const back = decode(encode(doc));
  ok(same(doc, back), `the document again (${doc.objects.length} objects, ${doc.symbols.length} symbols)${same(doc, back) ? "" : ` — first difference: ${firstDiff(doc, back)}`}`);
  ok(eqBytes(writeOcadDoc(doc, src), writeOcadDoc(back, src)), "the same OCAD, untouched");
  ok(eqBytes(writeOcadDoc(doc, src, { rebuild: true }), writeOcadDoc(back, src, { rebuild: true })), "the same OCAD, laid out again");
  const dirty = JSON.parse(JSON.stringify(doc)); for (const o of dirty.objects) o.dirty = true; for (const s of dirty.symbols) s.dirty = true;
  ok(eqBytes(writeOcadDoc(dirty, src), writeOcadDoc(decode(encode(dirty)), src)), "the same OCAD, every record changed");
  sizes(doc, src, "from OCAD");

  // the same map as if drawn in Ozimut: no source, new ids, drafts, provenance, parts (as Carto's data imports make them)
  const gen = JSON.parse(JSON.stringify(doc));
  gen.ocad = null; gen.params = []; gen.dirty = {};
  let id = 2 ** 40;
  gen.parts = [{ id: "p1", name: "", hidden: false, locked: false }, { id: "p2", name: "Brouillon", hidden: false, locked: false }];
  gen.objects.forEach((o, i) => {
    delete o.rawAt; delete o.objStr; delete o.objStrType; delete o.text;
    o.e = { objType: o.otp, status: 1, viewType: 0 }; o.dirty = true; o.col = 0; o.lineWidth = 0; o.diamFlags = 0;
    o.id = (id += 1 + Math.floor(Math.random() * 2 ** 20));
    if (i % 3 === 0) { o.draft = true; o.part = "p2"; o.src = "osm"; o.srcId = `way/${100000 + i}`; } else o.src = "lidar";
  });
  for (const s of gen.symbols) { delete s.rawAt; s.dirty = true; }
  const genBack = decode(encode(gen));
  ok(same(gen, genBack), `a map drawn in Ozimut: the document again${same(gen, genBack) ? "" : ` — first difference: ${firstDiff(gen, genBack)}`}`);
  const mj = JSON.parse(new TextDecoder().decode(encode(gen)["map.json"]));
  ok(!("ocad" in mj) && !("params" in mj) && !("dirty" in mj) && !mj.symbols.some((s) => "rawAt" in s || "dirty" in s), "map.json holds nothing of OCAD's");
  ok(eqBytes(writeOcadDoc(gen, null), writeOcadDoc(genBack, null)), "a map drawn in Ozimut: the same OCAD");
  sizes(gen, null, "drawn in Ozimut");
}

// a hand-made document with what no column holds and the rare forms
const odd = { format: "ozimut-map", version: 1, title: "odd", ocad: null, scale: 4000, colors: [], symbols: [{ sym: 101000, otp: 2 }], params: [], parts: [], dirty: {},
  objects: [
    { id: 1, sym: 101000, otp: 2, ang: -1800, coords: [{ x: -5 * 256 + 3, y: 7 * 256 }, { x: 2 ** 30, y: -(2 ** 30) + 255 }], omap: { o: 3, t: 1 }, text: "", draft: false },
    { id: 2 ** 50, sym: -2, otp: 2, ang: 0, coords: [{ x: 0 + 17, y: 0 + 255 }], e: { objType: 3, status: 2, viewType: 1 }, hidden: true, srcId: null },
    { id: 3, sym: 999999, otp: 1, ang: 0, coords: [], e: { status: 1 } },
  ] };
ok(same(odd, decode(encode(odd))), "rare forms: big ids, negative coordinates, high flag bits, unknown keys, odd index entries");
console.log(fails ? `${fails} failed` : "all passed");
process.exitCode = fails ? 1 : 0;
