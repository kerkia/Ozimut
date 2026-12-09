// Run with: node --import ./tools/mapper/shim.mjs <test.mjs>  — registers the i18n stub and a DOMParser (xmldom) for oom.js.
import { register } from "node:module";
register("./shim-hooks.mjs", import.meta.url);
try {
  const { DOMParser } = await import("@xmldom/xmldom");
  globalThis.DOMParser ??= DOMParser;
} catch (e) { /* npm install in tools/mapper for Mapper files */ }
// the .ozmap's zip (mapper/ozfile.js takes globalThis.fflate, the vendored UMD build the site loads as a script)
const { createRequire } = await import("node:module");
globalThis.fflate ??= createRequire(import.meta.url)("../../site/assets/vendor/fflate@0.8.2/umd/index.js");
