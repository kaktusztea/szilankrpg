#!/usr/bin/env python3
"""A data/sources/fegyverek/extrak.yaml validálása az extrak.schema.yaml alapján.

Az egységes effekt-modell (engine_spec.md §42) vokabulárját ellenőrzi:
  - rekord: kötelező/ismeretlen mezők, csoport enum, állapot enum (aktív/passzív), előjel enum (pozitív/negatív/semleges)
  - feltétel[]: minden elem {típus, ...} REFERENCIA, a típus a feltetel_tipus_enum-ból
  - hatás[]: mód a mod_enum-ból; cél string; entitás-cél ("prefix:érték") prefixe a cel_prefix_enum-ból;
    al-feltétel ("prefix:érték") prefixe az alfeltetel_prefix_enum-ból
  - táp: egész vagy null, és egyezik az md/068_01_03 `Táp:` sorával (az md kézzel szerkesztett, ne váljon el)

A vokabulár a SÉMÁBÓL jön - a szkriptben NINCS beégetett adat.

Futtatás:  python3 code/fegyvergenerator/extrak_validator.py     (0 = OK, 1 = hiba)
Bekötve:   a modell.py a tesztek ELŐTT lefuttatja.
"""
import pathlib
import re
import sys

import yaml

DATA = pathlib.Path(__file__).resolve().parent.parent.parent / "data" / "sources" / "fegyverek"
EXTRAK_MD = DATA.parents[2] / "md" / "068_01_03_fegyver_extrak.md"
MD_NINCS_TAP = object()   # md id, amit nem követ közvetlenül `Táp:` sor


def _load(nev):
    with open(DATA / nev, encoding="utf-8") as fh:
        return yaml.safe_load(fh)


def _prefix_ok(ertek, enum, cimke, hibak, prefix_kotelezo):
    """'prefix:érték' string prefix-ellenőrzés. Ha nincs ':' és nem kötelező a prefix → OK (csupasz érték)."""
    if ":" not in ertek:
        if prefix_kotelezo:
            hibak.append(f"{cimke}: hiányzó prefix ({ertek!r}) - várt egy: {sorted(enum)}")
        return
    prefix = ertek.split(":", 1)[0]
    if prefix not in enum:
        hibak.append(f"{cimke}: ismeretlen prefix {prefix!r} ({ertek!r}) - megengedett: {sorted(enum)}")


def md_tap():
    """id → táp az md kódblokkjaiból (`id: x` után közvetlenül `Táp: +4`); '-' → None (nem számít a SUM-ba).
    Az md összes `id:`-ja kulcs: ha nem követi közvetlenül `Táp:` sor, az érték a hiányzó jelölő (MD_NINCS_TAP)."""
    md = EXTRAK_MD.read_text(encoding="utf-8")
    ki = {m[1]: MD_NINCS_TAP for m in re.finditer(r"^id: (\S+)$", md, re.M)}
    ki.update({m[1]: (None if m[2] == "-" else int(m[2])) for m in re.finditer(r"^id: (\S+)\nTáp:\s+(\S+)", md, re.M)})
    return ki


def validate():
    s = _load("extrak.schema.yaml")
    csoport_enum = set(s["csoport_enum"])
    allapot_enum = set(s["allapot_enum"])
    elojel_enum = set(s["elojel_enum"])
    mod_enum = set(s["mod_enum"])
    feltetel_tipus = set(s["feltetel_tipus_enum"])
    cel_prefix = set(s["cel_prefix_enum"])
    alfeltetel_prefix = set(s["alfeltetel_prefix_enum"])
    alcel_prefix = set(s.get("alcel_prefix_enum", []))
    alcel_felszereles = set(s.get("alcel_felszereles_enum", []))
    with open(DATA.parent / "konstansok.yaml", encoding="utf-8") as fh:
        harcertek_celok = set(yaml.safe_load(fh).get("harcérték_célok", []))
    feltetel_ertek = s.get("feltetel_ertek_enum", {})   # típus -> megengedett értékek (csak fix készletűekre)
    kotelezo = {m for m, spec in s["rekord"].items() if spec.get("kötelező")}
    ismert = set(s["rekord"])

    doc = _load("extrak.yaml")
    hibak = []
    md_t = md_tap()
    if not isinstance(doc, dict) or not isinstance(doc.get("extrak"), list):
        return ["extrak.yaml: hiányzó vagy hibás top-level 'extrak' lista"]

    for e in doc["extrak"]:
        eid = e.get("id", "???") if isinstance(e, dict) else "???"
        c = f"[{eid}]"
        if not isinstance(e, dict):
            hibak.append(f"{c}: nem map ({e!r})")
            continue
        for k in e:
            if k not in ismert:
                hibak.append(f"{c}: ismeretlen mező {k!r}")
        for k in kotelezo:
            if k not in e:
                hibak.append(f"{c}: hiányzó kötelező mező {k!r}")
        if "csoport" in e and e["csoport"] not in csoport_enum:
            hibak.append(f"{c}.csoport: érvénytelen {e['csoport']!r} - megengedett: {sorted(csoport_enum)}")
        if "állapot" in e and e["állapot"] not in allapot_enum:
            hibak.append(f"{c}.állapot: érvénytelen {e['állapot']!r} - megengedett: {sorted(allapot_enum)}")
        if "előjel" in e and e["előjel"] not in elojel_enum:
            hibak.append(f"{c}.előjel: érvénytelen {e['előjel']!r} - megengedett: {sorted(elojel_enum)}")
        if "táp" in e:
            t = e["táp"]
            if t is not None and (isinstance(t, bool) or not isinstance(t, int)):
                hibak.append(f"{c}.táp: egész szám vagy null kell ({t!r})")
            elif eid not in md_t:
                hibak.append(f"{c}.táp: az id nincs az md-ben ({EXTRAK_MD.name})")
            elif md_t[eid] is MD_NINCS_TAP:
                hibak.append(f"{c}.táp: az md-ben az `id: {eid}` sort nem követi közvetlenül `Táp:` sor ({EXTRAK_MD.name})")
            elif md_t[eid] != t:
                hibak.append(f"{c}.táp: yaml {t!r} ≠ md {md_t[eid]!r} ({EXTRAK_MD.name})")

        for f in e.get("feltétel", []) or []:
            if not isinstance(f, dict) or "típus" not in f:
                hibak.append(f"{c}.feltétel: elem nem {{típus, ...}} REFERENCIA ({f!r})")
                continue
            if f["típus"] not in feltetel_tipus:
                hibak.append(f"{c}.feltétel.típus: érvénytelen {f['típus']!r} - megengedett: {sorted(feltetel_tipus)}")
            elif f["típus"] in feltetel_ertek and f.get("érték") not in feltetel_ertek[f["típus"]]:
                hibak.append(f"{c}.feltétel[{f['típus']}]: érvénytelen érték {f.get('érték')!r} - megengedett: {feltetel_ertek[f['típus']]}")

        for h in e.get("hatás", []) or []:
            if not isinstance(h, dict):
                hibak.append(f"{c}.hatás: elem nem map ({h!r})")
                continue
            if not isinstance(h.get("cél"), str):
                hibak.append(f"{c}.hatás.cél: kötelező string (kapott {h.get('cél')!r})")
            else:
                _prefix_ok(h["cél"], cel_prefix, f"{c}.hatás.cél", hibak, prefix_kotelezo=False)
            if h.get("mód") not in mod_enum:
                hibak.append(f"{c}.hatás.mód: érvénytelen {h.get('mód')!r} - megengedett: {sorted(mod_enum)}")
            if "alcél" in h:
                if not isinstance(h["alcél"], str):
                    hibak.append(f"{c}.hatás.alcél: string kell ({h['alcél']!r})")
                else:
                    _prefix_ok(h["alcél"], alcel_prefix, f"{c}.hatás.alcél", hibak, prefix_kotelezo=True)
                    pre, _, ert = h["alcél"].partition(":")
                    if pre == "felszerelés" and ert not in alcel_felszereles:
                        hibak.append(f"{c}.hatás.alcél: ismeretlen felszerelés-komponens {ert!r} - megengedett: {sorted(alcel_felszereles)}")
            # §42.4: harcérték-cél override a felszerelés-komponens bázisát cseréli - az alcél kötelező
            if h.get("mód") == "override" and h.get("cél") in harcertek_celok and not h.get("alcél"):
                hibak.append(f"{c}.hatás: {h.get('cél')} override alcél nélkül - adj meg 'felszerelés:<komponens>' alcélt")
            if "feltétel" in h:
                if not isinstance(h["feltétel"], str):
                    hibak.append(f"{c}.hatás.feltétel: string kell ({h['feltétel']!r})")
                else:
                    _prefix_ok(h["feltétel"], alfeltetel_prefix, f"{c}.hatás.feltétel", hibak, prefix_kotelezo=True)
                    pre, _, ert = h["feltétel"].partition(":")
                    if pre == "cél_pajzs" and ert not in s["cel_pajzs_enum"]:
                        hibak.append(f"{c}.hatás.feltétel: ismeretlen pajzsméret {ert!r} - megengedett: {s['cel_pajzs_enum']}")
    yaml_ids = {e.get("id") for e in doc["extrak"] if isinstance(e, dict)}
    for mid in md_t.keys() - yaml_ids:
        hibak.append(f"[{mid}]: az md-ben szerepel ({EXTRAK_MD.name}), az extrak.yaml-ban nincs")
    return hibak


def run():
    hibak = validate()
    if hibak:
        print(f"❌ extrak.yaml VALIDÁCIÓ: {len(hibak)} hiba")
        for h in hibak:
            print("   -", h)
        return False
    print("✅ extrak.yaml VALIDÁCIÓ: OK (megfelel az egységes effekt-modellnek, §42)")
    return True


if __name__ == "__main__":
    sys.exit(0 if run() else 1)
