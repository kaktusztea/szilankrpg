# Headless szimuláció (sim) - interfész spec

> Cél: komplett próbák, (később) harcok és hatás-mechanizmusok lejátszása GUI nélkül, külső teszter AI vagy
> script vezérlésével, a webapp SAJÁT szabálymotorjával (nem újraírt szabályokkal).
> Kód: `web/karakter/src/sim/`. Állapot: F1 (Tulajdonság- és Képzettségpróba) + F2 (közelharci kör). Ütemterv: DEVSTATE „Headless sim”.
> A harc szabálylogikája: engine_spec §44. Használati kézikönyv AI agenteknek / scripteknek: `sim_agent_manual.md`.

## Elv

- **Eseménynapló + tiszta feloldás**: `végrehajt(világ, lépés, n, data) → { világ, bejegyzés }`. A `scenario` (forgatókönyv)
  a kiinduló állapot, a `journal` (napló) a lépések sora; bármely lépés utáni állapot = kiinduló állapot + napló.
- **Egy forrás**: a szabálylogika az `engine/`-ben él, és a webapp popupjai is ugyanezt hívják
  (próbák: `engine/proba/proba-allapot.ts`). A `sim/` csak bemenet-ellenőrzés + bekötés + napló.
- **Determinisztikus**: minden lépés kockái a (`seed`, lépés-sorszám) párból jönnek (mulberry32), így egy lépés
  önmagában is reprodukálható. A lépés `dobások` mezője kötelező kockaértékeket ad (what-if, visszajátszás).
- **Szigorú bemenet**: ismeretlen lépés-típus / mező / harcos / képzettség / tábla-sor → hiba (`{ "hiba": "..." }`),
  nem csendes alapérték.

## Futtatás

```bash
cd web/karakter
npm run sim:build                     # → dist-sim/sim.mjs (önálló Node ESM, függőség nélkül)
node dist-sim/sim.mjs run     <forgatókönyv.json> <lépések.json> [--naplo napló.json]
node dist-sim/sim.mjs step    <forgatókönyv.json> [--naplo napló.json]    # JSONL: soronként 1 lépés be, 1 bejegyzés ki
node dist-sim/sim.mjs replay  <forgatókönyv.json> <napló.json>            # exit 1, ha a mai szabály mást ad
node dist-sim/sim.mjs allapot <forgatókönyv.json> <napló.json> [--lepes N] [--harcos id]
node dist-sim/sim.mjs ellenoriz <csapat.json | forgatókönyv.json>     # keretek + harcértékek tagonként; exit 1 keret-túllépésnél
node dist-sim/sim-mcp.mjs [--data <dir>]                              # MCP szerver (stdio), l. "MCP szerver (F4f)"
```

- `step --naplo`: a meglévő naplót előbb visszajátssza (folytatás), minden lépés után kiírja. Így egy AI lépésenként
  külön folyamatot is indíthat: `echo '<lépés>' | node dist-sim/sim.mjs step f.json --naplo n.json`.
- `allapot --harcos`: a harcos karakter JSON-ja az adott lépés után - a webappba betölthető (időutazás GUI-munka nélkül).
- `--data <dir>`: a repo `data/` mappája (alapból a bundle mellől: `../../../data`).
- Kimenet: JSON a stdout-on; hiba: `{ "hiba": "..." }` a stderr-en, exit 2 (bemenet-hiba) / 3 (belső hiba).
- Cowork VM: a build előtt a Linuxos `NODE_PATH` kell (l. AI steering).
- Teszter-futások naplói: repón kívül. A repóban csak a golden naplók élnek.

## Forgatókönyv (`*.forgatokonyv.json`)

```json
{
  "seed": 20261203,
  "kör": 0,
  "leírás": "big picture: mi történik (szabad szöveg)",
  "szituáció": "eses_magasbol",
  "környezet": {},
  "harcosok": [
    { "id": "teszt", "oldal": 0, "pozíció": null, "karakter": "../../data/karakter/test_karakter2.json" },
    { "id": "tőrös", "oldal": 1, "karakter": "../../data/karakter/test_karakter2.json", "njk": "átlag",
      "módosít": { "fegyverek.0.alap": "Tőr", "tulajdonságok.erő": 1 } }
  ]
}
```

- `karakter`: beágyazott karakter JSON (séma v4) vagy útvonal a forgatókönyv fájlhoz képest. Betöltéskor a webapp
  validálója ellenőrzi (`validateKarakter` + `validateKarakterData`). A harcos „work példánya” maga a karakter:
  a `session` a futásidejű állapot (státuszok, taktikák, VÉ csökkenés, sebek...).
- **Automatikus státuszok** (mint az appban a `useAkadalyStatusz` / `useSérültStátusz` hook): Akadály → Fizikai, ÉP → Sérült.
  Betöltéskor felkerülnek; lépés után csak akkor alkalmazódnak újra, ha a forrás célszintje változott - így a kézi
  státusz-módosítás (pl. `beállít`) megmarad, mint az appban. A naplóban külön `változás` sor, `"ok": "auto: fizikai"`.
  Az Akadály csak 1 nap viselet után hat (md/010_03_07): a hiányzó `felszerelés.úton` = nincs úton (mint az appban),
  bekapcsolni a karakterfájlban vagy `módosít: { "felszerelés.úton": true }`-val lehet.
- `módosít` (F4g, heterogén csapat egy sablonból): `{ "mező.útvonal": érték }` a karakter (sablon) egy-egy létező mezőjére,
  mint a `beállít` lépés (tömbindex is: `fegyverek.0.alap`); új mezőt nem vesz fel. A validáció a módosítás után fut.
- `njk: "átlag"`: Átlag NJK, 0 MP (md/066_02 „NJK Manőver Pontok”; a `--tiszta` után is). Nélküle a karakter saját MP-je
  (JK, illetve Erős / Kalandozó / Őrszem NJK).
- `oldal`: csapat-index. `pozíció`, `környezet`, `szituáció`: a sim ma még nem értelmezi (F2 / F3), csak hordozza.
- `csapatok` (F4g): `[{ "oldal": 0, "fájl": "kalozok.csapat.json" }]` - csapatfájlok (`data/schemas/csapat.yaml`: név,
  leírás?, kérés?, tagok: `id`, `szerep?`, `njk?`, `karakter` (teljes karakter JSON vagy útvonal)), a `harcosok` után
  hozzáfűzve; az id-k együtt is egyediek. Ismeretlen mező = hiba. Egy csapatfájl magában is forgatókönyv (minden tag a
  0. oldalon). A harcos `njk`: `""` / `átlag` (0 MP) / `erős` / `kalandozó` / `őrszem`; `szerep`: szabad szöveg (a
  `jelenet`-ben is).
- **Karakteralkotási keretek** (`engine/keret/szabalyhuseg.ts` `keretHibák`, a szerkesztő piros jelzései): KP, primer keret,
  tulajdonság pont, tulajdonság faj-határ, képzettség max szint, CM, HM összeg, HM aszimmetria, fortély max fok és felvételi
  követelmények (képzettség, fortély, tiltó fortély, faj - a Fortélyok fül sor-jelzésével azonos, `keret/fortely-kovetelmeny.ts`;
  a felszerelési / használati feltételek nem felvételiek). Betöltéskor figyelmeztetés a
  stderr-en, `--szigoru` mellett hiba; részletek: `ellenoriz`.

## Lépések

Közös próba-mezők (Tulajdonság- és Képzettségpróba):

| Mező | Jelentés |
|---|---|
| `ki` | harcos id |
| `nehézség` | célszám; `-1` = rejtett (csak az összeg) - VAGY `ellenpróba: true` (pontosan az egyik kell) |
| `összetett` | Összetett próba másodlagos dobásainak száma (0-`összetett_max_másodlagos`; ellenpróbával nem) |
| `eh` | kézi Előny/Hátrány szint (-2..+2); elhagyva a forrásokból |
| `módosító` | dobásmódosító (KM döntése), a bázishoz adódik (Lehetetlen / Biztos siker is ezzel számol) |
| `érzék` | alkategóriás státuszhoz (Érzékvesztés): elhagyva automatikus (az első érintett), `null` = egyik sem |
| `szituációs` | bekapcsolt helyzetfüggő státusz-sorok kulcsai (az eredmény `szituációs[].kulcs`-ából) |
| `dobások` | kötelező kockaértékek dobás-sorrendben (E/H-nál minden kocka külön; a többit a seed dobja) |

`tulajdonságpróba`: + `tulajdonság` (kulcs, pl. `erő`), `fortélyBónuszok` (bekapcsolt sorok indexei az eredmény
`fortélyBónuszok` listájából).

`képzettségpróba`: + `képzettség` (kulcs, `harcmodor/kardvívás`; nem felvett → képzetlen próba; `''` = általános képzetlen),
`tulajdonság`, `kiterjesztések` (kiterjesztő fortély id-k), `helyzetfüggő` (`{ kategória: sorindex | [sorindexek] }` -
egyválasztós / többválasztós tábla; a táblák az eredmény `módosítóTáblák` mezőjében), `helyettesítés` (felvett képzettség kulcs),
`vállalás`, `fizikai` (általános képzetlen próbánál: fizikai, nincs -3).

`beállít`: `{ ki, mező, érték }` - a karakter egy LÉTEZŐ mezőjének felülírása pont-elválasztott úttal
(`session.aktív_státuszok`, `tulajdonságok.erő`, `fortélyok`). Új mezőt nem vesz fel.
`session.aktív_taktikák`: a webapp-választó szabályai szerint ellenőrzi (`taktikaTiltásOka`, elérhető fok:
`getExtraFokok`, VÉ-plafon: `véTúllép`, kötelező társ: `kötelezőTársak`); tiltott választás = `SimHiba`. Kiváró több harcképes ellenfél ellen: hiba. A forgatókönyv `módosít` mezőjét nem ellenőrzi. `kombóSzabad: true`: nincs ellenőrzés (a kombókereső nem-`mai` szabálymódja; a megkötéseket és a ±VÉ-t ott a kombó-generálás tartja).
Kiváró TÉ +3: csak a kör 1. támadására, és csak ha a kezdeményezés óta nem kapott sebet (`harc.kiváróSeb`); különben a csapás Kiváró nélkül számol.

`kör_vége`: kör számláló +1; a le nem adott támadások elvesznek (eredmény: `kimaradtTámadások`).

### Szituációk és ellenpróba (F3, md/150)

Adat: `data/sources/szituaciok.yaml` (séma: `schemas/szituacio.yaml`) - az md/szituaciok gépi kivonata; az md az éles
forrás, a gate (`gen/szituaciok.py`) a yaml nehézség- és módosító-értékeit az md-ben
(a próba `forrás` md-jében, ha van) keresi. Ugyanez a fájl adja a
képzettség / fortély "Kapcsolódó szituációk" linkjeit (`kapcsolódik`).

`szituáció`: `{ szituáció, ág?, ki, tulajdonság?, sor? | nehézség?, módosítók?, ellenfél?, darab?, + próba-opciók }`
- `ág`: a szituáció próba-ágának id-je (egy ágnál elhagyható); `tulajdonság`: ha az ág többet kínál; `képzettség`: ha az ág
  csak az alapot adja ("harcmodor" → `harcmodor/kardvívás`), az elem.
- `sor`: a nehézség-tábla sorindexe; tábla nélküli ágnál `nehézség` (a KM adja).
- `módosítók`: az ág nevesített dobásmódosítói (egy `csoport`-ból egy), összegük a próba `módosító`-ja.
- Ellenpróbás ágnál `ellenfél: { ki, tulajdonság?, módosítók?, + próba-opciók }`, `darab`: összetett ellenpróba (páratlan, 1-9).
- Próba-opciók (mindkét félnél): `eh`, `érzék`, `szituációs`, `összetett`, `kiterjesztések`, `helyzetfüggő`, `helyettesítés`,
  `vállalás`, `fizikai`, `fortélyBónuszok`, `módosító` - a próba-lépés ellenőrzésével.
- Eredmény: `szituáció`, `ág`, `nehézség` (`{érték, feltétel}`) / ellenpróbánál `módosítók: {próbázó, ellenfél}` + a próba
  eredménye, ill. az ellenpróba eredménye.

`ellenpróba`: `{ próbázó, ellenfél, darab? }` - két próba-lépés (`tulajdonságpróba` / `képzettségpróba`, `nehézség` /
`ellenpróba` / `dobások` nélkül). Eredmény: `{ próbázó, ellenfél, győztes }`, `darab > 1`-nél `{ körök, győztes }`.
Szabály (győztes, Biztos siker / Lehetetlen, döntetlen, összetett): engine_spec §37.8; szituáció-ág, módosítók, nehézség:
§37.9. Döntetlen: `győztes: null` (a KM újabb ellenpróbát rendelhet el - a teszter: új lépés).

Nincs gépi próbája (üres `próbák`, `szituáció` lépésre hiba): 14 / 47 szituáció. A harciak a meglévő lépésekkel játszhatók
le (`manőver`, `támadás`, `lövés`, `kezdeményezés`): a recept a szituáció `megjegyzés`-e (a hibaüzenet is kiírja), lejátszva:
`szituacio-harci` golden.

### Közelharc (F2, engine_spec §44)

A döntéseket (ki kit támad, milyen taktikával, passzol-e) a teszter hozza; a sim a szabályt és a sorrendet tartja be.
Taktika / helyzet / fegyverfogás: `beállít` (`session.aktív_taktikák`, `session.aktív_helyzetek`, ...).

**Fegyverviszony, Beszorítva, automatikus Közrefogás** (F4g): szabály és sorrend: engine_spec §44.5. A közrefogás a
`harc.támadók` / `előzőTámadók` nyilvántartásból számol; eredmény: `közrefogva: true`. A `taktikai_ai` helyzetfelmérése
ugyanezt a viszonyt használja (Közrefogás nélkül). A `jelenet` harcosonként mutatja: `közrefogva`, `támadói`.

| Lépés | Mezők | Mit csinál |
|---|---|---|
| `kör_eleje` | - | VÉ regeneráció (Harcos elme), majd a lény-regeneráció (`karakter.lény_regeneráció`: `vé_teljes` → a VÉ-csökkenés 0, `ép` → ennyi seb gyógyul, előbb az ÉP, a maradék az FP sebekből; md/064_02_09; eredmény: `regeneráció`, `épRegeneráció`, `fpRegeneráció`), a kör-állapot törlése |
| `kezdeményezés` | `résztvevők?`, `eh?` / `kézi?` (`{ id: szám }`), `távharc?` (id-k), `fegyverért?` (`[{ lövész, támadó, távolság, hátrány: 1 \| 2 }]`), `dobások?` | KÉ + k20 mindenkinek (a résztvevők sorrendjében dob), csökkenő sorrend (aktív Kiváró: a többiek mögé kerül, md/065_02), támadási sor (mindenki 1. támadása, aztán 2., ...). `távharc`: ezek a harcosok a körben az aktív távfegyverükkel harcolnak - a támadásszám a távfegyver üteme (md/078: 1 + ⌊(távolsági harcmodor + Gyorsaság) / Sebesség⌋, nyílpuska: 1, újratöltéssel), a sorhelyeik `táv` jelölésűek (csak `lövés`). Nyílpuska-lövés utáni kör: 0 támadás (újratöltés, md/075; eredmény: `újratölt`). `fegyverért` (md/150 „Lövész nyúl a fegyveréért, támad rá egy harcos”): a támadó KÉ-je − távolság (m), a lövész KÉ dobása Hátrány-`hátrány` (1: kicsi / közepes, 2: nagy lőfegyver - KM dönt), a többi E/H-val összegezve (±2). `per_küzdelem` taktika-korlát (`taktikak.yaml` megkötés, Öngyilkos roham max 1x / küzdelem, md/065_02): minden kezdeményezés számolja a bejelentett ilyen taktikákat (`harc.küzdelemTaktikák`, körökön át); a korláton felül hiba. A küzdelem = a jelenet (új betöltés / `--tiszta` nulláz). |
| `támadás` | `ki`, `cél`, `mód?` (index), `eh?`, `sebzésEh?`, `kézi?`, `sebzésKézi?`, `elpusztíthatatlan?` (a célon, alap: igen), `dobások?` | TÉ dobás → a cél aktuális VÉ-je ellen; Pajzsrongáló fegyver + pajzsos cél + k20 11-20: a cél `pajzs.vé_levonás` +1 (`pajzsRongálás`); elhibázva VÉ csökkentés a célon; találatnál Sebzésdobás, SFÉ (fegyver-extra, pl. ×2; Átütés), ÉP, VÉ -3, haldoklás / halál, Kaszabolás bónusz támadás |
| `seb` | `ki`, `érték`, `típus` (S/V/Z/FP), `sfé?` (a viselt páncél SFÉ-je levonódik), `elpusztíthatatlan?`, `dobások?` | kézi seb (vérzés, zuhanás, égés, mágia): mint a találat sebe (ÉP, haldoklás), VÉ -3 nélkül |
| `passz` | `ki` | a soron következő támadását kihagyja (Kaszabolás bónuszt is) |
| `kihúzás` | `ki` | Pajzsbénító (md/068_01_03): a beakadt fegyver kihúzása - `session.pajzs_bénítás` és a hozzá tartozó Blokkolt helyzet le. Harcban csak a saját sorhelyén, és az Akció elvész (a kör hátralévő támadásai, md/063_01 Akció elvesztése); ha a körben már nincs támadása, hiba: a következő körben, kezdeményezés után húzhatja ki. Eredmény: `elvesztettTámadás`, `levettHelyzet` |
| `haldoklás_próba` | `ki`, `dobások?` | Edzettség vs 4 (Átlagos); kudarc → halott |
| `stabilizál` | `ki` | a haldokló stabilizált (a Kirurgia próbát a teszter dobja `képzettségpróba`-val) |
| `győzelmi_szabály` | `ki` | +3 VÉ vissza (a „hasonló tudású / erősebb" ellenfelet a teszter ítéli meg) |

- Kezdeményezés után a `támadás` / `passz` csak a sor elején álló harcostól fogadható el; a hiba megmondja, ki következik.
  Kezdeményezés nélkül a `támadás` szabad (egyedi támadás-teszt); utána, ha a kör támadásai elfogytak, a következő körig nem lehet támadni.
- Kockasorrend `támadás`-nál: TÉ (E/H-nál több kocka), Sebzésdobás.
- A `támadás` eredménye: `kimenet` (`talált` / `nem_talált` / `fárasztás`), `té`, `téDobás`, `támadóÉrték`, `védőVÉ`,
  `fegyverviszony`, `véCsökkentés` (bontással), `sebzésDobás`, `alapSP`, `túldobásSP`, `páncélosztály`, `páncélDelta`, `sp`,
  `sfé`, `végsőSP`, `véCsökkenés`, `bónuszTámadás`, `események` (pl. harcképtelen, Győzelmi szabály alkalmazható),
  `módok` (a választható fegyvermódok), `mód.fegyver` (a sebző fegyver: Gyengébb kéznél a bal kéz), `közrefogva`,
  `pajzsTÉ` (Láncos / Pajzs megkerülése: TÉ bónusz a cél pajzsa szerint, a `té` már tartalmazza), `pajzsVÉNemSzámít` (Hátulról támadás), `pusztakezesVÉ` + `fegyveresVÉ` (Orvtámadás: a `védőVÉ` puszta kézzel, pajzs nélkül), `véCsökkentés.méretBónusz` / `.teljesVédekezés`, `elpusztíthatatlanFP`, `bunyó` (`fp` / `ép`).
- Pár-szabályok (engine_spec §44.4): a Fegyverelőny / Fegyverhátrány helyzetet a sim a támadás idejére maga állítja (a kézi
  ilyen helyzetet felülírja); a Roham / Öngyilkos roham a cél visszacsapása után (vagy kör végén) lekerül a támadóról - a
  naplóban `session.aktív_taktikák` változásként. A `nekifutás` megkötésű taktika (Roham, Öngyilkos roham: min 5-10 m nekifutás,
  md/065_02) csak annak jelenthető be, aki ebben a harcban még nem volt közelharci cserében (`harc.közelharcban`, támadóként
  vagy célként); a sikeres Kibontakozás leveszi róla. Az AI-stratégia az így be nem jelenthető szabályt átugorja. A lénykategória a faj `méret_kategória`-jából jön (`beállít hátterek.faj`).
- Harcos-szintű állapot a napló `változás` soraiban: `session.*` mezők, `halott`, `stabilizált`. VÉ: `session.vé_csökkenés`
  (egy számláló: a találat VÉ csökkenése is ideiglenes).

### Manőver (F4a, md/066_03-04)

Fázisonként külön lépés: a manőver állapota a világban él (`harc.manőver`), amíg be nem fejeződik, más harci lépés
(támadás, passz, manőver, kör_eleje, kör_vége) hiba. Szabálylogika: `engine/harc/manover/` (a popup is ezt hívja).

| Lépés | Mezők | Hatás |
|---|---|---|
| `manőver` | `ki`, `cél`, `manőver` (id), `mp?`, `ellenMp?`, `követelmény?` (`mind` / `normál` / `erős`), `szituációs?` (`{aktív?, passzív?}`: `{ kategória: sorindex \| [sorindexek] }`, -1 = egyik sem) | Elhasználja `ki` támadását (mint a `támadás`), max 1 / kör. Fázissor: az alkalmazó Meglepetése (nincs M) / Orvtámadása (csak E), harcképtelen cél: csak E. Követelmény: a gép dönt, amit tud; a többihez `követelmény` kell (gépi hiánnyal ellentétes döntés hiba). MP: max 4 / 2 a keretből, Meglepetés / Orvtámadás alatt nincs ellen-MP. Helyzetfüggő: az auto-kezdőállapot (feltétel; `cél_páncél_lefedettség`: a célpont páncéljából, pl. Precíz támadás, 100%: nem kísérelhető meg), a lépés felülírja. Erős hiány / immunis fegyver: azonnal `sikertelen`. Tiltó helyzet (`tiltja_taktikákat`: Orvtámadás) + aktív taktika: hiba (a `támadás` is). Hiányzó Erős `harci_helyzet` követelmény (a pár fegyverviszonyával, `kire: cél` az ellenfél sessionjéből): hiba, a támadás nem használódik el; az AI ezeket nem választja. A manőver végén (és a `támadás` után) a `lekerül` helyzetek / státuszok (Orvtámadás) automatikusan lekerülnek. |
| `manőver_fázis` | `eh?`, `kézi?`; M / V: `mód?`; M: `sebzésEh?`, `sebzésKézi?`, `elpusztíthatatlan?`; sebző manőver E: `sebzésEh?`, `sebzésKézi?`, `elpusztíthatatlan?`, `mód?` (csak V fázis nélkül). A V (ill. V nélkül az E) `mód`-jának meg kell felelnie az Erős fegyver-követelményeknek (pontra: szúró mód, különben hiba); `dobások?` | A soron következő fázis. **M**: a cselekvő (alap: az ellenfél, `fázis_cselekvő`) extra támadása, több-támadás levonás nélkül; találat = sebez is, hiba = nincs VÉ csökkentés. **V**: az alkalmazó TÉ + `végrehajtás_té_módosító` vs VÉ; találat nem sebez, hiba = a manőver sikertelen (nincs külön VÉ csökkentés). **E**: Manőver Alap + MP + Belharcos fok × 2 (belharcos) + helyzetfüggő + k10 (E/H: Normál hiány -2 + `manőver_ellenpróba` források) vs Nehézség + ellenfél Manőver Alap + ellen-MP + belharcos fok + passzív helyzetfüggő. Vége: `végeredmény`; siker esetén a `manoverek.yaml` `gépi_hatás`-a alkalmazódik (harci helyzet be / ki, fix ÉP seb, fegyveres `sebzés` mint találatnál - a V dobásából túldobás + k20 Előny, V nélkül egyik sem; `sfé: false`: nincs SFÉ, `érték`: + ÉP (`épBónusz`); eredmény: `sebzés` -, a cél következő támadása elvész, halál; eredmény: `gépiHatás`), a `hatás` szöveg többi része a tesztré (pl. `beállít`), `ellenpróba_bünteti` rontott E-vel: `büntetve`. Sikertelen manőver, ha a definíciójában van V: fix VÉ csökkentés a célon (`manőver.sikertelen_manőver_vé_csökkentés`), eredmény: `véCsökkentés` (a tényleges csökkenés; szabály: engine_spec §47.5). Az MP (mindkét oldal) a végigvitt manőver végén vonódik le, bármilyen eredménnyel. |
| `manőver_megszakít` | - | A folyamatban lévő manőver elvetése: az MP megmarad (az elhasznált támadás és a kör manővere nem jár vissza). |

### Távharc (F4b, md/07x)

Számolás: `engine/tavharc/` (a Távharc fül is ezt hívja). Fegyver: a lövész aktív távfegyvere (`session.aktív_távfegyver`).

| Lépés | Mezők | Hatás |
|---|---|---|
| `lövés` | `ki`, `cél`, `távolság` (m) (a `kezdeményezés` `távharc` sorhelyén, vagy sor nélkül), `szorzók?` (`{ célpont_mozgás?, lövész_mozgás?, célpont_méret?, észlelhetőség?, szél? }`: id a `tavharc_szorzok.json`-ból; elhagyva a Távharc fül alapja), `kitérés?` (a cél Lövéskitérése: a bejövő fegyver kategóriája, `konstansok.lövéskitérés` kulcs), `páros?` (Páros, kétkezes hajítás, md/073: csak hajítófegyver; 2 Célzó dobás, mindkettő Hátrány-1, külön sebzés, 1 támadás; eredmény: `lövések`), `eh?`, `kézi?`, `sebzésEh?`, `sebzésKézi?`, `elpusztíthatatlan?`, `dobások?` | Elhasználja `ki` következő (`táv`) támadását; nincs több-támadás levonás (md/070). Nyílpuska újratöltés nélkül: a következő kör újratöltés. Kitérés (md/073): Akrobatika + Gyorsaság + fortély + k10 vs a kategória + táv célszáma (a legtávolabbi sáv a határ fölött); siker → `kitért` (a lövés elvész), kudarc → célpont mozgás „Sikertelenül szándékosan kitérő cél". Célzó dobás: CÉ (+ Idea, fortély, taktika, helyzet, fegyver-extra) + k20 (E/H: `cé_dobás` források) vs VÉ = szorzók összege (legalább 1) × cella (cella = táv / Osztó ↑). Elhibázva: nincs VÉ csökkentés. Találat: Sebzésdobás k20 (Előny a CÉ k20-ból + `sebzés` források) + táv-SP (alap + Erőbónusz + Mesterfegyver) + páncél mátrix / extrák - SFÉ (extrák, pl. ×2; Átütés) → ÉP, VÉ -3. `pajzsba?` (Pajzsbénító extrás fegyver, pajzsos cél): találat = `kimenet: pajzsba`, nincs seb, a célon `session.pajzs_bénítás` + Blokkolt helyzet (`pajzsBénítás`). |
| `területlövés` | `lövészek`, `célpontok` (diszjunkt), `fegyver` (a csapat egy fegyvere: íj vagy nyílpuska), `távolság`, `pajzs?` (`{ id: kicsi \| közepes \| nagy }`), `elpusztíthatatlan?`, `dobások?` | Területlövés (md/077), íjjal vagy nyílpuskával (Lövészet, Sebesség nélkül). K = a lövészek Íjászat- / Lövészet-szintjének átlaga ↓. Alap = ⌊táv / 10⌋ + lövészek aránya (a célpontok fele alatt +6, kevesebb +3, ugyanannyi 0, több -3, legalább kétszer annyi -6; a könyvben a két szélső KM-döntés) - K - Íjászparancsnok (2 / 4: a lövészek közt a legmagasabb fok). Minden célpont dob: Alap + k20 + pajzs (3 / 6 / 9). 10+ → megúszta, 0-9 → 1, 0 alatt → 2 találat. Minden lövész egy `táv` támadását elhasználja (ha van sor); nyílpuskánál az újratöltés (md/075) a `lövés`-sel közös. Sebzés találatonként (md/077 „Sebzés"): k20 + a fegyver SP-je + páncél mátrix - SFÉ (Átütés) → ÉP, VÉ -3; eredmény: `sp`, célpontonként `sebek`. |

## Automatikus harc, stratégia, külső irányító (F4c)

`node dist-sim/sim.mjs auto <forgatókönyv> [--strategia a=taktikai_ai,b=kulso] [--max-kor 40] [--haldoklas-kor 0] [--naplo n.json]`

- Kör: `kör_eleje` → döntések → `kezdeményezés` → a támadási sor végig → `kör_vége`, amíg egy oldal marad (harcképes) vagy
  `--max-kor`. A végén (és `--haldoklas-kor N`: N körönként) a haldoklók Haldoklás-próbát dobnak (md/061_03 „2 percenként":
  a kör hossza nem rögzített, md/063_01). Utolsó stdout sor: `{ eredmény: { győztes (oldal | null), kör, lépések, harcosok } }`.
- Minden döntés közönséges lépés (`beállít` taktika, `manőver` + automatikus `manőver_fázis`, `támadás`, `passz`,
  `haldoklás_próba`): a `--naplo` visszajátszható, golden napló is lehet.
- **`taktikai_ai`** (`sim/strategia.ts`): a `code/fegyvergenerator/taktikai_ai.py` portja. Taktika: kör elején az
  `AI_STRATÉGIA` (`sim/szabaly-strategia.ts`, a helyzetkészleten talált állapotfüggő stratégia, l. "Szituációs tesztelés"):
  túlerő ellene → Plusz támadás + Támadás erőből 1; bajban → Plusz támadás + Támadó MAX; az ellenfél VÉ-je lent → Roham;
  egyébként Kiváró (ha a kombó nem választható, pl. Kiváró több ellenfél ellen: taktika nélkül). Manőver: súlyozott
  véletlen (a Python súlyai; a taktika-sorok súlya "nincs manőver" ebben a körben) - manőver-terv (Belharcba kerülés, Belharcból
  kibontakozás, Mögékerülés, Földrevitel, Átdobás / Gáncsolás, Lábkirántás, Felállás, Rávetődés x2) - a manőver az első
  saját támadás helyén. Célpont: a legkevesebb ÉP-jű, aztán a legkisebb VÉ-jű harcképes ellenfél. Ellen-MP: súlyozott
  véletlen (Python `ellenfel_mp_counter_dontes`). A Python közelítései helyett: követelmény = engine (a KM-döntést a Python
  feltétel adja), MP = a valódi keret (max), helyzetfüggő = a manőver táblájának legközelebbi sora (Erő-különbség, Túlerő).
  Ha nem támadhat (`letilt té_dobás`): puszta kézre vált, ha úgy támadhat, különben passz. Csak közelharc (mint a Python). A véletlen a forgatókönyv seedjéből: determinisztikus.
- **`egyszeru`**: nincs döntés (taktika, manőver), mindig a választott célt (`taktikai_ai` célválasztás) támadja, Teljes
  Védekezésben passz - a Python `harcszimulator.kuzdelem` megfelelője (F4e összevetés).
- **`kulso`** (AI agent / script): stdout soronként `{ kérdés: { fajta, ki, jelenet, hiba? } }`, stdin soronként a válasz:
  - `kör` (kör elején, a kezdeményezés előtt): `{ "lépések": [ ...beállít / próba a saját harcosra ], "távharc": true? }`;
  - `támadás` (a harcos sorhelyén): egy lépés (`támadás`, `lövés`, `manőver` - `ellenMp`-vel, ha a védő is külső -, `passz`,
    `területlövés`); a manőver fázisai automatikusan futnak;
  - `ellenMp` (egy manőver ellene, ha a támadó nem adta meg): egy szám.
  Szabálytalan válasz: ugyanaz a kérdés `hiba`-val. A `jelenet` tömör nézet: kör, a sor eleje, a folyamatban lévő manőver,
  harcosonként ÉP, TÉ / VÉ / KÉ, fegyver, fegyverhossz, támadásszám, SP, Átütés, sebzésjelleg, SFÉ, páncélosztály, VÉ
  regeneráció, Fájdalomtűrés szint, MP, taktikák, helyzetek, státuszok, a nem tiltott
  manőverek a követelmény-állapotukkal. Ugyanez: `node dist-sim/sim.mjs nezet <forgatókönyv> [napló]`.

## Monte Carlo (F4d)

`node dist-sim/sim.mjs monte <forgatókönyv> [--n 1000] [--seed-tol 1] [--max-kor 40] [--haldoklas-kor 0] [--tiszta] [--naplo-seed S --naplo n.json]`

- N automatikus harc (`auto`; `--strategia` `taktikai_ai` / `egyszeru`, alap: `taktikai_ai`) egymást követő seedekkel (`seed-tol`, `seed-tol + 1`, ...): determinisztikus.
- Kimenet (stdout JSON): `győzelem` (oldalanként + `döntetlen` arány), `körök` (átlag, medián, min, max, eloszlás), harcosonként
  `túlélt` / `harcképtelen` / `haldoklik` / `halott` arány és `átlagÉpArány` (a halott 0), `döntések` (taktikák darabszáma,
  manőverenként próba / siker / sikerArány), `oldalak` (oldalanként `létszám`, `átlagTalpon`, `átlagKiesett`, `átlagÉpArány`
  a tagokra). A stderr-en rövid, olvasható összefoglaló. `--naplo-seed`: az adott seedű futás naplója.
- `--tiszta` (`auto` és `monte`): minden harcos seb, VÉ-csökkenés, helyzet, taktika, státusz és MP-használat nélkül indul (az
  automatikus státuszok visszakerülnek), a fegyverválasztás marad - így a karakterek döntenek, nem az elmentett állapotuk.
- Sebesség: ~0,13 s / harc (két harcos, ~5 kör) - 1000 harc ~2 perc; 3 a 2 ellen ~0,3 s / harc.

## Taktika-kombókereső

`node dist-sim/sim.mjs kombo <forgatókönyv> --ki a [--szabaly mai|negy_kerdes|szabad] [--n 100] [--top 8] [--n-donto 200] [--tiszta] [--max-kor 40]`
(`sim/kombo.ts`)

- Kombók: a `ki` harcos közelharci taktikái (a megkötésein átmenők), legfeljebb 4, a fokozatosak fokaival (Támadó / Védő: 3 és
  MAX; a többi: első / 3 / utolsó). Az üres kombó (`nincs`) is szerepel. Szabály: `mai` = a `beállít` ellenőrzése (kombólisták,
  fok, ±VÉ), `negy_kerdes` = a "Négy kérdés" javaslat (kérdésenként egy taktika; a besorolás a kódban), `szabad` = nincs
  kombószabály. Mindegyikben: a "csak magában" taktika (üres whitelist) egyedül, VÉ-eltolás ±limit.
- Szűrés: kombónként `n` harc, minden harcos `egyszeru`; a `ki` kombója minden kör elején újra bejelentve (`AutoOpció.rögzítettTaktika`;
  a `per_küzdelem` korlátot elérő taktika kimarad, a tiltott bejelentés helyett nincs taktika; nem-`mai` módban `kombóSzabad`).
  Előszűrés: minden kombó `n/4` harc, a legjobb `max(4 × top, 30)` újra `n`-nel (a sor `n` mezője mutatja); a körmérkőzésbe csak teljes `n`-es kerül. Az ellenfelek a forgatókönyv taktikájával.
- Körmérkőzés (`top` > 1, csak 1 v 1): a legjobb `top` kombó páronként `n-donto` harc, az ellenfél a `ki` karakterének másolata.
  Kimenet: `mátrix[i][j]` (i győzelmi aránya j ellen), `rangsor` (átlag).
- Kimenet (stdout JSON): `kombóSzám`, `szűrés` (kombó, győzelem, 95%-os hibahatár, átlag körszám, VÉ-eltolás), `döntő`.

## Szituációs tesztelés: állapotfüggő stratégia, helyzetkészlet, stratégia-keresés

- **Állapotfüggő stratégia** (`sim/szabaly-strategia.ts`): szabályok listája, minden kör elején az első teljesülő szabály
  kombója kerül fel (`AutoOpció.stratégia`, a harcos különben `egyszeru`). Feltétel-mezők: `sajátÉpArány`, `célÉpArány`,
  `sajátVéCsökkenés`, `célVéCsökkenés`, `túlerőEllene`, `ellenfélSzám`, `kör`, `fegyverviszony`; operátor: `< <= > >= = !=`.
  `{ "ha": { "sajátÉpArány": ["<", 0.4] }, "akkor": [{ "név": "Védő", "fok": 3 }] }`, üres `ha`: mindig. CLI:
  `monte <fk> --strategia a=strat.json`.
- **Helyzetkészlet** (`src/sim/helyzetkeszlet/*.forgatokonyv.json`): 9 helyzet, a tesztalany `a` (test_karakter2 tiszta
  harci állapottal: seb, helyzet, státusz, taktika nélkül). Semleges, túlerő ellenem / mellettem, hosszú / rövid fegyver,
  lemezvért tőr ellen, csúszós talaj, VÉ-csökkenéssel kezd, erős-lassú gyors-gyenge ellen. Ahol egyoldalú lett volna, az
  ellenfél `HM_TÉ` / `HM_VÉ`-je kalibrálva (a taktika nélkül, az ellenfél `taktikai_ai`: kb. 40-60%).
- **Stratégia-keresés** (`sim/strategia-kereses.ts`):
  `node dist-sim/sim.mjs strategia-kereses <mappa | forgatókönyv> --ki a [--szabaly mai|negy_kerdes|szabad] [--n 40] [--jelolt 15] [--n-vegso 300]`.
  4 állapot (sorrendben): túlerő ellenem, bajban (ÉP < 50% vagy saját VÉ-csökkenés >= 8), ellenfél VÉ-je lent (>= 6),
  egyébként. Jelöltek: minden kombó fix stratégiaként (`n/2` harc / helyzet, a Tettetés kimarad: a simben informatív), a
  legjobb `jelolt` + az üres. Mohó keresés: állapotonként a legjobb jelölt, 2 menet, ugyanazokon a seedeken; pontszám: az
  `a` oldalának átlagos győzelmi aránya a helyzeteken. Végül `n-vegso` harccal: nincs taktika / `taktikai_ai` / a talált
  stratégia, helyzetenként. Nem-`mai` szabálynál a bejelentés `kombóSzabad`.
- **1 támadás** (md/065_02): a kezdeményezéskor 1 közelharci hely a sorban, a fegyver támadásszámától függetlenül. A `TÉ:+3` a több-támadás
  levonást váltja ki: Megakasztásnál (ott nincs levonás) nem jár még egyszer, a Kaszabolás csapásán a `-3` ilyenkor is él.
- **Plusz támadás** (md/065_02): a kezdeményezéskor +1 közelharci támadás a sorban, és azonnali VÉ csökkenés
  (`konstansok.harc_feloldás.plusz_támadás_vé_csökkenés`, a szorzó / plafon érvényes); eredmény: `pluszTámadásVéCsökkenés`.

## MCP szerver (F4f)

`web/karakter/src/sim/mcp.ts` (kezelő) + `mcp-main.ts` (stdio ciklus) → `dist-sim/sim-mcp.mjs`. JSON-RPC 2.0, soronként
egy üzenet (MCP stdio transport), SDK nélkül: `initialize` (a kliens protokollverzióját adja vissza), `ping`, `tools/list`,
`tools/call`; értesítésre nincs válasz. A stdout-on csak JSON-RPC megy. Konfiguráció: a repó gyökerében `.mcp.json`
(`szilank-sim`: `node web/karakter/scripts/sim-mcp-start.mjs`). A relatív fájl-útvonalak a repó gyökeréhez képest
értendők (a bundle helyéből, a kliens munkakönyvtárától függetlenül); abszolút útvonal is megy.
Az indító (függőség nélkül) ellenőrzi a Node verziót (≥ 20) és a `web/karakter/node_modules`-t, buildel
(`build-sim.mjs`, kimenete a stderr-re), majd betölti a szervert. Ha valami hiányzik vagy a build elbukik, egy minimális
szerver indul egyetlen `szilank_sim_nem_elerheto` eszközzel, amelynek leírása (és az `initialize` `instructions`-a) az okot
és a teendőt adja (pl. friss clone: `cd web/karakter && npm ci`) - így az agent látja, mi a baj.

| Eszköz | Argumentumok | Vissza |
|---|---|---|
| `betolt` | `fajl` (forgatókönyv / csapatfájl), `tiszta?` | `munkamenet` id, `figyelmeztetések` (keret-túllépés), `jelenet` |
| `lepes` | `munkamenet`, `lepes` (egy lépés) | napló-bejegyzés |
| `nezet` | `munkamenet` | `jelenet` |
| `allapot` | `munkamenet`, `harcos?` | a világ / a karakter JSON |
| `naplo_mentes` | `munkamenet`, `fajl` | `{ fájl, bejegyzések }` |
| `harc_indit` | `munkamenet`, `iranyitas?` (`{ id: taktikai_ai \| egyszeru \| kulso }`), `max_kor?`, `haldoklas_kor?` | `{ kérdés }` (mint az `auto` `kulso` kérdése) vagy `{ eredmény }` |
| `harc_valasz` | `munkamenet`, `valasz` | a következő `{ kérdés }` vagy `{ eredmény }` |
| `monte` | `fajl`, `n?` (alap 100, max 500), `seed_tol?`, `tiszta?`, `iranyitas?`, `max_kor?`, `haldoklas_kor?` | mint a CLI `monte` |
| `kombo` | `fajl`, `ki`, `szabaly?` (alap `mai`), `n?` (alap 100), `top?` (alap 8), `n_donto?` (alap 200), `tiszta?`, `max_kor?` | mint a CLI `kombo` (n, n_donto max 500) |
| `ellenoriz` | `fajl` | mint a CLI `ellenoriz` |
| `replay` | `fajl`, `naplo`, `tiszta?` | `{ rendben, eltérések }` |

- Munkamenet: betöltött világ + napló a szerverfolyamat memóriájában (leállással elveszik; ami kell: `naplo_mentes`).
  A `harc_indit` a munkamenet állapotából indul, a harc lépései a munkamenet naplójához fűződnek (folytatólagos `n`);
  futó harc alatt `lepes` nem megy.
- Szabály- / bemenet-hiba (`SimHiba`, rossz JSON, hiányzó fájl): eszköz-eredmény `isError: true`, `{ "hiba": ... }` -
  az agent javíthat és újrapróbálhat. Ismeretlen metódus: JSON-RPC -32601, parse hiba -32700, belső hiba -32603.
- Teszt: `src/sim/mcp.test.ts` (a kezelő közvetlen hívásával: lifecycle, lépés, külső irányítós harc + napló-visszajátszás,
  ellenőrzés, monte korlát).

## Napló-bejegyzés

```json
{ "n": 7, "kör": 0, "lépés": { "...": "a bemenet, dobások nélkül" },
  "dobások": [{ "kocka": 10, "érték": 5 }, { "kocka": 6, "érték": 1 }],
  "eredmény": { "...": "lépésfüggő" },
  "változás": [{ "harcos": "teszt", "mező": "session.aktív_státuszok", "előtte": [], "utána": ["hangulat (2)"] }] }
```

Próba-eredmény fő mezői: `bázis`, `célszám` (null: ellenpróba / rejtett), `ehSzint`, `ehForrásSzint`, `ehForrások`,
`kimenet` (`dobás` | `lehetetlen` | `biztos_siker` | `tiltott` - a popup logikája szerint: lehetetlen / biztos sikernél
nincs dobás), `összeg`, `siker` (null: nincs célszám), `felirat` (Siker / Sikertelen / Kiemelt ...), `összetett`
(soronként), `vállalás` (`k6`, `kritikusHiba`), valamint a választható opciók (`érzékOpciók`, `szituációs`,
`módosítóTáblák`, `kiterjesztőFortélyok`, `fortélyBónuszok`) - a teszter ezekből építi a következő lépést.

## Golden naplók (regressziós kapu)

`src/sim/__golden__/<név>.{forgatokonyv,lepesek,naplo}.json`. A `src/sim/golden.test.ts` (vitest, a buildben fut):
1. a napló visszajátszva ugyanazt adja (forced dice), és 2. a lépések újrafuttatva ugyanazt a naplót adják.
Ha elbukik: a webapp viselkedése változott - ellenőrizd, és ha szándékos, generáld újra:
`node dist-sim/sim.mjs run <forgatókönyv> <lépések> --naplo <napló>` (majd `git diff` a naplón: mi változott).
