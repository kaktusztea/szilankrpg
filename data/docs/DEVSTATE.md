# Szilánk RPG - Fejlesztési állapot

> Konvenciók, build, irányelvek → **AGENTS.md**
> Kódtérkép, fájl-felelősségek → **MAP.md**
> Engine formulák → **engine_spec.md** (§1-§43)
> UI viselkedés → **gui_spec.md**

## Tartalom

- [Nyitott tételek (áttekintés)](#nyitott-tételek-áttekintés)
- [Fegyverek: hangolás és utómunka](#fegyverek-hangolás-és-utómunka-) 🚧
- [Headless sim](#headless-sim-) 🚧
- [Good to have](#good-to-have-) 💡
- [Fontos adatmodell összefoglaló](#fontos-adatmodell-összefoglaló)
- [Szabálykönyv (md/) konvenciók, tanulságok](#szabálykönyv-md-konvenciók-tanulságok)

---
## Nyitott tételek (áttekintés)

- **Fegyverek: hangolás és utómunka** - paraméter-hangolási javaslat (jóváhagyásra vár), `raw`→`final`, custom fegyver
- **Headless sim** - F1-F4 kész (próbák, közelharc, szituációk, manőver, távharc, AI / külső irányító, Monte Carlo, heterogén csapatok, MCP szerver); hátra: böngészős ellenőrzés, nem modellezett harci szabályok, szituáció-maradék, csapat-maradék
- **Good to have** 💡 - Harc alakzatban (§28), Méreggenerátor (§39), Manőver popup konstansok → `konstansok.yaml`, ellenfél statblokk nézet (nem sürgős)

---
## Fegyverek: hangolás és utómunka 🚧

Utómunka (a v2 bevezetés lezárult):
- [ ] Balansz `raw` → `final`: mind a 67 fegyver `state: raw` (a `fegyverek.yaml` `state` mezője a mérőszám). Eszközök: `code/fegyvergenerator/` szimulátor + taktikai AI, l. wiki `STUDY.fegyvergenerator_harcszimulacio`.
- [ ] Custom (egyedi, generált) fegyver a karakterben: `fegyverek[].custom` séma-mező + build-time vagy runtime kiértékelés (nyitott döntés) - wiki `STUDY.fegyvergenerator_v2` 4a.

### Bemenő paraméterek hangolása (javaslat, jóváhagyásra vár)

Forrás: `data/sources/fegyverek/fegyverek.yaml` (WORK paraméterek). Szempontok: középkori fegyverismeret + más fantasy RPG-k konvenciói, a Szilánk Fegyvergenerátor modelljén belül (`code/fegyvergenerator/modell.py` `modok()`), a Fegyver extrák (`extrak.yaml`) és a Felszerelés pont (`max(hossz-pont, súly-pont)`, `md/010_03_06`) figyelembevételével.

Az értékek Erő=0 bázisértékek, a generátorral kiszámolva (előtte → utána).

#### A) Ellentmondások (javítás javasolt)

1. **Szigony, egykezes: `hossz` 5 → 3.** A neve egykezes, de a hossz 5 másfélkezes forgatást ad (+ fölösleges "1 kézzel" mód).
```
előtte  másfélkezes  TÉ5 VÉ5 SP+8 Seb7 (+ 1 kézzel)
utána   egykezes     TÉ3 VÉ3 SP+7 Seb7
```
2. **Csatabárd, kétkezes: `hossz` 5 → 7, `akadály` 2 → 1.** Most másfélkezes, "1 kézzel" móddal. A dán bárd / bárdis 1,5 m fölötti, kétkezes kategória (a hossz 7 a Beszorítható extrát is hozza).
```
előtte  másfélkezes  TÉ5 VÉ5 SP+7 Át2 Seb10 (+ 1 kézzel)
utána   kétkezes     TÉ7 VÉ7 SP+8 Át2 Seb11
```
3. **Harci kalapács: ma azonos a Buzogány, kétkezes-sel.** A harci kalapácsnak (bec de corbin, lucerni kalapács) tüskés hátoldala is van: második aktor `lándzsahegy-rövid-keskeny`, `akadály` 2 → 1.
```
utána  zúzó   TÉ7 VÉ5 SP+9 Át0 Seb10  (elsődleges, változatlan)
       szúró  TÉ7 VÉ7 SP+7 Át4 Seb10  (másodlagos, páncéltörő)
```
4. **Tőr, páncélszúró: Átütés 0.** A rondel / misericorde a páncél réseinek áttörésére készült: aktor `pengehegy-tőr` → `pengehegy-kard`. Opcionálisan + `pontos` extra (Precíz támadás).
```
előtte  TÉ3 VÉ3 SP+4 Át0  →  utána  TÉ3 VÉ3 SP+5 Át1
```
5. **Akadály egységesítése.** A hossz 7 körül vegyesen 1 és 2 szerepel. A 2 ("csak szekéren szállítható") az alabárdra / pikára illik, a kétkezes kardot vállon hordták: Kard, kétkezes 2 → 1 (Csatabárd, kétkezes és Harci kalapács: fent). Alabárd, Pika marad 2.

#### B) Realisztikusabbá tétel

6. **Csatacsákány: `súly` nehéz, `akadály` 1 → 0, második aktor `buzogányfej-tompa`.** Az egykezes harci csákány nehéz fejű, jellemzően kalapácshátú; az akadály 1 a schema szerint a lándzsa jellegűeké.
```
utána  szúró  TÉ3 VÉ3 SP+5 Át4 Seb8  (elsődleges)
       zúzó   TÉ3 VÉ1 SP+6 Át0 Seb8
       Felsz. 0→1, Erő-követelmény 2
```
7. **Buzogány, láncos: `súly` átlagos → nehéz.** Ugyanaz a buzogányfej láncon - nem lehet könnyebb az egykezes (nehéz) buzogánynál.
```
előtte  SP+6 Seb8, Felsz. 0  →  utána  SP+7 Seb9, Felsz. 1, Erő-köv. 2
```
8. **Kard, rapír: második aktor `vágóél-egyenes-átlagos` → `-rövid`, + `pontos`, + `zuzo_ellen_rosszabb`.** A rapír éle gyenge, ma mégis a vágómód adja a jobb `TÉ`/`VÉ`-t; precíziós szúrófegyver (mint a Tőrkard), a vékony penge rossz nehéz ütés hárítására.
```
vágómód  előtte TÉ6 VÉ6 SP+5  →  utána TÉ5 VÉ5 SP+4
```
9. **Szigony (egykezes, kétkezes): + `beakadas_kockazat`.** A szakállas hegy pontosan erre való.

#### C) Döntésre vár (nem módosítandó jóváhagyás nélkül)

10. **Ostor, Ostorkard: `hossz` 9 → kétkezes forgatás, Felsz. 2.** Mindkettő egykezes fegyver. Modell-korlát: a forgatás a hosszból jön, nincs "hosszú, de egykezes" kategória. A hossz 5 `TÉ`:-4 veszteség + fölösleges "1 kézzel" mód. Lehetőségek: marad / hossz 5 / felülírható `forgatás` mező (`konstansok.yaml` + séma bővítés).
11. **Erőbónusz-limit 0: Dzsambia, Rövid bot.** Hasonló fegyvereknél 2 (Kés, Furkós bot); bunkónál, ívelt tőrnél az erőnek számítania kell → mindkettő 2. A Béltépő 0-ja marad (a Pocsék védekező extrával tudatos csomag).
12. **Gyanús limitek (csak jelezve):** Kard, kígyó: 1; Kard, szablya: 4; Buzogány, egykezes és tollas: 4. A régi táblából jönnek; ha nincs mögöttük setting-indok, inkább 99 vagy 3.

#### Szándékosan érintetlen

Szilánk-specifikus fegyverek (Slan, Mara-sequor, Pugoss, Ramiera, Emrelin, Meneth), a teszt-minták (Naginata, Wakizashi), a `state` mező (marad `raw`).

#### Végrehajtáskor

- `fegyverek.yaml` módosítás → az `update_fegyvertablazat.yml` workflow (önteszt-kapu + `md_fegyvertablak_sync.py`) újragenerálja a `md/068_0x` táblákat; lokálisan is futtatható.
- Változik a `data/tables/fegyverek_v2.json` → `npm run build` (vitest is); az érintett fegyverekre épülő golden tesztek frissítendők.
- A balansz-önteszt regressziós elvárásait (`teszt.elvart`) egyik javaslat sem érinti.

---
## Headless sim 🚧

Spec: `sim_spec.md`. Kód: `web/karakter/src/sim/`. Elv: eseménynapló + az `engine/` közös szabálylogikája
(a popupok is azt hívják). Döntéshozó: a teszter AI (`step` / `auto` + `kulso`, MCP: `.mcp.json` → `sim-mcp-start.mjs`)
vagy a beépített `taktikai_ai`. Agent-kézikönyv: `sim_agent_manual.md`. Teszter-futások naplói repón kívül.

- [ ] **Böngészős ellenőrzés a feature végén** (user döntés: a Playwright token-igényes, egyszer, a végén): régi / új összevetés a
  Támadó, Sebzés, VÉ-csökkentés popupra és a VÉ gombokra (F2-ben átállítva: `tamadas-allapot.ts`, `véVáltozás`), a Manőver
  popupra (F4a: MP-választás elöl, levonás csak a végigvitt manővernél, gépi hatás gomb) és a KP-sávra / Tulajdonságok fül
  tulajdonságpont-sávjára (F4g: `engine/keret/`).
- [ ] **Harci szabályok, amiket a sim még nem modellez** (engine_spec §44.4 vége): Harci láz (fokozat-lépkedés, TÉ/SP, extra
  ÉP, 2. fokozattól nincs S4 próba - nincs hozzá állapot / adat), Öngyilkos roham „1x / küzdelem", élőholt / szörny VÉ- és
  ÉP-regeneráció (md/064_02_09 kategóriák - a lényhez nincs adatmező), a „Lövész nyúl a fegyveréért” kezdeményezés-módosítói
  (ma kézzel: `kezdeményezés` `kézi` / `eh`), csatamágia (md/076).
- [ ] ESLint-tiltás a `rollElőnyHátrány*` hívásra a `components/` alatt: a harci popupok még maguk dobnak (a szabály-összerakás
  már közös: `tamadas-allapot.ts`); a Manőver / KÉ / CÉ popup dobás-logikája még a komponensben.
- [ ] **F3 szituációk - maradék** (`data/sources/szituaciok.yaml`): 32/47 szituációnak van gépi próbája. Üres `próbák`
  (`megjegyzés`-sel): 13 harci / távharc szituáció, Víz alatt bírni, Humán tudományos ismeretek (nincs próba). A harciak
  gépi próbája az F4 után már összerakható (manőver, lövés, Lövéskitérés, kezdeményezés lépések) - külön döntés, melyik
  kapjon `próbák`-at. A kitöltés KM-átnézése: a módosítók iránya (dobás / célszám) és a csoportok.
- [ ] **Heterogén csapatok - maradék** (F4g, `sim_spec.md`): a Közrefogás pozíció nélküli közelítés („2+ ellenfél
  támadta”, `harc.ts közrefogott`); a beépített `taktikai_ai` célválasztása a Python-port (nincs saját közrefogó taktika -
  a külső irányító dönt); az `ellenoriz` a fortély-előfeltételeket és a faji kötelező fortélyokat nem nézi; csapatharc
  összevetése a Python szimulátor csapatos forgatókönyveivel (az F4e csak párbajt mért).
- [ ] A próba-popup dobás-sorrendje (`useProbaDobas` + Vállalás k6) és a `próbaDobás` ma párhuzamos: a szabály közös
  (`proba-common`), a kocka-sorrend nem. Ha a popup kockázása változik, a `próbaDobás`-t is igazítsd.

---
## Good to have 💡

Nem sürgős, ma nem okoz hibás értéket; nagyobb vagy jóváhagyást igénylő tételek.

### Harc alakzatban

Előfeltétel: `md/065_04_harc_alakzatban.md` véglegesítése. Engine spec: §28 (TERV).

Összefoglaló: min 3 – max 20 fő; Támadó/Védekezőszint = MIN(csapat Alakzatharc) + Vezető×2 + MIN(fortély fok)×2. Alakzat TÉ/VÉ = AVG(tagok) + harcmodor_bónusz(szint). Már implementált: Alakzatharc képzettség (max_HM-be számít).

TODO:
- [ ] Alakzat típusok spec_lista bővítés
- [ ] NJK Alakzat kalkulátor (KM eszköz overlay)
- [ ] "Alakzat ellen" helyzet (VÉ csökk mérséklés -2, taktika tiltások)
- [ ] Taktika megkötések: Fárasztó/Kezdeményező/Kiváró/Visszafogott tiltott alakzat ellen

### Méreggenerátor

Forrás: `md/141_meregkeveres_szabalyai.md`. Engine spec: §39 (TERV).

Összefoglaló: Komplexitás = Erősség + Súlyosság + Elállás/Hatóidő + Speciális. Min Mk = MAX(CEIL(Kompl/2), param küszöb). 4 típus (étel/légi/kontakt/fegyver).

Nyitott kérdések: wiki `TODO.meregrendszer` (Alvás kategória, másodlagos hatás, alapanyag köv., érzékelés célszám).

TODO:
- [ ] Konstansok YAML: méreg paraméter táblák
- [ ] Méreggenerátor overlay (KM eszköz)
- [ ] Preset mérgek (144_peldamergek.md)

### Manőver popup: kódba írt konstansok

A `ManoverDobasPopup.tsx` `VÉGREHAJTÁS_KOCKA` (20), `ELLENPRÓBA_KOCKA` (10), `ELLENPRÓBA_NORMÁL_HIÁNY_EH` (-2) konstansai → `konstansok.yaml` (`manőver` blokk) + séma. Javaslat (refactorlog `2026-11-27.md` "Nem része"), külön döntés.

### Ellenfél statblokk nézet

Egy KM-nézet, ahol megadható az ellenfél statblokkja (páncélosztály, SFÉ, VÉ, aktuális harci helyzete), hogy a ma KM-re bízott, ellenfél-függő effektek (sebzésjelleg×páncél mátrix, `cél_páncél` és `ellenfél_harci_helyzet:*` feltételek) ténylegesen kiértékelődjenek. Ma csak részei léteznek: a Sebzés popup „Ellenfél páncél" választója pontszerű input, a `hiányzóInfósExtrák` (`extrak-effekt.ts`) pedig KM-warning badge-ként jelzi a nem-eldönthető hatásokat. Új feature - UX-tervezés + gui_spec szekció + jóváhagyás kell (hol él az állapot, harc idejére/NJK-ból, milyen részletes).

---
## Fontos adatmodell összefoglaló

### Karakter séma (v2)
- Egyetlen JSON (`karakter + session`), NEM tartalmaz számított értékeket. Séma: `data/schemas/karakter.yaml`, típus: `engine/types.ts`
- `session`: runtime harc state (vé_csökkenés, aktív_taktikák, fegyverfogás, stb.)
- `előtörténet`: biográfiai mezők (`{ származás_helye, szociális_érzék, külső, előtörténet }`) - Előtörténet overlay (Becenév-kapszula tekercs gombja)
- `felszerelés`: kézi tárgyak (`tárgyak[]`, `méret`) + `kizárt_auto` (pajzs/páncél); a fegyver a saját `felszerelésben` flagjét használja (→ engine_spec §15)
- `napló[]`, `jegyzetek`: kaland-bejegyzések, szabad jegyzet (Verziók/Napló/Jegyzetek overlay)
- `checkpoints[]`: kiemelt karakter verziók (snapshot-alapú, → engine_spec §31b)
- Multi-slot localStorage: `szilank_char_{uid}`, max 16 slot, ebből max 10 NJK (`ui-constants.ts`: `MAX_KARAKTER_DB`, `MAX_NJK_DB`)
- Template / teszt karakterek: `data/karakter/` (`empty_karakter.json`, `test_karakter2.json` = single source of truth, `test_karakter3.json`)
- Karakteralkotási keretek egy helyen: `engine/keret/` (`calcKpDetails`, `képzettségLimitek`, `tulajdonságPontok`, `keretHibák` - KP, primer, tulajdonság pont, faj-határ, képzettség szint, CM, HM összeg / aszimmetria); a KpBar, a Tulajdonságok fül és a sim `ellenoriz` közös forrása
- Csapatfájl (headless sim): `data/schemas/csapat.yaml` - teljes karakterek szereppel és NJK-fajtával (`átlag` = 0 MP), a forgatókönyv `csapatok` mezője hivatkozik rá
- Tulajdonság-kategóriák (md/010_05_01_00): egyetlen forrás a `konstansok.yaml` → `tulajdonság_kategóriák` (`fizikai` / `szellemi`); ebből derivált a `tulajdonság_sorrend` (`konstansok.json`) és a `fizikai_próba` / `szellemi_próba` Tulajdonság-listája (`gen/tulajdonsag.py`, build-gate: átfedés nélkül fedi le a 8 Tulajdonságot). Kivétel: `url-share.ts` `TULAJ_ORDER` (link-formátum, teszt őrzi az egyezést)

### Képzettségek
- `többszörös`: `[]`=egyszeri, `["X","Y"]`=fix lista, `["*"]`=freetext
- Harci → Harcértékek fül; Misztikus → Misztikus fül; többi → Tul/Képz
- Kiterjesztés (md/030_08_01): statikus módosító a próba alapjára, NEM Előny/Hátrány - Normál hiány `-3`, Erős hiány letilt, `1.fok` `+0`, `2.fok`-tól fokonként `+2` (`konstansok.yaml → próba.képzettség.kiterjesztés_*`; engine_spec §37.7)

### Fortélyok
- Tárolás (séma v3): `{ id, elem, fok, kiérdemelt? }` - `id` = a fortély yaml `id`-je, `elem` = többszörös példány; a név csak megjelenítés (`engine/azonosito.ts`)
- Locked (a Harcértékek fülről kezelt): Mesterfegyver, Pajzshasználat, Merevvértviselet
- Effekt-módok (`konstansok.yaml` → `effekt_módok`, build-validált, §42.2): `flat`, `szorzó`, `scaled`, `override`, `max_limit`, `előny`, `hátrány`, `enyhít`, `letilt`, `szöveges`
- Részletek → engine_spec §16, §16.1, §24, §25, §42

### Fegyver v2 adatmodell
- Runtime táblák (a webapp ezeket olvassa): `data/tables/fegyverek_v2.json` (72 közelharci fegyver + 3 pajzs), `data/tables/tavfegyverek_v2.json` (29 távfegyver), `sebzesjelleg_pancel_matrix.json`, `fegyver_extrak.json`. Generátor: `data/gen/fegyverek_v2.py` (build-gate).
- Források: `data/sources/fegyverek/` - `fegyverek.yaml` (WORK paraméterek, a generátor modellen át), `fegyverek_fixed.json` (kézzel írt kivételek: Garott, hárítók, Kopják, pajzsok - `aktor: "kivétel"`), `tavfegyverek_fixed.json`, `extrak.yaml`, `konstansok.yaml`, mátrix.
- Egy fegyvernek EGY rekordja van (nincs külön 1K/2K entry). `FegyverAlap`: név, kategória, fegyverhossz, akadály, súly, övön_hordható, ár (ár-modell: §43.2; a generált fegyvereknek példány-független alapár, a `fegyverek_fixed.json` kivételeké `null`), idea_default, erő_követelmény, extrák, `módok[]`. Mesterfegyver fok és Idea a karakter-példányon.
- `FegyverMod` (aktoronként egy): aktor, jelleg (`zúzó` / `szúró` / `vágó-egyenes` / `vágó-íves`), sebzéstípus (`elsődleges` = 1. aktor / `másodlagos` = a többi), TÉ, VÉ, SP, Átütés, Sebesség, Forgatás, Erőlimit, FP. A másfélkezes fegyver minden aktorához egy `másfélkezes · 1 kézzel` mód is tartozik (max 4 mód / fegyver).
- Fegyverhossz-kategória: egész skála `0`-`12` (generált fegyverek: 0, 1, 2, 3, 5, 7, 9, 12); a fixed rétegben `-1` = speciális (Garott) és `4` (Kopják).
- Kétkezes harc limitek (`konstansok.yaml`): `kétkezes_harc_max_egy_fegyver: 3` (per-fegyver fegyverhossz plafon) + `kétkezes_harc_max_fegyverméret: 6` (két fegyver össz fegyverhossza) + `kétkezes_harc_fegyverlevonás_osztó: 2` (harckeret-levonás = `floor(összFegyverhossz / 2)`). Motor: `engine/ketkezes.ts`.
- Fegyverviszony küszöb: Fegyverelőny/Fegyverhátrány 2 fegyverhossz-kategória különbségnél áll be (Fegyverazonosság a semleges eset).
- A régi v1 (`data/patterns/*_pattern.json`, `fegyverek.json`, `pajzsok.json`, `tavfegyverek.json`) KIVEZETVE, archiválva (`archive/data_fegyverek_v1/`).
- Részletek → engine_spec §5-§13, §17, §26-§27

### Taktikák / Helyzetek
- Státusz által kötelező taktika (`taktika_kötelező` Hatás, pl. Félelem (1): Védő (3), Indulat: Támadó (`MAX`)): automatikusan aktív és zárolt (picker + chip; a `useTaktikaInvalidation` kényszeríti), a `MAX` a karakter elérhető legmagasabb foka (`engine/taktika/kotelezo-taktika.ts`); a `szituációs` sor csak szöveg
- Taktika (`taktikak.yaml`, 19 db): kombó (`kombó_mód` + `kombó_lista`), `megkötések`, `hatások` (`{mód, cél, érték, feltétel?}`, pl. `vé_csökkentés`; §42.3 precedencia), fokozatos taktikák (`fokozatos` + `fokok`), `támadódobás` (`vé_csökkentés` | `nincs`: a Támadó dobást kizáró taktika - Fárasztás / Teljes Védekezés; enum gate)
- Harci helyzet (`harci_helyzetek.yaml`, 44 db): `kizár_helyzetek` (id; kétfokú / páros helyzet id-je `<alap>_<1|2>_<alnév>` fokozatnál, `<alap>_<a|b>_<alnév>` puszta sorrendnél - a picker csoporton belül id szerint rendez), `megjegyzés_dobásra` (cél → ⚠ szöveg a dobás-popupban), `tiltott_fegyverfogások`, `tiltja_taktikákat`, `tiltások[]` (nevesített, fegyverenként kiértékelve, `tiltás:<id>`), `fegyver_override` (alapérték-csere, alcél `felszerelés:fegyver`; pl. Belharc: a túl hosszú fegyver alap `TÉ`/`VÉ` = 0), `hatások` (`{mód, cél, érték, alcél?}`, §42)
- Esemény (`esemenyek.yaml`): a `csoport: próba` események a próba-célok (státusz-hatások próbára: `statusz-proba.ts`), a próba-kategória mezők (`tulajdonság_kategória` → build: `tulajdonságok`, `tulajdonságok`, `képzettségek`, `kizárt_csoportok`) is itt élnek (engine_spec „Próba-kategóriák")
- Státusz (`statuszok.yaml`, 22 db): fokonként `hatás: <id>` hivatkozás a `hatasok.yaml` sablonokra (a build kifejti mód/cél sorokra, §22.4); felvételi paraméter: `alkategóriák` / `alkategória_forrás` (lista) vagy `szabad_szöveg: <max hossz>` (kötelező szöveg, pl. Szakrális bélyeg) - a `{alkategória}` helyőrzőt tölti ki; `szituációs: true` sor = kapcsolható, alapból ki (pl. Áldott / Átkozott Tulajdonság). Részletek → engine_spec §22
- Részletek → engine_spec §21

### Reactive Engine
- 57 szabály `data/rules.json`
- Maradék TS: Fájdalomtűrés, Kétkezes harc, Fortély mods, Taktika mods
- Egyetlen szabály TS-ből (reactive kontextus nélkül): `evalRule(data.rules, id, inputok)` - TS-képletmásolat helyett
- Részletek → engine_spec §41

### Build pipeline
- `generate_tables.py`: belépési pont (CLI + freshness + sorrend), a generátorok a `data/gen/` csomagban (Vite buildStart + prebuild)
  - `gen/common.py` (útvonalak, YAML/JSON I/O, magyar rendezés, `hibak_kilep` gate-kimenet) · `gen/cache.py` (hash-alapú skip) · `gen/schema.py` (séma validáció) · `gen/{konstansok,kepzettsegek,fortelyok,fajok,aktiv_ful,fegyverek_v2}.py` · `gen/validators.py` (referenciális ellenőrzések) · `gen/hatas_sablon.py` (Hatás-sablonok: státusz `hatás:` sorainak kifejtése, alkategória / szabad_szöveg gate) · `gen/tulajdonsag.py` (Tulajdonság-kategóriák: derivált sorrend + esemény próba-kategóriák, gate) · `gen/hivatkozas.py` (id-hivatkozás + manőver-referencia gate) · `gen/naming_lint.py` (YAML naming build-gate) · `gen/kiterjesztes_check.py` (képzettség md ↔ kiterjesztesek.json szinkron build-gate)
  - **Gate-tesztek**: `gen/test_gates.py` - minden gate valódi adaton zöld ÉS elrontott másolaton bukik (`npm run test:gates`, a prebuild futtatja)
  - **Séma validáció**: minden source entitás kulcshalmazát a `schemas/*.yaml`-hoz méri (ismeretlen kulcs / hiányzó kötelező mező → build hiba). Kötelezőség a séma megjegyzéseiből: `# opcionális` → elhagyható, `# generált` → a generátor adja hozzá
  - Hash-alapú skip: ha a YAML source-ok, a sémák (`schemas/`) és a generátor kód nem változtak, automatikusan kihagy (`tables/.sources_hash`)
  - Marker fájl: `tables/.generated_marker` - Vite plugin ezt nézi freshness check-hez
  - `--force` flag: kényszerített újragenerálás (`python3 generate_tables.py --force`)
- `npm run build` = prebuild (generálás + gate-tesztek) → `vitest run` → `tsc --noEmit` → `eslint --quiet` (csak hiba) → `vite build`
- `npm run lint`: ESLint (rétegszabály, react-hooks, no-explicit-any) + knip (nem használt fájl / export / függőség)
- Deploy: GitHub Pages, auto-deploy push master
- Metadata: `ÉV.ÉVNAPJA.napibuild` - a `public/metadata.json` és a bundle `__APP_VERSION__` ugyanabból a fájlból jön (egy build = egy verzió)

### Cache / friss verzió (GitHub Pages)

A Pages `Cache-Control: max-age=600`-at ad az `index.html`-re, és **nem** engedi headert állítani. Két védelem:
1. **Adat cache-busting**: minden runtime JSON kérés `?v={APP_VERSION}`-nel megy (`data-loader.ts`) → deploy után sosem jön régi tábla új bundle-hez.
2. **Verzió-ellenőrzés indításkor** (`engine/version-check.ts`, `main.tsx`): `metadata.json` `no-store` kéréssel; ha a szerver verziója ≠ a bundle verziója, a böngésző elavult HTML-t szolgált ki → egyszeri, `?v=`-vel cache-kerülő újratöltés, a `#hash` (megosztott karakter) megőrzésével. Loop védelem: sessionStorage (`szilank_reload_version`), 1s timeout, hibánál csendben tovább. A `?v=` utána `replaceState`-tel eltűnik a címsorból.

Korlát: a 2. pont kódja az ÚJ bundle-ben él, tehát egy már beragadt (elavult HTML-t futtató) klienst nem gyógyít meg visszamenőleg - ott egyszeri hard refresh kell. A HTML cache teljes kikapcsolásához CDN kell a Pages előtt.

### Build scriptek

A natív Linux fájlrendszeren (`/repo/github/szilank.code/`) a teljes build ~30s, ezért **mindig `npm run build`-et használunk** (nincs szükség inkrementális variánsokra).

| Script | Mikor használd | Idő |
|--------|---------------|-----|
| `npm run build` | **Mindig ezt használd** - teljes: generálás + gate-tesztek + vitest + typecheck + eslint + bundle | ~30s |
| `npm run lint` | Kódváltozás után: ESLint (figyelmeztetésekkel) + knip | ~15s |
| `npm run test:gates` | Csak a `data/gen` build-gate tesztek | ~2s |
| `npm run build:fast` | Elérhető, de nem használjuk (tesztek nélkül) | ~8s |
| `npm run build:changed` | Elérhető, de nem használjuk (git-based teszt szűrés) | ~10s |
| `npm run test` | Csak tesztek futtatása (build nélkül) | ~5s |
| `npm run test:changed` | Elérhető, de nem használjuk | ~2s |
| `npm run sim:build` | Headless sim bundle → `dist-sim/sim.mjs` (CLI) + `dist-sim/sim-mcp.mjs` (MCP szerver; a `.mcp.json` indítója maga buildel) (`sim_spec.md`; vite API, a projekt vite.config nélkül) | ~3s |
| `npm run generate` | YAML→JSON generálás (skip ha nincs változás) | ~0.5s / ~3s |

Inkrementális működés:
- **TypeScript**: `incremental: true` + `tsBuildInfoFile` → változatlan fájlok skip
- **generate_tables.py**: MD5 hash az összes YAML source + séma + a teljes generátor kód (`generate_tables.py` + `gen/*.py`) alapján
- **Vite plugin**: `tables/.generated_marker` mtime vs a source YAML-ok ÉS a generátor `.py` fájlok mtime-ja
- **vitest --changed**: git diff-ből határozza meg az érintett teszteket

### Böngészős (Playwright) tesztelés (módszer)

Mikor érdemes: ha az egységtesztek + regressziós snapshotok (`statusz-proba.regresszio`, `combat-roll-info.regresszio`, `effekt.regresszio`, `karakter.regresszio`) szerint az ÉRTÉKEK helyesek, de a **megjelenítést vagy a kattintási folyamatot** (popup-sorrend, chip-feliratok, állapot-átmenetek) kell élőben ellenőrizni - amit a unit teszt nem fog meg. Tipikus kiváltó ok: dobás-popup / effekt-UI átalakítás, új picker, státusz-megjelenítés.

Alapszabály: **költséges, ezért előbb MINDIG kérdezz rá** (l. steering `workflow.md` → Böngészős tesztelés). Alapértelmezés: build + unit tesztek; böngésző csak jóváhagyással.

Setup (ha jóváhagyott): telepítés `/tmp/szilank-pw` (pinned playwright) + `~/.cache/ms-playwright`, a repóba NEM kerül. `npm run dev` (localhost:5173), mobil viewport (pl. 390×844) + egy asztali. Teszt karakter: `data/karakter/test_karakter2.json` (Kard, lovag + Tőr, közepes pajzs, Erő 3); a fortélyok / státuszok / taktikák az app UI-ján vehetők fel. Gyorsabb: a karaktert a `session` mezőivel
(`aktív_taktikák`, `aktív_helyzetek`, `aktív_státuszok`, `fegyverfogás` …) közvetlenül a localStorage-ba írni
(`szilank_char_<uid>` + `szilank_slots` + `szilank_active`, `addInitScript`-ben, betöltés előtt). Buktatók: az app
**Szerk módban** indul (a 🎲 / dobás-popupok Játék módot kérnek: `🔧 Szerk` gomb), Játék módban **csak az aktív fül
renderelődik** (előbb a fül-gomb, pl. `🗡️`), a Támadó popup „Mód:" gombja al-popupot nyit (nem kötelező választó).
A script hibaágán is `browser.close()` (`finally`), különben a node nem lép ki. A teszt-eset az aktuális munkához igazodik; a lenti minták újrahasználható ellenőrző-receptek (effekt-/dobás-UI jellegű munkához).

Vizuális regresszió (CSS-munkánál kötelező): teljes oldalas képernyőképek a RÉGI és az ÚJ kódon, `animations: 'disabled'`,
`document.fonts.ready` megvárva (különben a webfont-időzítés szétszórt élsimítás-eltérést ad), majd bitre azonos összevetés.
A régi kód: ideiglenes `git worktree` + `vite build` + `vite preview` másik porton (a dev szerver CSS-sorrendje eltérhet a
production bundle-étől - mindkettőn érdemes). Eltérésnél: a kiszámított stílusok (`getComputedStyle`) elemenkénti összevetése.

Ellenőrző-minták (effekt / dobás-UI jellegű változáshoz - bővíthető):
- **Képzettségpróba, Érzékvesztés** (`statusz-proba.ts`, `KepzettsegProbaPopup.tsx`): `érzékvesztés: Látás (2)` (session-alak: státusz-id, 2026-11-25) → Érzékenység Tulajdonságpróba, ill. Érzékenységgel dobott Képzettségpróba (pl. Észlelés; az `érzék_próba` a dobás Tulajdonságán múlik): felirat nélküli érzék chip-sor (Látás ⚠ / Hallás / Szaglás / Tapintás / Ízlelés, egy sorban, kitöltve), alapból Látás kiválasztva → Hátrány−2, a bontásban `Érzékvesztés: Látás (Részleges): -2`; Hallás → nincs Hátrány; újrakattintás (egyik sem) → nincs Hátrány. `(1)` → −1, `(3)` → „automatikus kudarc", nincs Dobás gomb. Más Tulajdonsággal dobva (Észlelés + Intelligencia, Etikett) NINCS chip-sor. Két alkategória (Látás + Hallás) egyszerre → mindkettő ⚠. Nem-alkategóriás státusz: `Félelem (1)` → Befolyásolás és Etikett (szociális, `statusz-proba.ts`) Hátrány, Lexikum nem. Az E/H „i" (bontás) a Dobás gomb MELLETT van, tulajdonság / nehézség választása előtt is nyitható.
- **Lövéskitérés** (Távharc fül, `loveskiteres-calc.ts`): Akrobatika+Gyorsaság érték „Lövéskitérés fejlesztése" fortéllyal +2-vel több, nélküle nem.
- **Alkalmi tárgy** (Távharc fül, `engine/tavharc/tavharc-calc.ts`): „Alkalmatlan tárgyak hajítása" 1. fok → kártya Osztó 1, 2. fok → Osztó 2 (és a lövéskitérés-kategória ennek megfelelő).
- **Támadó dobás popup** (Harc fül, `combat-roll-info.ts`): Visszafogott taktika → a Sebzésnél Hátrány−2 forrással; Orgyilkos fortély + Orvtámadás helyzet → Sebzés Előny; Helyhez kötve fejlesztése (2) + Helyhez kötve helyzet → TÉ dobás enyhít; Erő-követelmény (nehéz fegyver, alacsony Erő) → TÉ Hátrány-1 „(Erő hiány)". Az E/H címke és a kocka-picker előre beállított szintje egyezik a forrás-összeggel (clamp ±2). Kézi „Statikus bónuszok" gomb → a végösszegbe és a részlet-sorba kerül. Extrák gomb elérhető (minden dobásnál).
- **Sebzés popup „Statikus bónuszok"** (`fegyverSpBónuszok` + `spBónuszok`): Erőbónusz (min(Erő, mód Erőlimit)); „Mesterfegyver - <fegyver>" csak a megjelölt fegyverrel a kézben; Pajzshasználat csak pajzzsal; Roham / (Lég)Lovas roham taktika SP-je; Támadás erőből magas fok SP-je „Támadás erőből (N)" felirattal; Orgyilkos SP Orvtámadásban. Mód-váltás másodlagosra → az Erőbónusz a másodlagos mód Erőlimitje szerint. **Kulcs-ellenőrzés: az összesített SP (alap + bónuszok) = a fegyvertábla SP-je** (+ taktika SP), a bontás csak szétosztja (Roham: tábla `11+5` → popup `6+10`; a popup SP-je a `harcFejlécÉrtékek().aktívSP`, unit: `harc-fejlec-calc.test.ts`). Kétkezes harcnál a jobb kéz MF-je.
- **Támadás-korlát** (`harc-computed.ts`, `támadások_száma` max_limit): a teszt-karakter páncélban 1 támadású (MGT) → páncél le + Gyorsaság 10 → 3-4 „Tám"; `Félelem (2)` → minden fegyversor 1 (a több-támadás TÉ-levonás is eltűnik).
- **CÉ dobás popup** (Távharc): Alkalmatlan tárgyak / fegyver hajítása + a megfelelő helyzet → CÉ / Sebzés enyhít; Kitartott célzás megjegyzés csak illő harcmodorú távfegyverrel. Kézi „Statikus bónuszok" gomb mint a Támadó dobásnál.
- **Manőver dobás popup** (Harc fül ⚔️ / Próba-hub, `dobas/ManoverDobasPopup.tsx`): a TÉ E/H szint a taktika / helyzet / státusz / fortély hatásokból, mint a Támadó popupban. Fázis-tudatos fejléc-chip: V/E fázisban `TÉ: <nyers> (+<Végrehajtás-bónusz>)` bontva, Megakasztás (M) fázisban és passzív módban `VÉ`; a bontott fejléc-TÉ + a bónusz = a Végrehajtás-fázis TÉ-chip értéke. Kézi „Statikus bónuszok" a Végrehajtás fázisban; Extrák gomb a manőver-módhoz igazított kontextussal. Passzív módban az „Ellenem" kapszula (Alap / Meglepetés / Orvtámadás): fázisszűkítés + nincs ellen-MP, az első fázis-eredmény után eltűnik / zárolt. MP (F4a): az aktív / passzív választás után külön MP-lépés (aktív max 4, passzív max 2, legfeljebb a karakter aktuális MP-je); a levonás csak a végigvitt manőver végén történik - félbehagyott popupnál az MP nem fogy. Sikeres manővernél a `gépi_hatás` harci helyzete gombbal kapcsolható be.
- **KP-sáv és tulajdonságpont-sáv** (F4g, `engine/keret/`): a „Maradt KP” / „Primer keret” és a Tulajdonságok fül „Tulajdonság pontok: x/y” értéke változatlan (a teszt-karakteren KP 2 maradt, primer 0, tulajdonság pont 68/69); túlköltésnél piros.
- **VÉ plafon** (±`taktika_vé_eltolás_limit` = 10): érvényes taktika-kombóval böngészőben NEM érhető el (legnagyobb: Teljes Védekezés +8 egyedül - üres whitelist; legkisebb: Kezdeményező + Támadó −9). A „Taktika VÉ-plafon" korrekciós sort csak a unit teszt fedi (`taktika-calc.test.ts`, limit=6). Teljes Védekezés egyedül: VÉ +8.

---
## Szabálykönyv (md/) konvenciók, tanulságok

### Emoji headingek és anchor-linkek (⚠️ fontos buktató)

A szabálykönyv headingjei dekoratív emojikat használnak (pl. `⚜️`, `🗡️`, `🅿️`, `✴️`). Ezek anchor-képzése trükkös:

- **A `⚜️` (és sok más dísz-emoji) két kódpont**: a glyph (pl. `⚜` U+269C) + egy variation selector (U+FE0F). A FE0F adja az **emoji-megjelenést**; nélküle a glyph text-stílusú ("csúnya", fekete-fehér, néha dobozos) lesz az editorban.
- **A github-slugger a FE0F-et BENNHAGYJA a slugban** → az `## ⚜️ Valami` heading anchorja `#️-valami` (van egy LÁTHATATLAN U+FE0F a `#` és a `-` között), NEM a sima `#-valami`.
- **Következmény**: a rá mutató linknek is a FE0F-es anchort kell használnia (`...md#️-valami`). A sima `#-valami` **404** a linkspectorban. Ezek a linkek vizuálisan nem gépelhetők - másolni kell őket (a láthatatlan karakter miatt).
- **A repo konvenciója: FE0F-es (szép emoji) headingek + `#️-...` anchorok.** NE "egyszerűsítsd" sima `#-`-re a FE0F eltávolításával: a `⚜` text-stílusú (csúnya) lesz. (2026-10: egy teljes-repo FE0F-törlő kísérlet pont emiatt lett visszavonva.)
- **Keycap emojik** (`1️⃣`/`2️⃣` = szám + U+FE0F + U+20E3) külön óvatosságot kérnek: a FE0F önmagában való törlése szétzilálja a keycap-et (marad a csonka U+20E3).

**Gyakorlat emoji-heading felvételekor / anchor-link írásakor:**
1. Új emoji-heading után a rá mutató link anchorját a tényleges slug alapján add meg (github-slugger: a FE0F-es emojiknál `#️-...`).
2. Anchor-ellenőrzés mindig `npx @umbrelladocs/linkspector check -c .linkspector.yml` a módosítás végén (a 404 a FE0F-eltérést is kiszűri).
3. Variation-selector nélküli, egykódpontos emojik (pl. `🟡`, `🔆`) tiszta `#-...` slugot adnak - ha egyszerű anchor kell, azok jobbak.
