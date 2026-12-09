# The Ozimut map format, version 2 (`.ozmap`)

Adopted on 2026-12-09 (owner): every `.ozmap` Ozimut writes is version 2. Version 1 is described in `model.md` and stays readable.
The codec is `site/assets/js/mapper/ozmap2.js`, the container `mapper/ozfile.js`.
Test: `node --import ./tools/mapper/shim.mjs tools/mapper/t_ozmap2.mjs <file.ocd>…`.

## Why

The owner's choice (2026-12-09): **all data flows between Ozimut's tools use the Carto format; OCAD is only a format the tools
import and export.** The format should be Ozimut's own, compact, and ready for new capabilities.

Version 1 is not independent: its `map.json` is OCAD's records as JSON — OCAD's symbol numbers and fields, OCAD's index
entries, the record's position in the source file. It is also large: points as `{ "x": 123456, "y": 789 }` objects, every field
repeated on every object. In practice the original OCAD file is kept beside it whenever there is one.

**Stage 1**, done on 2026-12-09, changed the flows: Compoz keeps a Carto map as an `.ozmap`, and OCAD is written only at
export. **Version 2**, this document, changes the file itself.

## Principles

1. **The drawing model stays OCAD-compatible.** The renderer, the ISOM and ISSprOM symbol sets, mappers and print shops all
   live in the same model: line and area symbols, dashes, hatching, symbols along lines, colour order, spot inks. Version 2
   stores that model; it does not invent another one. A map stays exportable to OCAD without loss.
2. **What is OCAD's alone lives in a section of its own.** That section holds:
   - where each record lay in the source file;
   - OCAD's index entries;
   - its parameter strings;
   - the source file's version and header.

   A map drawn in Ozimut has almost nothing there. A reader that does not care about OCAD ignores it.
3. **Nothing is lost.** Decoding an encoded document gives back exactly the in-memory document: what the editor, the renderer
   and the OCAD writer use, which stays version 1's form for now. The OCAD file written from either is the same, byte for
   byte. Fields the format does not know yet are kept, not dropped.
4. **Readers are tolerant, writers are strict.**
   - Unknown `map.json` fields are kept.
   - Unknown object fields go to `objectProps`.
   - Unknown streams in `objects.bin` are skipped.
   - A newer version is refused with a message (`newer`).
   - Version 1 files stay readable for good.

## The container

A zip, as in version 1, with `map.json` its first entry (`ozfile.isOzmapBytes` relies on it).

| Entry | What | When |
|---|---|---|
| `map.json` | the map: everything but the objects and the OCAD section | always |
| `objects.bin` | the objects, as columns | always |
| `ocad.json` | the OCAD section: source version and header, parameter strings, each symbol's place in the file | a map with OCAD data |
| `images/<n>.<ext>` | the map's own images (logos), stored as they are | when it has some |
| `source.ocd` | the OCAD file it came from, untouched | a map imported from OCAD (see « Open questions ») |
| `files/<sha-256>` | backgrounds: photos, scans, tracks | as in version 1 |

The images and files are stored without compression (`level 0`): they are JPEG or PNG already.

## `map.json`

```json
{
  "format": "ozimut-map", "version": 2,
  "title": "Forêt de Desquinemarre",
  "scale": 10000, "printScale": 10000, "printArea": [l, b, r, t] | null,
  "realWorld": { "x": 682000, "y": 6807000, "angle": 1.6, "grid": 250, "paperGrid": 75, "on": true, "zone": 7009, "epsg": 2154 },
  "declination": 1.9,
  "standard": "ISOM2017-2",
  "colors": [{ "num": 0, "name": "…", "cmyk": [c, m, y, k], "overprint": false, "spot": [{ "name": "…", "pct": 1 }] }],
  "spots":  [{ "num": 0, "name": "PMS 299", "cmyk": […], "freq": 0, "angle": 0, "visible": true }],
  "symbols": [ … ],
  "parts": [{ "id": "p1", "name": "", "hidden": false, "locked": false }],
  "backgrounds": [ … ],
  "layoutImages": [ … ],
  "images": [{ "file": "images/0.jpg", "name": "logo.jpg", "x": 12.5, "y": 260, "u": 0.1, "v": 0.1, "visible": true }],
  "objects": { "count": 4459, "file": "objects.bin" },
  "strings": ["", "osm", "way/123456", "p2", …],
  "objectProps": [[17, { "omap": { "o": 3 } }]]
}
```

- **Units.** Lengths on the map are millimetres on paper, y up, the origin the map's own.
  - Coordinates in `objects.bin` are hundredths of a millimetre, as OCAD's and as the renderer's.
  - The georeference (`realWorld`, with `epsg`) places paper on the ground.
- **`colors`, `spots`.** Bottom of the printing order first; a colour's inks are given by name.
- **`symbols`.** For now each record is as version 1 holds it (`readSymbol`'s fields: OCAD's semantics and units), less its
  place in the source file, which goes to the OCAD section. See « Open questions » for the move to Ozimut's own names and units.
- **`images`.** The map's own images, logos above all, which belong to the map (owner, 2026-11-04: logos are never left out). Each points to
  its file in the zip, with its place (`x`, `y` top-left in mm; `u`, `v` mm per pixel). The OCAD section's parameter string for
  the image refers to the same file.
- **`strings`.** One table for the texts the objects refer to (a text object's text, a part's id, a data source and its id),
  each string once.
- **`objectProps`.** Every object field the columns do not hold, by object index. The format may grow without losing anything.

## `objects.bin`

The header:

| Bytes | What |
|---|---|
| 4 | `OZO2` |
| 1 | the binary layout's version (1) |
| varint | the number of objects N |
| varint | the number of streams |
| then for each stream | a length byte and its name (ASCII); a varint length; its bytes |

Every stream holds the values of one field, object after object, so that similar values sit together and compress well.

**Integers.** Unsigned values are LEB128 varints: 7 bits a byte, the high bit set while more follow. Signed values are zigzag
encoded first. Arithmetic is exact up to 2^53, which covers ids up to 2^50.

### The map's streams

| Stream | Per object | Encoding |
|---|---|---|
| `sym` | the symbol | its index in `symbols` + 1; 0 = a number given in `symRaw` (graphics −2, layout −3/−4, a symbol the table lacks) |
| `symRaw` | (when `sym` is 0) | zigzag |
| `otp` | the kind: 1 point, 2 line, 3 area, 4/5 text, 6 line text, 7 rectangle | varint |
| `ang` | the angle, tenths of a degree, counter-clockwise | zigzag |
| `id` | the object's stable id (merging between editors) | zigzag, the difference from the object before |
| `n` | the number of points | varint |
| `xy` | each point's x then y, 0.01 mm | zigzag, the difference from the previous point (the last point of the object before, for the first) |
| `pf` | each point's flags: x's low four bits, y's high four (Bézier controls, corners, hole starts, dash points, left/right lines off) | one byte; 255 then two bytes when a flag is above 15 |
| `mask` | which optional fields the object has | varint, one bit a field in the order of `OPT` (ozmap2.js) |
| `text`, `part`, `src`, `srcId` | a text object's text; the part; where a generated object came from and its id there | `strings` index + 1 (0 = null) |
| `draft`, `hidden` | a draft not yet accepted; hidden | one byte (0, 1, 2 = null) |

### The OCAD section's streams (`ocad.*`)

Written only when objects carry them: objects read from OCAD, or edited from such objects.

| Stream | What |
|---|---|
| `ocad.rawAt` | the record's place in `source.ocd`: position (difference from the previous one) and length |
| `ocad.dirty` | changed since read: written again rather than copied |
| `ocad.objStr`, `ocad.objStrType` | OCAD 12's object string (course setting) |
| `ocad.col`, `ocad.lineWidth`, `ocad.diamFlags` | OCAD's own object fields: a graphic object's colour and width |
| `ocad.e`, `ocad.eVal`, `ocad.eIdx`, `ocad.eJson` | the index entry. One byte when it is the usual `{ objType: the kind, status: 1, viewType: 0 }`; else what differs; the object's slot in OCAD's index as the difference from the previous one |

## The OCAD section (`ocad.json`)

```json
{ "ocad": { "version": 2018, "header": { … } },
  "params": [{ "type": 1039, "str": "…", "rawAt": [pos, len], "objIndex": 0 },
             { "type": 27, "image": "images/0.jpg", "head": "logo.jpg\tr1\ts1\tx…\tF", "tail": "", "wrap": { "len": 76, "eol": "\r\n", "end": true } }],
  "dirty": { "colors": false, "georef": false, "print": false },
  "symbols": { "12": { "rawAt": [pos, len] }, "40": { "dirty": true } } }
```

- **`params`.** OCAD's parameter strings as read: georeference, print, colours, inks, view, templates, course setting. An
  image's string (type 27) keeps no base64: `head` + the base64 of the image file + `tail` gives it back, wrapped as OCAD wrote
  it (`wrap`: line length, line end, whether the last line ends). A string that would not come back exactly stays whole.
- **`symbols`.** By index in `map.json`'s `symbols`: each symbol's place in the source file, and whether it changed.

## Measured (2026-12-09)

| Map | Version 1 (doc, gzip) | Version 2 (zip) | OCAD file (gzip) |
|---|---|---|---|
| Desquinemarre, club map, 4,459 objects | 524 KB (+ source 1.1 MB) | 167 KB | 390 KB |
| Clamart sprint, generated, 10,779 objects | 847 KB | 363 KB | 694 KB |
| Clamart forest, generated, 1,882 | 153 KB | 74 KB | 116 KB |
| Berne, Swiss data, 1,477 | 126 KB | 64 KB | 99 KB |
| Purple Pen's samples (Clouds, Ft Casey, Lake Sammamish, Ormeau, Penistone Hill, SampleMap) | — | 44-54 % of OCAD | — |

**Exactness.** On 10 OCAD files (versions 9, 11, 12 and 2018) and the 7 local Carto maps:
- decoding gives the same document;
- the OCAD file written from it is byte-identical (untouched, laid out again, every record changed);
- the drawing is pixel-identical.

A course-setting file with five logos weighs 682 KB in version 2 (1,061 KB in OCAD): the JPEGs themselves are 655 KB of it.

## Decisions (owner, 2026-12-09)

1. **Symbols keep OCAD's field names and units.** Renaming them would bring no size and nothing a user sees.
2. **`source.ocd` is kept** where a map came from an OCAD file, so that what Ozimut does not read survives byte for byte: symbol
   icons, OCAD 12's object dates and ids, database links. Carto's storage keeps it once per map (R2 `mapper/<id>/source`), not
   per version; an `.ozmap` file carries it.
3. **Version 2 is written wherever Ozimut keeps or passes a map:**
   - Carto's document on the server (R2 `mapper/<id>/doc`, `ozfile.docBytes`: an `.ozmap` without its source and files) and its
     versions (`v/<n>`); the loader tells the former gzip JSON from the zip by its first bytes (`ozfile.docFrom`);
   - the field mode's copies on the device (IndexedDB `ocn-mapper`, `ozmap` bytes in the place of the document);
   - the `.ozmap` export, Carto's « Vers le tracé », Compoz's copy of a Carto or club map, Virtuoz's copy of a club map linked to
     Carto;
   - Virtuoz's race packages (`map.ozmap`, race.json `mapFile`): the town and LiDAR generators (`tools/virtually/mkocd.mjs`
     writes by the output's extension), the invented terrains (`games/vgenmap.js mapFile`, and `gen.mjs` offline), an organiser's
     OCAD map converted for the game (`convmap.mjs`); `dump.mjs` reads either, the game draws either (`mapper/readmap.js`). The
     packages made before keep their `map.ocd`.

   OCAD stays where a file leaves for or comes from other software: OCAD and Purple Pen exports, an organiser's own OCAD map and
   course setting, the LiDAR map offered to an organiser to correct (`lidar.ocd`, beside `lidar.ozmap` for Carto), the analyses'
   circuits and a club map's download.

**Helper symbols** are numbered 900 to 999 (`ozfile.isHelperSym`): a map's own symbols numbered 1000 and up, which OCAD allows,
are part of the map. Until 2026-12-09 the hand-overs, Carto's printing and the game took every number from 900 up for a helper.

## Room for what comes next

New capabilities go into the format first, each with a defined way it degrades in an OCAD export:
- **object attributes:** the LiDAR height, a feature's type, `src` with dates;
- **object-level history:** the ids are already stable;
- **real-world coordinates:** a stream beside `xy`;
- **arcs:** a flag in `pf`;
- **per-object notes and photos.**

A new stream or `map.json` field needs no version bump when an older reader can do without it: it skips unknown streams and
keeps unknown `map.json` fields. A new object field that must survive an older reader's save needs the binary layout's version
raised.
