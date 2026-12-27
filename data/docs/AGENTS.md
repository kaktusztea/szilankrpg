# Szilánk RPG - AI fejlesztői irányelvek

## Projekt

Magyar nyelvű asztali szerepjáték (RPG) webes karakteralkotó.
- **App**: React 19 + Vite 6 + TypeScript 5.8
- **Deploy**: GitHub Pages (`https://kaktusztea.github.io/szilankrpg/`)
- **Nyelv**: Magyar válaszok, kód kommentek angolul

## Build & Test

```bash
cd /repo/github/szilank.code/web/karakter
npm run build    # generate_tables.py + vitest + tsc + eslint (csak hiba) + vite build
npm run lint     # eslint (figyelmeztetésekkel) + knip (nem használt fájl / export / függőség)
npm run test:gates  # data/gen build-gate-ek pozitív + negatív tesztje (a prebuild is futtatja)
npm run dev      # localhost:5173
npm run sim:build   # headless sim CLI → dist-sim/sim.mjs (sim_spec.md)
```

Build CSAK kód/yaml változáskor kell. Spec fájlok (engine_spec, gui_spec, DEVSTATE) módosításakor NEM.

## Munkafolyamat

1. Tervet SOHA ne hajtsd végre automatikusan - mutasd be, kérj jóváhagyást
2. Nem egyértelmű kérésnél kérdezz vissza
3. Backward compatibility: NEM szükséges (régi localStorage invalidálódhat)
4. **Nagy refaktor / halott kód vadászat / data layer átalakítás**:
   - ELŐTTE olvasd be a `web/karakter/refactorlog/*.md` naplókat (csapdák, detektáló scriptek,
     rögzített konvenciók - a legtöbb ott leírt hiba CSENDBEN hibázik)
   - UTÁNA írj naplót: `web/karakter/refactorlog/ÉÉÉÉ-HH-NN.md` (mit, miért, milyen csapda derült ki)
5. **Webapp kód VAGY data layer első érintése egy Kiro session-ben** → olvasd be a `data/sources/*.yaml`
   fájlokat is: fontos STANDARDEK, SÉMÁK és ÉRTÉK-definíciók (kanonikus azonosítók, enumok) élnek bennük -
   pl. `konstansok.yaml` (feltétel_prefixek, effekt_módok, harcérték-konstansok), `esemenyek.yaml` (cél/esemény id-k),
   `konstansok.yaml → effekt_módok` (hatás-módok), `manoverek.yaml` (manőver id-k), `statuszok.yaml`, `harci_helyzetek.yaml`,
   sebzésjelleg (S/V/Z). NE találj ki új azonosítót/vokabulárt, ha már van kanonikus - AHHOZ igazodj.

## Architektúra - 3 pillér

### 1. Reactive Engine
- `data/rules.json` (56 deklaratív szabály) + `engine/reactive.ts` (evaluate)
- Minden kalkuláció ide megy, ha a formula nyelv elég kifejező
- Maradék TS logika: Fájdalomtűrés, Kétkezes harc, Fortély módosítók, Taktika mods

### 2. Data Pipeline
- **YAML** (`data/sources/`) → **`generate_tables.py`** (+ `data/gen/*.py` modulok) → **JSON** (`data/tables/`) → **fetchJson** (runtime)
- Vite plugin induláskor automatikusan futtatja (változatlan bemenetnél a generátor maga hagyja ki)
- Nincs runtime YAML parse, nincs js-yaml dependency

### 3. React App
- Prop drilling (nincs context/store)
- State: App-szintű `karakter` objektum (schema v2, `engine/types.ts`)
- Hooks: `hooks/useKarakterState.ts` (localStorage, slot), `hooks/useOverlays.ts` (overlay state)

### Rétegek és modulhatárok (ESLint-tel őrizve, `web/karakter/eslint.config.js`)
- `engine/` = tiszta számítás (React és `components/` import nélkül). Al-mappák: `engine/harc/` (Harc számoló réteg),
  `engine/proba/` (próba-logika), `engine/taktika/` (taktika / helyzet logika).
- `sim/` = headless szimuláció (Node): csak `engine/`-re épül (ESLint-tel őrizve, mint az `engine/`). Spec: `sim_spec.md`.
- `components/<fül>/` (`aktiv`, `harc`, `harcertekek`, `tavharc`, `tulajdonsagok`, `misztikus`, `fortelyok`, `hatterek`):
  egy fül UI-ja + a CSAK ahhoz tartozó számítás. Fül nem importál másik fület (és az `overlays/`-t sem).
- Ami több fülön kell: logika → `engine/`; UI → `components/` gyökér, `components/common/`, `components/dobas/`
  (dobás-popup készlet), `components/picker/` (taktika / helyzet választók), `components/proba/` (próba-popupok). Ezek sem importálhatnak fület.
- App-keret kivétel: `App.tsx`, `TabContent.tsx`, `overlays/` (pl. `OverlayScreenOverlay`) importálhatja a fülek tartalmát.
- Kockadobás: `components/` nem dob közvetlenül (ESLint: tilos a `rollDie`, `rollK10` / `rollK20`, `rollElőnyHátrány*` import).
  A popupok és a sim ugyanazt a nevesített dobást hívják: `engine/harc/dobasok.ts` (`kéDobás`, `támadóDobás`, `céDobás`,
  `sebzésDobás`, `manőverDobás`, `lövéskitérésDobás`), próbánál `engine/proba/proba-allapot.ts` (`próbaKockák`, `vállalásDobás`).
  Így a kocka, a darabszám és a sorrend egyezik; a sim a seedelt `kocka`-t adja át.
- `use…` előtag csak valódi React hooknak (a `react-hooks` linter a név alapján dönt).
- Több popup / al-popup egy komponensben: EGY összetett állapot (`useState<Popup | null>`, típusonként a saját adatával),
  nem `showX` kapcsolók halmaza (minta: `useHarcPopup`, `TulajdonsagokPopups` `TulajdonságPopup`).
- Többágú döntés: típusos szabálytábla (`Record<Típus, szabály>`, pl. `kapcsolo-fortely.ts`, `sim/manover.ts` `GÉPI_HATÁSOK`) vagy korai `return`,
  nem hosszú `if`-lánc / egymásba ágyazott ternary. Popup: állapot + szabály hookba, megjelenítés kis komponensekbe (minta: `useManoverFolyamat`).
- `react-hooks/exhaustive-deps` HIBA szinten: szándékosan szűk deps-lista csak indokolt `eslint-disable… -- <ok>`-kal.
- GameData entitás név / id szerint: `engine/lookup.ts` (`lookupFegyver`, `taktikaDef`, `helyzetDefId`, `fortélyDef` …), NEM `.find(...)`
  és NEM kézi `toLowerCase()`-összevetés. A nevek kis/nagybetű-függetlenek, az id-k pontosak.
- Session-szerkesztő komponens propjai: `components/session-props.ts` `SessionProps` (+ `PushUndo` / `SetSession` az `engine/types.ts`-ben),
  nem a mezők újrafelsorolása. A k20 dobás-popupok közös részei: `components/dobas/K20Reszek.tsx`; a próba popupoké: `components/proba/ProbaReszek.tsx`.
- **Sim szinkron (hook)**: dobás- / próba- / harc-feloldás szabálylogikája az `engine/`-be kerül, és a popup + a `sim/` is
  azt hívja (minta: `engine/proba/proba-allapot.ts`) - popupba új szabálylogikát NE írj. Ha a webapp működése változik,
  a `sim/` lépéseit és a golden naplókat (`src/sim/__golden__/`) is igazítsd; a `golden.test.ts` bukása ezt jelzi.
  Sim-interfész változásnál (lépés, mező, CLI, `kulso` protokoll, MCP eszköz) a `sim_spec.md` mellett a `sim_agent_manual.md` (és ha a belépőt érinti, a `SIM_START.md`) is,
  új vagy megszűnt feature-nél a `sim_user_manual.md` is.
- Új kódban játékszabály-entitás (taktika, helyzet, esemény) NEVE / id-je nem kerül kódba viselkedés-kapcsolóként: a data hordozza egy
  mezőben (pl. taktika `támadódobás`, esemény `csoport: próba`), a kód azt olvassa. Régi kivételek: `refactorlog/2026-11-25.md`.

## Konvenciók

### Data layer elsőbbség
Konfigurálható értékek → data layer (YAML/JSON/rules.json), NE hardcoded:
- Konstansok, küszöbök → `konstansok.yaml`
- Fortély hatások → fortély yaml `módosítók`
- Kalkuláció → `rules.json`
- Hardcoded CSAK ha reactive engine nem elég (2D lookup, per-fegyver override)

### Strict schema
- Minden YAML source explicit tartalmaz minden sémamezőt (nincs implicit default)
- Új mező: schema + ÖSSZES source yaml frissítendő
- **Gépi ellenőrzés**: `generate_tables.py` a `schemas/*.yaml`-hoz méri a source-okat (ismeretlen kulcs vagy hiányzó kötelező mező → build hiba). A séma megjegyzései adják a kötelezőséget: `# opcionális`, `# generált`

### YAML naming-convention (build-gate)
- **Kulcsok és kanonikus azonosító-értékek**: minden betű-futam vagy csupa NAGY (mozaikszó: `TÉ`, `VÉ`, `SP`, `KÉ`, `SFÉ`, `MGT`, `HM`…) VAGY csupa kicsi. A nem-mozaikszó tokenek csupa kisbetűsek (`sebesség`, `átütés`, `sebzésjelleg`, `forgatás`). Mozaikszó+szó összetétel OK: `SP_override`, `TÉ_büntetés_csökkentés`, `HM_TÉ`.
- **Proper entitás-nevek KIVÉTEL** (jogosan Nagy-kezdőbetűsek, mint a fegyver-/faj-nevek): a `név`/`kat`/`alapnév` értékek, és a `prefix:Név` referenciák név-része, ahol még név szerinti a hivatkozás (fortély/képzettség 2026-10-17 óta id). A `szituaciok.yaml` `kapcsolódik` elemei `képzettség:<id>[/<elem>]` / `fortély:<id>`.
- **Gépi ellenőrzés**: `data/gen/naming_lint.py` → a `generate_tables.py` build-gate-je, a `data/sources` yaml fájljaira (a fegyvergenerátor `data/sources/fegyverek/` almappáját is beleértve). Sértés → build hiba. Önállóan: `python3 data/gen/naming_lint.py`. Új kivétel kell? → a `naming_lint.py` `NAME_KEYED_FILES` / `NAME_VALUE_KEYS` listái.
- **VÉ csökkentés / csökkenés**: `vé_csökkentés_*` = amit a támadó okoz (alap, bónusz, gombok); `vé_csökkenés_*` = amit a cél elszenved (találatnál, `session.vé_csökkenés`). Új kulcsnál ezt kövesd.

### UI konvenciók
- CSS class (prefix: `he-`, `aktiv-`, `naplo-`, stb.) - NEM inline style (ESLint hiba). Dinamikus érték: CSS-változóként, `style={{ '--név': érték }}`, a szabály a CSS-ben
- Szín: `styles/variables.css` változó (új szín csak névvel, pl. `--color-negative`); komponens-csoport stílusa a mappája mellett
  (`dobas/dobas.css`, `picker/picker.css`, `common/common.css`, `proba/proba.css`). A CSS globális: azonos specificitásnál a SORREND dönt -
  CSS-áthelyezés előtt/után képernyőkép-összevetés (DEVSTATE „Böngészős (Playwright) tesztelés").
- Popup: `createPortal(document.body)`, Escape bezár, mellé-katt bezár
- Értékválasztó: kiválasztás = bezárás (nincs OK gomb)
- Scrollozható overlay popup: `max-height: Xvh; overflow-y: auto` közvetlenül a popup div-en. NEM flex layout a szülőn! (A `.kep-prompt-overlay` flex center összenyomja a flex gyerekeket.)
- Dark theme, mobil-first, LF sorvégek
- Tab bar: tükrözött renderelés (reverse), swipe invertált
- Workaround jelölés: `// WORKAROUND: <id> - <leírás>`. Regiszter: `gui_spec.md` → „Workaround regiszter"

### Karakter adatmodell
- Schema v4 (`data/schemas/karakter.yaml`)
- `session` szekció = runtime harc state (NEM mentett állapot)
- Fortélyok: `{ id, elem, fok, kiérdemelt? }`, képzettségek: `{ id, elem, szint }` (séma v3) - `id` = a fortély/képzettség yaml `id`-je, `elem` = többszörös példány
- **Fortélyra / képzettségre MINDIG `id`-vel hivatkozunk** (data layer és kód): fortély `<id>`, képzettség `<id>` vagy `<id>/<elem>` (`harcmodor/kardvívás`). A név csak megjelenítés: `engine/azonosito.ts` (`fortélyNév`, `képzettségNév`). Formátum + build-gate: `data/gen/hivatkozas.py`, `validate_id_hivatkozasok`
- Multi-slot localStorage: `szilank_char_{uid}`, max 16 (ebből max 10 NJK)

### Feltétel rendszer
- String feltétel: `"prefix:érték"` → aktívFeltételek Set lookup
- Strukturált: `[{forrás, operátor, érték}]` → computed/session/ctx lookup
- Prefixek: `harci_helyzet:`, `taktika:`, `fegyver:`, `fegyver_kategória:`, `fegyverfogás:`, `fegyver_sebzésjelleg:` (aktív fegyver elsődleges módjának `jelleg`-e, pl. Véreztetés sebzés típus auto-választás), `képzettség_szint:<képzKulcs>:<min>-<max>` (csak manőver Helyzetfüggő sor auto-match, `szitFeltételTeljesül`; pl. Felállás földről: Akrobatika / 3), `cél_páncél_lefedettség:<min>-<max>` (a célpont páncél lefedettsége %; csak a sim ismeri, a webappban kézi marad; Precíz támadás), `cél_harci_helyzet:<id>` (a célpont ebben a harci helyzetben van; csak sim, a webappban kézi; Leforgatás/Irányítás)

## Szabályrendszer (md/)
- Éles: `/repo/github/szilank.code/md/` - tartalomjegyzék: `szabalyrendszer.md`
- Wiki (fejlesztő portál): `/repo/github/szilank.wiki/` - félkész, NE keverd az élessel
- Link audit: anchor módosításkor `grep -r` a teljes md/ könyvtáron
- `.obsidian/` könyvtár: SOHA ne módosítsd
- `archive/` könyvtár: SOHA ne módosítsd/töröld/mozgasd - kivezetett, de megőrzött anyag (pl. v1 fegyver-adat + a hozzá tartozó kivezetett pipeline). Refaktornál/halott-kód vadászatnál hagyd békén akkor is, ha "elárvultnak" tűnik.

## Dokumentáció navigáció

| Feladattípus | Olvasd be |
|---|---|
| Engine kalkuláció | `engine_spec.md` releváns §-ja + `rules.json` |
| UI viselkedés | `gui_spec.md` releváns szekció |
| Data módosítás | `data/sources/*.yaml` + `data/gen/{terület}.py` |
| Séma változás | `data/schemas/*.yaml` + `engine/types.ts` |
| Komponens | `gui_spec.md` + `components/{screen}/` |
| Fortély/képzettség | `engine_spec.md §16/§25` + `data/sources/fortelyok/` |
| **Szabály-hangolás / balance / tesztharc** | `harcszimulacio.spec.md` - a Python balansz-eszközök önhordó harcrendszer spec-je; a motor-szabályok kanonikus forrása az `engine_spec.md`, eltérésnél az nyer (statblokk, körfeloldás, VÉ könyvelés, taktika/helyzet/státusz táblák, referencia statblokkok, ambiguitás-regiszter). Önteszt: `python3 code/balance/harcszimulacio_selftest.py` |
| **Headless teszt / sim** | `SIM_START.md` - belépő AI agenteknek (első olvasmány, a kézikönyv fejezeteire irányít); `sim_spec.md` - forgatókönyv, lépések, napló, CLI, golden naplók; `sim_agent_manual.md` - használati kézikönyv AI agenteknek; `sim_user_manual.md` - felhasználói kézikönyv (MCP bekötés, prompt-minták) |
| Új feature | Releváns `features/*.md` ha létezik |
| Refaktor / halott kód / duplikáció | `web/karakter/refactorlog/*.md` (korábbi refaktorok tanulságai + kipróbált detektáló scriptek) |
