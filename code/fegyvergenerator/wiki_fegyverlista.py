#!/usr/bin/env python3
"""Fejlesztői fegyverlista a wikibe: ugyanazok a code blockok, mint az éles md/068_0x fejezetekben, plusz Táp SUM sor.

Az adat és a megjelenítés közös az élessel (`json_export.build()` + `md_fegyvertablak_sync.blokk()`),
ezért a kettő nem csúszhat el egymástól. A Táp SUM = a fegyver extráinak összesített tápja (extrak.yaml).

Futtatás:  python3 code/fegyvergenerator/wiki_fegyverlista.py > STUDY.fegyvergenerator_v2_fegyverlista.md
"""
import datetime
import json

import json_export
import modell as bal
from md_fegyvertablak_sync import blokk
from parameterek import P

INTRO = """> ⚠️ **AUTOMATIKUSAN GENERÁLT OLDAL - kézzel NE szerkeszd.**
>
> Generálva: `{datum}` · Forrás: `data/sources/fegyverek/*.yaml`, `fegyverek_fixed.json`

Előállító parancs (`szilank.code` repóból):

```
{cmd}
```

# Fegyvergenerátor → v2 mainstream fegyverlista

Az éles `068_0x` fegyver-fejezetek és a pajzsok statisztikái egy helyen, fegyverenként egy `Táp SUM` sorral kiegészítve.
Az értékek ugyanabból a forrásból és ugyanazzal a kóddal készülnek, mint az élesben.
Forrás/terv: [STUDY.fegyvergenerator_v2](STUDY.fegyvergenerator_v2).

## Hogyan olvasd

- **Táp SUM** = a fegyver extráinak összesített tápja (`extrak.yaml` → `táp`, minden extra: saját + örökölt + paraméterből). Balansz-mutató, a cél 0 közeli; a Különleges felkészítés nem számít bele. Csak ebben a listában szerepel, az éles fejezetekben nem.
- **Értékek:** Erő=0 bázis (a játékban az Erőbónusz hozzáadódik az SP-hez). A sebzésjelleg×páncél módosító NEM ezekben van, hanem harc közben a páncél fajtájától függ.
- **Több aktor:** a harcértékek az aktor alatt szerepelnek; az `(1 kézzel)` a másfélkezes fegyver egykezes fogása.
- **Sebzéstípus:** `elsődleges` = alap sebzésmód (nincs büntetés), `másodlagos` = bejelentés után `Hátrány-1 Sebzésdobásra` (lehet több is). Az `alkalmatlan` nincs a listában (KM: `Hátrány-2`). Éles: `064_02_05`.
- **· FP** (a `Sebzésjelleg` mellett): puha ütőfelület (pl. ököl) - FP-sebzést okoz ÉP helyett. SFÉ az FP-t is csökkenti; a sebzésből minden 5. pont ÉP, a többi FP.
- **Hossz** = Fegyverhossz kategória. **Sebesség** = magasabb = lassabb.
- **Felszerelés pont** = `MAX(forgatás pont, súly pont)`, l. [md/010_03_06](https://github.com/kaktusztea/szilankrpg/blob/master/md/010_03_06_felszereles.md).
- **Erőlimit** = Erőbónusz limit: a sebzésbe (SP) fordítható Erő felső plafonja; `99` = nincs plafon (`064_02_06`).
- **Súly** = a tényleges súlykategória (Idea, anyag és nyél eltolása után); ebből jön a **Min Erő** (`064_02_06`: ha nincs meg, `Hátrány-1` a Támadó dobásra).
- **Extrák** (`extrak.yaml`): a bázisra jövő, feltételhez kötött hatások neve. A lista a **felkészítetlen** bázist mutatja; ezek szituációsan jönnek rá.

A hajító- és lőfegyverek nincsenek benne.

---"""


def fegyver_sum(w):
    """Sum of the weapon's extra táp values; null táp (Különleges felkészítés) counts as 0."""
    return sum(json_export._EXTRAK[e["id"]].get("táp") or 0 for e in w["extrák"])


def emit(cim, fegyverek):
    print(f"\n### {cim}\n")
    print("\n\n".join(f"```\n{blokk(w, fegyver_sum(w))}\n```" for w in fegyverek))


def main():
    fix_nevek = {r["név"] for r in json.loads((bal.DATA_DIR / "fegyverek_fixed.json").read_text(encoding="utf-8"))}
    generalt, fix = {}, []
    for w in json_export.build():
        (fix if w["név"] in fix_nevek else generalt.setdefault(w["kategória"], [])).append(w)

    print(INTRO.format(datum=datetime.date.today().isoformat(), cmd=P["wiki_fegyverlista"]["gen_cmd"]))
    for kategoria, fegyverek in generalt.items():
        emit(kategoria.capitalize(), fegyverek)
    print("\n---\n\nA lenti fegyverek értékei kézzel írtak (`data/sources/fegyverek/fegyverek_fixed.json`), nem a generátor modelljéből "
          "jönnek. Nincs öröklés: csak a felsorolt extrák hatnak, a Táp SUM is csak ezekből számol.")
    emit("Fix fegyverek", fix)


if __name__ == "__main__":
    main()
