# Szilánk RPG - Kódtérkép

## Repo gyökér (`/repo/github/szilank.code/`)

```
md/                          Éles szabályrendszer (markdown, ToC: szabalyrendszer.md)
data/
  docs/                      Spec fájlok (ez a fájl is itt van)
  sources/                   YAML forrásadatok (→ generate_tables.py → tables/)
  schemas/                   YAML sémák (karakter, fortely, kepzettseg, fegyver, stb.)
  tables/                    Generált JSON (runtime adat, NE kézzel szerkeszd)
  karakter/                  Template-ek (empty_karakter.json, test_karakter2.json, test_karakter3.json)
  rules.json                 Reactive engine: deklaratív szabályok
  generate_tables.py         YAML→JSON belépési pont (a Vite induláskor és a prebuild futtatja; változatlan bemenetnél kihagyja)
  gen/                       Generátor modulok: common, cache, schema, konstansok, kepzettsegek,
                             fortelyok, fajok, aktiv_ful, listak (nyelvek, tradíciók, távharc-szorzók), fegyverek_v2 (sum_figyelmeztetes: SUM puha gate, csak figyelmeztet),
                             validators, naming_lint (YAML naming build-gate),
                             hivatkozas (fortély/képzettség id-hivatkozás formátum + feloldó, próba_enyhítések sorai),
                             fajok.keret_hibak (faj md ↔ tulajdonság_keretek szinkron build-gate),
                             kiterjesztes_check (képzettség md ↔ kiterjesztesek.json szinkron build-gate),
                             tulajdonsag (tulajdonság_kategóriák → tulajdonság_sorrend + esemény próba-kategóriák, gate)
                             proba_hatranyok (statuszok.json → md/030_07 listái a tag-pár közé; a lapot kézzel ne szerkeszd)
                             hatas_sablon (hatasok.yaml sablonok validálása + a státuszok `hatás: <id>` sorainak kifejtése)
                             common.hibak_kilep (gate-kimenet + SystemExit), hivatkozas.id_hivatkozasi_hibak /
                             manover_ref_hibak; test_gates.py (gate-ek pozitív + negatív tesztje, `npm run test:gates`)
web/karakter/                React app gyökere
web/karakter/dist-sim/       Headless sim bundle (gitignore): sim.mjs (CLI), sim-mcp.mjs (MCP szerver) - `npm run sim:build`
.mcp.json                    MCP szerver konfiguráció (szilank-sim → web/karakter/scripts/sim-mcp-start.mjs: Node / node_modules
                             ellenőrzés, build, szerver; hiánynál magyarázó tartalék-szerver) - Claude Code és más MCP-kliensek
web/karakter/refactorlog/    Refaktor naplók (ÉÉÉÉ-HH-NN.md): elvégzett műveletek, okok, csapdák
code/                        Python scriptek (generate.markdown.py + lib/JinjaHandler.py - md fejezet-generálás)
  fegyvergenerator/          Fegyvergenerátor v2 (a json_export + validátorok a webapp build-gate része, a többi tervezői eszköz):
    modell.py                Determinisztikus harcérték-modell (paraméter → TÉ/VÉ/SP/Sebesség/Átütés) + regressziós/balansz önteszt
    json_export.py           yaml + fegyverek_fixed.json → fegyverek_v2.json (a data/gen/fegyverek_v2.py hívja; ár-modell és a Felszerelés pont szabálya is itt).
                                       `extra_id_lista(r)`: a fegyver TELJES extra-listája (saját + örökölt + paraméterből
                                       származtatott - konstansok.yaml `extra_származtatás` - mínusz `extrak_kivétel`); a
                                       md_fegyvertablak_sync, wiki_fegyverlista és harcszimulator is ezt hívja (egy forrás)
    extrak_validator.py      extrak.yaml séma-validátor (build-gate) + `táp` ↔ md 068_01_03 `Táp:` paritás (kétirányú)
    fegyverek_validator.py   fegyverek.yaml séma-validátor (build-gate) + fegyverek_fixed.json extra-id-k, használat_követelmény
    md_fegyvertablak_sync.py Az éles md/068_0x fegyver-fejezetek (+ 068_09 pajzsok, 068_07-08 távfegyverek) tag-közi frissítése, fegyverenként egy code block (CI: update_fegyvertablazat.yml)
    wiki_fegyverlista.py     Mainstream fegyverlista (az éles code blockjai + Táp SUM sor) a wiki STUDY.fegyvergenerator_v2_fegyverlista.md-be (stdout);
                                       Táp SUM = extra-táp összeg; kategóriánként ABC-rendben, a kézzel írt fegyverekkel (fegyverek_fixed.json) együtt
    ar_selftest.py           Fegyver ár-modell önteszt (json_export.ar_alap / fegyver_ar)
    parameterek.yaml         Az ESZKÖZ-scriptek paraméterei (SUM puha gate tűrés `sum_gate.tűrés`, balansz referencia, md-szinkron
                                       fájlok + tag-ek, wiki parancs, v1-v2 alias-tábla + riport útvonal). A játékszabály-jellegű
                                       script-konstansok NEM ide, hanem a data/sources/fegyverek/konstansok.yaml-ba kerülnek.
    parameterek.py           A parameterek.yaml betöltője (`from parameterek import P`)
    data_adapter.py          Taktikák/Harci helyzetek/Manőverek/Státuszok generikus hatás-kiértékelője
                                       (data/tables/*.json direkt betöltés - nincs kézzel duplikált adat)
    harcszimulator.py        Kör-alapú harci motor (statblokk, VÉ könyvelés, sebzés - spec §2-§9)
                                       önteszt: `python3 code/fegyvergenerator/harcszimulator.py`
    taktikai_ai.py           Kör-elejei döntési réteg a motor fölött: minden harcos minden körben
                                       újraválaszt taktikát/manővert (ÖSSZES közelharci taktika + a helyzetre
                                       leképezhető manőverek - l. modul-fej a korlátokért). `kuzdelem_ai()`.
                                       önteszt: `python3 code/fegyvergenerator/taktikai_ai.py`
    balansz_elemzes.py       Nagyszabású, MINDEN fegyverre kiterjedő mátrix-elemzés (páncélosztály
                                       × AI be/ki × tükör-harc + 1:3 túlerő). Konklúziót ad: mely fegyverek
                                       (túl) erősek/gyengék minden körülményben, kategória-átlagok,
                                       páncélfüggő szélsőségek. Futtatás: `python3
                                       code/fegyvergenerator/balansz_elemzes.py [--n=250] [--gyors]`
                                       - a kimenet NEM kerül a repóba (work file), a konklúziót olvasható
                                       riportba kell átvezetni (l. wiki STUDY.* konvenció).
    v1_v2_osszehasonlitas.py A kivezetett v1 (`archive/data_fegyverek_v1/fegyverek.json`) és a v2 fegyvergenerátor
                                       (`data/tables/fegyverek_v2.json`) harcértékeinek
                                       1:1 delta-összehasonlítása, kézi alias-táblával a névformátum-eltérésekhez.
                                       Kimenet: konzol + markdown riport (wiki STUDY.* fájlba, NEM az éles repóba).
  balance/                   Általános balansz / tesztharc tervezői eszközök (NEM pipeline):
    harcszimulacio_selftest.py        harcszimulacio.spec.md §15 önteszt validálása (a data layerből olvas)
    elony_hatrany_eloszlasok.py       Előny/Hátrány kockaeloszlás analízis (matplotlib)
    sfe_hangolas.py                   Páncél SFÉ hangolási szimulátor (spec §3-§6 motor + MGT-ellensúly, jelleg-bónusz, harci helyzetek)
    harci_fortely_kovetelmenyek.py    Harci fortélyok követelmény-elemzése
    harci_laz_*.py                    Harci láz hangolási szimulációk
```

## Web App (`web/karakter/src/`)

### Engine (`engine/`)
| Fájl | Felelősség |
|------|-----------|
| `reactive.ts` | Rule engine: evaluate, buildContext, `evalRule` (egy szabály skalár inputokkal, a TS-képletmásolatok helyett; minden deklarált input kötelező) |
| `harc/aktiv-fegyver-ctx.ts` | Aktív fegyver kontextus feloldás (kétkezes > fogás > pajzs > jobb kéz) |
| `harc/combat-roll-info.ts` | KÉ (`collectKéDobásInfo`, automatikus kudarc) / Harcképtelen források (`harcképtelenForrások`) / miért nem végezhető egy manőver (`manőverTiltásOka`: app + sim közös) / Támadó / Sebzés / CÉ dobás-hatások + SP-bónuszok (a közös `engine/effekt.ts` gyűjtőből, dobás-célokra szűrve) |
| `harc/ep-logic.ts` | ÉP sebesülés/gyógyulás pure logika (engine_spec §45); `applySebFpCserével` (Elpusztíthatatlan ÉP → FP - ÉP tábla Seb ablak + sim) |
| `harc/fegyver-calc.ts` | Per-fegyver TÉ/VÉ/SP/harckeret (optimalizált: 5 rule/fegyver) |
| `harc/fegyver-helpers.ts` | Fegyver segéd (pajzs-fegyvernév, lookup wrapperek) |
| `harc/harc-computed.ts` | `calcHarcComputed`: context build + reactive evaluate + feltétel dispatch (a Harc fül teljes számítása) |
| `harc/types.ts` | Harc számoló eredmény-típusok (`FegyverResultMód`, `FegyverResult`, `HarcComputed`) |
| `harc/harc-fejlec-calc.ts` | A fejléc KÉ/TÉ/VÉ (+ a Támadó popup taktikás `aktívSP`-je) egyetlen számítása (harcFejlécÉrtékek, engine_spec §46) - HarcScreen + NJK switcher gyors-stat; `sebző` (kétkezes + Gyengébb kéz → a bal kéz fegyvere), `sebzőDef` (a sebző fegyver adata, extrái), `fortélyCélérték` (fortély-módosítók egy célra) |
| `harc/harcertekek-helpers.ts` | Harcértékek segédek (közelharci/távharci név-listák, MF fok, display-nevek) |
| `harc/manover/` | Manőver szabálylogika (engine_spec §47) - a popup és a `sim/manover.ts` közös magja; kívülről az `index.ts`-en át |
| `harc/manover/tipusok.ts` | `Mód` (aktív / passzív), `FázisEredmény` (a manőver típusa: `ManoverEntry`, `engine/data-types.ts`) |
| `harc/manover/targyak.ts` | A kézben lévő tárgyak: `aktívFegyverInfo`, `extraHordozóNév` (az auto-match hordozója), `kézbenLévőExtrák` (a Manőver ablak Extrák listája forrással, §42.8) |
| `harc/manover/fazis.ts` | Fázisok: `parseFázisok`, `könnyítettFázisok` (a helyzet `manőver_könnyítés` mezője szerint: Meglepetés - nincs M, Orvtámadás - csak E; aktív módban a session-helyzetből, passzívban a popup „Ellenem" kapcsolójából), `fázisCselekvő`, `manőverFázisSikeres` (`ellenpróba_bünteti` E-ágával), `manőverVégeredmény`, `manőverBüntetve`, feliratok (`getFázisFelirat`, `fejlécChip`) |
| `harc/manover/kovetelmeny.ts` | Követelmények: `követelményTeljesül`, `követelményÁllapot` (a 0. lépés egyszeri kiértékelése: soronkénti teljesülés, gépi hiányok, kezdő döntés - gépi Erős hiány → `erős`, mind zöld → `mind`), `helyzetKövetelményHiány`, `használatHiány` (fegyver használati követelménye) |
| `harc/manover/helyzetfuggo.ts` | Helyzetfüggő módosító táblák: `szitFeltételTeljesül` / `szitModKezdőÁllapot` (a sorok `feltétel`-ének auto-matchje, kézi felülírás marad), `szitTáblákMódszerint` (aktív / passzív / KM körülmény-tábla), `szitModÁllapot` (összeg + két sentinel: `99` nem kísérelhető meg / `-99` immunis). A `manoverek.yaml` `extra_ref` sorai build-időben oldódnak fel az extrák `manőver_ellenpróba` hatásából, l. `data/gen/aktiv_ful.py` (§42) |
| `harc/manover/ellenproba.ts` | `calcManőverPont`, `manőverMaxMP`, az Ellenpróba forrásai és módosítója, `ellenpróbaBiztosKudarc` (dobás < Nehézség → auto „Nem értem el") |
| `harc/manover/hatas.ts` | A befejezett manőver hatása: `eredményHatás`, `sikertelenManőverVéCsökkentés`, `gépiHelyzetVáltozás` |
| `harc/pancel-calc.ts` | Páncél lookup + fogás VÉ; `calcPancelValues` (a páncél saját SFÉ / MGT / ár értéke, Harcértékek fül) |
| `harc/harc-reszletek.ts` | `harcRészletek`: a Részletes értékek panel sorai a `harcFejlécÉrtékek` eredményéből (egy számítás, a sorok összege = a kiírt érték) |
| `harc/kapcsolo-fortely.ts` | `kapcsolóAkadályok`: miért nem kapcsolható be most a session-toggle fortély (pl. Harci akrobatika), követelmény-típusonként |
| `harc/shared.ts` | Harc fül közös utils: computeTÉ / computeVÉ, véVesztésSzorzó, coalesceVéHistory, `páncélStringKontextus` / `páncélSzámInputok` (a páncél rules.json inputjai: harc-computed, fegyver-calc, calcPancelValues) |
| `harc/taktika-calc.ts` | Taktika módosítók |
| `harc/ve-csokkentes-calc.ts` | Sikertelen támadás VÉ csökkentése (Fegyverviszony bázis + k20P; taktika override/flat; fortély flat) - §5.3/§13.1 |
| `proba/kepzettseg-proba-calc.ts` | Képzettségpróba tiszta kalkuláció (célszámok, kiterjesztés statikus módosító, szituációs módosítók, enyhítés) |
| `proba/proba-common.ts` | Próba közös logika (konstansok.próba-vezérelt: lehetetlen/biztos siker, siker-felirat, helyettesítés, összetett próbák; E/H forrás-sorok: `státuszEHForrások`, `felszerelésEHForrás`) |
| `tavharc/tavharc-calc.ts`, `tavharc/loveskiteres-calc.ts`, `tavharc/mesterfegyver-calc.ts`, `tavharc/tavfegyver-ertekek.ts` | Távharc (engine_spec §17; Lövéskitérés §17.8): CÉ bontás, szorzó-összeg, cél VÉ (szorzó × cella), támadásszám, újratöltés, táv-SP, Lövéskitérés (Akrobatika érték, célszám), Mesterfegyver; `tavfegyver-ertekek.ts`: a kártyák statjai, választható (virtuális) fegyverek, `aktívTávfegyverÉrtékek` - a Távharc fül és a `sim/` közös logikája |
| `proba/proba-allapot.ts` | Tulajdonság- és Képzettségpróba állapota a választásokból (`tulajdonságPróbaÁllapot`, `képzettségPróbaÁllapot`), kontextus karakterből (`…PróbaKontextus`, `próbaMódosítóTáblák`), dobás + kiértékelés (`próbaDobás`) - a próba-popupok és a `sim/` közös szabálylogikája |
| `proba/proba-forrasok.ts` | A próbák fortély-forrásai karakterre bontva (Tulajdonságok fül + Próba-hub közös): próba-bónuszok tulajdonságonként / képzettségenként, próba-enyhítések |
| `taktika/helyzet-helpers.ts` | Helyzet elérhetőség, `helyzetFelvéve` (felvétel session-logikája: kizárt helyzetek, taktika-tiltás, tiltott fegyverfogás, foglyul ejtett fegyver), `helyzetKizárja`, min fegyverhossz, infó szöveg |
| `taktika/taktika-helpers.ts` | Taktika módosító-formázás + fok-bővítés (getTaktikaMods, getExtraFokok, formatFokMods) |
| `taktika/kotelezo-taktika.ts` | `kötelezőTaktikák` / `kötelezőTaktikaKényszer` / `kötelezőTaktikaOka`: a státuszok `taktika_kötelező` Hatásából és az aktív taktikák `kötelező_társ` mezőjéből (`kötelezőTársak`) automatikusan aktív, zárolt taktikák (`MAX` fok feloldása, kikényszerítés; §21.1) |
| `taktika/taktika-megkotes.ts` | Taktika megkötés-kiértékelés (engine_spec §21.1): `taktikaTiltásOka` az egyetlen szabálylista (session/fegyver/harcmodor/támadás/távfegyver + kombó), `isTaktikaAllowed` = nincs tiltás oka |
| `keret/kp-calc.ts`, `keret/kepzettseg-limit.ts`, `keret/fortely-kovetelmeny.ts` (`checkKövetelmények`: fortély felvételi követelmények - a Fortélyok fül sor-jelzése is), `keret/szabalyhuseg.ts` | Karakteralkotási keretek: KP bontás (`calcKpDetails`, §1), képzettség max szint (§19), `tulajdonságPontok`, `keretHibák` (KP / primer / tulajdonság pont / tulajdonság faj-határ / képzettség szint / CM / HM összeg / HM aszimmetria / Kultúrkör-Helyismeret kvóta (`ingyenesFortélyDb`) / fortély max fok és követelmények - a szerkesztő piros jelzései egy listában) - a KpBar, a Tulajdonságok fül és a `sim/` (`ellenoriz`) közös logikája |
| `reactive-parse.ts` | Formula parser: evalFormula, aggregate resolverek (sum, lookup, stb.) |
| `types.ts` | Mentett karakter: Karakter, Session (+ `SessionBoolKulcs`), Fortely / Kepzettseg / példány-típusok, `DEFAULT_*`, `UndoPatch` / `UndoEntry` |
| `data-types.ts` | Játékadat (GameData és a táblák típusai): FortelySummary, TaktikaEntry, HarciHelyzetEntry, KonstansokRaw, `FegyverAlap` / `TavfegyverAlap` / `TavharcSzorzok`, `SP_NINCS` stb. |
| `data-loader.ts` | fetchJson runtime adatbetöltés (a táblalista: `game-data-fajlok.ts`) |
| `game-data-fajlok.ts` | A GameData táblafájl-listája + összeállítás - a böngésző (`data-loader.ts`) és a Node (`sim/load-gamedata.ts`) betöltő közös forrása |
| `fortely-mods.ts` | calcFortelyMods - burkoló az `effekt.ts` gyűjtő fölött (fortély + alapeset → célonkénti Record) |
| `effekt.ts` | Egységes effekt-modell (§42 3. fázis): `gyűjtFortélyEffektek`, `gyűjtTaktikaEffektek` (taktikánként + VÉ-plafon korrekciós sor), `gyűjtHelyzetEffektek`, `gyűjtStátuszEffektek`, `értékCélra`, `arányÖsszeg`, `kockaSzint` (E/H nettó szint); a harci dobás-hatások (`combat-roll-info.ts`) és a próba-státusz (`statusz-proba.ts`) is ebből; regressziós snapshot: `effekt.regresszio.test.ts`; a `calcFortelyMods` / `calcTaktikaMods` ennek burkolói |
| `fegyver-effekt.ts` | Fegyverenként élő hatások (§42.4): `tiltásokFegyverre`, `aktívTiltások`, `jobbKézTiltások`, `fegyverOverrideÉrtékek` (alapérték-csere), `fegyverJárulékHatások` (Beszorítva), `fegyverhátrányosExtra` |
| `azonosito.ts` | Fortély/képzettség azonosítás (séma v3): `képzKulcs` / `bontKépzKulcs` (`<id>/<elem>`), `fortélyNév` / `képzettségNév` / `harcmodorNév` (id → megjelenített név), `képzettségSzint`; konstansok `HARCMODOR_ID`, `TRADÍCIÓ_ID`, `EGYEDI_FORTÉLY_ID` |
| `fegyver-id.ts` | Fegyver-példány id: `újFegyverId`, `jobbFegyver` / `balFegyver` / `aktívTávfegyver` (session-hivatkozás → példány), `PUSZTA_KÉZ_ID` / `PAJZS_ID` / `ALKALMI_TÁRGY_ID` / `alkalmatlanId`, `fegyverFelvéve`, `alapSession`, `fegyverIdHiba` / `fegyverHivatkozásHiba` (engine_spec §30.3) |
| `mf-utils.ts` | `mfKövetelményHiány` (a fegyver harcmodorára szűkített követelmény, §25), `findMfFokByName` (egyetlen MF egyeztető - közelharc, kétkezes, hárító, távharc; engine_spec §25) + `findMfFok` (fegyvertáblából) + `getMfBónusz` |
| `alapeset.ts` | Fortély 0.fok (Alapeset) kiértékelés |
| `ketkezes.ts` | Kétkezes harc összesítő kalkuláció; `kétkezesHosszMegfelel` (a fegyverhossz-korlát egyetlen helye, §26.4) |
| `feltetelek.ts` | buildAktívFeltételek helper |
| `feltetel-eval.ts` | FeltételEvaluator factory (context-alapú feltétel kiértékelés) |
| `url-share.ts` | Karakter URL export/import (deflate+base64url) + `extractHashFromText` |
| `version-check.ts` | Elavult HTML felismerés → egyszeri cache-kerülő újratöltés (§30b) |
| `checkpoint-utils.ts` | Karakter verziók (checkpoint): snapshot, create, restore (truncate/append), delete - §31b |
| `harc/talalat.ts` | Két fél közti harc-feloldás (§44): VÉ könyvelés (`véVáltozás` - a Harc fül VÉ gombja is, `véRegeneráció`, `lényRegeneráció` - élőholt / szörny, a Harc fül „Kör eleje” gombja és a sim `kör_eleje`), túldobás SP, SFÉ - Átütés, jelleg → rubrika, fegyverviszony |
| `harc/dobasok.ts` | A harci dobások egy forrása (popup + sim, engine_spec §48): `kéDobás`, `támadóDobás`, `céDobás`, `sebzésDobás` (k20 E/H), `manőverDobás(szint, oldalak)`, `lövéskitérésDobás` (k10); `components/` csak ezeket hívhatja (ESLint) |
| `harc/tamadas-allapot.ts` | Támadó / Sebzés popup + sim közös része: `támadóMód` (mód-delta), `sebzésAlapElőny`, `páncélSpDelta` (mátrix + cél_páncél extrák), `karakterPáncélosztály` |
| `dice.ts` | Kockadobás: `Kocka` típus (injektálható kockaforrás: seed / kötelező értékek), rollDie(sides), rollK20/K10, `rollElőnyHátrányDie(szint, sides, kocka?)` + `rollElőnyHátrányK20`, `előnyHátrányLabel`, `kockaBontás` (bontás-szöveg), `clampEHSzint` (E/H szint [-2,+2]) |
| `file-ops.ts` | Mentésfájl összeállítása / olvasása (`karakterFájl`, `biztonságiMentésFájl`, `parseMentésFájl`), letöltés / megosztás, duplikálás |
| `qr-kep.ts` | QR kód ↔ kép böngésző-vásznon: `qrPng`, `qrKépből`, `vászonMérgezett` (fingerprint-védelem felismerése) |
| `validate.ts` | Karakter validáció |
| `statusz-proba.ts` | Státusz → Képzettségpróba Előny/Hátrány kalkuláció (a `gyűjtStátuszEffektek`-ből; próba-cél = `esemenyek.yaml` `csoport: próba`); `próbaÉrzékek`: alkategóriás státusz (Érzékvesztés) érzék-választó opciói |
| `felszereles.ts` | Felszerelés keret/terhelés/Hátrány (§15/§33.1): `felszerelésMax`, `felszerelésTerhelés`, `felszerelésSorok`, `felszerelésHátrány`, `fizikaiTulajdonság` - a fegyver pont VAGY-VAGY `max(hossz,súly)`; karakter-frissítő: `helyBeállítva` (Felszerelés + Akadály szekció közös) |
| `lookup.ts` | GameData entitás-keresők (tömbönként egyszer épített, `WeakMap`-ben tárolt index): `lookupFegyver`, `lookupTávfegyver`, `taktikaDef`, `helyzetDef` (név, kis/nagybetű-független), `helyzetDefId`, `státuszDef`, `fortélyDef`, `képzettségDef`, `eseményDef` (id, pontos; egy tömbön több index is lehet); ismeretlen → `undefined`; adatteszt: kulcs-egyediség a táblákban |
| `utils.ts` | evaluateFeltétel, describeKepChange, `interpolateFokDef` (taktika fok-extrapoláció), `ideaDelta` (§16 Idea-delta), `buildPajzsFegyverNév` |
| `extrak-info-calc.ts` | Fegyver-extrák (fegyver_extrak.json) futásidejű állapot-kiértékelése (engine_spec §42.8) (aktív / inaktív / fortély kell / páncéltól függ / feltételes / emlékeztető) az "Extrák" gombhoz (§42 info-szelet, pure fn). Aktív-jelzés: harci_helyzet/taktika/fortély/státusz/aktor/forgatás/cél_páncél/cél_felszereles/cella feltételek + aktív manőverhez kapcsolt hatás-al-feltétel ("manőver:<id>"). Kézi kapcsolás: `extraKapcsol`, `kapcsoltExtrák` |
| `extrak-effekt.ts` | Egységes effekt-precedencia (§42.3: override (bázis-csere)→additív→szorzó→max_limit, FLOOR) pure motor + aktívHatásokCélra (csak teljesült feltételű hatások) + extraBónuszok (a TÉ / SP / CÉ bónusz extránként, forrással). Bekötve: Támadó dobás TÉ (`célPajzsTé`), Sebzés popup SP-delta, távharc CÉ (`cella` feltétel), sim SFÉ (`találatSFÉ`) |

### Headless sim (`sim/`) - spec: `sim_spec.md`

| Fájl | Felelősség |
|------|------------|
| `cli.ts` | CLI belépési pont: parancs-tábla (`run` / `step` / `replay` / `allapot` / `auto` / `nezet` / `monte` / `kombo` / `strategia-kereses` / `ellenoriz`), bundle: `scripts/build-sim.mjs` → `dist-sim/sim.mjs` |
| `cli-argumentumok.ts` | A parancssor olvasása: fájlok, értékes opciók, kapcsolók, szám-ellenőrzés |
| `mcp.ts`, `mcp-eszkozok.ts`, `mcp-main.ts` | MCP szerver (F4f): JSON-RPC kezelő SDK nélkül (`mcpKezelő`: munkamenetek), az eszközök leírása és bemenet-sémája, stdio ciklus → `dist-sim/sim-mcp.mjs`; indító: `scripts/sim-mcp-start.mjs` (repó gyökér `.mcp.json`); teszt: `mcp.test.ts` |
| `vilag.ts` | `Világ` (seed, kör, környezet, harcosok = karakter work példányok), forgatókönyv betöltés + validáció (`módosít`, `njk`), csapatfájl (`csapatHarcosok`, `data/schemas/csapat.yaml`) |
| `feloldas.ts` | Lépés-típusok, `végrehajt` (lépés-tábla + napló-bejegyzés), `futtat`, `visszajátszik` |
| `beallit.ts` | `beállít` lépés: egy karakter-mező felülírása a webapp-választók szabályai szerint |
| `proba.ts` | `tulajdonságpróba`, `képzettségpróba` lépés: bemenet-ellenőrzés + az engine próba-logikája |
| `tabla-valasztas.ts` | A lépések választása a helyzetfüggő táblákban (egy / több sor), ellenőrzéssel - próba, manőver |
| `szituacio.ts` | `szituáció` lépés (szituaciok.yaml ág → próba-lépés, nehézség-tábla, nevesített módosítók) + `ellenpróba` lépés (két próba, összetett ellenpróba) |
| `strategia.ts` | `taktikai_ai` (a Python taktikai_ai.py portja: kör-döntés, célválasztás, ellen-MP) + `jelenet` / nézet az agentnek + `keretJelentés` (`ellenoriz`) |
| `auto.ts` | `autoHarc` (generátor: teljes harc, külső irányító kérdés-válasz), `autoFuttat` - `sim.mjs auto` |
| `montecarlo.ts` | `monteCarlo` (N `autoFuttat` egymást követő seedekkel, statisztika), `tisztaVilág` (`--tiszta`) - `sim.mjs monte` |
| `kombo.ts` | Taktika-kombó keresés: minden szabályos kombó N párbajban, majd a legjobbak körmérkőzése |
| `strategia-kereses.ts` | Állapotfüggő taktika-stratégia keresése egy forgatókönyv-készleten |
| `szabaly-strategia.ts` | Szabálylistás stratégia (`ha` feltétel → `akkor` kombó), minden kör elején kiértékelve |
| `tavharc.ts` | `lövés`: szorzók, Lövéskitérés, Célzó dobás (CÉ + k20 vs szorzó × cella), sebzés (táv-SP) - md/07x, `engine/tavharc/` |
| `manover.ts` | `manőver` (indítás: fázissor, követelmény, MP, helyzetfüggő) + `manőver_fázis` (M / V a közös `csapás`-sal, E: Manőver Alap + k10 vs Célszám) - md/066 |
| `harc/` | Közelharci kör (engine_spec §44); kívülről az `index.ts`-en át |
| `harc/lepesek.ts` | A kör lépései és megengedett kulcsaik |
| `harc/kor.ts` | Kör eleje (regeneráció), kezdeményezés + a támadási sor felépítése |
| `harc/sor.ts` | A támadási sor: ki következik, passz, kihúzás, pár-ellenőrzés |
| `harc/csapas.ts` | Egy csapás fázisokban: a pár helyzete → Támadó dobás → VÉ csökkentés vagy sebzés (Kaszabolás, Megakasztás) |
| `harc/seb.ts` | Seb (`sebAlkalmaz`), haldoklás, stabilizál, Győzelmi szabály |
| `harc/fegyverviszony.ts` | A pár fegyverviszonya, automatikus Közrefogás |
| `harc/taktika.ts` | Mit tesz a harc a bejelentett taktikákkal / helyzetekkel: korlát, tiltás, lejárat |
| `harc/allapot.ts` | Egy harcos állapota (`haldoklik`, `harcképtelen`, `veszteség`) + apró világ-frissítők |
| `harc-cache.ts` | Memoizált `harcFejlécÉrtékek` / `fortélyCélérték` (kulcs: data → karakter → session objektum; a sim nem mutál helyben) - a sim forró útja, a sim-fájlok ezt importálják, nem az engine-t |
| `kocka.ts` | Lépésenkénti seedelt kockaforrás (mulberry32) + kötelező dobások, `SimHiba` |
| `load-gamedata.ts` | GameData Node-ból (fs) - a vitest is ezt használja (`__tests__/load-gamedata.ts`) |
| `golden.test.ts`, `__golden__/` | Golden naplók visszajátszása (regressziós kapu) + bemenet-ellenőrzés tesztek |
| `lepes-szabalyok.test.ts` | Mit utasít el egy lépés és miért; ritkán járt ágak (támadási sor, Teljes Védekezés, manőver gépi hatásai, tábla-választás) |

### Hooks (`hooks/`)
| Hook | Felelősség |
|------|-----------|
| `useKarakterState` | localStorage multi-slot, karakter load/save |
| `useUndo` | Undo stack kezelés (pushUndo, undoTo) |
| `useKarakterActions` | mentés, betöltés, teszt, import, share + `activateKarakter` (karakter aktívvá tétel) |
| `useUndoWrappedSetters` | Undo-aware setter wrapperek |
| `useOverlays` | Overlay state kezelés (Escape, toast, gombok); az állapot típusai: `overlay-state.ts` |
| `useAutoSave` | localStorage auto-mentés (kvótahiba számláló visszaadás) |
| `useGameDataLoader` | GameData fetch + karakter init |
| `useSwipe` | Swipe gesture |
| `useUrlImport` | URL hash import (mount-kor) |
| `useOverlayHandlers` | AppOverlays akció-logika (új/betöltés/import/QR/teszt karakter) |
| `useHoldRepeat` | Hold-to-repeat gomb gyorsulás |
| `useHint` | Rövid hint-üzenet állapot (több fül közös) |
| `useEscapeClose` | Escape billentyű popup bezárás: egy leütés csak a legfelsőt zárja (sorrend: `escape-verem.ts`) |
| `useNativDialogus` | Betöltés-jelző natív fájl-ablak előtt (WORKAROUND `double-rAF-paint`) |
| `useCheckpointNezet` | Régi verzió megnézése, kilépés, visszaállítás, duplikálás |
| `useLongPress` | Long-press vs short-tap megkülönböztető (NJK chip betű-picker) |
| `useTaktikaInvalidation` | Aktív taktikák érvénytelenítése fegyver/session változáskor (useEffect) |
| `useFegyverInvalidation` | Aktív fegyver Puszta kéz fallback, ha `hely: 'nincs'` lesz (useEffect) |
| `useFegyverviszonyAuto` | Beszorítva + Beszorítható fegyver: a feltétel teljesülésekor (átmenet) a Fegyverviszony Fegyverhátrányra áll (utána kézzel átállítható), megszűnésekor Fegyverazonosságra |

### Slot (karaktertár) modulok (`hooks/`)
| Fájl | Felelősség |
|------|-----------|
| `slot-utils.ts` | Slot metaadat I/O: readSlots, writeSlots, `upsertSlotEntry`, `isUidTaken`, `isSlotFull`, `loadSlotKarakter` |
| `njk-slots.ts` | NJK szabályok: `njkCount`, `njkLimitBlocked` (tárolási limit egyetlen döntési helye), `njkSlots` (switcher sáv adatai), `életerőStat` (ÉP csík), `njkHarcértékStat` (KÉ/TÉ/VÉ gyors stat - a HarcScreen pure building blockjaiból) |
| `backup-restore.ts` | Backup visszaállítás (össz- + NJK limit betartatással) |
| `km-jelolesek.ts` | KM harci jelölés I/O: NJK chip betű + szín + jegyzet (localStorage `szilank_km_jelolesek`, `választSzínt` felvételkori színválasztás) |

### Stílusok (`styles/`)
`variables.css` (színek, méretek), `common.css` (gombok, popupok), `layout.css`, `overlays.css`, `screens.css` (több fül közös elemei);
a fülek és a közös UI-mappák stílusa a mappájukban. Dinamikus érték: CSS-változó a `style`-ban (típus: `react-css-vars.d.ts`).

### Tesztsegédek (`src/__tests__/`)
| Fájl | Felelősség |
|------|-----------|
| `load-gamedata.ts` | `loadGameDataSync()`, `loadTestKarakter(2 \| 3)` - valódi táblák és teszt karakterek |
| `karakter-fixture.ts` | `validKarakter(patch)`: legkisebb érvényes karakter |
| `karakter-variansok.ts` | Harci állapotok rendszeres bejárása (fegyver × fogás × helyzet …) invariáns-tesztekhez |
| `localstorage-stub.ts` | `installLocalStorage()`: memóriabeli localStorage |

### Komponensek (`components/`)

```
App.tsx                    Shell: tab navigáció, mód toggle, KP számítás
(src/) ui-constants.ts     UI layout-konstansok (nem játékszabály-értékek, azok a konstansok.yaml-ban)
Header.tsx                 Fejléc (cím, menü, mód toggle)
NjkSwitcher.tsx            NJK switcher fix sáv (KM eszköz, Header alatt - csak NJK karakternél). Chipenként KM harci jelölés: long-press → betű-picker, betű-karika tap → jegyzet
KmJelolesPicker.tsx        KM harci jelölés betű-picker overlay (A–Z színes karika chipek)
KmJegyzetPopup.tsx         KM harci jegyzet popup (textarea egy NJK jelöléséhez)
TabBar.tsx                 Alsó tab bar (tükrözött, ikon-only)
TabContent.tsx             Screen slider wrapper
KpBar.tsx                  KP sáv (szerkesztő módban)
KarakterTarOverlays.tsx    A karaktertár és ami belőle nyílik (új, törlés, mentés, megosztás, import, biztonsági mentés)
CheckpointNezet.tsx        Régi verzió nézete: sáv + visszaállítás-kérdés
TetelSor.tsx               Felvett tétel sora: név, érték, törlés, lenyitható részletek (Képzettség, Fortély)
ReszletSorok.tsx           Infó panelek „Címke: tartalom” sora + szituáció-linkek (FortelyDetails, KepzettsegDetails)
kiterjesztes-csoport.ts    Kiterjesztések csoportosítása az infó panelekhez
PopupOverlay.tsx           Központi kis popup shell (portál + ESC + háttér katt)
SpecPicker.tsx / .css      Többszörös fortély/spec picker (lista/csoportos/freetext)
FortelyDetails.tsx         Közös fortély info panel (picker + game-mode accordion)
KepzettsegDetails.tsx      Közös képzettség info panel (picker + game-mode accordion)
AppOverlays.tsx            Globális overlay-ek összefogó
ScreenErrorBoundary.tsx    Per-tab error boundary
KpBar.tsx / KpInfoPopup.tsx  KP sáv + KP bontás infó popup
SlotList.tsx / SlotRow.tsx   Karaktertár lista + egy slot sor
CheckpointBanner.tsx       Aktív checkpoint (verzió-nézet) jelző sáv
DeleteConfirmPopup.tsx     Általános törlés-megerősítő popup
MdLink.tsx                 🔗 GitHub szabályrendszer link (REPO_BASE + md anchor)
karakter-setters.ts        Karakter mező-setter factory-k (undo-wrapped)
fegyver-groups.ts          Fegyver kategória-csoportosítás (dropdown rendezés)
formatters.tsx             Szöveg-formázók (fmtCode, md-inline → ReactNode)
session-props.ts           `SessionProps` (data, karakter, session, setSession, pushUndo): pickerek, dobás-popupok, Aktív / Harc / Távharc fül alap-propjai
a11y.ts                    `kattinthatóProps`: nem-<button> kattintható elem (gomb a sorban) billentyűzettel: role=button, Enter/Szóköz

aktiv/                     Aktív fül (taktika, helyzet, manőver, státusz, fegyverválasztás)
  AktivScreen.tsx          Fő layout
  AktivTaktikak.tsx        Taktika picker + chip-ek
  AktivHelyzetek.tsx       Harci helyzet picker (3 csoport)
  AktivStatuszok.tsx       Státusz picker
  StatuszPickerOverlay.tsx Státusz választó overlay (kategóriák → alkategória → fok)
  engine/statusz.ts        Felvett státusz: "<id>: <alkategória> (fok)" parse / kulcs / címke, választható alkategóriák, automatikus státusz-forrás lépés (`autoStátuszLépés`: Akadály → fizikai, ÉP → sérült)
  Felszereles.css          A Felszerelés / Akadály accordion stílusa
  AktivHatasPool.tsx       Hatás pool box
  KotottFortelySorok.tsx   Aktív helyzethez / taktikához kötött fortélyok sorai (AktivHelyzetek + AktivTaktikak közös)
  aktiv-calc.ts            Az Aktív fül hatás-listái elemenként (`calcAktivData`: státusz, taktika, fortély sorok)
  NaploTab.tsx             Verziók + Napló accordionok kompozíciója (CheckpointSection + NaploSection)
  CheckpointSection.tsx    Karakter verziók accordion (lista, létrehozás, törlés, megtekintés)
  NaploSection.tsx         Napló accordion (bejegyzések, szerkesztő form, opcionális checkpoint)
  FelszerelesSection.tsx   Felszerelés accordion (keret Max/Aktuális, tárgy-táblázat; fegyver/pajzs/páncél auto + kézi tárgyak; §15/§33.1)
  AkadalySection.tsx       Akadály accordion (read-only származtatott: tartós viselet/cipelés Akadály-állapota; páncél/pajzs/fegyver forrásonként viselve/külső/nincs; engine `felszereles.ts` `akadályÁllapot`)
  useAkadalyStatusz.ts     Az Akadály-állapot „Fizikai (N)" státuszának automatikus karbantartása

harc/                      Harc fül (harcértékek, ÉP, fegyvertábla)
  HarcScreen.tsx           Fő screen
  useVeCsokkenes.ts        VÉ-csökkenés kezelés hook (szorzó, korlát, undo, history-összevonás, flash)
  useSerultStatusz.ts      „Sérült (N)" státusz automatikus karbantartása az ÉP-rubrikák szerint (kézi magasabb fok megmarad: `autoStátuszSession`)
  useHarcPopup.ts          A fül popupjai: egyszerre egy, típusonként a saját adatával
  HarcReszletek.tsx        Részletes értékek box (a bontás: `engine/harc/harc-reszletek.ts`)
  VeSzorzoInfoPopup.tsx    VÉ csökkentés szorzó/bázis infó popup
  EpTable.tsx              ÉP sebesülés tábla (S1-S4)
  RegeneracioSection.tsx   Regeneráció (élőholt, szörny) accordion az ÉP tábla alatt (minden karakternél, beállítás nélkül összecsukva); `karakter.lény_regeneráció` (az ÉP tábla „Kör eleje” gombja alkalmazza)
  EpDialogs.tsx            Seb/Gyógy dialógusok (explicit click handler)
  HarcFegyverTable.tsx     Fegyver harcértékek tábla (a fegyver-név oszlop kattintható → FegyverInfoPopup)
  FegyverInfoPopup.tsx     Fegyver infó overlay (harcértékek aktoronként elsődleges/másodlagos jelzéssel, extrák, anyag, Idea, harcmodor szint)
  fegyver-info-calc.ts     A FegyverInfoPopup pure adat-összeállítója (buildFegyverInfó)
  fegyver-osszegzes.ts     Az összecsukott fegyver-szekció egysoros összegzése
  HarcHeader.tsx / .css    KÉ, SFÉ, VÉ csökk, MP boxok
  ManoverErtekek.tsx       MA (képlet) és MP (választó) a fejlécben
  TeHistory.tsx            Támadó dobás előzmény (TÉ / SP / VÉ, legutóbbi 3)
  HarcFegyver.css / HarcPopups.css  A fegyver-szekció + fegyvertábla, ill. a fül popupjainak stílusa
  TamadoDobasPopup.tsx     Támadó dobás popup (manuális/auto k20, bónuszok; tiltás: `tiltók('té_dobás')`, Fárasztás: `támadódobás`)
  KeDobasPopup.tsx         Kezdeményezés (KÉ) dobás popup (E/H léptető, Harci helyzet kapszula; Harc fül KÉ box + ProbaHub 🎲)
  DobasPopup.ts            Dobás-előzmény FIFO segédek (`pushDobás`, `pushTéDobás`; max 3)
  PancelInfoPopup.tsx      SFÉ infó popup (páncél részletek)
  ManoverPicker.tsx        Manőver választó (mód + lista, 2 lépés)
  FegyverviszonyInfo.tsx   Villogó 💡 + popup a Fegyverviszony box label mellett (Beszorítva + Beszorítható fegyver: a kényszerített viszony szabálya)
  HarcFegyverSection.tsx   Fegyver/fogás szekció (Ügyesebb + Gyengébb kéz + Fogás + páncél/pajzs toggle) - Aktív ÉS Harc fül közös
  FegyverGombok.tsx        Fegyverfogás / Fegyverviszony / Páncél viselve gombok
  HarcFegyverfogas.tsx     Fegyverfogás picker (egyfegyveres/kétkezes/fegyver_pajzs/fegyver_hárító)
  UgyesebbKezSelect.tsx / GyengebbKezSelect.tsx / FegyverSelectField.tsx  Fegyver dropdown-ok + közös select-field
  SessionToggles.tsx       Session-toggle fortély gombok (Harci akrobatika: fok-függő fegyver v2 követelmény-tiltás + hint)
  HarcPopups.tsx           Harc fül popup-dispatcher (session-alapú popupok összefogása)
  DialogPortal.tsx         createPortal dialógus-wrapper (Seb/Gyógy dialógusokhoz)

tavharc/                   Távharc fül (CÉ/VÉ kalkulátor)
  TavharcScreen.tsx        Fő screen (szerkesztő + game mód)
  TavharcKalkulator.tsx    CÉ/VÉ kalkulátor fő panel (távolság/szorzó/fegyver → találati esély)
  TavharcFegyverLista.tsx  Távfegyver lista (kártyák összefogása)
  TavharcFegyverCard.tsx   Egy távfegyver kártya (CÉ bontás, támadás-label, Idea)
  TavharcKepzettsegekSection.tsx  Távolsági harcmodor képzettségek szekció
  TavharcReszletek.tsx     Részletes értékek (CM +/- , bontás)
  TavharcLoveskiteres.tsx  Lövéskitérés panel (opció-picker)
  TavharcGameSelector.tsx  Játék módú fegyver/virtuális fegyver választó
  CelzoDobas.tsx           Az aktív távfegyver Célzó dobása; Harcképtelennél tiltás-infó, felülbírálható
  CelzoDobasPopup.tsx      Célzó dobás popup (CÉ + k20, Előny/Hátrány)
  SzorzoPicker.tsx         Szorzó-összetevő picker (mozgás/méret/észlelhetőség/szél)
  TavolsagPicker.tsx       Távolság (méter) picker (hold-repeat)
  TavharcPopups.tsx        Távharc fül popup-dispatcher
  types.ts                 Távharc fül prop/state típusok
  (a számolás: engine/tavharc/ - tavharc-calc.ts CÉ/harckeret/szorzó/VÉ/újratöltés/táv-SP, mesterfegyver-calc.ts,
   loveskiteres-calc.ts; 2026-12-04 a sim miatt költözött az engine-be)

tulajdonsagok/             Tulajdonságok + Képzettségek fül
  TulajdonsagokScreen.tsx  Fő screen (név, faj, kor, tulajdonságok, képzettségek)
  TulajdonsagokHeader.tsx  Fejléc (név, faj, kor, előtörténet trigger)
  TulajdonsagCell.tsx      Egy tulajdonság cella (érték +/- , próba trigger Játék módban)
  TulajdonsagokPopups.tsx  Tulajdonságok fül popup-dispatcher (TSz/próba/grid pickerek)
  KepzettsegCsoport.tsx    Képzettség csoport (csukható, game/edit mód)
  KepzettsegRow.tsx        Képzettség sor (szint +/- , limit jelzés, ▾ accordion → KepzettsegDetails)
  KepzettsegPickerOverlay.tsx  Képzettség picker overlay popup (név + md link + ▾ accordion → KepzettsegDetails)
  PrimerKpBox.tsx          Primer KP bontás doboz (fül alja)
  primerKpCalc.ts          Primer KP bontás kalkuláció (calcPrimerKp, KpDetail)
  ElotortenetOverlay.tsx   Előtörténet overlay (becenév, név, kor, vallás, biográfiai mezők)
  KorPicker.tsx            Kor +/- picker overlay
  VallasPickerOverlay.tsx  Vallás választó overlay
  helpers.ts               Tul/Képz fül segédek (csoportosítás, felvehető képzettségek, `képzettségBeszúrva`)
  types.ts                 Tul/Képz fül prop/slot típusok

proba/                     Próba-popupok (Tulajdonságok fül + Próba-hub; fület nem importálhat)
  ProbaHub.tsx / .css      Lebegő próba-hub (képzettség, tulajdonság, KÉ)
  ProbaDispatcher.tsx      A kiválasztott próba popupjának indítása
  TulajdonsagProbaPopup.tsx  Tulajdonságpróba dobás popup (Játék mód, k6)
  KepzettsegProbaPopup.tsx   Képzettségpróba dobás popup (Játék mód, k10)
  KepzettsegProbaPickers.tsx Képzettségpróba alpickerei (kiterjesztés, helyzetfüggő módosítók, infó)
  ProbaReszek.tsx          Próba popupok közös UI-részei (fejléc, célszám, E/H blokk, Összetett chip + picker, érzék-sor, dobás-szekció)
  useKepzettsegProba.ts    A Képzettségpróba popup választásai + a belőlük számolt állapot
  useProbaValasztas.ts     Érzék-választás és szituációs E/H sorok (mindkét próba)
  useProbaDobas.ts         Dobás-állapot (sima / összetett, automatikus / kézi)
  proba.css                A próba-popupok stílusa

fortelyok/                 Fortélyok fül
  FortelyokScreen.tsx      Fő screen (csoportok, felvétel, fok kezelés)
  FortelyPickerOverlay.tsx Fortély picker overlay popup (név + md link + ▾ accordion → FortelyDetails)
  NewFortelySelect.tsx     "+ Új fortély" gomb (picker overlay trigger)
  FortelyRow.tsx           Fortély sor (pöttyök, követelmény jelzés)
  FortelyCsoport.tsx       Fortély csoport (csukható, ingyenes-keret jelzés)
  FortelyPopups.tsx        Fortélyok fül popup-dispatcher (felvétel wizard, fok, törlés)
  useFortelyActions.ts     Fortély felvétel/törlés/fok akció-logika (picker, kiérdemelt, Mesterfegyver→fegyver auto)
  helpers.ts               Fortély segédek (nyelv-pont keret/túllépés, ingyenes-slot)
  types.ts                 Fortélyok fül prop/slot típusok

harcertekek/               Harcértékek fül (HM, fegyver, páncél, pajzs)
  HarcertekekScreen.tsx    Fő screen
  HarcertekekHmSection.tsx HM (TÉ/VÉ) szekció - felvett HM elosztása, aszimmetria-limit
  HarcertekekHarciKepzettsegekSection.tsx  Harci képzettségek (szerkeszthető harcmodor szintek)
  HarcertekekFegyverekSection.tsx  Fegyver kártyák
  HarcertekekFegyverChip.tsx  Fegyverkártya statisztika-sora (TÉ / VÉ / SP, Sebesség / Ár)
  fegyver-ar-calc.ts       Fegyver példány ár-szorzó (ár_alap × anyag × idea; §43.2 - a webapp csak a hangolható tengelyeket teszi az ár_alap-ra, fixed fegyver=null)
  HarcertekekPancelSection.tsx     Páncél mezők
  HarcertekekPancelPopup.tsx       Páncél szerkesztő popup (struktúra/alapanyag/kidolgozottság/tagok/idea)
  HarcertekekPajzsSection.tsx      Pajzs szekció (méret, pajzshasználat)
  HarcertekekPopups.tsx    Harcértékek fül popup-dispatcher
  hooks/                   Harcértékek fül-lokális hookok
    usePopupState.ts       A fül popupja (egyszerre egy) + visszatérés a szerkesztés menübe
  karakter-modositok.ts    Karakter-módosító függvények (fegyver módosítás / törlés, Mesterfegyver-fok, pajzs beakadás)
  undo-cimke.ts            Visszavonás-címke: mi változott a fegyver / páncél / pajzs szerkesztőben

common/                    Közös UI-elemek (több fül használja; fület nem importálhat - ESLint)
  common.css               A common/ elemek stílusai
  FokPottyok.tsx           Fortély fok lila pöttyökben, koppintható (MF, Merevvértviselet, Pajzshasználat; Harcértékek + Távharc kártyák)
  FokPickerPopup.tsx       Fok / szint választó gombsor popup
  GridPickerPopup.tsx      Számrács egy érték választására (képzettség szint, tulajdonság, TSz)
  PantheonLista.tsx        Istenek pantheononként (Vallás, Szakrális altípus)
  FortelyFelvetel.tsx      Felvétel wizard (többszörös, kiérdemelt)
  HarcmodorLista.tsx       Harcmodor-képzettség lista (felvettek + felvétel select) - Harcértékek + Távharc közös
  HarciKepzettsegSzintPopup.tsx  Harcmodor-képzettség szint popup (Harcértékek + Távharc; mégse → a 0 szintű felvétel visszavonása)
  Ikon.tsx                 Az app ikonjai (egyetlen hely, ami az ikonkészletet importálja)
  SzinKor.tsx              Színes kör: a Tulajdonságok / Fortélyok / Hátterek színkódja
  OverlayPortal.tsx        createPortal overlay-wrapper
  PickerComponents.tsx     Közös picker elemek (FokRadios, ColumnPicker)
  TextInputPopup.tsx       Közös szöveg-input popup (becenév, név, prompt)

dobas/                     Dobás-popup készlet (Támadó / Sebzés / CÉ / Manőver popupok közös elemei; fület nem importálhat)
  dobas.css                A dobás-popupok stílusai (Támadó / Sebzés / Célzó / VÉ csökkentés)
  manover-dobas.css        A Manőver popup stílusai
  DobasReszek.tsx          A k20 popupok kerete: fejléc, E/H blokk, Dobás gombok
  K20Reszek.tsx            k20 dobás-popupok közös részei (KÉ / Támadó / Célzó / Sebzés / Manőver): `K20Eredmény`, `useEHSzint`, `MegjegyzesLista`, `DobasKeplet`, `BonuszLista`, `BontasNyil`, `k20BontásSzöveg`, `kéziDobás`
  ElonyLepteto.tsx         Előny/Hátrány léptető (− érték +) - Támadó / Célzó dobás, Manőver Végrehajtás
  ForrasLista.tsx          E/H források listája a léptető alatt (badge: Előny/Hátrány/Enyhít) + kézi felülírás jelzés (vissza a forrásokra)
  ExtrakInfo.tsx           "Extrák" gomb (kard „+" jellel; fejléc-ikonként mindig, szöveges gombként aktív extránál pulzál) + popup: extrák listája előjel szerint színezve, státusz-jelzéssel, az inaktívak alul összecsukva, az ablak dobásába számítók kapcsolhatók (Támadó, Sebzés, Célzó: a sebző fegyveré; Manőver: a kézben lévő tárgyaké, forrással, kapcsoló nélkül)
  CelPajzsSav.tsx          `useCélPajzs`: „Ellenfél pajzsa” sáv + pajzs elleni TÉ bónusz (Támadó dobás, Manőver Végrehajtás / Megakasztás)
  KeziBonuszBtn.tsx        „Statikus bónuszok" gomb + popup: fegyver-extrák bónusza forrással + kézi (KÉ / Támadó / CÉ / Manőver dobás)
  SpBonuszBtn.tsx          SP bónusz gomb: automatikus lista (fegyver-extrákkal) + kézi skála (Sebzés)
  EllenfelPancelSav.tsx    Ellenfél páncélosztálya (Sebzés popup)
  SzitPicker.tsx           Helyzetfüggő módosító táblák választója (Manőver + próba popup)
  LekerulGomb.tsx          Támadás / manőver után lekerülő helyzetek és státuszok levétele egy gombbal
  SkalaSav.tsx             Szegmentált értékválasztó sáv (kézi bónuszok)
  SzituaciosEHLista.tsx    KM-függő státusz Előny/Hátrány sorok, koppintással számítanak bele
  ManoverDobasPopup.tsx    Manőver dobás popup (követelmény 0. lépés Normál/Erős, fázis lépegetés, Siker/Kudarc, helyzetfüggő módosítók, MP+TÉ popup, passzív „Ellenem" kapszula)
  useManoverFolyamat.ts    A manőver popup folyamata: választások, fázis-eredmények, MP, végeredmény (szabály: `engine/harc/manover/`)
  ManoverFazisTorzs.tsx    Az aktív fázis törzse (mi történik + a saját érték, ami számít)
  ManoverAlPopupok.tsx     A manőver popup kis ablakai (helyzetfüggő, Ellenem, megszakítás, TÉ-bontás)
  ManoverDobasReszek.tsx   A manőver popup al-komponensei (dobó-sor, követelmény-lépés, fázis-chipek, MP-lépés, végeredmény)
  ManoverFazisReszek.tsx   A manőver popup fázis-elemei (fejléc VÉ/TÉ chip, fázis-fejléc: érték + pipa / TÉ chip, Helyzet / MP kapszulák, Ellenpróba párbaj-sor)
  ManualDicePicker.tsx     Manuális kockadobás érték választó
  SebzesPopup.tsx          Sebzésdobás popup (SP bontás, mód-választó, kötelező "Ellenfél páncél" választó → sebzésjelleg×páncél mátrix + cél_páncél SP-delta, másodlagos passzív info-label, újradobás)
  TaktikaHelyzetChipek.tsx Taktika / Harci helyzet gyors-chipek (Támadó + Célzó dobás popup)
  TiltvaInfoPopup.tsx      Tiltás-indok infó popup (Nem támadhatsz: `letilt té_dobás` / `cé_dobás`; Harcképtelen: TÉ / aktív Manőver / CÉ dobás helyett, a tiltó forrásokkal; „Felülbírál" gomb)
  VeCsokkentesPopup.tsx    VÉ csökkentés popup (fegyverviszony választó + taktika / harci helyzet hatások, k20P; a Roham/Öngyilkos roham ×2 szorzó forrás-taktikája kiírva a gombon és a bontásban)

picker/                    Taktika- / helyzet-választók (Aktív fül + dobás-popupok; fület nem importálhat)
  picker.css               A pickerek stílusai
  HelyzetPickerPopup.tsx   Harci helyzet választó popup (Aktív fül + Támadó / CÉ dobás; felvétel: engine `helyzetFelvéve`; csoporton belül id szerint rendez)
  TaktikaHelyzetPicker.tsx A dobás-popupok Taktika / Harci helyzet al-popupja (TaktikaPickerPopup vagy HelyzetPickerPopup)
  ListaPicker.tsx          Általános lista-választó overlay (natív <select> helyett: Faj, Anyanyelv, fegyverválasztók) + `FelvevőGomb` ("+ Új ..." gomb → lista: távfegyver, harcmodor, arkánum, misztikus fortély)
  LenyithatoPicker.tsx     Választó-lista lenyitható részletekkel (Fortély, Képzettség)
  PickerOverlay.tsx        Közös picker overlay-keret (fejléc, bezárás, lista)
  TaktikaFokPicker.tsx     Fokozatos taktika fok-választó
  TaktikaPickerList.tsx    Taktika választó lista (pinned + többi)
  TaktikaPickerPopup.tsx   Taktika választó popup (lista + fok-választó; Aktív fül + dobás-popupok)

misztikus/                 Misztikus fül (Aura, Tradíció, Arkánumok)
  MisztikusScreen.tsx      Fő screen
  AuraPanel.tsx            Aura értékek (Mágiaellenállás, Mágia akarata kattintható kártya)
  TradicioSection.tsx      Tradíció szekció (SectionRow alapú)
  ArkanumokSection.tsx     Arkánumok szekció
  FajMiszteriumSection.tsx Faj misztérium képzettség szekció
  OsiNyelvSection.tsx      Ősi nyelv szekció
  MisztikusFortelyokSection.tsx  Misztikus fortélyok szekció (legalul)
  SectionRow.tsx           Közös misztikus sor-renderelő (szint +/- , accordion)
  MisztikusRow.tsx         Misztikus képzettség sor
  MisztikusPopups.tsx      Popup dispatcher (tradíció, szint, fok, felvétel, mágia akarata)
  useMisztikusPopups.ts    Popup state hook (tradíció/altípus picker állapotkezelés)
  types.ts                 Misztikus fül prop/section típusok
  popups/MagiaAkarataPopup.tsx  Mágia akarata 4-füles referencia popup
  popups/AltipusPickerPopup.tsx  Tradíció altípus/Pantheon picker popup
  popups/TradicioPickerPopup.tsx  Tradíció lista picker popup
  popups/SzintPickerPopup.tsx    Szint választó popup
  popups/TextPromptPopup.tsx     Szöveg-input popup

hatterek/                  Hátterek fül (szövegfelhő)
  HatterekScreen.tsx       Fő screen (leíró + karma)
  TagCloud.tsx             Leíró háttér tag-felhő (hozzáad/töröl)
  KarmaCloud.tsx           Karma háttér tag-felhő
  FreeTextPopup.tsx        Szabad szöveges háttér-bevitel popup (SpecPicker alapú)
  types.ts                 Hátterek fül mező-típusok

overlays/                  Globális overlay-ek (menü, mentés, slot, undo, stb.)
  AppOverlays.tsx-ben összefogva (components/AppOverlays.tsx)
  OverlayScreenOverlay.tsx Verziók/Napló/Jegyzetek összevont overlay (FelszerelesSection + NaploTab + jegyzetek + próba)
  SzilankPickerOverlay.tsx Szilánk pont (0-3) + gyors-elérési hub (Szabályrendszer link, próba táblák)
  SlotListOverlay.tsx      Karakterek hub (slot lista → SlotList.tsx)
  SlotDeleteOverlay.tsx    Slot törlés megerősítő
  SlotLimitOverlay.tsx     Slot/NJK limit elérve figyelmeztetés
  SaveOptionsPopup.tsx     Mentés/Exportálás popup (link, fájl, share, QR)
  SaveFileOverlay.tsx      Fájl kész (📤 Megosztás / 💾 Letöltés)
  SharePopupOverlay.tsx    Megosztás link popup
  ImportOptionsPopup.tsx   Import popup (fájl, vágólap, QR képből)
  ImportConfirmOverlay.tsx Import ütközés megerősítő (felülírás/új példány)
  ToltoGomb.tsx            Gomb betöltés-jelzővel, amíg a natív fájl-ablak nyílik
  QrCodePopup.tsx          QR kód generálás + PNG mentés (uqr lib)
  BackupRestoreOverlay.tsx Backup visszaállítás overlay (össz- + NJK limit)
  CheckpointRestoreOverlay.tsx  Karakter verzió visszaállítás megerősítő
  NewCharConfirmOverlay.tsx  Új karakter megerősítő
  TestConfirmOverlay.tsx   Teszt karakter betöltés megerősítő
  LoadErrorOverlay.tsx     Betöltési hiba overlay
  UndoOverlay.tsx          Undo lépés-lista overlay
  ToastOverlay.tsx         Toast üzenet (success/error, auto-dismiss)
  FullscreenHintOverlay.tsx  iOS főképernyőhöz-adás hint
```

## Data Sources (`data/sources/`)

| Fájl | Tartalom | Generált JSON |
|------|----------|--------------|
| `konstansok.yaml` | Központi konstansok (harcértékek, arányok, limitek; `tulajdonság_kategóriák` → derivált `tulajdonság_sorrend`) | `konstansok.json` |
| `fortelyok/{harci,tavharc,altalanos,erzekek,szabad,kiemelt,misztikus}/*.yaml` | Fortély definíciók (stabil `id` + `név`) | `fortelyok.json` |
| `kepzettsegek/{primer,szekunder}/*.yaml` | Képzettség definíciók (stabil `id` + `név`) | `kepzettsegek.json` |
| `fajok/*.yaml` | Faj hátterek | `fajok.json`, `faj_tulajdonsag_keretek.json`, `faj_fortelyok.json` (faj → {fortély: max_fok}, `faj` követelmény) |
| `taktikak.yaml` | Harci taktikák | `taktikak.json` |
| `harci_helyzetek.yaml` | Harci helyzetek | `harci_helyzetek.json` |
| `manoverek.yaml` | Manőverek | `manoverek.json` |
| `statuszok.yaml` | Státuszok | `statuszok.json` |
| `hatasok.yaml` | Hatás mechanikák | - (csak validáció, az app nem tölti be) |
| `esemenyek.yaml` | Célpontok/események | `esemenyek.json` |
| `hatterek.yaml` | Leíró + Karma hátterek | `hatterek.json` |
| `nyelvek.yaml` | Választható nyelvek, sorrendben (`név`, `kategória`) | `nyelvek.json` |
| `tradiciok.yaml` | Mágikus és szakrális tradíciók az altípusaikkal | `tradiciok.json` |
| `tavharc_szorzok.yaml` | Távharc VÉ-szorzók: 5 csoport (md/072_02) | `tavharc_szorzok.json` |
| `szituaciok.yaml` | md/150 szituációk gépi kivonata (próba-ágak, nehézség-tábla, ellenpróba, dobásmódosítók; gate: `gen/szituaciok.py` az md-vel) + képzettség / fortély kapcsolatok (`kapcsolódik`: `képzettség:<id>[/<elem>]` / `fortély:<id>`) | → `szituaciok.json` (sim `szituáció` lépés), `kepzettsegek.json` (`kapcsolódó_szituációk`, `kapcsolódó_szituációk_elem`), `fortelyok.json` (`kapcsolódó_szituációk`) |
| `fegyverek/fegyverek.yaml` (+ `fegyverek_fixed.json`) | Fegyver v2 definíciók (módok[], fegyverhossz, sebzésjelleg) | `fegyverek_v2.json` |
| `fegyverek/sebzesjelleg_pancel_matrix.yaml` | Sebzésjelleg × páncélosztály SP-delta mátrix | `sebzesjelleg_pancel_matrix.json` |
| `fegyverek/extrak.yaml` | Fegyver-extrák (pl. `cél_páncél` SP-hatások; kötelező `előjel`: pozitív / negatív / semleges, a tulajdonosra nézve - az md/068_01_03 szekciói) | `fegyver_extrak.json` |

Md-ből generált táblák (forrásuk az md; GitHub Action írja): `kepzettseg_kp.json` (`code/process_kp_igeny.py`), `harcmodor_kepzettsegek_bonuszok.json` (`code/process_harcmodor_kepzettseg_bonuszok.py`).

Adatból generált md: `md/030_07_kepzettsegproba_hatranyok.md` listái (`statuszok.yaml` + `konstansok.yaml` `felszerelés.hátrány_sáv`; `data/gen/proba_hatranyok.py`, a `generate_tables.py` része; egyezés-gate: `test_gates.py`).

**`fegyverek/` almappa** (`extrak.yaml`, `fegyverek.yaml`, `konstansok.yaml`, `sebzesjelleg_pancel_matrix.yaml` + séma/`fegyverek_fixed.json`) - a Fegyvergenerátor v2 forrásai. A `fegyverek/konstansok.yaml` a modell-táblák mellett a generátor-scriptek szabály-konstansait is hordozza (a `modell.py` tölti be): `extra_származtatás` (paraméter → extra szabály-tábla, md/068_10 „Paraméterből származó extrák"), `harcszimulátor` (belharcos extra, referencia fegyver, kategória → harcmodor, taktika-listák), `taktikai_ai` (bekötött manőverek helyzet-hatása/iránya, belharc-küszöb). A `fegyverek.yaml` opcionális `extrak_kivétel` mezője a származtatott extrák közül zár ki (pl. Rapír, Tőr, kígyó: nincs Precíz támadás pontosabb). A `fegyverek_v2.json` + `sebzesjelleg_pancel_matrix.json` + `fegyver_extrak.json` a `generate_tables.py` build-gate-be van kötve (`data/gen/fegyverek_v2.py`), a webapp runtime ezeket olvassa. A séma-validáció a `fegyverek.schema.yaml` / `extrak.schema.yaml`-hoz mér, a naming-lint hatóköre kiterjed az almappára. (A migrációs napló: `STUDY.fegyvergenerator_v2` a wikiben.)

## Spec dokumentáció (`data/docs/`)

| Fájl | Tartalom | Mikor olvasd |
|------|----------|-------------|
| `AGENTS.md` | AI irányelvek, build, konvenciók | Mindig (rövid) |
| `MAP.md` | Kódtérkép (ez a fájl) | Navigációhoz |
| `DEVSTATE.md` | Állapot, adatmodell összefoglaló; backlog-mutatók (a backlog: wiki NEXT / LATER / feature.teszt) | Státusz áttekintéshez |
| `engine_spec.md` | Kalkulációs formulák (§0-§48; belépő: §0) | Engine logika módosításkor |
| `gui_spec.md` | UI viselkedés, screen-ek, stílusok | UI módosításkor |
| `sim_spec.md` | Headless sim interfész: forgatókönyv, lépések, napló, CLI, golden naplók | Headless teszt, teszter AI futtatás, sim bővítés |
| `SIM_START.md` | Headless sim belépő AI agenteknek: csatornaválasztás (MCP / CLI), 1 perces kipróbálható példa, feladat → kézikönyv-fejezet térkép, aranyszabályok | Agent első olvasmánya a simhez |
| `sim_agent_manual.md` | Headless sim kézikönyv AI agenteknek: parancsok, lépés-példák, `auto` + `kulso` protokoll, csapatgenerálás, MCP eszközök, webapp-kapcsolat | Teszter AI / agent indítása |
| `sim_user_manual.md` | Headless sim felhasználói kézikönyv (embernek): MCP bekötés, feature-ök, prompt-minták (próba, ellenpróba, szituáció, párbaj, csapatharc, Monte Carlo, regresszió) | Tesztelés AI agenttel |
| `harcszimulacio.spec.md` | A Python balansz-eszközök önhordó harcrendszer spec-je, a szabályokban az engine_spec a mérvadó (statblokk, körfeloldás, VÉ könyvelés, taktika/helyzet/státusz táblák, ambiguitás-regiszter, önteszt) | Szabály-hangolás, tesztharc, balance vizsgálat |

## Refaktor naplók (`web/karakter/refactorlog/`)

| Fájl | Tartalom | Mikor olvasd |
|------|----------|-------------|
| `ÉÉÉÉ-HH-NN.md` | Egy nagy refaktor: fázisok, döntések, csapdák, újrahasznosítható detektáló scriptek | Refaktor, halott kód keresés, data layer átalakítás ELŐTT |
| `2026-12-27.md` | Második teljes webapp-refaktor: kivételek és konstansok az adatrétegbe, sim / manőver modulokra bontva, popup-uniók, inline style tiltása, tesztek egyenkénti átnézése | Nagyobb szerkezeti módosítás ELŐTT |
| `2026-11-06.md` | A teljes webapp-refaktor (0-9. fázis, 2026-11-06 - 11-07): rétegek, lookup, effekt-gyűjtő, popup-állapot, CSS, Python gate-tesztek - döntések, kihagyások indokkal, csapdák, mérleg | Nagyobb szerkezeti módosítás ELŐTT |

## Engine Spec szekciók (gyorshivatkozás)

A § szám stabil azonosító (nem sorrend); téma szerinti tartalomjegyzék: `engine_spec.md` eleje.

| § | Téma | Kulcs fájlok |
|---|------|-------------|
| 1-2 | KP, Tulajdonság pontok | `rules.json`, `App.tsx` |
| 3 | ÉP | `rules.json` |
| 4 | KÉ | `rules.json`, `harc-computed.ts` |
| 5-6 | TÉ, VÉ | `fegyver-calc.ts`, `rules.json` |
| 7 | CÉ | `engine/tavharc/tavharc-calc.ts` |
| 8 | SP | `fegyver-calc.ts` |
| 9 | Harckeret/támadások | `fegyver-calc.ts`, `rules.json` |
| 10-11 | Páncél SFÉ/MGT | `pancel-calc.ts`, `rules.json` |
| 12 | Merevvért TÉ büntetés | `rules.json` |
| 13 | Pajzs | `pancel-calc.ts` |
| 14 | Manőver Pont | `rules.json` |
| 15 | Felszerelés (keret/terhelés → próba-Hátrány) | `felszereles.ts`, `konstansok.yaml` |
| 16 | Fortély módosítók | `fortely-mods.ts`, `alapeset.ts` |
| 17 | Távharc | `engine/tavharc/tavharc-calc.ts` |
| 18 | HM/CM limitek | `rules.json` |
| 19 | Képzettség limitek | `rules.json` |
| 20 | Faj hátterek | `fajok/*.yaml` |
| 21 | Taktikák, Helyzetek, Manőverek | `aktiv/`, `taktika-calc.ts` |
| 22 | Státuszok, Hatások | `statuszok.yaml`, `AktivStatuszok.tsx` |
| 24 | Kalkulált feltételek | `harc-computed.ts` |
| 26 | Kétkezes harc | `ketkezes.ts` |
| 27 | Fegyverfogás | `HarcFegyverfogas.tsx`, `pancel-calc.ts` |
| 29 | Undo | `useKarakterState.ts`, `useUndo.ts` |
| 30-31 | Local Storage, Multi-karakter | `useKarakterState.ts`, `useAutoSave.ts` |
| 31b | Karakter verziók (checkpoint) | `checkpoint-utils.ts`, `CheckpointSection.tsx` |
| 34 | Aura | `MisztikusScreen.tsx` |
| 38 | Lovas harc | `harci_helyzetek.yaml`, `taktikak.yaml` |
| 40 | URL Export | `url-share.ts` |
| 41 | Reactive Engine | `reactive.ts`, `reactive-parse.ts`, `rules.json` |
| 42 | Egységes effekt-modell | `effekt.ts`, `fegyver-effekt.ts`, `extrak-effekt.ts`, `konstansok.yaml` → `effekt_módok` |
| 43 | Fegyver/páncél ár-modell | `fegyver-ar-calc.ts`, `rules.json` (páncél), `konstansok.yaml` → ár-szorzók |
| 44-45 | Harc-feloldás, ÉP rubrikák | `harc/talalat.ts`, `harc/ep-logic.ts`, `sim/harc/` |
| 47 | Manőver feloldás | `harc/manover/`, `sim/manover.ts` |
