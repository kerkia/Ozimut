// livematch.js — how a live race of the relay's list is tied to a competition (the Agenda's « direct », and the runners' QR
// code: pages/live.js `byEvent`). One rule for both.
import { normalise } from "./util.js";

// the relay numbers an OrientLive race from 400 000 000, an OResults event from 500 000 000, a SPORTident Center event
// from 600 000 000, an O'Live race from 700 000 000 and a MeOSDjango site's from 800 000 000 (the site's address last in
// the row): « orientlive.fr/28 »; the results' index names them so (prov/run.live_ids)
export const keyOfComp = (c) => (c[0] >= 4e8 && c[0] < 9e8 ? `${c[7]}/${c[0] % 1e6}` : c[0]);

// a live race of today the results' ids do not tie takes the event of today whose name fits
// (2026-12-06: « Départementale Moyenne Distance » at Forêt de Buzet is « Départementale Buzet 2026 AbsoluO » there, the
// « Sprint de la St NiCOlas n°1-3 » one « 3 sprints St Nicolas »: the event's place and level count, words as their
// singular, two words in common one of which says more than a level or a format; one live race may be several events)
const words = (s) => [...new Set(normalise(s).split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !/^(19|20)\d\d$/.test(w))
  .map((w) => w.replace(/(?<=..)[sx]$/, "")))];
const GENERIC = new Set(["departementale", "regionale", "nationale", "internationale", "sprint", "moyenne", "longue", "distance",
  "course", "orientation", "relai", "challenge", "championnat", "ligue", "manche", "finale", "open", "nuit", "foret", "carte",
  "etape", "jour", "the", "les", "des", "and", "cup", "coupe", "trophee"]);
export const fits = (a, b) => {
  const x = words(a), y = words(b), common = x.filter((w) => y.includes(w));
  return common.length >= Math.min(2, x.length, y.length) && common.some((w) => !GENERIC.has(w));
};
