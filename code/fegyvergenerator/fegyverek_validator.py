#!/usr/bin/env python3
"""A data/sources/fegyverek/fegyverek.yaml validálása a fegyverek.schema.yaml alapján.

Ellenőriz:
  - kötelező mezők megléte, ismeretlen mezők tiltása (top-level ÉS a `fegyver` blokk)
  - típusok (str/int/bool/list/map)
  - fix enumok (kategória, pengés, súly_delta_cél, …)
  - katalógus-alapú kereszthivatkozások: aktor/súly/idea/alapanyag/fejdarab/hossz a
    konstansok.yaml-ból, modosito-id-k a extrak.yaml-ból
  - elvart: az aktorok érvényesek és [TÉ, VÉ] két egész
  - fegyverek_fixed.json: a `súly` ismert kategória, az `extrák` id-k léteznek az extrak.yaml-ban (a fixed fegyver nem örököl, csak ezek hatnak)
  - `használat_követelmény` (mindkét forrásban): mezők, ismert harci helyzet, fortély / képzettség név + érték
    (a fortély / képzettség id létezését a data/gen/hivatkozas.py nézi)

A szabályok a sémából és a katalógusokból jönnek - a szkriptben NINCS beégetett adat.

Futtatás:  python3 code/fegyvergenerator/fegyverek_validator.py     (0 = OK, 1 = hiba)
Bekötve:   a modell.py a tesztek ELŐTT lefuttatja.
"""
import json
import pathlib
import sys

import yaml

DATA = pathlib.Path(__file__).resolve().parent.parent.parent / "data" / "sources" / "fegyverek"


def _load(nev):
    with open(DATA / nev, encoding="utf-8") as fh:
        return yaml.safe_load(fh)


def _forras_ertekek():
    """A katalógus-alapú enumok ÉLŐ értékei (konstansok.yaml / extrak.yaml)."""
    k = _load("konstansok.yaml")
    return {
        "fegyverhossz": {int(x) for x in k["fegyverhossz"]},
        "aktor":        set(k["aktor"]),
        "súly":         set(k["súly"]),
        "idea":         {int(x) for x in k["idea"]},
        "alapanyag":    set(k["alapanyag"]),
        "fejdarab":     {int(x) for x in k["fejdarab"]},
        "szálfegyver_nyélanyag": set(k["szálfegyver_nyélanyag"]),
        "extrak":    {m["id"] for m in _load("extrak.yaml")["extrak"]},
        "harci_helyzet": {h["id"] for h in _load("../harci_helyzetek.yaml")["harci_helyzetek"]},
        "státusz":   {x["id"] for x in _load("../statuszok.yaml")["státuszok"]},
    }


_TIPUS = {
    "str":  lambda v: isinstance(v, str),
    "int":  lambda v: isinstance(v, int) and not isinstance(v, bool),
    "bool": lambda v: isinstance(v, bool),
    "list": lambda v: isinstance(v, list),
    "map":  lambda v: isinstance(v, dict),
}


def _mezo(cimke, ertek, spec, forras, hibak):
    t = spec.get("típus")
    if t and not _TIPUS[t](ertek):
        hibak.append(f"{cimke}: típushiba - várt {t}, kapott {type(ertek).__name__} ({ertek!r})")
        return
    if "enum" in spec and ertek not in spec["enum"]:
        hibak.append(f"{cimke}: érvénytelen érték {ertek!r} - megengedett: {spec['enum']}")
    if "forrás" in spec and ertek not in forras[spec["forrás"]]:
        hibak.append(f"{cimke}: ismeretlen {spec['forrás']} {ertek!r} (nincs a katalógusban)")
    if "elem_forrás" in spec and isinstance(ertek, list):
        for e in ertek:
            if e not in forras[spec["elem_forrás"]]:
                hibak.append(f"{cimke}: ismeretlen {spec['elem_forrás']} elem {e!r}")
    if "min" in spec and isinstance(ertek, list) and len(ertek) < spec["min"]:
        hibak.append(f"{cimke}: legalább {spec['min']} elem kell (kapott {len(ertek)})")


def _blokk(cimke, rekord, semak, forras, hibak):
    if not isinstance(rekord, dict):
        hibak.append(f"{cimke}: nem map ({rekord!r})")
        return
    for kulcs in rekord:
        if kulcs not in semak:
            hibak.append(f"{cimke}: ismeretlen mező {kulcs!r}")
    for mezo, spec in semak.items():
        if mezo in rekord:
            _mezo(f"{cimke}.{mezo}", rekord[mezo], spec, forras, hibak)
        elif spec.get("kötelező"):
            hibak.append(f"{cimke}: hiányzó kötelező mező {mezo!r}")


def _hasznalat(cimke, rekord, schema, forras, hibak):
    lista = rekord.get("használat_követelmény", [])
    if not isinstance(lista, list):
        hibak.append(f"{cimke}.használat_követelmény: nem lista ({lista!r})")
        return
    for i, k in enumerate(lista):
        c = f"{cimke}.használat_követelmény[{i}]"
        _blokk(c, k, schema["használat_követelmény"], forras, hibak)
        if not isinstance(k, dict):
            continue
        hiany = k.get("hiány")
        if isinstance(hiany, list) and hiany:
            for h in hiany:
                _blokk(f"{c}.hiány", h, schema["használat_hiány_hatás"], forras, hibak)
                if not isinstance(h, dict):
                    continue
                mod, e = h.get("mód"), h.get("érték")
                if (mod == "hátrány") != (h.get("cél") == "té_dobás"):
                    hibak.append(f"{c}.hiány: a hátrány és a té_dobás csak együtt használható: {h!r}")
                elif mod != "hátrány" and rekord.get("kategória") != "pajzs" and not (h.get("cél") == "VÉ" and str(rekord.get("név")).startswith("Hárító: ")):
                    hibak.append(f"{c}.hiány: TÉ / VÉ levonás csak pajzsnál, VÉ hárítófegyvernél van bekötve: {h!r}")
                if not (e in (-1, -2) if mod == "hátrány" else _TIPUS["int"](e) if mod == "flat" else isinstance(e, (int, float)) and 0 <= e <= 1):
                    hibak.append(f"{c}.hiány: rossz érték {h!r}")
        elif hiany != "tiltás":
            hibak.append(f"{c}.hiány: \"tiltás\" vagy nem üres hatás-lista kell, kapott {hiany!r}")
        ertek = k.get("érték")
        if k.get("típus") == "harci_helyzet":
            if not isinstance(ertek, list) or not ertek:
                hibak.append(f"{c}.érték: harci helyzet id-k nem üres listája kell, kapott {ertek!r}")
            else:
                hibak += [f"{c}.érték: ismeretlen harci helyzet {h!r}" for h in ertek if h not in forras["harci_helyzet"]]
        elif k.get("típus") == "státusz":
            if k.get("név") not in forras["státusz"]:
                hibak.append(f"{c}.név: ismeretlen státusz {k.get('név')!r}")
        elif k.get("típus") == "kéz":
            if ertek != "gyengébb":
                hibak.append(f"{c}.érték: csak \"gyengébb\" lehet, kapott {ertek!r}")
        elif k.get("típus") in ("fortély", "képzettség") and not (k.get("név") and _TIPUS["int"](ertek)):
            hibak.append(f"{c}: {k['típus']} követelményhez `név` és egész `érték` kell")


def validate():
    schema = _load("fegyverek.schema.yaml")
    rekord_sema, fegyver_sema, teszt_sema = schema["rekord"], schema["fegyver"], schema["teszt"]
    forras = _forras_ertekek()
    recs = _load("fegyverek.yaml")
    hibak = []
    if not isinstance(recs, list):
        return ["fegyverek.yaml: a gyökér nem lista"]
    for r in recs:
        nev = r.get("név", "???") if isinstance(r, dict) else "???"
        cimke = f"[{nev}]"
        _blokk(cimke, r, rekord_sema, forras, hibak)
        if isinstance(r, dict):
            _hasznalat(cimke, r, schema, forras, hibak)
            if isinstance(r.get("fegyver"), dict):
                _blokk(f"{cimke}.fegyver", r["fegyver"], fegyver_sema, forras, hibak)
            teszt = r.get("teszt")
            if isinstance(teszt, dict):
                _blokk(f"{cimke}.teszt", teszt, teszt_sema, forras, hibak)
                # elvart / elvart_1kez_kétkezes mélyebb ellenőrzés: aktor érvényes + [TÉ, VÉ] két egész
                for mezo in ("elvart", "elvart_1kez_kétkezes"):
                    if isinstance(teszt.get(mezo), dict):
                        for aktor, val in teszt[mezo].items():
                            if aktor not in forras["aktor"]:
                                hibak.append(f"{cimke}.teszt.{mezo}: ismeretlen aktor {aktor!r}")
                            if not (isinstance(val, list) and len(val) == 2
                                    and all(isinstance(x, int) and not isinstance(x, bool) for x in val)):
                                hibak.append(f"{cimke}.teszt.{mezo}[{aktor}]: [TÉ, VÉ] két egész kell, kapott {val!r}")
    with open(DATA / "fegyverek_fixed.json", encoding="utf-8") as fh:
        for r in json.load(fh):
            _hasznalat(f"[{r.get('név', '???')}] (fegyverek_fixed.json)", r, schema, forras, hibak)
            if r.get("súly") not in forras["súly"]:
                hibak.append(f"[{r.get('név', '???')}] (fegyverek_fixed.json): hiányzó vagy ismeretlen súly {r.get('súly')!r}")
            for eid in r.get("extrák", []):
                if eid not in forras["extrak"]:
                    hibak.append(f"[{r.get('név', '???')}] (fegyverek_fixed.json): ismeretlen extra {eid!r} (nincs az extrak.yaml-ban)")
    return hibak


def run():
    hibak = validate()
    if hibak:
        print(f"❌ fegyverek.yaml VALIDÁCIÓ: {len(hibak)} hiba")
        for h in hibak:
            print("   -", h)
        return False
    print("✅ fegyverek.yaml VALIDÁCIÓ: OK (minden rekord megfelel a sémának)")
    return True


if __name__ == "__main__":
    sys.exit(0 if run() else 1)
