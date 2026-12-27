#!/usr/bin/env python3
"""Fegyvergenerátor → JSON export (a jövőbeli webapp adatforrás első lépése).

A mainstream fegyverek (fegyverek.yaml, `kategória` mezővel bíró rekordok) a v2 (mátrix)
modellel leszármaztatva, EGY fegyver = EGY JSON elem, benne egy `módok` tömb
(fegyvermódonként - Aktoronként). NEM lapított/kompatibilis a kivezetett v1 `archive/data_fegyverek_v1/fegyverek.json`
formátumával (nincs MK_pár/Alapnév név-konkatenálás) - a régi rendszert várhatóan több szabály
is felváltja majd a cserénél, a cél itt a generátor natural modellje, nem a visszafelé
kompatibilitás.

Kimenet: {fegyver mezők} + módok: [ {aktor, jelleg, sebzéstípus, TÉ, VÉ, SP, Átütés,
Sebesség, Forgatás, Erőlimit, FP}, ... ]. Erő=0 bázisérték (mint a fegyverlista.py).

A `build()` a build pipeline része: a `data/gen/fegyverek_v2.py::generate_fegyverek_v2()`
adapter hívja, és a `generate_tables.py` a kimenetet `data/tables/fegyverek_v2.json`-ba írja
(ezt olvassa a webapp runtime, `engine/data-loader.ts`). CLI-ből futtatva (`python3
code/fegyvergenerator/json_export.py`) a JSON a STDOUT-ra íródik - ad-hoc ellenőrzésre.
"""
import json
import sys

import modell as bal

F = bal.Fegyver

_EXTRAK = {m["id"]: m for m in bal._load("extrak.yaml")["extrak"]}

# Ár-számítás konstansai - mind a FŐ data/sources/konstansok.yaml-ból (a webapp runtime chip
# ugyanonnan olvassa - egy igazságforrás, nincs duplikáció). md/068_01_05_fegyverek_ara.md.
import pathlib  # noqa: E402

with open(pathlib.Path(bal.DATA_DIR).parent / "konstansok.yaml", encoding="utf-8") as _fh:
    import yaml as _yaml  # noqa: E402
    _FO_K = _yaml.safe_load(_fh)
sys.path.append(str(pathlib.Path(bal.DATA_DIR).parents[1] / "gen"))
from common import hu_sort_key  # noqa: E402  (data/gen/common.py)

_AR_OSZTALY = _FO_K["fegyver_ár_szorzó_osztály"]
_AR_HOSSZ = _FO_K["fegyver_ár_szorzó_hossz"]
_AR_ALAPANYAG = _FO_K["alapanyag_ár_szorzó"]
_AR_IDEA = {r["idea"]: r["ár_szorzó"] for r in _FO_K["ár_szorzó_idea"]}
_FELSZERELES = _FO_K["felszerelés"]


def _ar_osztaly(fv):
    """Fa / fém-hegyű / fém ár-osztály a nyél + fejdarab paraméterekből (md/068_01_05)."""
    fanyelű = fv.get("szálfegyver_nyélanyag", "sima") == "fanyelű"
    fejdarab = fv.get("fejdarab", 0)
    if fanyelű and fejdarab == 0:
        return "fa"
    if fanyelű and fejdarab >= 1:
        return "fém-hegyű"
    return "fém"


def _hossz_szorzo(hossz):
    for r in _AR_HOSSZ:
        if hossz >= r["hossz_min"] and (r["hossz_max"] is None or hossz <= r["hossz_max"]):
            return r["ár_szorzó"]
    return 1


def ar_alap(fv):
    """Gyári ALAPÁR (a fegyver fix felépítéséből): ár_osztály × fejdarab_rész × hossz_szorzó.
    A fejdarab_rész a fém mennyisége: a fa-osztálynál 1 (egy fadarab, nincs fém fej), különben a
    fejdarab-szám (az alabárd 2 feje duplán számít). Az alapanyag/idea NINCS benne - azt a webapp
    chip teszi rá a hangolt példányon. md/068_01_05_fegyverek_ara.md.
    """
    osztály = _ar_osztaly(fv)
    fejdarab_rész = 1 if osztály == "fa" else fv.get("fejdarab", 0)
    return _AR_OSZTALY[osztály] * fejdarab_rész * _hossz_szorzo(fv["hossz"])


def fegyver_ar(fv, idea_default):
    """Teljes GYÁRI ár-szorzó = ár_alap × alapanyag_ár_szorzó[alapanyag] × idea_szorzó.
    Ez a lista/katalógus referencia-ár (gyári anyag + gyári idea). A webapp chip ugyanezt számolja
    a hangolt példány anyag/idea-jával az `ár_alap`-ból. Ismeretlen alapanyag → acél (1) + warning.
    """
    anyag = fv.get("alapanyag", "acél")
    if anyag not in _AR_ALAPANYAG:
        print(f"WARNING fegyver_ar: ismeretlen alapanyag '{anyag}' - acél (1) fallback", file=sys.stderr)
    anyag_szorzó = _AR_ALAPANYAG.get(anyag, 1)
    return round(ar_alap(fv) * anyag_szorzó * _AR_IDEA.get(idea_default, 1), 1)


def _feltetel_teljesul(fv, c):
    """Egy származtatási feltétel-elem (konstansok.yaml → extra_származtatás, ÉS-kapcsolat) a fegyver paramétereire."""
    akt = [a.split("-") for a in fv.get("aktorok", [])]
    elso = set(akt[0]) if akt else set()
    kulcsok = {
        "hossz_min": lambda v: fv["hossz"] >= v,
        "hossz": lambda v: fv["hossz"] == v,
        "nyél": lambda v: fv.get("szálfegyver_nyélanyag") == v,
        "első_aktor": lambda v: set(v) <= elso,
        "első_aktor_nem": lambda v: not (set(v) & elso),
        "van_aktor": lambda v: any(set(v) <= set(a) for a in akt),
        "egykezes": lambda v: (bal.forgatas(fv) == "egykezes") == v,
        "pengés": lambda v: bool(fv.get("pengés")) == v,
        "súly": lambda v: fv.get("súly", "átlagos") in v,
    }
    return all(kulcsok[k](v) for k, v in c.items())   # ismeretlen kulcs → KeyError (elgépelés ne maradjon csendben)


def _parameter_extrak(fv):
    """PARAMÉTERBŐL SZÁRMAZTATOTT extrák (md/068_10 "Paraméterből származó extrák"): a fegyver felépítése hozza,
    nem kell külön kiosztani. A szabály-tábla: konstansok.yaml → `extra_származtatás`."""
    return [r["extra"] for r in bal.EXTRA_SZARMAZTATAS if any(_feltetel_teljesul(fv, c) for c in r["vagy"])]


def extra_id_lista(r):
    """Egy `fegyverek.yaml` rekord extra id-listája: saját (`extrak`) + ÖRÖKÖLT (fegyverhossz-kategória,
    szálfegyver_nyélanyag, hajlékony, láncos) + PARAMÉTERBŐL SZÁRMAZTATOTT; az `extrak_kivétel` id-k kimaradnak
    (pl. Rapír: nincs Precíz támadás pontosabb). Sorrend-tartó, duplikáció nélkül. A md_fegyvertablak_sync is ezt hívja."""
    fv = r["fegyver"]
    ids = list(r.get("extrak", []))
    ids += list(bal.FEGYVERHOSSZ[fv["hossz"]].get("extrak", []))
    ids += list(bal.SZALFEGYVER_NYELANYAG[fv.get("szálfegyver_nyélanyag", "sima")].get("extrak", []))
    ids += list(bal.HAJLEKONY[fv.get("hajlékony", 0)].get("extrak", []))
    ids += list(bal.LANCOS[fv.get("láncos", 0)].get("extrak", []))
    ids += _parameter_extrak(fv)
    kivétel = set(r.get("extrak_kivétel", []))
    return [e for e in dict.fromkeys(ids) if e not in kivétel]


def _fegyver_json(r):
    fv = dict(r["fegyver"])
    f = F(név=r["név"], **r["fegyver"])

    módok = []
    for m in f.modok(ero=0):
        módok.append({
            "aktor": m["aktor"],
            "jelleg": m["tipus"],
            "sebzéstípus": m["sebzestipus"],
            "TÉ": m["TE"],
            "VÉ": m["VE"],
            "SP": m["SP"],
            "Átütés": m["AT"],
            "Sebesség": m["SEB"],
            "Forgatás": m["forgatás"],
            "Erőlimit": m["erőbónusz_limit"],
            "FP": bool(m.get("puha", False)),
        })
    # One-handed grip of a kétkezes weapon (md/068_01_07): situational (lost hand), so not among the módok; the webapp uses it at Kéz (1)
    egykezes_módok = []
    if módok and módok[0]["Forgatás"] == "kétkezes":
        lev = bal.EGYKEZES_FORGATAS["kétkezes"]
        egykezes_módok = [{**m, "TÉ": m["TÉ"] + lev["TÉ"], "VÉ": m["VÉ"] + lev["VÉ"], "Átütés": min(m["Átütés"], lev["átütés_max"]),
                           "Forgatás": "kétkezes · 1 kézzel", "Erőlimit": min(m["Erőlimit"], lev["erőbónusz_limit_max"])} for m in módok]
    # súly (tényleges kategória: Idea / anyag / nyél eltolás után) és erő_követelmény fegyver-szintű: minden
    # mód ugyanazt kapja (md/064_02_06 "Fegyverek Erő követelménye" - Hátrány-1 Támadó dobásra,
    # ha a karakter Ereje nem éri el).
    súly, erő_követelmény = ((m := f.modok(ero=0)[0])["súly"], m["erő_követelmény"]) if módok else ("átlagos", 0)

    extra_ids = extra_id_lista(r)
    akadály = fv.get("akadály", 0)

    return {
        "név": r["név"],
        "kategória": r["kategória"],
        "megjegyzés": r.get("megjegyzés", ""),
        "fegyverhossz": fv["hossz"],
        "akadály": akadály,
        "súly": súly,  # könnyű/átlagos/nehéz/súlyos
        "övön_hordható": bool(bal.FEGYVERHOSSZ[fv["hossz"]].get("övön_hordható", False)),
        "ár": fegyver_ar(fv, f.idea_default),  # teljes gyári ár-szorzó (ár_alap × gyári anyag × gyári idea), md/068_01_05
        "ár_alap": ar_alap(fv),  # a fix felépítés alapára (osztály × fejdarab × hossz); a webapp chip ebből × hangolt anyag × idea
        "alapanyag": fv.get("alapanyag", "acél"),  # gyári anyag (fém-rész/penge): a felvett példány anyag-defaultja; fa/kő → nem-fém (anyag nem hangolható)
        "idea_default": f.idea_default,  # a standard példány kezdő-Ideája; a fenti harcértékek EZT MÁR tartalmazzák (Modell 2). A webapp a felvett példány idea-ját erről indítja.
        "erő_követelmény": erő_követelmény,
        "extrák": [{"id": eid, "név": _EXTRAK.get(eid, {}).get("név", eid)} for eid in extra_ids],
        **({"használat_követelmény": hk} if (hk := r.get("használat_követelmény")) else {}),
        "módok": módok,
        **({"egykezes_módok": egykezes_módok} if egykezes_módok else {}),
    }


def _pajzs_meret(w):
    return w["név"].split()[0].lower()   # "Nagy Pajzs" -> nagy


def felszereles_pont(w):
    """MAX(forgatás pont, súly pont), md/010_03_06. The only place of the rule: md, wiki and webapp read the result."""
    if w["kategória"] == "pajzs":
        return _FELSZERELES["pajzs_pont"][_pajzs_meret(w)]
    return max(_FELSZERELES["forgatás_pont"][w["módok"][0]["Forgatás"]], _FELSZERELES["súly_pont"][w["súly"]])


def build():
    """A `fegyverek.yaml` (WORK-paraméterek, a generátor modellen át) + `fegyverek_fixed.json`
    (Garott, hárítófegyverek, Kopják - már végleges módok[] JSON, nem megy át a modellen)
    mainstream fegyvereinek egyesített listája, kategóriánként ABC-rendben. A `md_fegyvertablak_sync.py` is ebből ír."""
    generalt = [_fegyver_json(r) for r in bal._load("fegyverek.yaml") if "kategória" in r]
    with open(bal.DATA_DIR / "fegyverek_fixed.json", encoding="utf-8") as fh:
        fixed = json.load(fh)
    # A fixed fegyverek (Garott, hárítók, Kopják) gyári Ideája 0 - egységes v2 séma (idea_default mindenütt).
    # A súly itt leíró (a kézzel írt SP / Sebesség már tartalmazza); az erő_követelmény ebből jön, hacsak a rekord nem adja meg (Közepes Pajzs).
    for r in fixed:
        r.setdefault("idea_default", 0)
        r.setdefault("erő_követelmény", bal.SULY[r["súly"]]["erő_követelmény"])
        # A fixed fegyverekre (Garott, hárítók, Kopják, Pajzsok) nincs fa/fém ár-modell (nem mennek
        # át a generátoron) - ár null, a webapp chip ilyenkor nem jelenít árat.
        r.setdefault("ár", None)
        r.setdefault("ár_alap", None)
        r.setdefault("alapanyag", "acél")
        # Forrás: sima id-lista (mint a fegyverek.yaml / tavfegyverek); a kimenet a generált fegyverekkel
        # egyező {id, név} forma (a webapp ezt olvassa).
        r["extrák"] = [{"id": eid, "név": _EXTRAK.get(eid, {}).get("név", eid)} for eid in r.get("extrák", [])]
    fegyverek = generalt + fixed
    for w in fegyverek:
        if w["kategória"] == "pajzs":   # md/010_03_07: the shields' Akadály lives in konstansok.yaml (the webapp reads it from there)
            w["akadály"] = _FO_K["akadály_állapot"][f"pajzs_{_pajzs_meret(w)}"]
        w.setdefault("felszerelés_pont", felszereles_pont(w))   # own value in fegyverek_fixed.json wins (Garott)
        if ero := w.pop("erő_követelmény"):   # md/064_02_06: one more usage requirement
            w["használat_követelmény"] = [*w.get("használat_követelmény", []), {
                "típus": "tulajdonság", "név": "erő", "érték": ero, "leírás": f"Erő {ero}", "hiány": bal._K["erő_hiány_hatás"]}]
    kategoriak = list(dict.fromkeys(w["kategória"] for w in fegyverek))
    return sorted(fegyverek, key=lambda w: (kategoriak.index(w["kategória"]), hu_sort_key(w["név"])))


def run():
    # A validátorok print()-je STDOUT-ra menne (elszennyezné a JSON-t) - ideiglenesen STDERR-re irányítjuk.
    _stdout = sys.stdout
    sys.stdout = sys.stderr
    try:
        ok = extrak_validator.run() and fegyverek_validator.run()
    finally:
        sys.stdout = _stdout
    if not ok:
        raise SystemExit("séma-hiba - javítsd a fentieket (lásd fenn), a JSON export nem futott.")

    adat = build()
    json.dump(adat, sys.stdout, ensure_ascii=False, indent=2)
    sys.stdout.write("\n")


if __name__ == "__main__":
    import extrak_validator, fegyverek_validator
    run()
