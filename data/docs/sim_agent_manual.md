# Szilánk RPG headless sim - kézikönyv AI agenteknek

> Először a rövid belépőt olvasd: [SIM_START.md](SIM_START.md). Ez a részletes kézikönyv, fejezetenként érdemes olvasni.

Ez a kézikönyv annak szól, aki (AI agent vagy script) a Szilánk RPG szabályrendszerét a webapp GUI-ja nélkül akarja
lejátszani: próbákat, szituációkat, közelharcot, manővert, távharcot, teljes csatát. A részletes mező-referencia a repóban:
`data/docs/sim_spec.md`. Ez a dokumentum a *használatot* írja le. Embernek szóló változat (MCP bekötés, prompt-minták):
`data/docs/sim_user_manual.md`.

---

## 1. Mi ez, és mire jó

- A sim a webapp **saját szabálymotorját** hívja (`web/karakter/src/engine/`), nem egy újraírt modellt. Amit a sim kiszámol,
  azt mutatná a webapp popupja is ugyanabban a helyzetben.
- **Eseménynapló-alapú**: van egy kiinduló állapot (forgatókönyv) és lépések sora. Minden lépés eredménye egy napló-bejegyzés.
  Bármely pillanat állapota = kiinduló állapot + napló eddigi része.
- **Determinisztikus**: a kockák a forgatókönyv `seed`-jéből és a lépés sorszámából jönnek. Ugyanaz a forgatókönyv +
  ugyanazok a lépések = ugyanaz a napló. Kockát kézzel is megadhatsz (`dobások`), ha egy konkrét esetet akarsz vizsgálni.
- **Szigorú**: elgépelt mező, ismeretlen id, szabálytalan lépés → érthető hibaüzenet, nem csendes alapérték.
  A hibaüzenet többnyire megmondja a lehetséges értékeket is. Olvasd el, mielőtt újrapróbálod.

Három jellegzetes használat:

| Cél | Eszköz |
|---|---|
| Egy szabály / helyzet kipróbálása, lépésről lépésre | `step` (JSONL párbeszéd) |
| Egy harcos irányítása egy teljes csatában, a többit a beépített AI viszi | `auto --strategia <id>=kulso` |
| Előre megírt lépéssor lejátszása, regresszió | `run`, `replay` |

---

## 2. Előkészítés

```bash
cd web/karakter
npm run sim:build          # → dist-sim/sim.mjs (CLI) + dist-sim/sim-mcp.mjs (MCP szerver), Node ESM, ~3 s
```

- **MCP-n keresztül** (ha az agented MCP-kliens, pl. Claude Code a repóban): a repó gyökerében lévő `.mcp.json` felajánlja a
  `szilank-sim` szervert (indításkor maga buildel). Ilyenkor nem kell parancssor: l. 11. fejezet.
- **Friss clone után** előbb: `cd web/karakter && npm ci` (Node ≥ 20). Enélkül az MCP szerver helyett csak egy
  `szilank_sim_nem_elerheto` eszköz jelenik meg, a leírásában az okkal és a teendővel.

- Futtatás: `node dist-sim/sim.mjs <parancs> ...` a `web/karakter` mappából.
- A játékadatot a repó `data/` mappájából olvassa (`--data <útvonal>` felülírja).
- Kimenet: JSON a stdout-on. Hiba: `{"hiba": "..."}` (a `step` / `auto` párbeszédben a stdout-on, egyébként a stderr-en),
  kilépési kód 2 = bemenet-hiba, 3 = belső hiba.
- A saját futásaid naplóit **ne a repóba** írd (a repóban csak a golden naplók élnek: `src/sim/__golden__/`).

---

## 3. A forgatókönyv (kiinduló állapot)

```json
{
  "seed": 1234,
  "kör": 0,
  "leírás": "Szabad szöveg: mi a helyzet (a sim nem értelmezi, neked szól)",
  "környezet": {},
  "harcosok": [
    { "id": "a", "oldal": 0, "karakter": "../../data/karakter/test_karakter2.json" },
    { "id": "b", "oldal": 1, "karakter": { "...": "beágyazott karakter JSON" } },
    { "id": "c", "oldal": 1, "karakter": "../../data/karakter/test_karakter2.json", "njk": "átlag",
      "módosít": { "fegyverek.0.alap": "Lándzsa, átlagos", "tulajdonságok.erő": 4 } }
  ]
}
```

- `karakter`: a webapp karakter-JSON-ja (export a webappból), útvonalként (a forgatókönyv fájlhoz képest) vagy beágyazva.
  Betöltéskor a webapp validálója ellenőrzi.
- `módosít`: heterogén csapat egy karakterfájlból - `{ "mező.útvonal": érték }` a karakter létező mezőire (mint a
  `beállít`; tömbindex is). Elgépelt mező = hiba. A validáció a módosítás után fut.
- `njk: "átlag"`: Átlag NJK, 0 Manőver Pont (md/066_02).
- `oldal`: csapat. Az `auto` addig harcol, amíg egy oldalon marad harcképes harcos. Tetszőleges létszám, oldalanként
  különböző karakterekkel.
- A harcos futásidejű állapota a karakter `session` mezője: sebek, VÉ-csökkenés, taktikák, harci helyzetek, státuszok.
  Ezt a lépések változtatják. Ha a harc előtt mást akarsz (pl. tiszta lap), a karakter JSON-ban állítsd be, vagy egy
  `beállít` lépéssel.
- Automatikus státuszok (mint az appban): Akadály → Fizikai, ÉP → Sérült. Ezeket a sim maga teszi fel.
  Az Akadály csak `felszerelés.úton: true` mellett (egész napos menetelés után) jár, a hiányzó mező "nincs úton".

---

### 3.1 Csapatfájl és csapat generálása

Heterogén csapat teljes karakterekkel: `*.csapat.json`, séma: `data/schemas/csapat.yaml`. A forgatókönyv hivatkozik rá,
és a `harcosok` mellett is állhat:

```json
{ "seed": 1, "kör": 0, "környezet": {},
  "csapatok": [{ "oldal": 0, "fájl": "kalozok.csapat.json" }, { "oldal": 1, "fájl": "varosorok.csapat.json" }] }
```

```json
{ "schema_version": 1, "név": "Városőrség, kikötői őrjárat", "kérés": "6-8. szintű városőrök vegyes fegyverzettel ...",
  "tagok": [
    { "id": "parancsnok", "szerep": "őrkapitány", "njk": "erős", "karakter": { "...": "teljes karakter JSON (v3)" } },
    { "id": "őr-1", "szerep": "alabárdos", "njk": "átlag", "karakter": { "...": "..." } }
  ] }
```

A csapatfájl magában is futtatható (minden tag a 0. oldalon) - így ellenőrizhető.

**Munkamenet** (pl. „két csapat: 5-9. szintű kalózok, ill. 6-8. szintű városőrök vegyes fegyverzettel és egy 11. szintű
parancsnok”):

1. Tervezd meg a tagokat: szint, szerep, fegyver, páncél, NJK-fajta (a legénység jellemzően `átlag`, a vezető `erős` /
   `kalandozó`).
2. Minden tag karaktere a `data/karakter/empty_karakter.json` mezőkészletével készül (minden mező kötelező, `schema_version: 4`,
   egyedi `uid`). Töltsd ki: `tsz`, `hátterek.faj`, `tulajdonságok`, `HM_TÉ` / `HM_VÉ` / `CM`, `képzettségek`, `fortélyok`,
   `fegyverek` / `távfegyverek` (mindegyiknek egyedi `id`, pl. `tőr_1`) / `páncél` / `pajzs`, és a `session` harcra kész része (`aktív_fegyver`,
   `fegyverfogás`, `aktív_páncél`). Az előtörténet, napló, jegyzetek maradhatnak üresek.
3. `node dist-sim/sim.mjs ellenoriz <csapat.json>`: tagonként a keretek (`KP`, `primer`, `tulajdonságPont`: elköltött / keret),
   a `hibák` és a fő harcértékek (ÉP, KÉ, TÉ, VÉ, SP, MP). Exit 1, ha van keret-túllépés. Javíts, amíg tiszta (vagy - ha a
   túllépés szándékos, pl. különleges NJK - hagyd, de írd a `leírás`-ba).
4. Forgatókönyv a két csapattal, `monte --tiszta`. A többi parancs a keret-túllépést csak figyelmezteti (stderr),
   `--szigoru` mellett hiba.

**Keretek** (rules.json / konstansok; a webapp szerkesztője ugyanezt jelzi pirossal):

| Keret | Képlet | 5. szint | 8. szint | 11. szint |
|---|---|---|---|---|
| KP (fő) | szint × (50 + Intelligencia) | 250 | 400 | 550 |
| KP (szekunder, csak nem primer képzettségre) | szint × (20 + Emlékezet) | 100 | 160 | 220 |
| Tulajdonság pont | 64 + ⌊szint / 2⌋; érték → pont: -5:0 ... 0:5, 1:6, 2:8, 3:11, 4:15, 5:20 | 66 | 68 | 69 |
| Képzettség max szint | primer (és harcmodor): szint; szekunder: szint + 3 (max 15) | 5 / 8 | 8 / 11 | 11 / 14 |
| CM | ≤ 2 × szint | 10 | 16 | 22 |
| HM összeg | HM_TÉ + HM_VÉ ≤ harcmodor-szintek összege + harci fortély fokok (Mesterfegyver is) + Alakzatharc | - | - | - |
| HM aszimmetria | \|HM_TÉ - HM_VÉ\| ≤ ⌊szint / 2⌋ | 2 | 4 | 5 |
| Fortély | fok ≤ a fortély max foka; az adott fok felvételi követelményei (`fortelyok.json` `fokok[].követelmények`: képzettség-szint, másik fortély, tiltó fortély, faji háttér) | - | - | - |

- Költség: képzettség szintje szerint összesen (`data/tables/kepzettseg_kp.json`: 1:3, 2:4, 3:6, 4:9, 5:13, 6:18, 7:24, 8:31,
  9:39, 10:48, 11:58 ...), fortély fokonként 6 KP (néhány fortély eltér: `fortelyok.json` `kp_perfok`; a kiemelt ingyenes
  fortélyok 0, a faji Érzék-fortélyok is KP-ba kerülnek), HM és CM pontonként 6 KP. A tulajdonság értéke a faj keretén belül (`faj_tulajdonsag_keretek.json`).
- **Képzettségek és fortélyok a harcon kívülre is**: a csapatot szituációkban is tesztelni fogják (md/150, `szituáció`
  lépés), ezért minden tag kapjon a szerepéhez illő képzettségeket és nem harci fortélyokat, és a KP-keretet közel
  teljesen költse el (az `ellenoriz` `KP` sora: elköltött / keret). A szituációk leggyakoribb próbái: Akrobatika, Észlelés,
  Lopakodás-rejtőzés, Emberismeret, Befolyásolás, Nyomozás, Mászás, Úszás (fortély) - a teljes kapcsolat a
  `data/tables/szituaciok.json` `kapcsolódik` mezőjében. Példa-szerepek: kalóz (Akrobatika, Mászás, Hajózás, Lopás,
  Úszás, Csomózás), városőr (Észlelés, Nyomozás, Emberismeret, Alakzatharc, Városi jártasság, Keresés-rejtés, Éber alvó).
  A primer képzettség a szintig, a nem primer szint + 3-ig emelhető; a nem primerek a szekunder KP-ból is fizethetők.
- **Kiterjesztő fortélyok**: a tag képzettségeit kiterjesztő fortélyokat is vegye fel (`fortelyok.json` `kiterjeszti_normál` /
  `kiterjeszti_erős`; pl. Észlelés: Keresés-rejtés; Nyomozás: Kihallgatás, Jogismeret, Helyismeret; Lopás: Bűvészet;
  Befolyásolás / Emberismeret: Alkudozás, Szónoklás, Hazudozás, Megfélemlítés; Hajózás: Térképészet; Hadászat: Stratégia,
  Hadtáp). A próba `kiterjesztések` opciója ezeket kéri (md/030_08_01): a fortély nélkül a normál kiterjesztés -3, az erős
  nem kísérelhető meg (`tiltott`), 1. fokon 0, 2. fokon +2. A `szabad` csoportú fortélyokból szintenként egy ingyenes
  (a szint számáig), a többi fokonként 6 KP; a harci (pl. Vezető) a primer keretbe számít. Többszörös fortélynál `elem` kell
  (Helyismeret: terület, pl. "Erion"; Titkos szervezet: a szervezet neve; Hátas: a faj).
- Egy harcos KP-jának zöme a harcmodor (a fegyver kategóriájáé: `konstansok.json` `fegyver_kategória_harcmodor`, pl.
  kardvívó → `harcmodor` / `kardvívás`), a HM és a harci fortélyok (Mesterfegyver a fegyverre, Merevvértviselet a fém
  páncélhoz, Pajzshasználat, Harckeret növelés, Kaszabolás...). A maradék mehet a szerephez illő képzettségekre.

**Azonosítók** (pontosan így, különben a betöltés hibát ad): fegyver `alap` = `data/tables/fegyverek_v2.json` `név`;
távfegyver: `tavfegyverek_v2.json`; képzettség `id` (+ `elem` a `többszörös` listából; harcmodor elem kisbetűvel):
`kepzettsegek.json`; fortély `id` (+ `elem`, pl. a Mesterfegyver a fegyver neve): `fortelyok.json`; faj: `fajok.json`;
páncél `alap`: `konstansok.json` `páncél_struktúrák` (posztó, fegyverkabát, bőr, lánc/sodrony, pikkely, lemez);
anyanyelv: `nyelvek.json`. Kész minta-karakter: `data/karakter/test_karakter2.json` (10. szint).

## 4. Parancsok

| Parancs | Mire |
|---|---|
| `run <fk> <lépések.json> [--naplo n.json]` | Egy lépés-tömb lejátszása; a teljes naplót kiírja. Az első hibás lépésnél megáll (a hiba megmondja, hányadik). |
| `step <fk> [--naplo n.json]` | Párbeszéd: stdin soronként egy JSON lépés, stdout soronként egy napló-bejegyzés (vagy `{"hiba"}`). `--naplo`-val folytatható: a meglévő naplót előbb visszajátssza. |
| `auto <fk> [--strategia a=taktikai_ai,b=kulso] [--max-kor 40] [--haldoklas-kor N] [--naplo n.json]` | Teljes csata. Irányítók: `taktikai_ai` (beépített AI), `egyszeru` (döntés nélkül mindig támad), `kulso` (rólad kérdez, 6. fejezet). |
| `monte <fk> [--n 1000] [--seed-tol 1] [--max-kor 40] [--tiszta] [--naplo-seed S --naplo n.json]` | Monte Carlo: N automatikus harc (beállított `taktikai_ai`), statisztika (győzelmi arány, körszám, túlélés, döntések gyakorisága). |
| `kombo <fk> --ki a [--szabaly mai\|negy_kerdes\|szabad] [--n 100] [--top 8] [--n-donto 200] [--tiszta]` | Taktika-kombókereső: a harcos minden szabályos kombója `egyszeru` párharcban (körönként újra bejelentve), majd a legjobbak körmérkőzése. Részletek: sim_spec.md "Taktika-kombókereső". |
| `strategia-kereses <mappa> --ki a [--szabaly ...] [--n 40] [--jelolt 15] [--n-vegso 300]` | Állapotfüggő stratégia keresése a helyzetkészleten (`src/sim/helyzetkeszlet/`). `monte --strategia a=strat.json`: saját állapotfüggő stratégia. Részletek: sim_spec.md "Szituációs tesztelés". |
| `nezet <fk> [n.json]` | Tömör jelenet-nézet (a napló végén): kör, ki következik, folyamatban lévő manőver, harcosonként a döntéshez kellő adatok. |
| `allapot <fk> <n.json> [--lepes N] [--harcos id]` | A teljes világ (vagy egy karakter JSON-ja) N lépés után. A karakter JSON a webappba betölthető. |
| `replay <fk> <n.json>` | Egy napló újrajátszása a mai szabályokkal; kilépési kód 1, ha más jön ki. |
| `ellenoriz <csapat.json \| fk>` | Karakteralkotási keretek (KP, tulajdonság pont, képzettség szint, CM, HM összeg és aszimmetria, faj-határ, fortély max fok és felvételi követelmények) és fő harcértékek tagonként (3.1); kilépési kód 1 keret-túllépésnél. A többi parancs ezt csak figyelmezteti, `--szigoru`-val hiba. |

Egylépéses hívás (minden alkalommal új folyamat, az állapot a naplófájlban él):

```bash
echo '{"lépés":"kör_eleje"}' | node dist-sim/sim.mjs step f.json --naplo /tmp/n.json
```

---

## 5. Lépések - gyors referencia

Minden lépés egy JSON objektum `lépés` mezővel. Közös opcionális mező: `dobások` (kockaértékek dobás-sorrendben; a többit a
seed dobja). Az összes mező: `sim_spec.md`.

### 5.1 Állapot

| Lépés | Példa |
|---|---|
| `beállít` | `{"lépés":"beállít","ki":"a","mező":"session.aktív_taktikák","érték":[{"név":"Támadó","fok":3}]}` |

Csak **létező** mezőt ír felül (pont-elválasztott út). Gyakori mezők: `session.aktív_taktikák` (`[{név, fok?}]`),
`session.aktív_helyzetek` (helyzetnevek), `session.aktív_státuszok` (pl. `"vérző (1)"`), `session.aktív_fegyver`
(`fegyverek[].id` / `puszta_kéz` / `pajzs`), `session.aktív_fegyver_bal` (`fegyverek[].id` / `""`), `session.aktív_távfegyver`
(`távfegyverek[].id` / `alkalmatlan:<fegyver név>` / `alkalmi_tárgy`), `session.fegyverfogás` (`egyfegyveres` / `fegyver_pajzs` / `fegyver_hárító` / `kétkezes`),
`fegyverek`, `távfegyverek`, `tulajdonságok.<név>`. Nem létező fegyver-id hiba; új `fegyverek` listában maradjon benne a kézben
lévő fegyver id-je (vagy előbb állítsd `puszta_kéz`-re).
`session.aktív_taktikák`-nál a sim a webapp-választó szabályait tartja: megkötés, kombináció, elérhető fok (Támadó / Védő:
`3` vagy a Harcmodor szint szerinti MAX), VÉ-eltolás legfeljebb ±12. Tiltott választás = hiba. Szabályon kívüli
"mi lenne, ha" teszthez a forgatókönyv `módosít` mezőjével tedd fel (azt a sim nem ellenőrzi).

### 5.2 Próbák

```json
{"lépés":"tulajdonságpróba","ki":"a","tulajdonság":"erő","nehézság_ELGÉPELVE":5}     → hiba: ismeretlen mező
{"lépés":"tulajdonságpróba","ki":"a","tulajdonság":"erő","nehézség":5}
{"lépés":"képzettségpróba","ki":"a","képzettség":"akrobatika","tulajdonság":"ügyesség","nehézség":12,"eh":1}
{"lépés":"képzettségpróba","ki":"a","képzettség":"észlelés","tulajdonság":"érzékenység","ellenpróba":true}
```

- Pontosan egy kell: `nehézség` (-1 = rejtett célszám) vagy `ellenpróba: true`.
- Opciók: `eh` (-2..+2, kézi Előny/Hátrány), `módosító` (KM dobásmódosító), `összetett`, `kiterjesztések`, `helyzetfüggő`,
  `vállalás`, `szituációs`, `érzék`, `fortélyBónuszok`. Az eredmény felsorolja a választható opciókat
  (`módosítóTáblák`, `kiterjesztőFortélyok`, `fortélyBónuszok`, `szituációs`, `érzékOpciók`) - ezekből építsd a következő lépést.
- Eredmény: `kimenet` (`dobás` / `lehetetlen` / `biztos_siker` / `tiltott`), `bázis`, `célszám`, `összeg`, `siker`, `felirat`.

### 5.3 Szituációk (md/150) és ellenpróba

```json
{"lépés":"szituáció","szituáció":"eses_magasbol","ki":"a","tulajdonság":"edzettség","sor":2,"módosítók":["susnya","bőrvért+"]}
{"lépés":"szituáció","szituáció":"lopakodas_rejtozes_es_eszlelese","ki":"a","tulajdonság":"ügyesség",
 "ellenfél":{"ki":"b","módosítók":["aktív észlelés"]}}
{"lépés":"ellenpróba","próbázó":{"lépés":"tulajdonságpróba","ki":"a","tulajdonság":"gyorsaság"},
 "ellenfél":{"lépés":"tulajdonságpróba","ki":"b","tulajdonság":"gyorsaság"},"darab":3}
```

- A szituációk listája, ágai, nehézség-táblái és módosítói: `data/tables/szituaciok.json`. Rossz `ág` / `sor` / módosítónév
  esetén a hiba felsorolja a lehetőségeket.
- Ellenpróba döntetlen: `győztes: null` - a hatás is döntetlen; ha indokolt, kérj újabb ellenpróbát.
- 14 szituációnak nincs gépi próbája (szöveges, vagy harci mechanika): a hiba kiírja a `megjegyzés`-t, a harciaknál ez a recept
  (melyik harci lépés, milyen mezőkkel). Lejátszott példák: `web/karakter/src/sim/__golden__/szituacio-harci.lepesek.json`.

### 5.4 Közelharc

| Lépés | Mezők |
|---|---|
| `kör_eleje` | - (VÉ regeneráció, a kör-állapot törlése) |
| `kezdeményezés` | `résztvevők?`, `eh?` / `kézi?` (`{id: szám}`), `távharc?` (id-k, akik ebben a körben lőnek), `fegyverért?` (`[{"lövész":"b","támadó":"a","távolság":6,"hátrány":1}]`: a lövész nyúl a fegyveréért - a támadó KÉ −távolság, a lövész KÉ dobása Hátrány-1 / -2; md/150). Öngyilkos roham: legfeljebb 1x / küzdelem - a második bejelentés a kezdeményezésnél hiba. |
| `támadás` | `ki`, `cél`, `mód?` (fegyvermód index), `eh?`, `kézi?`, `sebzésEh?`, `sebzésKézi?`, `elpusztíthatatlan?` |
| `passz` | `ki` |
| `kihúzás` | `ki` (a pajzsába beakadt fegyvert húzza ki: a saját sorhelyén, a kör hátralévő támadásai elvesznek; ha már nincs támadása, a következő körben) |
| `seb` | `ki`, `érték`, `típus` (S/V/Z/FP), `sfé?`, `elpusztíthatatlan?` (zuhanás, vérzés, égés...) |
| `haldoklás_próba` / `stabilizál` / `győzelmi_szabály` | `ki` |
| `kör_vége` | - (a le nem adott támadások elvesznek) |

- Kezdeményezés után **sorrend van**: csak a soron következő harcos léphet (`támadás` / `passz` / `manőver` / `lövés`).
  A hiba megmondja, ki következik. Kezdeményezés nélkül a támadás szabad (egyedi teszt); utána, ha a kör támadásai elfogytak, `kör_vége` / `kör_eleje` jön.
- A pár-szabályokat (Fegyverelőny / -hátrány, Közrefogás, Hátulról támadás pajzs nélkül, Orvtámadás: pusztakezes VÉ, csak az 1. támadásra, Roham lejárat, méretkülönbség)
  a sim maga alkalmazza a támadás idejére (a **Beszorítva** helyzetben lévő, Beszorítható fegyveres Fegyverhátrányban van, az ellenfele Fegyverelőnyben; ha mindkettő ilyen: Fegyverazonosság). A **Közrefogást** csapatharcban automatikusan is: akit ebben vagy az előző
  körben 2+ ellenfél támadott közelharcban, annak a Fegyverelőnye semleges. Ezt te is kihasználhatod: két rövid fegyveres
  ugyanarra a hosszú fegyveresre (a `jelenet`-ben: `közrefogva`, `támadói`).

### 5.5 Manőver (fázisonként)

```json
{"lépés":"manőver","ki":"a","cél":"b","manőver":"lefegyverzés","mp":2,"ellenMp":1,"követelmény":"mind"}
{"lépés":"manőver_fázis"}
{"lépés":"manőver_fázis"}
```

- A `manőver` elindítja (elhasználja `ki` támadását, max 1 / kör). Az MP-t **előre** kell megadni (max 4 / védő max 2,
  a maradék keretből). A követelmények közül, amit a gép nem tud eldönteni, ahhoz `követelmény` kell (a hiba felsorolja őket).
  Hiányzó Erős harci helyzet követelmény (pl. Felállás földről Földön fekve nélkül, Belharcba kerülés már belharcban,
  Távoltartás Fegyverelőny nélkül): a manőver nem választható, hiba (a támadás nem használódik el).
- Utána fázisonként egy `manőver_fázis` (Megakasztás / Végrehajtás / Ellenpróba). Közben más harci lépés hiba.
  `manőver_megszakít`: elveti, az MP megmarad.
- Siker után a gépi hatás (pl. Földön fekve, Belharci helyzet, fix ÉP seb) automatikus (`gépiHatás`), a többi szöveges hatást
  (`hatás`) neked kell `beállít`-tal alkalmazni, ha számít.
- Sebző manőver (Precíz támadás - páncéltalan területre / pontra): sikeres Ellenpróba után fegyveres sebzés, mint találatnál (`sebzés` az eredményben). A fegyver
  módját a Végrehajtás lépésén adod meg (`mód`), a sebzés-mezőket (`sebzésEh`, `sebzésKézi`, `elpusztíthatatlan`) az E lépésen.
  A túldobás és a k20 Előny a Végrehajtás dobásából jön; Orvtámadásból (csak E, ott adod a `mód`-ot is) és harcképtelen célnál
  nincs ilyen. A pontra szúró módot kér (pl. Kard, lovag: `"mód": 1`), vágó móddal hiba. Az SFÉ kimarad, a pontra +5 ÉP-t ad (a manőver `gépi_hatás`-ából, nem lépés-mező). Nehézség: páncéltalan 5,
  pontra 10. A lefedettség-sort a sim a célpont páncéljából választja (100%: nem kísérelhető meg), `szituációs`-sal felülírható; a szem módosítója kézi. Sikertelen E: nincs sebzés.
- Orvtámadás alatt harci taktika nem lehet aktív (hiba); a beépített AI ilyenkor leveszi, és nem választ újat.
- A manőverek listája, fázisai, nehézsége, követelményei: `data/tables/manoverek.json`, vagy a `nezet` `manőverek` mezője.

### 5.6 Távharc

```json
{"lépés":"kezdeményezés","távharc":["a"]}
{"lépés":"lövés","ki":"a","cél":"b","távolság":25,"szorzók":{"célpont_mozgás":3,"szél":1},"kitérés":"íjak"}
{"lépés":"területlövés","lövészek":["a","c"],"célpontok":["b","d"],"fegyver":"Rövid íj","távolság":60,"pajzs":{"b":"közepes"}}
```

- A lövész aktív távfegyverével lő (`session.aktív_távfegyver`). Kezdeményezésnél a `távharc` listán szereplők a
  távfegyver ütemében kapnak sorhelyet, és azokon csak lőhetnek.
- Hajítás alkalmatlan fegyverrel: a saját távfegyverek utáni indexeken a karakter közelharci fegyverei és pajzsa (a
  fortély elemeivel elöl; a Tőr, Kő, Ramiera saját távfegyver), utánuk az Alkalmi tárgy. Fortély nélkül is választható; a
  hajítás-helyzet (Hátrány a CÉ- és a sebzésdobásra) magától hat, a fortély mérsékli. A sorrend: `nezet` / `allapot`.
- Szorzó-id-k: `data/tables/tavharc_szorzok.json`. `kitérés`: a cél Lövéskitérése, a bejövő fegyver kategóriája
  (`nem_alkalmas_tárgyak`, `korlátosan_alkalmas`, `dobófegyverek`, `íjak`, `nyílpuskák`). Helyhez kötött / leszorított célnál hiba.
- Nyílpuska: lövés után a következő kör újratöltés (nincs támadás), hacsak a fortély nem enyhíti. Kharei nyílpuska: 5 körön át lő, utána 1 kör újratöltés.
- `páros: true`: Páros, kétkezes hajítás (hajítófegyver, 2 dobás Hátrány-1-gyel).
- `pajzsba: true`: Pajzsbénító fegyverrel (Dárda, Hajítóbárd, Dobóháló) a cél pajzsába; találat: nincs seb, Pajzs-VÉ -3 / -5 és
  Blokkolt helyzet a célon, amíg `kihúzás`-sal ki nem húzza. A Pajzsrongáló fegyver (pl. Balta) magától rongál: Támadó k20 11-20
  → a cél Pajzs-VÉ -1, tartósan (eredmény: `pajzsRongálás`).

---

## 6. Teljes csata külső irányítóként (`auto` + `kulso`)

Ez a fő mód egy intelligens agentnek: te irányítod a saját harcosod(at), a többit a beépített `taktikai_ai` (vagy egy másik
agent). A sim viszi a kör menetét, a sorrendet, a manőver-fázisokat, a haldoklás-próbákat.

```bash
node dist-sim/sim.mjs auto csata.json --strategia b=kulso --naplo /tmp/csata.naplo.json
```

A protokoll soronként egy JSON:

- **stdout → te**: `{"kérdés": {"fajta": "...", "ki": "b", "jelenet": {...}, "hiba": "..."?}}`
- **te → stdin**: a válasz egy sorban.
- A harc végén az utolsó stdout sor: `{"eredmény": {"győztes": 0, "kör": 4, "lépések": 34, "harcosok": [...]}}`
  (`győztes`: a győztes oldal, vagy `null`: döntetlen / körlimit).

### 6.1 A kérdések és a válaszok

| `fajta` | Mikor | Válasz |
|---|---|---|
| `kör` | Minden kör elején, a kezdeményezés előtt | `{"lépések": [ ...csak beállít / próba, csak a saját harcosodra ], "távharc": true?}` - pl. taktikaváltás: `{"lépések":[{"lépés":"beállít","ki":"b","mező":"session.aktív_taktikák","érték":[{"név":"Védő","fok":3}]}]}`; semmi: `{}` |
| `támadás` | A harcosod sorhelyén | **Egy** lépés a te harcosodtól: `támadás`, `lövés` (ha `távharc`-ot jelentettél), `manőver`, `passz`, `területlövés`. A manőver fázisait a sim lefuttatja. |
| `ellenMp` | Egy manőver ellened, ha a támadó nem adta meg | Egy szám (0..2, a maradék MP-dből) |

- **Hiba esetén** ugyanazt a kérdést kapod vissza `hiba` mezővel (pl. rossz célpont, szabálytalan manőver). Javítsd, és válaszolj újra.
- Ha a te harcosod manőverezik egy szintén `kulso` védő ellen, add meg az `ellenMp`-t is a lépésben (különben hibát kapsz).
- A `kör` kérdésnél a taktika a kezdeményezés előtt kerül fel, így a Kezdeményező taktika a KÉ-re is hat.

### 6.2 A `jelenet` (amiből döntesz)

```json
{
  "kör": 2,
  "következő": {"ki": "b", "index": 1},
  "manőver": null,
  "harcosok": [
    {"id": "a", "oldal": 0, "halott": false, "harcképtelen": false, "haldoklik": false, "stabilizált": false,
     "ÉP": {"max": 40, "maradék": 27}, "TÉ": 52, "VÉ": 61, "KÉ": 19, "fegyver": "Kard, lovag", "fegyverhossz": 3,
     "támadások": 2, "SP": 11, "átütés": 0, "sebzésjelleg": "vágó-egyenes", "SFÉ": 3, "páncélosztály": "lanc",
     "véRegeneráció": 1, "fájdalomtűrés": 7, "vé_csökkenés": 6, "manőverPont": 4,
     "taktikák": [{"név": "Támadó", "fok": 3}], "helyzetek": ["Hátulról támadás"], "státuszok": ["sérült (1)"],
     "manőverek": [{"id": "lefegyverzés", "nehézség": 10, "fázisok": "V,E", "követelmény": "KM dönt"}]}
  ]
}
```

- `manőverek`: csak a nem tiltott manőverek; `követelmény`: `teljesül` / `normál hiány` (Hátrány-2 az Ellenpróbán) /
  `KM dönt` (neked kell `követelmény`-t adni a `manőver` lépésben - légy őszinte: ha a narratív feltétel nem áll fenn, `erős`).
- `közrefogva` / `támadói`: Közrefogás (lásd 5.4) - ki támadta közelharcban ebben a körben.
- `TÉ` / `VÉ`: a mostani, minden módosítóval (taktika, helyzet, VÉ-csökkenés). A VÉ a támadások ellen számít.
- Részletesebb adat: `allapot --harcos <id>` (a teljes karakter JSON).

### 6.3 Mintapárbeszéd

```text
← {"kérdés":{"fajta":"kör","ki":"b","jelenet":{...}}}
→ {"lépések":[{"lépés":"beállít","ki":"b","mező":"session.aktív_taktikák","érték":[{"név":"Védő","fok":3}]}]}
← {"kérdés":{"fajta":"ellenMp","ki":"b","manőver":"földrevitel","támadó":"a","jelenet":{...}}}
→ 2
← {"kérdés":{"fajta":"támadás","ki":"b","jelenet":{...}}}
→ {"lépés":"támadás","ki":"b","cél":"c"}
← {"kérdés":{"fajta":"támadás","ki":"b","hiba":"c halott","jelenet":{...}}}
→ {"lépés":"támadás","ki":"b","cél":"a"}
...
← {"eredmény":{"győztes":1,"kör":5,"lépések":41,"harcosok":[...]}}
```

### 6.4 Utána

- A `--naplo` fájl minden lépést és eredményt tartalmaz (kockákkal). Ebből elemezheted a harcot, vagy `replay`-jel
  ellenőrizheted, és `allapot --lepes N`-nel bármelyik pillanatot visszanézheted.
- Ugyanez a forgatókönyv más `seed`-del más kockákat ad - egy stratégia értékeléséhez több seeden futtass.
- `--tiszta` (`auto`, `monte`): a harcosok seb, helyzet, taktika, státusz nélkül indulnak (a mentett állapot nem számít).

### 6.5 Helyzetértékelés döntés előtt

Mielőtt taktikát, fegyvert, manővert vagy célpontot választasz, mérd fel a helyzetet. Hol találod a simben:

| Szempont | Forrás |
|---|---|
| Környezet, hasznosítható tereptárgyak | A terep a te (KM) fordításod: 12.2 táblázat. A már élő helyzetek: `jelenet` `helyzetek`. |
| Ellenfél páncélja | `páncélosztály`, `SFÉ`, `átütés` (a sajátod). Melyik sebzésjelleg jó ellene: `data/tables/sebzesjelleg_pancel_matrix.json`. Lefedettség (Precíz támadás): 50% + sisak 10% + végtagvédettség × 10%, a páncél adatai az `allapot --harcos <id>`-ben. |
| Ellenfelek száma, túlerő | `harcosok` oldalanként (`oldal`, `harcképtelen`), `közrefogva` / `támadói`. |
| Ellenfelek fegyverei | `fegyver`, `fegyverhossz`, `támadások`, `SP`, `sebzésjelleg`. Ismert bónuszok, hátrányok: `data/tables/fegyverek_v2.json` (távfegyver: `tavfegyverek_v2.json`). |
| Saját képzettségek, fortélyok | `manőverek` (csak a nem tiltottak, `követelmény`-nyel), a teljes karakter: `allapot --harcos <id>`. |
| Bajtársak | A saját oldal `ÉP`-je, `státuszok`-a, `haldoklik` / `stabilizált`, és hogy kit támadnak. |

### 6.6 Taktikai repertoár

A felmérés alapján próbálj:

- **Előnyös harci helyzetet kialakítani**: manőverrel (Mögékerülés, földrevitel, Belharcba kerülés rövid fegyverrel hosszú
  ellen) vagy a terep kihasználásával (magaslat, fedezék, szűk hely a hosszú fegyveresnek; 12.2). Kerüld azt, ami neked rossz
  (pl. Közrefogás túlerő ellen: hátrálj szűk helyre).
- **Harci taktikát az állapothoz választani**: jó ÉP-nél és gyenge védelmű ellenfélnél támadó, rossz ÉP-nél védő taktika;
  a `kör` kérdésnél állítod (`session.aktív_taktikák`).
- **Megfelelő fegyvert választani**: a sebzésjelleg az ellenfél páncéljához (zúzó lemez ellen, szúró a fedetlen pontra),
  a hossz a helyhez és az ellenfél fegyveréhez. Váltás: `beállít` `session.aktív_fegyver` / `fegyverfogás`.
- **Csapat szinten heterogén kombókat kialakítani** az aktuális ellenfelek ellen, pl.:
  - az egyik földre viszi a célt, a másik a földön fekvőt támadja;
  - ketten egy célra: Közrefogás (a sim 2+ közelharci támadónál magától alkalmazza);
  - pajzsos / védő taktikás elöl tartja a legerősebb ellenfelet, a többiek a gyengébbeket gyorsan kiiktatják;
  - távharcos a közelharc mögül a sebesült vagy a páncéltalan célra lő.
- **Célpontot okosan választani**: a fókuszált tűz gyorsabban csökkenti az ellenfél támadásszámát, mint a szétszórt.

---

## 7. A beépített `taktikai_ai` (az ellenfeled)

A Python `code/fegyvergenerator/taktikai_ai.py` portja. Érdemes ismerni, mert kihasználható:

- **Taktika**: kör elején állapot szerint (a helyzetkészleten talált stratégia, `AI_STRATÉGIA`): túlerő ellene → Plusz
  támadás + Támadás erőből 1; bajban (ÉP < 50% vagy VÉ-csökkenés ≥ 8) → Plusz támadás + Támadó MAX; ha a te VÉ-d lement
  (≥ 6) → Roham; egyébként Kiváró (több ellenfél ellen taktika nélkül). A Roham / Öngyilkos roham nekifutást kér (md/065_02):
  aki ebben a harcban már közelharcban volt (támadott vagy támadták), annak a bejelentése hiba, kivéve egy sikeres
  Kibontakozás után. Az AI ilyenkor a következő szabályra lép, tehát a gyakorlatban csak az 1. körben rohamoz.
- **Manőver**: kör elején **súlyozott véletlennel** dönt, tesz-e manővert (Belharcba kerülés, ha legalább 3 kategóriával rövidebb, belharcos
  fegyvere van; Mögékerülés túlerőben; földrevitelek; Felállás, ha a földön fekszik).
- Célpont: mindig a legkevesebb ÉP-jű, aztán a legkisebb VÉ-jű harcképes ellenfél.
- Ellen-MP: véletlenszerű, a manőver veszélyessége szerint.
- Csak közelharcban dönt (távharci és lovas döntést nem hoz). Ha nem támadhat (Teljes Védekezés, leszorítva, ...), puszta kézre vált, ha úgy támadhat, különben passzol.

---

## 8. Tippek, buktatók

- **Olvasd a hibaüzenetet.** Szinte mindig felsorolja a helyes értékeket (lehetséges ágak, sorindexek, id-k, ki következik).
- **Id-k és nevek**: a játékadat `data/tables/*.json`-ban (manőverek, szituációk, taktikák, harci helyzetek, fegyverek,
  távfegyverek, szorzók). A taktikát és a helyzetet a `session`-ben **név** szerint kell megadni (`"Támadó"`, `"Földön fekve"`),
  a manővert és a szituációt **id** szerint (`"lefegyverzés"`, `"eses_magasbol"`).
- **Egy lépés = egy döntés.** Ne próbálj „előre” több harcost léptetni: a sorrendet a sim tartja.
- **A kocka nem a tiéd.** A `dobások` mezővel kényszeríthetsz kockát, de egy játszma értékeléséhez ne tedd - az torzít.
  Kényszerített kockát what-if vizsgálatra használj (pl. „mi lett volna, ha 20-at dob").
- **Narratív feltételek** (KM-döntés): ahol a sim `követelmény`-t vagy `beállít`-ot kér, ott te vagy a KM. Légy
  következetes: ha nincs hely kitérni, ne jelents Lövéskitérést.
- **Haldoklás**: `auto` a harc végén (és `--haldoklas-kor N`-nél N körönként) dobat. Kézi futásnál neked kell
  `haldoklás_próba` / `stabilizál` lépést adni.
- **Ha egy szabály nem tiszta**, nézd meg a szabálykönyvet az `md/` alatt: `grep -rln 'kulcsszó' md/`, majd a talált fájl
  releváns heading-szakaszát olvasd el (belépési pont: `md/szabalyrendszer.md`; szituációk: `md/150*`). A beszédes,
  számozott fájlnevek már mutatják a fejezetet. A `work/szilank.rpg.full.md` (minden md egy fájlban) NEM erre való: ~1,1 MB,
  egyben nem olvasható be, és éjszakai állapot, így a napközbeni szabálymódosítások hiányoznak belőle.

---

## 9. Amit a sim (még) nem modellez

- Mozgás, pozíció, távolság-változás a térben (a `távolság` minden lövésnél a te bemeneted). A Közrefogás ezért közelítés
  („2+ ellenfél támadta”), nem valódi „két oldalról”.
- Harci láz fokozatai. (Az élőholt / szörny regeneráció modellezett: a karakter
  `lény_regeneráció` mezője, pl. `módosít: {"lény_regeneráció": {"vé_teljes": true, "ép": 1}}`; a Harcos elme-szerűhöz a fortély.)
- Lovas harc döntései, csatamágia (md/076).
- Manőverek feltételes hatásai (Leütés hátulról Ájulás / Bódultság, Véreztetés, Lefegyverzés / Fegyvertörés fegyvervesztése):
  ezek a `hatás` szövegben vannak, `beállít`-tal alkalmazhatók.
- Ki szorít le kit: a sim nem jegyzi. A Kibontakozás és a Belharcból kibontakozás sikere ezért a célpontról mindig leveszi a
  Leszorítva helyzetet, akkor is, ha egy harmadik fél szorítja le. 3+ résztvevős harcban ilyenkor `beállít`-tal tedd vissza.
- Látás: a Vakharc helyzetet te állítod, harcosonként a saját látása szerint. Infralátás / Ultralátás 1. fok sötétben: `Vakharc -
  félhomályban`; Ultralátás 2+ (Infralátás 2, ha van hőkép-eltérés): nincs Vakharc helyzet. A Láthatatlan nullázása és a Vakharc
  fejlesztése automatikus. Ha a láthatatlant valamely érzékkel meglátják (1-2 fok Előny elvész): KM-döntés, `eh`.

Ha egy szabályt hibásnak vagy hiányosnak találsz, a naplórészlettel (forgatókönyv + lépések) jelezd: így pontosan
reprodukálható.

---

## 10. Kapcsolat a webappal

A sim **nem a futó webappot hívja**: külön Node-folyamat, ugyanazzal a szabálykóddal (`web/karakter/src/engine/`) és
játékadattal (`data/tables/*.json`), mint az app. Ezért számol ugyanúgy, de futás közben nincs kapcsolat köztük.

Adatcsere karakter JSON-nal, mindkét irányban:

- **App → sim**: a webappban egy karakter egyedi mentése (`<név>_<tsz>tsz.json`) változtatás nélkül mehet a forgatókönyv
  `karakter` mezőjébe (útvonalként). A mentés extra mezői (`mentés_dátum`, `_undo`) nem zavarnak.
- **Sim → app**: `node dist-sim/sim.mjs allapot <fk> <napló> --harcos <id> > karakter.json` - a karakter a napló végén (vagy
  `--lepes N` után), sebekkel, VÉ-csökkenéssel, státuszokkal, taktikákkal. Az app fájlbetöltésével visszatölthető, és a
  webappban folytatható a játék.

Programból (Node / TS, a CLI nélkül) ugyanez elérhető a `web/karakter/src/sim/` moduljaiból: `forgatókönyvFájl` /
`kezdőVilág` (vilag.ts), `végrehajt`, `futtat`, `visszajátszik` (feloldas.ts), `autoHarc` (generátor: kérdés-válasz),
`autoFuttat` (auto.ts), `jelenet` (strategia.ts).

---

## 11. MCP-n keresztül (eszközhívások)

A `szilank-sim` MCP szerver ugyanazt tudja, mint a CLI, de eszközhívásként, és a világot munkamenetben tartja (nem kell
naplófájlon át folytatni). Indítás: a repó gyökeréből a `.mcp.json` szerint; kézzel:

```json
{ "mcpServers": { "szilank-sim": { "command": "node", "args": ["web/karakter/scripts/sim-mcp-start.mjs"] } } }
```

(a `node` argumentuma a repó gyökeréből értendő, más kliensnél abszolút útvonal; az indító buildel, majd elindítja a
`dist-sim/sim-mcp.mjs`-t). Az eszközök relatív fájl-útvonalai mindig a repó gyökeréhez képest értendők, bármi a kliens
munkakönyvtára; abszolút útvonal is megy. Ha a `tools/list`-ben csak a `szilank_sim_nem_elerheto` eszköz van, a szerver nem
indult: a leírása megmondja, miért (hiányzó `node_modules`, régi Node, build-hiba) - szólj a felhasználónak, vagy ha
engedélyt kapsz, futtasd a teendőt, majd kérd a szerver újraindítását.

Tipikus menetek:

- **Kézi lépések**: `betolt {fajl}` → `munkamenet` + `jelenet` → `lepes {munkamenet, lepes}` lépésenként (a lépések az
  5. fejezet szerint) → `nezet` / `allapot` → `naplo_mentes`. Hibás lépésre `isError` + `{hiba}`, az állapot nem változik.
- **Teljes csata, te irányítasz egy-két harcost**: `betolt` → `harc_indit {munkamenet, iranyitas: {"a": "kulso"}}` →
  `{kérdés}` (fajta: `kör` / `támadás` / `ellenMp`, `jelenet`-tel, mint a 6. fejezetben) → `harc_valasz {munkamenet, valasz}`
  → ... → `{eredmény}`. A válaszok formája a 6.1 szerint (kör: `{}` vagy `{"lépések": [...], "távharc": true}`; támadás:
  egy lépés a kérdezett harcostól; ellenMp: szám).
- **Statisztika**: `monte {fajl, n, tiszta: true}` (n legfeljebb 500 hívásonként; többet `seed_tol`-lal részletekben, pl.
  1, 501, 1001...). Nagy csapatoknál (6 a 6 ellen ~1 s / harc) kisebb n-nel kezdj, mert a kliens hosszú hívásnál
  időtúllépésbe futhat.
- **Generált csapat ellenőrzése**: `ellenoriz {fajl: "<csapat.json>"}` (3.1).
- **Regresszió**: `replay {fajl, naplo, tiszta?}` - ha a munkamenet `tiszta: true`-val indult, itt is add meg.

A munkamenetek a szerver leállásával elvesznek: ami fontos, azt mentsd (`naplo_mentes`), és a repón kívülre.

---

## 12. Szituációs, tömeges tesztelés (terep, felállás, kreativitás)

**Paraméterek**: ebben a fejezetben így hivatkozunk együtt a taktikára, a harci helyzetre, a manőverre, a páncélzatra, a
fegyverzetre és a képzettséghasználatra.

### 12.1 Alapelv

- A Szilánk rendszere **erősen taktikus, szituációs**: különböző helyzetekben különböző paraméterek használata eredményes.
  Ezért van belőlük ennyi: aki kreatív, szinte bármilyen körülményt az előnyére fordíthat.
- A tömeges teszt célja annak mérése, hogy a paraméterek **jól vannak-e súlyozva**. Ne csak „tiszta szoba” párbajt futtass:
  ugyanaz a két ellenfél / csapat találkozzon sokféle terepen és felállásban (az egyik lopakodik, kevés a hely a nagy
  fegyvereknek, folyó mellett a páncél kockázatos...).
- **A menekülés is opció.** Egy harcos / csapat, amelyik reménytelen helyzetben van (rossz ÉP-arány, túlerő), menekülhet.
  A teszt-kimenet ilyenkor „menekült”, nem vereség.
- **A fizikai környezet** (akadályok, műtárgyak, épületek, folyók, fedezékek, növényzet, magaslat, fény) és annak
  intelligens használata a teszt lényeges része. Használd a fantáziádat.

### 12.2 A terep lefordítása a sim nyelvére

A sim nem modellez teret (9. fejezet): a terepet **te, mint KM** fordítod le a meglévő eszközökre. Légy következetes: amit
a terep megenged, azt mindkét oldal használhatja.

| Terepelem | Sim-eszköz |
|---|---|
| Csúszós, sáros, jeges talaj; gázló | harci helyzet `Csúszós talaj` (`session.aktív_helyzetek`) |
| Domb, lépcső, fal teteje, lóháton gyalogos ellen | `Magasabbról`, `Lovas harc` |
| Fedezék, oszlop, bokor, szekér mögött | `Takarásban harcolás`; távharcban a `tavharc_szorzok.json` szorzói |
| Szűk sikátor, folyosó, tömeg, sarokba szorítás | `Beszorítva`, `Blokkolt - közepesen` / `- erősen` |
| Éjszaka, barlang, köd, füst | `Vakharc - félhomályban` / `- sötétben` (a látás szerint, 9. fejezet) |
| Rajtaütés, les | szituáció `lopakodas_rejtozes_es_eszlelese` → `Meglepetés` / `Orvtámadás` |
| Folyó, mocsár, vízbeesés páncélban | szituáció `viz_alatt_birni_harcolni` |
| Szakadék, fal, tető | szituáció `eses_magasbol`, `maszas_osszetett_pelda`, `ugras_magasba_tavolba` |
| Út, szekerek, lovasok | szituáció `elugrani_lovaskocsi_elol` |
| Távolság, mozgó cél, futó lövész | `lövés` `távolság` + `szorzók` (`célpont_mozgás`, `lövész_mozgás`), `kitérés` |
| Felkészülés a harc előtt (fegyver, fogás, páncél, pajzs) | `beállít` `session.aktív_fegyver` / `fegyverfogás` (pajzshoz: `fegyver_pajzs`) / `aktív_páncél`, vagy a forgatókönyv `módosít` mezője |
| Menekülés harcból | manőver `kibontakozás`, utána szituáció `menekules_uldozes_futas` (rövidtáv / üldözés; a távolságot te vezeted) |

A teljes lista: `data/tables/harci_helyzetek.json`, `data/tables/szituaciok.json`, `data/tables/manoverek.json`.

**Példa felkészülésre**: lovon közelít a völgyből a háromtagú üldöző csapat, lemezvértben. A csapat harcosa az alatt a pár perc
alatt, amíg odaérnek, lecseréli másfélkezes kardját kétkezes buzogányra (zúzófegyver jobb a lemezvért ellen).

### 12.3 Kreativitás-szint

Oldalanként / harcosonként állítható tesztváltozó: mennyire találja fel magát egy szituációban, mennyire találja meg a
megfelelő paramétert.

| Szint | Viselkedés |
|---|---|
| 0 - merev | Ugyanazzal a felszereléssel, taktikával harcol bárhol (a beépített `taktikai_ai` szintje). |
| 1 - kézenfekvő | Felismeri a nyilvánvaló váltást: fegyvercsere az ellenfél páncéljához / a hely szűkösségéhez, Védő taktika rossz ÉP-nél, páncél levétele víz mellett. |
| 2 - leleményes | Aktívan kihasználja a terepet: magaslatot, fedezéket keres, lest állít, szűk helyre csalja a hosszú fegyverest, manővert a helyzethez választ, időben menekül. Végigmegy a 6.5 felmérésén és a 6.6 repertoárján. |

Ugyanazt a felállást mindkét oldalon több szinttel érdemes futtatni: a győzelmi arány változása mutatja, mennyit ér az adott
paraméter az adott terepen.

### 12.4 Scriptes vagy agent-vezérelt futás

| | Scriptes (`monte`, `auto` `taktikai_ai` / `egyszeru`, `run`) | Agent-vezérelt (`auto` / `harc_indit` `kulso`-val) |
|---|---|---|
| Mire jó | Sok seed, statisztika egy rögzített felállásra | A kreativitás mérése, kihasználható-e egy paraméter |
| Fegyver / páncél / fogás | Csak harc előtt, a forgatókönyvben (`módosít`, karakter `session`): a döntést a forgatókönyv írója hozza meg | Harc előtt és közben is (`beállít` a `kör` kérdésnél) |
| Tartós harci helyzet (terep) | Igen: a karakter `session.aktív_helyzetek`-ben, **`--tiszta` nélkül** (a `--tiszta` törli a helyzeteket, taktikákat, sebeket) | Igen, és körönként változtatható |
| Szituáció-próba (les, úszás, esés) | Csak `run` / `step` lépésként, külön futásban: az eredménye nem folyik át automatikusan egy `monte`-ba. Az ágakat (pl. sikeres les → `Orvtámadás`, sikertelen → nincs) külön forgatókönyv-változatként futtasd | Igen, a `kör` kérdés `lépések`-ében (csak a saját harcosodra) |
| Taktika, manőver | A `taktikai_ai` választ (7. fejezet), a terepet nem nézi | Te választasz, a terep szerint |
| Menekülés | Nincs (a `taktikai_ai` nem menekül) | Igen: `kibontakozás` manőver, majd futás |
| Kreativitás-szint | Csak a 0. szint, ill. az 1-2. szint előre „befagyasztva” a forgatókönyvbe | Mindhárom szint |
| Költség | Gyors (6 a 6 ellen ~1 s / harc) | Lassú, drága: kevés futás, statisztikailag gyenge |

**Menekülés a simben**: nincs „elmenekült” állapot, és a `monte` / `auto` eredménye csak győzelem / döntetlen / körlimit.
Sikeres kibontakozás és futás után a menekülő harcost a következő körökben passzoltasd, és a kimenetet te könyveld
„menekült”-nek (a beépített AI közben még célba veheti: ezt a naplóban jelezd).

### 12.5 Javasolt munkamenet tömeges teszthez

1. **Alap-felállás**: két csapat / ellenfél (3.1), `ellenoriz`-zel tisztán.
2. **Terep-variációk**: N terep (12.2 alapján), mindegyikhez egy rövid `leírás` a forgatókönyvben.
3. **Felderítés agent-módban**: terepenként néhány `kulso` játszma 2. kreativitás-szinten: mely paraméterek döntenek itt.
4. **Befagyasztás**: a felismert jó döntéseket forgatókönyv-változatokba írod (0. szint: alap felszerelés, helyzetek
   nélkül; 1-2. szint: helyes fegyver, illő helyzetek, nyitó szituáció ágai külön változatként).
5. **Tömeges futás**: `monte` változatonként, `--tiszta` nélkül, több száz seeden.
6. **Összesítés**: változatonként győzelmi arány, körszám, túlélés; a szintek közti különbség = az adott paraméter súlya az
   adott terepen. A gyanúsan erős / gyenge paramétert naplórészlettel jelezd (9. fejezet vége).

### 12.6 Terep-ötletek

- **Szűk sikátor**: alabárdos vs. tőrös; `Beszorítva` / `Blokkolt`: mennyit ér itt a hosszú fegyver?
- **Gázló**: lemezvértes vs. bőrvértes; `Csúszós talaj`, vízbeesés páncélban (`viz_alatt_birni_harcolni`).
- **Erdei les**: lopakodó íjászok; `lopakodas_rejtozes_es_eszlelese` → `Orvtámadás`, majd `Takarásban harcolás`.
- **Lovas üldözés a völgyben**: felkészülési idő (fegyvercsere), `Lovas harc`, `Magasabbról`, távharc mozgó célra.
- **Éjszakai tábor**: alvók felriasztása, `Vakharc - sötétben`, `Fegyverrántás meglepetésből`, páncél nélkül.
- **Hídfő**: kevés hely, egyszerre egy-két ellenfél; `Blokkolt`; a sim a Közrefogást 2+ támadónál magától alkalmazza, ezért a hídon egy célra egyszerre csak egy ellenfél támadjon; menekülés csak hátrafelé.
- **Emeletes ház, lépcső**: `Magasabbról`, `Beszorítva`, `eses_magasbol`.
- **Kocsma-verekedés**: `Közönség előtt`, rögtönzött fegyverek, `Hajítás nem dobásra készített tárgyakkal`.
- **Hajófedélzet viharban**: `Csúszós talaj`, `Elvesztett egyensúly`, vízbe esés.
- **Romos templom**: oszlopok mögötti fedezék (`Takarásban harcolás`), íjászok a karzaton (`Magasabbról`).
- **Városi kaland**: piac, sikátor, háztetők, őrjárat; `Közönség előtt`, `Beszorítva`, `eses_magasbol`, rögtönzött fegyverek, menekülés tömegben.
- **Dungeon crawling**: folyosó, ajtónyílás, sötét terem, csapda; `Blokkolt`, `Vakharc - sötétben`, egyszerre kevés ellenfél, rövid fegyver előnye.

### 12.7 Agent-csapat: KM + 4 JK

Teljes játék-szerű teszthez több agent játszik egy `auto` futásban:

- **KM-agent**: felállítja a terepet és a felállást (forgatókönyv, 12.2 fordítás), eldönti a narratív feltételeket
  (`követelmény`, helyzetek, szituáció-ágak), és irányítja az ellenfeleket (`kulso`), vagy a beépített AI-ra hagyja őket.
- **JK-agentek** (pl. 4): harcosonként egy, mind `kulso` (`--strategia a=kulso,b=kulso,...`). Mindegyik a 6.5 / 6.6 szerint
  dönt, és egyeztet a bajtársaival (kombók, célpont).
- **Koordinátor**: egyetlen sim-folyamat van, a kérdéseket a `kérdés.ki` alapján osztja a megfelelő agentnek, és a választ
  visszaírja a stdin-re.
- **Felállás**: 1:1 (egy JK egy ellen) és két csapat harca.
- **Színterek**: mindegyik csapat-összeállításnak más színtér kedvez (pl. városi kaland, dungeon crawling, nyílt terep; 12.6).
  Ugyanazt a csapatot több színtéren futtasd, és jegyezd fel, hol erős és hol gyenge.


