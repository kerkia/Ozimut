// A map file's drawing, whatever Ozimut keeps it as: an .ozmap (Carto's document, mapper/ozfile.js, drawn as Carto draws it —
// mapper/doc.js vmapOf) or an OCAD file (tracer/vmap/ocad.js). For the readers that only draw a map: Virtuoz's game and its tools
// (owner, 2026-12-09: between Ozimut's tools the Carto format; the race packages made before keep their map.ocd).

import { isOzmapBytes } from "./ozfile.js";

/** The VMap (tracer/vmap/map.js) of a map file's bytes, its layout images decoded. */
export async function vmapFromBytes(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let map;
  if (isOzmapBytes(u8)) {
    const [{ readOzmap }, { vmapOf }] = await Promise.all([import("./ozfile.js"), import("./doc.js")]);
    map = await vmapOf((await readOzmap(u8)).doc);
  } else {
    ({ map } = (await import("../tracer/vmap/ocad.js")).readOcad(u8));
  }
  await map.ready;
  return map;
}
