// A map file from one of Ozimut's formats to another, by their extensions (owner, 2026-12-09: between Ozimut's tools the Carto
// format, OCAD only at the edges): an organiser's OCAD or Mapper map becomes the race package's map.ozmap; a Carto map sent by an
// organiser becomes the OCAD file coursefile.mjs reads.
//   node --import ../mapper/shim.mjs convmap.mjs <in.ocd|.omap|.xmap|.ozmap> <out.ozmap|.ocd>      (from tools/virtually)
import { readFileSync, writeFileSync } from "node:fs";
import { fromOcad } from "../../site/assets/js/mapper/doc.js";
import { published, writeOzmap, readOzmap, isOzmapBytes } from "../../site/assets/js/mapper/ozfile.js";
import { writeOcadDoc } from "../../site/assets/js/mapper/ocadout.js";

const [, , inFile, outFile] = process.argv;
if (!inFile || !/\.(ozmap|ocd)$/i.test(outFile || "")) { console.error("node convmap.mjs <in> <out.ozmap|out.ocd>"); process.exit(2); }
const bytes = new Uint8Array(readFileSync(inFile));
// what Cartographier opens (mapper/io.js openBytes, without its page): an .ozmap, an OCAD file, a Mapper file
const { doc, source } = isOzmapBytes(bytes) ? await readOzmap(bytes)
  : bytes[0] === 0xad && bytes[1] === 0x0c ? { doc: fromOcad(bytes, ""), source: bytes }
  : { doc: await (await import("../../site/assets/js/mapper/fromomap.js")).omapToDoc(bytes), source: null };
// a Carto map without the mapper's work in progress (drafts, helper symbols, backgrounds); an OCAD or Mapper file as it is
const json = isOzmapBytes(bytes) ? published(JSON.parse(JSON.stringify(doc))) : doc;
const out = /\.ozmap$/i.test(outFile)
  ? await writeOzmap(json)                                          // the race's map: its drawing, without the OCAD file it came from
  : writeOcadDoc(json, source, { version: source && json.ocad?.version >= 9 ? json.ocad.version : 2018 });
writeFileSync(outFile, out);
console.log(outFile, json.objects.length, "objects", out.length, "bytes");
