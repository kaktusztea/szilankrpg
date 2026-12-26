# Harcszimuláció Spec - AI tesztharc futtatáshoz

> **Cél**: egyetlen önhordó dokumentum, amiből egy AI **külső forrás olvasása nélkül**
> futtatható, hiteles közelharci szimulátort tud írni a Szilánk RPG szabályaihoz.
> Minden numerikus érték inline, minden döntési pont egyértelműsítve.
>
> **NEM cél**: a webapp UI-jának, a távharcnak, a mágiának, a manőverek ellenpróbáinak
> és az alakzatharcnak a modellezése. Ezek a §14 "Kívül eső hatókör" alatt fel vannak sorolva.

**Verzió**: 2026-09-27 · Forrásállapot: `konstansok.yaml` version + `golden.test.ts` (15 unit teszt zöld)

**Viszony az engine_spec-hez** (2026-12-11): a motor-szabályok kanonikus forrása az [engine_spec.md](engine_spec.md) (a webapp és a headless sim ezt valósítja meg). Ez a dokumentum a Python balansz-eszközök (`code/fegyvergenerator/`, `code/balance/`) önhordó harc-spec-je: a §3-§9 szabály-kivonat, a §11-§17 (referencia statblokkok, célválasztás, ambiguitás-regiszter, önteszt, következetlenségek) csak itt él. **Átfedés vagy eltérés esetén az engine_spec a mérvadó**; az eltérést itt kell javítani (vagy a §16-ban jelezni). A fejezetek elején a megfelelő engine_spec szekció.

---

## §0 Használati szerződés

Egy szimulátornak ezt a 6 lépést kell megvalósítania, ebben a sorrendben:

1. **Statblokk felépítése** (§2) - minden harcosra egyszer, harc előtt. Statikus.
2. **Kör eleji regeneráció** (§6.1)
3. **Kezdeményezés** (§6.2)
4. **Akciók feloldása sorrendben** (§6.3–§6.5)
5. **Kör végi állapotellenőrzés** (§6.6)
6. **Terminálási feltétel** (§6.7)

### Kötelező tervezési szabályok

| Szabály | Miért |
|---|---|
| A `VÉ` csökkenés **egy számláló** (`vé_csökkenés`): a találat `VÉ:-3`-ja is ideiglenes, ugyanúgy regenerálódik | KM pontosítás 2026-12-03 (§5.4); az `S2`-`S4` kategória nem okoz VÉ csökkenést (csak `TÉ` levonást, §5.5) |
| A `Fegyverelőny/Fegyverhátrány` **páronkénti** állapot, nem harcosonkénti | 1:N felállásban minden támadó–védő párra külön kell számolni (§5.2) |
| A `TÉ` levonás a sebesülésből **minden támadásra újraszámolandó** | A kategóriaváltás körön belül is megtörténhet |
| Minden dobás `k20`, kivéve a manőver ellenpróbát (`k10`) és a tulajdonságpróbát (`k6`) | §4 |

---

## §1 Adatforrások (single source of truth)

Ha a specben szereplő szám és a data layer ütközik, **a data layer nyer** - és a spec hibás, jelezd.

| Tartalom | Fájl |
|---|---|
| Konstansok (harcérték alap, MF bónusz, MGT táblák, FT enyhítés) | `data/tables/konstansok.json` |
| Fegyverek (83 db) | `archive/data_fegyverek_v1/fegyverek.json` (kivezetett v1) |
| Pajzsok | `data/tables/pajzsok.json` |
| Harcmodor szint → TÉ/VÉ/CÉ bónusz | `data/tables/harcmodor_kepzettsegek_bonuszok.json` |
| Taktikák (19 db) | `data/tables/taktikak.json` |
| Harci helyzetek (40 db) | `data/tables/harci_helyzetek.json` |
| Státuszok (19 db, 50 fok) | `data/tables/statuszok.json` |
| Fortélyok (177 db) | `data/tables/fortelyok.json` |
| Kalkulációs szabályok (53) | `data/rules.json` |
| Referencia karakter | `data/karakter/test_karakter2.json` |
| Hitelesített golden értékek | `web/karakter/src/__tests__/golden.test.ts` |

### Szabálykönyv fejezetek (ha egy éles szöveg kell)

| Téma | md fájl |
|---|---|
| Kör felépítése, akciók | `md/063_01_harci_kor.md` |
| Kezdeményezés | `md/064_02_01_kezdemenyezes.md` |
| Támadó dobás | `md/064_02_02_tamado_dobas.md` |
| VÉ csökkentés | `md/064_02_03_vedo_ertek_csokkentese.md` |
| Találat, túldobás | `md/064_02_04_talalat.md` |
| Sebzés jelleg/típus, Átütés | `md/064_02_05_fegyver_sebzes_jellege_tipusa.md` |
| Sebzésdobás | `md/064_02_07_sebzes.md` |
| Sebződés hatása | `md/064_02_08_sebzodes_hatasa.md` |
| VÉ regeneráció | `md/064_02_09_ve_regeneralodas.md` |
| Sebesülés, S1–S4, haldoklás | `md/061_03_sebesules.md` |
| Fájdalomtűrés TÉ levonás | `md/061_04_fajdalomtures_sebesuleskor.md` |
| FP | `md/061_02_faradtsag_pont.md` |
| Fegyverméret helyzetek | `md/065_01_04_fegyver_harci_helyzetek.md` |
| Taktikák | `md/065_02_harci_taktikak.md` |
| Teljes példaharc | `md/064_03_peldaharc.md` |

---

## §2 Harcos statblokk

A szimulátor bemenete. A `származtatott` blokk a §3 formuláiból jön, egyszer, harc előtt.

```yaml
harcos:
  # --- azonosítás ---
  név: string
  oldal: int                    # csapat index; azonos oldal nem támadja egymást

  # --- karakterlap bemenetek ---
  tsz: int
  tulajdonságok: { erő, edzettség, ügyesség, gyorsaság, intelligencia, emlékezet, önuralom, érzékenység }
  HM_TÉ: int
  HM_VÉ: int
  képzettségek: { <név>: szint }          # ebből kell: harcmodorok + Fájdalomtűrés + Akrobatika
  fortélyok: [{ név, fok, spec_elem }]   # szimulátor-statblokk (nem a webapp karakter-sémája, az: {id, elem, fok})

  # --- felszerelés ---
  fegyver:                                # az AKTÍV fegyver (fegyverek_v2.json egy sora)
    { Fegyver, TÉ, VÉ, SP, Sebesség, "Sebzés módja", Fegyverhossz,
      "Erőbónusz limit", Átütés, Íves, Kategória }
    # v2: a fegyver módok[] listát tartalmaz (aktor/jelleg/sebzéstípus S-V-Z/TÉ/VÉ/SP/Átütés/
    #     Sebesség/Forgatás/Erőlimit/FP); az aktív mód adja a fenti TÉ/VÉ/SP/sebzésjelleg értékeket
  fegyver_idea: -5..+5                    # §3.10b - a webapp NEM számol vele!
  fegyverfogás: egyfegyveres | fegyver_pajzs | fegyver_hárító | kétkezes
  bal_fegyver: <fegyver vagy null>        # kétkezes / hárító fogáshoz
  pajzs_méret: "" | kis | közepes | nagy
  páncél: { alap, fémalapanyag, kidolgozottság, idea, rongálódás,
            sisak: bool, végtagvédettség: 0..4, méret_illeszkedés }

  # --- származtatott (§3) ---
  származtatott:
    ÉP: int
    KÉ: int
    TÉ: int                               # fegyverenkénti, sebesülés-levonás NÉLKÜL
    VÉ: int                               # pajzs/hárító bónusz NÉLKÜL
    SP: int                               # a k20 nélküli fix rész
    támadások: int
    harckeret: int
    SFÉ_fizikai: int
    SFÉ_energia: int
    páncél_MGT: int
    manőver_alap: int
    manőver_pont: int
    FT_enyhítés: int
    oszlopméret: int                      # ÉP / 4

  # --- futásidejű állapot (kör közben változik) ---
  állapot:
    ép_használt: int                      # bejelölt rubrikák száma (ÉP + FP együtt)
    fp_rubrikák: int                      # ezekből mennyi FP
    vé_csökkenés: int                     # VÉ csökkenés (sikertelen támadás, találat, taktika) - mind regenerálható
    él: bool
    haldoklik: bool
    stabilizált: bool
    mp_használt: int
    aktív_taktikák: [{ név, fok }]
    aktív_helyzetek: [string]
    aktív_státuszok: [string]             # "Név (fok)" formátum
    roham_elhasznált: bool
    öngyilkos_roham_elhasznált: bool
    kaszabolás_használt_körben: bool
```

---

## §3 Származtatott értékek - formulák

> Kanonikus: [engine_spec §3-§14, §26](engine_spec.md#3-életerő-pont-ép) (fegyverenkénti értékek: §5-§9, páncél: §10-§12, pajzs: §13, kétkezes: §26)

Sorrend kötött: a `páncél_MGT` kell a `harckeret`hez, a `harckeret` a `támadások`hoz.

### 3.1 ÉP és sebesülés kategóriák

```
ÉP        = 28 + edzettség × 4
oszlopméret = ÉP / 4                      # JK-nál ÉP mindig 4-gyel osztható
S-kategória(ép_használt):
    ép_használt == 0        → 0  (sértetlen)
    else                    → MIN(4, CEIL(ép_használt / oszlopméret))
```

### 3.2 KÉ

```
KÉ = 0 + gyorsaság + intelligencia + tsz + fortély_KÉ + taktika_KÉ
```

⚠ **Csapda**: a `rules.json` KÉ szabálya körkörös függőség miatt **NEM** tartalmazza a
fortély módosítókat - azokat a `HarcScreen` utólag adja hozzá. A `golden.test.ts`
`KÉ = 14` állítása a fortély-mentes köztes érték. A tényleges KÉ a referencia
karakternél **19** (14 + Gyors kezdeményezés 2.fok +4 + Harckeret növelés 1.fok +1).

### 3.3 TÉ (fegyverenként)

```
TÉ_alap       = 10 + erő + ügyesség + gyorsaság + HM_TÉ
TÉ_harcmodor  = harcmodor_bónusz[harcmodor_szint].TÉ          # §3.9 tábla
TÉ            = TÉ_alap + TÉ_harcmodor + fegyver.TÉ
                + mesterfegyver[fok].TÉ + fortély_TÉ
                - merevvért_TÉ_büntetés
```

A harcmodor a fegyver kategóriájából jön (§3.8 mapping).

### 3.4 VÉ (fegyverenként)

```
VÉ_alap       = 30 + gyorsaság + ügyesség + HM_VÉ
VÉ            = VÉ_alap + harcmodor_bónusz[szint].VÉ + fegyver.VÉ
                + mesterfegyver[fok].VÉ + fortély_VÉ
```

A pajzs/hárító bónusz **nem** része - az a harc közben adódik hozzá (§3.7).

### 3.5 SP (a k20 nélküli fix rész)

```
erőbónusz = MIN(erő, fegyver."Erőbónusz limit")     # "" vagy 99 → korlátlan; 0 → nincs erőbónusz
SP        = fegyver.SP + erőbónusz + mesterfegyver[fok].SP + fortély_SP
```

Negatív `erő` esetén levonódik (nincs alsó clamp).

### 3.6 Páncél SFÉ / MGT / merevvért büntetés

```
str = páncél_struktúrák[páncél.alap]                # tábla §3.10
alp = páncél_fémalapanyagok[páncél.fémalapanyag]    # 0 ha nem fém struktúra

SFÉ_fizikai = str.sfé_fizikai + alp.sfé_bónusz + páncél.idea - páncél.rongálódás
SFÉ_energia = str.sfé_energia + alp.sfé_bónusz + páncél.idea - páncél.rongálódás

tag_mgt = ha str.merev:  páncél_csatolt_tag_mgt.merevvért_fém[kidolgozottság]
          ha str.fém:    páncél_csatolt_tag_mgt.hajlékonyvért_fém[kidolgozottság]
          egyébként:     páncél_csatolt_tag_mgt.hajlékonyvért_nem_fém[kidolgozottság]
csatolt_db  = végtagvédettség + (sisak ? 1 : 0)
méret_mgt   = { passzol: 0, "nem passzol": 3, borzalmas: 6 }[méret_illeszkedés]

páncél_MGT  = MAX(0, str.mgt + alp.mgt + csatolt_db × tag_mgt + méret_mgt - erő)

merevvért_TÉ_büntetés = str.merev
    ? MAX(0, páncél_MGT - merevvértviselet_bónuszok[fok].TÉ_büntetés_csökkentés)
    : 0
```

⚠ A felszerelés/pajzs/fegyver KM-mérlegeléses Felszerelés-keret hatása (md/010_03_06)
a PRÓBADOBÁSOKRA vonatkozik, NEM a harcértékekre - a tesztharc-motor jelenleg nem
modellezi. Implementáció TODO (engine_spec §15/§33.1). A korábbi `felszerelés_mgt` →
harckeret út kivezetve (szabály-összevonás, 2026-10) - NEM visszateendő, más mechanika.
Fegyverekre továbbra sem a páncél MGT pontrendszere érvényes.

### 3.7 Harckeret és támadások száma

```
# egyfegyveres / fegyver_pajzs / fegyver_hárító:
harckeret  = MAX(0, harcmodor_szint + gyorsaság - páncél_MGT + fortély_harckeret)
támadások  = 1 + FLOOR(harckeret / fegyver.Sebesség)

# kétkezes: §3.11
```

`fortély_harckeret` forrásai: `Harckeret növelés` +1/+2/+3 (mindig aktív),
`Kétkezes harc` +2/+3/+4 (csak `fegyverfogás == kétkezes`), `Kétkezesség` +1 (ua.).

⚠ Ha `támadások >= 2`, **minden** támadásra `TÉ: -3` jár (az elsőre is), NEM additív (§5.1).

### 3.8 Fegyver kategória → harcmodor képzettség

```
közelharci → Közelharc      kardvívó → Kardvívás      romboló → Rombolás
lándzsavívó → Lándzsavívás  ostorharc → Ostorharc     pajzs → Közelharc
```

### 3.9 Harcmodor szint → TÉ/VÉ/CÉ bónusz (mindhárom azonos)

| szint | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| bónusz | -9 | -6 | -3 | 0 | +1 | +2 | +3 | +4 | +5 | +6 | +7 | +8 | +9 | +10 | +11 | +12 |

`szint < 3` → automatikusan **Képzetlen fegyverhasználat** helyzet (informatív, a büntetés
már a táblában van).

### 3.10 Páncél struktúrák

| struktúra | fém | merev | MGT | SFÉ fiz | SFÉ ener | idea ± |
|---|---|---|---|---|---|---|
| posztó | – | – | 2 | 4 | 4 | 0 |
| fegyverkabát | – | – | 3 | 6 | 8 | 0 |
| bőr | – | – | 5 | 8 | 14 | 1 |
| lánc/sodrony | ✔ | – | 8 | 10 | 10 | 1 |
| pikkely | ✔ | ✔ | 8 | 15 | 10 | 2 |
| lemez | ✔ | ✔ | 10 | 20 | 8 | 3 |

Fémalapanyagok: acél `SFÉ+0/MGT+0` · bronz `-5/+2` · abbitacél `+5/-2` · mithrill `+10/-4` · lunír `+10..20/-6`

Csatolt tag MGT / db: `hajlékony nem-fém` pocsék 1 / átlagos 0,5 / mestermunka 0 ·
`hajlékony fém` 2 / 1 / 0,25 · `merevvért fém` 3 / 2 / 1

Merevvértviselet fortély TÉ-büntetés csökkentés: fok 1 → 5, fok 2 → 10, fok 3 → 15

Mesterfegyver bónusz: fok 1 → TÉ/VÉ/CÉ/SP +1 · fok 2 → +2 · fok 3 → +3

### 3.10b Fegyver Idea (minőség) - `[-5; +5]`

Forrás: `md/068_01_14`. A karakter séma tartalmazza: `fegyverek[].idea`.

| Idea | TÉ / CÉ | VÉ | SP |
|---|---|---|---|
| -5 | -3 | -2 | -5 |
| -4 | -2 | -2 | -4 |
| -3 | -2 | -1 | -3 |
| -2 | -1 | -1 | -2 |
| -1 | -1 | 0 | -1 |
| **0** | - | - | - |
| +1 | +1 | 0 | +1 |
| +2 | +1 | +1 | +2 |
| +3 | +2 | +1 | +3 |
| +4 | +2 | +2 | +4 |
| +5 | +3 | +2 | +5 |

⚠ **A webapp ezt NEM implementálja** (§16/8). A mező szerializálódik (`url-share.ts`),
de sem a `rules.json`, sem a `fegyver-calc.ts` nem használja. A `golden.test.ts` értékei
`idea: 0`-s fegyverekkel készültek, tehát az egyezés nem bizonyítja a hiányt.
Szimulátorban **implementálni kell**, ha nem-0 Ideájú fegyverrel tesztelsz.

### 3.10c Másfélkezes fegyver egy kézzel (MK) - NE alkalmazd kétszer

`md/068_01_06`: MK fegyver 1 kézzel forgatva `TÉ-2, VÉ-2`, Átütés megszűnik,
Erőbónusz limit ~2-re csökken.

⚠ Ez a büntetés **már be van építve** a `fegyverek.json` `(1K)` sorába - a `(1K)` és `(2K)`
két külön entry, az `MK_pár` mező kapcsolja őket. Használd a megfelelő sort, és NE vonj le
újra semmit.

Adat-állapot (§16/10): `Kard, másfélkezes` és `Kard, mesterkard` követi a szabályt;
`Kard, Slan` (ΔVÉ csak -1, Átütés megmarad) és `Mara-sequor` (ΔTÉ/ΔVÉ csak -1) eltér.

### 3.11 Kétkezes harc

```
nagyobb = a nagyobb Fegyverhossz-ú fegyver (egyenlőségnél a jobb kéz)
harcmodor = a NAGYOBB fegyver kategóriájából
össz_fegyverhossz = jobb.Fegyverhossz + bal.Fegyverhossz
HA valamelyik fegyver Fegyverhossza > kétkezes_harc_max_fegyverhossz (3)  →  a fegyverek harcértéke 0
HA össz_fegyverhossz > kétkezes_harc_max_össz_fegyverhossz (6)  →  a fegyverek harcértéke 0 (nem használható együtt)

fok = "Kétkezes harc" fortély foka (0 = nincs fortély)
fok 0 → csak a nagyobb fegyver TÉ/VÉ, plusz TÉ:-3 / VÉ:-3, harckeret +1, MF: nincs
fok 1 → mindkét fegyver TÉ/VÉ összeadódik, TÉ/VÉ ±0, harckeret +2, MF: nincs
fok 2 → ua., harckeret +3, MF: a nagyobb fegyveré
fok 3 → ua., harckeret +4, MF: mindkettőé összeadva

fegyverlevonás = FLOOR(össz_fegyverhossz / kétkezes_harc_harckeret_levonás_osztó)   # osztó = 2
harckeret    = harcmodor_szint + gyorsaság + fortély_harckeret + fok0_bónusz - fegyverlevonás
támadások    = 1 + FLOOR(harckeret / nagyobb.Sebesség)
SP           = a JOBB kéz (ügyesebb) fegyveréből számolva
```

Hárítófegyverrel kétkezes harc **nem** végezhető. Puszta kézzel sem.

### 3.12 Pajzs és hárítófegyver (harc közbeni VÉ bónusz)

`fegyverfogás == fegyver_pajzs` esetén, a `Pajzshasználat` fortély foka szerint:

| méret | fok 0 | fok 1 | fok 2 | fok 3 |
|---|---|---|---|---|
| kis | VÉ+1 / TÉ-3 | VÉ+3 / TÉ 0 | VÉ+3 / TÉ 0 | VÉ+5 / TÉ 0 |
| közepes | VÉ+5 / TÉ-6 | VÉ+10 / TÉ-3 | VÉ+10 / TÉ 0 | VÉ+12 / TÉ 0 |
| nagy | VÉ+8 / TÉ-9 | VÉ+16 / TÉ-6 | VÉ+16 / TÉ-3 | VÉ+18 / TÉ 0 |

`fegyverfogás == fegyver_hárító`: `VÉ += bal_fegyver.VÉ + mesterfegyver[fok].VÉ`,
csak ha a karakternek van `Hárítófegyver használat` fortélya ÉS `bal_fegyver.Hárító == "1"`.
TÉ büntetés nincs. Hárítófegyverrel **nem lehet támadni**.

⚠ `Hátulról támadás` helyzetben a **pajzs VÉ nem számít** (a hárító igen).

⚠ `Belharci helyzet`-ben a pajzs mérete a `konstansok.belharc_pajzs_max_méret` (= "kis") maximumra
degradálódik: minden pajzs legfeljebb Kis pajzsként véd (VÉ 3, fok 3 esetén 5). A nagy toronypajzs
testközelben használhatatlan. Emellett (KM-oldali szabály) a Belharcba kerülés manőver Ellenpróbájának
nehézségét a védekező pajzsmérete növeli: Kis +2, Közepes +4, Nagy +6.

### 3.13 Manőver Alap / Manőver Pont / Fájdalomtűrés

```
manőver_alap = CEIL((HM_TÉ + HM_VÉ) / 10)              # statikus
harcmodor_összeg = Σ(Közelharc, Kardvívás, Rombolás, Lándzsavívás, Ostorharc szintek)
manőver_pont = CEIL(harcmodor_összeg / tsz) × 2        # [0;10]; max 4 MP/támadás, 2 MP/védés

FT_enyhítés = a legnagyobb küszöb, amit a Fájdalomtűrés szint elér:
  szint  4→1  6→2  8→3  10→4  11→5  12→6  13→7  14→8  15→9
```

---

## §4 Kockaprimitívek

> Kanonikus: [engine_spec §48](engine_spec.md#48-kocka-primitívek-harc-és-próba-közös)

```
k20()            → egyenletes 1..20
k10()            → egyenletes 1..10
k6()             → egyenletes 1..6

k20P(r)          → 2 ha r ∈ {10,20}, különben (0 ha r páratlan, 1 ha páros)
                                  #  "k20 páros/páratlan része" (md/006)
                                  #  E[k20P] = 0.6  ha r egyenletes
```

### Előny / Hátrány (§37, `engine/dice.ts`)

```
előnyHátrányDobás(szint, oldalak):
    db = |szint| + 1
    dobások = db × dobás(oldalak)
    return  szint < 0  ?  MIN(dobások)  :  MAX(dobások)
```

- `Előny+1` = 2 kocka, a nagyobb · `Előny+2` = 3 kocka, a legnagyobb
- `Hátrány-1` = 2 kocka, a kisebb · `Hátrány-2` = 3 kocka, a legkisebb
- `szint == 0` = egyetlen kocka

### Nettó Előny/Hátrány szint összegzése

```
netÉH(hatások):
    szint = 0
    minden h:  előny  → szint += |h.érték|
               hátrány → szint -= |h.érték|
               enyhít  → szint += |h.érték|
    return CLAMP(szint, -2, +2)          # KÖTELEZŐ clamp!
```

⚠ A clamp `[-2, +2]` a webapp `netElőnySzint()`-jének viselkedése. Az `enyhít` operátor
ugyanúgy **pozitív** irányba tol, mint az `előny` - ez a fortélyok hatásmérséklése.

### Származtatott előny: a Támadó dobás k20-a a Sebzésdobásra

```
sebzésElőny(té_k20):
    té_k20 == 20        → +2
    té_k20 >= 16        → +1
    egyébként           →  0
```

Ez **hozzáadódik** a Sebzésdobásra egyébként érvényes hatásokhoz, és a végösszeg együtt
kap clampet `[-2, +2]`.

---

## §5 A VÉ csökkentés rendszere - a harcrendszer motorja

> Kanonikus: [engine_spec §44.1-§44.2](engine_spec.md#441-vé-könyvelés-véváltozás-véregeneráció), fegyverviszony: [engine_spec §44.5](engine_spec.md#445-fegyverviszony-feloldása-pár-szinten), aktuális harcértékek: [engine_spec §46](engine_spec.md#46-aktuális-harcértékek-pipeline)

Ez a legfontosabb és leggyakrabban félreértett alrendszer. A harc **nem** attól dől el,
hogy elfogy az ÉP, hanem attól, hogy összeomlik a VÉ, és a túldobás miatt a sebzés
exponenciálisan felszalad.

### 5.1 Aktuális harcértékek harc közben

```
TÉ_aktuális(támadó) =
      származtatott.TÉ
    + sebesülés_TÉ_levonás(támadó)                    # §5.5, ≤ 0
    + taktika_TÉ(támadó)                              # §7
    + fogás_TÉ(támadó)                                # pajzs büntetés, §3.12, ≤ 0
    + (támadások >= 2  ?  -3  :  0)                   # több támadás levonás

VÉ_aktuális(védő) =
      MAX(0,  származtatott.VÉ
            + fogás_VÉ(védő)                          # pajzs / hárító, §3.12
            + helyzet_VÉ(védő)                         # pl. Takarásban +5
            + taktika_VÉ(védő)                         # §7, CLAMP ±12
            - állapot.vé_csökkenés )
```

⚠ A taktikák összesített `VÉ` eltolása legfeljebb **`±12`** (`taktika_vé_eltolás_limit`, md/010_11): a túllépő
kombináció nem választható, a clamp csak biztonsági háló. Pl. `Támadó` MAX 6 (VÉ-12) egyedül a limitet éri el;
`Kezdeményező` (VÉ-3) mellé Harcmodor 9+ szinten csak `Támadó 3` választható.

### 5.2 Fegyverhossz-viszony (páronkénti!)

```
fegyverviszony(támadó, védő):
    d = támadó.fegyver.Fegyverhossz - védő.fegyver.Fegyverhossz
    d >= 2   → "fegyverelőny"        # a támadó előnyben (2 fegyverhossz-kategória különbség kell)
    d <= -2  → "fegyverhátrány"
    egyébként → "fegyverazonosság"
```

- A `Fegyverhossz` mező egész, fegyverhossz-kategória skálán (a régi 0.5-egységes "penge" modell kivezetve)
- `Közrefogás` helyzet a védőn: a támadó `fegyverelőny`-e → `fegyverazonosság`-re csökken
- `Lovas harc` / `Léglovas harc` fortély 1+ fok: a saját fegyver `Fegyverhossz +2` kategória
- Kétkezesnél a **nagyobb** fegyver fegyverhossza számít

### 5.3 Sikertelen támadás → VÉ csökkentés

```
sikertelen_támadás_VÉ_csökkentés(támadó, védő):
    alap = { fegyverhátrány:    0 + k20P,
             fegyverazonosság:  1 + k20P,
             fegyverelőny:      2 + k20P }[fegyverviszony(támadó, védő)]

    alap += méretkülönbség_bónusz(támadó, védő)       # +1 / lénykategória-különbség
    alap += helyzet_vé_csökkentés_bónusz(támadó)      # §8 tábla (Meglepetés +2, stb.); összeg max +3 (md/081)

    HA támadó taktikája Roham VAGY Öngyilkos roham (első oda-vissza csapás):
        alap × 2
    HA védőn "VÉ veszteség duplázódik" hatás aktív:  # Földön fekve, Helyhez kötve, Leszorítva (mindkettő),
        alap × 2                                     # VÉ kiterjesztés, Fizikai(2)/(3) státusz
    # Halmozás (2026-10-16): oldalon belül a LEGNAGYOBB szorzó számít (több védő oldali
    # duplázó együtt is csak ×2); a támadó és a védő oldal szorzódik → plafon ×4 (engine_spec §42.3).

    védő.állapot.vé_csökkenés += alap
```

**Lénykategória skála** (méretkülönbség bónusz): 1 Bögöly · 2 Erdőpille · 3 Goblin/Gnóm ·
4 Ember/Törpe/Ork · 5 Ogár · 6 Wyvern · 7 Sárkány. Kategóriánként `+1 VÉ csökkentés`
a nagyobb lény javára.

### 5.4 Találat → VÉ csökkentés, és a regeneráció

```
találat_VÉ_csökkentés(védő):
    védő.állapot.vé_csökkenés += 3  # akkor is, ha az SFÉ mindent felfogott; ugyanúgy regenerálódik, mint a többi
```

#### ⚠ NE „javítsd" a 3-at - szándékosan konzervatív

Kísértő megfigyelés: a `3` kisebb, mint amit egy Alakzat tévesztése ad (`3..5`), és épp
annyi, mint az egyén Fárasztása (`3..5`). Ez **nem hiba**, két okból:

1. **Egyénnél a `3` a sáv teteje, garantáltan.** A Fegyverazonosság tévesztés `1 + k20P`, azaz
   `1` (45 %) / `2` (50 %) / `3` (5 %), átlag `1,6`. A találat tehát átlagban `1,9×` annyi
   eróziót ad, mint egy tévesztés - a magasabb tévesztési értékek a szerencsés farok, nem
   a tipikus eset. Fix számot NE hasonlíts sávmaximumhoz.
2. **A találat már hordozza a sebzést.** Ha maximális eróziót IS adna, végzetes spirál
   indulna: találat → nagy VÉ-esés → könnyebb következő találat → nagyobb túldobás
   (`+3 SP / 5`, felső limit nélkül) → nagyobb sebzés. A `3` szándékosan hagy esélyt
   az áldozatnak: egy sebesülés ne legyen rögtön végzetes.

Ebből következik, hogy az **Alakzat találata is `-3`**, nem a fix fegyverhossz-alapérték -
noha így az Alakzat VÉ-eróziója lassul, ahogy elkezd betalálni (`5 → 3`). Ez a
szándékolt fék, nem önfékezési hiba: közben a sebzés veszi át a hajtóerőt (a túldobás
miatt meredeken), tehát a halálozási ütem gyorsul.

(KM döntés, 2026-09-10. Korábbi verzió ezt hibaként azonosította és a fix érték
átvezetését javasolta - az elemzés téves volt, lásd az 1. pontot.)

```
kör_eleji_regeneráció(harcos):
    r = harcos_elme_fok(harcos)              # 1.fok → 1,  2.fok → 2
    ha 3.fok ÉS folyamatos Teljes Védekezés:
        r = 2 + (az előző körben elvesztett teljes VÉ)
    harcos.állapot.vé_csökkenés = MAX(0, harcos.állapot.vé_csökkenés - r)
    # nincs külön seb-VÉ: a találatból eredő csökkenés is regenerálódik (KM, 2026-12-03)
```

Egyéb VÉ visszanyerés:

| Forrás | Hatás |
|---|---|
| **Győzelmi szabály** | Hasonló vagy erősebb ellenfél legyőzésekor `vé_csökkenés -= 3` |
| Harcos elme 1/2/3 | kör elején 1 / 2 / 2+előző kör vesztesége |
| Élőholt | minden kör elején `vé_csökkenés = 0` |
| Szörny 2. kategória | ua. mint élőholt |
| Szörny 3. kategória (pl. vámpír) | ua. mint élőholt, és az `ÉP` is regenerálódik |
| Teljes pihenés (1 kör, fenyegetésmentes) | teljes VÉ visszaáll |

### 5.5 Sebesülésből származó TÉ levonás

```
sebesülés_TÉ_levonás(harcos):
    kat = S-kategória(harcos.állapot.ép_használt)      # §3.1
    alap = { 0: 0, 1: 0, 2: -3, 3: -6, 4: -9 }[kat]
    HA alap == 0: return 0
    return MIN(0, alap + FT_enyhítés)
```

⚠ Az `S1` kategória **nem** ad levonást. A `MIN(0, ...)` kell: a Fájdalomtűrés nem
fordíthatja pozitívba.

**Kivétel**: `Öngyilkos roham` taktika alatt a sebesülésből származó TÉ büntetés
**nem érvényesül**.

### 5.6 Egyéb azonnali VÉ csökkenések

| Forrás | Hatás |
|---|---|
| `Plusz támadás` taktika | a választás pillanatában `vé_csökkenés += 3` |
| `Teljes Védekezés` taktikát alkalmazó **maga szenved el** | `1 + k20P` az ellenfelei minden támadásától, fegyverhossz-viszonytól **függetlenül** (a Fárasztó taktika bónuszuk megmarad) - §13.9 |
| Sikertelen manőver | fix `1` (`manőver.sikertelen_manőver_vé_csökkentés`), ha a manőver leírásában van Végrehajtás fázis (akkor is, ha egy helyzet miatt kimaradt) és nincs `nincs_vé_csökkentés` (Forgószél), egyébként `0`; nincs k20P (`md/066_04`, engine_spec §47.5) |
| Sikertelen **Megakasztás** (M fázis, az ellenfél extra támadása) | ❗ **NEM** okoz VÉ csökkentést (explicit kivétel, `md/066_04`) |
| `Precíz támadás` manőverekkel (páncéltalan területre / pontra) végzett támadás | VÉ csökkentést **NEM** okoz |

---

## §6 Kör feloldási algoritmus

> Kanonikus: [engine_spec §44.3](engine_spec.md#443-kör-md063_01-md064_02_01), taktika-érvényesség: [engine_spec §21.1](engine_spec.md#211-harci-taktikák), rubrika: [engine_spec §45](engine_spec.md#45-ép-rubrika-könyvelés-haldoklás)

```
harc(csapatok, max_kör = 40):
    kör = 0
    while kör < max_kör:
        kör += 1

        # --- 1. kör eleji fázis ---
        minden élő h:
            kör_eleji_regeneráció(h)                  # §5.4
            h.állapot.kaszabolás_használt_körben = false
            taktika_választás(h)                      # §6.4 döntési politika

        # --- 2. kezdeményezés ---
        sorrend = élők rendezve csökkenő  (KÉ_aktuális(h) + KÉ_dobás(h))  szerint
            KÉ_dobás(h) = előnyHátrányDobás(netÉH(h ké_dobás hatásai), 20)
            KÉ_aktuális(h) = származtatott.KÉ + taktika_KÉ(h)
            # holtverseny: egyidejű csapás - mindkettő végrehajtódik,
            #              a halál NEM akadályozza meg a másik csapását

        # --- 3. támadási körök (támadásindex szerint, NEM harcosonként egyben) ---
        max_tám = MAX(támadások(h)  minden élő h-ra)
        for i in 1..max_tám:
            for h in sorrend:
                ha nem h.él: continue
                ha i > támadások(h): continue
                ha harcképtelen(h): continue           # §9 letiltott harci_képesség
                cél = célválasztás(h)
                ha cél == null: continue
                akció_feloldás(h, cél, i)              # §6.5

        # --- 4. kör végi fázis ---
        minden h: vérzés_és_folyamatos_sebzés(h)        # Tűz ruhán, vérzés státuszok
        minden h: státusz_automatika(h)                 # §9.3 Sérült
        roham_lejár(minden h)                           # Roham/Ö.roham csak 1. oda-vissza

        # --- 5. terminálás ---
        ha csak egy oldalon van cselekvőképes harcos: return győztes
    return döntetlen
```

### 6.4 Taktikaválasztás - érvényességi szabályok

Egy körben több taktika is aktív lehet, ha a kombó szabályok engedik:

```
kombinálható(t_új, aktívak):
    minden t in aktívak:
        HA t.kombó_mód == "whitelist"  ÉS  t_új.név NOT IN t.kombó_lista → false
        HA t.kombó_mód == "blacklist"  ÉS  t_új.név IN t.kombó_lista     → false
        (és fordítva is, t_új szempontjából)
    return true
```

Plusz megkötések (`megkötések[]`):
- `{típus: harci_helyzet, mód: tiltott, érték: X}` → tilos, ha X aktív a harcoson
- `{típus: harci_helyzet, mód: szükséges, érték: [X,Y]}` → csak ha X vagy Y aktív
- `{típus: támadások, mód: min, érték: 2}` → csak ha ≥2 támadás van
- Ha bármely aktív helyzet `tiltja_taktikákat == true` (jelenleg: **Orvtámadás**) →
  **egyetlen** taktika sem választható

Skálázható taktikák (`Támadó`, `Védő`, `Támadás erőből`) max foka (`Támadó`, `Védő`: csak `3` vagy a max fok választható):

```
max_fok = MAX(3, legmagasabb küszöb ahol harcmodor_szint >= küszöb)
    küszöbök:  szint 6 → 4,  szint 9 → 5,  szint 12 → 6
extra fokok módosítói: lineáris extrapoláció az utolsó definiált fokból
    pl. Támadó 4.fok = TÉ+4/VÉ-8,  5.fok = TÉ+5/VÉ-10
```

### 6.5 Egy akció feloldása

```
akció_feloldás(támadó, védő, tám_index):

    # --- A) nem-támadó akciók ---
    HA "Fárasztás" aktív a támadón:
        v = 3                                          # a taktika alapértéke (2026-09-10: 2 → 3)
        HA támadónak van "Fárasztás" fortélya:  v += 1
        HA fegyverviszony(támadó, védő) == "fegyverelőny":  v += 1
        védő.állapot.vé_csökkenés += v
        return                                         # NINCS támadódobás, NINCS sebzés

    HA "Teljes Védekezés" aktív a támadón:
        return                                         # nem támad (a VÉ+8 passzívan hat)

    # --- B) Támadó dobás ---
    éh   = netÉH(té_dobás hatások: helyzetek + státuszok + taktikák + fortélyok)
    k20  = előnyHátrányDobás(éh, 20)
    tá   = TÉ_aktuális(támadó) + k20
    vé   = VÉ_aktuális(védő)
    HA "Hátulról támadás" aktív a támadón:  vé -= fogás_VÉ_pajzs_rész(védő)

    HA tá < vé:
        sikertelen_támadás_VÉ_csökkentés(támadó, védő)     # §5.3
        return

    # --- C) Találat: túldobás → SP bónusz ---
    túldobás  = tá - vé
    túl_bónusz = 3 × FLOOR(túldobás / 5)                   # NINCS felső limit

    # --- D) Sebzésdobás ---
    seb_éh = CLAMP( sebzésElőny(k20) + netÉH(sebzésdobás hatások), -2, +2 )
    seb_k20 = előnyHátrányDobás(seb_éh, 20)

    sp = seb_k20
       + származtatott.SP                                  # fegyver + erőbónusz + MF + fortély
       + taktika_SP(támadó)                                # Roham +5, Ö.roham +7, Tám.erőből +1..+3
       + túl_bónusz
       + jelleg_bónusz(támadó.fegyver, védő.páncél)        # §6.5.1
       + íves_bónusz(támadó.fegyver, védő.páncél)          # §6.5.1

    HA "Érintő" taktika aktív:  sp = 0                      # csak megérintés
    HA "Visszafogott" + Taktikafókusz fortély: sp = fegyver alapsebzése, nincs k20

    # --- E) SFÉ ---
    sfé = MAX(0, védő.származtatott.SFÉ_fizikai - támadó.fegyver.Átütés)
    HA sikeres Precíz támadás manőver (páncéltalan területre / pontra):  sfé = 0  (pontra: + 5 ÉP)
    HA páncéltalan területre:  jelleg_bónusz a `csupasz` oszlop szerint (md/066_05)
    végső_sp = MAX(0, sp - sfé)

    # --- F) Alkalmazás ---
    sebzés_alkalmazása(védő, végső_sp, típus)              # §6.6
    találat_VÉ_csökkentés(védő)                            # -3, akkor is ha végső_sp == 0

    # --- G) Kaszabolás fortély ---
    HA védő harcképtelenné vált ÉS támadónak van Kaszabolás fortélya
       ÉS nem használta még ebben a körben:
        +1 soron kívüli bónusz támadás egy közeli ellenfélre
        támadó.állapot.kaszabolás_használt_körben = true
    HA védő meghalt ÉS hasonló/erősebb volt:
        támadó.állapot.vé_csökkenés = MAX(0, ... - 3)      # Győzelmi szabály
```

#### 6.5.1 Sebzés jelleg és íves bónusz

A fegyver `Sebzés módja` mező: `Z` zúzó, `S` szúró, `V` vágó, `V/S` = elsődleges V,
másodlagos S.

```
jelleg_bónusz(fegyver, páncél):
    Z (zúzó)   → +3 SP  ha a páncél struktúra fém (lánc/sodrony, pikkely, lemez)
    S (szúró)  → +3 SP  ha a páncél láncing vagy annál gyengébb
                        (posztó, fegyverkabát, bőr, lánc/sodrony)
    V (vágó)   → +1 SP  ha nincs páncél VAGY bőrpáncél vagy annál gyengébb
íves_bónusz: fegyver.Íves == 1 → +2 SP páncélozatlan ellenfél ellen
```

Sebzéstípus választás (több módú fegyvernél, l. §3.11 módok[]):
- **elsődleges mód**: sima dobás
- **másodlagos mód**: `Hátrány-1` a Sebzésdobásra
- **alkalmatlan** (a fegyver egyik módja sem fedi): `Hátrány-2`

A jelleg_bónusz a kanonikus `data/tables/sebzesjelleg_pancel_matrix.json` (source:
`sebzesjelleg_pancel_matrix.yaml`) sebzésjelleg × páncélosztály SP-delta táblát tükrözi.
Ezen felül a `cél_páncél` SP-hatású extrák adnak delta-t (pl. `panceltalant_jobban_sebez`
+3 SP vérttelen célon, `data/tables/fegyver_extrak.json`). Az SFÉ-hatású ág
(`sfe_duplazodik`) a szimulátorban él; a VÉ-hatású ág (Béltépő `pocsek_vedekezo_pancelos_ellen`) még nincs bekötve - l. §13.10.

### 6.6 Sebzés alkalmazása - rubrika könyvelés

Az ÉP tábla egy `ÉP` hosszú rubrikasor, 4 egyenlő oszlopban (`S1..S4`).
Sebesülés balról jobbra tölt.

```
sebzés_alkalmazása(védő, sp, típus):     # típus: S | V | Z | FP
    HA típus != FP:
        # valós seb ELŐSZÖR az FP rubrikákat írja át
        átírt = MIN(sp, védő.állapot.fp_rubrikák)
        védő.állapot.fp_rubrikák -= átírt
        sp_maradék = sp - átírt
        védő.állapot.ép_használt += sp_maradék
    egyébként:
        védő.állapot.ép_használt += sp
        védő.állapot.fp_rubrikák += sp

    HA védő.állapot.ép_használt >= ÉP:
        védő.állapot.ép_használt = ÉP
        HA már haldoklott →  MEGHALT
        egyébként         →  haldoklik = true, harcképtelen
```

**FP-specifikus szabályok**:
- Puszta kéz sebzése alapból `FP` (kivéve egyes harcművész stílusok)
- Bunyóban: minden `5. FP` okoz `1 ÉP` valós sebet - **sebzésenként** számolva,
  azaz `9 FP` → `8 FP + 1 ÉP` (9 rubrika)
- `Elpusztíthatatlan` fortély: 1.fok → 1 ÉP, 2.fok → 2 ÉP fordítható FP-vé sebesüléskor

**Haldoklás**: `ÉP == 0` → `Sérült (3) - Haldoklás` státusz, harcképtelen. 2 percenként
`Edzettség` tulajdonságpróba `Átlagos (4)` ellen; kudarc → halál. Stabilizálás:
`Sebgyógyítás`/`Gyógyítás` képzettségpróba `9` ellen. Stabilizált karaktert bármely
további sebzés azonnal megöl.

**S4 belépéskor** egyszeri `(Fájdalomtűrés + Edzettség)` képzettségpróba `Nehéz (12)`
ellen; kudarc → elájul (`Eszmélet (3)`). Sikernél csak a következő sebesüléskor kell újra.
`Harci láz` képzettség bizonyos fokai felett a próba szükségtelen.

---

## §7 Taktikák - gépi tábla

> Kanonikus: [engine_spec §21.1](engine_spec.md#211-harci-taktikák)

Forrás: `data/tables/taktikak.json`. `📶` = skálázható (§6.4).

### Közelharci taktikák

| Taktika | Módosítók | Extra mechanika | Kombó |
|---|---|---|---|
| **1 támadás** | TÉ +3 | Csak ha ≥2 támadás van. A `-3` több-tám levonást gyakorlatilag kioltja | ❌ Roham, Ö.roham, Plusz tám, Teljes Véd, Fárasztás, Tettetés |
| **Érintő** | TÉ +3 | **Sebzés = 0** | ✅ Támadó, Védő, Kezdeményező, Kiváró, 1 tám, Plusz tám |
| **Fárasztás** | - | Nincs támadódobás, nincs sebzés. `VÉ csökk = 3 (+1 fortély) (+1 fegyverelőny)` | ❌ minden más |
| **Kezdeményező** | KÉ +3, VÉ −3 | - | ✅ Támadó, Érintő, Visszafogott, 1 tám |
| **Kiváró** | TÉ +3 | Átengedett KÉ (utolsó helyre sorolódik). A TÉ+3 csak az **első visszatámadásra**, és csak ha nem kapott sebet. Több ellenfél ellen ❌ | ✅ Támadó, Érintő, Visszafogott, Tám.erőből, 1 tám, Tettetés |
| **Öngyilkos roham** | TÉ +5, VÉ −10, SP +7 | Max 1×/küzdelem. Csak az 1. oda-vissza csapás. **VÉ csökk ×2 mindkét félnek.** Sebesülés TÉ büntetés nem érvényesül. Ostorharcban ❌. Ha betalál: VÉ büntetése megszűnik és a visszatámadó nem kap +7 SP-t | ❌ minden más |
| **Plusz támadás** | - | `+1` támadás a körben, **azonnal `VÉ −3` csökkenés** | ✅ Támadó, Érintő, Tám.erőből |
| **Roham** | TÉ +4, VÉ −8, SP +5 | Csak az 1. oda-vissza csapás. **VÉ csökk ×2 mindkét félnek.** Min 5–10 m nekifutás. Ostorharcban ❌. Ha betalál: VÉ büntetése megszűnik, visszatámadó nem kap +5 SP-t. A körön belüli további támadások normál értékkel | ❌ minden más |
| **Támadás erőből** 📶 | fok n: TÉ −n, SP +n | - | ✅ Kiváró, Plusz tám, 1 tám |
| **Támadó** 📶 | fok 3 vagy MAX (n): TÉ +n, VÉ −2n | Orvtámadás helyzetben ❌ | ✅ Kezdeményező, Kiváró, Érintő, Plusz tám, 1 tám |
| **Védő** 📶 | fok 3 vagy MAX (n): VÉ +n, TÉ −2n | Meglepetés/Orvtámadás helyzetben ❌ | ✅ Érintő, 1 tám |
| **Teljes Védekezés** | VÉ **+8** | Nem támad, nem varázsol, folyamatosan hátrál. **Az ellenfelei által rajta okozott** VÉ csökkentés `1 + k20P` (a Fárasztó taktika bónuszuk megmarad) - lásd §13.9 az értelmezésről. Ha nem tud hátrálni, a KM `VÉ+3`-ig csökkentheti | ❌ minden más |
| **Visszafogott** | TÉ −10 | `Hátrány-2` a Sebzésdobásra | ✅ Kezdeményező, Kiváró, 1 tám, Tettetés |
| **Tettetés** | - | Informatív. Találatnál dönthet úgy, hogy nem sebez, csak VÉ csökkentést okoz | ✅ Kiváró, Visszafogott |
| **(Lég)Lovas roham** | TÉ +6, SP +10 | 1 oda-vissza csapás. **VÉ büntetés NINCS.** `Lovaglás` próba `12`. Csak lovas/léglovas helyzetben | ❌ minden más |
| **(Lég)Lovas támadás galoppból** | TÉ +3, SP +5 | 1 oda-vissza csapás. VÉ büntetés NINCS. `Lovaglás` próba `9`. Csak lovas/léglovas helyzetben | ❌ minden más |

Távharci taktikák (a közelharci szimulációban nem használatosak):
`Kitartott célzás` CÉ+3 · `Lövéskitérés` (Akrobatika próba) · `Páros kétkezes hajítás` (2 dobás Hátrány-1)

⚠ **Taktika VÉ clamp**: az összes aktív taktika `VÉ` módosítójának összege legfeljebb `±12` (túllépő kombináció nem választható; `CLAMP(±12)` biztonsági háló).

---

## §8 Harci helyzetek - gépi tábla

> Kanonikus: [engine_spec §21.2](engine_spec.md#212-harci-helyzetek)

Forrás: `data/tables/harci_helyzetek.json` (40 db). Csak a közelharcra hatók.

### Dobásokra hatók

| Helyzet | Csoport | Hatás |
|---|---|---|
| Beszorított ellenfél | pozitív | Előny+1 té_dobás |
| Hátulról támadás | pozitív | Előny+1 té_dobás; **védő pajzs VÉ nem számít** |
| Magasabbról | pozitív | Előny+1 té_dobás (lovas harcban NEM jár) |
| Levegőből támadás | pozitív | Előny+2 té_dobás; Roham pluszban; Fárasztó OK |
| Meglepetés | pozitív | Előny+1 té_dobás; **VÉ csökkentés +2**; automatikusan nyert kezdeményezés; csak az 1. támadásra / manőverre (utána lekerül) |
| Orvtámadás | pozitív | Előny+2 té_dobás; áldozat VÉ-je = puszta kezes Közelharc érték; **tiltja minden taktikát**; kizárja: Hátulról, Meglepetés |
| Láthatatlan – részlegesen | pozitív | Előny+1 té_dobás; VÉ csökk +1; VÉ +5; ellene Fárasztás nem alkalmazható |
| Láthatatlan – teljesen | pozitív | Előny+2 té_dobás; VÉ csökk +2; VÉ +10; ellene Fárasztás nem alkalmazható |
| Takarásban harcolás | semleges | Hátrány-1 té_dobás; **VÉ +5** |
| Blokkolt - közepesen | negatív | Hátrány-1 té_dobás; mozgás ×0,5 |
| Blokkolt - erősen | negatív | Hátrány-2 té_dobás; mozgás ×0,5 |
| Csúszós talaj | negatív | Hátrány-1 té_dobás |
| Elvesztett egyensúly | negatív | Hátrány-1 té_dobás; többszörös támadás elvesztése; mozgás feleződik. `Akrobatika` próba `12` megoldja |
| Földön fekve | negatív | Hátrány-2 té_dobás; **VÉ veszteség ×2** |
| Helyhez kötve | negatív | Hátrány-1 té_dobás; **VÉ veszteség ×2**; ❌ mozgás (lecövekelt) |
| Leszorítva - harcol | negatív | Hátrány-2 té_dobás; **VÉ veszteség ×2**; ❌ ké_dobás (automatikus kudarc); ❌ mozgás (lecövekelt); csak Puszta kéz |
| Leszorítva - tehetetlen | negatív | **támadások: 0**; ❌ ké_dobás; ❌ manőver (aktív); **VÉ veszteség ×2**; ❌ mozgás; ❌ varázslás, pszí |
| Gyengébb kéz | negatív | Hátrány-1 té_dobás (`Kétkezesség` fortély kioltja) |
| Vakharc – félhomályban | negatív | Hátrány-1 té_dobás |
| Vakharc – sötétben | negatív | Hátrány-2 té_dobás |
| Tűz ruhán – ég | negatív | Hátrány-1 té_dobás; `(-5 + k20)` SP / kör. Eloltás: 1 kör |
| Tűz ruhán – lángol | negatív | Hátrány-2 té_dobás; `(0 + k20)` SP / kör. Harcban elolthatatlan |
| Vér elvakít | negatív | Hátrány-1 té_dobás; Hátrány-1 Érzék(Látás). 1 akció: kitörlés |
| Védő Érték kiterjesztése másra | semleges | Többszörös támadás elvesztése; **VÉ veszteség ×2** (`Testőr` fortély mérsékli) |
| Lények méret különbsége | negatív | `+1 VÉ csökkentés` / lénykategória-különbség a nagyobb javára |

### Harcértékeket módosítók (fortélyon keresztül)

| Helyzet | Hatás |
|---|---|
| Belharci helyzet | `Belharcos` fortély: 1.fok KÉ+1/TÉ+2/VÉ+2 · 2.fok KÉ+2/TÉ+4/VÉ+4. Csak Közelharc harcmodorral és max 1 fegyverhosszú fegyverrel. Nagyobb fegyverek `TÉ = 0, VÉ = 0` (fegyver_override). Puszta kéz belharcban: TÉ/VÉ/SP = 0. Pajzs belharcban max Kis pajzsként véd (VÉ 3/5); Belharcba kerülés Ellenpróba nehézsége a védő pajzsmérete szerint +2/+4/+6 (KM) |
| Közrefogás | Semlegesíti az ellenfél Fegyverelőnyét → Fegyverazonosság |
| Fegyverrántás váratlanul | `Fegyverrántás` fortély: Kezdeményezés dobás E/H skálán +1 / +2 lépés felfelé (`előny` a `ké_dobás`-ra, nettó szint clamp [-2,+2]) |
| Lovas harc / Léglovas harc | Fortély nélkül (**0.fok alapeset**): `TÉ −9, VÉ −9`. Fortély 1/2/3.fok: `TÉ/VÉ +3/+6/+9` és `Fegyverhossz +2` kategória (min_fegyverméret 3 követelmény, warning-only) |
| Harci szekér | `Harci kocsihajtás`: TÉ/VÉ +8 / +12 |
| Páros harc | `Páros harc` fortély: TÉ/VÉ +2/+4/+6, KÉ +1 |
| Közönség előtt | `Gladiátor közönsége`: TÉ +3 |
| Szörnyeteg elleni harc | `Gladiátor bestiái`: VÉ +3 |
| Pusztakezes harc | *rejtett, automatikus*: puszta kéz harcértékei `KÉ/TÉ/VÉ: −3` (már a fegyvertáblában) |
| Képzetlen fegyverhasználat | *rejtett, automatikus*: harcmodor < 3 (a büntetés a §3.9 táblában) |
| Fegyverelőny / Fegyverhátrány | *rejtett, levezetett*: §5.2 |

**Kölcsönösen kizáró csoportok**: `Vakharc-*`, `Tűz ruhán-*`, `Láthatatlan-*`, `Hajítás-*`.
`Földön fekve` kizárja: Lovas, Léglovas, Harci szekér, Magasabbról, Levegőből, Helyhez kötve,
VÉ kiterjesztés, Közrefogás.

---

## §9 Státuszok - a közelharcra hatók

> Kanonikus: [engine_spec §22](engine_spec.md#22-státuszok-és-hatások), Sérült automatika: [engine_spec §33](engine_spec.md#33-sérült-státusz-automatika)

Forrás: `data/tables/statuszok.json`. Formátum: `"Név (fok)"`.

| Státusz (fok) | Alcím | Harci hatás |
|---|---|---|
| Bénultság (1) | Cselekvőképtelenség | ❌ harci_képesség, ❌ mozgás |
| Bénultság (2) | Paralízis | ❌ harci_képesség, ❌ mozgás, ❌ beszéd |
| Eszmélet (1) | Bódultság | Hátrány-1: ké_dobás, té_dobás, manőver_ellenpróba; −1 támadás (min 1) |
| Eszmélet (2) | Kábultság | Hátrány-2: ké_dobás, té_dobás, manőver_ellenpróba; **max 1 támadás**; ❌ varázslás |
| Eszmélet (3) | Ájulás | ❌ harci_képesség, ❌ mozgás, ❌ ké_dobás (utolsónak cselekszik) |
| Eszmélet (4) | Kóma | ❌ harci_képesség, ❌ mozgás, ❌ ké_dobás (utolsónak cselekszik) |
| Félelem (1) | Szorongás | *szöveges* harci_képesség (KM ítéli meg) |
| Félelem (2) | Rettegés | **max 1 támadás**; *szöveges* harci_képesség |
| Félelem (3) | Bénító félelem | ❌ mozgás, ❌ harci_képesség |
| Fizikai (1) | Fáradtság, Fejfájás | Hátrány-1 ké_dobás |
| Fizikai (2) | Kimerültség | **VÉ veszteség ×2**; Hátrány-1 ké_dobás |
| Fizikai (3) | Elcsigázottság | Hátrány-2 ké_dobás; **max 1 támadás**; **VÉ veszteség ×2**; mozgás ×0,5 |
| Indulat (1..3) | Harag/Gyűlölet/Őrjöngés | *szöveges* harci_képesség |
| Rosszullét (1) | Közepes | Hátrány-1 ké_dobás, té_dobás |
| Rosszullét (2) | Erős | Hátrány-2 ké_dobás, té_dobás |
| **Sérült (1)** | S3 | Hátrány-1 tulajdonság-/képzettségpróba (harcértékre nem hat) |
| **Sérült (2)** | S4 | Hátrány-2 tulajdonság-/képzettségpróba |
| **Sérült (3)** | Haldoklás | ❌ harci_képesség, ❌ mozgás |
| Zavar (1) | Kizökkent | **max 1 támadás**; Hátrány-1 ké_dobás |
| Zavar (2) | Megrendült | Hátrány-2 ké_dobás; **max 1 támadás**; ❌ mozgás |
| Zavar (3) | Sokk | ❌ harci_képesség, ❌ mozgás, ❌ ké_dobás (utolsónak cselekszik) |

A többi státusz (Áldott/Átkozott *, Érzékvesztés, Hangulat, Késztetés, Mérgezés, Szellemi, Trauma)
csak próbákra hat - a közelharci szimulációban elhagyható.

### 9.1 Hatás operátorok szemantikája

| Operátor | Jelentés |
|---|---|
| `előny` / `hátrány` | Kocka reroll, `netÉH()` összegzés, clamp `±2` |
| `arányos` | Szorzó (pl. 0,5 = feleződik) |
| `duplázás` | Szorzó 2 |
| `letilt` | Boolean képességvesztés / automatikus kudarc |
| `max_limit` | Felső korlát (pl. max 1 támadás/kör) |
| `szöveges` | Nem kumulálható, informatív - a KM/szimulátor ítéli meg |
| `enyhít` | Csökkenti egy másik hatás fokát (csak fortélyokból) |

### 9.2 Harcképtelenség kiértékelése

```
harcképtelen(h) = bármely aktív státusz vagy helyzet
                  'letilt' hatást ad a 'harci_képesség' célra
```

### 9.3 Sérült státusz automatika (kötelező, minden kör végén)

```
inS3 = ép_használt > 2 × oszlopméret
inS4 = ép_használt > 3 × oszlopméret
cél_fok = inS4 ? 2 : inS3 ? 1 : 0
haldoklik → cél_fok = 3
→ aktív_státuszok-ban a "Sérült (X)" bejegyzés ehhez igazítása
```

### 9.4 Támadásszám korlátozás összegzése

```
támadások_effektív(h):
    n = származtatott.támadások
    HA "Plusz támadás" taktika aktív:  n += 1
    HA bármely hatás 'max_limit 1' a 'támadások_száma' célra:  n = MIN(n, 1)
    HA bármely hatás '−1 támadás' (szöveges) :  n = MAX(1, n - 1)
    return n
```

---

## §10 Fortélyok - mi gépi és mi nem

### 10.1 Gépi (numerikus módosító, a data layerben)

| Fortély | Módosító | Feltétel |
|---|---|---|
| Mesterfegyver | TÉ/VÉ/CÉ/SP +1/+2/+3 | adott fegyverre (`spec_elem`) |
| Gyors kezdeményezés | KÉ +2/+4/+6 | mindig |
| Harckeret növelés | harckeret +1/+2/+3, KÉ +1/+2/+3 | mindig |
| Kétkezes harc | harckeret +2/+3/+4 | `fegyverfogás == kétkezes` |
| Kétkezesség | harckeret +1 | kétkezes harc; kioltja a `Gyengébb kéz` Hátrány-1-et |
| Merevvértviselet | MGT_TÉ_büntetés −5/−10/−15 · 3.fok: VÉ +3 | merev páncél + lefedettség ≥ 70% |
| Pajzshasználat | TÉ/VÉ/SP +1/+2/+3 a pajzsra mint fegyverre; **és** a §3.12 tábla foka | `fegyver_kategória: pajzs` |
| Természetes páncél | SFÉ +3/+6/+9 | mindig (páncélviselettől független) |
| Harci akrobatika | 3.fok: TÉ/VÉ +3 | nem_merev páncél, effektív MGT ≤ 10, össz fegyverméret ≤ 3 |
| Belharcos | KÉ/TÉ/VÉ +1/+2/+2 · +2/+4/+4 | belharci helyzet + Közelharc + fegyverhossz ≤ 0 |
| Páros harc | TÉ/VÉ +2/+4/+6, KÉ +1 | `harci_helyzet: páros_harc` |
| Lovas / Léglovas harc | **0.fok: TÉ/VÉ −9** · 1-3.fok: +3/+6/+9 és Fegyverhossz +2 kategória | lovas/léglovas helyzet |
| Harci kocsihajtás | TÉ/VÉ +8/+12 | harci szekér |
| Gladiátor bestiái / közönsége | VÉ +3 / TÉ +3 | szörny elleni / közönség előtt |
| Fegyverrántás | ké_dobás Előny+1/+2 (E/H skálán lépés felfelé) | fegyverrántás helyzet |
| Orgyilkos | SP +1/+2/+3 és Előny+1/+1/+2 sebzésdobás | orvtámadás |
| Taktikafókusz: Roham | KÉ +5 | `taktika: roham` |
| Taktikafókusz: Visszafogott | `letilt` a taktika TÉ-jére; `enyhít 2` a sebzés-hátrányon; sebzés = fix alapsebzés | `taktika: visszafogott` |
| Helyhez kötve fejlesztése | `enyhít 1` vé_veszteség (1.fok) / té_dobás (2.fok) | helyhez kötve |
| Testőr | 0.fok: vé_veszteség ×2 · 1-2.fok: `enyhít 1` | VÉ kiterjesztés |
| Manőverfókuszok: Szike / Manőverfókuszok | manőver ellenpróba bónuszok | adott manőverre |

⚠ **0. fok = "Alapeset"**: néhány fortélynak van `fok: 0` bejegyzése, ami a **fortély
NEM birtoklásának** büntetését írja le (pl. `Lovas harc 0.fok: TÉ/VÉ −9`). Ezt akkor kell
alkalmazni, ha a harcosnak **nincs** meg a fortély, de a helyzet aktív. Ez a legkönnyebben
kihagyható szabály - ellenőrizd.

### 10.2 NEM gépi (kézi/narratív, nincs `módosítók` blokkja) - de a szimulációhoz kell

| Fortély | Hatás | Szimulációs teendő |
|---|---|---|
| **Harcos elme** | 1.fok: kör elején +1 VÉ · 2.fok: +2 VÉ · 3.fok: +2 és az előző körben elvesztett teljes VÉ (folyamatos Teljes Védekezés mellett) | §5.4 regeneráció |
| **Fárasztás** | Fárasztó taktikánál `+1` extra VÉ csökkentés. ❌ Zúzásban. Közelharc harcmodorban csak szintén Közelharcban küzdő ellenfél ellen | §6.5 A) ág |
| **Kaszabolás** | 1.fok: harcképtelenné tett ellenfél után +1 soron kívüli támadás közeli ellenfélre, max 1×/kör | §6.5 G) ág |
| **Elpusztíthatatlan** | 1.fok: 1 ÉP · 2.fok: 2 ÉP fordítható FP-vé sebesüléskor | §6.6 |
| **Hárítófegyver használat** | A hárítófegyver VÉ-je csak ezzel a fortéllyal érvényesül | §3.12 |

---

## §11 Referencia statblokkok (hitelesített)

### 11.1 REF-A - "Teszt karakter", 10. TSz (`test_karakter2.json`)

Ez a projekt egyetlen hitelesített teszt karaktere. A számok a `golden.test.ts`-ből
származnak, és a §3 formuláival kézzel visszaellenőrizve.

```
tsz 10
tulajdonságok: erő 3, edzettség 3, ügyesség 3, gyorsaság 3,
               intelligencia 1, emlékezet 0, önuralom 2, érzékenység 0
HM_TÉ 15, HM_VÉ 13, CM 1
képzettségek (harci): Kardvívás 8, Közelharc 6, Rombolás 4,
                      Fájdalomtűrés 7, Akrobatika 3
fortélyok: Mesterfegyver(2, "kard, lovag"), Mesterfegyver(1, "tőr"),
           Merevvértviselet 3, Harcos elme 1, Gyors kezdeményezés 2,
           Pajzshasználat 2, Harckeret növelés 1, Elpusztíthatatlan 1,
           Kaszabolás 2, Fárasztás 1
fegyverek: "Kard, lovag" (TÉ 6, VÉ 4, SP +6, Sebesség 8, V/S, Ph 1, Átütés 1, kardvívó)
           "Tőr"         (TÉ 2, VÉ 1, SP +1, Sebesség 6, S/V, Ph 0, közelharci)
páncél: lánc/sodrony, bronz, átlagos, idea 1, rongálódás 3, sisak igen,
        végtagvédettség 3, méret_illeszkedés "nem passzol"
pajzs: közepes
```

**Származtatott (levezetéssel):**

| Érték | Levezetés | Eredmény |
|---|---|---|
| ÉP | 28 + 3×4 | **40** |
| oszlopméret | 40 / 4 | **10** (S1: 1–10, S2: 11–20, S3: 21–30, S4: 31–40) |
| S-kat TÉ levonás | FT 7 → enyhítés 2 | S1 **0** · S2 **−1** · S3 **−4** · S4 **−7** |
| KÉ (rules.json köztes) | 0 + 3 + 1 + 10 | **14** |
| KÉ (tényleges) | 14 + GyKezd2 (+4) + Harckeret növ.1 (+1) | **19** |
| TÉ_alap | 10 + 3 + 3 + 3 + 15 | **34** |
| VÉ_alap | 30 + 3 + 3 + 13 | **49** |
| páncél_MGT | MAX(0, 8 + 2 + 4×1 + 3 − 3) | **14** |
| SFÉ_fizikai | 10 − 5 + 1 − 3 | **3** |
| SFÉ_energia | 10 − 5 + 1 − 3 | **3** |
| merevvért_TÉ_büntetés | lánc nem merev | **0** |
| páncél_lefedettség | torzó 50 + sisak 10 + 3×10 | **90 %** |
| manőver_alap | CEIL((15+13)/10) | **3** |
| manőver_pont | CEIL((8+6+4) / 10) × 2 | **4** |

**Fegyverenkénti harcértékek** (egyfegyveres, pajzs nélkül, taktika nélkül):

| Fegyver | TÉ | VÉ | SP (fix) | harckeret | támadások |
|---|---|---|---|---|---|
| Kard, lovag | 34 + 5 + 6 + 2 = **47** | 49 + 5 + 4 + 2 = **60** | 6 + 3 + 2 = **11** | MAX(0, 8+3−14+1) = **0** | **1** |
| Tőr | 34 + 3 + 2 + 1 = **40** | 49 + 3 + 1 + 1 = **54** | 1 + 3 + 1 = **5** | **0** | **1** |

*(A Tőr harcmodora Közelharc 6 → +3, MF fok 1 → +1.)*

**Variánsok** (ugyanez a karakter más fogásban):

| Felállás | TÉ | VÉ | SP | támadások |
|---|---|---|---|---|
| Kard, lovag - egyfegyveres | 47 | 60 | 11 | 1 |
| Kard, lovag + közepes pajzs (Pajzshaszn. 2 → VÉ+10 / TÉ 0) | 47 | **70** | 11 | 1 |
| Kétkezes: Kard, lovag + Tőr (fortély nélkül, 0.fok) | **49** | **61** | 11 | 1 |

*A kétkezes 0.fok: csak a nagyobb fegyver (kard) TÉ/VÉ + `−3/−3`, de a `mindkét_fegyver_értékei`
false; a golden érték TÉ 49 / VÉ 61 (össz fegyverhossz Kard 3 + Tőr 1 = 4 → fegyverlevonás FLOOR(4/2) = 2,
a harckeret így is 0-ra clamp-el, támadások 1).*

### 11.2 REF-B - Szimmetrikus hangolási alapeset

Hangolási tesztekhez ez a javasolt neutrális beállítás:

```
2 db REF-A klón, "Kard, lovag", egyfegyveres, páncél aktív, pajzs nélkül
→ mindkettő: TÉ 47, VÉ 60, SP+11, SFÉ 3, ÉP 40, KÉ 19, 1 támadás/kör
→ Fegyverazonosság (azonos fegyver)  →  sikertelen támadás VÉ csökk = 1 + k20P
→ Harcos elme 1 aktív  →  kör elején +1 VÉ
→ nincs taktika, nincs harci helyzet, nincs státusz
```

Ellenőrző jellemzők ehhez a felálláshoz (20 000 futás, ±0,5 % tolerancia):

| Metrika | Elvárt |
|---|---|
| Találati esély az 1. körben (VÉ 60 vs TÉ 47) | k20 ≥ 13 → **40 %** |
| Átlagos sebzés találatonként (SFÉ 3, túldobás nélkül) | 10,5 + 11 − 3 ≈ **18,5 ÉP** |
| 1:1 harc hossza | **≈ 3,8 kör** |
| 1:1 győzelmi arány | **50 / 50 %** |
| 1:2 - a magányos győzelmi aránya | **≈ 1 %**, ≈ 2,5 kör |
| 1:3 - a magányos győzelmi aránya | **≈ 0 %**, ≈ 1,7 kör |

### 11.3 REF-C - "Tank" (hosszú harc kikényszerítése)

```
REF-A alap, de: páncél = lemez / acél / mestermunka, idea 0, rongálódás 0,
                méret_illeszkedés = "passzol", sisak igen, végtagvédettség 3
→ SFÉ_fizikai = 20 + 0 + 0 − 0 = 20
→ páncél_MGT  = MAX(0, 10 + 0 + 4×1 + 0 − 3) = 11
→ merevvért_TÉ_büntetés = MAX(0, 11 − 15) = 0   (Merevvértviselet 3.fok)
→ Merevvértviselet 3.fok VÉ+3 aktív (merev + lefedettség 90 % ≥ 70)
→ TÉ 47,  VÉ 63,  harckeret = MAX(0, 8+3−11+1) = 1  →  támadások 1
```

Ez a felállás 8–10 körös harcokat ad, ahol a VÉ-csökkentő mechanikák tényleges súlyt kapnak.

### 11.4 REF-D - "Pribék" (~5. TSz zsoldos), aszimmetrikus teszthez

Túlerő-forgatókönyvekhez kell egy olyan harcos, aki a REF-A hőst **nem tudja eltalálni**.
Ez a szabály által leírt eset („a pribékek kifáraszthatják a vadat, míg vezetőjük felkészül").

```
tsz 5 · erő 2, edzettség 1, ügyesség 1, gyorsaság 1, intelligencia 0
HM_TÉ 7, HM_VÉ 6 · Kardvívás 5 (bónusz +2) · Fájdalomtűrés 0 (enyhítés 0)
fegyver: "Kard, hosszú" (TÉ 4, VÉ 4, SP +4, Sebesség 7, Ph 1, Átütés 0)
páncél: bőr, nem fém, átlagos, idea 0, rongálódás 0, passzol, sisak nincs, végtagvédettség 0
fortélyok: nincs
```

| Érték | Levezetés | Eredmény |
|---|---|---|
| ÉP | 28 + 1×4 | **32** (oszlopméret 8) |
| KÉ | 0 + 1 + 0 + 5 | **6** |
| TÉ | (10+2+1+1+7) + 2 + 4 | **27** |
| VÉ | (30+1+1+6) + 2 + 4 | **44** |
| SP | 4 + 2 | **6** |
| páncél_MGT | MAX(0, 5 + 0 + 0 + 0 − 2) | **3** |
| SFÉ_fizikai | 7 + 0 + 0 − 0 | **7** |
| harckeret / támadások | MAX(0, 5+1−3) = 3 → 1 + FLOOR(3/7) | **3 / 1** |
| S-kat TÉ levonás | FT 0 → enyhítés 0 | S2 **−3** · S3 **−6** · S4 **−9** |

**A kritikus tulajdonság**: `TÉ 27 + max k20 (20) = 47 < REF-A VÉ 60`.
A pribék a harc elején **fizikailag nem tudja eltalálni** a hőst. A hős VÉ-jének 13 pontot
kell esnie, hogy egyáltalán (csak 20-ason) találjon. Ezért a pribék támadásának teljes
hozama `1 + k20P` VÉ csökkentés és **nulla sebzés**.

---

## §12 Célválasztás és felállás-kezelés

```
célválasztás(támadó):
    ellenfelek = [h : h.oldal != támadó.oldal, h.él, nem harcképtelen]
    ha üres → null
    politika (a szimuláció paramétere, dokumentálni kell):
      - "random"          → egyenletes választás   ← DEFAULT hangolási tesztekhez
      - "leggyengébb"     → min ép_hátralévő
      - "legsebezhetőbb"  → min VÉ_aktuális
      - "fókusz"          → az első cél, amíg él
```

⚠ A `random` politika a hangolási tesztek default-ja, mert nem visz be taktikai bias-t.
Bármely más politika **rövidíti** a harcot, tehát a modellek közti különbséget csökkenti.

**Túlerő-kezelés**: a szabályrendszer 1:N esetén **nem** ad külön büntetést a bekerítettnek.
A túlerő hatása pontosan az, hogy több támadás csökkenti a VÉ-t körönként - ez a rendszer
szándékolt terve (`md/064_02_03`). Ne adj hozzá kitalált bekerítési büntetést.
Ami legitim: `Hátulról támadás` / `Mögékerülés` manőver / `Közrefogás` a túlerőben lévő
oldalnak, ha a narratíva indokolja - de ezt jelöld a teszt paramétereként.

### 12.1 ⚠ MÓDSZERTANI CSAPDA: azonos klónok félrevezetnek

Minden olyan mechanika hangolásánál, aminek az értéke a **találati esélytől** függ,
az azonos klónokkal végzett teszt **szisztematikusan alulértékeli** a mechanikát.

Konkrét eset (Fárasztás taktika, 2026-09-10):

| Felállás | Fárasztás a puszta támadáshoz képest |
|---|---|
| 1:3, három azonos REF-A klón | **dominált** - a fárasztó csapat rosszabbul jár (97,7 % vs 100 %) |
| 1:3, REF-A vezető + 2 REF-D pribék | **jobb** - a fárasztó csapat jobban jár (88,9 % vs 82,6 %) |

Az ok: a REF-A klón támadása `1,95–2,16` VÉ-t **és** ~8 ÉP-t hoz, tehát a Fárasztásra
váltás nagy sebzésveszteség. A REF-D pribék viszont **nem tudja eltalálni** a hőst, tehát
a támadása `1,6` VÉ-t és `0` ÉP-t hoz - nincs mit feláldozni.

**Szabály**: ha egy taktika/fortély értéke azon fordul, hogy a használó tud-e sebezni,
a hangolási tesztnek **tartalmaznia kell aszimmetrikus felállást is**. Az azonos klónos
teszt önmagában nem elégséges bizonyíték.

---

## §13 Ambiguitás-regiszter - ahol a szabály nem dönt

Ezek a pontok a szabálykönyvből **nem** dönthetők el egyértelműen. Minden szimulációnak
explicit döntést kell hoznia, és a döntést jelentenie kell az eredménnyel együtt.

### 13.1 A sikertelen támadás VÉ csökkentésének kockaforrása ✅ LEZÁRVA 2026-09-26

A `1 + k20P` VÉ csökkentésnél a `k20P` mindig a már eldobott támadó dobás (a k20, ami a
találat/tévesztést eldöntötte) páros/páratlan részéből jön - **közös kocka**, nincs külön
dobás. Minden hangolási eszköz (`harcszimulator.py`,
`harcszimulacio_selftest.py`, `harci_laz_*.py`, `sfe_hangolas.py`) ezt implementálja.

### 13.2 Kezdeményezés holtversenye

`md/064_02_01`: azonos KÉ esetén "egyszerre támadnak, csapásuk egyszerre érkezik".
→ **Döntés**: mindkét csapás végrehajtódik; ha az egyik meghal, a csapása **akkor is** üt.

### 13.3 "Hasonló tudású vagy erősebb ellenfél" a Győzelmi szabályhoz

Nincs mérőszám. **Javasolt proxy**: `ellenfél.tsz >= saját.tsz − 1`.

### 13.4 Kiváró taktika átengedett kezdeményezése

"Átengedett KÉ" + "TÉ+3 az első visszatámadásra, ha nem kapott sebet". A "visszatámadás"
körön belüli vagy következő körös, nincs kimondva.
→ **Javasolt**: a harcos a kezdeményezési sor végére kerül; ha a sorára érve nem kapott
sebet ebben a körben, `TÉ +3` az első támadására.

### 13.5 Roham / Öngyilkos roham "első oda-vissza csapás" hatóköre

→ **Javasolt**: a rohamozó 1. támadása + a célpont válaszcsapása. Utána a taktika lejár
(`roham_elhasznált = true`), a körön belüli további támadások normál értékkel.

### 13.6 Sebzéstípus választása

A `V/S` fegyvernél a támadó dönt. Hangolási tesztekben legyen **elsődleges** (nincs
Hátrány), kivéve ha kifejezetten a másodlagos sebzést vizsgálod.

### 13.7 Vérzés ütemezése

`md/064_02_08`: "a szituációtól és a KM szavától függ". Vérzés státuszok:
közepes -2 ÉP/kör, erős -4 ÉP/kör (amíg el nem állítják).
→ Hangolási tesztekben **kikapcsolva**, hacsak nem tárgya a vizsgálatnak.

### 13.8 Manőverek

A manőverek ellenpróba-alapúak (`Manőver Alap + MP + k10` vs `Nehézség + ellenfél
Manőver Alap`), MP költséggel, max 1/kör. Egy hangolási szimulációban **hagyd ki**,
kivéve ha a manőver a vizsgálat tárgya - a variancia amit bevisz nagyobb, mint a
legtöbb hangolási különbség.

### 13.9 Teljes Védekezés: mit jelent az `1 + k20P`? ✅ LEZÁRVA 2026-09-27

`md/065_02` Teljes Védekezés:

```
VÉ:+8, folyamatos hátrálás
Nem támadhatsz, nem varázsolhatsz
Ellenfél VÉ csökkentés: (1 + k20P)
  + "Fárasztó taktika" bónuszuk megmarad
```

**Az irány tisztázott**: a `bónuszuk` birtokos alak és a 317. sor jegyzete alapján ez az
**ellenfelek által a Teljes Védekezőn okozott** VÉ csökkentés, nem fordítva.

**Döntés**: az `1 + k20P` **fix** érték - a Teljes Védekezés normalizálja a rajta okozott
VÉ csökkentést Fegyverazonosság szintre, azaz **semlegesíti az ellenfél Fegyverelőnyét** (a
`2 + k20P`-t is `1 + k20P`-re fogja), hasonlóan ahhoz, ahogy a `Közrefogás` helyzet teszi.
A méretkülönbség módosító a 317. sor szerint továbbra is hozzáadódik/levonódik.

**Szimulációs kezelés**: `fegyverviszony` felülírása `fegyverazonosság`-ra a Teljes
Védekezőt támadó minden ellenfélre; méretkülönbség és Fárasztás bónusz továbbra is hat.

### 13.10 `cél_páncél` extrák: SP- és SFÉ-ág lezárva, VÉ-ág nyitott

A `cél_páncél` fegyver-extrák a dobás pillanatában ismert ellenfél-páncélosztálytól függenek.

**Lezárva (SP-ág)**: a sebzésjelleg × páncél mátrix és a `cél_páncél` SP-hatású extra
(pl. `panceltalant_jobban_sebez` +3 SP vérttelen célon) a Sebzés dobásba van bekötve, a
kötelező "Ellenfél páncél" választón keresztül (§6.5.1).

**Lezárva (SFÉ-ág, sim)**: a `sfe_duplazodik` (Meneth, Karambit, Korbács, Ostor) a találatkor hat, előbb a
szorzó, aztán az Átütés (`találatSFÉ`). A webapp nem ismeri a cél SFÉ-jét, ott az "Extrák" lista jelzi.

**Nyitott (VÉ-ág)**: a `pocsek_vedekezo_pancelos_ellen` (Béltépő) VÉ-hatású extra NINCS bekötve.
Koncepcionális kérdés: a statikus fegyver-VÉ nem függhet dobásonként változó ellenfél-páncéltól. Feloldás: külön
"feltételezett ellenfél páncél" harc-szintű state, vagy `cél_páncélosztály` context a
feltétel-dispatchbe. Döntést igényel (DEVSTATE TODO, STUDY 3g).


---

## §14 Kívül eső hatókör

Ez a spec **nem** modellezi (tudatosan):

- **Távharc** (CÉ, Osztó, hatótáv, lövedékek) → `engine_spec.md §17`
- **Mágia**, Aura, Mágiaellenállás → `engine_spec.md §34`, `md/100_magiarendszer.md`
- **Harc alakzatban** → `engine_spec.md §28` (NEM IMPLEMENTÁLT, terv)
- **Manőverek** teljes ellenpróba-rendszere → `engine_spec.md §21.4`
- **Méreg**, betegség → `engine_spec.md §39` (terv)
- Mozgás, távolságok, terep, nekifutás geometriája
- Képzettség- és tulajdonságpróbák (kivéve az S4 ájulás- és haldoklás-próbát)
- Karakteralkotás, KP, HM/CM limitek

---

## §15 Önteszt - futtatható állítások

Egy szimulátor akkor tekinthető hitelesnek, ha **mind a 16 állítás** teljesül.
Ezek a `golden.test.ts` értékeivel és a §3 formuláival vannak összehangolva.

**Futtatható referencia-implementáció**: `code/balance/harcszimulacio_selftest.py`
(a data layerből olvassa a táblákat, nem hardcode-olja - ha egy YAML változik, a teszt bukik).

```bash
cd /repo/github/szilank.code && python3 code/balance/harcszimulacio_selftest.py
```

### Statikus (deterministic)

```
A1   ÉP(edzettség=3)                                  == 40
A2   S-kategória(ép_használt=10, oszlopméret=10)      == 1
A3   S-kategória(ép_használt=11, oszlopméret=10)      == 2
A4   sebesülés_TÉ_levonás(kat=3, FT_enyhítés=2)       == -4
A5   REF-A "Kard, lovag": TÉ==47, VÉ==60, SP==11, támadások==1
A6   REF-A "Tőr":         TÉ==40, VÉ==54, SP==5
A7   REF-A páncél_MGT==14, SFÉ_fizikai==3, merevvért_TÉ_büntetés==0
A8   k20P(5)==0 és k20P(16)==1 és k20P(10)==2 és k20P(20)==2
A9   sebzésElőny(15)==0, sebzésElőny(16)==1, sebzésElőny(20)==2
A10  netÉH([előny+2, előny+2])                        == 2      # clamp!
A11  túl_bónusz(túldobás=11)                          == 6      # 3 × FLOOR(11/5)
A12  computeVÉ(base=10, bónusz=0, taktika=-5, csökk=50) == 0    # alsó clamp
```

### Statisztikai (20 000 futás, ±0,5 % / ±0,1 kör)

```
B1   REF-B 1:1, mindkettő támad   →  győzelem 50/50 %,  hossz ≈ 3,81 kör
B2   REF-B 1:3, mindenki támad    →  a magányos ≈ 0 %,  hossz ≈ 1,7 kör
B3   E[sebzés | találat, SFÉ 3, túldobás 0]            ≈ 18,5
B4   P(találat | VÉ 60, TÉ 47, éh 0)                   == 0,40 pontosan
```

### Regressziós csapdák - amit ezek fognak el

| Állítás | Amit elkap |
|---|---|
| A2 / A3 | Off-by-one az S-kategória határon (`>` vs `>=`) |
| A4 | A Fájdalomtűrés pozitívba fordítja a levonást (hiányzó `MIN(0,...)`) |
| A5 | Elmaradt Mesterfegyver vagy harcmodor bónusz |
| A10 | Hiányzó Előny/Hátrány clamp → túl sok kocka |
| A11 | A túldobás bónusz limitálása (nincs felső limit!) |
| A12 | Negatív VÉ (a `MAX(0, ...)` elhagyása) |
| B1 | Asszimetria szimmetrikus felállásban → sorrend- vagy könyvelési hiba |
| B3 | Az SFÉ kimaradt, vagy kétszer vonódott le |

---

## §16 A szabályrendszerben talált következetlenségek

Ezeket a spec írása közben találtam. **Nem javítottam** semmit - ha valamelyiket
javítani kell, kérj rá külön döntést.

| # | Hely | Probléma |
|---|---|---|
| 2 | ~~`data/sources/taktikak.yaml` - Fárasztás~~ | ✅ **LEZÁRVA (2026-10-02 revalidálás).** A `3 VÉ` MÁR a data layerben van, strukturált `hatások`-ként: `{hatás: override, érték: 3, cél: vé_csökkentés}` + `{hatás: flat, érték: 1, cél: vé_csökkentés, feltétel: harci_helyzet:fegyverelőny}`. A webapp a `ve-csokkentes-calc.ts`-ben számolja. A `módosítók: {}` üres, de a `hatások:` lista hordozza az adatot. (A VÉ-csökkentés data-layer munka óta megoldott, a regiszter nem frissült.) |
| 3 | ~~`engine_spec.md §21.1` tábla~~ | ✅ **LEZÁRVA (2026-10-02).** A Fárasztás sora korábban frissült (3); a Teljes Védekezés `VÉ:+6` → `VÉ:+8` most javítva (`taktikak.yaml` és `md/065_02`: `+8`). A §21.1 tábla szinkronban a data layerrel. |
| 4 | ~~`engine_spec.md §13`~~ | ✅ **LEZÁRVA (2026-10-02).** A spec `pajzs_TÉ_büntetés` / `pajzs_TÉ_mérséklés` (nem létező) konstansokra hivatkozott; javítva a tényleges `pajzs_hatások[méret][fok]` 2D táblára (`pancel-calc.ts → calcFogas`, szabálykönyv: `pajzshasznalat.md` mátrix). Érintett és frissített: `§13` (fő formula), `§6` (VÉ note), `§27` (Fegyverfogás), `§22.10` (cél-konvenció). A `pajzs_TÉ_mérséklés` fogalom sehol nem létezik többé. |
| 5 | ~~`golden.test.ts`~~ | ✅ **LEZÁRVA (2026-10-02 revalidálás).** A "Kard, lovag" teszt címe és az `expect` MOST egyezik (`VÉ=62` mindkettőben). A korábbi 61/60 eltérés a v2 migráció újraszámolt golden értékeivel megszűnt. |
| 7 | ~~Szabálykönyv-szintű~~ | ✅ **LEZÁRVA (2026-10-02 revalidálás).** A `1 + k20P` jelentése minden rétegben definiált: `k20P` = k20 páros/páratlan része ∈ {0,1,2} (`md/006`); Teljes Védekezésnél az elszenvedett VÉ-csökkentés `1 + k20P` + Fárasztó bónusz + méretkülönbség (`md/065_02`); a motor-szabály a §13.9-ben explicit (fegyverhossz-viszonytól függetlenül); `dice.ts → k20P(r)` implementálja (10/20→2, páratlan→0, páros→1). A homály a 2026-09-26/27-es k20P szabálydöntéssel megszűnt; a regiszter nem frissült. |
| 8 | ~~**Webapp hiba**~~ | ✅ **LEZÁRVA (2026-10-02 revalidálás).** A fegyver Idea MOST implementálva: `fegyver-calc.ts → buildFegyverRows` per-fegyver `ideaDelta(fp.idea, fDef.idea_default, fegyverIdeaTabla)`-t számol, a `calcFegyverResults` pedig `m.TÉ/VÉ/SP += ih`-t alkalmaz (Modell 2, idea_default-hoz képesti delta). A `fegyver_idea_tabla.json` él. (A v2 fegyvermigráció bekötötte; a regiszter nem frissült.) **Megmaradó rés:** nem-0 Idea tesztlefedettség hiányzik (a golden tesztek fegyverei `idea: 0`) - opcionális teszt-kiegészítés. |
| 9 | Data layer / automatizmus | ⚠ **NYITOTT → TODO (revalidálva + átminősítve 2026-10-02).** A két státusz (`Fegyver/Pajzs akadályoztatása`, `Páncél akadályoztatása`) HARCÉRTÉK-hatása MÁR kész (MGT→harckeret §9, merevvért→TÉ §12, felszerelés §15). A PRÓBA-oldali hatás (MGT sávosan Hátrány a Fizikai próbákra) HIÁNYZIK - a próba-EH csak `aktív_státuszok`-ból jön. **Döntés:** NEM kézi `statuszok.yaml` entry (duplikálná az ismert MGT-t), hanem COMPUTED automatizmus (mint §33 Sérült auto). TODO: `engine_spec §33.1` + DEVSTATE "MGT → próba-Hátrány automatizmus". |
| 10 | ~~Adat-inkonzisztencia~~ | ✅ **LEZÁRVA (2026-10-02 revalidálás).** A v2 fegyveradat (`fegyverek_v2.json`) egy fegyveren belüli módokkal modellezi a 1K/2K-t (nincs külön `(1K)/(2K)` sorpár, `MK_pár: None`). A revalidáció szerint `Kard, Slan` (1K TÉ7/VÉ7 Átütés1 → 2K TÉ5/VÉ5 Átütés0) és `Mara-sequor` (TÉ8/VÉ8 → TÉ6/VÉ6) EGYSÉGESEN a `-2/-2` + Átütés-megszűnés szabályt követi. A regiszter panaszolt eltérései (ΔVÉ -1, Átütés marad) a v2 adatban nincsenek. |

---

## §17 Változásnapló

| Dátum | Változás |
|---|---|
| 2026-12-03 | **Egy VÉ-csökkenés számláló** (KM pontosítás): a találat `VÉ:-3`-ja is ideiglenes, ugyanúgy regenerálódik és pihenéskor eltűnik; az `S2`-`S4` nem okoz VÉ csökkenést. A `vé_fáradás` / `vé_seb` kettős könyvelés megszűnt (§0, §2, §5.1, §5.3, §5.4, §5.6, §6.5, §10, §11.2). Az md (`harcos_elme`, `064_02_09`) és a Python szimulátorok (`harcszimulacio_selftest.py`, `harcszimulator.py`) igazítva. Mért hatás: REF-B 1:1 hossz 3,65 → 3,81 kör (B1 elvárás frissítve), 1:2 ≈1 % / 2,5 kör és 1:3 ≈0 % / 1,7 kör változatlan; a fegyvergenerátor tükör-harca 4,81 → 5,02 kör. |
| 2026-10-26 | **REF-A/REF-B páncél SFÉ 5 → 3.** A tesztkarakter (`data/karakter/test_karakter2.json`) páncél-Ideája 3 → 1 lett (a lánc/sodrony `idea_plusz_minusz: 1` korlátja miatt a 3 érvénytelen volt). Az önteszt a szabályhoz igazodik: A7 SFÉ==3; a REF-B SFÉ-je mostantól a REF-A páncéljából jön (nem beégetett); B1 hossz ≈3,65, B2 hossz ≈1,7, B3 ≈18,5, 1:2 ≈1 % / 2,5 kör (20 000 futásból mérve). Egyúttal a fortély-lookup id-alapú lett (séma v3). |
| 2026-10-02 | **Ambiguitás-regiszter teljes revalidálás.** A "nyitott" tételek újraellenőrzése a jelenlegi kód/data ellen: a 2 (Fárasztás VÉ data layer), 5 (golden Kard lovag cím), 7 (`1+k20P` jelentése), 8 (fegyver Idea), 10 (MK sorpár) ELAVULT → LEZÁRVA (a v2 fegyvermigráció + a k20P/VÉ-csökkentés szabálydöntés megoldotta, a regiszter nem frissült). 3 javítva (§21.1 Teljes Védekezés +6→+8). **Egyedül a 9. tétel maradt valóban nyitott** (Fegyver/Pajzs + Páncél akadályoztatása státuszok hiányoznak a `statuszok.yaml`-ból). |
| 2026-10-02 | **Ambiguitás-regiszter 4. tétel LEZÁRVA: pajzs TÉ büntetés.** Az `engine_spec.md` a nem létező `pajzs_TÉ_büntetés` / `pajzs_TÉ_mérséklés` konstansokra hivatkozott; javítva a tényleges `pajzs_hatások[méret][fok]` 2D táblára (szabálykönyv: `pajzshasznalat.md` mátrix, Alapeset -3/-6/-9 ... 3.fok 0/0/0). Érintett engine_spec §-ok: §6, §13, §27, §22.10. Spec-only változás (kód/data már helyes volt). |
| 2026-09-27 | **A sikertelen támadás VÉ csökkentése `k20P`-t használ** (k20 páros/páratlan része, `10`/`20`→2) - a 2026-09-26-i éles szabálydöntés (`md/006`, `md/064_01`, `md/064_02_03`, `md/064_03`, `md/065_01_04`, `md/065_02`) átvezetve. Érintett a jelen fájlban: §4 kockajelölés, §5.3 formula, §7 táblázat, §11 referencia statblokk, §13.1/§13.9, §16 A8 önteszt. Átvezetve a `code/balance/fegyvergenerator_harcszimulator.py`, `harcszimulacio_selftest.py`, `harci_laz_csapat.py`, `harci_laz_egyesitett.py`, `harci_laz_hangolas.py`, `sfe_hangolas.py` szkriptekbe is. |
| 2026-09-10 | **Fárasztó taktika hangolás: `2 VÉ` → `3 VÉ`.** Indok: aszimmetrikus túlerőben (REF-A vezető + 2 REF-D pribék egy REF-A hős ellen) a `2`-es érték a pribéknek csak `+0,40 VÉ/kör`-t ad a hasztalan támadáshoz képest (`1,60`), a `3`-as `+1,40`-et. A hangolás után a taktika szimmetrikus felállásban továbbra is dominált (nincs degenerált dominancia), aszimmetrikus túlerőben viszont `+6,4` százalékponttal jobb a puszta támadásnál. Érintett: `md/065_02:175`, `md/064_01:169`, `md/065_03:266` (alakzat fix érték), `taktikak.yaml`, `engine_spec §21.1` + `§28.9`, jelen spec §6.5 + §7. |
| 2026-09-10 | Első verzió. Forrás: `engine_spec.md §3–§27`, `md/060–069`, `md/081–082`, `data/tables/*.json`, `golden.test.ts`, `combat-roll-info.ts`, `fegyver-calc.ts`, `pancel-calc.ts`, `taktika-calc.ts`, `dice.ts`, `shared.ts`, `ep-logic.ts`. |
