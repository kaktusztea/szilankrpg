# Szilánk RPG - Fejlesztési állapot

> Konvenciók, build, irányelvek → **AGENTS.md**
> Kódtérkép, fájl-felelősségek → **MAP.md**
> Engine formulák, meta-kód → **engine_spec.md** (§0-§48, belépő: §0 Motor-áttekintés)
> UI viselkedés → **gui_spec.md**

## Tartalom

- [Nyitott tételek (wiki backlog)](#nyitott-tételek-wiki-backlog)
- [Headless sim](#headless-sim)
- [Fontos adatmodell összefoglaló](#fontos-adatmodell-összefoglaló)
- [Szabálykönyv (md/) konvenciók, tanulságok](#szabálykönyv-md-konvenciók-tanulságok)

---
## Nyitott tételek (wiki backlog)

A backlog a wikiben él (2026-12-06 óta), itt csak a mutatók vannak:

- [NEXT](https://github.com/kaktusztea/szilankrpg/wiki/NEXT) - rögtön csinálható: Harci taktikák és kizáró listák egyszerűsítése, Vajákos- és Alkimista készítmény generátor.
- [LATER](https://github.com/kaktusztea/szilankrpg/wiki/LATER) - ráér: Harc alakzatban (§28), Méreggenerátor (§39), csapatharc-validálás és fegyver használati követelmények a simben, Ellenfél statblokk nézet, hiányzó szabálykönyv-részek.
- [feature.teszt](https://github.com/kaktusztea/szilankrpg/wiki/feature.teszt) - tesztek, hangolások.
- [ADR.fegyver.extrak.balanszolas](https://github.com/kaktusztea/szilankrpg/wiki/ADR.fegyver.extrak.balanszolas) - fegyver-extrák Táp SUM-balansza: lezárva (2026-12-27), a döntések indoklása.

Új nyitott tételt a wiki megfelelő fájljába írj, ne ide.

---
## Headless sim

Spec: `sim_spec.md`. Kód: `web/karakter/src/sim/`. Elv: eseménynapló + az `engine/` közös szabálylogikája
(a popupok is azt hívják). Döntéshozó: a teszter AI (`step` / `auto` + `kulso`, MCP: `.mcp.json` → `sim-mcp-start.mjs`)
vagy a beépített `taktikai_ai`. Agent-kézikönyv: `sim_agent_manual.md`. Teszter-futások naplói repón kívül.

Nyitott tételek: wiki [LATER](https://github.com/kaktusztea/szilankrpg/wiki/LATER#csapatharc-validálás-sim) (csapatharc-validálás; agent-csapat teszt: `sim_agent_manual.md` 12.7). A sim korlátai (Harci láz, csatamágia, pozíció): `sim_agent_manual.md` 9.

---
## Fontos adatmodell összefoglaló

### Karakter séma (v4)
- Egyetlen JSON (`karakter + session`), NEM tartalmaz számított értékeket. Séma: `data/schemas/karakter.yaml`, típus: `engine/types.ts`
- `session`: runtime harc state (vé_csökkenés, aktív_taktikák, fegyverfogás, stb.)
- `előtörténet`: biográfiai mezők (`{ származás_helye, szociális_érzék, külső, előtörténet }`) - Előtörténet overlay (Becenév-kapszula tekercs gombja)
- `felszerelés`: kézi tárgyak (`tárgyak[]`, `méret`); hogy egy fegyver / pajzs / páncél / tárgy nálad van-e, a saját `hely` mezője mondja meg (→ engine_spec §15)
- `napló[]`, `jegyzetek`: kaland-bejegyzések, szabad jegyzet (Verziók/Napló/Jegyzetek overlay)
- `checkpoints[]`: kiemelt karakter verziók (snapshot-alapú, → engine_spec §31b)
- Multi-slot localStorage: `szilank_char_{uid}`, max 16 slot, ebből max 10 NJK (`ui-constants.ts`: `MAX_KARAKTER_DB`, `MAX_NJK_DB`)
- Template / teszt karakterek: `data/karakter/` (`empty_karakter.json`, `test_karakter2.json` = single source of truth, `test_karakter3.json`)
- Élőholt / szörny regeneráció (md/064_02_09): opcionális `lény_regeneráció: { vé_teljes, ép }` (a Harc fülön az ÉP-tábla alatti accordionban állítható, alkalmazás: Harc fül „Kör eleje” gomb, ill. a sim `kör_eleje`)
- Karakteralkotási keretek egy helyen: `engine/keret/` (`calcKpDetails`, `képzettségLimitek`, `tulajdonságPontok`, `keretHibák` - KP, primer, tulajdonság pont, faj-határ, képzettség szint, CM, HM összeg / aszimmetria, Kultúrkör / Helyismeret ingyenes kvóta); a KpBar, a Tulajdonságok fül és a sim `ellenoriz` közös forrása
- Csapatfájl (headless sim): `data/schemas/csapat.yaml` - teljes karakterek szereppel és NJK-fajtával (`átlag` = 0 MP), a forgatókönyv `csapatok` mezője hivatkozik rá
- Tulajdonság-kategóriák (md/010_05_01_00): egyetlen forrás a `konstansok.yaml` → `tulajdonság_kategóriák` (`fizikai` / `szellemi`); ebből derivált a `tulajdonság_sorrend` (`konstansok.json`) és a `fizikai_próba` / `szellemi_próba` Tulajdonság-listája (`gen/tulajdonsag.py`, build-gate: átfedés nélkül fedi le a 8 Tulajdonságot). Kivétel: `url-share.ts` `TULAJ_ORDER` (link-formátum, teszt őrzi az egyezést)

### Képzettségek
- `többszörös`: `[]`=egyszeri, `["X","Y"]`=fix lista, `["*"]`=freetext
- Harci → Harcértékek fül; Misztikus → Misztikus fül; többi → Tul/Képz
- Kiterjesztés (md/030_08_01): statikus módosító a próba alapjára, NEM Előny/Hátrány - Normál hiány `-3`, Erős hiány letilt, `1.fok` `+0`, `2.fok`-tól fokonként `+2` (`konstansok.yaml → próba.képzettség.kiterjesztés_*`; engine_spec §37.7)

### Fortélyok
- Tárolás (séma v3): `{ id, elem, fok, kiérdemelt? }` - `id` = a fortély yaml `id`-je, `elem` = többszörös példány; a név csak megjelenítés (`engine/azonosito.ts`)
- Locked (a Harcértékek fülről kezelt): Mesterfegyver, Pajzshasználat, Merevvértviselet
- KP (engine_spec §1.3-1.4): `fok x kp_perfok`; szabad + egyedi: az első TSz db ingyenes; Kultúrkör / Helyismeret: `floor((TSz+1)/2)` db ingyenes, felette csak kiérdemelt (KP-ért nem vehető, `keretHibák`); negatív `kp_perfok` = KP-bónusz, kiérdemeltként nem jár. Max HM: minden harci fortély foka számít (Mesterfegyver is, §18)
- Effekt-módok (`konstansok.yaml` → `effekt_módok`, build-validált, §42.2): `flat`, `szorzó`, `scaled`, `override`, `max_limit`, `előny`, `hátrány`, `enyhít`, `letilt`, `szöveges`
- Részletek → engine_spec §16, §16.1, §24, §25, §42

### Fegyver v2 adatmodell
- Runtime táblák (a webapp ezeket olvassa): `data/tables/fegyverek_v2.json` (73 közelharci fegyver + 3 pajzs), `data/tables/tavfegyverek_v2.json` (29 távfegyver), `sebzesjelleg_pancel_matrix.json`, `fegyver_extrak.json`. Generátor: `data/gen/fegyverek_v2.py` (build-gate).
- Az md 068_02-068_09 adatlapjait (code block) és a wiki listát ugyanaz a blokk-generátor írja (`md_fegyvertablak_sync.py`, a távfegyvereket a `tavfegyverek_fixed.json`-ból); kézzel ne szerkeszd.
- Források: `data/sources/fegyverek/` - `fegyverek.yaml` (WORK paraméterek, a generátor modellen át), `fegyverek_fixed.json` (kézzel írt kivételek: Garott, hárítók, Kopják, pajzsok - `aktor: "kivétel"`), `tavfegyverek_fixed.json`, `extrak.yaml`, `konstansok.yaml`, mátrix.
- Egy fegyvernek EGY rekordja van (nincs külön 1K/2K entry). `FegyverAlap`: név, kategória, fegyverhossz, akadály, súly (tényleges kategória, Idea / anyag / nyél eltolás után), felszerelés_pont (kész érték, `json_export.felszereles_pont`), egykezes_módok (csak kétkezesnél: kiesett kéz), övön_hordható, ár (ár-modell: §43.2; a generált fegyvereknek példány-független alapár, a `fegyverek_fixed.json` kivételeké `null`), idea_default, extrák, használat_követelmény (opcionális, a Min Erő is ebben; engine_spec "Fegyver használati követelménye"), `módok[]`. Mesterfegyver fok és Idea a karakter-példányon.
- `FegyverMod` (aktoronként egy): aktor, jelleg (`zúzó` / `szúró` / `vágó-egyenes` / `vágó-íves`; a Garottnál `nincs`), sebzéstípus (`elsődleges` = 1. aktor / `másodlagos` = a többi), TÉ, VÉ, SP, Átütés, Sebesség, Forgatás, Erőlimit, FP. A másfélkezes fegyver minden aktorához egy `másfélkezes · 1 kézzel` mód is tartozik (max 4 mód / fegyver). A `Forgatás` a fegyverhossz-táblából jön, a `fegyverek.yaml` opcionális `forgatás` mezője felülírja (pl. Ostor, Ostorkard: hossz 9, egykezes); a Felszerelés pont hossz-ága a tényleges forgatásból.
- Fegyverhossz-kategória: egész skála `0`-`12` (generált fegyverek: 0, 1, 2, 3, 5, 7, 9, 12); a fixed rétegben `-1` = speciális (Garott) és `4` (Kopják).
- Kétkezes harc limitek (`konstansok.yaml`): `kétkezes_harc_max_fegyverhossz: 3` (per-fegyver fegyverhossz plafon) + `kétkezes_harc_max_össz_fegyverhossz: 6` (két fegyver össz fegyverhossza) + `kétkezes_harc_harckeret_levonás_osztó: 2` (harckeret-levonás = `floor(összFegyverhossz / 2)`). A limit túllépése nem tilt: a pár választható, a fegyverek TÉ / VÉ értéke 0, figyelmeztető sáv. Motor: `engine/ketkezes.ts`.
- Fegyverviszony küszöb: Fegyverelőny/Fegyverhátrány 2 fegyverhossz-kategória különbségnél áll be (Fegyverazonosság a semleges eset). Kivétel: Beszorítva + Beszorítható extra (md/065_03_03) - a viszonyt a fegyverhossztól függetlenül felülírja (engine_spec „Fegyver-járulék post-szorzó (Beszorítva)").
- Extra-táp (`extrak.yaml` → `táp`, egész vagy `null` = nem számít): balansz-súly, a fegyver SUM-ja az extrái tápjának összege. Az md 068_01_03 `Táp:` sorával egyeznie kell, mindkét irányban (`extrak_validator.py`, build-gate). A `fegyverek_fixed.json` extra-id-jeit a `fegyverek_validator.py` ellenőrzi (a fixed fegyver nem örököl extrát, csak a felsoroltak hatnak). A Táp SUM sor csak a generált wiki fegyverlistában van (`wiki_fegyverlista.py`; kategóriánként ABC-rendben, a fixed fegyverekkel együtt). Puha SUM-gate: a build figyelmeztet a |SUM| > tűrés fegyverekre (`parameterek.yaml` → `sum_gate.tűrés`, most 2), de nem áll meg (`data/gen/fegyverek_v2.py` → `sum_figyelmeztetes`, a generált táblákból; a cache-skip ágon is fut).
- A régi v1 (`data/patterns/*_pattern.json`, `fegyverek.json`, `pajzsok.json`, `tavfegyverek.json`) KIVEZETVE, archiválva (`archive/data_fegyverek_v1/`).
- Részletek → engine_spec §5-§13, §17, §26-§27

### Taktikák / Helyzetek
- Státusz által kötelező taktika (`taktika_kötelező` Hatás, pl. Félelem (1): Védő (3), Indulat: Támadó (`MAX`)): automatikusan aktív és zárolt (picker + chip; a `useTaktikaInvalidation` kényszeríti), a `MAX` a karakter elérhető legmagasabb foka (`engine/taktika/kotelezo-taktika.ts`); a `szituációs` sor csak szöveg. Ugyanez a zárolás él a taktika `kötelező_társ`-ára (Lovas roham / galopp → 1 támadás, legalább 2 támadásnál)
- Taktika (`taktikak.yaml`, 19 db): kombó (`kombó_mód` + `kombó_lista`), `megkötések`, `hatások` (`{mód, cél, érték, feltétel?}`, pl. `vé_csökkentés`; §42.3 precedencia), fokozatos taktikák (`fokozatos` + `fokok`), `támadódobás` (`vé_csökkentés`: a Támadó dobás helyett - Fárasztás; a nem támadó Teljes Védekezés `letilt té_dobás` hatás), `átengedi_ké` + `érvényesség` (Kiváró; csak a sim érvényesíti)
- Harci helyzet (`harci_helyzetek.yaml`, 45 db): `kizár_helyzetek` (id; kétfokú / páros helyzet id-je `<alap>_<1|2>_<alnév>` fokozatnál, `<alap>_<a|b>_<alnév>` puszta sorrendnél - a picker csoporton belül id szerint rendez), `megjegyzés_dobásra` (cél → ⚠ szöveg a dobás-popupban), `tiltott_fegyverfogások`, `tiltja_taktikákat`, `pajzs_max_méret` (a pajzs felső mérethatára, Belharc: kis), `manőver_könnyítés` (kihagyott fázisok: Meglepetés, Orvtámadás), `tiltások[]` (nevesített, fegyverenként kiértékelve, `tiltás:<id>`), `fegyver_override` (alapérték-csere, alcél `felszerelés:fegyver`; pl. Belharc: a túl hosszú fegyver alap `TÉ`/`VÉ` = 0), `hatások` (`{mód, cél, érték, alcél?, feltétel?}`, feltétel csak `tiltás:<id>`; §42)
- Esemény (`esemenyek.yaml`): a `csoport: próba` események a próba-célok (státusz-hatások próbára: `statusz-proba.ts`), a próba-kategória mezők (`tulajdonság_kategória` → build: `tulajdonságok`, `tulajdonságok`, `képzettségek`, `kizárt_csoportok`) is itt élnek (engine_spec „Próba-kategóriák")
- Státusz (`statuszok.yaml`, 24 db): fokonként `hatás: <id>` hivatkozás a `hatasok.yaml` sablonokra (a build kifejti mód/cél sorokra, §22.4); felvételi paraméter: `alkategóriák` / `alkategória_forrás` (lista) vagy `szabad_szöveg: <max hossz>` (kötelező szöveg, pl. Szakrális bélyeg) - a `{alkategória}` helyőrzőt tölti ki; `automatikus` (`sérülés` / `akadály`: mi állítja magától), `szituációs: true` sor = kapcsolható, alapból ki (pl. Áldott / Átkozott Tulajdonság). Részletek → engine_spec §22
- Részletek → engine_spec §21

### Reactive Engine
- 56 szabály `data/rules.json`
- Maradék TS: Fájdalomtűrés, Kétkezes harc, Fortély mods, Taktika mods
- Egyetlen szabály TS-ből (reactive kontextus nélkül): `evalRule(data.rules, id, inputok, konstansok)` - TS-képletmásolat helyett
- A szabályok a konstansokat `konstansok.<kulcs>[.<alkulcs>]` bemenetként kapják (skalár és egyszintű szám-map): képletben nincs beégetett szám
- Részletek → engine_spec §41

### Build pipeline
- `generate_tables.py`: belépési pont (CLI + freshness + sorrend), a generátorok a `data/gen/` csomagban (Vite induláskor + prebuild)
  - `gen/utak.py` (útvonalak) · `gen/common.py` (YAML/JSON I/O, magyar rendezés, `hibak_kilep` gate-kimenet) · `gen/cache.py` (hash-alapú skip) · `gen/schema.py` (séma validáció) · `gen/{konstansok,kepzettsegek,fortelyok,fajok,aktiv_ful,listak,fegyverek_v2}.py` · `gen/validators.py` (referenciális ellenőrzések) · `gen/hatas_sablon.py` (Hatás-sablonok: státusz `hatás:` sorainak kifejtése, alkategória / szabad_szöveg gate) · `gen/tulajdonsag.py` (Tulajdonság-kategóriák: derivált sorrend + esemény próba-kategóriák, gate) · `gen/hivatkozas.py` (id-hivatkozás + manőver-referencia gate) · `gen/proba_hatranyok.py` (státuszok → md/030_07 listái) · `gen/naming_lint.py` (YAML naming build-gate) · `gen/kiterjesztes_check.py` (képzettség md ↔ kiterjesztesek.json szinkron build-gate)
  - **Gate-tesztek**: `gen/test_gates.py` - minden gate valódi adaton zöld ÉS elrontott másolaton bukik (`npm run test:gates`, a prebuild futtatja)
  - **Séma validáció**: minden source entitás kulcshalmazát a `schemas/*.yaml`-hoz méri (ismeretlen kulcs / hiányzó kötelező mező → build hiba). Kötelezőség a séma megjegyzéseiből: `# opcionális` → elhagyható, `# generált` → a generátor adja hozzá
  - Hash-alapú skip: ha a YAML / JSON source-ok (pl. `fegyverek_fixed.json`), a sémák (`schemas/`) és a generátor kód (`data/gen/`, `code/fegyvergenerator/*.py` + `parameterek.yaml`) nem változtak, automatikusan kihagy (`tables/.sources_hash`; a Vite indulás is erre épít); a skip ág is lefuttatja a SUM-figyelmeztetést. PyYAML nélkül (sima terminálból indított dev szerver) friss tábláknál gate-ek nélkül kihagy, elavultnál hibával megáll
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
- **generate_tables.py**: MD5 hash az összes YAML / JSON source + séma + a teljes generátor kód (`generate_tables.py` + `gen/*.py` + `code/fegyvergenerator/*.py` + `parameterek.yaml`) alapján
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
- **Támadó dobás popup** (Harc fül, `combat-roll-info.ts`): Visszafogott taktika → a Sebzésnél Hátrány−2 forrással; Orgyilkos fortély + Orvtámadás helyzet → Sebzés Előny; Helyhez kötve fejlesztése (2) + Helyhez kötve helyzet → TÉ dobás enyhít; Erő-követelmény (nehéz fegyver, alacsony Erő) → TÉ Hátrány-1 „(hiányzik: Erő 2)". Az E/H címke és a kocka-picker előre beállított szintje egyezik a forrás-összeggel (clamp ±2). Kézi „Statikus bónuszok" gomb → a végösszegbe és a részlet-sorba kerül. Extrák gomb elérhető (minden dobásnál).
- **Sebzés popup „Statikus bónuszok"** (`fegyverSpBónuszok` + `spBónuszok`): Erőbónusz (min(Erő, mód Erőlimit)); „Mesterfegyver - <fegyver>" csak a megjelölt fegyverrel a kézben; Pajzshasználat csak pajzzsal; Roham / (Lég)Lovas roham taktika SP-je; Támadás erőből magas fok SP-je „Támadás erőből (N)" felirattal; Orgyilkos SP Orvtámadásban. Mód-váltás másodlagosra → az Erőbónusz a másodlagos mód Erőlimitje szerint. **Kulcs-ellenőrzés: az összesített SP (alap + bónuszok) = a fegyvertábla SP-je** (+ taktika SP), a bontás csak szétosztja (Roham: tábla `11+5` → popup `6+10`; a popup SP-je a `harcFejlécÉrtékek().aktívSP`, unit: `harc-fejlec-calc.test.ts`). Kétkezes harcnál a jobb kéz MF-je.
- **Támadás-korlát** (`harc-computed.ts`, `támadások_száma` max_limit): a teszt-karakter páncélban 1 támadású (MGT) → páncél le + Gyorsaság 10 → 3-4 „Tám"; `Félelem (2)` → minden fegyversor 1 (a több-támadás TÉ-levonás is eltűnik).
- **CÉ dobás popup** (Távharc): Alkalmatlan tárgyak / fegyver hajítása + a megfelelő helyzet → CÉ / Sebzés enyhít; Kitartott célzás megjegyzés csak illő harcmodorú távfegyverrel. Kézi „Statikus bónuszok" gomb mint a Támadó dobásnál.
- **Manőver dobás popup** (Harc fül ⚔️ / Próba-hub, `dobas/ManoverDobasPopup.tsx`): a TÉ E/H szint a taktika / helyzet / státusz / fortély hatásokból, mint a Támadó popupban. Fázis-tudatos fejléc-chip: V/E fázisban `TÉ: <nyers> (+<Végrehajtás-bónusz>)` bontva, Megakasztás (M) fázisban és passzív módban `VÉ`; a bontott fejléc-TÉ + a bónusz = a Végrehajtás-fázis TÉ-chip értéke. Kézi „Statikus bónuszok" a Végrehajtás fázisban; Extrák gomb a manőver-módhoz igazított kontextussal. Passzív módban az „Ellenem" kapszula (Alap / Meglepetés / Orvtámadás): fázisszűkítés + nincs ellen-MP, az első fázis-eredmény után eltűnik / zárolt. MP (F4a): az aktív / passzív választás után külön MP-lépés (aktív max 4, passzív max 2, legfeljebb a karakter aktuális MP-je); a levonás csak a végigvitt manőver végén történik - félbehagyott popupnál az MP nem fogy. Sikeres manővernél a `gépi_hatás` harci helyzete gombbal kapcsolható be. Harci helyzet követelmény (`típus: harci_helyzet`, yaml-rekordban, pl. Felállás: Földön fekve, Belharcba kerülés: nincs Belharci helyzet, belharcos manőverek: Belharci helyzet): Erős hiánynál a manőver aktív módban nem választható (ManoverPicker szürke + ok; sim: SimHiba).
- **KP-sáv és tulajdonságpont-sáv** (F4g, `engine/keret/`): a „Maradt KP” / „Primer keret” és a Tulajdonságok fül „Tulajdonság pontok: x/y” értéke változatlan (a teszt-karakteren KP 8 maradt, primer 0, tulajdonság pont 68/69); túlköltésnél piros.
- **VÉ plafon** (±`taktika_vé_eltolás_limit` = 12, md/010_11): a túllépő kombináció nem választható (`véTúllép`: taktika-picker + fok-picker tiltás, `useTaktikaInvalidation` a később felvett nem-kötelezőt ejti). Elérhető határeset: Támadó MAX 6 egyedül −12; Kezdeményező + Támadó MAX 5 (−13) tiltott, + Támadó 3 (−9) szabad. A „Taktika VÉ-plafon" clamp-sor csak biztonsági háló (unit teszt: `taktika-calc.test.ts`, limit=6; `effekt.regresszio` „±12 plafon").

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
