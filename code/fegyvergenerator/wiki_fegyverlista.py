#!/usr/bin/env python3
"""Teljes mainstream közelharci fegyverlista generálása a v2 (mátrix) modellel.

Az éles 068_0x fegyvertáblák mainstream közelharci fegyvereit képezi le a
fegyvergenerátor paramétereire, és markdown táblát emittál (Erő=0 bázisértékek,
mint a v2 'Konkrét fegyverek' szekció).

Leképezés: pengehossz→fegyverhossz (0→0/1, 0.5→2, 1→3, 1.5→5, 2→7, 3/4→9, 5→12),
sebzés módja→Aktor (S→pengehegy, V-egyenes→vágóél-egyenes, V-íves→vágóél-íves, Z→botvég/buzogányfej),
súly az Erő-követelményből. Kihagyva: hárítófegyverek, puszta kéz, exotikus-speciális, pajzs, távharc.

Futtatás:  python3 code/fegyvergenerator/wiki_fegyverlista.py > STUDY.fegyvergenerator_v2_fegyverlista.md

─────────────────────────────────────────────────────────────────────────────
Eredet: szilank.wiki/STUDY.fegyvergenerator_v2_fegyverlista.gen.py - migrálva 2026-09-10.
A migrációnál a `STUDY.` prefixes fájlnév miatti importlib-hack helyére sima
import került (a modulnév most már valid Python azonosító).

FIGYELEM: tervezői eszköz, nem a data pipeline része. A kimenetét NE írd rá
automatikusan az éles `md/068_0x_*.md` fegyvertáblákra - azok kézzel hangoltak.
─────────────────────────────────────────────────────────────────────────────
"""
import datetime
import json

import modell as bal
import json_export
from parameterek import P

F = bal.Fegyver
FEGYVERHOSSZ = bal.FEGYVERHOSSZ

# (kategória, megjelenített név, Fegyver, megjegyzés)
# WORK paraméterek: data/sources/fegyverek/fegyverek.yaml (a `kategória` mezővel bíró rekordok)
_EXTRAK = {m["id"]: m for m in bal._load("extrak.yaml")["extrak"]}


def _extra_cimke(mid):
    return _EXTRAK.get(mid, {}).get("név", mid)


def _megj(r):
    """Megj. cella: KIZÁRÓLAG a szabad szöveges megjegyzés (az extrák a külön 'Extrák' oszlopban)."""
    return r.get("megjegyzés", "")


def _extrak(r):
    """Extrák cella: az extrák NEVE, ';' jellel elválasztva.

    Saját (fegyverek.yaml) + PARAMÉTERBŐL SZÁRMAZTATOTT (json_export.extra_id_lista) + ÖRÖKÖLT: fegyverhossz-kategória (Beszorítható, övön hordható),
    szálfegyver-nyélanyag (pl. fanyelű → Fegyvertörés könnyebb), hajlékony (pajzs-megkerülés, fegyvertörés-immun),
    láncos (pajzs VÉ felezés). Plusz az akadály mező szöveges jelölése (NEM extrak.yaml-id, nincs harcérték-hatása)
    és a fegyverhossz-ból levezetett Felszerelés pont (l. Felsz.pont oszlop is - itt csak akkor jelenik meg, ha nem 0).
    """
    fv = r["fegyver"]
    ids = json_export.extra_id_lista(r)   # saját + örökölt + paraméterből származtatott, az extrak_kivétel nélkül
    cimkek = [_extra_cimke(mid) for mid in ids]
    felszerelés_pont = bal.FORGATAS_PONT[bal.forgatas(fv)]
    if felszerelés_pont:
        cimkek.append(f"Felszerelés: {felszerelés_pont}")
    akadaly = fv.get("akadály", 0)
    if akadaly:
        cimkek.append(f"Akadály: {akadaly}")
    if bal.FEGYVERHOSSZ[fv["hossz"]].get("övön_hordható"):
        cimkek.append("Övön hordható")
    return "; ".join(cimkek)


def _sum(r):
    """SUM cella: a fegyver összes extrájának (saját + örökölt + paraméterből) tápja; a null táp (felkészítés) nem számít."""
    return sum(_EXTRAK[mid].get("táp") or 0 for mid in json_export.extra_id_lista(r))


W = [(r["kategória"], r["név"], F(név=r["név"], **r["fegyver"]), _megj(r), _extrak(r), _sum(r))
     for r in bal._load("fegyverek.yaml") if "kategória" in r]


# A SUM oszlop csak ebben a fejlesztői listában van (az éles md-táblákban nincs): az Extrák után.
FEJLEC = list(P["fegyvertábla"]["fejléc"])
FEJLEC.insert(FEJLEC.index("Extrák") + 1, "SUM")
JOBBRA_OSZLOPNEVEK = set(P["fegyvertábla"]["jobbra_oszlopok"]) | {"SUM"}  # numerikus oszlopok (jobbra igazítva)
JOBBRA = {FEJLEC.index(nev) for nev in JOBBRA_OSZLOPNEVEK}  # index-halmaz - NÉVBŐL, nem kézzel számolva


def sorok_kategoriankent():
    out = {}
    for kat, nev, f, megj, extrak, sum_ in W:
        rows = out.setdefault(kat, [])
        for i, m in enumerate(f.modok(ero=0)):
            n = nev if i == 0 else ""
            mm = megj if i == 0 else ""
            ex = extrak if i == 0 else ""
            sm = f"{sum_:+d}" if i == 0 else ""
            rows.append([n, m["aktor"], (m["tipus"] + " · FP" if m.get("puha") else m["tipus"]), m["sebzestipus"],
                         str(m["TE"]), str(m["VE"]),
                         f"{m['SP']:+d}", str(m["erőbónusz_limit"]), str(m["AT"]), str(m["SEB"]), m["forgatás"],
                         str(f.hossz), str(m.get("felszerelés_pont", 0)), ex, sm, mm])
    return out


def fix_sorok():
    """A fegyverek_fixed.json (Garott, hárítók, Kopják, pajzsok) sorai: kézi módok, NINCS öröklés - csak a felsorolt extrák."""
    with open(bal.DATA_DIR / "fegyverek_fixed.json", encoding="utf-8") as fh:
        fixed = json.load(fh)
    rows = []
    for r in fixed:
        ids = r.get("extrák", [])
        for i, m in enumerate(r["módok"]):
            első = i == 0
            rows.append([r["név"] if első else "", m["aktor"], m["jelleg"] + (" · FP" if m.get("FP") else ""), m["sebzéstípus"],
                         str(m["TÉ"]), str(m["VÉ"]), f"{m['SP']:+d}", str(m["Erőlimit"]), str(m["Átütés"]),
                         "-" if m["Sebesség"] is None else str(m["Sebesség"]), m["Forgatás"],
                         str(r["fegyverhossz"]), str(bal.FORGATAS_PONT[m["Forgatás"]]),
                         "; ".join(_extra_cimke(e) for e in ids) if első else "",
                         f"{sum(_EXTRAK[e].get('táp') or 0 for e in ids):+d}" if első else "",
                         r.get("megjegyzés", "") if első else ""])
    return rows


def emit_tabla(rows):
    # A numerikus (jobbra igazított) oszlopok NEMÜRES, nem '-' adatcelláit `code` formázza
    # (pl. `3`, `+4`). A fejlécre NEM vonatkozik.
    rows = [[(f"`{val}`" if c in JOBBRA and val not in ("", "-") else val)
             for c, val in enumerate(r)] for r in rows]
    w = [len(h) for h in FEJLEC]
    for r in rows:
        for c, val in enumerate(r):
            w[c] = max(w[c], len(val))
    cell = lambda val, c: (val.rjust(w[c]) if c in JOBBRA else val.ljust(w[c]))
    sep = lambda c: (("-" * (w[c] - 1) + ":") if c in JOBBRA else "-" * w[c])
    print("| " + " | ".join(cell(FEJLEC[c], c) for c in range(len(FEJLEC))) + " |")
    print("| " + " | ".join(sep(c) for c in range(len(FEJLEC))) + " |")
    for r in rows:
        print("| " + " | ".join(cell(r[c], c) for c in range(len(FEJLEC))) + " |")


GEN_CMD = P["wiki_fegyverlista"]["gen_cmd"]

INTRO = """> ⚠️ **AUTOMATIKUSAN GENERÁLT OLDAL - kézzel NE szerkeszd.**
>
> Generálva: `{datum}` · Forrás: `data/sources/fegyverek/*.yaml`

Előállító parancs (`szilank.code` repóból):

```
{cmd}
```

# Fegyvergenerátor → v2 mainstream fegyverlista

Az éles `068_0x` közelharci fegyvertáblák **mainstream** fegyverei a jelenlegi (v2) generátorral
leszármaztatva, **harcmodoronként külön táblázatban** (mint az éles doksiban).
Forrás/terv: [STUDY.fegyvergenerator_v2](STUDY.fegyvergenerator_v2).

- **Generátor:** `szilank.code/code/fegyvergenerator/wiki_fegyverlista.py` (a `modell.py` modellt használja) → a táblák **reprodukálhatók**.
- **Értékek:** Erő=0 bázis (a játékban az Erőbónusz hozzáadódik az SP-hez). A sebzésjelleg×páncél módosító NEM ezekben van, hanem harc közben a páncél fajtájától függ.
- **Nem cél a régi éles fegyvertábla reprodukálása** → a generátor a mérvadó.

## Hogyan olvasd

- **Harcmodoronként külön tábla:** Közelharci, Kardvívó, Lándzsavívó, Romboló, Ostorharc.
- **Több mód:** a többféle sebzésű fegyverek (pl. kard `V/S`) több sorban szerepelnek, Aktoronként.
- **Sebzésjelleg / Sebzéstípus:** a `Sebzésjelleg` a sebzés jellege (szúró / vágó / zúzó); a `Sebzéstípus` a rang: `elsődleges` = alap sebzésmód (nincs büntetés), `másodlagos` = bejelentés után `Hátrány-1 Sebzésdobásra` (lehet több is). Az `alkalmatlan` nincs a táblában (KM: `Hátrány-2`). Éles: `064_02_05`.
- **· FP** (a `Sebzésjelleg` mellett): puha ütőfelület (pl. ököl) - FP-sebzést okoz ÉP helyett. SFÉ az FP-t is csökkenti; a sebzésből minden 5. pont ÉP, a többi FP.
- **Hossz** = Fegyverhossz kategória. **Sebesség** = magasabb = lassabb.
- **Felsz.pont** = Felszerelés pont ([md/010_03_06](https://github.com/kaktusztea/szilankrpg/blob/master/md/010_03_06_felszereles.md)): itt a fegyver forgatás-kategóriájából levezetett HOSSZ-ág (`0` egykezes, `1` másfélkezes, `2` kétkezes). A hatályos szabály VAGY-VAGY: a fegyver végső Felszerelés-pontja `MAX(hossz_pont, súly_pont)` (súly: nehéz→1, súlyos→2). A **Felszerelés keret** (`2 + Erő`) túllépése Hátrányt ad a Fizikai Tulajdonság-/Képzettségpróbákra (NEM harckeret/TÉ - az a modell kivezetve).
- **Erőlimit** = Erőbónusz limit: a sebzésbe (SP) fordítható Erő felső plafonja; `99` = nincs plafon (egyedi per-fegyver érték, `064_02_06`).
- **Extrák** (külön oszlop, `extrak.yaml`): a bázisra jövő, feltételhez kötött hatások NEVE, `;` jellel elválasztva (saját + a fegyverhossz-kategória örökölt). A tábla a **felkészítetlen** bázist mutatja; ezek szituációsan jönnek rá.
- **SUM** = a fegyver extráinak összesített tápja (`extrak.yaml` → `táp`, minden extra: saját + örökölt + paraméterből). Balansz-mutató, a cél 0 közeli; a Különleges felkészítés nem számít bele. Csak ebben a listában szerepel, az éles táblákban nem.
- **Megj.**: szabad szöveges mechanika-jegyzet (a strukturált hatások az Extrák oszlopban vannak).

## Scope

Tartalmazza: közelharci (tőr-osztály), kardvívó, lándzsavívó, romboló, ostorharc mainstream fegyverek.
Kihagyva a generált táblákból (más alrendszer / egyedi mechanika): hárítófegyverek, Garott, Kopja (lovas), pajzsok, hajító- és lőfegyverek.
A hárítók, a Garott, a Kopják és a pajzsok a lap végén, a **Fix fegyverek** táblában szerepelnek (`fegyverek_fixed.json`, kézzel írt értékek).

---"""


def emit_intro():
    print(INTRO.format(datum=datetime.date.today().isoformat(), cmd=GEN_CMD))


emit_intro()
for kat, rows in sorok_kategoriankent().items():
    print(f"\n### {kat.capitalize()}\n")
    emit_tabla(rows)

print("\n### Fix fegyverek\n")
print("Kézzel írt értékek (`data/sources/fegyverek/fegyverek_fixed.json`), nem a generátor modellből. "
      "Nincs öröklés: csak a felsorolt extrák hatnak, a SUM is csak ezekből számol.\n")
emit_tabla(fix_sorok())
