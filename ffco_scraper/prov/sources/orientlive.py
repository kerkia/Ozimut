"""OrientLive (orientlive.fr): a French live results site MeOS feeds (« Les résultats des courses seront publiés en direct
sur le site OrienLive.fr », CDCO 89 for the Championnat de l'Yonne at Saint-Fargeau, 29 November 2026; Balise 25's
O'France 2026, ASQ'O, VHSO too). Read the way its own page reads it (no login, no key), none of its code used. Its
robots.txt forbids `/api.php`: read all the same at a light pace (the owner's rule, 2026-10-09), the site on the owner's
list (fetch.note, kind « robots »).

    https://orientlive.fr/api.php?action=courses
            every competition: id, nom, date_course, organisateur, lieu, event_pending (1: not published)
    …?action=version&course_id=<id>         a change token (`version`): unchanged while nothing moved
    …?action=categories&course_id=<id>      the classes: id, nom, ordre, relais (1: a relay, not read)
    …?action=classement&course_id=<id>&categorie_id=<c>
            a class's runners: id, nom (« Prénom NOM »), club (« 2108BF Talant SO »), heure_depart (tenths of a second after
            the local midnight), temps_course (tenths), statut (MeOS's codes: 0 no result yet, 1 OK, 2 no time, 3 MP, 4 DNF,
            5 DSQ, 6 over time, 9 out of competition, 10 no card, 20 DNS, 99 not taking part), rang, provisoire
    …?action=splits&course_id=<id>&coureur_id=<r>
            one runner's controls in the order punched: poste (its code; « Arrivée » last), temps (cumulative, tenths)
    https://orientlive.fr/index.html?course_id=<id>     the page people open

There is no split table by class: each finisher's splits are one request, kept between runs (prov_meta « orientlive »,
by competition and runner, with the time and status they were read for) so that a race followed live is asked again only
for its new finishers. A class is a circuit (« Violet-M ») or a category, as the organiser's MeOS made it: by « unknown »,
the build decides. Runners with no result yet are left out and counted in the document's `live` on the race's day.
"""

from __future__ import annotations

import json
import re
from datetime import date, timedelta

from .. import store
from ..model import category, doc, klass, live_state, runner

BASE = "https://orientlive.fr"
API = BASE + "/api.php"
PAGE = BASE + "/index.html?course_id={}"

STATUS = {1: "ok", 2: "dnf", 3: "mp", 4: "dnf", 5: "dsq", 6: "ot", 9: "nc", 10: "dnf", 20: "dns", 99: "dns"}
SPLITS_EACH_RUN = 400               # runners' splits read in one run at most (the rest: the next run)


def _int(v):
    try:
        return int(v)
    except (TypeError, ValueError):
        return None


def align(codes: list[str], punched: list[tuple[str, float]]) -> list | None:
    """A runner's punches [(code, cumulative s)] laid on the class's controls in order (a code missed: None)."""
    out, i = [], 0
    for c in codes:
        j = i
        while j < len(punched) and punched[j][0] != c:
            j += 1
        if j < len(punched):
            out.append(punched[j][1])
            i = j + 1
        else:
            out.append(None)
    return out if any(v is not None for v in out) else None


def to_doc(comp: dict, classes: list[tuple[dict, list]], splits: dict, startlist: bool = False, today: str | None = None) -> dict | None:
    """classes: [(category, its classement rows)]; splits: {runner id: [(code, cumulative s)]} for those read."""
    day = comp.get("date_course") or None
    on_day = bool(day and today and day == today)
    out_n, nxt, last, starts, out = 0, None, None, set(), []
    now_s = None
    if on_day:
        from datetime import datetime
        from zoneinfo import ZoneInfo
        n = datetime.now(ZoneInfo("Europe/Paris"))
        now_s = n.hour * 3600 + n.minute * 60 + n.second
    for cat, rows_in in classes:
        name = (cat.get("nom") or "").strip()
        # the class's controls: the longest list an OK finisher punched (the finish apart)
        codes: list[str] = []
        for x in rows_in:
            sp = splits.get(_int(x.get("id")))
            if _int(x.get("statut")) == 1 and sp and len(sp) > len(codes):
                codes = [c for c, _ in sp]
        rows = []
        for x in rows_in:
            st_code = _int(x.get("statut")) or 0
            t10, d10 = _int(x.get("temps_course")) or 0, _int(x.get("heure_depart")) or 0
            start = d10 / 10 if d10 > 0 else None
            if startlist:
                if st_code in (20, 99):
                    continue
                if start is not None:
                    starts.add(start)
                rows.append(runner(x.get("nom") or "", club=(x.get("club") or "").strip() or None, status="start",
                                   category=category(name) or None, bib=str(x["bib"]) if x.get("bib") else None, start_s=start))
                continue
            st = STATUS.get(st_code)
            if st is None:                                  # no result yet: out, or never came (a past race: not listed)
                if on_day:
                    out_n += 1
                    if start is not None and now_s is not None and start > now_s:
                        nxt = start if nxt is None else min(nxt, start)
                continue
            t = t10 / 10 if st == "ok" and t10 > 0 else None
            if t is not None and start is not None:
                last = max(last or 0, start + t)
            sp = align(codes, splits.get(_int(x.get("id"))) or []) if codes and st in ("ok", "mp") else None
            rows.append(runner(x.get("nom") or "", club=(x.get("club") or "").strip() or None, time_s=t, status=st,
                               category=category(name) or None, bib=str(x["bib"]) if x.get("bib") else None,
                               splits=sp, start_s=start))
        if startlist:
            rows.sort(key=lambda r: (r["start_s"] is None, r["start_s"] or 0, r["name"]))
        else:
            ok = sorted(r["time_s"] for r in rows if r["status"] == "ok" and r["time_s"] is not None)
            for r in rows:
                if r["status"] == "ok" and r["time_s"] is not None:
                    r["place"] = ok.index(r["time_s"]) + 1
            rows.sort(key=lambda r: (r["place"] is None, r["place"] or 0, r["name"]))
        out.append(klass(name, rows, controls=codes or None))
    if startlist and len(starts) < 2:
        return None
    title = (comp.get("nom") or "").strip() or None
    d = doc("orientlive", out, by="unknown", title=title, date=day)
    if startlist:
        d["kind"] = "startlist"
    elif on_day and (live := live_state(out_n, nxt, last)):
        d["live"] = live
    return d if d["classes"] else None


class OrientLive:
    """OrientLive's competitions (ids: its course_id), read as documents of kind « orientlive »."""

    def __init__(self, fetcher, con=None):
        self.f = fetcher
        self.con = con
        self._all: list | None = None
        self._version: dict[int, str] = {}
        self._read_now = 0

    def _json(self, action: str, **params):
        q = "&".join(f"{k}={v}" for k, v in {"action": action, **params}.items())
        a = self.f.get(f"{API}?{q}", conditional=False)
        if a.status != 200:
            return None
        try:
            return json.loads(a.content)
        except ValueError:
            return None

    def courses(self) -> list[dict]:
        if self._all is None:
            rows = self._json("courses")
            self._all = [c for c in rows if isinstance(c, dict) and _int(c.get("id")) and not c.get("event_pending")] \
                if isinstance(rows, list) else []
        return self._all

    def course(self, cid) -> dict | None:
        cid = _int(cid)
        return next((c for c in self.courses() if _int(c.get("id")) == cid), None)

    def competitions(self, lo: str | None = None, hi: str | None = None) -> list[dict]:
        """[{id, name, organizer, date}] of the published competitions from lo to hi (the place in the name, as OResults')."""
        out = []
        for c in self.courses():
            day = c.get("date_course")
            if not day or (lo and day < lo) or (hi and day > hi):
                continue
            name, place = (c.get("nom") or "").strip(), (c.get("lieu") or "").strip()
            out.append({"id": int(c["id"]), "name": f"{name} {place}" if place and place.lower() not in name.lower() else name,
                        "organizer": (c.get("organisateur") or "").strip(), "date": day})
        return out

    def resolve(self, url: str) -> int | None:
        m = re.search(r"orientlive\.fr/(?:index\.html)?\?(?:.*&)?course_id=(\d+)", url or "")
        return int(m[1]) if m else None

    def fingerprint(self, cid) -> str | None:
        cid = _int(cid)
        if cid is None:
            return None
        if cid not in self._version:
            v = self._json("version", course_id=cid)
            if not isinstance(v, dict) or not v.get("version"):
                return None
            self._version[cid] = str(v["version"])
        return self._version[cid]

    def _cache(self) -> dict:
        return (store.meta_get(self.con, "orientlive", {}) or {}) if self.con is not None else {}

    def read(self, cid, startlist: bool = False, today: str | None = None) -> dict | None:
        cid = _int(cid)
        comp = self.course(cid) if cid is not None else None
        if not comp:
            return None
        cats = self._json("categories", course_id=cid)
        if not isinstance(cats, list):
            return None
        classes = []
        for cat in sorted((c for c in cats if isinstance(c, dict) and not _int(c.get("relais"))),
                          key=lambda c: (_int(c.get("ordre")) or 0, c.get("nom") or "")):
            if self.f.out_of_time():
                return None                                 # never a part of a race: the next run reads it whole
            rows = self._json("classement", course_id=cid, categorie_id=cat.get("id"))
            if isinstance(rows, list):
                classes.append((cat, [x for x in rows if isinstance(x, dict)]))
        if not classes:
            return None
        splits: dict[int, list] = {}
        if not startlist:
            # each finisher's splits, kept between runs with the time and status they were read for
            cache = self._cache()
            mine = cache.get(str(cid), {})
            incomplete = False
            for _, rows in classes:
                for x in rows:
                    rid, st, t10 = _int(x.get("id")), _int(x.get("statut")), _int(x.get("temps_course")) or 0
                    if rid is None or st not in (1, 3) or (st == 1 and t10 <= 0):
                        continue
                    sig = f"{st}:{t10}"
                    kept = mine.get(str(rid))
                    if kept and kept[0] == sig:
                        splits[rid] = [tuple(p) for p in kept[1]]
                        continue
                    if self.f.out_of_time() or self._read_now >= SPLITS_EACH_RUN:
                        incomplete = True
                        continue
                    self._read_now += 1
                    lst = self._json("splits", course_id=cid, coureur_id=rid)
                    if not isinstance(lst, list):
                        continue
                    punched = [(str(p.get("poste")), _int(p.get("temps")) / 10) for p in lst
                               if isinstance(p, dict) and _int(p.get("poste_id")) and _int(p.get("temps"))]
                    splits[rid] = punched
                    mine[str(rid)] = [sig, punched]
            if self.con is not None:
                # (the competitions of the last 30 days only)
                keep = {str(c["id"]) for c in self.competitions(lo=(date.today() - timedelta(days=30)).isoformat())}
                cache = {k: v for k, v in cache.items() if k in keep}
                cache[str(cid)] = mine
                store.meta_set(self.con, "orientlive", cache)
            if incomplete:
                return None                         # never a race without some finishers' splits: the next run goes on
        return to_doc(comp, classes, splits, startlist, today or date.today().isoformat())
