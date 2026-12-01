// docs/sites/design.md « Albums » — puts the demo albums of tools/sites/sample/albums-demo.json into the hautvernay demo
// (site/assets/sites/demo/hautvernay/site.json): demoData.albums, demoData.album, demoData.members.albums, and its page
// « Photos » (the clubalbums and clubalbum blocks) with its menu entry. Run again after changing the fixture:
//   node tools/sites/albums_demo.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const SITE = here("../../site/assets/sites/demo/hautvernay/site.json");
const fx = JSON.parse(readFileSync(here("./sample/albums-demo.json"), "utf8"));
const doc = JSON.parse(readFileSync(SITE, "utf8"));

doc.demoData ||= {};
doc.demoData.albums = fx.albums;
doc.demoData.album = fx.album;
doc.demoData.members ||= {};
doc.demoData.members.albums = fx.members.albums;

const page = {
  id: "pg-photos", slug: "photos", title: "Photos", description: "Les albums photo du club : courses, nuits, stages et école de CO.",
  blocks: [
    { id: "phalb", type: "clubalbums", props: { title: "Les albums du club", intro: "Les photos des membres, publiées par le photographe du club. Un album réservé aux membres n'apparaît qu'une fois connecté à l'espace membres.", years: true } },
    { id: "phlast", type: "clubalbum", props: { title: "Le dernier album : championnat de ligue MD", album: "hvchampsud", layout: "mosaic", count: 6, link: true } },
  ],
};
const at = doc.pages.findIndex((p) => p.slug === "photos");
if (at >= 0) doc.pages[at] = page;
else {
  const after = doc.pages.findIndex((p) => p.slug === "organisations");
  doc.pages.splice(after >= 0 ? after + 1 : doc.pages.length, 0, page);
}
if (!doc.nav.some((n) => n.page === "photos")) {
  const after = doc.nav.findIndex((n) => n.page === "organisations");
  doc.nav.splice(after >= 0 ? after + 1 : doc.nav.length, 0, { page: "photos" });
}
writeFileSync(SITE, JSON.stringify(doc, null, 1) + "\n");
console.log("hautvernay: albums", fx.albums.length, "· page photos", at >= 0 ? "replaced" : "added");
