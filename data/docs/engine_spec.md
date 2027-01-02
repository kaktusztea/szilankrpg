# Engine Spec - Szilánk RPG Karakteralkotó kalkulációk

Ez a dokumentum leírja a motor (webapp + headless sim) minden olyan mechanikáját, ami nem fejezhető ki a data layerben
(yaml / `rules.json`): meta-kóddal, hogy a motor a kód olvasása nélkül újraírható legyen. Minden formulánál megadjuk az
inputokat (honnan jönnek), a képletet / algoritmust és az outputot. Belépő: [§0 Motor-áttekintés](#0-motor-áttekintés).

## Tartalom (téma szerint)

A § szám a szekció stabil azonosítója (kód- és doksi-hivatkozásokban), NEM sorrend - új szekció a végére kerül.

### Motor (újrafelhasználható szabály-mechanika)

- **Karakteralkotás**: [§1 KP (Karakteralkotó Pontok)](#1-kp-karakteralkotó-pontok) · [§2 Tulajdonság pontok](#2-tulajdonság-pontok) · [§3 Életerő Pont (ÉP)](#3-életerő-pont-ép) · [§18 HM / CM limitek](#18-hm--cm-limitek) · [§19 Képzettség limitek](#19-képzettség-limitek) · [§20 Faj háttér és tulajdonság keretek](#20-faj-háttér-és-tulajdonság-keretek)
- **Fortélyok**: [§16 Fortély módosítók alkalmazása](#16-fortély-módosítók-alkalmazása) · [§24 Kalkulált feltételek (fortély módosítókban)](#24-kalkulált-feltételek-fortély-módosítókban) · [§25 Fortély követelmények](#25-fortély-követelmények) · [§35b Fortély schema mezők](#35b-fortély-schema-mezők)
- **Harcértékek (közelharc)**: [§4 Kezdeményező Érték (KÉ)](#4-kezdeményező-érték-ké) · [§5 Támadó Érték (TÉ) - fegyverenként](#5-támadó-érték-té---fegyverenként) · [§6 Védő Érték (VÉ) - fegyverenként](#6-védő-érték-vé---fegyverenként) · [§8 Sebzés Pont (SP) - fegyverenként](#8-sebzés-pont-sp---fegyverenként) · [§9 Harckeret (támadások száma) - fegyverenként](#9-harckeret-támadások-száma---fegyverenként) · [§23 Több támadás TÉ levonás](#23-több-támadás-té-levonás) · [§26 Kétkezes harc](#26-kétkezes-harc) · [§27 Fegyverfogás](#27-fegyverfogás) · [§36 Harci képzettségek - Harcértékek fül](#36-harci-képzettségek---harcértékek-fül) · [§14 Manőver Alap / Manőver Pont](#14-manőver-alap--manőver-pont)
- **Páncél, pajzs, felszerelés**: [§10 Páncél SFÉ](#10-páncél-sfé) · [§11 Páncél MGT](#11-páncél-mgt) · [§12 Merevvért TÉ büntetés](#12-merevvért-té-büntetés) · [§13 Pajzs bónuszok és büntetések](#13-pajzs-bónuszok-és-büntetések) · [§15 Felszerelés (próba-Hátrány)](#15-felszerelés-próba-hátrány) · [§43 Fegyver és páncél ár-modell](#43-fegyver-és-páncél-ár-modell)
- **Távharc**: [§7 Célzó Érték (CÉ) - fegyverenként](#7-célzó-érték-cé---fegyverenként) · [§17 Távharc kalkulátor (CÉ + VÉ)](#17-távharc-kalkulátor-cé--vé)
- **Próbák**: [§37 Próbadobások és Célszámok](#37-próbadobások-és-célszámok)
- **Harci helyzetek, taktikák, státuszok, effektek**: [§21 Aktív fül - Taktikák, Manőverek, Helyzetek](#21-aktív-fül---taktikák-manőverek-helyzetek) · [§22 Státuszok és Hatások](#22-státuszok-és-hatások) · [§33 Sérült státusz automatika](#33-sérült-státusz-automatika) · [§38 Lovas harc rendszer](#38-lovas-harc-rendszer) · [§42 Egységes effekt-modell (implementálva; kis maradék: 42.6)](#42-egységes-effekt-modell-implementálva-kis-maradék-426)
- **Misztikum**: [§34 Aura](#34-aura)
- **Harc-feloldás (két fél között)**: [§44 Harc-feloldás két fél között (headless sim)](#44-harc-feloldás-két-fél-között-headless-sim) · [§45 ÉP rubrika-könyvelés, haldoklás](#45-ép-rubrika-könyvelés-haldoklás) · [§46 Aktuális harcértékek (pipeline)](#46-aktuális-harcértékek-pipeline) · [§47 Manőver feloldás (fázis-algoritmus)](#47-manőver-feloldás-fázis-algoritmus)
- **Motor-mag**: [§0 Motor-áttekintés](#0-motor-áttekintés) · [§41 Reactive Engine implementáció](#41-reactive-engine-implementáció) · [§48 Kocka-primitívek (harc és próba közös)](#48-kocka-primitívek-harc-és-próba-közös)

### Webapp-réteg (UI, adatkezelés - nem a motor része)

- **Fülek**: [§35 Misztikus fül - webapp](#35-misztikus-fül---webapp)
- **Alkalmazás, adatkezelés**: [§29 Undo Stack](#29-undo-stack) · [§30 Local Storage Cache](#30-local-storage-cache) · [§30b Karakter Schema verziókezelés](#30b-karakter-schema-verziókezelés) · [§31 Multi-karakter mentés](#31-multi-karakter-mentés) · [§31b Karakter verziók (checkpoint)](#31b-karakter-verziók-checkpoint) · [§32 Screen hibahatár (ScreenErrorBoundary)](#32-screen-hibahatár-screenerrorboundary) · [§40 Karakter URL Export (megosztás)](#40-karakter-url-export-megosztás)

### Tervek (nem implementált)

- [§28 Harc alakzatban (TERV - NEM IMPLEMENTÁLT)](#28-harc-alakzatban-terv---nem-implementált) · [§39 Méreggenerátor (TERV - NEM IMPLEMENTÁLT)](#39-méreggenerátor-terv---nem-implementált)

## §0 Motor-áttekintés

Belépő a motor újrafelhasználásához: mi adat, mi állapot, és milyen sorrendben áll össze egy érték. A részletek a hivatkozott §-okban.

### 0.1 Rétegek

```
md/ (szabálykönyv, éles)                  - a szabály forrása; a gépi kivonat ehhez igazodik
data/sources/*.yaml + data/schemas/*.yaml - kanonikus ADAT (fegyverek, fortélyok, taktikák, helyzetek, státuszok,
                                            hatások, manőverek, szituációk, konstansok, ...)
data/gen/*.py (+ gate-ek)                 - yaml → data/tables/*.json, validálás (séma, hivatkozás, md-egyezés)
data/rules.json                           - reactive KÉPLETEK (§41): karakterből számolt alapértékek (ÉP, KÉ, TÉ_alap, ...)
engine/ (TS, pure)                        - minden, ami nem fejezhető ki adatként: ez a dokumentum írja le (meta-kód)
webapp (components/, hooks/) | sim/       - két hívó ugyanarra a motorra: egy-karakteres lap / több-szereplős headless harc
```

A motor által betöltött táblák egy listában: `engine/game-data-fajlok.ts` (a böngésző és a Node-betöltő is ezt olvassa).
Generált JSON-t nem kézzel javítunk: a yaml-ban / md-ben cserélünk, majd regenerálunk.

### 0.2 Állapot

```
Karakter (tartós, mentett): tsz, tulajdonságok, HM_TÉ / HM_VÉ, CM, képzettségek, fortélyok, hátterek, fegyverek,
                            távfegyverek, páncél, pajzs, felszerelés, (lény_regeneráció)          - §1-§20, §31
Session (harci pillanatkép, a karakter része): aktív fegyver-id-k (jobb / bal / táv), fegyverfogás,
                            aktív_páncél, aktív_taktikák (fokkal), aktív_helyzetek, aktív_státuszok
                            (+ auto_státuszok), aktív_manőver, sebzések (rubrikák), vé_csökkenés, manőver_pont_használt,
                            pajzs_bénítás, foglyul_ejtett_fegyver                                  - §22.6, §42.4, §44-§47
Világ (csak sim): harcosok (karakter-másolat + oldal + halott / stabilizált), kör, kezdeményezési sor, folyó manőver,
                            körönkénti nyilvántartások (támadók, VÉ-veszteség, Roham-csere)        - sim_spec
```

Minden motor-függvény pure: (adat, karakter, session) → érték, illetve (állapot, lépés, kocka) → új állapot. A kockát a hívó
adja (§48), így a sim determinisztikusan visszajátszható.

### 0.3 Kiértékelési lánc (egy harcérték)

```
1. reactive alap          rules.json képletek a karakterből (§41)              pl. TÉ_alap, VÉ_alap, ÉP, KÉ
2. fegyverenkénti érték   + fegyver-járulék, harcmodor-bónusz, Mesterfegyver, Idea, páncél / pajzs, kétkezes, fogás
                          (§5-§14, §26, §27)
3. effektek               fortély (§16, §24), taktika (§21.1), harci helyzet (§21.2), státusz (§22), fegyver-extra (§42.8)
                          egységes effekt-alakban, feltétellel szűrve (§42.1, §42.4), a MÓD szerinti precedenciával:
                          override → flat + scaled → szorzó → min / max limit → előny / hátrány → letilt (§42.3)
4. harci állapot          sebesülés-levonás, aktív fegyver-kontextus, VÉ-csökkenés, több-támadás levonás (§46)
5. dobás                  érték + kocka (E/H szint a 3. lépés kocka-hatásaiból, §48) vs célszám / ellenfél értéke
6. feloldás               találat, VÉ-könyvelés, sebzés, rubrikák, státusz-automatika (§44, §45, §33); manőver (§47);
                          próba / ellenpróba / szituáció (§37)
```

Próbánál ugyanez rövidebben: tulajdonság / képzettség szint + kiterjesztés / helyzetfüggő módosítók (§37) + E/H (státusz,
felszerelés, fortély, §22, §33.1) → próba-dobás.

### 0.4 Szekció-sablon (új vagy átírt mechanikához)

~~~
### §N Cím
Forrás: md/...                 (szabálykönyv)
Adat:   <yaml / json kulcsok>   (amit a data layer ad - NEM másolva; legfeljebb jelölt példa-sor)
```
input:  ...
lépések / formula (meta-kód: sorrend, szélső esetek, clamp, kerekítés)
output: ...
```
Nem gépesített: ... (KM-döntés)
Implementáció: `fájl.ts → függvény` (egy sor; a kód-hivatkozás kiegészítés, nem a leírás helyettesítője)
~~~

Mérce: a mechanika a specből a kód olvasása nélkül újraírható legyen. Adat-táblát nem másolunk be (elavul); ha a kód
egy szabályt egy UI-komponensben vagy hookban tart, a spec ezt `shortcut`-ként jelöli.

---
## §1 KP (Karakteralkotó Pontok)

### 1.1 Összes KP

```
input:  karakter.tsz, karakter.tulajdonságok.intelligencia
source: konstansok.yaml → kp.perszint
formula: KP = tsz x (kp.perszint + intelligencia)
output: összes_kp
```

### 1.2 Szekunder KP

```
input:  karakter.tsz, karakter.tulajdonságok.emlékezet
source: konstansok.yaml → kp.szekunder_perszint
formula: szekunder_KP = tsz x (kp.szekunder_perszint + emlékezet)
output: összes_szekunder_kp
```

### 1.3 Elköltött KP

```
input:  karakter.képzettségek[].szint, karakter.fortélyok[].fok, karakter.HM_TÉ, karakter.HM_VÉ, karakter.CM
source: tables/kepzettseg_kp.json, schemas/kepzettseg.yaml (primer flag),
        fortelyok.json → kp_perfok, konstansok.yaml → kp.hm, kp.cm

formula:
  kp_képzettségek = SUM( lookup(képzettség.szint → kepzettseg_kp.json) )
  kp_fortélyok    = SUM( fortély.fok x kp_perfok(fortély) )
                    // kivéve: kiérdemelt fortélyok (kiérdemelt=true → 0 KP, nem számít primer költésbe sem)
                    // kivéve: szabad fortélyok ingyenes kerete (első TSz db → 0 KP; az egyedi fortély is szabad)
                    // kivéve: ingyenes_perszint > 0 fortélyok (Kultúrkör, Helyismeret → 0 KP, kp_perfok: 0)
                    //         KP-ért NEM vehetők: a kvóta (floor((TSz+1) / ingyenes_perszint)) feletti
                    //         nem-kiérdemelt példány szabályhűség-hiba (keretHibák); kiérdemelt NEM foglalja a kvótát
                    // szabad fortélyok keret feletti KP: szekunder KP-ból fizetendő (nem primer)
  kp_hm           = (HM_TÉ + HM_VÉ) x kp.hm
  kp_cm           = CM x kp.cm
  elköltött_kp    = kp_képzettségek + kp_fortélyok + kp_hm + kp_cm

  maradék_kp = (összes_kp + fortély_bónusz_kp + összes_szekunder_kp) - elköltött_kp

output: elköltött_kp, maradék_kp
validate:
  primer_limit = összes_kp + fortély_bónusz_kp                         // primer célra CSAK ebből költhető
  primer_költés = SUM( primer képzettségek KP-ja )
                + SUM( primer fortélyok fok x kp_perfok )
                + kp_hm + kp_cm
  maradék_kp ≥ 0
  primer_költés ≤ primer_limit                               // primer költés nem lépi túl

note: Primer képzettség: a képzettség `id`-je szerint (kepzettsegek.json `primer` flag; a harcmodor és a távolsági harcmodor mindig primer),
      az `elem` (pl. Tradíció altípusa) nem számít.

UI kijelzés (KP sáv, szerkesztő módban):
  Bal fél:  "Maradt KP: {maradék_kp}"           // piros háttér ha < 0
  Jobb fél: "Primer keret: {primer_limit - primer_költés}"  // piros háttér ha < 0
```

### 1.4 Speciális KP bónusz

```
input:  karakter.fortélyok[] (kiemelt, KP-adó fortélyok, negatív kp_perfok-kal)
source: fortelyok.json (fortély kp_perfok mező)

formula:
  // TELJESEN ADATVEZÉRELT: a KP-t ADÓ fortélyok azok, amelyeknek kp_perfok < 0 (negatív).
  // A bónusz nagysága magából a fortély-adatból jön, NEM hardcode névlistából és NEM külön konstansból.
  kp_bónusz_fortélyok = [ f IN karakter.fortélyok WHERE kp_perfok(f.név) < 0 AND NOT f.kiérdemelt ]
  // kiérdemelt = később (nem karakteralkotáskor) kapott: az md szerint NEM jár érte KP bónusz
  fortély_bónusz_kp = SUM( f.fok x ABS(kp_perfok(f.név)) )  FOR f IN kp_bónusz_fortélyok

output: fortély_bónusz_kp (primer célra is fordítható, hozzáadódik az összes_kp-hoz)
note: Negatív kp_perfok-ú (KP-adó) kiemelt fortélyok: Analfabéta (-6), Süketség (-12),
      Vakság (-18), Apró méretű lény (-18), Családos (-6), Tartós sérültség (-6, maxfok 3 → fokonként +6).
      MIND a karakter.fortélyok[] tömbből, a kp_bónusz_fortélyok aggregátumon át számol
      (a Tartós sérültség is: a fortély foka adja a fok×6 bónuszt). ÚJ ilyen fortély felvételekor
      a fortély_bónusz_kp automatikusan számol vele - nincs kód/spec módosítás.
      KIVEZETVE (holtkód-tisztítás, l. refactorlog 2026-10-02):
        - a konstansok.kp_bónusz blokk (redundáns volt a fortély |kp_perfok|-kal);
        - a karakter.fortélyok_speciális mező (a tartós_sérülés_fok-ra sosem volt UI-setter,
          a Tartós sérültség KP-ja mindig a fortélyok[] ágon jött).
impl: keret/kp-calc.ts → a 'kp_bónusz_fortélyok' tömb (perFok < 0, nem kiérdemelt),
      rules.json → fortély_bónusz_kp = sum(kp_bónusz_fortélyok, bónusz_kp).
```

---

## §2 Tulajdonság pontok

```
input:  karakter.tulajdonságok (mind a 8), karakter.tsz
source: konstansok.yaml → tulajdonság_pontok, arányok.tulajdonság_pont_alap

formula:
  keret = tulajdonság_pont_alap + FLOOR(tsz x tulajdonság_pont_tsz_bónusz)
  elköltött = SUM( lookup(tulajdonság_érték → tulajdonság_pontok) )  // mind a 8-ra
  maradék = keret - elköltött

output: tulajdonság_pont_keret, elköltött_tulajdonság_pont, maradék_tulajdonság_pont
note: 6 (26 pont) és 7 (33 pont) értékek csak faji/mágikus módosítóval érhetőek el
note: Tapasztalati szint tartomány: [arányok.min_tsz, arányok.max_tsz] = [3, 21].
      A kalandozás a 3. szinten kezdődik (1-2. szint = előtörténet). Forrás: konstansok.yaml → arányok.min_tsz / arányok.max_tsz.
```

---

## §3 Életerő Pont (ÉP)

```
input:  karakter.tulajdonságok.edzettség
formula: ÉP = ép.alap + (edzettség x ép.edzettség_szorzó)   // konstansok.ép
output: ÉP
```

### 3.1 Sebesülés kategóriák (S1–S4 határok)

```
input:  ÉP
formula:
  S1_max = ÉP x sebesülés_küszöb_arány.S1   // konstansok: 0.25 / 0.5 / 0.75
  S2_max = ÉP x sebesülés_küszöb_arány.S2
  S3_max = ÉP x sebesülés_küszöb_arány.S3
  S4_max = ÉP        // triviális: maga az ÉP, NINCS rá külön reactive szabály

output: [S1_max, S2_max, S3_max]   // + S4_max = ÉP (nem számított szabály)
note: JK-nál ÉP mindig 4-gyel osztható. NJK-nál maradék balról jobbra osztandó.
      TÉ levonások → konstansok.yaml → sebesülés_kategória_levonás
      Reactive: rules.json CSAK S1_max, S2_max, S3_max szabályt tartalmaz. Az S4 felső határa = ÉP,
      ezért nincs külön szabály. A Sérült fok automatika (§33) oszlopMéret = ÉP/4 alapon dolgozik.
      Rubrika-könyvelés, haldoklás: §45. A sebesülés-kategória TÉ-levonás képlete (Fájdalomtűrés-enyhítéssel): §46.1.
```

---

## §4 Kezdeményező Érték (KÉ)

```
input:  karakter.tulajdonságok.gyorsaság, karakter.tulajdonságok.intelligencia, karakter.tsz
source: konstansok.yaml → harcérték_alap.KÉ

formula:
  KÉ_alap = harcérték_alap.KÉ + gyorsaság + intelligencia + tsz
     + fortély_módosítók(cél="KÉ", feltétel="")

output: KÉ_alap
note: A rules.json KÉ képlete NEM tartalmazza a fortély módosítókat (körkörös függőség miatt).
      A harc-computed.ts utólag adja hozzá: computed.KÉ + taktikaMods.KÉ + fortelyMods.KÉ.
      A fortelyMods tartalmazza az alapeset (0.fok) módosítókat is (evaluateAlapesetek → flat mód, aktív feltétel).
```

---

## §5 Támadó Érték (TÉ) - fegyverenként

```
note: Fegyver = EGY rekord a fegyverek_v2.json-ban, `módok[]` listával (aktoronként egy mód; a
      másfélkezes fegyvernél aktoronként egy "másfélkezes · 1 kézzel" mód is). A karakter példányban
      1 fegyver példány, a Harc fülön a módok jelennek meg. Az 1 kezes szabály (TÉ-2/VÉ-2, Átütés 0,
      Erőlimit max 2) a v2 mód-értékekbe beépítve (generátor: konstansok.yaml → egykezes_forgatás).
      Ha a másik kézben tényleg van valami (pajzs, hárító, 2. fegyver a fogás szerint), a másfélkezes fegyvernek CSAK
      az "1 kézzel" módjai élnek (fegyver-helpers.ts → fogásSzerint; kétkezes harc: calcKétkezesHarc → egykézzelForgatva).
      Hátason (Lovas / Léglovas harc, helyzet `egy_kéz: true`) a másfélkezes szintén egy kézzel számol; a kétkezes értéke marad, de tiltott (§42.4 tiltás-keret).
      Kéz (1) státusznál (`csak_egyfegyveres_fogás`) a másfélkezes ugyanígy, és a kétkezes fegyver is egy kézzel számol: a generátor külön
      `egykezes_módok` listája (TÉ-4/VÉ-4, Átütés 0, Erőlimit 0; md/068_01_07). A Garott kézzel írt, nincs egykezes értéke: két ép kéz a használati követelménye.
      A per-fegyver kalkuláció minden módra külön fut (fegyver-calc.ts → calcFegyverResults).

      Fegyver kategória → harcmodor képzettség mapping:
        source: konstansok.yaml → fegyver_kategória_harcmodor
```

```
input:  karakter.tulajdonságok.erő, karakter.tulajdonságok.ügyesség,
        karakter.tulajdonságok.gyorsaság,
        karakter.HM_TÉ,
        harcmodor_szint (a fegyver kategóriájához tartozó harcmodor),
        fegyver.TÉ (választott fegyver),
        mesterfegyver_fok (adott fegyverre)
source: konstansok.yaml → harcérték_alap.TÉ, mesterfegyver_bónuszok
        tables/harcmodor_kepzettsegek_bonuszok.json

formula:  // ismételve minden egyes fegyverre
  TÉ_alap = harcérték_alap.TÉ + erő + ügyesség + gyorsaság + HM_TÉ
  TÉ_harcmodor = lookup(harcmodor_szint → harcmodor_kepzettsegek_bonuszok.json).TÉ
  TÉ_fegyver = fegyver.TÉ
  TÉ_mesterfegyver = lookup(mesterfegyver_fok → mesterfegyver_bónuszok).TÉ
  TÉ_fortély = SUM( fortély_módosítók(cél="TÉ", feltétel="") )
              + SUM( alapeset_módosítók(cél="TÉ", aktív feltétel) )   // §16.1, pl. Lovas harc 0.fok: -9

  TÉ_idea = ideaDelta(példány.idea, fegyver.idea_default).TÉ   // §5.1; default példány → 0

  TÉ = TÉ_alap + TÉ_harcmodor + TÉ_fegyver + TÉ_mesterfegyver + TÉ_fortély - merevvért_TÉ_büntetés (§12) + TÉ_idea

output: TÉ (per fegyver, per mód)
impl: rules.json → fegyver_TÉ; a rules.json-on KÍVÜL: a TÉ_idea-t a calcFegyverResults adja hozzá utólag,
      a §42.3 alap-csere (alapOverride) a `fegyver_mód_TÉ` inputot cseréli (engine/harc/fegyver-calc.ts)
```

### 5.1 Fegyver Idea (Modell 2)

```
source: tables/fegyver_idea_tabla.json (Idea szint → TÉ/VÉ/SP; generátor-forrás: fegyverek/konstansok.yaml → idea)
formula:
  ideaDelta(példány_idea, idea_default) = IDEA[példány_idea] - IDEA[idea_default]   // TÉ, VÉ, SP külön; távfegyver CÉ = TÉ oszlop
note: A v2 harcértékek a fegyver idea_default-ját (gyári példány) MÁR tartalmazzák; a felvett példány
      idea_default-ról indul, és csak az ettől való eltérés hat (sérülés lefelé, áldás felfelé).
impl: engine/utils.ts → ideaDelta(); bekötve: calcFegyverResults (§5-§8), ketkezes.ts (§26.8),
      távharc CÉ (§17).
```

---

## §6 Védő Érték (VÉ) - fegyverenként

```
input:  karakter.tulajdonságok.gyorsaság, karakter.tulajdonságok.ügyesség,
        karakter.HM_VÉ,
        harcmodor_szint (a fegyver kategóriájához tartozó harcmodor),
        fegyver.VÉ,
        mesterfegyver_fok (adott fegyverre)
source: konstansok.yaml → harcérték_alap.VÉ, mesterfegyver_bónuszok
        tables/harcmodor_kepzettsegek_bonuszok.json

formula:  // ismételve minden egyes fegyverre
  VÉ_alap = harcérték_alap.VÉ + gyorsaság + ügyesség + HM_VÉ
  VÉ_harcmodor = lookup(harcmodor_szint → harcmodor_kepzettsegek_bonuszok.json).VÉ
  VÉ_fegyver = fegyver.VÉ
  VÉ_mesterfegyver = lookup(mesterfegyver_fok → mesterfegyver_bónuszok).VÉ
  VÉ_fortély = SUM( fortély_módosítók(cél="VÉ", feltétel="") )
              + SUM( alapeset_módosítók(cél="VÉ", aktív feltétel) )   // §16.1, pl. Lovas harc 0.fok: -9

  VÉ_idea = ideaDelta(példány.idea, fegyver.idea_default).VÉ

  VÉ = VÉ_alap + VÉ_harcmodor + VÉ_fegyver + VÉ_mesterfegyver + VÉ_fortély + VÉ_idea

output: VÉ (per fegyver, per mód)
impl: rules.json → fegyver_VÉ; VÉ_idea és alap-csere a rules.json-on kívül, mint a §5-ben
note: A végső VÉ-hez hozzáadódik a pajzs VÉ bónusz (lásd §13) "fegyver_pajzs" fegyverfogásnál.
      Pajzs VÉ: a pajzs saját VÉ-je a Pajzshasználat fok szerint (pajzsVédelem), lásd §13.
      Alap VÉ: kis 3, közepes 10, nagy 16; Pajzshasználat nélkül a fele (1 / 5 / 8).
      A Teljes harcértékek táblázatban a VÉ = fegyver VÉ + pajzs VÉ (ha aktív).
```

---

## §7 Célzó Érték (CÉ) - fegyverenként

```
input:  karakter.tulajdonságok.önuralom,
        karakter.CM,
        táv_harcmodor_szint (a távfegyver kategóriájához tartozó),
        távfegyver.CÉ,
        mesterfegyver_fok (adott fegyverre)
source: konstansok.yaml → harcérték_alap.CÉ, mesterfegyver_bónuszok
        tables/harcmodor_kepzettsegek_bonuszok.json

formula:
  CÉ_alap = harcérték_alap.CÉ + önuralom + CM
  CÉ_harcmodor = lookup(táv_harcmodor_szint → harcmodor_kepzettsegek_bonuszok.json).CÉ
  CÉ_fegyver = távfegyver.CÉ
  CÉ_mesterfegyver = lookup(mesterfegyver_fok → mesterfegyver_bónuszok).CÉ
  CÉ_fortély = SUM( fortély_módosítók(cél="CÉ", feltétel="") )

  CÉ = CÉ_alap + CÉ_harcmodor + CÉ_fegyver + CÉ_mesterfegyver + CÉ_fortély

output: CÉ (per távfegyver)
note: Mágikus kategóriájú fegyverekre (Mágiatáv I–IV) eltérő formula - lásd §17.1.
      Távfegyver Idea: a per-fegyver karakter.távfegyverek[].idea delta a CÉ-be (§17).
```

---

## §8 Sebzés Pont (SP) - fegyverenként

```
input:  fegyver.SP, mesterfegyver_fok (adott fegyverre),
        karakter.tulajdonságok.erő, fegyver.erőbónusz_limit
source: konstansok.yaml → mesterfegyver_bónuszok

formula:  // ismételve minden egyes fegyverre
  erőbónusz = FLOOR( MIN(erő, fegyver.erőbónusz_limit) × (1 + fortelyMods.SP_erőbónusz_arány) )
              // limit=0 → nincs erőbónusz; 99 = korlátlan; az arány a `scaled` + `forrás: erőbónusz`
              // fortély-módosítókból (§16), pl. Taktikafókusz: Roham → ×2
  SP_mesterfegyver = lookup(mesterfegyver_fok → mesterfegyver_bónuszok).SP
  SP_fortély = SUM( fortély_módosítók(cél="SP", feltétel="") )

  SP_idea = ideaDelta(példány.idea, fegyver.idea_default).SP

  SP = fegyver.SP + erőbónusz + SP_mesterfegyver + SP_fortély + SP_idea

output: SP (per fegyver, per mód)
impl: rules.json → fegyver_SP; SP_idea, alap-csere és a fortély SP-override (fegyver-calc.ts → calcMódResult) a rules.json-on kívül, mint a §5-ben
note: fegyver.SP és fegyver.erőbónusz_limit a mód `SP` / `Erőlimit` mezője (§5 módok[]).
      A sebzésjelleg (zúzó / szúró / vágó-egyenes / vágó-íves) a mód `jelleg` mezője, nem számítás.
      SP override: ha egy fortély `mód: "override"` + `cél: "SP"` + `feltétel: "fegyver:X"` módosítót tartalmaz,
        az felülírja az adott fegyver alap SP-jét (pl. Természetes fegyver → puszta kéz SP override).
        Implementáció: `fegyver-calc.ts → calcFegyverResults()` - pre-loop SP felülírás a reactive rule input előtt.

Sebzésjelleg × ellenfél páncél SP-delta (dobásonként, NEM statikus fegyver-SP):
  A fenti SP a statikus, ellenfél-független érték. A tényleges sebzésnél (Sebzés popup, Játék mód)
  az aktív mód sebzésjellege (`jelleg`) és a választott ellenfél páncélosztály
  (csupasz/puha/bőr/lánc/merev) egy 2D mátrixból ad SP-deltát:
    forrás: `data/tables/sebzesjelleg_pancel_matrix.json` (source: sebzesjelleg_pancel_matrix.yaml)
  Ezen felül a `cél_páncél` extrák SP-hatású ága ad delta-t (pl. `panceltalant_jobban_sebez`
  +3 SP vérttelen célon), forrás: `data/tables/fegyver_extrak.json`.
  Az "Ellenfél páncél" választó a Sebzés popupban KÖTELEZŐ (l. gui_spec). A cél_páncél
  SFÉ-hatású ága (pl. Meneth) az egységes "Extrák" gombon át jelenik meg
  (aktív/inaktív/KM státusz + hatás-összefoglaló, numerikus SFÉ-alkalmazás nélkül - l. DEVSTATE §42).

Szabálykönyvi sebzés-mechanikák (md/064_02_07_sebzes.md):
  // Ezek a szabálykönyvben rögzített sebzés-kiegészítések. A statikus SP (fenti képlet) ezektől független.

  (a) Támadó dobás k20 → Sebzésdobás Előny:
        TÉ-dobás k20 értéke     Hatás a Sebzésdobásra
        1-15                    nincs extra
        16-19                   Előny+1
        20                      Előny+2
      A kimagasló Támadó dobás tehát a RÁKÖVETKEZŐ Sebzésdobásnak ad kocka-Előnyt.
      Engine-állapot: a `combat-roll-info.ts` jelenleg a helyzet/taktika/státusz/fortély eredetű
      Előny/Hátrányt gyűjti; a TÉ-dobás k20 → Sebzés Előny láncot a Sebzés popup kezeli manuális/auto
      k20 átvételekor (l. gui_spec Sebzés popup).

  (b) Sebzés bónuszok:
        Többszörös találat: +5 túldobás (a TÉ túllépi a VÉ-t ennyivel) → +3 SP
        Roham: +5 SP

  (c) Fegyver Erő-követelmény (md/064_02_06): ha a karakter Ereje < Min Erő, Hátrány-1 a Támadó (TÉ) dobásra.
      A fegyver `használat_követelmény` listájának `tulajdonság` sora; a json_export írja a tényleges súlyból
      (fegyverek/konstansok.yaml: nehéz → Erő 2, súlyos → Erő 3; hatás: `erő_hiány_hatás`).
      Pajzs (md/064_02_10, fegyverek_fixed.json): Közepes → Erő 1; Nagy → Erő 2 - ha a pajzs az aktív fegyver.
      Impl: combat-roll-info.ts → collectDobásInfo (használatHiány, minden `té_dobás` célú hatás).
```

---

## §9 Harckeret (támadások száma) - fegyverenként

```
input:  fegyver.sebesség, harcmodor_szint (a fegyver kategóriájához tartozó),
        karakter.tulajdonságok.gyorsaság, páncél_MGT (§11; a Felszerelés NEM MGT, l. §15),
        fortély módosítók (cél: "harckeret")
source: rules.json (fegyver_harckeret, fegyver_támadások)

formula (egyfegyveres):
  harckeret = harcmodor_szint + gyorsaság - páncél_MGT + fortelyMods['harckeret']
  harckeret = MAX(0, harckeret)

  plusz_támadások = FLOOR(harckeret / fegyver.sebesség)
  össz_támadás = 1 + plusz_támadások

fortelyMods['harckeret'] összegzése (§16):
  Harckeret növelés fortély: +1/+2/+3 (mindig aktív)
  Kétkezes harc fortély: +2/+3/+4 (feltétel: fegyverfogás:kétkezes → egyfegyveresnél NEM számít)
  Kétkezesség fortély: +1 (feltétel: fegyverfogás:kétkezes → egyfegyveresnél NEM számít)

formula (kétkezes harc):
  harckeret = harcmodor_szint + gyorsaság + fortelyMods['harckeret'] + kh_alap - fegyverlevonás
  kh_alap = konstansok.kétkezes_harc_bónuszok[0].harckeret (+1) HA nincs Kétkezes harc fortély, egyébként 0
  fegyverlevonás = FLOOR(sum_fegyverhossz / kétkezes_harc_harckeret_levonás_osztó)
  Részletek: §26.5

output: össz_támadás (támadások száma / kör)
note: Ha össz_támadás >= 2, minden támadásra TÉ:-3 levonás jár (az elsőre is).
impl: páncél_MGT a reactive engine `páncél_MGT` szabályából jön.
      A `fegyver_harckeret` reactive rule használja inputként (egyfegyveres).
      Kétkezes harc: saját kalkuláció (`engine/ketkezes.ts`, §26).
      Harc fül Tám cella: kattintásra info popup (fegyver név, sebesség, harckeret).
      Moduláris harc kalkuláció:
        - `engine/harc/fegyver-calc.ts` - buildFegyverRows, calcFegyverResults
        - `engine/harc/taktika-calc.ts` - calcTaktikaMods
        - `engine/harc/pancel-calc.ts` - buildPancelLookups, calcFogás, calcFtEnyhítés
        - `engine/harc/harc-computed.ts` - `calcHarcComputed` (pure): context build + evaluate + feltétel dispatch
        - `engine/harc/harc-reszletek.ts` - harcRészletek: a fejléc értékeinek bontása (a `harcFejlécÉrtékek` eredményéből, nem külön számítás)
        - `engine/fortely-mods.ts` - calcFortelyMods (önálló engine modul)
```

---

## §10 Páncél SFÉ

```
input:  páncél.alap (struktúra), páncél.fémalapanyag, páncél.idea, páncél.rongálódás
source: konstansok.yaml → páncél_struktúrák, páncél_fémalapanyagok

formula:
  struktúra = lookup(páncél.alap → páncél_struktúrák)
  alapanyag = lookup(páncél.fémalapanyag → páncél_fémalapanyagok)  // üres ha nem fém

  sfé_fizikai = if(páncél_van, struktúra.sfé_fizikai + alapanyag.sfé_bónusz + páncél.idea - páncél.rongálódás, 0)
  sfé_energia = if(páncél_van, struktúra.sfé_energia + alapanyag.sfé_bónusz + páncél.idea - páncél.rongálódás, 0)
  // páncél_van = páncél.alap nem üres. Nélküle a „- nincs -" struktúra mellett megmaradt rongálódás / sisak / végtag
  // szivárgott az SFÉ-be / MGT-be (2026-11-06 bug: Harc fül SFÉ -3/-3).

output: sfé_fizikai, sfé_energia

reactive rules.json:
  sfé_fizikai: if(páncél_van, páncél_struktúra_sfé_fizikai + páncél_alapanyag_sfé_bónusz + páncél_idea - páncél_rongálódás, 0)
  sfé_energia: if(páncél_van, páncél_struktúra_sfé_energia + páncél_alapanyag_sfé_bónusz + páncél_idea - páncél_rongálódás, 0)

impl: A struktúra és alapanyag értékek string-keyed lookup szabályokból jönnek (rules.json).
      A harc-computed.ts (+ pancel-calc.ts → buildPancelLookups) a karakter adatokból építi a context-et + lookup táblákat.
      Ha nincs struktúra kiválasztva → minden 0 (SFÉ / MGT / lefedettség / ár: `if(páncél_van, …, 0)`), és a Harc fül
      „Páncél viselve" chipje Nem + letiltva (a `useFegyverInvalidation` az `aktív_páncél`-t false-ra állítja).
      Végleges SFÉ a Harc fülön (harc-computed.ts): (session.aktív_páncél ? computed.sfé : 0) + fortelyMods['SFÉ']
      A fortély SFÉ (pl. Természetes páncél) mindig aktív, független a páncél viseléstől.
```

---

## §11 Páncél MGT

```
input:  páncél.alap, páncél.fémalapanyag, páncél.kidolgozottság,
        páncél.végtagvédettség, páncél.sisak, páncél.méret_illeszkedés,
        karakter.tulajdonságok.erő
source: konstansok.yaml → páncél_struktúrák, páncél_fémalapanyagok, páncél_csatolt_tag_mgt

formula:
  struktúra = lookup(páncél.alap → páncél_struktúrák)
  alapanyag_mgt = lookup(páncél.fémalapanyag → páncél_fémalapanyagok).mgt  // 0 ha nem fém

  // csatolt tagok MGT meghatározása (struktúra típus alapján)
  if struktúra.merev:
    tag_mgt_per_db = páncél_csatolt_tag_mgt.merevvért_fém[kidolgozottság]
  elif struktúra.fém:
    tag_mgt_per_db = páncél_csatolt_tag_mgt.hajlékonyvért_fém[kidolgozottság]
  else:
    tag_mgt_per_db = páncél_csatolt_tag_mgt.hajlékonyvért_nem_fém[kidolgozottság]

  csatolt_db = végtagvédettség + (1 if sisak else 0)
  csatolt_mgt = csatolt_db x tag_mgt_per_db
  lefedettség = védett.torzó + végtagvédettség x védett.végtagok + (sisak ? védett.sisak : 0)   // %; páncél nélkül 0
      // védett = konstansok.páncél_védett_terület (rules.json: páncél_lefedettség)

  méret_mgt = { "passzol": 0, "nem passzol": 3, "borzalmas": 6 }[méret_illeszkedés]

  MGT = struktúra.mgt + alapanyag_mgt + csatolt_mgt + méret_mgt - erő
  MGT = MAX(0, CEIL(MGT))  // felkerekítve (a csatolt tag-MGT tört lehet), nem lehet negatív

output: MGT

reactive rules.json:
  páncél_MGT: if(páncél_van, max(0, ceil(struktúra_mgt + alapanyag_mgt + csatolt_db * if(merev, lookup(merev_tábla,...), if(fém, lookup(fém_tábla,...), lookup(nemfém_tábla,...))) + méret_mgt - erő)), 0)

impl: A raw inputok (struktúra_mgt, alapanyag_mgt, csatolt_db, méret_mgt, merev, fém) lookup szabályokból jönnek.
      A feltételes lookup (kidolgozottság → tag_mgt_per_db) a rules.json-ban van nested if() + lookup() + StringContext-tel.
      A 3 csatolt_mgt tábla (merev/fém/nemfém) ArrayContext-ben.
```

---

## §12 Merevvért TÉ büntetés

```
input:  MGT (§11 outputja, ha merev páncél), merevvértviselet fortély fok
source: konstansok.yaml → merevvértviselet_bónuszok

formula:
  if struktúra.merev:
    TÉ_büntetés_nyers = MGT
    csökkentés = lookup(merevvértviselet_fok → merevvértviselet_bónuszok).TÉ_büntetés_csökkentés
    TÉ_büntetés = MAX(0, TÉ_büntetés_nyers - csökkentés)
  else:
    TÉ_büntetés = 0

output: merevvért_TÉ_büntetés (levonandó a végső TÉ-ből)

reactive rules.json:
  merevvért_TÉ_büntetés: if(páncél_merev, max(0, páncél_MGT - merevvért_TÉ_büntetés_csökkentés), 0)

impl: páncél_merev (0/1) és merevvért_TÉ_büntetés_csökkentés lookup szabályokból jönnek (struktúrák tábla + merevvért_tábla).
```

---

## §13 Pajzs bónuszok és büntetések

```
input:  karakter.pajzs.méret (kis/közepes/nagy/""),
        session.fegyverfogás (fegyver_pajzs mód),
        fortélyok: Pajzshasználat fok (0-3),
        session.aktív_helyzetek (Belharci helyzet → méret-degradáció)
source: fegyverek_v2.json → a pajzs VÉ-je és `használat_követelmény`-e (forrás: fegyverek_fixed.json),
        pajzshasznalat.yaml → VÉ módosító `alcél: felszerelés:pajzs` (3. fok: +2),
        harci_helyzetek.yaml → pajzs_max_méret (Belharci helyzet: "kis")

formula (pancel-calc.ts → pajzsVédelem, hívja: calcFogás és a Harcértékek fül pajzs kártyája):
  hasPajzs = fegyverfogás == "fegyver_pajzs" ÉS pajzs.méret ≠ ""
  if NOT hasPajzs: → VÉ_pajzs = 0, TÉ_büntetés_pajzs = 0

  // Belharc degradáció (§13.2): aktív helyzet `pajzs_max_méret`-e a felső határ (Belharci helyzet: "kis")
  pajzs = fegyver(MIN(pajzs.méret, az aktív helyzetek pajzs_max_méret értékei))   // számítóPajzsméret

  hiány = a pajzs nem teljesülő használati követelményeinek hatásai (használatHiány)
          // fokonként egy követelmény: kis 1, közepes 2, nagy 3 fok; mindegyik hiánya TÉ -3, az 1. foké VÉ ×0.5 is
  VÉ_pajzs = MAX(0, FLOOR((pajzs.VÉ + fok_bónusz - rongálás - bénítás) × hiány.VÉ_szorzó))   // §42.3 precedencia
  TÉ_büntetés_pajzs = Σ hiány.TÉ

output: VÉ_pajzs (fogásResult lila sorban), TÉ_büntetés_pajzs (fogásResult lila sorban)
note: A TÉ_büntetés_pajzs 0-ra csökkent VÉ_pajzs mellett is jár.
      Pajzs csak fegyver_pajzs fegyverfogásban használható (nem kétkezes, nem hárító).
      Eredmény (rongálás / bénítás nélkül):
        kis:     fok0 {VÉ 1, TÉ -3}  fok1 {3, 0}   fok2 {3, 0}   fok3 {VÉ 5, TÉ 0}
        közepes: fok0 {VÉ 5, TÉ -6}  fok1 {10, -3} fok2 {10, 0}  fok3 {VÉ 12, TÉ 0}
        nagy:    fok0 {VÉ 8, TÉ -9}  fok1 {16, -6} fok2 {16, -3} fok3 {VÉ 18, TÉ 0}
```

### 13.1 Pajzs fegyverként (csak pajzs harc)

Ha a karakter kizárólag a pajzzsal harcol (fegyver nélkül):
- Aktív fül: Ügyesebb kéz = pajzs (idx: -2), Fegyverfogás: Egyfegyveres
- Fegyvertáblában a pajzs fegyver harcértékei jelennek meg (`fegyverek_v2.json`, kategória: "pajzs")
- Harcmodor: Közelharc (`konstansok.fegyver_kategória_harcmodor.pajzs: "Közelharc"`)

Bónuszok: a Pajzshasználat fortély `fegyver_kategória:pajzs` feltételes módosítói (§16):
- 1.fok: TÉ:+1, VÉ:+1, SP:+1
- 2.fok: TÉ:+2, VÉ:+2, SP:+2
- 3.fok: TÉ:+3, VÉ:+3, SP:+3

Data layer: `pajzshasznalat.yaml` módosítók (feltétel: `"fegyver_kategória:pajzs"`, mód: flat).
harc-computed.ts: `harciFeltételek` felveszi a kézben lévő fegyver `fegyver_kategória:<kategória>` kulcsát → fortély módosítók automatikusan aktiválódnak.
Pajzs adatok: a pajzs-entryk a `fegyverek_v2.json`-ban (kategória: "pajzs"); a fegyver melletti VÉ / TÉ levonás: §13. A csak-pajzs harcra a használati követelmény levonása nem hat. A régi v1 pajzs-pipeline (`pajzsok.json`) archiválva (`archive/data_fegyverek_v1/`).
Harcértékek fül: "pajzs" kategória kiszűrve a fegyver felvétel dropdown-ból.

### 13.2 Belharc pajzs degradáció

Belharci helyzetben a pajzs mérete a helyzet `pajzs_max_méret` értékére (harci_helyzetek.yaml: "kis") degradálódik, mielőtt a VÉ és a
levonások számolódnak. A szabály a mezőé, nem a helyzet nevéé: más helyzet is megkaphatja.
Testközelben a nagy/közepes pajzs használhatatlan, ezért belharcban minden pajzs legfeljebb Kis pajzsként
véd (VÉ:3; Pajzshasználat nélkül 1, 3.fok esetén 5). Kód: `pancel-calc.ts` → `számítóPajzsméret`, `pajzsVédelem`.

Szabály (md, KM-oldali kiegészítés a védekező ellenfélre): a Belharcba kerülés manőver Ellenpróbájának
nehézségét a védekező pajzsmérete növeli - Kis +2, Közepes +4, Nagy +6. Ezt az app nem automatizálja
(az ellenfél KM-oldali), csak a saját karakter pajzs-VÉ degradációja számítódik.

### 13.3 Pajzsrongáló / Pajzsbénító (md/068_01_03)

A `pajzsVédelem` a pajzs VÉ-jéből levonja (min 0; a képzetlen felezés ELŐTT):
- `karakter.pajzs.vé_levonás` (Pajzsrongáló, tartós: csak javíttatás szünteti meg, kézi mező);
- `session.pajzs_bénítás` (a beakadt fegyver extra id-ja, kihúzásig) → `pajzsBénítás(data, id)`: a levonás az extra `pajzs-VÉ`
  hatásából, a Blokkolt helyzet az `ellenfél_harci_helyzet:<id>` hatásból (`pajzsbénító_kisebb`: -3, Blokkolt - közepesen;
  `pajzsbénító_szálfegyver`: -5, Blokkolt - erősen).

Webapp: Harcértékek → Pajzs kártya "Rongálás" és "Beakadt fegyver" választó (kézi, a saját karakterre). A bénítás választása a
Blokkolt helyzetet is fel- / leveszi. Sim: `csapás` automatikus rongálás (Támadó k20 11-20: az extra `támadó_k20` feltételének `érték`-e, legalább ennyi), `lövés` `pajzsba`, `kihúzás` lépés.

---

## §14 Manőver Alap / Manőver Pont

```
input:  karakter.HM_TÉ, karakter.HM_VÉ

formula:
  manőver_alap = CEIL((HM_TÉ + HM_VÉ) / manőver.alap_hm_osztó)

output: manőver_alap
note: A felvett HM pontok tizede, felfelé kerekítve. Statikus (karakteralkotási időben
      számított) érték, harc közben nem változik. A Manőver Ellenpróba fázisában vesz részt
      (Manőver Alap + MP + k10 vs Nehézség + ellenfél Manőver Alap).
```

```
input:  közelharci harcmodor szintek (konstansok.fegyver_kategória_harcmodor values),
        karakter.tsz

formula:
  harcmodor_összeg = SUM(UNIQUE(konstansok.fegyver_kategória_harcmodor.values) → képzettség szintek)
  manőver_pont = CEIL(harcmodor_összeg / tsz) x manőver.pont_szorzó

output: manőver_pont
note: Értéke [0; 10] tartományban mozog. Egy harci jelenet alatt használható fel, VÉ regenerálódáskor visszatöltődik.
```

---

## §15 Felszerelés (próba-Hátrány)

```
Felszerelés keret = 2 + Erő

A cipelt közepes (-1) és nagy (-2) tárgyak, a Közepes/Nagy pajzs
és a Másfélkezes/Kétkezes (vagy nehéz/súlyos) fegyver csökkentik a keretet.
Ha a keret negatívba csúszik:
  -1 → Hátrány-1 a Fizikai Tulajdonság-/Képzettségpróbákra
  -2 → Hátrány-2
  -2 alatt → nem tud harcolni, a próbadobások automatikus kudarcok.
```

note:
  Szabálykönyv: md/010_03_06_felszereles.md.
  Pure logika: `engine/felszereles.ts` (`felszerelésMax`, `felszerelésTerhelés`,
  `felszerelésSorok`, `felszerelésHátrány`, `fizikaiTulajdonság`), konstans:
  `konstansok.yaml` → `felszerelés` (méret/súly/forgatás/pajzs/páncél pont-táblák,
  `páncél_lefedettség_min`, `hátrány_sáv`); a Fizikai Tulajdonságok: `konstansok.yaml` → `tulajdonság_kategóriák.fizikai`. A fegyver pontja
  VAGY-VAGY: `max(hossz_pont, súly_pont)`; a generátor számolja (`json_export.felszereles_pont`), a webapp a kész `fegyverek_v2.json` `felszerelés_pont`-ot olvassa (egyedi érték: Garott 0). A hatás a próba-EH ágba megy (§33.1), NEM a
  harckeretbe - a régi `felszerelés_mgt` → harckeret reactive út KIVEZETVE.
  Hol van: a fegyver / pajzs / páncél / kézi tárgy opcionális `hely` mezője (`nincs` / `külső`, hiányzik = nálad);
  a páncél viselve / nincs állapota a `session.aktív_páncél`. Csak a nálad lévő számít a terhelésbe, és csak az használható harcban (külső tárolóban = nincs nálad, a páncél sincs viselve). Írója: `helyBeállítva`. UI: Felszerelés accordion (Verziók/Napló
  overlay). A hosszútávú viselet akadályát külön az Akadály fejezet írja le
  (md/010_03_07_akadaly.md).

---

## §16 Fortély módosítók alkalmazása

```
input:  karakter.fortélyok[], data/sources/fortelyok/**/*.yaml
logic:
  FOR EACH karakter.fortélyok as kf:
    fortély_def = fortélyDef(data, kf.id)          // engine/lookup.ts (id szerinti index)
    aktív_fok = fortély_def.fokok[kf.fok]

    FOR EACH aktív_fok.módosítók as mod:
      if NOT feltételTeljesül(mod.feltétel): continue     // "" = mindig aktív
      if fortély_def.session_toggle ÉS mod.cél IN (TÉ, VÉ) ÉS NOT fortélyToggleAktív(session, kf.id): continue
      if mod.mód == "flat":
        mods[mod.cél] += mod.érték
      elif mod.mód == "scaled" ÉS mod.forrás == "erőbónusz" ÉS mod.cél == "SP":
        mods.SP_erőbónusz_arány += mod.arány          // a szorzás a fegyver_SP-ben (§8)
      elif mod.mód == "scaled":
        forrás_érték = karakter képzettség szintje (név == mod.forrás, kisbetűs)
        mods[mod.cél] += FLOOR(forrás_érték x mod.arány)
      // minden más mód (override, előny/hátrány, enyhít, szorzó, …) NEM itt kezelődik, l. lent

  + a 0.fok (Alapeset) flat módosítói (§16.1)

output: mods = { KÉ, TÉ, VÉ, SP, CÉ, harckeret, SFÉ, fegyverhossz, SP_erőbónusz_arány } (célokra összegzett bónuszok)
note: feltétel == "" → mindig aktív (karakterlap számolja).
      feltétel == "prefix:érték" → feltételesen aktív (UI toggle / automatikus).
      feltétel == [{forrás, operátor, érték}] → kalkulált feltétel (lásd §24).
      Prefixek (lásd konstansok.yaml → feltétel_prefixek):
        harci_helyzet, taktika, fegyver, fegyver_kategória, fegyverfogás, manőver, státusz, páncél,
        távfegyver_harcmodor (az aktív távfegyver harcmodora; csak a `sebesség` cél olvassa, §17.1)
      Módok (konstansok.yaml → effekt_módok, build-validált; teljes nyelvtan: §42):
        flat, szorzó, scaled, override, max_limit, min_limit, előny, hátrány, enyhít, letilt, szöveges
      Hol kezelődik:
        - "flat", "scaled": calcFortelyMods (fent)
        - "override": CSAK cél: "SP" + feltétel: "fegyver:X" → fegyver-calc.ts (§8 SP override)
        - "enyhít": Hatás pool-ban csökkenti a célra vonatkozó negatív hatás fokát (§22.7)
        - "előny" / "hátrány": kocka-reroll (combat-roll-info.ts - KÉ: `collectKéDobásInfo` → KeDobasPopup, próba-calc). Célok: sebzésdobás,
          ké_dobás, té_dobás, cé_dobás, képzettségpróba_dobás, tulajdonságpróba_dobás
        - "szorzó": vé_csökkentés / vé_veszteség (ve-csokkentes-calc.ts, §21)
        - "szöveges": csak megjelenítés
      Terminológia:
        - "Támadó dobás" (szabálykönyvben) = té_dobás + cé_dobás (mindkét célra hat).
          Ha egy helyzet "Hátrány-X Támadó dobásra" ír, a YAML-ben mindkét cél külön szerepel.
      Opcionális mezők:
        - "alcél": konkrét tulajdonság/képzettség neve (pl. "Edzettség", "Zárnyitás", "Látás")
        - "megjegyzés": emberi olvasásra (kontextuális info)
      Speciális feltétel esetek:
        - "fegyver:" (üres érték) → Mesterfegyver fortély: aktív ha az adott spec_elem fegyver van kiválasztva
        - "fegyver:puszta kéz" → csak puszta kéz harccal aktív
impl: A fokok tömbben a fok értéke NEM feltétlenül egyezik a tömb indexével.
      Sok fortélynál nincs fok:0 (alapeset), csak fok:1-től indul.
      A lookup tehát: fortély_def.fokok.find(f → f.fok == kf.fok), NEM fokok[kf.fok].
      Modul: `engine/fortely-mods.ts` → `calcFortelyMods()` (self-contained, engine-szintű).
        Input: karakter, session, gameData, aktívFeltételek Set, feltételTeljesül callback.
        Output: Record<string, number> (célokra összegzett bónuszok: KÉ, TÉ, VÉ, SP, CÉ, harckeret, SFÉ, fegyverhossz,
        + SP_erőbónusz_arány).
        Hívó: engine/harc/harc-computed.ts.
        Belsőleg meghívja: `evaluateAlapesetek()` (engine/alapeset.ts) a 0.fok módosítók beszámítására.
      Könyvtár struktúra: `fortelyok/{harci,tavharc,altalanos,erzekek,szabad,kiemelt,misztikus}/*.yaml`
      A `tavharc/` mappából jövők `alcsoport: "tavharc"` mezőt kapnak a JSON-ban (picker csoport: "🏹 Távharc").
      Scaled mód - `forrás` lehetséges értékei:
        - Képzettség név (kisbetű): pl. "akrobatika" → a karakter képzettség szintje
        - A forrás-értéket `floor(érték x arány)` adja a bónuszt.
        - `forrás: "erőbónusz"` (csak cél: SP): az erőbónusz fegyverfüggő (min(erő, mód Erőlimit)), ezért a
          calcFortelyMods csak az arányt gyűjti `mods.SP_erőbónusz_arány`-ba; a szorzást a fegyver_SP szabály
          végzi (§8). Pl. Taktikafókusz: Roham → Roham taktikánál "erőbónusz duplázódik" (arány 1).
      Követelmények logika (részletes tábla: §25):
        - A követelmények lista elemei ÉS kapcsolatban vannak (mindegyiknek teljesülnie kell).
        - A "név" mező HIVATKOZÁS (id, 2026-10-17): fortély-id, ill. képzettség-kulcs ("lexikum",
          "harcmodor/kardvívás"). Lista = VAGY kapcsolat (pl. ["harcmodor/közelharc", "harcmodor/kardvívás"]).
          Formátum: data/gen/hivatkozas.py; build-gate: generate_tables.validate_id_hivatkozasok.
        - Típusok: képzettség (szint ≥ érték), fortély (fok ≥ érték, többszörösnél bármelyik példány)
        - UI: nem teljesülő követelmény → piros jelzés (FortelyokScreen); pontos id/kulcs-egyezés, a felirat a feloldott név
      Karakter fortély / képzettség (séma v3, 2026-10-17):
        - kf = { id, elem, fok, kiérdemelt? }: id = fortély yaml `id`; elem = többszörösnél a választott példány
          (pl. "erv", "Kard, lovag"), egyedi fortélynál (id "egyedi") a neve; a spec-típus a definícióból jön.
        - kp = { id, elem, szint }: hivatkozási kulcs `<id>/<elem>` (harcmodor-elem = konstansok.harcmodorok,
          kisbetűs; Ősi nyelv / Tradíció: szabad szöveg) vagy `<id>`.
        - Lookup: id / kulcs alapján; megjelenítés: engine/azonosito.ts (fortélyNév, képzettségNév).
```

### 16.1 Alapeset (fok: 0) - IMPLEMENTÁLT

A fortély yaml `fokok[]` tartalmazhat `fok: 0` entry-t (Alapeset). Ez **akkor aktív, ha a karakter NEM rendelkezik az adott fortéllyal** (fok == 0 implicit). Ezzel a fortély hiányának mechanikus hatása is a data layer-ben tárolható.

#### Séma

A 0.fok ugyanolyan `fokok[]` elem, mint a többi; a feltétel MÓDOSÍTÓNKÉNT, a szokásos
`"prefix:érték"` stringként szerepel (§16, `konstansok.yaml → feltétel_prefixek`).
Lehet csak `hatástext` is (módosító nélkül) - ilyenkor emlékeztetőként mindig megjelenik.

```yaml
fokok:
  - fok: 0
    hatástext:
      - text: "Lovas harc fortély nélkül: TÉ:-9, VÉ:-9."
    módosítók:
      - cél: "TÉ"
        érték: -9
        mód: "flat"
        feltétel: "harci_helyzet:lovas_harc"
  - fok: 1
    ...
```

#### Kiértékelés logika

```
FOR EACH fortély_def in data.fortelySummaries:
  IF a karakter NEM vette fel a fortélyt:
    fok0 = fortély_def.fokok.find(f → f.fok == 0)
    IF fok0 nincs, VAGY se hatástext, se módosító: skip
    IF nincs módosító: → aktív (csak hatástext)
    ELSE:
      aktív_módosítók = fok0.módosítók WHERE
        feltétel == ""                                  → aktív
        aktívFeltételek megadva → aktívFeltételek.has(feltétel)
        egyébként              → utils.evaluateFeltétel(feltétel, session, karakter)
      IF aktív_módosítók nem üres: → aktív
  aktív → hatástext a Hatás poolba; a FLAT módosítók a calcFortelyMods-ba (§16)
```

#### GUI megjelenítés

- A 0.fok hatástext a **Hatás pool**-ban jelenik meg accordion (`<details>`) formában, alapból becsukva
- Fejléc: "Alapesetek (N) ▾" - szürke szín (mint "Státusz hatások")
- Elemek: fortély név bold fehér + hatástext fehér
- Csak akkor látható, ha a feltétel teljesül ÉS a karakter nem rendelkezik a fortéllyal

#### Implementáció

- Modul: `web/karakter/src/engine/alapeset.ts`
  - `evaluateAlapesetek(fortelyDefs, karakter, session, aktívFeltételek?)` → `AktívAlapeset[]`
  - Ha `aktívFeltételek` Set megadva → azzal ellenőrzi a feltételeket (hash lookup)
  - Ha nincs megadva → fallback: `engine/utils.ts → evaluateFeltétel()` (prefix:érték kiértékelés)
- Hívás helye:
  - `engine/fortely-mods.ts` → `calcFortelyMods` (harc-computed.ts-ből): a 0.fok flat módosítói a harcértékekbe (pl. Lovas/Léglovas harc 0.fok TÉ:-9 VÉ:-9)
  - `components/aktiv/aktiv-calc.ts` - Hatás pool kalkuláció (alapesetek, aktívFeltételek Set-tel)
- Hárítófegyver: a fegyver `használat_követelmény`-e (VÉ ×0, ha nincs "Hárítófegyver használat" fortély), a pancel-calc.ts → calcFogás olvassa (a 0.fok módosítója csak jelzés)
- Validáció: minden módosítónak kötelező a `mód` (hiányzó → build hiba), és a `konstansok.effekt_módok` eleme kell legyen
- Validáció: `data/gen/fortelyok.py` - feltétel prefix ellenőrzés `konstansok.yaml → feltétel_prefixek` alapján

#### Érintett fortélyok

```
Fortély                            0.fok módosító (feltétel)
────────────────────────────────────────────────────────────────────────────
Lovas harc                         TÉ:-9, VÉ:-9 (harci_helyzet:lovas_harc)
Léglovas harc                      TÉ:-9, VÉ:-9 (harci_helyzet:léglovas_harc)
Kétkezes harc                      Hátrány-1 TÉ dobásra (fegyverfogás:kétkezes); a harckeret +1 a konstansokból (§26)
Testőr                             vé_veszteség ×2 szorzó (harci_helyzet:vé_kiterjesztés); a helyzet is ×2, a szorzók max-a érvényes (engine/harc/shared.ts)
Hárítófegyver használat            jelzés (fegyverfogás:fegyver_hárító) - hatás: calcFogás
Csak hatástext (emlékeztető):      Lövés hátasról (§38.2), Lövés reflexből fejlesztése (§17.2), Gyöngyhalász, Úszás, Infralátás, Helyhez kötve fejlesztése,
                                   Kétkezesség, Vakharc fejlesztése, Mozgó cél könnyítése
                                   (fegyveres / mágia), Lövés futás közben,
                                   Nyílpuska újratöltés fejlesztése
```

---

## §17 Távharc kalkulátor (CÉ + VÉ)

### 17.1 Célzó Érték (CÉ) számítása

```
input:  karakter.tulajdonságok.Önuralom, karakter.CM,
        harcmodor_szint (távfegyver.Harcmodor alnév → karakter képzettség szint),
        harcmodor_CÉ_bónusz, távfegyver.CÉ, mesterfegyver_fok
source: konstansok.yaml → mesterfegyver_bónuszok
        tables/harcmodor_kepzettsegek_bonuszok.json
        tables/tavfegyverek_v2.json (harcmodor mező: "Hajítás"/"Íjászat"/"Lövészet"/"Mágikus célzás")

formula:
  CÉ_alap = konstansok.harcérték_alap.CÉ   // -15

  idea_delta = ideaDelta(példány.idea, távfegyver.idea_default).TÉ   // §5.1; a CÉ a TÉ-vel együtt változik (md/068_01_02)

  if távfegyver.kategória == "mágikus":
    // Mágiatáv egyedi CÉ formula (076_tavharc_csatamagia_eseten.md)
    CÉ = CÉ_alap
       + TSz + Gyorsaság + Intelligencia    // Önuralom helyett
       + CM
       + harcmodor_CÉ_bónusz(harcmodor_szint)   // Mágikus célzás
       + távfegyver.CÉ                          // Mágiatáv I:+1, II:+2, III:+3, IV:+4
       + mesterfegyver_CÉ_bónusz(fok)
       // Idea NEM számít
  else:
    CÉ = CÉ_alap
       + Önuralom
       + CM
       + harcmodor_CÉ_bónusz(harcmodor_szint)
       + távfegyver.CÉ
       + mesterfegyver_CÉ_bónusz(fok)
       + idea_delta

output: CÉ (karakter összesített Célzó Értéke az adott fegyverrel)
impl: engine/tavharc/tavharc-calc.ts → calcCÉBontás / calcCÉ (+ fortélyCÉ, §17.2); a hívó a példány Ideáját adja át,
      az idea_delta-t a calcCÉBontás számolja (példány nélkül 0).
      A bontás `sebesség` mezője a támadásszámhoz (§17.4) használt Sebesség: a fegyver értéke + a fortélyok `sebesség`
      célú módosítói (Gyors lövés / Gyors hajítás: -1, feltétel `távfegyver_harcmodor:<íjászat|hajítás>`), min 1;
      nyílpuskánál -1 (nincs Sebesség). A TávharcScreen, a TávharcFegyverCard és a sim is ezt olvassa.
```

### 17.1b Mágiatáv fegyverek

```
Mágiatáv I–IV: virtuális távfegyverek mágikus célzáshoz.
A "Mágiatáv növelés" fortély foka határozza meg, melyik fokozat használható:
  0 fok (nincs fortély): Mágiatáv I
  1.fok: Mágiatáv II
  2.fok: Mágiatáv III
  3.fok: Mágiatáv IV

Adatok (tavfegyverek_v2.json):
  kategória: "mágikus"
  harcmodor: "Mágikus célzás"
  CÉ: fokozat (1-4)
  Osztó: fokozat (1-4)
  SP/Sebesség/Hatótáv: varázslat-specifikus (webapp: nem kalkulált, "-" kijelzés)
  Erőbónusz: 0

Felvétel: kézi (karakter.távfegyverek[]-be, mint bármely távfegyver).
Mesterfegyver: felvehető (spec_elem: "Mágiatáv X").
Támadások/kör: nem kalkulálható (varázslás/kör szabály dönti el).

Generálás: `data/gen/fegyverek_v2.py → generate_tavfegyverek_v2` - a Mágiatáv I-IV a `tavfegyverek_fixed.json`-ban, a v2 táblába (`tavfegyverek_v2.json`) kerül.
```

### 17.2 CÉ módosítók (taktikák, helyzetek, fortélyok)

```
A CÉ-hez adódó módosítókat a getFortélyCÉ() függvény számolja (per fegyver).
Három forrásból:

1. Aktív harci helyzetek: hatások[].cél === 'CÉ' && operátor === 'flat'
   Pl. Hajítás alkalmatlan fegyverrel: Hátrány-2 CÉ

2. Aktív taktikák: taktika.módosítók.CÉ
   - szűrő_harcmodorok figyelembe vétele: bónusz csak akkor jár, ha az aktív
     távfegyver harcmodora szerepel a taktika szűrő_harcmodorok[] tömbjében.
   Pl. Kitartott célzás: +3 CÉ (csak Íjászat/Lövészet)
   // Íjnál a Kitartott célzás csak 1 körig tartható: 1 kör után nincs bónusz, sőt
   // körönként CÉ:-3 büntetés jár (md/071_tavharc_ce.md). KM/runtime-oldali korlát,
   // az app a statikus +3/+7 bónuszt számolja (a kör-számlálást nem).

3. Fortély módosítók: feltételes CÉ bónuszok (feltétel aktívFeltételek-ben)
   - Ha a feltétel taktika: prefixű, és az adott taktikának van szűrő_harcmodorok
     mezője, akkor a fegyver harcmodorát is ellenőrzi.
   Pl. Kitartott célzás fejlesztése: +4 CÉ (feltétel: taktika:kitartott_célzás)
       → összesen +7 CÉ kitartott célzás + fortély esetén

Lövés reflexből: Hátrány-1 CÉ dobásra (harci helyzet hatásként, alapesetben)
Lövés reflexből + "Lövés reflexből fejlesztése" fortély: kioltja a hátrányt (`enyhít` +1 a cé_dobás-ra)
⚠ megjegyzések a Célzó dobáson: az aktív helyzetek `megjegyzés_dobásra.cé_dobás` szövege (Lovas / Léglovas harc:
      Lövés hátasról tempó-tábla) + a taktikáké (collectCéDobásInfo → céMegjegyzések)

note: Célzó dobás esetén NINCS -4 levonás az egy körön belül végzett
      újabb támadásokra (mint sima fegyveres harcnál). Minden dobás
      ugyanazzal az eredeti CÉ-vel történik.
```

### 17.3 Célpont Védő Érték (távolsági VÉ)

```
input:  távolság (m), távfegyver.Osztó,
        célpont_mozgás, lövész_mozgás, célpont_méret,
        észlelhetőség, szél
source: tables/tavharc_szorzok.json

formula:
  // 1. Cella kiszámítása (felfelé kerekítés)
  cella = CEIL(távolság / távfegyver.Osztó)
  // Osztó: fegyverenként egyedi, [1; 6] tartomány, méterben. A nagyobb jobb (lassabban nő
  // a távval a célpont VÉ-je). Mágikus/minőségi bónusznál az Osztót NE módosítsd, a fegyver
  // CÉ-jét igen (md/072_01).

  // 2. Szorzó kiszámítása (összetevők összege)
  szorzó = MAX(1, célpont_mozgás.szorzó
          + lövész_mozgás.szorzó
          + célpont_méret.szorzó
          + észlelhetőség.szorzó
          + szél.szorzó)              // legalább 1 (md/072_02)

  // 3. Célpont Védő Érték
  cél_VÉ = szorzó × cella

output: cél_VÉ
note: Találati esély = CÉ + k20 >= cél_VÉ
      Százalékban: MAX(0, MIN(100, ((21 - (cél_VÉ - CÉ)) / 20) × 100))
```

### 17.4 Távharc harckeret

```
harckeret = harcmodor_szint(távfegyver.Harcmodor) + Gyorsaság
támadások_száma = 1 + FLOOR(harckeret / fegyver_sebesség)

Sebesség ≤ 0 (nyílpuskák: -1): támadások_száma = a fegyver alap címkéje (pl. "1/2 kör")
  "Nyílpuska újratöltés" helyzet aktív + "Nyílpuska újratöltés fejlesztése" fortély ≥1.fok: 1x
  Táras nyílpuska (`tár` mező, Kharei: 5): 1x; a tár kiürülése után 1 kör újratöltés (a sim számolja, a webapp nem)
harckeret ≤ 0: 1x
impl: engine/tavharc/tavharc-calc.ts → calcTámadásLabel, calcÚjratöltésEnyhítés
```

### 17.5 Hatótáv

```
max_hatótáv = távfegyver.hatótáv_bázis + Erő × távfegyver.hatótáv_erő_szorzó   (méter)
// "Nem hajításra alkalmas" tárgyak: hatótáv = Erő × Osztó (m)
// Hatótávon túl: lövés/hajítás lehetetlen
```

### 17.6 Sebzés

```
SP = fegyver.SP + Erőbónusz + MF.SP
  Erőbónusz = MAX(0, MIN(Erő, fegyver.erőbónusz_limit))      (md/064_02_06, md/068_07-08)
    Hajítófegyverek: a szokásos módon (limit a táblából, pl. Dárda 99, Hajítótőr 1, Parittya 2)
    Íjak: mindig, a limitig (md/068_08; pl. Rövid íj 2, Hosszú íj 3, Visszacsapó íj 4, Elf íj 0)
    Nyílpuskák: nincs (limit 0)
  MF.SP: konstansok.mesterfegyver_bónuszok (a megjelölt távfegyverre)
  Fortély-SP: nincs (Orvtámadás távharcban nem végezhető; Pajzshasználat pajzs-kötött). Idea: csak CÉ (§17.7).
  SP_NINCS (-99) / mágikus: nyers érték, nincs kalkuláció.
Többszörös találat sebzésbónusz: NINCS távharcban
impl: engine/tavharc/tavharc-calc.ts → calcTávSP (fegyverkártya, kalkulátor, Sebzés popup + „Statikus bónuszok" bontás)
```

### 17.7 Távharc fül - webapp

```
Karakter séma:
  karakter.távfegyverek: { id: string; alap: string; idea: number }[]   // távfegyver példányok (lookup kulcs → tavfegyverek_v2.json)
  session.aktív_távfegyver: string            // távfegyverek[].id | alkalmatlan:<név> | alkalmi_tárgy ('' = nincs)

CÉ formula:
  CÉ = konstansok.harcérték_alap.CÉ + Önuralom + CM + harcmodor_CÉ_bónusz + fegyver.CÉ + MF.CÉ + idea_delta + fortélyCÉ

  if távfegyver.kategória == "mágikus":
    CÉ = konstansok.harcérték_alap.CÉ + (TSz + Gyorsaság + Intelligencia) + CM + harcmodor_CÉ_bónusz + fegyver.CÉ + MF.CÉ + fortélyCÉ
    // Önuralom NEM számít, helyette TSz + Gyo + Int. CM viszont igen (rulebook 076). Idea nem.

  fortélyCÉ: helyzet + taktika + fortély CÉ módosítók összege (per fegyver, szűrő_harcmodorok figyelembe vételével)
    Lásd §17.2 a részletekért.
    Csak "CÉ" célú módosítók, ahol feltétel ∈ aktívFeltételek (session.aktív_helyzetek → feltétel_kulcs).

  A lövés CÉ-je = CÉ + a fegyver-extrák teljesülő CÉ-hatásai (calcExtraCÉ, §42.8; pl. Hajítótőr: `cella` ≤ 1 → +3).
    Távolságfüggő, ezért a fegyverlista CÉ-jében nincs benne; a kalkulátor, a Célzó dobás és a sim számolja.

Virtuális fegyverek (nem a távfegyverek[] tömben; `getAlkalmatlanInfo`, index: a saját távfegyverek után):
  - Alkalmatlan fegyver: az "Alkalmatlan fegyver hajítása" fortély elemei (spec_típus: "fegyver"), majd fortély nélkül is
    a karakter minden közelharci fegyvere (kivéve „nincs nálad” / külső tárolóban) és a pajzsa (ugyanígy); kimarad a saját hajítóprofilú (a távfegyverek közt
    is szereplő: Tőr, Kő, Ramiera) és a nem sebző. "🔆 Nem dobásra" def, SP = a fegyver elsődleges módjának SP-je - 5 (md/074)
  - "Alkalmi tárgy": mindig, "🔆 Nem dobásra" def; Osztó 1, az "Alkalmatlan tárgyak hajítása" 2. foka: 2
  - Büntetés: `távharcSession` a CÉ- és a sebzésdobás gyűjtéséhez (Távharc fül, sim `lövés`) hozzáadja a megfelelő
    hajítás-helyzetet (`hajítás_alkalmatlan_fegyverrel` / `hajítás_nem_dobásra_készített`; a másikat kiveszi). Nem
    tárolódik, a közelharcra nem hat. A fortély `enyhít`-je a helyzet feltételén át mérsékel.

CM szerkesztő: a Távharc fülön (szerkesztő módban), max = tsz × arányok.max_cm_perszint

Adatforrások:
  - tables/tavfegyverek_v2.json (név, kategória, harcmodor, CÉ, Osztó, SP [-99=nincs], Sebesség, sebzésjelleg, Átütés,
    forgatás, erőbónusz_limit, hatótáv_bázis + hatótáv_erő_szorzó, idea_default, extrák, megjegyzés)
  - tables/tavharc_szorzok.json (5 kategória: célpont_mozgás, lövész_mozgás, célpont_méret, észlelhetőség, szél)
  - tables/harcmodor_kepzettsegek_bonuszok.json (CÉ oszlop)
  - konstansok.yaml → mesterfegyver_bónuszok (CÉ mező)
```


### 17.8 Lövéskitérés (védekező próba)

Forrás: md/073 (Lövéskitérés taktika), md/078 (lövedék-kategóriák). Adat: `konstansok.yaml → lövéskitérés`
(kategóriánként sávok: `{max_táv, célszám}`), fortély-cél `lövéskitérés`.

```
input:  a cél (kitérő) karakter, a bejövő lövés kategóriája (lövéskitérés kulcs), távolság (m)
sáv     = az első sáv, ahol távolság <= max_táv; az utolsón túl az utolsó sáv
bázis   = Akrobatika szint + Gyorsaság + fortély `lövéskitérés` összege
siker   = bázis + k10 >= sáv.célszám          // E/H nincs
siker   → a lövés elveszett (nincs Célzó dobás)
kudarc  → a cél mozgás-szorzója "Sikertelenül szándékosan kitérő cél" (§17.3), majd a rendes Célzó dobás
esély (UI) = CLAMP((11 - (célszám - bázis)) / 10, 0, 1)
output: { kategória, bázis, dobás, célszám, siker }
```

Feltétel: a cél taktikája Lövéskitérés (`oldal: védő`, §21.1); nem kombinálható Kitartott célzással.
Nincs kitérés, ha a cél nem tud helyet változtatni (`letilt mozgás` harci helyzetből vagy státuszból: Helyhez kötve, Leszorítva, ...; `tiltók('mozgás')`, §22.4): a gomb tiltva az okkal, a sim `kitérés` mezője SimHiba.
Nem gépesített: a „Testközelben” sáv (md/073) - a sávot a megadott távolság választja; a követelmények (észleli a lövést,
van helye kitérni) KM-döntés.
Implementáció: `engine/tavharc/loveskiteres-calc.ts`, `engine/harc/dobasok.ts → lövéskitérésDobás`; Távharc fül:
`TavharcLoveskiteres`; sim: `sim/tavharc.ts → lövés` (`kitérés` mező).

---

## §18 HM / CM limitek

```
input:  karakter.HM_TÉ, karakter.HM_VÉ, karakter.CM, karakter.tsz,
        harci_fortély_fokok, harcmodor_szintek
source: konstansok.yaml → arányok

formula:
  max_HM = SUM(harci_fortély_fokok) + SUM(5_közelharci_harcmodor_szint + alakzatharc_szint)
  max_CM = tsz x arányok.max_cm_perszint

  // HM elosztás: 1 HM → VAGY 1 TÉ, VAGY 1 VÉ (nem mindkettő!)
  // HM_TÉ + HM_VÉ = HM (összesen)
  // TÉ/VÉ aszimmetria limit:
  max_HM_aszimmetria = FLOOR(tsz / konstansok.hm_aszimmetria_osztó)
  validate: ABS(HM_TÉ - HM_VÉ) ≤ max_HM_aszimmetria

output: max_HM, max_CM, max_HM_aszimmetria

reactive rules.json:
  max_HM: sum(harci_fortélyok, fok) + harcmodor_összeg + alakzatharc_szint   → TS: harcertekek-helpers.ts calcMaxHM
  max_HM_aszimmetria: floor(tsz / konstansok.hm_aszimmetria_osztó)   → TS: engine/harc/harcertekek-helpers.ts calcMaxAszimmetria
  max_CM: tsz * konstansok.arányok.max_cm_perszint   → TS: harcertekek-helpers.ts calcMaxCM
  (a TS csak az inputokat építi és kiértékeli a szabályt; nincs TS-másolat)

note: Minden harci fortély foka számít (a Mesterfegyver és a távolsági harci fortélyok is, md/062_04).
      A harci_fortélyok ArrayContext-ben {fok} record-ok vannak.
      alakzatharc_szint: a KP/HM számításban (engine/keret/kp-calc.ts) a valós szint; a per-fegyver
      kalkulációban (fegyver-calc.ts) 0 - ott a max_HM nem kell.
      HM szerkesztés: Harcértékek fülön (enforce: HM_TÉ+HM_VÉ ≤ max_HM).
      CM szerkesztés: Távharc fülön (enforce: CM ≤ max_CM).
```

---

## §19 Képzettség limitek

```
input:  karakter.tsz, képzettség.primer
source: konstansok.yaml → arányok.képzettség_nemprimer_max_szint_plusz, arányok.képzettség_max_szint

formula:
  if primer:
    max_szint = MIN(arányok.képzettség_max_szint, tsz)
  else:
    max_szint = MIN(arányok.képzettség_max_szint, tsz + arányok.képzettség_nemprimer_max_szint_plusz)

output: max_képzettség_szint
note: Skála: [0, 15]. A 3. szint a "nullpont" (innen tűnnek el a súlyos levonások).
      Abszolút maximum: 15.szint.
      Hagyományos tanulással legfeljebb 13.szintig lehet fejlődni; a 14-15.szint csak speciális módon
      (nagyon ritka, titkos tudás megszerzésével) érhető el.
      Szintlépésenként max 2 szinttel növelhető egy képzettség - KIVÉVE 0-ról tanuláskor:
      ekkor egy lépésben max 3.szintre ugorhat.
```

### 19b. Nyelvismeret pont keret (UI validáció, nem rules.json)

```
input:  Nyelvtanulás képzettség szint, karakter.fortélyok[] (Nyelvismeret entries)
formula:
  nyelv_pont_keret = MAX(0, (nyelvtanulás_szint - nyelv_pont.alapozó_szintek) × nyelv_pont.pont_perszint)   // konstansok, 3 / 3
  nyelv_összfok = SUM( nem-kiérdemelt Nyelvismeret fortélyok foka )
                + SUM( kiérdemelt Nyelvismeret fortélyok: max(0, fok - 1) )  // első fok ingyenes
  túllépés = MAX(0, nyelv_összfok - nyelv_pont_keret)

validate: nyelv_összfok ≤ nyelv_pont_keret
UI: túllépés > 0 → utolsó N fizetős Nyelvismeret sor pirosra vált (incl. kiérdemelt ha fok>1), dropdown disabled
note: Nem rules.json szabály - fortelyok/helpers.ts → calcNyelvPontKeret, calcNyelvTúllépés.
      Nyelvismeret kp_perfok: 0 (nem KP-ból, hanem Nyelvtanulás pontokból vehető fel).
      Kiérdemelt Nyelvismeret: anyanyelv választásból szinkronizálva (Közös Alap + anyanyelv Alap).
      Fok emelhető (Alap→Udvari), az extra fok fizetős pontból.
      UI: "Alap" / "Udvari" label (nem szám), ⭐ / ⭐➕ jelölés.
```


---

## §20 Faj háttér és tulajdonság keretek

```
input:  karakter.hátterek.faj, data/sources/fajok/*.yaml
source: schemas/faj.yaml

kapcsolat:
  karakter.hátterek.faj → lookup(faj.név → data/sources/fajok/*.yaml) → faj_def

validáció:
  // Tulajdonság keretek: minden tulajdonság a faj által megengedett [min; max] tartományban
  FOR EACH tulajdonság in karakter.tulajdonságok:
    faj_def.tulajdonság_keretek[tulajdonság].min ≤ érték ≤ faj_def.tulajdonság_keretek[tulajdonság].max

  // Érzék fortélyok: csak a faj által engedélyezettek vehetők fel, max fokig
  FOR EACH éf in karakter érzék-fortélyai:
    éf.név MUST BE IN faj_def.érzék_fortélyok[].név
    éf.fok ≤ faj_def.érzék_fortélyok[].max_fok

  // Faj-kötött fortélyok (`faj` követelmény-típus): a faj érzék- VAGY ajánlott fortélya, max fokig.
  // Adat: faj `ajánlott_fortélyok: [{név, max_fok}]` (md fok-jelölés, ennek hiányában a fortély maxfoka)
  // → generált `faj_fortelyok.json` (faj → {fortély: max_fok}, érzék + ajánlott összefésülve).
  // Webapp: `checkKövetelmények` (fortelyok/helpers.ts) - nem blokkol, hiány-jelzés a fortély-soron.

  // Kötelező fortélyok: a karakter MUST HAVE mindegyiket
  FOR EACH kf in faj_def.kötelező_fortélyok:
    kf MUST BE IN karakter.fortélyok[].név

  // Tiltások
  FOR EACH tk in faj_def.tiltott_képzettségek:
    tk MUST NOT BE IN karakter.képzettségek[].név
  FOR EACH tf in faj_def.tiltott_fortélyok:
    tf MUST NOT BE IN karakter.fortélyok[].név

output: validációs eredmény (pass/fail + hibák listája)
note: A faj_misztérium mező megmondja, melyik Faj Misztérium képzettséget veheti fel a karakter.
impl: CSAK a tulajdonság keretek: tables/faj_tulajdonsag_keretek.json → GameData.fajKeretek
      (TulajdonsagokHeader → TulajdonsagCell fajMin/fajMax). Az érzék-fortély, kötelező és tiltott
      ellenőrzések a webappban NEM implementáltak (a fajok.json csak a fajneveket adja).
```


---

## §21 Aktív fül - Taktikák, Manőverek, Helyzetek

Az Aktív fülön választható elemek és módosítóik összefoglalása.
UI szekció sorrend: Fegyver+Fogás → Fortély bónuszok/Alapesetek → Taktikák → Harci helyzetek → Manőver → Státuszok → Narratív Előny/Hátrányok.
A feltételes fortély módosítók (§16) ezekhez kötődnek: `feltétel: "taktika:roham"` stb.

### Implementációs illeszkedés

Adatforrások (YAML → JSON generálás: `generate_tables.py` → `generate_aktiv_ful()`):
- `data/sources/taktikak.yaml` → `tables/taktikak.json` (közelharci + távharci taktikák; módosítók, hatások, fokok, kombó szabályok, megkötések, skálázható flag)
- `data/sources/harci_helyzetek.yaml` → `tables/harci_helyzetek.json` (id, infó, hatások, csoport, rejtett, tiltja_taktikákat, kizár_helyzetek, tiltott_fegyverfogások, fegyver_override)
- `data/sources/manoverek.yaml` → `tables/manoverek.json` (id, típus, nehézség, fázisok, `fázis_info` [opcionális map: fázis-betű → magyarázó szöveg], `fázis_cselekvő` [opcionális map: fázis-betű → "én"|"ellenfél"; default M→ellenfél, V/E→én - pl. Távoltartás/Hátas táncoltatása/Lovas, léglovas megakasztása M→én], `ellenpróba_bünteti` [opcionális bool: az Ellenpróba nem buktató, rontásnál is sikeres a manőver, csak büntetés - Átsiklás, Kibontakozás], `hatás` [mondatonkénti lista; a `Sikertelen:` / `Kudarc:` / `Feltétel:` előtagú sorokat a sikeres-box kiszűri, a picker mind mutatja], `végrehajtás_té_módosító` [default 5, 0=nincs bónusz], `követelmények` [opcionális, Normál/Erős - lásd lentebb], `helyzetfüggő_módosítók` [opcionális, képzettség-minta táblák])

ID és feltétel_kulcs konvenció:
- YAML-ban: csak `id` mező (snake_case, ékezetes, source of truth)
- JSON-ban: `id` + `feltétel_kulcs` (generált: `"{prefix}:{id}"`)
- Prefixek: taktika → `"taktika:{id}"`, harci_helyzet → `"harci_helyzet:{id}"`.
- Manőverek: `id` mező (referencia fortély módosítók `manőver:{id}` céljához)
- Validáció: id egyediség + fortély `manőver:X` → manőver id referenciális ellenőrzés (build-time)

Taktika kombó logika (`kombó_mód` + `kombó_lista`):
- `"whitelist"` + lista: CSAK ezekkel kombinálható (üres = semmivel)
- `"blacklist"` + lista: mindennel KIVÉVE ezeket

Fokozatos taktikák: `fokozatos: true` → `fokok[]` tömb (pl. Támadás erőből fok:1..3, mindegyik más TÉ/SP). `fokválasztás: "alap_max"` (Támadó, Védő): csak az első (alap, 3) és a MAX fok választható (§21.1b).

Session state bővítés (types.ts Session interface):
- `aktív_taktikák: { név: string, fok?: number }[]` (több kombó, fokozatos taktikáknál fok)
- `aktív_helyzetek: string[]` (több helyzet egyszerre; a helyzet NEVÉT tárolja)
- `aktív_manőver: string` (max 1, marad)

Kalkuláció két rétege:
1. **Taktika módosítók** - direkt numerikus: TÉ/VÉ/KÉ/SP módosítók a Harc fülön számolva
   (hasonlóan a fortélyMod_* context mezőkhöz, pl. `taktikaMod_TÉ`, `taktikaMod_VÉ`)
   VÉ eltolás ökölszabály: `taktikaMods['VÉ']` clamp `[-limit, +limit]` ahol limit = `konstansok.taktika_vé_eltolás_limit` (12). A túllépő kombináció nem választható (`véTúllép`: picker-tiltás + invalidáció), a clamp csak biztonsági háló.
2. **§16 feltételes fortély módosítók** - a calcFortelyMods `feltételTeljesül` callbackje (harc-computed.ts):
   string feltétel → aktívFeltételek Set keresés; strukturált feltétel → §24 kiértékelés

Harci helyzetek: NEM kalkuláltak (komplex hatások) - Hatás pool-ban az `infó` mező jelenik meg + §16 feltétel dispatch.
  Ha van fortély aminek feltétele `harci_helyzet:{id}` → alatta indentálva megjelenik: `→ Fortély (fok): hatástext ✔`
  Ha a fortély aktív (feltétel teljesül): zöld szín + ✔. Ha nem: szürke.
  Alapeset (0.fok) hatástext hozzáfűződik az infó szöveghez: `"infó; Alapeset: hatástext"`
Manőverek: NEM adnak statikus harcérték módosítókat a Harc fülre - informatív (nehézség, fázisok, hatás megjelenítés).
UI: Manőver szekció `aktiv-label` fejléccel (mint Taktikák/Helyzetek).
A Manőver dobás popup (§21.4) viszont interaktív dobás-módosítókat használ:
  - `helyzetfüggő_módosítók` → az Ellenpróba **dobásához** (`dobásÉrték = Manőver Alap + MP + belharc + szitModÖsszeg`), a Célszám fix (`nehézség`). A táblák `mód_oldal` mezője (default `aktív`) dönti el, melyik dobó-oldalhoz tartoznak: **aktív** módban az aktív-oldali táblák + a GLOBÁLIS módosítók (`konstansok.manőver.globális_módosítók`: Újrapróbálkozás) + nem-belharcos manővernél a KM körülmény-módosító (`manőver.nem_belharcos_módosítók`; belharcosnál a manőverenkénti "Belharc körülmények (KM)" tábla váltja ki - md/066_04), **passzív** módban a `mód_oldal: passzív` táblák (pl. fegyver-extrák, amelyek a fegyver birtokosát - a passzív félt - érintik: Lefegyverezés ellene könnyebb/nehezebb, Fegyvertörés-immunis). Passzív módban a módosító-gomb is látszik, és az összeg az ellenfél **célszámához** adódik (`célszám = Manőver Alap + nehézség + MP + belharc + szitModÖsszeg`; pozitív = a passzív félnek kedvez, mint a költött MP). A fegyver-extra sorok (`feltétel: fegyver_extra:<id>`) auto-bekapcsolnak, ha az extrát az aktív fegyver VAGY a használt pajzs (pajzs toggle / fegyver+pajzs fogás / pajzs mint fegyver) hordozza; a sor felirata ilyenkor a hordozó nevét is mutatja (`extraHordozóNév`). Ha az extrának `fortély` típusú `feltétel`-e van (a fortély „aktivátor”: pl. Manőverfókusz: Lefegyverzés → `lefegyverzesre_alkalmas`, Kitörés → `manover_attores_alkalmas`, Szike → `manover_preciz_tamadas_pontosabb`), a sor csak akkor kapcsol be, ha a karakter a fortélyt felvette is (`extraFortélyokTeljesülnek`; a Mesterfegyver fegyverenkénti, azt nem vizsgálja). A `Saját fegyver alkalmassága` táblák (Lefegyverzés, Fegyvertörés) három `extra_ref` sora: `…alkalmas` (+2, fortély-feltétellel) / `…kevesbe_alkalmas` (-2) / `…alkalmatlan` (99 sentinel). A manőverenkénti fegyver-extra tábla kategória-neve egységesen `Fegyver`. A képzettségpróba `calcSzitModÖsszeg`-ét használja üres enyhítés-listával. Szín-konvenció EGYSÉGES a képzettségpróbával: pozitív (könnyebb, nagyobb dobás) = zöld, negatív (nehezebb) = piros. (Korábban célszám-oldali volt fordított színnel; 2026-10 átállás a dobó-oldalra, l. refactorlog/2026-10-10.md + md/066_04.) Két KÜLÖNLEGES sentinel (nem dobásmódosító, nem adódik az összeghez):
    - `99` (`konstansok.yaml` → `manőver.sentinel_nem_kísérelhető`): „letilt" jelző - a Manőver az adott körülmények közt nem kísérelhető meg (aktív E fázis: a dobás-sor + a siker-gomb eltűnik).
    - `-99` (`manőver.sentinel_immunis`): passzív-oldali „immunis" jelző - a fegyver a manőverre immunis (Fegyvertörés-immunis) → a passzív félnek automatikus SIKER (passzív E fázis: a dobás-sor + a manőver-siker gomb eltűnik). Mindkettőt a `szitModSentinelLehetetlen` pure fn detektálja (a sentinel-érték paraméter). A passzív extra_ref sorokat a generátor (`aktiv_ful.py`) oldja fel az `extrak.yaml`-ból; a tábla `mód_oldal`-jának egyeznie kell az extra `állapot`-ával (különben build hiba), `letilt` módú hatásnál az érték a `-99` sentinel.
    - Sor-feltételek (`feltétel`, `szitFeltételTeljesül` / `szitModKezdőÁllapot`): teljesülésekor a sor automatikusan bekapcsol (kézzel felülírható; sim: a `szituációs` mező). Előtagok: `fegyver_extra:<id>`, `taktika:` / `harci_helyzet:` / `fegyverfogás:<id>`, `fegyver_kategória:<kat>`, `fegyver_sebzésjelleg:<jelleg>` (az aktív fegyver elsődleges módja), `képzettség_szint:<képzKulcs>:<min>-<max>` (zárt sáv, pl. Felállás földről: Akrobatika / 3), `cél_páncél_lefedettség:<min>-<max>` (a célpont páncél lefedettsége %; csak a sim adja át (`célLefedettség`), a webapp nem ismeri az ellenfelet → kézi; pl. Precíz támadás: 50% ... 90% sorok, 100% = `99` nem kísérelhető meg). Ismeretlen előtag → nem kapcsol be. Build-gate: a `képzettség_szint` létező képzettségre, a `cél_páncél_lefedettség` 0..100 közti, min ≤ max sávra.
  - `végrehajtás_té_módosító` → a Végrehajtás fázis TÉ értékébe (`aktívTÉ + módosító`). Default 5 (`konstansok.yaml → manőver.végrehajtás_TÉ_standard`); `0` = nincs bónusz (Ellenfél elfogása, Precíz támadás (mindkettő), Csonkolás - a TÉ chip popupja külön jelzi). A Manőver popup fejléc-chipje a TÉ-t bontva mutatja: `TÉ: <nyers> (+<módosító>)`, hogy ne tűnjön ellentmondásosnak a Végrehajtás-fázis `aktívTÉ + módosító` értékével.
  - `követelmények` → a Manőver dobás popup **0. lépése** (a M/V/E fázisok előtt, CSAK aktív módban). Szabály: `md/066_04` „Manőver-követelmények: Normál és Erős" (a Képzettség-kiterjesztés mintája). Az elem nélküli `harcmodor` képzettség-követelmény az aktuálisan HASZNÁLT harcmodorra vonatkozik: az aktív (jobb kéz) fegyver kategóriájához tartozó harcmodor szintje (`AktívFegyverInfo.harcmodorSzint`); aktív fegyver nélkül manuális (KM dönt).
  - Meglepetés / Orvtámadás könnyítés (`könnyítettFázisok`, md/066_03): Meglepetés → kimarad a Megakasztás (M), a Végrehajtás (V) marad (TÉ:+5, az Előny+1 a helyzet `té_dobás` hatásaként); Orvtámadás → csak az Ellenpróba (E) marad. Aktív módban a saját `aktív_helyzetek`-ből; passzív módban a popup kézi „Ellenem: Nincs / Meglepetés / Orvtámadás" kapcsolójából (az áldozatot érő helyzetet a session nem tartja nyilván) - ilyenkor ugyanaz a fázissor, és nincs ellen-MP (`manőverMaxMP(…, könnyített)` = 0). A kihagyott fázisok és a felirat a helyzet `manőver_könnyítés` mezőjéből jönnek (harci_helyzetek.yaml). A kapcsoló az első fázis-eredmény / dobás után zárolt; váltáskor a fázis-eredmények és a költött MP nullázódik.
    - Erősség: 🟨 `normál` (hiány → Ellenpróba `Hátrány-2`, nem halmozódik; a saját státusz E/H-ja a `manőver_ellenpróba` célra - pl. Eszmélet: Bódultság `-1`, Kábultság `-2` - előjelesen hozzáadódik, clamp `[-2,+2]`, `collectManőverEllenpróbaHatások`) · 🟥 `erős` (hiány → auto-kudarc, nem dobható; dominál a Normál felett).
    - Ellenőrizhetőség: gépi (`típus: képzettség|fortély`, `név`+`érték` küszöb - a webapp auto-értékeli a karakterből; „Harcmodor" = bármely harcmodor-képzettség max szintje) · gépi fegyver (aktív (jobb kéz) fegyver kell, nélküle manuális: `típus: fegyver_kategória` - `érték` a kategória; `típus: fegyver_sebzéstípus` - `érték` V/S/Z, a jelleg kezdőbetűje, alap az elsődleges mód, `bármely_mód: true` = a fegyver bármelyik módja) · gépi VAGY (`típus: vagy`, `feltételek`: legalább 2 gépi al-feltétel erősség nélkül - bármelyik teljesül → teljesül, mind hamis → hiány, különben manuális; a felirat `leírás` vagy az al-feltételek ` VAGY `-gyal; pl. Precíz támadás - pontra: Szúró mód VAGY ostorharc) · gépi harci helyzet (`típus: harci_helyzet`, `kire: alkalmazó|cél`, `érték: [helyzet id-k]` - bármelyik aktív elég, `nincs: true` = egyik sem lehet aktív; a `leírás`-t a generátor tölti, ha nincs; a feltétel a yaml-rekordban él, szövegillesztés nincs) · gépi fegyver-tiltás (`típus: fegyver_tiltás`, `érték: [harci helyzet tiltás-id-k]`, §42.4: az ügyesebb kéz fegyverére egyik sem él, puszta kéznél teljesül; a `leírás`-t a generátor írja a tiltásokéból; minden belharcos manőver Közelharc harcmodor + Belharcos fegyver követelménye, a Belharcba kerülés kivételével) · informatív (`típus: egyéb`, `leírás` - a játékos/KM dönt).
    - Erős `harci_helyzet` hiány (`manőverTiltásOka` → `helyzetKövetelményHiány`): a manőver nem választható - webapp `ManoverPicker` aktív módban szürke + ok; sim `manőver` lépés: SimHiba (a támadás nem használódik el). Passzív módban nincs szűrés. `kire: cél` csak a simben értékelhető (a webapp nem ismeri az ellenfél sessionjét → null, KM dönt). A Fegyverelőny / Fegyverhátrány a simben a pár fegyverviszonyából (`párFegyverviszony`) jön.
    - Használt fegyvermód (csak sim, `fegyverMódHiány`): a V lépés (V nélkül a sebző E lépés) választott `mód`-jának is teljesítenie kell az Erős fegyver-követelményeket (a mód `jelleg`-ével, mint egyetlen mód) - különben SimHiba. Pl. Precíz támadás - pontra lovagi karddal csak a szúró móddal. A webapp nem tudja, melyik móddal dobsz: ott csak a fegyver dönt.
    - 0. lépés UI: minden követelmény listázva (gépieknél ✓/✗ auto-eredmény), 3 gomb: „Teljesül mind" (tiltva, ha gépi Normál hiány), „Normál hiány" (→ Hátrány-2), „Erős hiány" (→ auto-kudarc). Gépi Erős hiány → azonnali auto-kudarc, döntés nem választható.
  - `gépi_hatás` (sikeres manőver gépi következménye; `{típus, kire: alkalmazó|cél, érték?, seb_típus?, sfé?, csupasz?}`, build-validált): `helyzet_be` / `helyzet_ki` (`érték` = harci helyzet neve), `seb` (`érték` ÉP + `seb_típus` S/V/Z/FP), `sebzés` (fegyveres sebzés, mint találatnál; `sfé: false` = a célpont SFÉ-je nem érvényesül, `csupasz: true` = a sebzésjelleg-módosító a `csupasz` oszlop szerint, `érték` = + ÉP bónusz az SFÉ után - Precíz támadás: mindkettő `sfé: false`, páncéltalan területre `csupasz: true`, pontra `érték: 5`), `támadás_vesztés` (a cél következő támadása elvész), `halál`. A `helyzet_be` úgy vesz fel, mint a választó (`helyzetFelvéve`): az új helyzet leveszi, amit kizár (pl. Földrevitel: Lovas harc le, Lánccsapda → Helyhez kötve: Földön fekve le); amit egy aktív helyzet egyoldalúan kizár, nem kerül fel (`helyzetKizárja`; pl. Földön fekve a leszorítottra), kivéve ha az a manőverrel úgyis lekerül (Orvtámadás). A webapp ebből csak a SAJÁT oldal harci helyzet változását alkalmazza, gombbal (`gépiHelyzetVáltozás`; aktív = `kire: alkalmazó`, passzív = `kire: cél`); minden mást (sebzés, seb, támadás-vesztés, halál) a játékos / KM visz fel a hatás-szöveg alapján. A sim mindet alkalmazza (§44.2).
Taktikák Hatás pool: módosítók zölddel + ✔ jel a végén (beszámított jelzés).

### 21.1 Harci Taktikák

Egy körben aktív harci taktika(ák). Feltétel kulcs: `taktika:név`.

| Taktika | Módosítók | Kombó ✅ | Kombó ❌ |
|---------|-----------|---------|---------|
| 1 támadás | TÉ:+3 (több-tám levonás nem érvényesül) | minden más ((Lég)Lovas roham / galopp mellett kötelező) | Roham, Ö.roham, Plusz tám, Teljes Véd, Fárasztás |
| Érintő | TÉ:+3, sebzés:0 | Védő, Kezdeményező, 1 tám, Plusz tám | más |
| Fárasztás | VÉ csökk: 3/kör (+fortély+fegyverelőny) | - | más |
| Kezdeményező | KÉ:+3, VÉ:-3 (fix) | Támadó (VÉ ±12-ig), Érintő, Visszafogott, 1 tám | más |
| Kiváró | KÉ:átengedett, TÉ:+3 (visszacsapás) | Támadó, Visszafogott, Tám.erőből, 1 tám, Tettetés | más |
| Öngyilkos roham | TÉ:+5, VÉ:-10, SP:+7, VÉcsökk 2x | - | más (max 1x/küzdelem) |
| Plusz támadás | +1 támadás, VÉ:-3 azonnal | Támadó, Érintő, Tám.erőből | más |
| Roham | TÉ:+4, VÉ:-8, SP:+5, VÉcsökk 2x | - | más |
| Támadás erőből 📶 | TÉ:-1..-3, SP:+1..+3 (alap max 3) | Kiváró, Plusz tám, 1 tám | más |
| Támadó 📶 | 3: TÉ:+3, VÉ:-6; MAX: TÉ:+X, VÉ:-2X | Kezdeményező, Kiváró, Plusz tám, 1 tám | más |
| Védő 📶 | 3: VÉ:+3, TÉ:-6; MAX: VÉ:+X, TÉ:-2X | Érintő, 1 tám | más |
| Teljes Védekezés | VÉ:+8, nem támad/varázsol, hátrál; saját VÉcsökk: 0; ellene fix 1+k20P; manőver csak Kibontakozás, Belharcból kibontakozás | - | más |
| Visszafogott | TÉ:-10, Hátrány-2 sebzésdobás | Kezdeményező, Kiváró, 1 tám, Tettetés | más |
| Tettetés | - (informatív) | Kiváró, Visszafogott, 1 tám | más |
| (Lég)Lovas roham | TÉ:+6, SP:+10 (szükséges: lovas_harc / léglovas_harc helyzet + fortély, §38) | 1 tám (kötelező) | más |
| (Lég)Lovas támadás galoppból | TÉ:+3, SP:+5 (szükséges: lovas_harc / léglovas_harc helyzet + fortély, §38) | 1 tám (kötelező) | más |

note: Forrás: tables/taktikak.json (kombó: `kombó_mód` + `kombó_lista`). A tábla ÁTTEKINTŐ, nem kanonikus: a számok és a kombó-listák forrása a `data/sources/taktikak.yaml` (eltérésnél az nyer); a táblában csak a mechanika-megjegyzések miatt marad.
      "Választható" értékek (pl. Támadás erőből TÉ:-1..-3, Támadó 3 / MAX) → a játékos az Aktív fülön megadja a fokozatot.
      📶 Skálázható taktikák (Támadó, Védő, Támadás erőből): a MAX Harcmodor szinttől függ (6.sz→4, 9.sz→5, 12.sz→6).
      A "Támadás erőből" fortély megszűnt - a skálázható rendszer váltja ki.
      Roham/Ö.roham: csak az első oda-vissza csapásra érvényes.
      Fárasztás: nem támadás, nem kombinálható mással.
      Támadó dobás helyett más: a taktika `támadódobás: vé_csökkentés` mezője (Fárasztás; taktikak.yaml, nincs taktika-név a kódban) =
        a TÉ chip a VÉ csökkentés popupot nyitja. Kód: `ve-csokkentes-calc.ts` `taktikaVéCsökkentésÁllapot` / `támadódobásTaktika`.
      Nem támadó taktika (Teljes Védekezés): `letilt té_dobás` / `cé_dobás` / `varázslás` hatás, mint bármely más forrásnál (`tiltók`, §22.4).
      Teljes Védekezés (md/065_02): a karakter maga NEM okoz VÉ-csökkentést (saját VÉcsökk: 0). Az ellene irányuló
        VÉ-csökkentés fix `1 + k20P` (NEM a fegyverviszony-tábla k20P/1+k20P/2+k20P). A Fárasztó taktika és a lények
        méretkülönbség-módosítója változatlanul hat. (A webapp a data `megjegyzés`-ében hordozza + a TÉ-chip info popup jelzi, nem
        kalkulálja; a sim számolja: `override elszenvedett_vé_csökkentés_alap`.)
        Manőver: csak Kibontakozás és Belharcból kibontakozás (`letilt manőver` hatás `kivéve` listával, l. „Manőver nem végezhető").
      Körönként maximum 1 manőver alkalmazható.
      Visszafogott: nem-skálázható taktika. A `-10 TÉ` a `módosítók.TÉ`-ben, a Hátrány-2 sebzésdobás strukturált
      `hatások` listában (`hatás: hátrány, cél: sebzésdobás`). Nem-fokozatos taktika is hordozhat strukturált
      `hatások`-at (nem csak `módosítók` map-et) - a combat-roll-info és aktiv-calc a nem-fokozatos ágon is begyűjti.
      Taktikafókusz: Visszafogott fortély a Visszafogott büntetéseit AKTÍV taktika mellett semlegesíti:
        - TÉ-büntetés: `letilt` a taktika `TÉ`-jére (feltétel: `taktika:visszafogott`) - szám-független, NEM additív +10.
          A `calcTaktikaMods` a `letilt` módú, taktika-feltételes fortély-módosítót felismeri (`effekt.ts → taktikaLetiltások`),
          és az adott taktika érintett módosítóját (itt: TÉ) kihagyja az összegzésből.
        - Sebzés-hátrány: `enyhít` a sebzésdobásra (a Hátrány-2-t kioltja, netElőnySzint clamp kezeli).
        - Sebzés = fegyver alapsebzése, nincs dobás: `szöveges` hatás a sebzésdobásra (collectFortélyHatások átengedi).

#### Távharci taktikák

| Taktika | Módosítók | Megjegyzés |
|---------|-----------|------------|
| Kitartott célzás | CÉ:+3 | 1 kör célzás, mozdulatlan. Fortéllyal összesen +7 CÉ. szűrő_harcmodorok: [Íjászat, Lövészet] |
| Lövéskitérés | - | Akrobatika próba lövedék elkerülésére. Fortéllyal +2. Nem kombinálható: Kitartott célzás |
| Páros kétkezes hajítás | `hatások`: `cé_dobás` hátrány −1 | 2 db Célzó dobás Hátrány-1 büntetéssel (gépi: a Célzó popup alapszintje). Kétkezességgel a 2. dobást nem sújtja - szöveges (a popup egy dobást kezel). Nem kombinálható: Kitartott célzás, Lövéskitérés |

#### Taktika mezők (data layer)

- `csoport`: "távharc" (picker-ben külön szekció) vagy üres (közelharci)
- `szűrő_harcmodorok`: string[] - ha nem üres, a taktika CÉ módosítója csak akkor érvényes, ha az aktív távfegyver Harcmodor mezője szerepel a listában. A picker-ben a taktika nem jelenik meg ha a feltétel nem teljesül.
- `megkötések[].típus === 'távfegyver_kategória'` + `mód: 'szükséges'`: taktika disabled ha az aktív távfegyver Kategória mezője nem egyezik az értékkel.
- `oldal`: "védő" - a célpont taktikája (Lövéskitérés). A dobó popupok pickere (`terület` megadva) nem mutatja, csak az Aktív fül.

#### Státusz által kötelező taktika

A státusz `taktika_kötelező` Hatása (pl. Félelem (1): Védő (3), Indulat (1-2): Támadó (`MAX`)) automatikusan aktív taktikát ad:
`engine/taktika/kotelezo-taktika.ts` `kötelezőTaktikák()`. A `MAX` fok = a karakter számára elérhető legmagasabb fok (skálázható
taktika, `getExtraFokok`; legalább az alap legmagasabb fok, pl. Támadó: 3); a `szituációs` sor (pl. Öngyilkos roham „egyszer") csak szöveg, nem aktiválódik; egy taktika egyszer.

**Kikényszerítés**: a kötelező taktika zárolt (nem kapcsolható ki, a foka nem állítható). `kötelezőTaktikaKényszer` (idempotens) visszaírja a hiányzó / eltérő fokú kötelező taktikát; a `useTaktikaInvalidation` futtatja státusz-, fegyver- és képzettség-változásra, így a `MAX` fok követi a fegyverváltást / harcmodor-szintet. A kötelező taktika nem esik ki megkötés miatt (a státusz erősebb), helyette a vele nem kombinálható többi taktika esik ki; a kombó-szabály a felvételt is tiltja. `kötelezőTaktikaOka` = a kötelezővé tevő státusz felirata (UI-zár). Státusz megszűnésekor `kötelezőTaktikaSzinkron` törli a taktikát.

**Kötelező társ** (taktika `kötelező_társ`, taktika id): amíg a taktika aktív, a társa is kötelező (zárolt, ugyanaz a kikényszerítés), és vele együtt kerül le. Csak ha a társ megkötései engedik: (Lég)Lovas roham / galopp → `1_támadás`, tehát csak legalább 2 támadásnál (md/067_03; egy támadásnál nincs levonás, amit kiváltana). A sim nem teszi hozzá magától: a társ nélküli bejelentés `SimHiba` (`taktikaHiba`).

#### Engedélyezés és invalidáció (meta-kód)

```
taktikaTiltásOka(taktika, session, karakter) → null (engedélyezett) | az ELSŐ nem teljesült feltétel szövege:
  1. bármely aktív harci helyzet `tiltja_taktikákat` (pl. Orvtámadás)          → tiltott
  2. ismeretlen taktika                                                            → tiltott
  3. szűrő_harcmodorok nem üres ÉS (nincs aktív távfegyver VAGY harcmodora ∉ lista)  → tiltott
  4. megkötések[], sorban:
       harci_helyzet / tiltott        : a helyzet aktív                          → tiltott
       harci_helyzet / szükséges      : egyik felsorolt helyzet sem aktív        → tiltott
       fortély / szükséges            : egyik felsorolt fortély sincs meg        → tiltott
                                        (harci helyzettel azonos id, pl. lovas_harc: csak az aktív helyzeté számít)
       harcmodor / tiltott            : az aktív (jobb kéz) fegyver kategóriájának harcmodora == érték → tiltott
       támadások / min                : az aktív fegyver támadásszáma (§46.2) < érték → tiltott
       távfegyver_kategória / szükséges: nincs aktív távfegyver VAGY kategóriája ∉ érték → tiltott
  5. kombó - a TÖBBI aktív taktikához (a taktika önmagát nem méri):
       bármely másik aktív A: A.kombó_mód == whitelist ÉS taktika ∉ A.kombó_lista → tiltott
                              A.kombó_mód == blacklist ÉS taktika ∈ A.kombó_lista → tiltott
       a taktika whitelist, üres listával, és van más aktív   → tiltott
       a taktika whitelist: bármely másik ∉ saját lista        → tiltott
       a taktika blacklist: bármely másik ∈ saját lista        → tiltott
  6. különben engedélyezett
  // a per_küzdelem megkötés (Öngyilkos roham) itt nem él: csak a sim érvényesíti (§44.4)

invalidáció - minden változáskor: fortélyok, aktív (jobb / bal / táv) fegyver, fegyverfogás, harci helyzetek,
                                   státuszok, fegyverek, képzettségek:
  session = kötelezőTaktikaKényszer(session)            // a kötelező taktikák a kötelező fokon bent vannak
  minden aktív taktikára:
    kötelező (státusz vagy kötelező_társ)               → marad (a státusz erősebb a megkötésnél)
    taktikaTiltásOka != null                            → kiesik
    fokozatos ÉS fok > alap legmagasabb fok:
      nincs fortély_bővítés                             → kiesik
      fok > alapMax + bővítő fortély foka × extra_fokok_per_fok → kiesik
    különben                                            → marad
```

Nem gépesített (md/065_02, KM): a taktikát kör elején, Kezdeményezés előtt kell bejelenteni, kör közben csak a `⇄`
jelű taktika változtatható; Kiváró: több ellenfél ellen nem, és csak ha az átengedett támadás nem sebez; Érintő:
a KM egyes fegyvereknél (láncos buzogány, ostorharc) megtilthatja.

Implementáció: `engine/taktika/taktika-megkotes.ts → taktikaTiltásOka / isTaktikaAllowed`, `hooks/useTaktikaInvalidation.ts`.

### 21.1b Skálázható taktikák

A `skálázható: true` flag-gel jelölt taktikáknál (Támadó, Védő, Támadás erőből) a felső fok korlát (MAX)
a karakter Harcmodor szintjétől függően nőhet. `fokválasztás: "alap_max"` (Támadó, Védő): a kiterjesztett listából
csak az első (alap, `fok: 3`) és az utolsó (MAX) fok marad (`getExtraFokok`). Elérhetetlen fokot (régi mentés,
Harcmodor-szint változás) a `useTaktikaInvalidation` az alap fokra állít.

Schema: `skálázható: true` + `konstansok.skálázható_taktika_max_fok[]`

Konstansok (konstansok.yaml):
```
skálázható_taktika_max_fok:
  - szint: 6, max_fok: 4
  - szint: 9, max_fok: 5
  - szint: 12, max_fok: 6
```

Kalkuláció:
```
alap_max_fok = def.fokok utolsó foka (mindegyiknél 3)
harcmodor_szint = a karakter legmagasabb Harcmodor szintje (bármely elem; a kézben lévő fegyvertől független)
max_fok = MAX(alap_max_fok, legmagasabb küszöb ahol harcmodor_szint >= szint)
```

Ha van `fortély_bővítés` IS (jelenleg nincs ilyen): előbb az fut, UTÁNA a skálázható cap truncál/extend.

Extra fokok módosítói: lineáris extrapoláció az utolsó definiált fok mintájából.
Pl. Támadó: alap 3 fok (TÉ:+1/VÉ:-2 … TÉ:+3/VÉ:-6), Harcmodor 9 → max 5 fok → 4.fok: TÉ:+4/VÉ:-8, 5.fok: TÉ:+5/VÉ:-10.

Implementáció:
- `taktika-helpers.ts` `getExtraFokok()`: harcmodor szint lookup → fokok extend/truncate
- `TaktikaFokPicker.tsx`: extra fokok kék ● jelölés (szín: `--color-kepzettseg`)
- `taktika-calc.ts` `calcTaktikaMods()`: `interpolateFokDef` with `hasBővítés = !!def.skálázható`
- `getTaktikaMods()`: ugyanígy, Aktív fül chip módosítók kijelzése

### 21.2 Harci Helyzetek

Harci helyzetek speciális Státuszok, amelyek Hatásokat okoznak (080_hatasok_es_statuszok.md).
Feltétel kulcs: `harci_helyzet:id`. Az Aktív fülön kiválaszthatók (picker overlay, csoportosítva).

Data layer: `data/sources/harci_helyzetek.yaml` → `tables/harci_helyzetek.json`
Schema mezők: név, id, infó, hatások[], csoport, rejtett, tiltja_taktikákat, lekerül[], kizár_helyzetek[], nullázza_helyzetek[], tiltott_fegyverfogások[], egy_kéz, tiltások[] + fegyver_foglyul (§42.4), fegyver_override (opcionális)

Picker csoportok (csoport mező): "pozitív" (zöld `#4caf50`), "semleges" (narancs `#ff9800`), "negatív" (piros `#f44336`), "távharc"
Rejtett elemek (rejtett: true): nem jelennek meg a picker-ben (automatikus/levezetett).
A helyzetek listája, `infó` szövege és gépi `hatások[]`-a: `data/sources/harci_helyzetek.yaml` (az md/065_01_01-03 és a távharci md-k gépi kivonata) - itt nem másoljuk. Példa-sor (szerkezet): `{név: "Hátulról támadás", id: hátulról, csoport: pozitív, hatások: [té_dobás előny +1, letilt ellenfél_pajzs_vé]}`. A hatás-mechanika: §42; a pár-szintű hatások: §44.4.

#### Kombinálási/tiltási szabályok

Data layer mezők:
  tiltja_taktikákat: bool - ha true, ÖSSZES taktika disabled amíg ez a helyzet aktív.
  lekerül: ["támadás" | "manőver"] - a tulajdonos ezen akciója után lekerül (harci helyzet és státusz is; `lekerülők` / `lekerülőkLe`, helyzet-helpers.ts). Webapp: villanó „Lekerül: ..." gomb (`LekerulGomb`) a rögzített támadás után a Harc fülön, ill. az aktív manőver végeredményénél (siker és kudarc); sim: automatikus. Pl. Orvtámadás: mindkettő (md/065_03_01, md/066_03).
    Implementált: Orvtámadás (true). lekerül: Orvtámadás, Meglepetés (mindkettő támadás + manőver). Hozzáadáskor aktív taktikák automatikusan törlődnek.
  kizár_helyzetek: string[] - id-kat tartalmaz. Ezen helyzetek nem adhatók hozzá / eltávolítódnak hozzáadáskor.
    Pl. Orvtámadás → ["hátulról", "meglepetés", "lovas_harc", "léglovas_harc", "harci_szekér"]
    Többfokú helyzetek: kölcsönösen kizárják egymást (blokkolt_1/2_*, leszorítva_1/2_*, vakharc_1/2_*, tűz_ruhán_1/2_*,
    láthatatlan_1/2_*, fegyverrántás_a/b_*, hajítás_*, ellenfél_beszorított / _hosszú_fegyverrel)
    (A `nullázza_helyzetek` más: a nullázott helyzet aktív marad, l. lent.)
    Id-konvenció párokra: `<alap>_<1|2>_<alnév>` ha fokozat, `<alap>_<a|b>_<alnév>` ha csak sorrend
    (a picker csoporton belül id szerint rendez).
  nullázza_helyzetek: string[] - id-k. Amíg ez a helyzet aktív, a felsoroltak `hatások[]`-a nem él (`effekt.ts hatóHelyzetek`).
    Vakharc sötétben → mindkét Láthatatlan; félhomályban → csak a részleges (md/065_03_01). A Vakharc Hátránya megmarad.
  Taktika megkötések (taktikak.yaml → megkötések[]):
    Fárasztás: harci_helyzet/tiltott/Fegyverhátrány,
              harci_helyzet/tiltott/Láthatatlan - részlegesen,
              harci_helyzet/tiltott/Láthatatlan - teljesen
    (Lég)Lovas roham, (Lég)Lovas támadás galoppból: harci_helyzet/szükséges/[lovas_harc, léglovas_harc] + fortély/szükséges/[lovas_harc, léglovas_harc]
    Roham, Öngyilkos roham: harcmodor/tiltott/Ostorharc + harci_helyzet/tiltott/Lovas harc, Léglovas harc
    Támadó: harci_helyzet/tiltott/Orvtámadás · Védő: …/Meglepetés, Orvtámadás · Támadás erőből: harcmodor/tiltott/Ostorharc
    1 támadás: támadások/min/2
    Kiértékelt típusok (taktika-megkotes.ts): harci_helyzet (tiltott/szükséges), fortély (szükséges), harcmodor (tiltott), támadások (min),
    távfegyver_kategória (szükséges). Informatív (nem kiértékelt): többes_harc (Kiváró), per_küzdelem (Öngyilkos roham max 1); a webappban mindkettő informatív, a headless sim érvényesíti (§44.4). A sim a Kiváró KÉ-átengedését (taktika `átengedi_ké`) és feltételes TÉ +3-át (`érvényesség: első_támadás_seb_nélkül`) is modellezi (sim_spec `kezdeményezés`, `beállít`).

### 21.4 Manőverek

Egy körben max 1 aktív manőver. MP költséggel hajtható végre. Nehézség [4;12] (lovas manővernél 0 is: Hátas táncoltatása).
Fázisok: M=Megakasztás, V=Végrehajtás, E=Ellenpróba.

A manőverek listája (id, típus, `nehézség`, `fázisok`, követelmények, helyzetfüggő módosítók, hatás): `data/sources/manoverek.yaml` (md/066_05 általános, 066_06 belharcos, 066_07 lovas) - itt nem másoljuk. Nehézség-tartomány: [4; 12], lovas manővernél 0 is.

A feloldás algoritmusa (fázissor, követelmények, MP, Helyzetfüggő módosítók, Ellenpróba, végeredmény): [§47](#47-manőver-feloldás-fázis-algoritmus).


note: A manőverek nem adnak statikus harcérték módosítókat - ellenpróba alapúak (Manőver Alap + MP + k10 vs Nehézség + ellenfél Manőver Alap).
      Kivétel: fortélyok amik manőver Ellenpróba bónuszt adnak (cél: `manőver:<id>`, mód: flat, +2):
        - Manőverfókusz: Fegyvertörés / Földrevitel / Lefegyverzés → az azonos nevű manőver
        - Manőverfókuszok: Szike → leütés_hátulról, precíz_támadás_páncéltalan, precíz_támadás_pontra
        - Manőverfókuszok: Belharcmozgás (belharcba_kerülés, belharcból_kibontakozás),
          Helyezkedések (mögékerülés, terelés), Kitörés (áttörés, felállás_földről),
          Nyúlcipő (átsiklás, kibontakozás)
        (Build-validált: a `manőver:X` cél X-e létező manőver id.)
      UI: AktivScreen Hatás pool "Manőver bónuszok" szekció gyűjti ezeket.
      Belharcos manőverek: Belharci helyzet szükséges (kivéve Belharcba kerülés).

#### Belharc rendszer összefoglaló

A Belharci helyzet egy semleges harci helyzet amelyet az Aktív fül picker-ből lehet aktiválni.
Aktiváláskor:
  - A Belharcos fortély feltételes módosítói (`feltétel: "harci_helyzet:belharci_helyzet"`) érvényesülnek:
    1.fok: KÉ+1, TÉ+2, VÉ+2; 2.fok: KÉ+2, TÉ+4, VÉ+4
  - Ha a karakter NEM rendelkezik Belharcos fortéllyal: a fenti bónuszok nem járnak,
    de a helyzet aktiválható (pl. "belekényszerítik")

  Belharcos (aki aktiválja):
    - Közelharc harcmodor kötelező (a fortély bónuszaihoz)
    - Belharcos fegyver (`belharcos_fegyver` extra, fegyverenként kiosztva: tőr, kés, puszta kéz, pajzsok, …)
      - tiltás `belharc_fegyver` (minden fegyverre él, az extra oldja fel)
    - Közelharc harcmodor - tiltás `belharc_harcmodor`
    - Puszta kéz harcértékei: TÉ=0, VÉ=0, SP=0, sebzés FP (1ÉP/5FP) - a Puszta kéz `puszta_kez_belharcban`
      extrája (feltétel: Belharci helyzet, hatás: TÉ/VÉ/SP override 0, alcél felszerelés:fegyver).
      Természetes fegyver fortéllyal az SP alap 1 marad (a fortély-SP override elsőbbsége, `fegyver-calc.ts → calcMódResult`).

  Nem belharcos (aki belekényszerül):
    - Saját harcmodor értékei maradnak (harcmodor bónusz jár)
    - Nem belharcos fegyverek (pl. kard): fegyver TÉ=0, VÉ=0 (testközelben nem forgatható)
    - Fegyver bármikor elejthető

  - Belharcos manőverek (Belharcba kerülés kivételével) mind előfeltételnek követelik a helyzetet

#### Fegyver override mechanizmus (harci helyzet → fegyver harcértékek nullázás)

Egyes harci helyzetek (`harci_helyzetek.yaml`) tartalmazhatnak `fegyver_override` mezőt, ami a fegyverek alapértékét cseréli (pl. Belharc: a nem belharcos fegyver TÉ/VÉ = 0). A kiértékelés **soronként** (kétkezesnél **kezenként**) történik: minden fegyver a SAJÁT hossza / harcmodora / extrái szerint - a feltétel a helyzet nevesített tiltására hivatkozik (§42.4 tiltás-keret).

```yaml
# harci_helyzetek.yaml példa:
- név: "Belharci helyzet"
  id: "belharci_helyzet"
  tiltások:
    - { id: "belharc_fegyver", leírás: "Belharcos fegyver extra kell",
        feltétel: [] }   # üres = minden fegyverre él; a belharcos_fegyver extra oldja fel
    - { id: "belharc_harcmodor", leírás: "Közelharc harcmodor kötelező",
        feltétel: [{ forrás: "fegyver.harcmodor", operátor: "!=", érték: "Közelharc" }] }
  fegyver_override:
    feltétel:
      - { forrás: "tiltás:belharc_fegyver", operátor: "==", érték: true }
    módosítók:
      - { cél: "TÉ", alcél: "felszerelés:fegyver", érték: 0, mód: "override" }
      - { cél: "VÉ", alcél: "felszerelés:fegyver", érték: 0, mód: "override" }
```

Kiértékelés (`engine/fegyver-effekt.ts → tiltásokFegyverre / fegyverOverrideÉrtékek`; fogyasztók: `calcFegyverResults(…,
alapOverride)` soronként - az alapérték a reactive számítás ELŐTT cserélődik, utána a fortély-SP override -,
`calcKétkezesHarc({alapOverride})` kezenként; a sor tiltásait a `jelölFegyverSorok` írja a `FegyverResult.tiltások`-ba):
```
FOR EACH fegyver (sor / kéz):
  tiltások = a helyzetek tiltásai, amelyek feltétele erre a fegyverre teljesül
             MÍNUSZ amit a fegyver extrája feloldott ({cél: "tiltás:<id>", mód: letilt}, teljesült extra-feltétellel)
  feltétel-halmaz = aktívFeltételek (globális tiltás-kulcsok nélkül) + "tiltás:<id>" a fegyver saját tiltásaira
  FOR EACH aktív helyzet, ahol feltételTeljesül(fegyver_override.feltétel):
    FOR EACH mod (mód override, alcél felszerelés:fegyver):   // §42.3 bázis-csere
      alap_<cél> → mod.érték
  FOR EACH a fegyver BIZTOSAN aktív extrájának hatása (mód override, alcél felszerelés:fegyver, al-feltétel nélkül):
      alap_<cél> → hatás.érték   // pl. Puszta kéz belharcban: TÉ/VÉ/SP 0 (több override: az utolsó)
  fegyver_mód_TÉ/VÉ/SP = a csere utáni alap → reactive fegyver_TÉ/VÉ/SP; Puszta kéz SP: Természetes fegyver felülír
  sor.tiltások = a fegyver aktív tiltás-id-i (fegyvertábla ⚠ jelzés)
```

#### Fegyver használati követelménye (`használat_követelmény`)

Fegyver-szintű lista (`fegyverek.yaml` / `fegyverek_fixed.json` → `fegyverek_v2.json`; szabály: md/068_01_01 Használat). Egy elem a manőver-követelmény alakja (§47.2) `erősség` nélkül, plusz a hiány következménye; mindnek teljesülnie kell:

```
{ típus: harci_helyzet | státusz | fortély | képzettség | kéz | tulajdonság | egyéb, név?, érték?, nincs?, leírás,
  hiány: tiltás | [{cél: TÉ|VÉ, mód: flat|szorzó, érték} | {cél: té_dobás, mód: hátrány, érték}] }
```

- Kiértékelés: `használatHiány` (`engine/harc/manover/kovetelmeny.ts`) a közös `követelményTeljesül`-lel; csak a BIZTOSAN hiányzó sort adja vissza (`egyéb` = KM dönt, sosem jelez). A `kéz` sort nem a közös kiértékelő, hanem maga a `használatHiány` dönti el: hiányzik, ha a fegyver az ügyesebb kézben van.
- `calcHarcComputed` a hiányzó sorok leírását a `FegyverResult.használatHiány`-ba írja. Csak figyelmeztet, dobni enged; a szimulátor nem ellenőrzi.
- `hiány: tiltás`: Garott (Orvtámadás vagy Belharci helyzet; két ép kéz = nincs Kéz státusz; 100% alatti lefedettség), Kopják (Lovas / Léglovas harc), hárítófegyverek (`kéz: gyengébb` = az ügyesebb kézben nem használható). Csak ez jelöli a fegyversort.
- `hiány: [hatás...]` = gyengébb használat, a hiányzó sorok összeadódnak (fokozatok):
  - `TÉ` / `VÉ`: csak pajzsnál (`pajzsVédelem`, §13), a `VÉ` hárítófegyvernél is (`calcFogás`, §27); validátor őrzi;
  - `té_dobás` Hátrány: bármely fegyvernél, a `collectDobásInfo` olvassa (§8 c). Ma ez a Min Erő (`tulajdonság`), amit a json_export állít elő; az adatlapon külön `Min Erő` mező, nem `Használat` sor.

Data layer (`data-types.ts → HarciHelyzetEntry`):
```typescript
fegyver_override?: {
  feltétel: { forrás: string; operátor: string; érték: unknown }[];
  módosítók: { cél: string; érték: number; mód: string }[];
};
```

note: A Kétkezes harc összesítő sorra is alkalmazódik (`calcKétkezesHarc` → ugyanaz a loop).

#### Fegyver-járulék post-szorzó (Beszorítva, md/065_03_03)

A `fegyver_override`-tól eltérő, rokon mechanika. A „fegyver TÉ/VÉ feleződik / nullázódik" büntetés
(Beszorítva harci helyzet) NEM a teljes TÉ/VÉ-re hat, hanem csak a **fegyver-járulékra**:

```
fegyver_járulék = fegyver alap hossz-járulék (alap_TÉ/VÉ) + Mesterfegyver + Idea
```

A karakter saját része (bázis, tulajdonság, harcmodor-szint, harci fortélyok) **érintetlen**.

```
FOR EACH cél ∈ {TÉ, VÉ}:
  rész = alap_<cél> + mf_<cél> + idea_<cél>          // a fegyver-járulék
  <cél> = <cél> - rész + alkalmazEffektek(rész, hatások)   // FLOOR (§42.3)
```

- Alcél: `fegyver_járulék` (`extrak.schema.yaml` `alcel_felszereles_enum`), szemben a `fegyver`
  bázis-csere alcéllel (az a reactive ELŐTT cseréli az alapot, ez UTÁNA szorozza a járulékot).
- Forrás: a `Beszorítható enyhén` (hossz 5 → járulék `szorzó 0.5`) / `Beszorítható nagyon`
  (hossz 7+ → járulék `override 0`) fegyver-extrák, `harci_helyzet:beszorítva` feltétellel.
  A Beszorítva helyzetnek magának nincs `hatások`-ja - a büntetés fegyverenként az extrákból jön.
- **Fegyverviszony**: ugyanez a két extra egy `{cél: "ellenfél_harci_helyzet:fegyverelőny", mód: szöveges}` hatást is hordoz:
  a Beszorítható fegyverrel beszorított fél Fegyverhátrányban van, az ellenfele Fegyverelőnyben, a fegyverhossztól függetlenül;
  ha mindkettő ilyen, mindkettő Fegyverazonosság (`talalat.ts` `beszorítvaFegyverviszony`, a fegyver-oldali jelzés:
  `fegyver-effekt.ts` `fegyverhátrányosExtra`). A sorrend a simben: hossz szerinti viszony → Beszorítva felülírás → Közrefogás
  (`sim/harc/fegyverviszony.ts` `hosszFegyverviszony`, `párFegyverviszony`). A webapp a viszonyt nem állítja automatikusan (a Fegyverviszony kézi
  választás: Harc fül gombja / harci helyzet választó); a Beszorítva helyzet infója (Aktív fül, harci helyzet sorai) írja le a játékosnak.
- Kiértékelés: `fegyver-effekt.ts` `fegyverJárulékHatások` (per-fegyver, kézenként; alkalmazza: `fegyver-calc.ts`), a hatás-precedencia
  az `extrak-effekt.ts` `alkalmazEffektek`-je (§42.3).

---

## §22 Státuszok és Hatások

Forrás: md/080_hatasok_es_statuszok.md, md/081_hatasok.md, md/082_statuszok.md

### 22.1 Modell (4 réteg)

| Réteg | Fájl / Forrás | Leírás |
|-------|------|--------|
| **Hatás mechanika** | `konstansok.yaml → effekt_módok` | Egységes effekt-módok (§42.2): flat, szorzó, override, max_limit, min_limit, előny, hátrány, enyhít, letilt, szöveges, scaled |
| **Célpontok** | `esemenyek.yaml` | Amire a hatás mechanika vonatkozhat: dobások, képességek, fizikai |
| **Hatások** | `hatasok.yaml` (paraméterezhető sablonok, build-idejű kifejtés, §22.4) | Elnevezett, magas szintű játékfogalmak: "Vérzés - erős", "Mozgás - képtelen", "VÉ veszteség duplázódik" stb. Minden Hatás = 1+ mechanika+cél kombináció. |
| **Státuszok** | `statuszok.yaml` | Állapotok fokozatokkal, amelyek Hatás(oka)t okoznak. |
| **Harci helyzetek** | `harci_helyzetek.yaml` | Speciális harci státuszok, amelyek szintén Hatás(oka)t okoznak. |

A lánc: **Státusz/Harci helyzet** → okoz **Hatás(oka)t** → minden Hatás leírható **mechanika+cél** párral.

#### Terminológia tisztázás

| Fogalom | Régi elnevezés (data) | Helyes jelentés |
|---------|----------------------|-----------------|
| Hatás mechanika típusok | `mód` (konstansok.yaml → effekt_módok) | Hogyan hat (kocka reroll, szorzó, letilt, max korlát) |
| Célpontok | "események" (esemenyek.yaml) | Mire vonatkozik a mechanika (TÉ dobás, Mozgás, Varázslás képesség) |
| **Hatások** | `hatasok.yaml` (build-validációs katalógus) | Magas szintű, elnevezett hatáscsomagok a szabályrendszerből (081_hatasok.md). Pl. "Harcképtelenség" = letilt(harci_képesség) + minden támadás ellened automatikusan sebző. CSAK build-validáció olvassa, a runtime nem (l. §22.4). |
| Státuszok | statuszok.yaml | Állapotok, amelyek Hatásokat okoznak (082_statuszok.md) |
| Harci helyzetek | harci_helyzetek.yaml | Harci státuszok, amelyek Hatásokat okoznak (065_01_*.md) |

#### Enyhítés szcenárió (fortély → hatás csökkentés)

```
Harci helyzet: "Blokkolt - erősen" → Hatás: "Hátrány-2 TÉ dobásra" + "Mozgás feleződik"
Fortély: "Harcos Elme 2.fok" → enyhít: Hátrány TÉ dobásra (-1 fokkal)
Eredmény: effektív Hátrány-1 TÉ dobásra (a fortély részben semlegesítette)
```

Ez a §16 feltételes fortély módosítók `enyhít` operátorával (már létező mechanika) valósul meg.
A fortély yaml `módosítók` listájában `mód: "enyhít"` + `cél` + `érték` határozza meg,
melyik hatás mechanikát/célt csökkenti.

### 22.2 Hatás mechanika típusok (`mód`)

Minden hatás-forrás (helyzet, státusz, taktika, `hatasok.yaml`, fortély, extra) ugyanazt a `mód` kulcsot
használja, a `konstansok.yaml → effekt_módok` enumból (§42.2). A duplázás `{mód: szorzó, érték: 2}`,
a felezés `{mód: szorzó, érték: 0.5}`; a halmozás globális szabály (§42.3). A megjelenítési név (Duplázás/Felezés)
a mód + érték párosból adódik.

### 22.3 Célpontok (esemenyek.yaml)

```yaml
célpontok:  # (yaml-ban: események - legacy elnevezés)
  # harci: ké_dobás, té_dobás, cé_dobás, manőver_ellenpróba, sebzésdobás, támadások_száma, vé_veszteség, vé_csökkentés
  # próba: tulajdonságpróba, képzettségpróba, szociális_próba, szellemi_próba, fizikai_próba, nem_harci_próba, érzék_próba, mágiaellenállás, mágia_akarata
  # fizikai: mozgás, beszéd
  # képesség: fortély, harci_képesség, varázslás, pszi, antyssjárás
  # egyéb: általános
```

#### Próba-kategóriák (md/010_11 "Ökölszabály: Próba-kategóriák", 2026-11-25)

A próba-célpontok definíciója a célponton él (`esemenyek.yaml`, opcionális mezők, séma: `esemeny.yaml`), a fogyasztók innen olvassák.
Próba-célnak a `csoport: próba` események számítanak (`statusz-proba.ts`: nincs kódbeli id-lista).

| Célpont | Definíció | Fogyasztó |
|---|---|---|
| `fizikai_próba` | `tulajdonság_kategória: fizikai` → `tulajdonságok` (build) | `statusz-proba.ts` (a dobás Tulajdonsága; Tulajdonság- és Képzettségpróbán), `felszereles.ts` `fizikaiTulajdonság()` (felszerelés-Hátrány) |
| `szellemi_próba` | `tulajdonság_kategória: szellemi` → `tulajdonságok` (build) | `statusz-proba.ts` (a dobás Tulajdonsága) |
| `érzék_próba` | `tulajdonságok: [érzékenység]` | `statusz-proba.ts` (a dobás Tulajdonsága; alkategóriás státusz: a választott érzék) |
| `szociális_próba` | `képzettségek: [befolyásolás, etikett, emberismeret]` | `statusz-proba.ts` (csak Képzettségpróba) |
| `nem_harci_próba` | `kizárt_csoportok: [harci]` | `statusz-proba.ts` (csak Képzettségpróba; md/010_11 definiálja, státusz jelenleg nem használja) |

Cél-szemantika a próba-számításban (`statusz-proba.ts` `hatásVonatkozik`, 2026-11-25):
- `képzettségpróba` → minden Képzettségpróba; `tulajdonságpróba` → minden Tulajdonságpróba.
- `alcél: képzettség:<id>` → csak az a képzettség (Képzettségpróbán); `alcél: tulajdonság:<kulcs>` → csak az a Tulajdonság
  Tulajdonságpróbáján (pl. Trauma: Önuralom / Érzékenység, Zavar: Gyorsaság / Ügyesség, Késztetés: Önuralom). Az azzal a
  Tulajdonsággal dobott Képzettségpróbára NEM hat.
- `szociális_próba` + `alcél: tulajdonság:<kulcs>` → csak az azzal a Tulajdonsággal dobott szociális Képzettségpróba
  (Trauma: Önuralom / Érzékenység használatakor).
- `szituációs: true` (előny / hátrány sor): helyzetfüggő, KM dönti (pl. Hangulat: kreatív / koncentráció, Eszmélet:
  Fájdalomtűrés áfiumtól, Áldott / Átkozott Tulajdonság: feltétel esetén, Átkozott viselkedés). NEM számít a `szint`-be: a
  `calcStátusz…PróbaEH().szituációs` listában jön, a próba popup kapcsolható sorként mutatja (alapból ki, `SzituaciosEHLista`).
- `fizikai_próba` / `szellemi_próba` / `érzék_próba` → a dobáshoz választott Tulajdonság benne van a célpont listájában
  (Tulajdonság- és Képzettségpróbán is). Képzettségpróbán Tulajdonság-választás előtt nem hatnak (a dobáshoz úgyis kell).

Harcképtelen (`letilt harci_képesség`: Harcképtelenség, Mozgás - képtelen; md/081): `harcképtelenForrások()`
(`combat-roll-info.ts`, „Forrás: Hatás" feliratok). Nem üres → a Támadó dobás (TÉ chip, Próba-hub), az aktív Manőver és a
Célzó dobás helyett `TiltvaInfoPopup`; passzív Manővernél `könnyítettFázisok(…, harcképtelen)` → a Megakasztás (auto kudarc)
és a Végrehajtás (az ellenfél auto sikere) kimarad, csak az Ellenpróba; a KÉ dobás engedélyezett; VÉ box ⚠. A többi tiltás
(`varázslás`, `pszi`, `beszéd`) csak felirat (nincs hozzá dobás a webappban); a `mozgás` tiltása a Lövéskitérést zárja ki (§17.8).

Nem támadhat (`letilt té_dobás` / `cé_dobás`): bármely aktív forrás (harci helyzet, taktika, státusz, fortély) `hatások` sora. Egyetlen kiértékelő:
`tiltók(cél, …)` (`combat-roll-info.ts`) → `{forrás, szöveg}` lista (szöveg: a hatás `megjegyzés`-e, taktikánál ennek hiányában a taktikáé); ugyanez adja a
`mozgás` tiltását (§17.8). Forrás: Teljes Védekezés, Leszorítva - tehetetlen; csak a kézben lévő tiltott fegyverrel (`feltétel: "tiltás:<id>"`, §42.4):
Leszorítva - harcol, Fegyver lánccsapdában, Lovas / Léglovas harc. Webapp: a Támadó / Célzó dobás helyett `TiltvaInfoPopup` „Nem támadhatsz"
(„Felülbírál" után dobható, a tiltás ⚠ sorként látszik); ha a popupon belül kapcsolják be, ott nem enged dobni; passzív
Manővernél a Megakasztás kimarad (`fázisokMegakasztóNélkül`, md/066_04). Sim: a támadás / lövés SimHiba, a Megakasztás elmarad,
az automata harc puszta kézre vált, ha úgy támadhat, különben passz. A tiltó szöveget NE ismételd a `megjegyzés_dobásra` mezőben.

Manőver nem végezhető (`letilt manőver`, md/081): bármely aktív forrás (harci helyzet, taktika, státusz, fortély) `hatások` sora tilthatja az aktív
manővert; harci helyzetnél és taktikánál `kivéve: [manőver-id]` = ezek mégis végezhetők (build-gate: létező id, csak `letilt manőver` mellett).
Egy adott manőver tiltása harci helyzetnél: `letilt` + cél `manőver:<id>` (build-gate: létező id). Pl. Helyhez kötve: Átsiklás, Mögékerülés, Áttörés; Leszorítva - harcol: ugyanezek + a két kibontakozás.
Egyetlen kiértékelő: `manőverTiltásOka()` (`combat-roll-info.ts`) = a `letilt manőver` hatások, Végrehajtás fázisnál a `letilt té_dobás` is (pl. leszorítva tőrrel), majd a manőver Erős `harci_helyzet` követelménye
(`helyzetKövetelményHiány`); a visszaadott szöveg a tiltás oka. Webapp: a `ManoverPicker` szürke sora (aktív mód); sim: a `manőver` lépés SimHiba.
Passzív részvétel (Ellenpróba) változatlan. Új tiltás = új adatsor, kód nem kell. A `99`-es Helyzetfüggő sorok külön maradnak (a dobás
módosítói közt látszanak, a páncéltól / fegyvertől is függhetnek).
Forrás: Teljes Védekezés taktika (kivéve a két kibontakozás), Leszorítva - tehetetlen harci helyzet (kivéve a Leszorításból kijövetel; `letilt té_dobás` / `cé_dobás` + `max_limit 1 támadások_száma`: az egy támadás csak erre a manőverre költhető).
Minden támadás elvesztése (md/081): `max_limit 0 támadások_száma` (a Többszörös támadás elvesztése `max_limit 1` párja).

API: `calcStátuszPróbaEH(…, képzettség, csoport, érzék?, tulajdonság?)` (`képzettségPróbaÁllapot`: a választott Tulajdonság),
`calcStátuszTulajdonságPróbaEH(…, tulajdonság, érzék?)` (TulajdonsagProbaPopup: Előny/Hátrány alapszint = felszerelés +
státusz, forráslista, automatikus kudarc, érzék-chip sor Érzékenység-próbánál), `próbaÉrzékek(…, képzettség | null, csoport,
tulajdonság?)`.

**Tulajdonság-kategóriák** (md/010_05_01_00, 2026-11-28): az egyetlen forrás a `konstansok.yaml` → `tulajdonság_kategóriák`
(`fizikai`: erő, edzettség, ügyesség, gyorsaság; `szellemi`: intelligencia, emlékezet, önuralom, érzékenység). Ebből derivált
(`gen/tulajdonsag.py`): a `konstansok.json` → `tulajdonság_sorrend` (fizikai, majd szellemi; a webapp Tulajdonság-listái, a
Képzettségpróba popup oszlopa, a faj-keret validáció) és az esemény `tulajdonság_kategória: <kat>` → `tulajdonságok` lista (az
`esemenyek.json`-ban csak a lista van). A `felszereles.ts` `fizikaiTulajdonság()` közvetlenül a kategóriát olvassa. Az
`url-share.ts` `TULAJ_ORDER` szándékosan rögzített literál (link-formátum); teszt őrzi, hogy egyezik a `tulajdonság_sorrend`-del.

Build-gate: `tulajdonsag_kategoria_hibak` - a két kategória átfedés nélkül, pontosan lefedi a karakter-séma 8 Tulajdonságát;
`esemeny_kategoria_kifejt` - ismert kategória, `tulajdonság_kategória` és `tulajdonságok` egyszerre nem; `validate_esemenyek` -
a mezők csak `próba` csoportú célponton, a tulajdonság-kulcs (karakter-séma), a képzettség-id és a csoport
(`konstansok.képzettség_csoportok`) létezik. Negatív tesztek: `gen/test_gates.py`.

Nyitott: az Áldott / Átkozott Tulajdonság `szöveges` (a státusz-választóban nem adható meg, melyik Tulajdonság).

### 22.4 Hatások (hatasok.yaml) - paraméterezhető sablonok (2026-11-25)

Elnevezett, magas szintű hatáscsomagok (081_hatasok.md), **paraméterezhető sablonként**. Forrás: `data/sources/hatasok.yaml`.
A státuszok (`statuszok.yaml`) a Hatás id-jére hivatkoznak (`hatás: <id>` + paraméterek); a **build** (`data/gen/hatas_sablon.py`,
az `aktiv_ful.py` hívja) kifejti a sablon `mechanika`-ját a futó mód/cél effekt-sorokra. A webapp a kifejtett sorokat kapja
(`statuszok.json` alakja változatlan), kiegészítve: `hatás_id`, `hatás_név` (a kitöltött 081-es név, pl. "Hátrány-1",
"Taktika kötelező: Védő taktika (3)"). A `hatasok.yaml`-nak továbbra sincs JSON kimenete.

Sablon mezői:
- `id`, `név` (`{param}` helyőrzővel), `leírás`
- `paraméterek` (opcionális): `{név: {típus, opcionális?, értékek?, csoport?}}`; típus: `szám` (`értékek`: megengedett lista) |
  `célpont` (esemenyek.yaml id, `csoport`: megengedett csoportok, `célpontok`: csoporton kívül megengedett id-k) | `taktika` (taktikak.yaml id) | `taktika_fok` (≥1 vagy `"MAX"`) |
  `fortély` (fortély-id)
- `mechanika`: effekt-sorok; `"{param}"` = a paraméter értéke, részleges helyőrző (`"fortély:{fortély}"`) a nyers id-vel töltődik
- `szöveg` (opcionális): `szöveges` mechanikánál a kifejtett sor `megjegyzés`-e; a státusz `megjegyzés`-e " - " után hozzáfűződik
  (enélkül a státusz megjegyzése megy át); `megjegyzés_kötelező` (opcionális, pl. `narratív`)
- A státusz-sor `alcél`, `megjegyzés` és `szituációs` mezője minden Hatásnál átmegy. Nincs összevonás (2026-11-25): az ismétlődő tiltó /
  szorzó / max-korlát / szöveges sor ugyanazt adja, és a megjelenítésben mindkét Hatás látszik (pl. Harcképtelenség + Mozgás -
  képtelen). Összeadódó mód (előny, hátrány, enyhít, flat, scaled, override) ismétlése ugyanarra a célra + alcélra: gate-hiba.
  A `hatás_név` célpont-paraméteres Hatásnál a cél nevét is tartalmazza (pl. "Hátrány-1: TÉ dobás", "Automatikus kudarc: Szociális képzettségpróba").

Build-gate (`hatas_sablon.py`): `sablon_hibak` (id egyedi, név, paraméter-típus / célpont-csoport, mechanika mód / cél, deklarált
helyőrzők) + `kifejt_statuszok` (ismeretlen Hatás, ismeretlen / hiányzó paraméter, nem megengedett érték, célpont-csoport,
taktika / fortély id, taktika-fok, kötelező megjegyzés; `hivatkozas_kotelezo`: nyers `mód:` sor tiltása). Negatív tesztek:
`gen/test_gates.py`.

| id | Név (kitöltött) | Paraméterek | Mechanika |
|----|-----------------|-------------|-----------|
| előny | Előny+{érték} | érték 1/2, cél (harci/próba/képesség) | előny {érték} → {cél} |
| hátrány | Hátrány{érték} | érték -1/-2, cél (harci/próba/képesség) | hátrány {érték} → {cél} |
| automatikus_kudarc | Automatikus kudarc | cél (próba + `ké_dobás`) | letilt {cél} (KÉ: `collectKéDobásInfo().automatikusKudarc` → KeDobasPopup: nincs dobás, utolsónak cselekszik a körben) |
| automatikus_próba | Automatikus Tulajdonság/Képzettségpróba | cél (próba) | szöveges {cél} |
| beszéd_zavart / beszéd_némult | Beszéd - zavart / némult | - | szöveges / letilt beszéd |
| érzék_hátrány | Érzék - Hátrány{érték} | érték -1/-2 | hátrány {érték} → érzék_próba |
| érzék_kioltott | Érzék - automatikus kudarc | - | letilt érzék_próba |
| fortély_letiltás | Fortély hatás letiltása: {fortély} | fortély | letilt fortély (alcél fortély:{fortély}) |
| antyssjárás_elvesztése | Antyssjárás elvesztése | - | letilt antyssjárás |
| fp_s1 / fp_s2 | FP S1 / FP S2 | - | szöveges általános |
| harcképtelenség | Harcképtelenség | - | letilt harci_képesség |
| mozgás_feleződik / lecövekelt / képtelen | Mozgás - … | - | szorzó 0.5 / letilt mozgás / letilt mozgás + harci_képesség |
| pszi_elvesztése | Pszí használat elvesztése | - | letilt pszi |
| taktika_kötelező | Taktika kötelező: {taktika} taktika{fok} | taktika, fok? | szöveges harci_képesség (+ a taktikát a `kötelezőTaktikák` automatikusan aktiválja, §21.1) |
| támadás_elvesztés_1 / _többszörös | 1 támadás / Többszörös támadás elvesztése | - | flat -1 + min_limit 1 / max_limit 1 támadások_száma |
| szabad_varázslás_elvesztése / varázslás_elvesztése | Varázslás: szabad … / Varázslás képesség elvesztése | - | szöveges / letilt varázslás |
| vé_veszteség_duplázódik | VÉ veszteség duplázódik | - | szorzó 2 vé_veszteség |
| vé_csökkentés_bónusz | VÉ csökkentés bónusz +{érték} | érték | flat vé_csökkentés |

VÉ csökkentés bónusz plafon (md/081): a harci helyzetek `vé_csökkentés` flat bónuszainak összege legfeljebb `konstansok.vé_csökkentés_bónusz_max` (3). A `calcHarcComputed` a `helyzetVéCsökkentés` bontáshoz egy negatív „Bónusz max +3" sort fűz, ha az összeg túllépi; így minden fogyasztó (VÉ csökkentés popup, Fárasztás) a vágott összeget kapja. A fortély-eredetű bővítéseket (pl. Fárasztás fortély) a plafon nem érinti.
| vérzés_közepes / erős | Vérzés - … | - | szöveges általános |
| narratív | (a státusz megjegyzése) | cél | szöveges {cél} |

Fogyasztó a `fortély_letiltás`-ra (2026-11-25): `engine/effekt.ts` `státuszLetiltottFortélyok` → a `gyűjtFortélyEffektek` (és a
taktika-letiltás) kihagyja a letiltott fortély módosítóit / alapesetét; a Harc fül `SessionToggles` a kapcsolós fortélyt
letiltja és kikapcsolja (hint: "<státusz>: Fortély hatás letiltása"). Pl. Fizikai (3) → Harci akrobatika.

### 22.5 Státusz struktúra (statuszok.yaml)

```yaml
státuszok:
  - név: "Rosszullét"
    kategória: "fizikai"          # fizikai | szellemi | mágikus
    # id: "rosszullét"            # kötelező hivatkozási kulcs (session, feltételek); a fenti példa a forrás-alak
    többszörös: false             # true = több példány egyszerre
    alkategóriák: []              # pl. Érzékvesztés: érzékenként
    fokok:
      - fok: 1
        alcím: "Közepes"
        hatások:                   # Hatás-hivatkozások (hatasok.yaml sablon + paraméterek, §22.4)
          - { hatás: "hátrány", érték: -1, cél: "ké_dobás" }
          - { hatás: "hátrány", érték: -1, cél: "té_dobás" }
```

Hatás-sor mezői (forrás): `hatás` (kötelező, hatasok.yaml id) + a sablon paraméterei + opcionális `alcél`, `megjegyzés`.
Nyers `mód:` sor (sablon nélkül) a `statuszok.yaml`-ban nem megengedett (build-gate, 2026-11-25). Narratív KM-tartalom:
`{hatás: narratív, cél: <célpont>, megjegyzés: "..."}`.

Kifejtett sor (`tables/statuszok.json`, a webapp ezt olvassa): `mód`, `érték?`, `cél`, `alcél?`, `megjegyzés?`, `hatás_id`, `hatás_név`
(l. §22.4). A régi alak (`mód` / `érték` / `cél` közvetlenül a forrásban) a kifejtett JSON alakja maradt.

### 22.6 Session

`session.aktív_státuszok: string[]` - formátum (2026-11-25): `"<id> (fok)"` vagy `"<id>: <alkategória> (fok)"`, pl.
`"félelem (2)"`, `"érzékvesztés: Látás (2)"`, `"átkozott_képzettség: lexikum (1)"`. A hivatkozás a státusz `id`-je (statuszok.yaml);
a megjelenítés a `név` + az alkategória címkéje (`alkategória_címkék`). Kód: `engine/statusz.ts` (`parseStátusz`, `státuszKulcs`,
`státuszCímke`, `választhatóAlkategóriák`, `státuszFelvehető`, `aktívStátuszIdk`). Automatikák: `sérült (N)` (useSérültStátusz),
`fizikai (N)` (useAkadalyStatusz) - közös logika `autoStátuszLépés` / `autoStátuszSession`: érvényes fok = max(kézi, forrás)
(md/082: egy fok aktív, a magasabb érvényes); `session.auto_státuszok.<id> = { fok, alatta }` nyilvántartja a felülírt kézi
fokot, a forrás megszűnésekor (0) az áll vissza; a lépések közti kézi módosítás az új `alatta`. Csak a forrás-fok
változásakor fut. Extra-feltétel `{típus: státusz, név: <id>}` a felvett státuszok id-halmazán.

#### Alkategória (felvételkor választott paraméter, 2026-11-25)

A státusz `alkategóriák` listája (vagy `alkategória_forrás: tulajdonságok | képzettségek` → a build tölti ki, + `alkategória_címkék`)
a felvételkor választandó érték. A hatás-sorban a `{alkategória}` helyőrző (paraméter-érték vagy alcél) a build után változatlan
marad a JSON-ban; a `gyűjtStátuszEffektek` a felvett alkategóriával tölti ki (alcél, megjegyzés). Példák:
- Érzékvesztés: `érzék_hátrány` `érzék: "{alkategória}"` → `alcél: érzék:Látás` (Látás / Hallás / Szaglás / Tapintás / Ízlelés)
- Áldott / Átkozott Tulajdonság (`alkategória_forrás: tulajdonságok`, többszörös): `alcél: "tulajdonság:{alkategória}"`
- Áldott / Átkozott Képzettség (`alkategória_forrás: képzettségek`, többszörös): `alcél: "képzettség:{alkategória}"`; a képzettség-id
  a specializációkra is hat (`képzettség:harcmodor` → `harcmodor/kardvívás`)

Gate: a helyőrző csak alkategóriás státuszban; minden alkategória érvényes a paraméterre / alcélra; `alkategóriák` és
`alkategória_forrás` egyszerre nem. Egy alkategória státuszonként egyszer vehető fel (a választó nem kínálja újra).

**Szabad szöveg** (`szabad_szöveg: <max hossz>`, 2026-11-26): lista helyett kötelező szabad szöveg a felvételkor (Áldott / Átkozott
Szakrális bélyeg: `30`). A session-ben alkategóriaként tárolódik (`"áldott_szakrális_bélyeg: Domvik érintése (1)"`), és csak a
`{alkategória}` helyőrzőn át, a megjegyzésben jelenik meg (`"Aurádon egy szakrális bélyeg tündököl: {alkategória}"`); a `státuszCímke`
nem írja ki (redundáns lenne). Felirat: a csak fokszámot ismétlő alcím („N. fok", `alcímCsakFok`) nem jelenik meg a fokszám mellett.
Gate: pozitív egész; `alkategóriák` / `alkategória_forrás` mellett nem állhat. Nem többszörös → egyszer vehető fel.

### 22.7 Webapp megjelenítés

- Aktív fülön: választó (kategória → státusz → alkategória, ha van: érzék / Tulajdonság / képzettség-csoportonként, ill. `szabad_szöveg`-nél kötelező szövegmező → fok)
- Chip megjelenítés: "Félelem (2) - Rettegés" + ✕ törlés
- Koppintás (Játék mód): hatások listája lenyílik (accordion)

### 22.8 Hatás pool (Aktív fül) - "Státuszok" szekció

Per-státusz és per-taktika megjelenítés (nem aggregált):

Formátum:
- **Taktika neve (fok)** halvány kék (`#90caf9`) - alatta soronként a hatásai
- **Státusz név (fok) alcím** gesztenye/bordó (`#cd7c6f`) - alatta soronként a hatásai fehéren

Hatás sor formázás (`components/formatters.tsx` `fmtHatás` / `hatásFeliratok`, 2026-11-25):
- Státusz-hatás (`hatás_név` van): a Hatás neve (+ ` (<alcél neve>)` képzettség / Tulajdonság szűkítésnél, + ` - <megjegyzés>`),
  pl. "Mozgás - feleződik", "Előny+1: Képzettségpróba (Fájdalomtűrés) - áfiumok, …". Alkategóriás státusznál a `{alkategória}`
  helyőrzőt a felvett alkategória címkéje tölti ki (`engine/statusz.ts` `hatásKitöltve`). Az egymás után ismétlődő felirat
  (több mechanika-sorból álló Hatás) egyszer jelenik meg.
- Egyéb (taktika-hatás, `hatás_név` nélkül), módonként:
- `szöveges`: csak a `megjegyzés` szöveg (cél nem jelenik meg)
- `letilt`: "❌ Letiltva: {cél név}"
- `előny`/`hátrány`: "Előny+N: {cél név}" / "Hátrány-N: {cél név}"
- `duplázás`/`arányos`: "×N: {cél név}"
- `max_limit`: "max N: {cél név}"
- `min_limit`: "min N: {cél név}"
- `enyhít`: "Enyhítés+N: {cél név}"

note: A pool informatív - a KM alkalmazza. Nincs aggregáció (minden státusz/taktika saját blokkban).

### 22.9 Validáció (build-time)

- `validate_hatasok_katalogus()`: mechanika típus id egyediség, kötelező mezők, mód enum, célpont id → esemenyek
- `validate_esemenyek()`: célpont id egyediség, kötelező mezők, csoport enum
- `validate_statuszok()`: referenciális integritás (hatás → mechanika id, cél → célpont id)

note: `státusz:` feltétel prefix: a konstansok.feltétel_prefixek része, de a harc-oldali aktívFeltételek Set
      NEM tölti fel (a státuszok a próba-EH ágon és a vé_veszteség szorzóban hatnak) - jövőbeli.

### 22.10 Fortély módosítók és Hatás mechanika kapcsolata

Két párhuzamos rendszer - szándékosan elkülönített:

| Rendszer | Cél referencia típus | Mechanizmus | Példa |
|----------|---------------------|-------------|-------|
| Fortély `módosítók` (flat/scaled/előny) | Harcértékek: `TÉ`, `VÉ`, `KÉ`, `SP`, `harckeret`, képzettségnevek | Fix numerikus módosítók, reactive engine számol | Mesterfegyver: TÉ:+3 |
| Fortély `módosítók` (enyhít) | `esemenyek.yaml` id-k | Státusz/Helyzet Hatásainak csökkentése | Testőr: vé_veszteség enyhít |
| Státusz/Helyzet `hatások[]` | `esemenyek.yaml` id + `mód` (effekt_módok) | Előny/Hátrány kocka-reroll + letilt/szorzó | Félelem(2): hátrány -2 té_dobás |

A fortély `mód: "enyhít"` az egyetlen pont ahol a két rendszer találkozik:
- A fortély az `esemenyek.yaml` id-jével hivatkozik a célpontra
- A Státusz/Helyzet `hatások[]` ugyanazt az id-t célozzák
- Az enyhítés csökkenti a célra vonatkozó negatív hatás fokát

Cél referencia konvenció:
- Harcértékek (nagybetűs): `TÉ`, `VÉ`, `KÉ`, `CÉ`, `SP`, `SFÉ` → fortély flat/scaled módosítók céljai
- Dobások/képességek (snake_case): `té_dobás`, `vé_veszteség`, `mozgás` → esemenyek.yaml id-k (Hatás mechanika + enyhít)
- Speciális engine változók: `harckeret`, `fegyverhossz`, `MGT_TÉ_büntetés` → csak fortély flat
  (a `fegyverhossz` a Lovas/Léglovas harc "Fegyverméretre +2" bónusza, képzetlenül is, l. lovas_harc.md;
  az `MGT_TÉ_büntetés` a Merevvértviselet merevvért-TÉ-büntetés csökkentése).
  A pajzs TÉ büntetés NEM fortély-cél, hanem a pajzs használati követelményének hiánya (§13).
- Manőver célok: `manőver:{id}` → fortély bónuszok manőverekhez


---

## §23 Több támadás TÉ levonás

Ha egy fegyverrel >1 támadás lehetséges (harckeret/sebesség alapján), minden támadásra fix TÉ levonás jár.

```
konstansok.több_támadás_TÉ_levonás: -3
```

Alkalmazás: `fegyver_támadások > 1` → TÉ + több_támadás_TÉ_levonás (megjelenítési rétegben: HarcFegyverTable
→ computeTÉ, `harcFejlécÉrtékek`, `harcRészletek`; NEM a fegyver_TÉ reactive szabályban).
Az "1 támadás" taktika `TÉ: +3` módosítója generikusan kioltja (taktikaMods-on keresztül).
Megakasztásra a levonás nem hat (md/066_04): `harcFejlécÉrtékek().megakasztásTÉ` = TÉ a levonás nélkül (1 támadás taktikával = `aktívTÉ`). Ezt
mutatja a Manőver popup passzív módban, és ezzel számol a sim.

---

## §24 Kalkulált feltételek (fortély módosítókban)

A fortély módosítók `feltétel` mezője kétféle lehet:

### String feltétel (session dispatch)
```yaml
feltétel: "taktika:roham"
```
Az aktív taktikák/helyzetek `feltétel_kulcs` értékéből + a `fegyverfogás:{session.fegyverfogás}` értékből épül az `aktívFeltételek` Set.

### Strukturált feltétel (kalkulált)
```yaml
feltétel:
  - { forrás: "páncél_merev", operátor: "==", érték: true }
  - { forrás: "páncél_lefedettség", operátor: ">=", érték: 70 }
```
Lista elemek ÉS kapcsolatban. Forrás lookup sorrend:
1. `session` mezők (aktív_páncél, harci_akrobatika, stb.)
2. `computed` (reactive engine eredmények: páncél_merev, páncél_lefedettség, stb.)
3. `ctx` (buildContext input értékek)

Operátorok: `==`, `!=`, `>=`, `<=`, `>`, `<`
Boolean↔number normalizálás: `true` = 1, `false` = 0 (reactive engine number-ként számol).

Érintett fortélyok (fortelyok.json, strukturált feltételű módosítók):
- Merevvértviselet fok 3 (VÉ): `páncél_merev == true` ÉS `páncél_lefedettség >= 70`
- Kétkezesség fok 1 (harckeret): `fegyverfogás:kétkezes == true`
- Belharcos fok 1-2 (KÉ/TÉ/VÉ): `harci_helyzet:belharci_helyzet == true` ÉS `tiltás:belharc_harcmodor == false`
  ÉS `tiltás:belharc_fegyver == false`. A TÉ/VÉ/SP/harckeret fortély-módosítók SORONKÉNT értékelődnek ki
  (`calcHarcComputed` → `calcFegyverResults({ …, fortélyMods: fDef => … })`): a `fegyver_kategória:` és `tiltás:` kulcsok a sor
  fegyverére vonatkoznak (Belharcos: csak a nem tiltott sor; Pajzshasználat `fegyver_kategória:pajzs`: csak a pajzs sora).
  A KÉ és a kétkezes eredmény a kézben lévő fegyver(ek) kulcsaival (kétkezesnél bármelyik kéz tiltása elég, §42.4)

### Session toggle fortélyok

Fortély yaml-ban `session_toggle: true` → Aktív fülön toggle gomb jelenik meg.
A fortély TÉ/VÉ módosítói csak akkor aktívak, ha a session toggle be van kapcsolva.
A manőver bónusz módosítók mindig aktívak (toggle-től független).

Session kulcs: a fortély **id**-je, ami a `Session` egy boolean mezője (pl. `session.harci_akrobatika`; `SessionBoolKulcs`).
Olvasás: `engine/utils.ts → fortélyToggleAktív(session, id)`. Build-gate (`data/gen/validators.py → session_toggle_hibak`):
minden `session_toggle: true` fortély id-je boolean mezőként szerepel a `data/schemas/karakter.yaml` session-szekciójában.

Jelenlegi session_toggle fortélyok:
- Harci akrobatika → `session.harci_akrobatika` (TÉ/VÉ flat +1/+2/+3 fokonként). A toggle a fortély AKTUÁLIS fokának fegyver v2 követelményeiből (fok-függő) tilt: `páncél_hajlékonyság` (nem_merev), `max_effektív_mgt` (1-2. fok: 5, 3. fok: 10, Erő-korrigált MGT-n), `max_össz_fegyverméret` (3). Hiányzó feltétel → hint (SessionToggles.tsx). Lásd §25.

### Feltétel kiértékelés implementáció (engine/feltetel-eval.ts)

A centralizált feltétel-kiértékelő: `engine/feltetel-eval.ts → createFeltételEvaluator(aktívFeltételek, session,
computed, ctx, stringCtx)`, hívója a `engine/harc/harc-computed.ts`:

```typescript
// getFeltételÉrték: érték lookup sorrend
function getFeltételÉrték(forrás: string): number | boolean | string | undefined {
  1. aktívFeltételek Set (taktikák, helyzetek, fegyverfogás, fegyver_kategória kulcsok)
  2. session mezők (aktív_páncél, harci_akrobatika, stb.)
  3. computed (reactive engine eredmények: páncél_merev, páncél_lefedettség, stb.)
  4. ctx (buildContext input értékek)
  5. stringCtx (páncél_alap, páncél_kidolgozottság, aktív_fegyver_harcmodor)
  6. prefix:érték format → false (ha nincs a Set-ben)
}

// feltételTeljesül: string vagy strukturált feltétel
function feltételTeljesül(feltétel: unknown): boolean {
  - üres/"" → true (mindig aktív)
  - string → aktívFeltételek.has(feltétel)
  - lista [{forrás, operátor, érték}] → mindegyik ÉS: getFeltételÉrték(forrás) OP érték
}
```

Az `aktívFeltételek` Set tartalma (`engine/feltetelek.ts → buildAktívFeltételek`):
- `fegyverfogás:{session.fegyverfogás}`
- per aktív taktika: `taktika_def.feltétel_kulcs` (pl. `"taktika:támadó"`)
- per aktív helyzet: `helyzet_def.feltétel_kulcs` (pl. `"harci_helyzet:lovas_harc"`)
- `fegyver_kategória:<kategória>`: a kézben lévő fegyveré (`calcHarcComputed` → `harciFeltételek`)

## §25 Fortély követelmények

Source of truth a fortélyok yaml `követelmények` mezőjéhez.

Generálás: `generate_tables.py` → `fortelyok.json` (fokok[].követelmények lista átpasszolva).
UI validáció: `fortelyok/helpers.ts → checkKövetelmények` (FortelyRow; runtime ellenőrzés karakter adatok ellen).
A nem gépi feltételek (faj háttér, leíró háttér, társ) a `követelménytext`-ben élnek, nem a `követelmények`-ben.

Szöveges-only build-gate (`data/gen/fortelyok.py`, 2026-10-18): ha egy fok `követelménytext`-je nem üres, de gépi
`követelmények`-e nincs, a fok `követelmény_text_only: true` jelölése kötelező (tudatos döntés: használati feltétel,
körönkénti próba, KM-mérlegelés - Kínokozás 1-2, Körkörös harc 1, Éneklés 1); jelölés nélkül build hiba. A jelölés gépi
követelmény mellett vagy szöveg nélkül szintén hiba (elavult jelölés). A jelölés nem kerül a JSON-ba (az app nem olvassa).

Típusok (felvételi gate):
- `képzettség` - karakter képzettség szintje ≥ érték (név lista → VAGY)
- `fortély` - karakter felvett fortély fokszáma ≥ érték (többszörös fortélynál bármely példány teljesítheti, pl. Nyelvismeret)
- `tiltó_fortély` - a megnevezett fortély megléte (fok ≥ érték) KIZÁRÓ ok
- `faj` - a karakter faja ajánlja a fortélyt legalább `érték` fokig (`{név: "faj", érték: <fok>, típus: "faj"}`, §20)

Id-hivatkozás build-gate (`data/gen/hivatkozas.py → id_hivatkozasi_hibak`): a követelmények és a faj-listák hivatkozásai létező fortély / képzettség **id**-re mutatnak (képzettség: `<id>` vagy `<id>/<elem>`, pl. `harcmodor/kardvívás`; 2026-10-17 óta id, nem név). A fortélyok `próba_enyhítések[]` kategóriája és sorai a képzettség
`helyzetfüggő_módosítók` tábláinak létező kategóriájára / sor-leírására mutatnak (`enyhites_hiba`).

Faj Tulajdonság-keret build-gate (`data/gen/fajok.py → keret_hibak`): a `fajok/<faj>.yaml` `tulajdonság_keretek` egyezik a
`md/hatterek.faji/<faj>.md` kereteivel (md a forrás; amit az md nem nevez meg, az `[-5; +5]`).

Fegyver v2 követelmény-típusok (session-függő, harc-fül kontextus - nem a FortelyokScreen felvételi gate-je):
- `min_fegyverméret` - az aktív fegyver fegyverhossza ≥ érték; `feltétel` mezővel harci helyzethez kötve (pl. `harci_helyzet:lovas_harc`). Webapp: **warning-only** (getMinFegyverhosszWarning), NEM blokkol - a KM/játékos döntése.
- `max_össz_fegyverméret` - a forgatott fegyverek össz fegyverhossza (jobb+bal) ≤ érték. Opcionális `kivéve`: fegyvernevek, amelyek két kézzel forgatva mentesülnek (`fogásSzerint`; Harci akrobatika: hosszú bot, lándzsák; build-gate: létező fegyver).
- `max_effektív_mgt` - az Erő-korrigált páncél MGT ≤ érték.
- `páncél_hajlékonyság` - `nem_merev`: a viselt páncél Hajlékonyvért (nem pikkely / lemez), vagy nincs páncél.
  Ezért a követelmény `érték` típusa `number | string` (`data-types.ts`); a számos típusok összehasonlítása `Number(érték)`.
  A `max_össz_fegyverméret` / `max_effektív_mgt` / `páncél_hajlékonyság` a Harci akrobatika session-toggle-nél **tiltó**: a fortély AKTUÁLIS fokának követelményeiből (fok-függő) letiltja a togglet, a hiányzó feltételeket hint-ben kiírja (SessionToggles.tsx).

Ellenőrzés logika:
- `képzettség`: `karakter.képzettségek.some(k => képzKulcs(k) == ref && k.szint >= érték)` - lista típusnál bármelyik egyezés elég (OR)
- `fortély`: `karakter.fortélyok.some(f => f.id == id && f.fok >= érték)` - többszörös fortélynál (pl. Nyelvismeret) bármely példány teljesítheti

**Mesterfegyver követelmény - fegyver-specifikus harcmodor szűkítés:**

A Mesterfegyver fortély yaml-ban a követelmény OR listában az összes közelharci harcmodor szerepel.
A fegyverenkénti ellenőrzés (`engine/mf-utils.ts → mfKövetelményHiány`; hívja: `engine/harc/harcertekek-helpers.ts`, `engine/tavharc/mesterfegyver-calc.ts`) azonban **nem az egész OR listát** vizsgálja, hanem **kizárólag az adott fegyverhez
tartozó harcmodort** (a Fortélyok fül FortelyRow-ja csak a hiány-címkében nevezi meg a fegyver harcmodorát):
- Közelharci fegyver: `fegyver.kategória` → `konstansok.fegyver_kategória_harcmodor[kategória]` lookup
- Távfegyver: `távfegyver.harcmodor` mező közvetlenül (pl. Íjászat, Hajítás, Lövészet)

Tehát: "Kard, hosszú" (kardvívó kategória) MF → csak Kardvívás ≥ X vizsgálat;
"Hosszú íj" (Harcmodor: Íjászat) MF → csak Íjászat ≥ X vizsgálat.
Fallback (ha a fegyver harcmodorja nem határozható meg): az egész OR lista érvényes.

**Mesterfegyver fok feloldása** (melyik fegyverre él a fortély):
```
fok = a `mesterfegyver` fortély-példány foka, ahol elem ≈ fegyver neve VAGY elem ≈ fegyver alapnév
      (kis- / nagybetű nem számít; távfegyvernél név = alapnév); nincs ilyen → 0
      // egy függvény minden ágra (egykezes, kétkezes, hárító, távharc): engine/mf-utils.ts → findMfFokByName
bónusz: konstansok.mesterfegyver_bónuszok[fok] → {TÉ, VÉ, SP} (§5, §6, §8); ismeretlen fok → 0   // getMfBónusz
```

### Követelmények fortélyonként

A fortélyok fokonkénti gépi `követelmények`-e: `data/sources/fortelyok/*.yaml` (`fokok[].követelmények`) - itt nem másoljuk. A kiértékelés szabályai fent; a felvételi hiány-jelzés: `engine/keret/fortely-kovetelmeny.ts → checkKövetelmények`. Példa-sor (szerkezet): Alakzat: támadó, 1. fok → `{típus: képzettség, név: [harcmodor/közelharc, harcmodor/kardvívás, ...], érték: 6}` (a lista VAGY: bármely közelharci harcmodor; Mesterfegyvernél a fegyver saját harcmodora szűkít, l. fent).

---

## §26 Kétkezes harc

**Kétkezes harc fortély követelményei** (2026-10-17): fokonként két `képzettség` követelmény `név: harcmodor`,
`feltétel: fegyverfogás:kétkezes`, `alcél: felszerelés:nagyobb_fegyver` / `felszerelés:kisebb_fegyver` (6/3, 9/6, 9/9).
Nagyobb = hosszabb fegyver (azonos hossznál az ügyesebb kéz). Fortélyok fül (felvétel, a fegyverpár még nem ismert):
bármely közelharci harcmodor legmagasabb szintje mér mindkét sorra. Harc fül, kétkezes fogásnál: a kézben lévő pár
fegyverenkénti harcmodor-szintje (`engine/ketkezes.ts → kétkezesKövetelményHiány`) - ⚠ sáv a fegyver-szekció alatt, nem tilt.

Forrás: md/065_05_ketkezes_harc.md, fortelyok.harci/ketkezes_harc.md, fortelyok.harci/ketkezesseg.md

### 26.1 Alapfogalmak

Kétkezes harc = mindkét kézben fegyver (session.fegyverfogás = kétkezes).
A "nagyobb fegyver" az, amelyiknek nagyobb a fegyverhossza. Egyenlő fegyverhossz esetén bármelyik.

### 26.2 Használt harcmodor

A **nagyobb fegyver** harcmodora számít (képzettség szint lookup).

### 26.3 Harcértékek

| Kétkezes harc fok | TÉ/VÉ | Mesterfegyver | Harckeret bónusz |
|---|---|---|---|
| Alapeset (0. fok, nincs fortély) | Csak nagyobb fegyver értékei. TÉ dobásra Hátrány-1 (fortély yaml 0. fok) | mf: "nincs" | +1 (konstans) |
| 1. fok | Mindkét fegyver TÉ/VÉ összeadódik | mf: "nincs" | +2 (yaml feltételes) |
| 2. fok | Mindkét fegyver TÉ/VÉ összeadódik | mf: "nagyobb" | +3 (yaml feltételes) |
| 3. fok | Mindkét fegyver TÉ/VÉ összeadódik | mf: "mindkettő" | +4 (yaml feltételes) |

+ Kétkezesség fortély: +1 harckeret (feltételes, fegyverfogás:kétkezes)

### 26.4 Fegyverhossz korlát

```
Két külön limit. A párosítás ezek sérülésekor is választható, de a fegyverek saját TÉ / VÉ értéke
(alap + Idea) 0, és a Harc fülön figyelmeztető sáv jelenik meg (md/065_05: „fegyverek harcértéke: 0”):
  (a) Per-fegyver: egyik fegyver fegyverhossza sem lehet nagyobb, mint
      konstansok.kétkezes_harc_max_fegyverhossz.
  (b) Össz:        a két fegyver össz fegyverhossza max
      konstansok.kétkezes_harc_max_össz_fegyverhossz.
Fegyverhossz értékek: fegyverek_v2.json fegyverhossz mező (egész, fegyverhossz-kategória skálán).
```
Hárítófegyverrel nem lehet kétkezes harcot végezni (md/065_05): a bal kéz választójából kiszűrve (§27).

Fegyverválasztás (Ügyesebb kéz / Gyengébb kéz):
```
Ügyesebb kéz váltáskor:
  Puszta kéz / nincs fegyver → egyfegyveres fogás, kétkezes harc ki, bal kéz törlése
  különben a bal kéz fegyvere törlődik, ha: bal fegyverhossz > jobb fegyverhossz
  hárítófegyver nem választható ("csak a gyengébb kézben"), első fegyverként sem kerül kézbe; a régi mentésből a `kézSzinkron` leveszi
  kétkezes harc csak akkor marad bekapcsolva, ha mindkét kézben van fegyver
```
Implementáció: `engine/ketkezes.ts → kétkezesHosszMegfelel` (`calcKétkezesHarc`, a figyelmeztetés: `HarcFegyverSection`).

### 26.5 Harckeret módosítás

```
input: Kétkezes harc fok, Kétkezesség fortély, fegyverek fegyverhossza (egész), páncél_MGT (§11)
formula:
  // Harckeret bónusz forrása:
  //   0. fok (nincs fortély): konstansok.kétkezes_harc_bónuszok[0].harckeret (= +1)
  //   1-3. fok: fortély yaml módosítók (feltételes, fegyverfogás:kétkezes) → fortelyMods['harckeret']
  //   Kétkezesség: +1 (fortély yaml, feltételes)

  if fok == 0:
    kh_harckeret_bónusz = konstansok.kétkezes_harc_bónuszok[0].harckeret  // +1
  else:
    kh_harckeret_bónusz = 0  // fortélyMods['harckeret']-ben már benne van

  // Fegyverlevonás: a két fegyver fegyverhosszainak összege, osztva az osztóval (floor)
  sum_fegyverhossz = fegyver_jobb.fegyverhossz + fegyver_bal.fegyverhossz
  fegyverlevonás = FLOOR(sum_fegyverhossz / konstansok.kétkezes_harc_harckeret_levonás_osztó)

  harckeret = MAX(0, harcmodorSzint + gyorsaság + fortelyMods['harckeret'] + kh_harckeret_bónusz - páncél_MGT - fegyverlevonás)

note: A fegyverhossz a fegyverek_v2.json-ból jön (egész, fegyverhossz-kategória skálán).
      Két limit vonatkozik a párban foghatóságra (§26.4): per-fegyver
      konstansok.kétkezes_harc_max_fegyverhossz és össz konstansok.kétkezes_harc_max_össz_fegyverhossz.
      A fegyverlevonás osztója: konstansok.kétkezes_harc_harckeret_levonás_osztó.
```

### 26.6 Sebzés

Mindig az ügyesebb kézben levő fegyver sebez (= jobb kéz fegyver, session.aktív_fegyver).
Kivétel: ha szándékosan a rosszabbik kézben lévővel támad (Hátrány-1 TÉ dobás Kétkezesség nélkül).

```
formula (ketkezes.ts):
  jobbElsődleges = jobb kéz fegyver elsődleges módja (vagy módok[0])
  erőbónusz = FLOOR(MIN(tulajdonságok.erő, jobbElsődleges.Erőlimit) × (1 + fortelyMods.SP_erőbónusz_arány))   // a JOBB kéz fegyverének erőbónusz-limitje
  SP = jobbElsődleges.SP + erőbónusz + mf_SP + fortelyMods['SP'] + idea_SP

note: Az SP KIZÁRÓLAG a jobb (ügyesebb) kéz fegyveréből jön - a bal kéz fegyvere SP-t nem ad,
      még `mindkét_fegyver_értékei` fok esetén sem (az csak TÉ/VÉ-re vonatkozik, l. 26.3 és 26.8).
      A mesterfegyver-SP (mf_SP) a 26.3 mf-ága szerint: 0.fok "nincs", 2.fok "nagyobb" (nagyobb fegyveré),
      3.fok "mindkettő" (mindkét fegyver MF-SP-je összeadódik).
```

### 26.7 Session és UI

- `session.fegyverfogás: "kétkezes"` - a Fegyverfogás explicit mező (§27)
- `session.aktív_fegyver` - ügyesebb kéz fegyver
- `session.aktív_fegyver_bal` - gyengébb kéz fegyver (csak kétkezes fogásnál)

### 26.8 Példány-Idea delta (Modell 2)

A fegyverpéldányok egyedi Ideája (fegyverpéldány.idea) TÉ/VÉ/SP deltát ad a fegyver alap-Ideájához
(idea_default) képest. Forrás: fegyver_idea_tabla.json (idea szint → {TÉ, VÉ, SP} delta).

```
formula (ketkezes.ts, ideaDelta):
  nagyobbIdea = ideaDelta(nagyobbFp.idea, nagyobb.idea_default, tábla)
  kisebbIdea  = ideaDelta(kisebbFp.idea,  kisebb.idea_default,  tábla)
  jobbIdea    = ideaDelta(jobbFp.idea,    jobbDef.idea_default,  tábla)

  idea_TÉ = nagyobbIdea.TÉ + (mindkét_fegyver_értékei ? kisebbIdea.TÉ : 0)
  idea_VÉ = nagyobbIdea.VÉ + (mindkét_fegyver_értékei ? kisebbIdea.VÉ : 0)
  idea_SP = jobbIdea.SP     // SP mindig a JOBB (sebző) kéz fegyveréből

note: Idea-delta szimmetria a 26.3 TÉ/VÉ-logikával:
      - TÉ/VÉ Idea-delta: a NAGYOBB fegyveré mindig számít; a kisebbé CSAK `mindkét_fegyver_értékei`
        fok esetén (1-3. fok). 0. fok (alapeset): csak a nagyobb fegyver Idea-TÉ/VÉ-je.
      - SP Idea-delta: KIZÁRÓLAG a jobb kéz fegyveréből (összhangban a 26.6 sebzés-logikával).
      Fontos: a "nagyobb/kisebb" fegyvermegkülönböztetés fegyverhossz szerinti, a "jobb/bal" pedig
      kéz (aktív_fegyver / aktív_fegyver_bal) szerinti - a kettő nem feltétlenül esik egybe,
      ezért a jobbIdea külön számítódik a nagyobbIdea/kisebbIdea mellett.
```
- Aktív fül: Fegyverfogás picker (§27), "Kétkezes harc" disabled ha nincs nem-hárító fegyver (a hossz-limit csak figyelmeztet, §26.4)
- Harc fül: kétkezes harc aktív → összevont harcértékek megjelenítése (lila keret, normál sorok halványítva)
- Harc fül: Fh oszlop kétkezesnél: `x(y)` formátum (x=nagyobb fegyver fegyverhossza, y=össz fegyverhossz)

### 26.9 Fortély feltételek

A harckeret bónuszok forrásai kétkezes fogásnál:

| Fortély | Bónusz | Feltétel (yaml) | Megjegyzés |
|---------|--------|-----------------|------------|
| Kétkezes harc 1.fok | harckeret: +2 | `fegyverfogás:kétkezes` | yaml string prefix feltétel |
| Kétkezes harc 2.fok | harckeret: +3 | `fegyverfogás:kétkezes` | |
| Kétkezes harc 3.fok | harckeret: +4 | `fegyverfogás:kétkezes` | |
| Kétkezesség 1.fok | harckeret: +1 | `[{forrás: "fegyverfogás:kétkezes", op: "==", érték: true}]` | strukturált feltétel |
| Harckeret növelés | harckeret: +1/+2/+3 | (nincs) | mindig aktív |
| Alapeset (0.fok, nincs fortély) | harckeret: +1 | - | konstansok.kétkezes_harc_bónuszok[0].harckeret |

`fegyverfogás:kétkezes`: a `session.fegyverfogás === 'kétkezes'` (string vagy strukturált feltételként is).

### 26.10 Kalkuláció összefoglalás

```
if session.fegyverfogás == kétkezes:
  nagyobb_fegyver = fegyver[jobb] if fegyver[jobb].fegyverhossz >= fegyver[bal].fegyverhossz else fegyver[bal]
  kisebb_fegyver = a másik

  harcmodor_szint = lookup(nagyobb_fegyver.kategória → harcmodor képzettség szint)

  khFokEntry = konstansok.kétkezes_harc_bónuszok[fok]

  if khFokEntry.mindkét_fegyver_értékei:
    TÉ = TÉ_alap + nagyobb.TÉ + kisebb.TÉ + harcmodor_bónusz.TÉ + HM_TÉ + MF_bónusz + fortelyMods['TÉ']
    VÉ = VÉ_alap + nagyobb.VÉ + kisebb.VÉ + harcmodor_bónusz.VÉ + HM_VÉ + MF_bónusz + fortelyMods['VÉ']
  else:
    TÉ = TÉ_alap + nagyobb.TÉ + harcmodor_bónusz.TÉ + HM_TÉ + fortelyMods['TÉ']
    VÉ = VÉ_alap + nagyobb.VÉ + harcmodor_bónusz.VÉ + HM_VÉ + fortelyMods['VÉ']

  // khFokBónusz.harckeret: 0. fok → konstansokból (+1), fok >= 1 → 0 (a fortély yaml adja, fortelyMods-ban).
  // A képzetlen Hátrány-1 (TÉ dobás) a fortély 0. fokának módosítója → collectDobásInfo, nem ez a képlet.

  MF_bónusz (TÉ/VÉ/SP) - data-driven: khFokEntry.mf
    if mf == "nincs": 0
    if mf == "nagyobb": lookup(MF_fok_nagyobb → mesterfegyver_bónuszok)
    if mf == "mindkettő": lookup(MF_fok_nagyobb) + lookup(MF_fok_kisebb)

  SP = fegyver_jobb.SP + erőbónusz + MF_bónusz.SP + fortelyMods['SP'] + idea_SP   // §26.6, §26.8
  // TÉ/VÉ-hez + idea_TÉ / idea_VÉ (§26.8) és - merevvért_TÉ_büntetés (TÉ)

  harckeret = MAX(0, harcmodorSzint + gyorsaság + fortelyMods['harckeret'] + khFokBónusz.harckeret - páncél_MGT - fegyverlevonás)
  fegyverlevonás = FLOOR(sum_fegyverhossz / konstansok.kétkezes_harc_harckeret_levonás_osztó)
  támadások = 1 + FLOOR(harckeret / nagyobb_fegyver.sebesség)

impl: engine/ketkezes.ts → calcKétkezesHarc (hívó: engine/harc/harc-computed.ts → calcHarcComputed, + fegyver_override).
```

## §27 Fegyverfogás

Forrás: md/065_01_fegyverfogas.md

### 27.1 Koncepció

A Fegyverfogás meghatározza a karakter kéz-konfigurációját a harcban. Négy lehetőség:
- **Egyfegyveres** (alap) - egy fegyver, másik kéz üres (vagy kétkezes/másfélkezes fegyver)
- **Fegyver + pajzs** - fő fegyver + pajzs a gyengébb kézben
- **Fegyver + hárítófegyver** - fő fegyver + hárítófegyver a gyengébb kézben
- **Kétkezes harc** - két külön fegyver (§26)

### 27.2 Data layer

```
Session mező:
  session.fegyverfogás: "egyfegyveres" | "fegyver_pajzs" | "fegyver_hárító" | "kétkezes"

A fegyverfogás EXPLICIT session mező - a felhasználó a Fegyverfogás picker-rel választja.
A pajzs és a 2. fegyver használatát is ez dönti el (nincs külön kapcsolójuk); a választás a bal kezet állítja:
  "egyfegyveres", "fegyver_pajzs" → bal kéz: üres
  "fegyver_hárító"                → bal kéz: hárítófegyver id
  "kétkezes"                      → bal kéz: fegyver id

Picker elérhetőség:
  - Puszta kéz jobb kézben → picker disabled, fix "egyfegyveres"
  - Kétkezes fegyver jobb kézben → csak "egyfegyveres" aktív, többi disabled
    (md/064_02_10: pajzs csak egykezes / másfélkezes fegyver mellé; más párosításnál mindkettő 0, Puszta kéz értékek).
    Fegyverváltáskor is: puszta kéz / pajzs / kétkezes fegyver → a fogás "egyfegyveres"-re áll (csakEgyfegyveres)
  - Nincs pajzs a karakteren → "fegyver_pajzs" disabled
  - Nincs hárítófegyver / nincs "Hárítófegyver használat" fortély → "fegyver_hárító" disabled
  - Nincs nem-hárító fegyver bal kézhez → "kétkezes" disabled (a hossz-limit nem tilt, §26.4)

Bal kéz dropdown:
  - Csak "kétkezes" és "fegyver_hárító" fogásnál jelenik meg
  - "kétkezes": karakter fegyverek (nem hosszabb a jobb kéz fegyverénél, hárítófegyverek kiszűrve, pajzs kiszűrve, puszta kéz kiszűrve)
  - "fegyver_hárító": hárítófegyverek listája
```

### 27.3 Harcérték hatások fegyverfogásonként

```
Egyfegyveres:
  Standard kalkuláció (§7-§14). Nincs extra módosító.

Fegyver + pajzs:
  Implementálva (§13): pajzsVÉ bónusz + TÉ büntetés (Pajzshasználat fok-függő).
  Mindkettő a pajzsVédelem-ből: a TÉ büntetés és a képzetlen VÉ-felezés a pajzs használati követelményének hiánya,
  a 3. fok VÉ +2-je a fortély módosítója (szabálykönyv: pajzshasznalat.md mátrix).
  A pajzsVÉ és TÉ büntetés CSAK a lila összesítő sorban jelenik meg (normál sorokból kiszűrve).

Fegyver + hárítófegyver (IMPLEMENTÁLVA):
  hárítóVÉ = hárítófegyver elsődleges módjának VÉ-je (fegyverek_v2.json, `Hárító: …` rekordok a
             fegyverek_fixed.json-ból, aktor: "kivétel"); a hiányzó `használat_követelmény` (fortély) nullázza, az MF-fel együtt
  hárítóMF_VÉ = MF_bónusz VÉ a hárítófegyverre (ha van MF a hárítóra → mesterfegyver_bónuszok lookup)
  Fegyver VÉ += hárítóVÉ + hárítóMF_VÉ
  TÉ büntetés: nincs (a hárítófegyver nem TÉ büntetést ad, mint a pajzs)
  Támadások: nem növeli (hárítófegyverrel nem támadsz)
  Kétkezes harc: hárítófegyverrel nem végezhető (szűrve picker-ben és dropdown-ban)
  impl: `pancel-calc.ts → calcFogás()` - hárítóVÉ + hárítóMF_VÉ kalkuláció integrálva.

Kétkezes harc:
  Lásd §26 (teljes implementáció).
```

### 27.4 Inkompatibilitás mátrix

```
                    Egyfegyveres  Fegyver+pajzs  Fegyver+hárító  Kétkezes
Egyfegyveres           ✓              -              -             -
Fegyver+pajzs          -              ✓              -             -
Fegyver+hárító         -              -              ✓             -
Kétkezes               -              -              -             ✓

Kétkezes fegyver (lándzsa, stb.) → kizárólag "Egyfegyveres" fogás.
```

---

## §28 Harc alakzatban (TERV - NEM IMPLEMENTÁLT)

Forrás: md/065_04_harc_alakzatban.md

### 28.1 Alapfogalmak

- Alakzat: minimum 3 fő összehangolt csapat, max 20 fő (alakzat vs alakzat modellezéshez)
- Alakzatharc képzettség: primer/harci, szintje beleszámít max_HM-be (már implementálva)
- Vezető fortélyok: Alakzatparancsnok, Lovaskapitány, Léglovaskapitány

### 28.2 Támadószint és Védekezőszint

```
Támadószint = MIN(csapat Alakzatharc szintek) + Vezető_bónusz + MIN(csapat Támadó-alakzat fok) x 2
Védekezőszint = MIN(csapat Alakzatharc szintek) + Vezető_bónusz + MIN(csapat Védekező-alakzat fok) x 2

Vezető_bónusz = Vezető fortély fok x 2
```

### 28.3 Alakzat harcértékek

```
Alakzat_TÉ = AVG(tagok fegyveres TÉ) + harcmodor_bónusz(Támadószint).TÉ
Alakzat_VÉ = AVG(tagok fegyveres VÉ) + harcmodor_bónusz(Védekezőszint).VÉ + MIN(tagok_száma, 10)
Alakzat_CÉ = AVG(tagok fegyveres CÉ) + harcmodor_bónusz(Támadószint).TÉ  // íjász/lövész alakzatnál

note: A harcmodor_bónusz lookup ugyanaz a tábla mint a normál harcmodor szint bónuszok (062_02).
      Személyek száma VÉ: +1/fő, max +10.
```

### 28.4 Kezdeményezés

Az alakzat mindig nyeri a kezdeményezést egyének ellen.

### 28.5 Támadások száma

```
Az alakzat 1 támadást kap minden egyéni ellenfélre (max = alakzat létszáma).
```

### 28.6 VÉ csökkentés alakzat ellen (fix értékek)

```
Egyén támadása az Alakzat VÉ-jén (nincs k20P):
  0: sikertelen támadás
  1: sikertelen támadás Fegyverelőnyből
  1: találat
```

### 28.7 VÉ csökkentés alakzat által (fix értékek)

```
Az Alakzat sikertelen támadása az egyén VÉ-jén:
  3
  +1: Alakzat Fegyverelőnyben
  +1: 5+ fő
  +1: Fárasztó taktika
```

### 28.8 Alakzat ÉP

```
Összesített ÉP = tagok_száma x 28 (vagy lényfüggő, pl. ork: 40)
Minden 28 ÉP veszteségnél: -1 fő → újraszámolás (VÉ, létszám bónusz)
```

### 28.9 Alakzat taktikái

```
Engedélyezett taktikák (fix értékek):
  Támadó:   TÉ: +3, VÉ: -6
  Védő:     VÉ: +5, TÉ: -10
  Roham:    TÉ: +4, VÉ: -8
  Fárasztó:  +1 VÉ EXTRA csökkentés (§28.7)

Manőverek: csak Távoltartás és Terelés (1 támadásért).
  Fázis: csak Ellenpróba
  Manőver Alap = FLOOR(AVG(tagok Manőver Alapja))
  Ellenpróba: +2 (3-4 fő) / +4 (5+ fő); Újrapróbálkozás -2 nem jár
  Normál követelmény: a legalacsonyabb Harcmodor szint
  Fegyver-extra (+2): a jellemző főfegyver szerint jár; Manőverfókuszok: Helyezkedések fortély (+2): nem jár
  Manőver Pont: nem használható
```

### 28.10 Tiltott taktikák alakzat ellen

```
Nem használható egyén által alakzat ellen:
  - Fárasztó taktika
  - Kezdeményező taktika
  - Kiváró taktika
  - Visszafogott taktika
```

Manőver egyén által alakzat ellen: használható. Célszám: az Alakzat Manőver Alapja (§28.9); az ellenfelek száma szerinti
módosítónál az Alakzat létszáma. Az egyénileg értelmezhető manőver (pl. Lefegyverzés) az Alakzat 1 tagját érinti.
Megakasztás: az Alakzat összesen 1-et ad le (Alakzat_TÉ), a "fejenként" támadó manővereknél is (Átsiklás, Kibontakozás). Távoltartás ellene: csak a
manőverezőnek szóló támadása vész el.

### 28.11 Alakzat vs Alakzat

```
Mindkét alakzat: 1 támadás/kör
VÉ csökkentés/kör: 2 (fix, a §28.6 / §28.7 értékei itt nem számítanak)
Túlerő: +1 VÉ csökkentés / +3 ember (max +5)
Fárasztó taktika: +1 VÉ EXTRA csökkentés (ua. mint egyén ellen - §28.9)
Manőver: Távoltartás, Terelés (§28.9), a célszámban az ellenfél Alakzat Manőver Alapja; Terelésnél az Alakzat 1 ellenfél
Max létszám modellezéshez: 20 fő / alakzat
```

### 28.12 Implementációs terv

```
Webapp scope: NJK alakzat kalkulátor (KM eszköz):
  - Input: tagok száma, min Alakzatharc szint, Vezető fok, Támadó/Védekező fok, fegyveres TÉ/VÉ átlag
  - Output: Alakzat TÉ, VÉ, VÉ csökkentés értékek, engedélyezett taktikák

Nem játékos karakter kalkulátor → egyszerűsített (nem per-tag, hanem átlag alapú).
A játékos karakter Alakzatharc szintje max_HM-be már beleszámít (rules.json: sum harcmodor_összeg + alakzatharc_szint).
```


---

## §29 Undo Stack

Session állapot visszavonás mechanizmus.

### 29.1 Modell

- Stack mélység: **6 művelet** (ha betelt, a legrégebbi kiesik)
- Minden undo-wrapped setter hívás egy tranzakció (`hooks/useUndo.ts`, `useUndoWrappedSetters`):
  - `UndoEntry = { timestamp, leírás, patches: UndoPatch[] }` push a stack-re
  - A `leírás` automatikusan generált (pl. "Taktika hozzáadva: Támadó (2)", "VÉ csökkenés: -3", "Fegyver váltás: Tőr")
- Patch-alapú (NEM teljes snapshot): minimális inverz műveletek a karakter mezőire
  (skalár: `{field, prev}`; tömb: `{field, op: add|remove|update, index?, item?, prev?}`). A session a
  karakter `session` mezőjeként patch-elődik.
- Összevonás (coalesce): egymást követő, azonos mezőre irányuló léptetések (pl. +/- gombok) egy bejegyzésbe
  olvadnak; session-re csak explicit `ckey`-jel (pl. toggle-ök). Noop (visszaléptetett) bejegyzés eldobódik.
- Visszaállítás: a kiválasztott pontig az összes későbbi tranzakció inverz patch-ei visszafelé alkalmazódnak

### 29.2 UI

**Menüpont:**
- ⚙️ Beállítások menü legfelső eleme: "↩ Visszavonás (N)"
- Disabled ha a stack üres (szürke, nem kattintható)
- N = stack mérete (1-6)

**Overlay popup (gombra kattintva):**
```
┌─────────────────────────────┐
│  Visszavonás                │
├─────────────────────────────┤
│  ● VÉ csökkenés: -3        │  ← legutóbbi (felül)
│  ○ Taktika: Támadó (2)     │
│  ○ Helyzet: Meglepetés      │
│  ○ Fegyver váltás: Tőr     │
│  ○ Státusz: Félelem (1)    │
│  ○ Páncél viselve: Igen    │  ← legrégebbi (alul)
├─────────────────────────────┤
│  [Visszaállítás ide]        │  ← gomb, disabled amíg nincs kiválasztva
└─────────────────────────────┘
```

- Legutóbbi tranzakció felül, legrégebbi alul
- Kattintás/tap: kiválasztja a pontot (● jelöli, a felette lévők is jelölve - ezek törlődnek)
- A kiválasztott pont FÖLÖTTI elemek vizuálisan kiemeltek (pl. piros háttér = ezek visszavonódnak)
- "Visszaállítás ide" gomb: csak kiválasztás után aktív, kattintásra jóváhagyó popup ("Visszavonod X műveletet?")
- Jóváhagyás után: azonnali visszaállítás + overlay bezárul
- Overlay mellé kattintás: bezár (nem von vissza semmit)

### 29.3 Tranzakció leírás generálás

#### Visszavonható műveletek:

**TulajdonsagokScreen:**
| Forrás | Leírás pattern |
|--------|---------------|
| Név szerkesztés | "Név: {régi} → {új}" |
| TSz változtatás | "TSz: {régi} → {új}" |
| Kor változtatás | "Kor: {régi} → {új}" |
| Játékos szerkesztés | "Játékos: {régi} → {új}" |
| Tulajdonság +/- | "{tulajdonság}: {régi} → {új}" |
| Képzettség felvétel | "Képzettség+: {név}" |
| Képzettség törlés | "Képzettség−: {név}" |
| Képzettség szint | "Képzettség: {név} {régi}→{új}" |

**FortelyokScreen:**
| Forrás | Leírás pattern |
|--------|---------------|
| Fortély felvétel | "Fortély+: {név}" |
| Fortély törlés | "Fortély−: {név}" |
| Fortély fok változtatás | "Fortély: {név} fok {régi}→{új}" |

**HarcertekekScreen:**
| Forrás | Leírás pattern |
|--------|---------------|
| HM TÉ/VÉ változtatás | "HM TÉ: {±1}" / "HM VÉ: {±1}" |
| CM változtatás | "CM: {±1}" |
| Fegyver hozzáadás/törlés | "Fegyver+: {név}" / "Fegyver−: {név}" |
| MF fok | "MF: {fegyver} fok {régi}→{új}" |
| Fegyver Idea/Anyag | "Fegyver: {név} {mező} → {új}" |
| Páncél struktúra | "Páncél: {mező} → {új}" |
| Pajzs méret/fok | "Pajzs: {mező} → {új}" |

**HatterekScreen:**
| Forrás | Leírás pattern |
|--------|---------------|
| Háttér toggle | "Háttér: {név} {+/−}" |

**AktivScreen:**
| Forrás | Leírás pattern |
|--------|---------------|
| Taktika hozzáadás/törlés | "Taktika: {név} ({fok})" |
| Helyzet hozzáadás/törlés | "Helyzet: {név}" |
| Státusz hozzáadás/törlés | "Státusz: {név} ({fok})" |
| Manőver váltás | "Manőver: {név}" |
| Fegyver váltás | "Fegyver: {név}" |
| Fegyverfogás | "Fogás: {fogás}" |
| Páncél/pajzs toggle | "{mező}: {érték}" |
| Narratív módosító +/- | "Narratív: {szöveg}" |

**HarcScreen:**
| Forrás | Leírás pattern |
|--------|---------------|
| VÉ csökkenés +/- | "VÉ csökkenés: {±érték}" |
| VÉ reset | "VÉ reset" |
| MP használat | "MP: −1" / "MP: reset" |
| Sebzés jelölés | "Sebzés: {SP} ({sáv})" |

#### KIVÉTELEK - NEM vonódnak vissza:

| Mező | Oka |
|------|-----|
| `karakter.jegyzetek` | Szöveges napló, mindig a legfrissebb állapot marad |
| `karakter.napló` | Játékeseménytörténet, kronológiailag nem visszavonható |

Implementáció: az `undoTo()` visszaállításnál a `jegyzetek` és `napló` mezőket az aktuális
(visszaállítás előtti) értékükkel felülírjuk a visszaállított karakter objektumon.

### 29.5 Megjegyzések

- A stack localStorage-ban perzisztens (a `szilank_char_{uid}` karakter JSON `_undo` mezőjében) - page reload után megmarad
- Játék módban és Szerkesztő módban egyaránt működik
- A `pushUndo()` hívást minden session/karakter módosító függvénybe be kell kötni
  - KIVÉVE: `jegyzetek` és `napló` módosítások (ezek nem generálnak undo entry-t)
- Teljesítmény: patch-alapú, a bejegyzések kicsik (nem teljes karakter-másolatok)
- A `pushUndo()` a módosítás ELŐTT hívandó (az aktuális állapotot menti, nem az újat)
- `pushUndo()` mellékhatásai: `isDirty=true` + `testMode=false` (ha teszt módban módosítás történik → kilép teszt módból, karakter mentődik)
- "Új karakter" és "Karakter betöltés" reseteli a stack-et + törli localStorage-ból


---

## §30 Local Storage Cache

Az aktuális karakter állapot és undo stack automatikusan localStorage-ba mentődik (multi-slot rendszer, §31).

### 30.1 Kulcsok

| Key | Tartalom |
|-----|----------|
| `szilank_slots` | Slot lista: `{ uid, név, becenév?, tsz, mentés_dátum, jk? }[]` (max 16, ebből max 10 NJK) |
| `szilank_char_{uid}` | Karakter JSON + `_undo` mező (undo stack integrálva) |
| `szilank_active` | Aktív karakter uid-ja |

### 30.2 Mentés

- Minden `karakter` vagy `undoStack` változáskor: `szilank_char_{uid}` felülíródik (`useEffect`)
- `szilank_slots` frissül (uid, név, tsz, mentés_dátum)
- `_undo` a karakter JSON-ba integrálva (nem külön key)
- Nincs debounce - minden módosítás azonnal ment
- Guard: `if (!karakter || testMode || !isDirty) return`
- Quota exceeded: `try/catch` - silent fail (nem crashel ha localStorage tele)

### 30.3 Betöltés (init)

- App mount-kor: `szilank_active` → uid → `szilank_char_{uid}` → parse → betölt
- Ha nincs aktív: `emptyKarakter` + uid generálás
- `_undo` mező → undo stack inicializálás

**Fegyver-példány id** (2026-12-26, `engine/fegyver-id.ts`): a `fegyverek` / `távfegyverek` elemei egyedi `id`-t kapnak
(`újFegyverId`: `<alap>_<n>`, pl. `tőr_2`), a session ezzel hivatkozik a kézben lévő fegyverre, így más fegyver törlése nem
változtatja meg. Törölt, „nincs nála" vagy külső tárolóban lévő fegyver / pajzs: `kézSzinkron` (`taktika/helyzet-helpers.ts`) - ügyesebb kéz → Puszta kéz,
gyengébb kéz → üres, a fogás egyfegyveres. Az aktív távfegyver törlésekor a lista első eleme lesz aktív. Az első felvett
közelharci fegyver a puszta kézbe kerül. Hiányzó / ismétlődő id: betöltési hiba (`validateKarakterData`).

**Karakter sémaverzió** (2026-10-17): `engine/validate.ts` → `KARAKTER_SÉMA_VERZIÓ` (jelenleg 4). Eltérő (szám)
verziójú karakter NEM tölthető be, konverzió nincs (később lehet - a `sémaVerzióHiba` hívóinál kell bekötni).
Egy üzenet minden betöltési úton (aktív slot induláskor, karakterlista, NJK switcher, fájl / backup import,
URL-link, vágólap / QR), a „Betöltési hiba" overlay-ben:

```
Betöltendő karakter séma verzió: vX
Aktuális verzió: vY
Elavult verzió, kreáld újra a karaktert.
```
Induláskor (elavult aktív slot) az app nem blokkol: üres karakterrel indul, a régi slot a listában marad.
Hiányzó / nem szám verzió = sérült adat → a szokásos érvénytelen-karakter ág.

### 30.4 Törlés / Reset

- "Új karakter": új uid, új slot (régi megmarad a listában)
- Slot törlés: `szilank_char_{uid}` eltávolítás + slots frissítés (UI: SlotDeleteOverlay, §31.6)
- Fájlba exportálás: `_undo` is belekerül a JSON-ba

### 30.5 Böngésző cache - friss app verzió kikényszerítése

Probléma: a GitHub Pages `Cache-Control: max-age=600`-at ad az `index.html`-re (headert nem
lehet állítani). Egy már megnyitott URL (pl. megosztott karakter link) újbóli megnyitásakor a
böngésző a cache-elt HTML-t szolgálja ki, ami a RÉGI hash-elt JS bundle-re hivatkozik.

| Védelem | Hol | Mit ér el |
|---|---|---|
| `?v={APP_VERSION}` minden runtime JSON kérésen | `engine/data-loader.ts` | nincs „új bundle + régi tábla" kombináció |
| Indulási verzió-ellenőrzés (`metadata.json`, `cache: 'no-store'`) | `engine/version-check.ts` → `main.tsx` | elavult HTML esetén egyszeri, `?v=`-vel cache-kerülő újratöltés |

Az újratöltés a `#hash`-t (a megosztott karaktert) megőrzi, és a mount ELŐTT fut, különben az
URL-es import kétszer futna le (két slot). Loop védelem: `sessionStorage.szilank_reload_version`
tárolja, melyik verzióra töltöttünk már újra. Timeout 1s → offline/lassú hálón nem blokkol.

Korlát: az ellenőrzés kódja az új bundle-ben van, tehát egy már elavult HTML-t futtató kliens
nem gyógyul meg magától - ott egyszeri hard refresh kell (Ctrl+Shift+R).


---

## §30b Karakter Schema verziókezelés

A karakter JSON `schema_version` mezője határozza meg a struktúra verzióját. A jelenlegi stabil verzió: **v2** (`schema_version: 2`).

### Elvek

- A validáció **strict**: minden mező kötelező (top-level + session). Hiányzó mező = invalid karakter, betöltés megtagadva, hibaüzenet a hiányzó mezők listájával.
- **Régi (v2 előtti) karakterek** érvénytelenek - nincs backward compatibility migráció.
- **Jövőbeli verzióváltás** (TERV, v2→v3, stb.): új mezők hozzáadásakor a `schema_version` emelkedik, és egy kontrollált migrációs lépés fut betöltéskor, amely kipótolja az új mezőket default értékekkel. Jelenleg nincs migrációs kód (a projekt elve: backward compatibility nem szükséges).

### Validáció (`engine/validate.ts`)

- `validateKarakter(obj)` → `{ valid: true }` vagy `{ valid: false, missing: string[] }`
- `isValidKarakter(obj)` → type guard (boolean)
- Ellenőrzött mezők: `REQUIRED_TOP_FIELDS` + `REQUIRED_SESSION_FIELDS`
- `validateKarakterData(k, data)` → referenciális integritás a betöltött táblák ellen (ismeretlen faj, anyanyelv, fortély, képzettség, …) → hibaüzenet vagy null
- Fájl betöltés és localStorage betöltés egyaránt strict validációt futtat.
- `ismeretlenFortélyFigyelmeztetés(k, data)` → üzenet, ha a megnyitott karakternek a táblákból hiányzó fortélya van (0 KP, nincs hatása,
  a Fortélyok fülön nem látszik). Nem blokkol: „Figyelmeztetés" overlay minden megnyitáskor (`App.tsx`, uid szerint). A fájl- és
  backup-import az ilyen karaktert eleve elutasítja (`validateKarakterData`).

---

## §31 Multi-karakter mentés

### 31.1 Karakter ID

Minden karakter egy azonosítót kap:

| Mező | Formátum | Cél |
|------|----------|-----|
| `uid` | `crypto.randomUUID()` (pl. `"a1b2c3d4-..."`) | Egyedi azonosító, localStorage kulcs, soha nem változik |

- `uid`: "Új karakter" indításkor generálódik, soha nem módosul
- A `test_karakter2.json`-ban fix uid (UUID formátum)
- Betöltéskor: ha üres a `uid` (kézzel írt fájl), generálódik
- Schema: `karakter.uid: string` (kötelező, top-level mező)

### 31.2 localStorage struktúra

| Key | Tartalom |
|-----|----------|
| `szilank_slots` | JSON tömb: `SlotEntry` (`hooks/slot-utils.ts`: uid, név, becenév?, tsz, mentés_dátum, jk?) - max 16 entry (max 10 NJK), rendezve utolsó módosítás szerint |
| `szilank_char_{uid}` | Teljes karakter JSON (az adott slot-hoz), benne az undo stack |
| `szilank_active` | Az aktív karakter `uid`-ja (amelyik épp szerkesztés alatt van) |

Slot lista megjelenítés: `{név} ({tsz}sz)` + relatív idő. Hosszú név több sorba tördelődik (`.slot-row-top` `overflow-wrap: break-word` - szóhatáron, túl hosszú szót szó közben), a TSz suffix (`.slot-tsz`) egyben marad.

Az undo stack a karakter JSON részévé válik:
```json
{
  "uid": "a1b2c3d4-...",
  "név": "von Agabor",
  "session": { ... },
  "_undo": [
    { "timestamp": 1719000000, "leírás": "erő: 3 → 2", "patches": [ { "field": "tulajdonságok", "prev": {...} } ] },
    ...
  ],
  ...
}
```

- `_undo` mező: prefix underscore jelzi, hogy nem szabályrendszer adat (meta)
- Max 6 entry (UNDO_MAX)
- Fájlba exportálásnál az `_undo` mező opcionálisan elhagyható (clean export) vagy benne maradhat
- Betöltéskor: ha van `_undo` → undo stack inicializálás; ha nincs → üres stack

### 31.3 Auto save

- Minden karakter módosításkor: `szilank_char_{uid}` felülíródik
- `szilank_slots` frissül: `mentés_dátum` = now, sorrend újrarendezés
- Nincs manuális "Mentés" gomb - minden módosítás azonnali

### 31.4 Új karakter

1. `crypto.randomUUID()` → `uid` generálás
2. `emptyKarakter` + uid → localStorage slot foglalás
3. Ha 16 slot (vagy 10 NJK) betelt: figyelmeztetés ("Töröld egy régit, vagy mentsd fájlba")
4. Aktív karakter váltás az új slot-ra
5. Undo stack reset
6. `isDirty = false` → nem mentődik amíg a user nem módosít

### 31.4b Duplikálás

Beállítások menü → "📋 Duplikál":
1. Aktuális karakter deep clone (teszt karakter is duplikálható)
2. Új `uid` generálás
3. Név suffix: `"von Agabor"` → `"von Agabor:2"` (ha már `:2` → `:3`)
4. Undo stack reset, testMode kikapcsol, isDirty=true
5. Karakterek ablak megnyílik (100ms késleltetéssel, hogy az autosave lefusson)

### 31.5 Karakter lista UI ("Karakterek" menüpont)

```
┌─────────────────────────────────┐
│  Karakter betöltése             │
├─────────────────────────────────┤
│  ● von Agabor (8sz)     2 perce │  ← aktív (kiemelve)
│  ○ Tetves (5sz)         3 napja │
│  ○ Sárkánytűz         1 hete  │
│                                 │
│  [+ Új karakter]                │
│  [📁 Fájlból betöltés...]      │
└─────────────────────────────────┘
```

- Rendezés: utolsó módosítás szerint (legfrissebb felül)
- Aktív karakter jelölve (●), többi (○)
- Megjelenítés: `{név} ({tsz}sz)` + relatív idő + akció chipek: 💾 mentés, ⧉ duplikálás, ✕ törlés (`SlotRow.tsx`)
- Tap: betöltés (aktív karakter váltás)
- "Fájlból betöltés": a jelenlegi fájl-import működés (JSON fájl kiválasztás)
- Relatív idő kijelzés ("2 perce", "3 napja", "1 hete")

### 31.6 Karakter törlés

- ✕ chip → megerősítő popup: cím "Karakter törlése" + halvány leírás "{név} végleg törlődik ..." + "Törlés" gomb (SlotDeleteOverlay)
- `szilank_char_{uid}` eltávolítás
- `szilank_slots` frissítés
- Ha az aktív karakter törlődik: automatikusan a legfrissebb másik lesz aktív
- Ha nincs más: "Új karakter" indul

### 31.7 Fájlba mentés (export)

"Karakter mentése" gomb → overlay popup:

```
┌─────────────────────────────┐
│  Mentés                     │
├─────────────────────────────┤
│  ○ Aktuális karakter        │
│  ○ Összes karakter (backup) │
├─────────────────────────────┤
│  [Tovább]                   │
└─────────────────────────────┘
```

**Aktuális karakter**: egyedi karakter JSON (uid, _undo benne)
**Összes karakter (backup)**: unified backup JSON - az összes localStorage slot egy fájlban:

```json
{
  "szilánk_backup": true,
  "verzió": 1,
  "dátum": "2026-06-19T15:30:00.000Z",
  "karakterek": [ {...karakter1...}, {...karakter2...}, ... ]
}
```

A `szilánk_backup: true` property jelzi, hogy ez unified backup (nem egyedi karakter).

A fájl elkészülte után → második overlay popup:

```
┌─────────────────────────────┐
│  Fájl kész                  │
├─────────────────────────────┤
│  [📤 Megosztás]             │  ← navigator.share() - mobil share sheet
│  [💾 Helyi mentés]          │  ← download (ahogy eddig)
└─────────────────────────────┘
```

- **Megosztás**: `navigator.share({ files: [file] })` - ha a böngésző támogatja (mobil). Ha nem támogatja → gomb rejtve/disabled.
- **Helyi mentés**: a jelenlegi Blob+download mechanizmus.

Fájlnév konvenció:
- Egyedi: `{név_slug}_{tsz}tsz.json`
- Backup: `szilank_backup_{dátum}.json`

### 31.8 Fájlból betöltés (import)

"Karakter betöltése" → "Fájlból..." gomb → fájlválasztó.

Automatikus felismerés a JSON tartalma alapján:
- Ha `szilánk_backup === true` → **unified backup import**
- Egyébként → **egyedi karakter import**

#### Egyedi karakter import

1. Validáció (`validateKarakter`)
2. Ha az `uid` már létezik a slot listában → ImportConfirmOverlay:
   - Felülírás → a meglévő slot felülírása
   - Új példány → importálás új uid-dal
   - Mégse → nem importál
3. Ha nem létezik → új slot hozzáadás
4. Betöltés aktív karakterként

#### Unified backup import

1. Iteráció a `karakterek[]` tömbön
2. Egyenként:
   - Validáció - ha hibás: warning popup ("Hibás entry: {index}. Kihagyva."), folytatás a következővel
   - Ha `uid` létezik → megerősítő popup: "Felülírod: {név}({tsz})?"
   - Ha nem létezik → új slot hozzáadás
3. Nem szakítja meg az importot egy-egy hiba
4. Importálás végén: az utolsó sikeresen importált karakter lesz az aktív (vagy marad az eddigi ha volt)
5. Összesítő: "{N} karakter importálva, {M} kihagyva"

### 31.9 Implementációs megjegyzések

- `crypto.randomUUID()`: modern böngészők (HTTPS/localhost) támogatják
- Fallback uid generálás: `Date.now().toString(36) + Math.random().toString(36).slice(2)`
- localStorage limit: ~5MB böngészőnként. Egy karakter ~12KB, de a checkpointok (max 20, mindegyik közel teljes karakter-snapshot ~10KB) miatt worst case ~210KB/karakter → 16 karakter worst case ~3.4MB. Tipikus használatnál (kevés checkpoint) ~200-500KB.
- Kvóta betelése: az autosave `setItem` hibáját elkapja, és számlálót növel (`useAutoSave` visszatérési érték) → App piros toast ("megtelt a böngésző tárhelye"). NEM néma adatvesztés.
- `navigator.share()`: csak HTTPS + mobil böngésző; desktop-on fallback = csak "Helyi mentés"

---

## §31b Karakter verziók (checkpoint)

Snapshot-alapú verziókövetés a karakteren belül. UI: Szilánk picker → Napló/Verziók overlay (lásd gui_spec 6b). Logika: `engine/checkpoint-utils.ts`.

### Adatmodell
- `karakter.checkpoints[]`: `{ id, név, dátum, snapshot }` - a karakter JSON része (mentődik, URL exportból kizárva)
- `id`: 8 karakteres random azonosító; `név`: max 20 karakter; `dátum`: ISO string
- Rendezés: legújabb elöl; max `MAX_CHECKPOINTS` darab (`ui-constants.ts`)

### Snapshot
- `createSnapshot(karakter)`: a karakter mezők mély másolata (`structuredClone`), KIVÉVE a runtime/meta mezőket: `uid`, `session`, `checkpoints`, `mentés_dátum`, `schema_version`
- Tehát a snapshot a teljes karakterállapot (tulajdonságok, képzettségek, fortélyok, felszerelés, jegyzetek, napló, előtörténet stb.), de nem tartalmaz beágyazott checkpointokat és runtime harc state-et

### Létrehozás
- `createCheckpoint(karakter, név)`: új checkpoint az aktuális állapotból, a lista elejére; `MAX_CHECKPOINTS`-ra vágva
- Napló bejegyzés hozzáadásakor opcionálisan (checkbox) automatikusan is létrejön; auto-név: `autoCheckpointName()` = `"{YYYY-MM-DD} auto mentés"`

### Visszaállítás (két mód)
- `restoreTruncate(karakter, id)`: a kiválasztott checkpointra áll vissza, ÉS töröl minden nála újabb checkpointot (a lista a kiválasztottól lefelé marad)
- `restoreAppend(karakter, id)`: a kiválasztott snapshotot új, legfrissebb bejegyzésként duplikálja (`← {név}` névvel), a többi checkpoint megmarad
- Mindkettő: a snapshot visszaíródik a karakterre, `session` DEFAULT_SESSION-re reset, `uid`/`schema_version`/`mentés_dátum` megőrizve
- Megtekintés (view): a checkpoint állapot csak olvasásra betöltve - a mód toggle disabled (`viewingCheckpoint`)

### Törlés
- `deleteCheckpoint(checkpoints, id)`: id alapján kiszűri a checkpointot

---

## §32 Screen hibahatár (ScreenErrorBoundary)

```
Minden tab screen renderelést `ScreenErrorBoundary` React class component burkolja.
Ha egy screen renderelés közben runtime hiba keletkezik (pl. hiányzó karakter mező):
- A screen helyén piros hibaüzenet jelenik meg a hiba szövegével
- "Újrapróbálás" gomb reseteli az error state-et
- A többi tab és a fejléc továbbra is működik
- Console-ba kerül a részletes stack trace

Implementáció: `components/ScreenErrorBoundary.tsx`; App.tsx - `<ScreenErrorBoundary>` wrapper a `<TabContent />` körül.
```

---

## §33 Sérült státusz automatika

```
input:  session.sebzések.length (sebCount), ÉP, konstansok.sebesülés_kategóriák_száma
formula:
  oszlopMéret = ÉP / sebesülés_kategóriák_száma
  targetFok = calcSérültFok(sebCount, oszlopMéret, kategóriák)   // küszöbök: §45.4

impl: engine/harc/ep-logic.ts → calcSérültFok (pure)
side effect (HarcScreen.tsx useEffect):
  Ha targetFok változik → session.aktív_státuszok frissítés:
    targetFok = 0: "Sérült (X)" eltávolítása
    targetFok > 0: "Sérült ({targetFok})" hozzáadása/frissítése

UI (AktivScreen):
  - "Sérült" státusz chip: locked (nincs ✕ gomb, fok nem kattintható)
  - Státusz picker: "Sérült (auto)" névvel jelenik meg, szürkítve, nem kattintható
```

### §33.1 Felszerelés → Fizikai próba Hátrány

```
Pure: engine/felszereles.ts; konstans: konstansok.yaml `felszerelés`.

Háttér: a `Páncél akadályoztatása` / `Fegyver/Pajzs akadályoztatása` státuszok MEGSZŰNTEK.
  Az egységes modell a Felszerelés keretből számol, a hatás a PRÓBÁKRA megy (NEM harckeret).
  A régi `felszerelés_mgt`→harckeret reactive út kivezetve (§15, refactorlog/2026-10-09.md).

Számítás (md/010_03_06_felszereles.md):
  keret     = 2 + Erő                                         [felszerelésMax]
  terhelés  = Σ (a "számító" források pontja)                 [felszerelésTerhelés]
    fegyver: felszerelés_pont (kész érték a fegyverek_v2.json-ból), ha nálad van (nincs `hely`)
    pajzs:   méret→pont, ha nálad van
    páncél:  struktúra (hajlékony:1/merev:2), ha aktív és lefedettség ≥ páncél_lefedettség_min, nem külső
    kézi:    tárgy méret→pont
  túllépés  = terhelés - keret                                [felszerelésHátrány]
    ≤0 → nincs; 1 → Hátrány-1; 2 → Hátrány-2; >2 → auto kudarc + nem harcol

Integráció:
  - Képzettségpróba (fizikai csoport): KepzettsegProbaPopup EH-jába (`felszEH` prop,
    a KepzettsegCsoport `csoport === 'fizikai'` ágán). nemHarcol → tiltott (auto kudarc).
  - Tulajdonságpróba: TulajdonsagProbaPopup `ehSzint` kezdőérték (`felszEH`), a Fizikai
    tulajdonságoknál (`konstansok.yaml` → `tulajdonság_kategóriák.fizikai`:
    erő/edzettség/ügyesség/gyorsaság; md/010_05_01_00). A KM a pickerrel felülírhatja.
  - KM-mérlegeléses: a jelzés figyelmeztet (warning + alap-EH), nem blokkol harci akciót.

Adatmodell:
  - fegyverek[].hely / pajzs.hely / páncél.hely / felszerelés.tárgyak[].hely (l. §15). Harcban egyik érték sem használható. Fegyvernél a „nincs” a
    Harcértékek fül „Felszerelésben" chipje (5b) is: a Harc fül fegyverválasztóiban kiszürkül; aktív fegyver → Puszta kéz fallback
    (useFegyverInvalidation).
  - UI: FelszerelesSection accordion (Verziók/Napló/Jegyzetek overlay legfelső eleme).

A hosszútávú viselet Akadály-fejezete (md/010_03_07) külön, KM-mérlegeléses, nem próba-EH.
Akadály állapot (`felszereles.ts → akadályÁllapot`): a viselt források közül a legnagyobb `konstansok.akadály_állapot` érték
(fém páncél hajlékony / merev, pajzs kis / közepes / nagy) vagy fegyver-`akadály` (`fegyverek_v2.json`); nem-fém páncél 0; „úton” kikapcsolva 0.
```

---

## §34 Aura

```
input:  karakter.tsz, karakter.tulajdonságok.önuralom
source: 103_01_aura_jellemzoi.md

formula:
  aura = konstansok.aura.tsz_önuralom_szorzó × (tsz + önuralom)

output: aura (mágiaellenállás alap, mágikus akarat)

note: Az Aura leengedhető akarattal (tetszőleges mértékben, kényszer nélkül).
      0 értékű Aura → Zavar (1) Kizökkent státusz + Hátrány-2 Emberismeret próbára.
      Speciális Aurák (tradíció-függő) a §34 keretein kívül esnek (nem implementált).

reactive rules.json:
  Aura: konstansok.aura.tsz_önuralom_szorzó × (tsz + tulajdonságok.önuralom)

impl: Misztikus fül (`MisztikusScreen.tsx`) jeleníti meg az Aura, ME, és Mágia akarata értékeket.
      A Mágiaellenállás (§34.1) = Aura + konstansok.aura.mágiaellenállás_konstans (inline számítás).
```

### §34.1 Mágiaellenállás (ME)

```
source: 103_03_magiaellenallas.md

formula:
  ME = Aura + 10 + módosítók

módosítók (szituációtól függő, nem gépesített):
  + Amulett, varázstárgy, ereklye (szituációs, +1..+3 tipikusan)
  + Litániák, versek mormolása (fortély: Asztrál/Mentál/Fizikai mantra, +1..+3)
  + Képzettségek másodlagos hatásai (+1 per 3 szint, max +5)

note: Nem gépesített a webapp-ban (szituációs módosítók KM döntés).
      Konstans +10 a konstansok.yaml-ban → aura.mágiaellenállás_konstans
```

### §34.2 Mágia akarata

```
source: 103_04_magia_akarata.md

formula:
  Mágia_akarata = Aura + k20 + módosítók

módosítók:
  + Aurakiterjesztés távolság levonás (konstansok.aura.aurakiterjesztés_levonás: táv × szellemkéz / zóna)
  + Auraerősítés formula bónusz (konstansok.aura.auraerősítés_tábla, Aurahangolás próba, Komplexitás-függő)
  + Metódus 3. foka: +2
  + Szituáció/összhang (Előny-Hátrány skála)
  + Képzettségek másodlagos hatásai (+1 per 3 szint, max +5)

note: Nem gépesített a webapp-ban (harci/varázslási szituáció, dobás).
```

### §34.3 Aurapárbaj

```
source: 103_05_auraparbaj.md

formula:
  Mágia_akarata (dobás) >= ME (célpont) → varázslat átjut

Auraerősítés rontás:
  Aktuális Aura -= bónusz_érték (amit próbált)
  Regeneráció: 1 Aura pont / óra

Aurabontás (Aurahangolás formula):
  -2 Aura pont / sikeres alkalmazás
  Visszanyerés: 1 / óra (magától) VAGY Aurahangolás próba (kockázatos)

note: Nem gépesített (dobás-alapú, harci szituáció).
```

---

## §35 Misztikus fül - webapp

```
Képzettség szekciók (misztikus csoport átkerült a Tul/Képz fülről):
  1. Tradíció - max 1 db, kétlépéses picker (tradiciok.json, altípus ha van pl. Szakrális→istenség)
  2. Arkánumok - több felvehető (kepzettsegDefs: "Arkánum:*"), picker disabled ha nincs Tradíció
     Tradíció nélkül: nevek piros, picker "⚠ Tradíció szükséges"
  3. Faj misztérium - 1 db, automatikusan a karakter faj nevéhez kötött, nem törölhető, min szint: 0
  4. Ősi nyelv ismerete - többször felvehető, free-text popup (név megadás)
  5. Misztikus fortélyok - a Fortélyok fülről ide áthelyezve (csoport "misztikus")
     Felvétel: közös FortélyFelvétel wizard (FortelyFelvetel.tsx)
     - Többszörös + fix lista (Belső/Külső síkok): lista picker → közvetlen felvétel
     - Többszörös + free-text (Mentálfonál): free-text input → Kiérdemelt lépés, ha kiérdemelhető=true (jelenleg egyik misztikus sem)
     - Nem többszörös: közvetlen felvétel + fok picker (ha maxfok > 1)
     Fok módosítás: koppintás a sorra → fok popup (ha maxfok > 1), egyébként "1 fok a maximum" hint
     Pöttyök: 3 pozíció (balról töltve, mint Fortélyok fülön)
     ABC rendezés (hu locale)

Kijelzett értékek (felső sor):
  Mágiaellenállás = Aura + konstansok.aura.mágiaellenállás_konstans (10)
  Mágia akarata = Aura + k20 (kijelzés: "{Aura} + k20")
  Aura = reactive engine (§34)

Szint választó: overlay popup (0/1-15 grid), mint Tul/Képz fülön
Szint limit: primer max = tsz (piros jelzés ha túllépés)

Játék módban: csak azok a szekciók látszanak amikben van felvett elem (szint > 0)
```

## §35b Fortély schema mezők

```
Fortély yaml séma (data/schemas/fortely.yaml) - releváns generált mezők a fortelyok.json-ban:
  név, csoport, alcsoport, maxfok, session_toggle, emlékeztető, kiérdemelhető,
  kp_perfok, ingyenes_perszint, többszörös_típus, többszörös_lista,
  leírás, kiterjeszti_normál, kiterjeszti_erős, fokok[], md_fájl

  kiterjeszti (forrás-yaml, 2026-10-28): objektum-lista `{ képzettség: "<id>", leírás: "<szöveg>" }` a
    `normál` és `erős` kulcs alatt (nem puszta id-lista). `leírás` opcionális (default ""), forrása a
    kapcsolódó képzettség md "Normál/Erős kiterjesztés" listaeleme. A `fortelyok.json`
    `kiterjeszti_normál/_erős` CSAK az id-listát viszi (string[], a webapp FortelyDetails így használja);
    a `leírás` a `kiterjesztesek.json` entry-be kerül (l. §37.7).

  kiérdemelhető: boolean - ha true, a felvételi wizard-ban választható a "⭐ Kiérdemelt" opció
    true: szabad (mind), kiemelt (kivéve: Analfabéta, Apró / Nagy méretű lény - csak karakteralkotáskor)
    false: harci, távharc, általános, érzékek, misztikus (mind, Mentálfonál is)
    Webapp: a választó csak szabad és többszörös fortélynál jelenik meg (Fortélyok fül + Misztikus fül), a mező szerint;
    nem többszörös, nem szabad fortély mindig "felvett" (pl. Vakság: a később szerzett nem rögzíthető kiérdemeltként).

  md_fájl: string - relatív path az md/ könyvtáron belül (pl. "fortelyok.harci/mesterfegyver.md")
    Generálás: `generate_tables.py` - `fortelyok.{alcsoport}/{fájlnév}.md` formátumban
    Webapp: `MdLink` komponens használja (🔗 ikon → GitHub szabályrendszer link)

  todo mező: TÖRÖLVE a schemából (2 fortélynál maradt nem-üres: alakzatharc, antissjaras)
```

## §36 Harci képzettségek - Harcértékek fül

```
A "Harcmodorok" read-only szekció helyett szerkeszthető "Harci képzettségek" szekció.
Képzettség lista: kepzettsegDefs csoport="harci" többszörös altípusokkal kibontva.
  Közelharc, Kardvívás, Rombolás, Lándzsavívás, Ostorharc (Harcmodor többszörös)
  Hajítás, Íjászat, Lövészet, Ostromlövészet, Mágikus célzás (Távolsági harcmodor többszörös)
  Alakzatharc, Harci láz (önálló)

UI: név (flex:1) + szint (kep-szint class, limit jelzés) + −/+ gombok + ✕ (megerősítő popup)
  Min szint: 1 (−gomb disabled), Max: 15 (+gomb disabled)
  Szint > tsz: piros (kep-over)
  Dropdown: "+ Harci képzettség..." (nem felvettek)

Átkerült a Tul/Képz fülről: "harci" csoport ott nem jelenik meg.
```

---

## §37 Próbadobások és Célszámok

Forrás: md/010_05_04_tulajdonsagproba.md, md/030_06_01_kepzettsegproba.md

**Paraméterek a data layerben** (2026-10-17): `konstansok.yaml → próba` - típusonként (`tulajdonság` / `képzettség`)
kocka, célszám-lista (`nehézségek`, `nehézségek_extra`), `kiemelt_különbség`, `másodlagos_levonás`; közös:
`előny_hátrány_max`, `összetett_max_másodlagos`, `vállalás {max, kocka}`, `helyettesítés {min_szint, osztó, max}`.
A két popup közös logikája: `engine/proba/proba-common.ts` (pure; E/H forrás-sorok: `státuszEHForrások`, `felszerelésEHForrás`),
`components/proba/useProbaDobas.ts` (dobás-állapot), `useProbaValasztas.ts` (érzék + szituációs sorok), `ProbaReszek.tsx` (UI-részek: Összetett chip / picker,
érzék-sor, összegző, dobás-sor, eredmény). Az E/H skála a kocka-rétegben (`engine/dice.ts EH_SZINT_MAX`) szinkron másolat,
az egyezést teszt őrzi.

### 37.1 Tulajdonságpróba

```
Tulajdonság + k6  vs  Célszám

Célszámok:
  3: Könnyű
  4: Átlagos
  5: Nehéz
  6: Nagyon nehéz
  7: Rendkívül nehéz
  8: Emberfeletti

Siker/Kudarc mérték: ±3 különbség = kiemelt eredmény
Előny/Hátrány: [-2; +2] skála (Státuszok + Felszerelés §33.1; clampEHSzint)
Lehetetlen: tulajdonság + 6 < célszám → nem dobható
Biztos siker: tulajdonság + 1 >= célszám → dobás nélkül sikeres

Előny/Hátrány dobás (k6):
  Előny+N: (N+1) db k6, legnagyobb számít
  Hátrány-N: (|N|+1) db k6, legkisebb számít
  Sima (0): 1 db k6
```

Webapp implementáció: `TulajdonsagProbaPopup.tsx` (Játék mód, Tulajdonság box kattintás).
Helperek: a közös `engine/proba/proba-common.ts → probaLehetetlen / probaBiztosSiker` (közvetlenül a popupból).
Dice: `engine/proba/proba-allapot.ts → próbaKockák(ehSzint, kocka, összetettDb)` (fő kocka + összetett másodlagosok) és `vállalásDobás`; a `useProbaDobas` / Vállalás és a sim `próbaDobás` is ezt hívja (`kocka` = `konstansok.próba.kocka`). A harci dobások: `engine/harc/dobasok.ts`.

### 37.2 Képzettségpróba

```
Tulajdonság + Képzettség szint + k10  vs  Célszám

Célszámok:
   6: Könnyű
   9: Átlagos
  12: Nehéz
  15: Nagyon nehéz
  18: Rendkívül nehéz
  21: Emberfeletti
  30: Maximum

Lépésköz: 3 (fokozatonként)
Siker/Kudarc mérték: ±6 különbség (2 fokozat) = kiemelt eredmény
Előny/Hátrány: [-2; +2] skála (Státuszok `statusz-proba.ts → calcStátuszPróbaEH`
  + Felszerelés §33.1 fizikai csoportnál; clampEHSzint). A kiterjesztés §37.7 statikus módosító, nem E/H.
Helyzetfüggő módosítók: a képzettség yaml táblái (dobó-oldali pontok, enyhítéssel - kepzettseg-proba-calc.ts)
Lehetetlen: tulajdonság + szint + 10 < célszám → nem dobható
Biztos siker: tulajdonság + szint + 1 >= célszám → dobás nélkül sikeres
```

Webapp: `KepzettsegProbaPopup.tsx`.
Pure helperek (`engine/proba/kepzettseg-proba-calc.ts`): `probaLehetetlen(tulÉrték, szint, célszám)`, `probaBiztosSiker(tulÉrték, szint, célszám)`.

### 37.3 Próba képzetlenül

```
Dobásmódosító: -3, ellenpróbánál is (ha képzettség szint = 0)
Fizikai képzettségeknél: nincs büntetés
```

### 37.4 Vállalás (képzettségpróba)

```
Bónusz a próbára: +1..+3 (játékos választ)
Kritikus hiba próba: k6 vs vállalás_érték
  Ha dobás ≤ vállalás_érték → Kritikus hiba

Megkötés: vállalás ≤ képzettség szint
Összetett próbánál nem alkalmazható.
```

### 37.5 Összetett próba (mindkét típus)

```
Elsődleges: maximális nehézség célszám
Másodlagos: 1 fokozattal alacsonyabb (Tulajdonság: -1, Képzettség: -3)

Dobások száma: KM döntés (feladat hossza alapján)
```

### 37.6 Helyettesítés (képzettségpróba)

```
Helyettesítő képzettség szint / 3  (lefelé kerekítve)
Max helyettesítő érték: 5
Nem adódik hozzá - kiváltja az elsődleges képzettséget.
```

### 37.7 Képzettség-kiterjesztés statikus módosító (fortély foka szerint)

Forrás: md/030_08_01_kepzettsegek_fortelyok_kapcsolata.md

Egy fortély Normál vagy Erős kiterjesztésben kapcsolódhat egy képzettséghez (`tables/kiterjesztesek.json`).
A képzettségpróba alapjára adott statikus módosító a kiterjesztő fortély **felvett fokából** adódik (NEM Előny/Hátrány, így a Státuszok `[-2; +2]` korlátja nem nyeli el):

`kiterjesztesek.json` entry (inverz mapping, kulcs = képzettség-id): `{ fortély (id), név, típus (normál/erős),
maxfok, leírás }`. A `leírás` (2026-10-28) a kapcsolat szövege a kapcsolódó képzettség md-jéből, a fortély yaml
`kiterjeszti` objektum-pár `leírás` mezőjén át (l. §35b). Üres, ha a md listaelemnek nincs tételes magyarázata.

**Source of truth = a képzettség md "Normál/Erős kiterjesztés" szekciói.** A fortély yaml `kiterjeszti` ebből
generálódik; a szinkront build-gate őrzi: `data/gen/kiterjesztes_check.py` (`generate_tables.py →
validate_kiterjesztes_sync`, post-hoc a `kiterjesztesek.json`-ra). Eltérés (md-ben van/data-ban nincs, vagy
szint-eltérés) → build hiba. Determinisztikus statikus szövegelemzés. Parse-szabály: a kiterjesztés-tétel a
listaelem elején álló ELSŐ `fortelyok.*` link (a leírásban hivatkozott további linkek nem tételek).

```
típus    fok            hatás
──────────────────────────────────────
Normál   0 (nincs)      -3
Normál   1              +0
Normál   2              +2
Erős     0 (nincs)      nem dobható (auto kudarc)
Erős     1              +0
Erős     2              +2
```

Általánosan (fok ≥ 1): `mod = (fok - 1) × kiterjesztés_fokbónusz`; Normál 0.fok: `-kiterjesztés_hiány`; Erős 0.fok esetén a próba tiltott.
Konstansok: `konstansok.yaml → próba.képzettség.kiterjesztés_hiány: 3`, `kiterjesztés_fokbónusz: 2`.
Több kijelölt kiterjesztés (`calcMultiKiterjesztésMod`): hiányzó Erős → tiltott; hiányzó Normál → `-3` (nem halmozódik);
egyébként a legmagasabb bónusz számít (nem halmozódik).
A módosító a `bázis`-ba kerül: `bázis = tulÉrték + effSzint + kitMod` (`KepzettsegProbaPopup.tsx`).

Előny/Hátrány dobás (webapp): `engine/dice.ts → rollElőnyHátrányDie(szint, 10)`:
- `szint > 0` (Előny+N): `N+1` db k10, a legnagyobb számít
- `szint < 0` (Hátrány-N): `|N|+1` db k10, a legkisebb számít
- `szint == 0`: egyetlen k10

Implementáció: `KepzettsegProbaPopup.tsx` (Játék mód, képzettség accordion 🎲).
Pure helperek (teszteltek, `kepzettseg-proba-calc.ts`; `előnyHátrányLabel` a `dice.ts`-ben): `kiterjesztésMódosító(típus, fok, konstansok)`, `calcMultiKiterjesztésMod(kitek, fokok, konstansok)`, `buildFortélyFokok(fortélyok)`, `előnyHátrányLabel(szint)`; a siker-feltétel: `proba-common.ts → probaSiker(bázis, dobás, célszám)`.

### 37.8 Ellenpróba

Forrás: md/030_06_01 (Ellenpróba, Döntetlen ellenpróba, Összetett ellenpróba).

```
input:  két próba (Tulajdonság- vagy Képzettségpróba, §37.1 / §37.2), mindkettő célszám nélkül
        (a próba összes opciója él: E/H, érzék, kiterjesztés, helyettesítés, vállalás, összetett ...)
érték(próba):
  dobott próba              → összeg (bázis + kocka + módosítók)
  Biztos siker (dobás nélkül) → +∞   (minden dobást ver)
  tiltott / Lehetetlen       → -∞   (mindenkinek kikap)
egy kör: győztes = a nagyobb érték; egyenlő (két ∞ is) → döntetlen (győztes: nincs)
  döntetlen: a hatás is döntetlen; ha kell győztes, ugyanaz az ellenpróba ismétlődik
    (Tulajdonság- és Képzettség-ellenpróbánál egyformán)
összetett ellenpróba: darab = páratlan, 1..9 kör; győztes = aki több kört nyert (egyenlő → döntetlen)
output: { győztes: próbázó | ellenfél | döntetlen, körönkénti próba-eredmények }
```

Nem gépesített: döntetlen után az ellenpróba megismétlése (KM dönt).

### 37.9 Szituáció-próbák

Forrás: md/150_szituaciok.md, md/szituaciok/*.md (éles). Adat: `szituaciok.yaml` (séma: `schemas/szituacio.yaml`) - a
szituációnként felsorolt próba-ágak; 47 szituációból 14-nek nincs gépi próbája (szöveges, vagy harci lépésekkel
játszható le: a `megjegyzés` a recept).

```
input:  szituáció, ág (egy ágnál elhagyható), oldalanként: ki, tulajdonság (ha az ág többet kínál),
        képzettség-elem (ha az ág csak az alapot adja: "harcmodor" → "harcmodor/<elem>"), nevesített módosítók,
        + a próba saját opciói (§37)
ág → próba-típus: `képzettség` van → Képzettségpróba, különben Tulajdonságpróba; tulajdonság ∈ ág.tulajdonság
módosítók: az ág `módosítók[]` listájából névvel választva; egy `csoport`-ból legfeljebb egy
  dobás-módosító = Σ (választott módosítók) + a próba saját `módosító`-ja
HA az ágnak nincs ellenpróbája:
  nehézség = ág.nehézség[sor] (tábla: {érték, feltétel})  VAGY  a KM által adott érték (tábla nélküli ágnál)
  célszám = nehézség.érték; a próba a §37.1 / §37.2 szerint
HA az ágnak ellenpróbája van (ág.ellenpróba: képzettség?, tulajdonság[], módosítók[]):
  nincs nehézség; a másik fél ugyanígy állítja össze a próbáját;
  feloldás: §37.8 (összetett ellenpróba: darab)
output: { szituáció, ág, nehézség | ellenpróba-módosítók, a próba / ellenpróba eredménye }
```

Webapp: a szituációk a képzettség / fortély „Kapcsolódó szituációk” linkjei (`kapcsolódik`); a próba a Próba-hubon kézi.
Implementáció: a próba-feloldás `engine/proba/proba-allapot.ts` (ellenpróba: `ellenpróba: true` → nincs célszám);
az ág- és módosító-választás és az összevetés: `sim/szituacio.ts`.

---

## §38 Lovas harc rendszer

Forrás: md/067_00_harc_hatasrol.md, md/067_01_lovas_harc_szabalyai.md, md/067_02_lovas_leglovas_fortelyok.md, md/067_03_lovas_harci_taktikak.md, md/067_04_lovas_manoverek.md

### 38.1 Alapszabályok

Lovas harc aktiválás: a játékos az Aktív fülön a "Lovas harc" (id: `lovas_harc`) vagy "Léglovas harc" (id: `léglovas_harc`) harci helyzetet választja.

```
Fortély nélkül (0.fok, Alapeset):
  TÉ: -9
  VÉ: -9
  Fegyverhossz: +2 kategória bónusz (a hátas előnye, virtuális érték)
  Követelmény: min_fegyverméret 3, mint fortéllyal (0. fok követelménye)
  A fortély bónuszai NEM járnak

Fortéllyal (1-3.fok):
  TÉ: +3 / +6 / +9 (Lovas harc fortély fokonként)
  VÉ: +3 / +6 / +9
  Fegyverhossz: +2 kategória bónusz (hátas miatti magaslat, fok-független)
  Követelmény: min_fegyverméret 3 (a `követelmények` tömbben, feltétel: `harci_helyzet:(lég)lovas_harc`) - webapp warning-only, nem blokkol

❌ "Magasabbról" harci helyzet NEM aktiválható lovas/léglovas harc közben
```

### 38.2 Fortélyok (meglévő data layer)

Lovas harc, Léglovas harc, Harci kocsihajtás: fokonkénti TÉ / VÉ módosítók `harci_helyzet:<lovas_harc | léglovas_harc | harci_szekér>` feltétellel, a 0. fok Alapeset-büntetés (§16.1) - értékek: `data/sources/fortelyok/` (itt nem másoljuk).

note: A "Lövés hátasról" CÉ levonása függ a hátas tempójától (léptetés/ügetés/vágta) és a fortély fokától.
      A webapp a tempót nem ismeri, ezért nincs automatikus módosító: a Lovas / Léglovas harc helyzet a Célzó
      dobás ablakban ⚠ sorban mutatja a teljes táblát (`megjegyzés_dobásra.cé_dobás`), a játékos kézzel állítja be.

### 38.3 Fegyverhossz +2 kategória bónusz

```
if "lovas_harc" ∈ aktív_helyzetek OR "léglovas_harc" ∈ aktív_helyzetek:
  effektív_fegyverhossz = fegyver.fegyverhossz + 2   // képzetlenül is (0. fok, Alapeset)

Hatás: a Fegyverelőny/Fegyverhátrány meghatározásnál az effektív fegyverhosszal számol.
Követelmény (nem hatás): min_fegyverméret 3 - a fortély `követelmények` tömbjében, típus
"min_fegyverméret", feltétel `harci_helyzet:(lég)lovas_harc". Webapp: warning-only
(getMinFegyverhosszWarning), nem blokkol; fortély nélkül a 0. fok követelményét nézi.
```

Implementáció:
- A Fegyverelőny / Fegyverhátrány látható harci helyzet (csoport `fegyverviszony`, Fegyverazonosság = egyik sincs), a sessionben tárolódik: a játékos a Harc fül "Fegyverviszony" gombjával vagy a harci helyzet választó "Fegyverviszony" csoportjával állítja (`sessionFegyverviszony`, `fegyverviszonyBeállít` - `helyzet-helpers.ts`); a VÉ csökkentés popup ezt jelöli ki előre, de bármelyik választható. Az effektív fegyverhosszt a webapp nem veti össze automatikusan az ellenféllel (a sim a párból számolja: `párFegyverviszony`)
- A +2 kategória bónusz a Harc fül "Fh" oszlopában (HarcFegyverTable, `ph-bonus` szín) és a Részletes értékekben (HarcReszletek) jelenik meg
- Data-driven: fortély yaml `fegyverhossz` cél módosító (flat, feltétel: `harci_helyzet:X`), a calcFortelyMods generikusan gyűjti `fortelyMods['fegyverhossz']`-ba
- Min fegyverhossz: fortély yaml `min_fegyverméret` követelmény (a `követelmények` tömbben), AktivScreen figyelmeztetésként jeleníti meg (piros `⚠`) a harci helyzet info sávban ha aktív fegyver nem éri el (warning-only, nem blokkol)
- ✅ IMPLEMENTÁLVA

### 38.4 Harci helyzet kizárások és fegyverfogás tiltás

#### Kizárások (harci_helyzetek.yaml `kizár_helyzetek`)

A Lovas/Léglovas harc helyzet aktiválásakor a kizárt helyzetek automatikusan eltávolítódnak (meglévő logika).

| Helyzet | kizár_helyzetek |
|---------|----------------|
| Lovas harc | magasabbról, léglovas_harc, harci_szekér, belharci_helyzet, földön_fekve, helyhez_kötve, levegőből, orvtámadás, takarásban |
| Léglovas harc | magasabbról, lovas_harc, harci_szekér, belharci_helyzet, földön_fekve, helyhez_kötve, csúszós_talaj, orvtámadás, takarásban |
| Magasabbról | lovas_harc, léglovas_harc, földön_fekve, levegőből, belharci_helyzet, elvesztett_egyensúly, harci_szekér |

#### Fegyverfogás tiltás (harci_helyzetek.yaml `tiltott_fegyverfogások`)

Új mező - data-driven. Ha egy aktív helyzet tartalmazza a fogás id-ját, az a Fegyverfogás picker-ben disabled.
Ha a helyzet hozzáadásakor a karakter tiltott fogásban van → automatikusan visszaáll "Egyfegyveres"-re.

| Helyzet | tiltott_fegyverfogások |
|---------|----------------------|
| Lovas harc | fegyver_hárító, kétkezes |
| Léglovas harc | fegyver_hárító, kétkezes |

Státuszból: a `csak_egyfegyveres_fogás` Hatás (`letilt fegyverfogás`, md/081; pl. Kéz (1) Használhatatlan) minden nem-Egyfegyveres fogást letilt a pickerben (`státuszCsakEgyfegyveres`, effekt.ts). Státusz-váltáskor (AktivStatuszok) a `státuszFogásSzinkron` (helyzet-helpers.ts) Egyfegyveresre állít, a bal kéz / pajzs ürül.

### 38.5 Lovas taktikák

Két új taktika a `taktikak.yaml`-ba:

```yaml
- név: "(Lég)Lovas roham"
  fokozatos: false
  módosítók:
    TÉ: 6
    SP: 10
  megjegyzés: "1 oda-vissza csapás. VÉ büntetés NINCS. Elég hely kell a begyorsuláshoz (KM)."
  kötelező_társ: "1_támadás"
  megkötések:
  - típus: "harci_helyzet"
    mód: "szükséges"
    érték: ["lovas_harc", "léglovas_harc"]
  - típus: "fortély"
    mód: "szükséges"
    érték: ["lovas_harc", "léglovas_harc"]
  kombó_mód: "whitelist"
  kombó_lista: ["1 támadás"]
  fortély_bővítés: null
  id: "lovas_roham"

- név: "(Lég)Lovas támadás galoppból"
  fokozatos: false
  módosítók:
    TÉ: 3
    SP: 5
  megjegyzés: "1 oda-vissza csapás. VÉ büntetés NINCS. Hely kell a begyorsuláshoz (KM), rohamnál kevesebb."
  kötelező_társ: "1_támadás"
  megkötések:
  - típus: "harci_helyzet"
    mód: "szükséges"
    érték: ["lovas_harc", "léglovas_harc"]
  - típus: "fortély"
    mód: "szükséges"
    érték: ["lovas_harc", "léglovas_harc"]
  kombó_mód: "whitelist"
  kombó_lista: ["1 támadás"]
  fortély_bővítés: null
  id: "lovas_támadás_galoppból"
```

Képzettségpróba nincs: a fortély 1. foka elég (md/067_03). Az `1 támadás` kötelező társ (§21.1).

Fontos: A "(Lég)Lovas roham" kiváltja a gyalogos "Roham"-ot és "Öngyilkos roham"-ot.
Megkötés: `harci_helyzet/szükséges` - **új megkötés típus** (eddig csak `tiltott` létezik).
Ha a szükséges harci helyzet NEM aktív → a taktika disabled a picker-ben.

A megkötés új `mód: "szükséges"` logika:
```typescript
if (mk.típus === 'harci_helyzet' && mk.mód === 'szükséges') {
  const szükséges = Array.isArray(mk.érték) ? mk.érték : [mk.érték];
  if (!session.aktív_helyzetek.some(h => {
    const hDef = data.harciHelyzetek.find(d => d.név === h);
    return hDef && szükséges.includes(hDef.id);
  })) return false;
}
```
note: `aktív_helyzetek` neveket tárol, `szükséges` értékek id-k → lookup szükséges.

A gyalogos "Roham" / "Öngyilkos roham" vs Lovas taktikák viszonya:
- Szabály: ha lovas_harc/léglovas_harc aktív, "Roham" és "Öngyilkos roham" disabled
- Implementáció: "Roham" + "Öngyilkos roham" → megkötés: `harci_helyzet/tiltott/"Lovas harc"` és `"Léglovas harc"` (helyzet névvel, mint a többi tiltott megkötés)

### 38.6 Lovas manőverek (data layer)

Három meglévő manőver bővítés + 1 placeholder kiegészítés a `manoverek.yaml`-ban:

```yaml
- név: "Hátas táncoltatása"
  típus: "lovas"
  nehézség: 0
  fázisok: "M"
  hatás: "Soron kívüli Megakasztás minden harcérintkezésben lévő ellenfél ellen. Távharc VÉ: Kiszámíthatatlan mozgás."
  id: "hátas_táncoltatása"

- név: "Lovas áttörés"
  típus: "lovas"
  nehézség: 4
  fázisok: "V,E"
  hatás: "Áttörés ellenfél sorain. Célszámba a legmagasabb ellenfél Manőver Alap számít. Sikernél ellenfelek szétszóródnak: Elvesztett egyensúly a következő kör végéig."
  helyzetfüggő_módosítók: ellenfelek száma (0 / -2 / -4), szálfegyver (-2)
  id: "lovas_áttörés"

- név: "Lovas, léglovas megakasztása"
  típus: "lovas"
  nehézség: 4
  fázisok: "M,E"
  hatás: "GYALOGOS végzi lovas ellen. Szúró szálfegyver VAGY romboló fegyver + Fegyverelőny szükséges. Sebző dobás a lovasra, 10 ÉP sebtől Hátasról leesés 1. pont (nyeregben marad-e)."
  id: "lovas_megakasztása"

- név: "Lóhátról lerántás"
  típus: "lovas"
  nehézség: 6
  fázisok: "M,V,E"
  hatás: "GYALOGOS végzi. Sikernél a lovas földre kerül, sebződés: Hátasról leesés 2. pont."
  helyzetfüggő_módosítók: hátas mozgása (0 / -3 / -6), Lóhátról lerántás alkalmas fegyver-extra (+2)
  id: "lóhátról_lerántás"
```

A meglévő `"Lovas, léglovas megakasztása"` (id: `lovas_megakasztása`) típus: "lovas", hatás szöveg frissítve.

Az Aktív fül manőver picker-ben: új "Lovas" kategória csoport megjelenik (mint "Általános"/"Belharcos" mellett).

### 38.7 Leesés szituáció (informatív, nem kalkulált)

A leesés mechanika (sebesüléskor Lovaglás próba, Akrobatika próba) a KM kezeli narratívan.
A webapp nem kalkulálja automatikusan - informatív szövegként a "Lovas harc" helyzet infó mezőjében hivatkozik rá.

```
Sebesüléskor leesés veszélye:
  seb >= 10 ÉP → Lovaglás próba: Nehézség = MIN(seb ÉP, 18)

Leesés → Akrobatika próba:
  Áll/Lassú: Nehézség 9, SP: k20+4
  Üget: Nehézség 15, SP: k20+8
  Vágta: Nehézség 18, SP: k20+10
```

### 38.8 Idomítatlan hátas (informatív)

```
TÉ: nem támadhatsz
VÉ: -10
Lovaglás/Léglovaglás képzettségpróba körönként (Nehézség: 12, vad hátasnál a képzettség -3 módosítójával)
```

A webapp nem modellezi külön - informatív szöveg, KM kezeli.

---

## §39 Méreggenerátor (TERV - NEM IMPLEMENTÁLT)

Forrás: md/141_mereggenerator.md, md/143_mereg_tulajdonsagai.md, md/144_meregellenallas_proba.md, md/145_meregerzekeles.md, md/146_meregazonositas.md, md/148_peldamergek.md

KM eszköz (szabályszint): méreg összeállítása paraméterekből → Komplexitás és jellemzők kiszámítása. A méreg kikeverése Mérgek + Intelligencia képzettségpróbához kötött, amelynek Nehézsége a Komplexitással egyenlő. A dobás rejtett.

### 39.1 Méreg jelleg csoportok (hordozó közeg)

```
- Étel és italmérgek
- Légimérgek
- Kontaktmérgek
- Fegyvermérgek
```

### 39.2 Összetevő csoportok

```
- Állati
- Növényi
- Ásványi (szervetlen)
```

### 39.3 Komplexitás formula

```
Komplexitás =
  + (1) Erősség
  + (2) Súlyosság
  + (3) Hatáskezdet
  + (4) Hatástartam
  + (5) Bomlási idő
  + (6) Kimutatási idő
  + (7) Elállás
  + (8) Speciális

Mérgek képzettségpróba: Intelligencia + Mérgek szint + k10 vs Komplexitás
  (Komplexitás = a próba Nehézsége)
```

A Komplexitás szándékosan mehet a 21-es "Emberfeletti", sőt a 30-as maximum próbacélszám fölé is - az ilyen mérgek legendás vállalkozások (lásd Múló évszakok, Komplexitás 28).

Minimum szükséges Mérgek szint: nincs külön képlet. A korlátot az egyes tengelyek "biztos tudás" (Mk) küszöbei adják (Hatáskezdet, Bomlási idő, Kimutatási idő) - a méreg Mk követelménye a benne szereplő legmagasabb tengely-küszöb.

### 39.4 (1) Méreg Erőssége (1-10)

```
Skála: 1 (leggyengébb) - 10 (legerősebb)
Méregellenállás próba célszáma = Erősség (NEM a Komplexitás, NEM a Súlyosság)
Az Erősség nem egyenlő a romboló hatással (létezik erős altató is).
```

Adag (KM dönt, Erősség el is térhet):

```
 0: Normál adag
-1: Kis adag   → nehezebb észrevenni (Méregérzékelés), könnyebb ellenállni
+1: Nagy adag  → könnyebb észrevenni, nehezebb ellenállni
```

### 39.5 (2) Hatás súlyossága (1-5)

| Érték | Hatás | Fájdalom → Státusz |
|-------|-------|--------------------|
| 1 | Enyhe rosszullét, hányás | Fájdalom(9) → Fizikai(1) Fáradtság |
| 2 | Bódultság státusz, Görcs | Fájdalom(12) → Fizikai(2) Kimerültség |
| 3 | Kábultság státusz, Részleges bénulás | Fájdalom(15) → Fizikai(2) Kimerültség |
| 4 | Életveszély, Alvás, Teljes bénulás | Fájdalom(18) → Fizikai(2) Kimerültség |
| 5 | Halál | Fájdalom(21) → Fizikai(3) Elcsigázottság |

Másodlagos hatás (sikeres Méregellenállás próba esetén is érvényesül, Komplexitást emel):

```
+0: nincs másodlagos hatás
+2: 2 fokkal enyhébb Súlyosság
+4: 1 fokkal enyhébb Súlyosság
```

### 39.6 (3) Hatáskezdet

Bevitel után mennyi idő múlva hat. Mk = Mérgek biztos tudás küszöb.

```
+2: harc végén         Mk 5
+4: következő körben    Mk 7
+5: azonnal            Mk 9

+1: 1 jelenet után (harcon kívül)
+0: néhány óra múlva
+1: 1 napon belül
+2: 1 héten belül       Mk 5
+3: 1 holdfordulón belül Mk 7
+4: hónapok múlva       Mk 9
+5: évek múlva          Mk 12
```

### 39.7 (4) Hatástartam

Az aktiválódás után meddig tart a hatás.

```
+0: 1 kör
+1: 2 kör
+2: harc végéig; rövid jelenet (harcon kívül)
+3: pár óra (harcon kívül)
+5: hónapok (Kimutatási idő egyezzen)
```

### 39.8 (5) Bomlási idő

Meddig áll el szabad levegőn / folyadékban / pengén kibontás után.

| Érték | Időtartam | Min. Mk |
|-------|-----------|---------|
| 0 | Pár másodperc | - |
| 1 | 1 perc | - |
| 2 | 10 perc | - |
| 3 | 1 óra | - |
| 4 | 1 nap | 6 |
| 5 | 1 hónap | 9 |
| 6 | Örökké | 12 |

Több komponensű méreg minimum-korlát: ha a komponenseket időben elnyújtva kell beadni (lásd 39.11 Speciális), akkor

```
Bomlási idő >= (utolsó és első komponens beadása közti idő) + Hatáskezdet
```

Indok: a korábban beadott komponenseknek ki kell tartaniuk a szervezetben/hordozóban, amíg a méreg összeáll és hatni kezd - különben lebomlanak. Így a drága Bomlási időt nem lehet egy gyorsan ható utolsó komponensre terhelve megspórolni. Ez akkor is igaz, ha a komponensek egyenként ártalmatlanok, és csak együtt hatnak.

### 39.9 (6) Kimutatási idő

Eddig kimutatható a szer a Hatástartam lejárta után.

| Érték | Időtartam | Min. Mk |
|-------|-----------|---------|
| 0 | 1 nap | - |
| 2 | fél nap | - |
| 3 | 1 óra | 6 |
| 4 | hatás lejárta után nem | 9 |

### 39.10 (7) Elállás

Lezárt állapotban (fiolában, tablettában) eddig áll el.

```
0: 1 holdfordulón belül
2: 1-2 év
4: örökké
```

### 39.11 (8) Speciális módosítók

| Módosító | Leírás |
|----------|--------|
| +3 | Plusz 1 hordozó közeg (étel/ital, légnemű, véráram): a csatornák egyenként ártalmatlanok, csak együtt, a szervezetben összeállva hatnak (bináris méreg) |
| +2 | Sűrű: 1 teljes adag kevés anyagban is elfér, nehezebb észrevenni |
| +3 | Színtelen |
| +3 | Szagtalan/ízetlen (egyben értendő) |
| -3 | Nem baj, ha büdös / feltűnő ízű (a méreg érzékszervi feltűnősége vállalt - kedvezmény) |
| +3 | Félrevezető tünetek 3 (ennyivel nő az azonosítás nehézsége) |
| +6 | Félrevezető tünetek 6 (ennyivel nő az azonosítás nehézsége) |
| +0 | Szabadban sem eloszló légméreg (nem nehezebb, de speciális fizikai közvetítő kell, pl. füstöt okádó labdacs, folyamatos utánpótlással) |

### 39.12 Kikeverési próba módosítói és narratív bónuszok

A Mérgek képzettségpróbát (kikeverés) befolyásoló helyzetfüggő módosítók (md/kepzettsegek.primer/altalanos/mergek.md):

```
Felszerelés:  -3 szegényes / +0 normál / +3 jól felszerelt labor
Komponensek:  -3 hiányzó de helyettesíthető / 0 mind megvan
Élettan fortély: +2 (minden próbára)
Vállalás: +1..+3 (legfeljebb a Mérgek szint; kritikus hiba kockázattal)
```

Rendkívül magas Komplexitású mérgeknél narratív bónuszok is indokoltak lehetnek (mágikus/szakrális rituálék, együttállások, varázstárgyak, ereklyék, szimpatikus mágiával a célpont vére/haja) - ezek Helyzetfüggő módosító bónuszt adhatnak; részletezésük a mágiarendszerre / KM-re marad.

Elvi maximum kikeverési dobás (minden kedvező tényezővel): 15 (szint) + 5 (tulajdonság) + 10 (k10) + 3 (vállalás) + 2 (Élettan) + 3 (labor) = 38 (narratív/misztikus bónuszok ezen felül).

### 39.13 Méregellenállás próba

```
(Edzettség + k6) vs Méreg Erőssége     (NEM a Komplexitás, NEM a Súlyosság)

Fortély: Méregálló bónuszt ad
Kiemelt siker: az esetleges Másodlagos hatás sem érvényesül
Sikertelen: elsődleges hatás érvényesül
Sikeres: csak a másodlagos hatás (ha van), egyébként semmi
```

### 39.14 Méregérzékelés

Két típusú próba dobható egymás után; ha bármelyik sikeres, a karakter kiszúrta a mérget.

```
1. Képzettségpróba: Mérgek + Érzékenység (csak ha Mérgek >= 3.szint)
   Nehézség: 12
   Helyzetfüggő: -3 Színtelen, -3 Szagtalan, -2 Sűrű, +3 büdös / feltűnő ízű,
                 -2 Kis adag, +3 Nagy adag

2. Tulajdonságpróba: Érzékenység
   Célszám: 4 (Átlagos)
   Helyzetfüggő: 0 Normál adag, -1 Kis adag, +1 Nagy adag,
                 -1 Sűrű, -1 Színtelen, -1 Szagtalan, +1 büdös / feltűnő ízű
```

### 39.15 Méregazonosítás

A méreg beazonosítása (Méregérzékelés után, vagy fennálló gyanú esetén; minta szükséges).

```
Nehézség: 9

Helyzetfüggő módosítók (a méreg tulajdonságai nehezítik):
-3: Plusz 1 hordozó közeg (bináris: a csatornák csak együtt hatnak)
-3: Szagtalan/ízetlen
-3: Félrevezető tünetek 3
-6: Félrevezető tünetek 6
```

### 39.16 Alapanyag követelmény és adagszám

```
(Alkímia + Vajákosság) követelmény az elkészítéshez.
Ha az alapanyagok nem rendkívül ritkák/egyediek, tetszőleges adag készíthető (KM dönt).
Ritka faj elleni méreghez: Szabad Fortély "Különleges faj boncolása" (fajra felvéve).
```


---

## §40 Karakter URL Export (megosztás)

Cél: teljes karakter állapotát egyetlen URL-ben átadni, szerver nélkül, lehető legrövidebb formában.

### 40.1 Kihagyott mezők

Az URL exportból kihagyandó mezők (nem szükségesek a karakter reprodukálásához, vagy runtime-specifikusak):

```
Kihagyott (nem kerül bele az URL payload-ba):
  - uid                   (generált, betöltéskor új keletkezik)
  - mentés_dátum          (irreleváns megosztásnál)
  - jegyzetek             (szabad szöveg, lehet nagy)
  - napló[]               (kaland bejegyzések, lehet nagy)
  - session               (teljes session objektum - runtime állapot)
  - checkpoints[]         (verziók, §31b - importkor üres)
  - _undo                 (undo stack, §29)
  - kiterjesztés_negálva  (képzettség-kiterjesztés kézi felülbírálás, importkor üres)

Részlegesen szerializált:
  - előtörténet           CSAK a származás_helye mező megy át (sh kulcs, §40.2); a többi
                          (szociális_érzék, külső, előtörténet szöveg) kimarad, importkor üres (default).
```

### 40.2 Kompakt JSON formátum

A karakter a következő rövidített kulcsú, tömörített struktúrában kerül kódolásra.
A cél: minimalizálni a JSON méretet tömörítés előtt.

```
{
  "sv": schema_version,                     // number (2)
  "n":  név,                                // string
  "bn": becenév,                            // string (kihagyható ha üres)
  "j":  játékos,                            // string (kihagyható ha üres)
  "jk": JK-e,                               // boolean (csak ha false = NJK; default true → kihagyva)
  "t":  tsz,                                // number
  "l":  leírás,                             // string (kihagyható ha üres)
  "k":  kor,                                // number
  "an": anyanyelv,                          // string
  "v":  vallás,                             // string (kihagyható ha üres)
  "tu": [erő, edz, ügy, gyo, int, eml, önu, érz],  // number[8] - fix sorrend
  "hm": [HM_TÉ, HM_VÉ],                   // number[2]
  "cm": CM,                                 // number
  "kp": [[név, szint], ...],               // képzettségek - [string, number][]
  "fo": fortélyok tömörítve (lásd 40.3),   // mixed[][]
  "ht": hátterek tömörítve (lásd 40.4),    // array
  "fg": fegyverek tömörítve (lásd 40.5),   // array
  "tf": távfegyverek (lásd 40.6),          // (string | [string, number])[]
  "pa": páncél (csak non-default mezők),   // object (kihagyható ha üres)
  "pj": pajzs méret,                       // string (kihagyható ha üres)
  "fl": felszerelés (lásd 40.7),           // object (kihagyható ha üres)
  "sh": előtörténet.származás_helye        // string (kihagyható ha üres)
}
```

Szabály: ha egy opcionálisnak jelölt mező értéke üres string, üres tömb, üres objektum, `0`, vagy megegyezik a sémabeli default-tal → **ki kell hagyni** a kompakt JSON-ből (csökkenti a méretet).

### 40.3 Fortélyok tömörítése

Minden fortély egy tömb:

```
Alap eset (nem többszörös, nincs kiérdemelt):
  [id, fok]

Többszörös (elem nem üres; a 3. pozíció üres helyőrző - a pozíciós formátum megmaradt):
  [id, fok, "", elem]

Kiérdemelt flag (kiérdemelt=true):
  utolsó elemként: 1
  Példa: ["nyelvismeret", 1, "", "Toroni", 1]
(Séma-verzió: `KARAKTER_SÉMA_VERZIÓ`, eltérésnél a §30.3 „Karakter sémaverzió" üzenete.)
```

Példák:
```json
["Merevvértviselet", 3]
["Mesterfegyver", 2, "fegyver", "tőr"]
["Kultúrkör", 1, "kultúrkör", "dw00n"]
["Nyelvismeret", 1, "nyelv", "Közös (pyarroni)", 1]
```

### 40.4 Hátterek tömörítése

```
Mindig: [faj]
Ha van leíró: [faj, leíró_tömb]
Ha van karma is: [faj, leíró_tömb, karma_tömb]

Példa: ["Ember (Északi)"]
Példa: ["Elf", ["Nemesi származás", "Kétéletű"]]
Példa: ["Ember (Déli)", [], ["Hatalmas önuralom"]]
```

### 40.5 Fegyverek tömörítése

Minden fegyver egy tömb. A trailing default értékek elhagyhatók.

```
Sorrend: [alap, név, anyag, idea]
Default-ok: név="", anyag="acél", idea=0

Példák:
  ["kard, lovag"]                         // minden default
  ["tőr"]                                 // minden default
  ["kard, hosszú", "Vérvörös Penge"]      // egyedi név, anyag/idea default
  ["buzogány, nehéz", "", "mithrill", 2]  // egyedi anyag és idea
```

### 40.6 Távfegyverek tömörítése

```
String (idea 0) vagy [alap, idea] pár:
  ["Rövid íj", ["Könnyű nyílpuska", 2]]
```

### 40.7 Felszerelés tömörítése

```
Ha üres (nincs kézi tárgy, minden nálad van, úton: nem): kihagyható.
Különben "fl": { t?: [[név, méret, hely?], ...], fh?: [[fegyver index, hely], ...], ph?: hely, ut?: 1 }
  t    = felszerelés.tárgyak (méret: kicsi/közepes/nagy; hely: nincs/külső)
  fh   = a nem nálad lévő fegyverek (a link sorrendje szerinti index; az id nem utazik)
  ph   = pajzs.hely (a páncélé a "pa" objektumban)
  ut   = 1, ha felszerelés.úton

Példa: {"fl": {"t": [["Hátizsák", "közepes"]], "fh": [[2, "nincs"]]}}
```

### 40.8 Páncél tömörítése

Csak a nem-default mezők kerülnek be. Default értékek (kihagyhatók):
```
név: ""
fémalapanyag: ""
idea: 0
kidolgozottság: "átlagos"
sisak: false
végtagvédettség: 0
méret_illeszkedés: "passzol"
rongálódás: 0
```

Ha `alap` is üres → a teljes `pa` kulcs kihagyható.

Példa (bőr páncél, default minden más):
```json
{"alap": "bőr"}
```

Példa (teljes láncing):
```json
{"alap": "sodrony, teljes", "fémalapanyag": "acél", "sisak": true, "végtagvédettség": 3}
```

### 40.9 Encode pipeline

```
input:  karakter objektum (teljes, app state-ből)

1. Kihagyás:  uid, mentés_dátum, jegyzetek, napló, session, checkpoints, _undo törlése
2. Kompaktálás: kulcsok rövidítése, tömbösítés, default-ok elhagyása (40.2–40.8 szerint)
3. Szerializálás: JSON.stringify(compact, null, 0)   // minified, separators: (',',':')
4. Tömörítés: pako.deflate(jsonString, {level: 9})   // Uint8Array
5. Kódolás: base64url encode (RFC 4648 §5, padding nélkül)
              A-Z a-z 0-9 - _ karakterek (URL-safe, nem kell urlencode)
6. URL összeállítás: `${location.origin}${location.pathname}#${base64urlString}`   (engine/url-share.ts)

output: URL string (~1000-1700 karakter egy átlagos karakterre)
```

### 40.10 Decode pipeline

```
input:  URL hash fragment (a '#' utáni rész)

1. base64url decode → Uint8Array
   (padding visszaállítása: length % 4 szerinti '=' hozzáfűzés)
2. pako.inflate → JSON string (UTF-8)
3. JSON.parse → compact objektum
4. Dekompaktálás:
   - "tu" → tulajdonságok objektum (fix sorrend: erő, edz, ügy, gyo, int, eml, önu, érz)
   - "hm" → HM_TÉ, HM_VÉ
   - "kp" → képzettségek[{id, elem, szint}]   (tömb: [id, elem, szint])
   - "fo" → fortélyok[{id, elem, fok, kiérdemelt?}]
   - "ht" → hátterek{faj, leíró[], karma[]}
   - "fg" → fegyverek[{alap, név, anyag, idea}]  (default-ok visszaállítása)
   - "tf" → távfegyverek[{alap, idea}]  (string = idea 0, [alap, idea] egyébként)
   - "pa" → páncél (default-ok visszaállítása)
   - "pj" → pajzs{méret}
   - "fl" → felszerelés{tárgyak[] (t), úton (ut)} + fegyverek[i].hely (fh) + pajzs.hely (ph)
   - "sh" → előtörténet.származás_helye
   - Hiányzó opcionális kulcsok → schema default-ok
5. Kiegészítés runtime mezőkkel:
   - uid: új UUID generálás
   - mentés_dátum: aktuális időpont
   - jegyzetek: ""
   - napló: [], checkpoints: []
   - session: empty_karakter.json session default-jai
6. Schema version ellenőrzés: compact.sv === CURRENT_SCHEMA_VERSION
   Ha nem egyezik → hibaüzenet ("Elavult karakter link, nem importálható")

output: teljes karakter objektum (betölthető az app state-be)
```

### 40.11 Dependency

```
package: pako (^2.1.0)
  - pako.deflate(input, {level: 9}) → Uint8Array
  - pako.inflate(input) → Uint8Array
  - ~26 KB gzipped, zero dependency, jól karbantartott
  - https://github.com/nodeca/pako (zlib JS port)

base64url: saját utility (nem kell külső lib)
  function toBase64Url(bytes: Uint8Array): string
  function fromBase64Url(str: string): Uint8Array
```

### 40.12 URL formátum

```
Fragment-based (implementált):
  https://kaktusztea.github.io/szilankrpg/#eNqNVM1O4zAQfp...

Előnyök:
  - Fragment nem küldődik a szervernek → privacy, statikus hosting kompatibilis
  - Nem számít bele a szerver-oldali URL limit-be
  - Böngésző címsor: ~65 000 karakter (Chrome), ~2 MB (Firefox)
  - Megosztáskor (chat, email) a teljes URL másolódik

Alternatíva (ha fragment nem megfelelő):
  https://szilank.app/k?d=eNqNVM1O4zAQfp...
  Hátrány: query string szerver-oldali limitek (8 KB tipikusan), de még bőven elég.
```

### 40.13 Méret becslések

```
Referencia karakter: von Agabor (8 TSz, 16 képzettség, 35 fortély)
  - Kompakt JSON: ~1550 byte
  - deflate + base64url: ~980 karakter
  - Teljes URL: ~1005 karakter

Becslés nagy karakterre (15 TSz, 30 képzettség, 60 fortély):
  - ~1700 karakter (bőven URL limitek alatt)

Böngésző/szerver limitek:
  - Chrome címsor: ~65 000 char
  - Firefox címsor: ~2 MB
  - Szerver-oldali (query string): 8 KB tipikus (CDN, nginx)
  - → Minden reális karakter elfér
```

### 40.14 UI integráció

#### Export (Karaktertár overlay-ből)

```
Hely: Karakterek overlay - minden slot sor végén egy 🔗 (link/másolás) ikon gomb.
Viselkedés:
  1. Kattintás → encode pipeline (§40.9) futtatása az adott slot karakterére
  2. navigator.clipboard.writeText(url) → vágólapra másolás
  3. Toast üzenet: "Karakter link vágólapra másolva!"
  4. Ha clipboard API nem elérhető → fallback: prompt() ablak az URL-lel

Ikon: kis lánc/link ikon (🔗) vagy másolás ikon (📋).
Pozíció: slot sorban, a ✕ törlés gomb ELŐTT (jobb oldalon, a műveleti gombok között).
```

#### Import (URL megnyitásakor)

```
Trigger: App induláskor (mount), ha window.location.hash nem üres és '#' után 
         legalább 20 karakter van (rövid fragment-ek ignorálva).

Flow:
  1. Hash fragment kiolvasása: window.location.hash.slice(1)
  2. Decode pipeline (§40.10) futtatása
  3. Ha decode SIKERTELEN (corrupt, inflate hiba, JSON parse hiba):
     → Toast: "Érvénytelen karakter link"
     → hash törlése (history.replaceState)
     → STOP
  4. Ha decode SIKERES:
     a. uid kiolvasása a dekódolt karakterből (ha volt az eredetiben - de §40.1 szerint nincs!)
        → Új uid generálás az importált karakternek
     b. Ütközés vizsgálat: VAN-E már a Karaktertárban (szilank_slots) azonos 
        NÉV + TSZ kombóval rendelkező karakter?
        - Ha NINCS ütközés:
          → Karakter hozzáadása a Karaktertárhoz (új slot)
          → Aktív karakterré válik
          → Toast: "Karakter importálva: {név} ({tsz}sz)"
        - Ha VAN ütközés (azonos név+tsz):
          → Confirm dialog: "'{név} ({tsz}sz)' már létezik. Felülírod?"
          → "Felülírás": meglévő slot felülírása az importált adatokkal (uid marad a régi)
          → "Új példány": új uid-val hozzáadás (mint duplikátum)
          → "Mégse": importálás elvetése
     c. hash törlése: history.replaceState(null, '', window.location.pathname)
     d. Undo stack reset az importált karakteren (üres _undo)

Note: Az uid kihagyásra kerül az URL-ből (§40.1), ezért az ütközés-vizsgálat
      NÉV + TSZ alapú (nem uid alapú). Ez szándékos: ugyanazt a karaktert
      többször megosztva ne duplikálódjon véletlenül.
```

### 40.15 Edge case-ek

```
- Üres karakter: ~200 char URL (minimális, működik)
- Schema verzió eltérés: import elutasítása hibaüzenettel
- Corrupt base64 / inflate hiba: try-catch, felhasználóbarát hibaüzenet
- Túl hosszú URL (elméletben nem fordul elő): encode után méret check, 
  figyelmeztetés ha > 4000 char (régebbi böngészők/proxy-k)
- Speciális karakterek a nevekben (ékezetek, vessző): 
  UTF-8 kódolás → deflate kezeli, base64url output clean
```


---

## §41 Reactive Engine implementáció

Forrás: `web/karakter/src/engine/reactive.ts`, `data/rules.json`

### 41.1 Architektúra

A webapp **minden numerikus kalkulációja** deklaratív szabályokból áll (`rules.json`, teljes lista: §41.9).
Nincs hardcoded TS kalkuláció - a TypeScript kód csak context-et épít és `evaluate()`-ot hív.

Kivétel (maradék TS inline logika):
- Fájdalomtűrés enyhítés: küszöb-tábla lookup (`pancel-calc.ts → calcFtEnyhítés`)
- Kétkezes harc összesítő: multi-fegyver kompozíció (`engine/ketkezes.ts`)
- Fortély módosítók iteráció: feltételes aktiválás (`engine/fortely-mods.ts`)
- Taktika módosítók: fokozatos extrapoláció (`engine/harc/taktika-calc.ts`)

Egyetlen szabály reactive kontextus nélkül: `engine/reactive.ts → evalRule(rules, id, inputok)` - a szabály `inputs` listájának
minden eleme kötelező (a formula-motor a hiányzó változót csendben 0-nak olvasná). Ezt használja a manőver-pont
(`engine/harc/manover/ellenproba.ts → calcManőverPont`) és a páncél-lefedettség (`felszereles.ts`) a korábbi TS-képletmásolatok helyett.

### 41.2 Rule struktúra

```json
{
  "id": "fegyver_TÉ",
  "formula": "konstansok.harcérték_alap.TÉ + tulajdonságok.erő + ...",
  "inputs": ["konstansok.harcérték_alap.TÉ", "tulajdonságok.erő", ...]
}
```

- `id`: egyedi azonosító, egyben az output változó neve
- `formula`: kiértékelhető kifejezés (aritmetika + függvényhívások)
- `inputs`: dependency lista (topológiai rendezéshez)

### 41.3 Kiértékelés (`evaluate`)

```
input:  rules: Rule[], ctx: Context, arrays?: ArrayContext, stringCtx?: StringContext
output: Map<string, number> (minden rule id → kiszámított érték)

algoritmus:
  pending = [...rules]
  WHILE pending nem üres:
    FIND first rule whose ALL inputs are resolved (ctx ∪ results ∪ arrays ∪ stringCtx)
    evalFormula(rule.formula) → number
    results[rule.id] = value
    ctx[rule.id] = value  // elérhetővé teszi függő szabályoknak
  RETURN results
```

Topológiai rendezés implicit: az `inputs` mező alapján, iteratív feloldás.
Ha egy rule inputja nincs kielégítve → kihagyva (marad pending-ben, legközelebb újrapróbálja).
Max iteráció limit: `rules.length * 2` (végtelen ciklus védelem).

### 41.4 Context típusok

| Típus | Tartalom | Építés |
|-------|----------|--------|
| **Context** (`Map<string, number>`) | Skaláris értékek: tulajdonságok, tsz, konstansok, HM, CM, páncél inputok, fegyver inputok | `buildContext()` |
| **ArrayContext** (`Map<string, Record<string, number|string>[]>`) | Tömbök: képzettségek, fortélyok, kp_tábla, harci_fortélyok, lookup táblák | a hívó állítja össze `Map`-ként (KP: `kp-calc.ts`; páncél: `buildPancelLookups`) |
| **StringContext** (`Map<string, string>`) | String-keyed lookup kulcsok: páncél_alap, páncél_fémalapanyag, páncél_kidolgozottság, páncél_méret_illeszkedés, aktív_fegyver_harcmodor | Manuális `.set()` |

### 41.5 buildContext - skaláris context

Automatikusan bejárja:
- `tulajdonságok.*` (8 db) → `"tulajdonságok.erő"`, `"tulajdonságok.ügyesség"`, stb.
- `konstansok.harcérték_alap.*` → `"konstansok.harcérték_alap.KÉ"`, stb.
- `konstansok.kp.*` → `"konstansok.kp.perszint"`, stb.
- `konstansok.arányok.*` → `"konstansok.arányok.max_cm_perszint"`, stb.
- **top-level skalár konstansok** → `"konstansok.hm_aszimmetria_osztó"`, `"konstansok.több_támadás_TÉ_levonás"`, stb. (minden szám típusú konstans elérhető formulában, hardcode nélkül)
- `tsz` → egyetlen érték
- `extras` → tetszőleges kulcs-érték párok (HM_TÉ, HM_VÉ, CM, páncél mezők, fegyver mezők, stb.)

### 41.6 Tömb context

| Tömb neve | Tartalom | Felhasználás |
|-----------|----------|-------------|
| `képzettségek` | `[{szint}]` | `kp_képzettségek` sum_lookup |
| `fortélyok` | `[{kp}]` - fok×kp_perfok; KP-t költő, nem kiérdemelt, nem ingyenes | `kp_fortélyok` sum |
| `kp_bónusz_fortélyok` | `[{bónusz_kp}]` - negatív kp_perfok-úak, nem kiérdemelt | `fortély_bónusz_kp` sum |
| `kp_tábla` | `[{szint, kp}]` | sum_lookup tábla |
| `harci_fortélyok` | `[{fok}]` | `max_HM` sum |
| `primer_képzettségek` | `[{szint}]` - primer flag-gel | `kp_primer_képzettségek` sum_lookup |
| `primer_fortélyok` | `[{kp}]` - fok×kp_perfok | `kp_primer_fortélyok` sum |
| `struktúrák` | `[{név, mgt, sfé_fizikai, sfé_energia, merev, fém}]` | páncél lookup |
| `fémalapanyagok` | `[{anyag, mgt, sfé_bónusz}]` | páncél lookup |
| `méret_tábla` | `[{név, érték}]` | páncél méret MGT lookup |
| `merevvért_tábla` | `[{fok, csökkentés}]` | merevvért lookup |
| `csatolt_mgt_merev/fém/nemfém` | `[{név, érték}]` | csatolt tag MGT lookup |

### 41.7 Formula nyelv

Támogatott operátorok és függvények:

| Elem | Szintaxis | Példa |
|------|-----------|-------|
| Aritmetika | `+`, `-`, `*`, `/` | `tsz * 4 + 28` |
| `floor()` | `floor(expr)` | `floor(tsz / 2)` |
| `ceil()` | `ceil(expr)` | `ceil(harcmodor_összeg / tsz) * konstansok.manőver.pont_szorzó` |
| `min()` | `min(a, b)` | `min(erő, limit)` |
| `max()` | `max(a, b)` | `max(0, érték)` |
| `abs()` | `abs(expr)` | `abs(diff)` |
| `if()` | `if(cond, then, else)` | `if(páncél_merev, MGT, 0)` |
| `sum()` | `sum(tömb, mező)` | `sum(fortélyok, fok)` |
| `sum_lookup()` | `sum_lookup(tömb, mező, tábla, kulcs, érték)` | `sum_lookup(képzettségek, szint, kp_tábla, szint, kp)` |
| `sum_where()` | `sum_where(tömb, összegMező, szűrőMező, szűrőÉrték)` | `sum_where(harci_fortélyok, fok, X, 0)` (jelenleg nincs rules.json-használója) |
| `count()` | `count(tömb)` | `count(képzettségek)` |
| `lookup()` | `lookup(tömb, kulcsMező, kulcsÉrték, értékMező)` | `lookup(struktúrák, név, páncél_alap, mgt)` |

A `lookup()` kulcsérték-feloldás sorrendje:
1. `ctx` / `results` (numerikus) - ha a kulcsérték egy context változónév
2. `stringCtx` (string) - string-keyed lookup (páncél struktúra név, kidolgozottság)
3. `Number(literal)` - szám literál fallback

A `if()` ternary-re fordul: `if(a, b, c)` → `((a) ? (b) : (c))`.
Végső kiértékelés: `new Function(...)` - biztonságos (nincs user input a formulákban).

### 41.8 Hívási helyek

| Hívó | Mit épít | Mire használja |
|------|----------|---------------|
| `engine/keret/kp-calc.ts` (calcKpDetails, KpBar + `keret/szabalyhuseg.ts`) | Teljes buildContext + a KP-tömbök | KP, primer keret, tulajdonság pont keret, max_HM, max_CM, ÉP |
| `engine/harc/harc-computed.ts` | buildContext + `buildPancelLookups` + stringCtx | Páncél SFÉ/MGT, merevvért, lefedettség, KÉ, manőver alap/pont |

note: A páncél inputjai (`páncél_van` … `páncél_rongálódás`, string: alap / fémalapanyag / kidolgozottság / méret_illeszkedés)
      egy helyen épülnek: `engine/harc/shared.ts` `páncélSzámInputok` / `páncélStringKontextus` (harc-computed, fegyver-calc, calcPancelValues).
| `engine/harc/fegyver-calc.ts` | Per-fegyver × per-mód buildContext (fegyver-specifikus extras) | TÉ, VÉ, SP, harckeret, támadások |
| `engine/harc/harcertekek-helpers.ts` (calcMaxHM, calcMaxCM, calcMaxAszimmetria) | Alap context (tsz) + harcmodor_összeg / alakzatharc_szint + harci_fortélyok tömb | max_HM, max_CM, max_HM_aszimmetria (Harcértékek, Távharc CM, keretHibák) |
| `engine/harc/pancel-calc.ts` (calcPancelValues, a Harcértékek fülről) | Páncél context + lookupArrays + stringCtx | páncél SFÉ/MGT/ár kijelzés |
| `engine/keret/kepzettseg-limit.ts` | Alap context | képzettség max szint (§19) |
| `engine/keret/szabalyhuseg.ts` (tulajdonságPontok) | Alap context (tsz) | tulajdonság pont keret (Tulajdonságok fül fejléc, sim `ellenoriz`) |
| `hooks/njk-slots.ts` | Alap context (NJK switcher stat) | ÉP, KÉ |
| `misztikus/MisztikusScreen.tsx` | Alap context | Aura |

note: A távharc cella / cél_VÉ NEM reactive szabály - engine/tavharc/tavharc-calc.ts (calcSzorzóÖsszeg).

### 41.9 Teljes szabálylista

| ID | Típus | Bemenet összefoglaló |
|----|-------|---------------------|
| ÉP | képlet | edzettség |
| S1_max, S2_max, S3_max | képlet | ÉP |
| KÉ_alap | képlet | gyorsaság, intelligencia, tsz |
| TÉ_alap | képlet | erő, ügyesség, gyorsaság, HM_TÉ |
| VÉ_alap | képlet | gyorsaság, ügyesség, HM_VÉ |
| CÉ_alap | képlet | önuralom, CM |
| összes_kp | képlet | tsz, intelligencia |
| összes_szekunder_kp | képlet | tsz, emlékezet |
| tulajdonság_pont_keret | képlet | tsz |
| manőver_alap | képlet | HM_TÉ, HM_VÉ |
| manőver_pont | képlet | harcmodor_összeg, tsz |
| max_CM | képlet | tsz |
| max_HM | sum | harci_fortélyok, harcmodor_összeg, alakzatharc |
| max_HM_aszimmetria | képlet | tsz, konstansok.hm_aszimmetria_osztó |
| kp_képzettségek | sum_lookup | képzettségek, kp_tábla |
| kp_fortélyok | sum | fortélyok kp (fok×kp_perfok) |
| kp_hm | képlet | HM_TÉ, HM_VÉ |
| kp_cm | képlet | CM |
| fortély_bónusz_kp | sum | kp_bónusz_fortélyok (negatív kp_perfok, Tartós sérültség is) |
| kp_primer_képzettségek | sum_lookup | primer_képzettségek, kp_tábla |
| kp_primer_fortélyok | sum | primer_fortélyok |
| primer_költés | képlet | primer_kp + hm + cm |
| primer_maradék | képlet | összes_kp + fortély_bónusz_kp - primer_költés |
| elköltött_kp | képlet | kp_képzettségek + fortélyok + hm + cm |
| maradék_kp | képlet | összes_kp + fortély_bónusz_kp + összes_szekunder_kp - elköltött_kp |
| sfé_fizikai | képlet | struktúra + alapanyag + idea - rongálódás |
| sfé_energia | képlet | struktúra + alapanyag + idea - rongálódás |
| páncél_struktúra_mgt | lookup | struktúrák tábla |
| páncél_struktúra_sfé_fizikai | lookup | struktúrák tábla |
| páncél_struktúra_sfé_energia | lookup | struktúrák tábla |
| páncél_merev | lookup | struktúrák tábla |
| páncél_fém | lookup | struktúrák tábla |
| páncél_alapanyag_mgt | lookup | fémalapanyagok tábla |
| páncél_alapanyag_sfé_bónusz | lookup | fémalapanyagok tábla |
| páncél_méret_mgt | lookup | méret_tábla |
| merevvért_TÉ_büntetés_csökkentés | lookup | merevvért_tábla |
| páncél_csatolt_db | képlet | végtagvédettség + sisak |
| páncél_lefedettség | if | páncél_van, végtagvédettség, sisak |
| páncél_MGT | képlet + nested if/lookup | struktúra + alapanyag + csatolt + méret - erő |
| merevvért_TÉ_büntetés | if | páncél_merev, MGT, csökkentés |
| páncél_struktúra_ár | lookup | struktúrák tábla → struktúra_ár (§43.1) |
| páncél_alapanyag_ár_szorzó | if + lookup | páncél_fém → alapanyag_ár tábla (nem-fém: 1) (§43.1) |
| páncél_kidolgozottság_ár_szorzó | lookup | kidolgozottság_ár tábla (§43.1) |
| páncél_idea_ár_szorzó | lookup | idea_ár tábla (§43.1) |
| páncél_torzó_ár | képlet | struktúra_ár × alapanyag_ár × idea_ár (§43.1) |
| páncél_ár | if + képlet | páncél_van → (torzó_ár + csatolt_db × torzó_ár/5) × kidolgozottság_ár (§43.1) |
| képzettség_max_szint_primer | képlet | max_szint, tsz |
| képzettség_max_szint_szekunder | képlet | max_szint, tsz + plusz |
| fegyver_TÉ | képlet | alap + tulajdonságok + HM + harcmodor + fegyver + MF + fortély - merevvért_TÉ_büntetés |
| fegyver_VÉ | képlet | alap + tulajdonságok + HM + harcmodor + fegyver + MF + fortély |
| fegyver_SP | képlet | fegyver + floor(min(erő, limit) × (1 + erőbónusz-arány)) + MF + fortély |
| fegyver_harckeret | képlet | harcmodor + gyorsaság - MGT + fortély |
| fegyver_támadások | képlet | 1 + floor(harckeret / sebesség) |
| aura | képlet | tsz, önuralom |

### 41.10 Szabály hozzáadás workflow

Új reactive rule hozzáadásakor:
1. `data/rules.json` - rule entry (id, formula, inputs)
2. Hívó komponens - `extras` vagy `arrayContext` bővítés a szükséges inputokkal
3. Eredmény kiolvasás: `computed.get('rule_id')` → UI megjelenítés
4. engine_spec frissítés - formula dokumentálás a releváns szekcióban


---

## §42 Egységes effekt-modell (implementálva; kis maradék: 42.6)

EGY közös effekt-nyelvtan (alak + mód-enum + precedencia), amit minden forrás használ (fortély, alapeset,
taktika, státusz, harci helyzet, fegyver-extra). Állapot (2026-10-18):

- **Adat**: minden forrás `mód:` kulcsot használ a `konstansok.yaml → effekt_módok` enumból (build-gate). A `hatasok.yaml`
  csak katalógus: build-validált (`validate_hatasok_katalogus`), JSON-kimenete nincs, a webapp nem olvassa.
- **Kód**: `engine/effekt.ts` gyűjtők (`gyűjtFortélyEffektek`, `gyűjtTaktikaEffektek`, `gyűjtHelyzetEffektek`,
  `gyűjtStátuszEffektek`) EGY effekt-listát adnak, a 42.3 precedenciát EGY motor alkalmazza
  (`értékCélra` → `engine/extrak-effekt.ts → alkalmazEffektek`), a kocka-dimenziót a `kockaSzint`. A `calcFortelyMods`
  / `calcTaktikaMods` ezek vékony burkolói. Regressziós háló: `effekt.regresszio`, `statusz-proba.regresszio`,
  `combat-roll-info.regresszio`, `karakter.regresszio`.
- **Maradék**: néhány fogyasztó még saját ciklussal olvassa a forrás-adatot (42.6 "Gyűjtőn kívüli kódutak").

### 42.1 Közös effekt-alak

```
effekt = {cél, mód, érték, feltétel?}
  cél    : HARCÉRTÉK csupasz string (TÉ/VÉ/SP/SFÉ/CÉ/KÉ/harckeret/fegyverhossz/pajzs-VÉ/vé_veszteség …)
           VAGY entitás prefix-string ("manőver:<id>", "fortély:<név>", "képzettség:<név>")
  mód    : lásd 42.2
  érték  : numerikus (flat/szorzó/scaled/override/max_limit/min_limit/előny/hátrány/enyhít) - vagy nincs (letilt/szöveges)
  feltétel? : opcionális "prefix:érték" string (mint §16/§24) - al-feltétel ERRE az effektre
```

Az ELŐFELTÉTELEK (a teljes effekt-blokk aktiválása) továbbra is a strukturált `{típus, név, érték}`
REFERENCIA-listát használják (a `manoverek.yaml` `követelmények`-je; pilot: `extrak.yaml → feltétel`).

### 42.2 Egyesített mód-enum

| mód | kategória | szemantika | érték |
|-----|-----------|-----------|-------|
| `flat` | érték-transzf. | cél += érték | int |
| `szorzó` | érték-transzf. | cél ×= érték | 0.5=felez, 2=dupláz |
| `scaled` | érték-transzf. | cél += FLOOR(forrás × arány) | arány + `forrás` |
| `override` | érték-transzf. | cél = érték | int |
| `max_limit` | korlát | cél = MIN(cél, érték) | int |
| `min_limit` | korlát | cél = MAX(cél, érték) (alsó korlát; a `max_limit` erősebb) | int |
| `előny` | kocka | a cél dobására Előny (kategória: `előny_hátrány`) | +1..+2 |
| `hátrány` | kocka | a cél dobására Hátrány (kategória: `előny_hátrány`) | -2..-1 |
| `enyhít` | státusz | a cél negatív hatás-fokát csökkenti (§22.7) | int |
| `letilt` | boolean | a cél letiltása (auto-kudarc / képesség-vesztés) | - |
| `szöveges` | informatív | nem kumulálható, csak megjelenítés | - |

**Két réteg (B döntés):** a fenti a `mód` érték az effekt-ADATBAN. Az `előny`/`hátrány` a `előny_hátrány`
MÓD-KATEGÓRIA két neve - az adat az `előny`/`hátrány` nevet írja előjeles értékkel, a `előny_hátrány` a mechanika-osztály.

### 42.3 Alkalmazási precedencia (MEGERŐSÍTVE, 2026-09-20; override: 2026-10-16)

Egy célra több effekt is hathat; a sorrend definiált (különben `szorzó`/`override`/`max_limit` ütközik).
Best practice (GURPS / Pathfinder / CRPG stat-pipeline): **additív előbb, multiplikatív utána**.
A sorrendet a MÓD adja, nem az elem helye a listában.

```
1. override        → a BÁZIST cseréli (több override: az utolsó); a többi réteg erre rakódik
2. flat + scaled   → additív réteg összegződik
3. szorzó          → a szumma szorzása (egy félen belül a legnagyobb, l. lent; kerekítés: FLOOR)
4. min_limit       → alsó korlát (pl. 1 támadás elvesztése: flat -1 + min_limit 1)
   max_limit       → felső korlát, a min_limit UTÁN (ütközésnél a felső korlát nyer: min 1 + max 0 → 0)
5. előny/hátrány   → a VÉGSŐ érték dobására (kocka-dimenzió, clamp [-2,+2]; mód-kategória: előny_hátrány)
6. letilt          → ha aktív, a cél semmis / auto-kudarc
   szöveges        → nem számol, csak listáz
```

Kerekítés: minden nem-egész köztes érték (pl. `szorzó` ×0.5) LEFELÉ kerekül (`FLOOR`) - egyezik a webapp
`scaled` (`Math.floor`) konvenciójával.

Több szorzó (DÖNTÉS 2026-10-16, "keverék" szabály; md/081 "Szorzó hatások ökölszabály"). A tengely a FORRÁS
(melyik félnél keletkezik a szorzó), NEM a cél (kinek az értékére hat):
- **Egy félen belül** (egy fél forrásai - helyzet, státusz, taktika, fegyver-extra - egy célra): a LEGNAGYOBB
  szorzó számít, nem kumulál (globális szabály; a korábbi `duplázás.halmozás: legnagyobb` operátor-mező megszűnt). Kicsinyítő szorzóknál
  (<1) a legkisebb számít; ha nagyító és kicsinyítő is van, a kettő szorzódik (ma nincs ilyen ütközés az adatban).
- **A két fél között**: a szorzók összeszorzódnak - pl. A Roham ×2 · B Helyhez kötve ×2 = ×4 B VÉ-veszteségére.
  Gyakorlati plafon: ×4. A támadó fegyver-extrái A-oldali hatások; B pajzsa ellen TÉ bónuszt adnak (`cél_pajzs:<méret>`, §42.8), B VÉ-jét nem módosítják.
  A két fél appja egymástól függetlenül alkalmazza a saját oldali szorzót (a támadó popup a duplázott értéket adja,
  a védő `changeVé` a sajátjával szoroz) - külön koordináció nem kell.
- **Alcél**: az `alcél`-os szorzó CSAK a cél adott komponensére hat (pl. `alcél: felszerelés:pajzs` ×0 =
  a pajzs-VÉ nullázódik, a VÉ többi része nem).
  A motor (`extrak-effekt.ts`) cél+alcél pontos egyezéssel szűr.

### 42.4 Cél-fajták (prefix-vokabulár)

- **Csupasz** (harcérték / esemény-cél): `TÉ VÉ SP SFÉ CÉ KÉ harckeret fegyverhossz pajzs-VÉ vé_veszteség manőver_ellenpróba …` (esemény-célok: `esemenyek.yaml`)
- **Entitás cél-prefix**: `fortély:<név>`, `képzettség:<név>`. Státusz-alcél: `fortély:<id>` a `fortély` célponton (Fortély hatás letiltása, §22.4).
- **Al-feltétel prefix** (per-hatás `feltétel`): `manőver:<id>` (a konkrét manőver, `manoverek.yaml` id) - a manőver-effektek célja `manőver_ellenpróba`, a KONKRÉT manővert al-feltétel adja; `cél_pajzs:<méret>` (kis / közepes / nagy: a cél pajzsa, §42.8); `ellenfél_harci_helyzet:<id>` (KM).
- A prefix-készletet a `konstansok.yaml → feltétel_prefixek`-kel kell összehangolni (közös vokabulár a
  cél- és a feltétel-oldalon).
- **Alcél - felszerelés-komponens** (`alcél: "felszerelés:<komponens>"`, 2026-10-16): a harcérték melyik
  felszerelés-részére hat a hatás. Komponensek (`extrak.schema.yaml → alcel_felszereles_enum`): `fegyver` (a fegyver
  alap TÉ/VÉ/SP-je), `pajzs` (a pajzs VÉ-komponense), `páncél` (a páncél SFÉ-je). Harcérték-célú (`harcérték_célok`)
  **override-hoz kötelező** (build-gate: `extrak_validator.py`, `validate_aktiv_ful` a `fegyver_override`-ra): az
  override a megnevezett komponens bázisát cseréli (§42.3), a többi tag (harcérték-alap, tulajdonság, HM, harcmodor,
  MF, fortély, taktika, helyzet) additív hozzájárulásként marad. Alcél nélküli harcérték-override nem megengedett.
  Példa: Belharc `{cél: TÉ, alcél: felszerelés:fegyver, mód: override, érték: 0}`.
- **Tiltás-keret** (`tiltás:<id>`, 2026-10-16): egy harci helyzet nevesített `tiltások[]`-a `{id, leírás, feltétel[]}`;
  a feltétel FEGYVERENKÉNT értékelődik ki (forrás: `fegyver.fegyverhossz`, `fegyver.harcmodor`, `fegyver.forgatás`, `fegyver.név`, `fegyver.foglyul_ejtett`; üres lista = minden fegyverre él). Hivatkozás: feltételben
  `{forrás: "tiltás:<id>", operátor: "==", érték: true|false}` (pl. Belharc `fegyver_override`, Belharcos fortély).
  Feloldás: a fegyver extrája `{cél: "tiltás:<id>", mód: letilt}` hatással (pl. `belharcos_fegyver` → `belharc_fegyver`). UI: a fegyver
  aktív tiltásai a fegyvertábla ⚠ jelzése, a kézben lévőké az Aktív fül helyzet-chipjén (`getTiltásWarnings`).
  Helyzet-hatás is hivatkozhatja: `{mód: letilt, cél: té_dobás, feltétel: "tiltás:<id>"}` = a tiltott fegyverrel nem lehet támadni (§22.4 „Nem támadhat");
  a helyzet-hatás `feltétel`-e csak `tiltás:<id>` lehet, a `gyűjtHelyzetEffektek` kiértékelő nélkül kihagyja. Nélküle (Belharc) a fegyver gyengébben, de használható.
  Foglyul ejtett fegyver: a helyzet `fegyver_foglyul: true` mezője a felvételkor a `session.foglyul_ejtett_fegyver`-be írja az ügyesebb kéz fegyverét
  (név szerint; `helyzetFelvéve`); hiányában a kézben lévők számítanak annak. Másik fegyverre váltva a tiltás nem él.
  Build-gate: tiltás-szerkezet + engedett forrás (`validate_aktiv_ful`), minden `tiltás:`/`ellenfél_harci_helyzet:`
  hivatkozás létező célra mutat (`validate_effekt_hivatkozasok`, `fortelyok.py`). Kód: `engine/fegyver-effekt.ts`.
- **Ellenfél-al-feltétel** (`feltétel: "ellenfél_harci_helyzet:<id>"`): a hatás csak az ELLENFÉL adott helyzetében él;
  az app nem tudja eldönteni → KM (az Extrák felirat megnevezi), numerikusan nem alkalmazódik.
- **Alcél - próba-scope** (2026-10-16): fortély-módosító / státusz-hatás próba-célja szűkítve, ugyanúgy `prefix:név`
  alakban: `képzettségpróba` → `képzettség:<képzettség név>`, `tulajdonságpróba` → `tulajdonság:<karakter-séma kulcs>`
  (kisbetűs, pl. `tulajdonság:edzettség`), `érzék_próba` → `érzék:<Érzék-státusz alkategória>` (pl. `érzék:Látás`).
  Build-gate (`validators.proba_alcel_hibak`, fortély + státusz): a prefix illik a célhoz, a név létezik. Fogyasztó:
  `engine/statusz-proba.ts` (képzettség- és Tulajdonság-egyezés, §22.3 Próba-kategóriák). Alkategóriás státusz (`"Érzékvesztés: Látás (2)"`): a gyűjtő `alkategória`
  mezője szűkít - csak a próbához választott érzékre hat (Képzettségpróba popup „Érzék:" sora, 2026-10-18). Így az alcél MINDEN forrásban `prefix:érték` (felszerelés / próba-scope).

### 42.5 (megszűnt - a migráció kész, l. `refactorlog/2026-10-16.md`)

### 42.6 Jelenlegi kódutak (mód → hol kezelődik MA)

A számítás a közös gyűjtőn + motoron fut; a tábla azt mutatja, mely fogyasztó melyik módot olvassa ki (a gyűjtő
kimenetéből szűrve, ill. a megnevezett helyen):

| mód | jelenlegi kezelő | § |
|-----|------------------|---|
| `flat` | `engine/effekt.ts` gyűjtő (fortély/alapeset/taktika; `calcFortelyMods` / `calcTaktikaMods` burkolók) + `engine/harc/combat-roll-info.ts` (dobás-bónusz) + `engine/effekt.ts` `gyűjtHelyzetEffektek` (helyzet: `VÉ` → `helyzetMods`, `vé_csökkentés` → VÉ-csökkentés popup, `(bázis + k20P + flat) × szorzó`; a Fárasztás override-jára is ráadódik - általános szabály, 2026-10-16) | §16, §21 |
| `scaled` | `engine/effekt.ts` `gyűjtFortélyEffektek` (képzettség-forrás FLOOR; `erőbónusz` → arány) | §16 |
| `override` | `engine/harc/fegyver-calc.ts` (SP override, fegyver_override) + `engine/extrak-effekt.ts` (extrák) | §5–8, §21 |
| `előny` / `hátrány` | `engine/dice.ts` (rollElőnyHátrányDie) + `engine/statusz-proba.ts` (a `gyűjtStátuszEffektek`-ből, 2026-10-18) / harc-popupok (`engine/harc/combat-roll-info.ts`: a `gyűjt*Effektek` szűrése dobás-célokra; nettó szint: `kockaSzint`, 2026-10-18) | §22 |
| `enyhít` | `engine/statusz-proba.ts` / Hatás pool | §22.7 |
| `letilt` | `engine/effekt.ts` taktika-gyűjtő (fortély `letilt` → a taktika adott célú hozzájárulása kiesik, pl. Taktikafókusz: Visszafogott) + tiltás-feloldás (`tiltás:<id>`) + `engine/statusz-proba.ts` (próba auto-kudarc) + `státuszLetiltottFortélyok` (státusz `letilt fortély` → a fortély-gyűjtő kihagyja, §22.4) | §21, §22.4, §42.4 |
| `szöveges` | `formatters.tsx` / `dobas/ForrasLista.tsx` (megjelenítés) | §22 |
| `szorzó` | `engine/harc/ve-csokkentes-calc.ts` (taktika vé_csökkentés ×2) + `engine/harc/shared.ts` `véVesztésSzorzó` (vé_veszteség - a `gyűjtHelyzetEffektek` + `gyűjtStátuszEffektek` effektjeiből) + `engine/extrak-effekt.ts` | §21, §22 |
| `max_limit` | `engine/extrak-effekt.ts` motor; `calcHarcComputed`: helyzet/státusz `támadások_száma` (pl. Félelem (2): max 1) a fegyversorok + kétkezes `támadások`-ára (2026-10-16) | §42.3 |

Megjegyzés: a `calcFortelyMods` / `calcTaktikaMods` / `értékCélra` minden numerikus módot a közös 42.3 motoron
(`alkalmazEffektek`) számol; a fenti fájlok csak kiolvassák a gyűjtő kimenetét a saját céljukra.

**Gyűjtőn kívüli kódutak (tudatos kivételek, ma helyes értéket adnak):**
- `engine/harc/ve-csokkentes-calc.ts`: a fortély `vé_csökkentés` flat-jai MÁR a gyűjtőből jönnek
  (`fortélyVéCsökkentésBővítések`, 2026-11-07); a taktika `vé_csökkentés` bázis (`calcTaktikaVéCsökkentésBázis`, csak a
  Fárasztás) és szorzó (`calcVéCsökkentésSzorzó`, taktikánként a forrás-felirathoz) a taktika `hatások`-át közvetlenül
  szűri - a precedenciát az `alkalmazEffektek` adja.
- `engine/tavharc/tavharc-calc.ts` `getFortélyCÉ`: a taktika és a taktika-feltételes fortély CÉ-bónusza a TÁVFEGYVER harcmodorától
  függ (`szűrő_harcmodorok`); a közös gyűjtőnek nincs távfegyver-kontextusa és a taktika-ága a CÉ-célt nem ismeri
  (bevezetve a CÉ-dobás hatás-listájába is bekerülne → dupla számolás). Ha harmadik ilyen forrás jön: a gyűjtő kapjon
  fegyver-kontextust.
- `engine/effekt.ts` `taktikaLetiltások`: a fortély `letilt` módosító `feltétel`-e itt AZONOSÍTÓ (melyik taktika
  hozzájárulását ejti), nem kiértékelendő feltétel - ezért nem a gyűjtőből jön.

**Tudatos szűkítések (`ponytail:` megjegyzéssel a kódban; ma egyik sem tüzel, új adatnál csendben hibázna):**
- `tavharc/TavharcScreen.tsx`: a távharci kocka-gyűjtés (`collectCéDobásInfo`) nem kap feltétel-kiértékelőt →
  computed- / tulajdonság-forrású strukturált feltétel ott mindig hamis.
- `engine/effekt.ts` `biztosExtraHatások`: a fegyver-extra feltétel-kontextusa csak helyzet- / taktika-kulcsot
  ismer; fortély- / státusz- / aktor-feltételű numerikus extra itt nem teljesülne.
- `engine/extrak-effekt.ts`: nagyító + kicsinyítő szorzó ugyanarra a célra (42.3 "keverék") nincs az adatban; ha lesz,
  a szabályt felül kell vizsgálni.

### 42.7 Rögzített döntések (2026-09-20)

- **Kocka-mechanika (KÉT réteg - B döntés, 2026-09-20)**: a MÓD-KATEGÓRIA `előny_hátrány`
  (osztályozás). Az effekt-ADAT a `előny`/`hátrány` mód-neveket használja
  ELŐJELES értékkel (`+1/+2` = Előny, `-1/-2` = Hátrány). NINCS tömeges átnevezés: a data/kód már
  konzisztens (minden `hátrány` negatív, `előny` pozitív - auditálva). A `előny`/`hátrány` = a
  `előny_hátrány` kategória két olvasható operátor-neve.
- **Precedencia** (42.3): override (bázis-csere) → additív → szorzó → max_limit → előny_hátrány → letilt; kerekítés FLOOR.
  Az override 2026-10-16-ig „mindent felülír" volt; a futó adat (Fárasztás `override 3` + `flat +1` = 4, Belharc
  `fegyver_override`: a fegyver alap TÉ/VÉ 0, a harcmodor/MF/fortély megmarad) bázis-cserét használt, ezért a szabály
  ehhez igazodott. Az override-extrák (`beszorithato`, `pikas_kozrefogasa`) szintén bázis-csere:
  a fegyver alapértéke nullázódik, a harcos képzettsége marad. Végső nullázásra: `letilt` vagy `max_limit 0`.
- **Cél-vokabulár: explicit alcél (2026-10-16)**: a `fegyver_TÉ`/`fegyver_VÉ` effekt-cél megszűnt → `TÉ`/`VÉ` +
  `alcél: felszerelés:fegyver`. A pajzs-komponens `fegyverfogás:fegyver_pajzs` → `felszerelés:pajzs`. Az alcél a
  rejtett bázis-szabály helyett az adatban nevezi meg a komponenst (§42.4). A `rules.json` `fegyver_TÉ` stb.
  azonosítói a fegyversor KIMENET-nevei, nem effekt-célok - érintetlenek.
- **Forrás-specifikus korlát (B döntés, 2026-10-16)**: egyetlen ilyen van, a taktika VÉ-eltolás ±12
  (`konstansok.taktika_vé_eltolás_limit`, md/010_11 ökölszabály; túllépő kombináció nem választható). A taktika-forrás additív VÉ-összegét szorítja,
  NEM a végső VÉ-t - ezért nem `max_limit` effekt. A gyűjtőben nevesített taktika-ág kezeli (nincs általános
  `forrás_korlát` struktúra - YAGNI; második ilyen esetnél általánosítandó). A taktika-feltételes fortély-módosító
  a fortély-csoportba tartozik, a plafonon kívül.
- **Prefix-vokabulár**: a `konstansok.yaml → feltétel_prefixek` tartalmazza a `fortély`, `képzettség`,
  `manőver_állapot`, `ellenfél_fegyver_sebzésjelleg`, `fegyver_sebzésjelleg`, `képzettség_szint`, `cél_páncél_lefedettség` prefixeket is (az utóbbi kettő csak manőver helyzetfüggő sor, §21.4). A `fegyver_sebzésjelleg:<jelleg>`
  a SAJÁT aktív fegyver elsődleges módjának `jelleg`-ét nézi (`szitFeltételTeljesül`, manőver helyzetfüggő módosító
  auto-választás, pl. Véreztetés; másodlagos módnál kézi átkattintás).
- **Backward-compat**: nincs; a régi localStorage invalidálható.
- **Fortély `mód` build-enforce (KÉSZ, 2026-09-20)**: `konstansok.yaml → effekt_módok` kanonikus lista +
  `data/gen/fortelyok.py` validálja ellene. Az egységes mód-enum így a fortélynál is
  „valódi" (ismeretlen mód → build hiba).
- **Operátor-réteg megszűnt, mindenhol `mód` (A döntés, 2026-10-16)**: a helyzet / státusz / `hatasok.yaml`
  `operátor:` és a taktika `hatás:` kulcsa → `mód:`; `duplázás` → `{mód: szorzó, érték: 2}`, `arányos` →
  `{mód: szorzó, érték: 0.5}`. A mód-katalógus egyetlen
  forrása a `konstansok.yaml → effekt_módok`; a `halmozás` mező a globális §42.3 szabályba olvadt. Build-gate:
  `validate_statuszok` / `validate_harci_helyzet_hatasok` / `validate_hatasok_katalogus` / taktika → effekt_módok.
  (A feltétel-predikátumok `{forrás, operátor: ">", érték}` operátora összehasonlító reláció, NEM effekt - marad.)


### 42.8 Fegyver-extrák státusza (Extrák gomb)

Adat: `extrak.yaml` → `fegyver_extrak.json` (extránként: `feltétel[]`, `hatás[]`, opcionális `állapot`: aktív | passzív).
A numerikus hatás a §42.3 precedenciával számít be; ez a rész az extra **állapotát** dönti el (megjelenítés).

```
feltétel(f, kontextus) → true | false | km (a webapp nem tudja eldönteni):
  harci_helyzet / taktika   → `harci_helyzet:<id>` / `taktika:<id>` az aktív feltétel-kulcsok között
  fortély                    → a fortély (`név`) foka ≥ `érték` (default 1); mesterfegyver: az ADOTT fegyverre felvett fok, fegyver-kontextus nélkül km
  státusz                    → a státusz aktív
  aktor                      → az aktív fegyvermód aktor-neve tartalmazza az értéket
  forgatás                   → az aktív mód forgatása (egykezes / kétkezes) == érték
  cél_páncél                 → a választott cél-páncél kategória == érték; még nincs választva → km
  cella                      → távharc: a célpont Cellája ≤ érték; távolság nélkül → km
  cél_felszereles: pajzs     → a cél pajzsa != nincs; ismeretlen → km
  minden más (narratív, ellenfél_fegyver_sebzésjelleg, ...) → km

státusz(extra):
  HA manőver-extra ÉS manőver-kontextusban vagyunk ÉS extra.állapot meg van adva ÉS != a manőver módja → inaktív
  HA minden hatás `szöveges`                       → emlékeztető (a webapp nem számolja)
  HA nincs feltétel                                → aktív
  ÉS-kapcsolat: van false → inaktív (ha minden false-os feltétel `fortély` → fortély_kell); nincs km → aktív; minden km-es feltétel `cél_páncél` → páncéltól_függ; különben feltételes
manőver-extra = van hatása, és MINDEN hatásának al-feltétele `manőver:<id>` (sima támadásban nem számít; adat-mező nem kell hozzá)
dobás-ablakokban (Támadó, Célzó, Sebzés): a manőver-extra nem látszik
manőver-ablakban csak ezek látszanak:
  - amelyeknek van `feltétel: manőver:<az aktív manőver>` hatása
  - a sebző fegyver `cél_pajzs` hatású extrái, ha a manőverben én támadok (saját Végrehajtás, ill. az ellenfél manővere elleni
    Megakasztás), vagyis ahol az "Ellenfél pajzsa" sáv is látszik
```

A lista forrása ablakonként:

```
Támadó dobás, Sebzés:  csak a ténylegesen sebző fegyver extrái (kétkezes harcban az ügyesebb kézé, Gyengébb kéznél a másiké)
Célzó dobás, Sebzése:  az aktív távfegyver extrái
Manőver ablak:         kézbenLévőExtrák(sebző) - a bal kéz és a pajzs extrája is számíthat:
  tárgyak = [sebző] + (kézben lévő tárgyak \ sebző)      // `kézbenLévőTárgyak`, ugyanaz, amit az `extraHordozóNév` néz
  extránként egy tétel (id szerint egyedi); forrás = az összes hordozó tárgy neve
  forrás csak akkor jelenik meg, ha legalább két tárgy ad extrát
sorrend: a nem teljesülők (inaktív / fortély_kell, nem kézzel kikapcsolva) alul, összecsukva; azon belül előjel szerint (pozitív, semleges, negatív)
```

**Kézi kapcsolás** (`kapcsoltExtrák`: extra-id → be / ki; csak a webapp dobás-ablakaiban, a sim nem használja):

```
kapcsolható(extra) = van szám értékű, alcél nélküli TÉ / SP / CÉ hatása, amelynek az al-feltétele teljesül
                     (`cél_pajzs:<méret>`: csak kiválasztott pajzsnál)
állapot = kézi érték, ha van; különben státusz(extra)       // a kézi érték a felső szintű feltételeket írja felül, a hatás al-feltételét nem
kapcsolás: új = nem az állapot; ha új == amit a feltétel ad → a kézi érték törlődik, különben kézi = új
élettartam: egy támadás (Támadó / Célzó dobás + a Sebzése), az ablak bezárásával törlődik
minden ablakban csak az oda számító extra kapcsolható: Támadó dobás = TÉ, Célzó dobás = CÉ, Sebzés = SP hatású (`kapcsolhatóCélok`)
```

**Bónusz forrással** (`extraBónuszok(extrák, kontextus, cél: TÉ | SP | CÉ)`, a dobás-ablakok Bónusz listája):

```
extránként: érték = Σ az extra most teljesülő, `cél`-ra ható (alcél nélküli) flat hatása; csak ha != 0 → { forrás: extra.név, érték }
összbónusz = Σ érték        // csak additív hatásra igaz; a TÉ / SP / CÉ extra ma mind `flat` (teszt őrzi)
```

**TÉ bónusz a cél pajzsa szerint** (`célPajzsTé`; al-feltétel: `cél_pajzs:kis | közepes | nagy`; Láncos: pajzs részleges megkerülése, Pajzs megkerülése):

```
célPajzs = nincs, ha a cél nem használ pajzsot, VAGY a támadó helyzete letiltja a cél pajzs- / fegyveres VÉ-jét (Hátulról támadás, Orvtámadás)
célPajzs = legfeljebb az aktív helyzetek `pajzs_max_méret`-e (Belharci helyzet: kis)
támadás TÉ (Támadó dobás, Végrehajtás, Megakasztás) += Σ a célPajzs méretére szóló TÉ hatás
forrás: webapp = "Ellenfél pajzsa" sáv a Támadó dobás és a Manőver ablakban (alap: nincs); sim = a cél használt pajzsa
ha a fegyvernek nincs `cél_pajzs` hatása: célPajzs ismeretlen (pl. a Pajzsrongáló `feltételes` marad)
```

A Támadó dobás TÉ bónusza és a Sebzés SP-hatása csak a sebző fegyver extráiból számol.
Az extra `táp` mezője (balansz-súly, SUM) csak tervezői adat, a futásidejű kiértékelés nem használja.

Implementáció: `engine/extrak-info-calc.ts → extrakInfoTételek / extraFeltételTeljesül / extraKapcsol`; a lista (Manőver ablak):
`engine/harc/manover/targyak.ts → kézbenLévőExtrák`; a numerikus alkalmazás:
`engine/extrak-effekt.ts`, `engine/effekt.ts`.

---
## §43 Fegyver és páncél ár-modell

Az ár egy arány-szorzó (egymáshoz viszonyított érték), nem valuta. Szabálykönyv:
`md/068_01_05_fegyverek_ara.md` (fegyver), `md/069_06_pancel_ara.md` (páncél).

### §43.1 Páncél ár (reactive, rules.json)

```
páncél_torzó_ár = struktúra_ár × alapanyag_ár × idea_ár
páncél_ár = (páncél_torzó_ár + csatolt_tag_db × páncél_torzó_ár / páncél_csatolt_tag_ár_osztó) × kidolgozottság_ár
```

- Lookup-táblák: `konstansok.yaml` → `páncél_struktúrák[].struktúra_ár`, `alapanyag_ár`,
  `idea_ár`, `kidolgozottság_ár`.
- `alapanyag_ár`: csak fém struktúránál (`páncél_fém`); nem-pozitív / hiányzó → 1 (semleges).
- Nincs páncél (`páncél_van = 0`) → ár 0.
- Szabályok: `rules.json` `páncél_struktúra_ár`, `páncél_alapanyag_ár_szorzó`, `páncél_idea_ár_szorzó`,
  `páncél_kidolgozottság_ár_szorzó`, `páncél_torzó_ár`, `páncél_ár`.

### §43.2 Fegyver ár (generátor + fegyver-ar-calc.ts, NEM reactive)

```
fegyver_ár = ár_alap × alapanyag_ár_szorzó[anyag] × ár_szorzó_idea[idea]
```

- `ár_alap`: a fegyver fix felépítésének alapára (hossz-szorzó × ár-osztály × fejdarab),
  amit a generátor számol a `fegyverek_v2.json`-ba. Hossz-szorzó: 0.5× (0-2), 1× (3-6),
  2× (7+). A webapp NEM ismeri az ár-osztály/fejdarab logikát.
- A webapp (`fegyver-ar-calc.ts`) csak a hangolható tengelyeket teszi rá: `anyag`
  (`konstansok.yaml → alapanyag_ár_szorzó`, pl. Fa 0.1×, Bronz 0.5×, Acél 1×, Abbitacél 10×,
  Mithrill 100×, Lunír 100000×) és `idea` (`ár_szorzó_idea`).
- `ár_alap = null` (fixed fegyver, nincs ár-modell: Garott, hárítók, Kopják, pajzsok) → ár null
  (a chip nem jelenít árat). Ismeretlen anyag/idea → 1 (trust boundary: localStorage elavult lehet).
- Az alapanyag ár-szorzók azonosak a páncél alapanyag-szorzóival + a "Fa" alapanyaggal.

---

## §44 Harc-feloldás két fél között (headless sim)

A webapp egy-karakteres lap: a találat eldöntése, a VÉ csökkentés és a seb felvitele az ellenfél lapjára ott kézi.
A két fél csatolása az `engine/harc/talalat.ts` + `engine/harc/tamadas-allapot.ts` függvényeiben él; ma a headless sim
(`sim/harc/`, `sim_spec.md`) használja. Konstansok: `konstansok.yaml → harc_feloldás`.

### 44.1 VÉ könyvelés (`véVáltozás`, `véRegeneráció`)

- Egy számláló: `Session.vé_csökkenés`. A találat VÉ csökkenése is ideiglenes, ugyanúgy regenerálódik és pihenéskor eltűnik,
  mint a többi; az S2-S4 sebesülés-kategória nem okoz VÉ csökkenést (md/061_04, md/064_02_09).
- Csökkenésnél a „VÉ veszteség duplázódik" szorzó (helyzet / státusz) és a `maxVéCsökk` plafon él - ugyanaz, mint a Harc fül
  VÉ gombjánál (`useVeCsokkenes`, amely ezt hívja).
- Regeneráció (md/064_02_09): `vé_csökkenés = MAX(0, vé_csökkenés - r)`. Forrás: fortély `vé_regeneráció` (flat) +
  `vé_regeneráció_előző_kör` × az előző körben elvesztett VÉ, a találatból eredő is (Harcos elme 3. fok, ha az előző körben Teljes Védekezésben volt).
- Győzelmi szabály: `harc_feloldás.győzelmi_vé_visszanyerés` (3).

### 44.2 Támadás feloldása

1. Támadó: `harcFejlécÉrtékek` (aktív fegyver TÉ / SP / módok), `támadóMód` (mód-delta), `collectDobásInfo` (E/H).
   Teljes Védekezés → nincs támadás; Fárasztás → a taktika VÉ csökkentése (`taktikaVéCsökkentésÁllapot`), dobás nélkül.
2. `TÉ + k20 ≥ védő aktuális VÉ` (`harcFejlécÉrtékek(védő).aktívVÉ`) → találat (md/064_02_04).
3. Elhibázott: `calcVéCsökkentés(fegyverviszony, k20, vé_csökkentés_alap, taktika szorzó, helyzet flat)`; a fegyverviszony a két
   aktív fegyver fegyverhosszából, `harc_feloldás.fegyverviszony_küszöb` (2) kategóriától (`fegyverviszony`).
4. Találat: túldobás `FLOOR((tá - vé) / 5) × 3` SP (`túldobásSP`); Sebzésdobás E/H = `sebzésAlapElőny` (k20 16-19/20,
   másodlagos mód -1) + sebzés-hatások, clamp ±2; SP = k20 + mód SP + `páncélSpDelta` (a védő páncélosztálya:
   `karakterPáncélosztály`) + túldobás; `végső = MAX(0, SP - MAX(0, SFÉ - Átütés))`.
5. A védőn: ÉP rubrikák (`applySeb`, jelleg → S/V/Z), `vé_csökkenés_találatnál` (3); haldokló (minden rubrika
   telve) vagy stabilizált karakter újabb sebtől meghal (md/061_03); automatikus Sérült státusz.
6. Harcképtelenné vált cél: fortély `bónusz_támadás` (Kaszabolás: max db / kör) soron kívüli támadás; több-támadás levonás
   (`-3`) akkor is, ha a támadónak 1 támadása van.
7. Sebző manőver (`gépi_hatás` `sebzés`, Precíz támadás) sikeres Ellenpróba után: ugyanez a találat-ág, Támadó dobás nélkül. A
   túldobás és a k20 Előny a Végrehajtás dobásából jön (a mód is a V-é); V nélkül (Orvtámadás: csak E) és harcképtelen célnál
   egyik sincs. `sfé: false` → `végső = MAX(0, SP) + érték`; `csupasz: true` → a páncél mátrix a `csupasz` oszlop (az `érték` ÉP bónusz az SFÉ után, eredmény: `épBónusz`). Sikertelen E: nincs sebzés.

### 44.3 Kör (md/063_01, md/064_02_01)

```
kör_eleje:
  minden nem halott harcosra:
    r = fortély vé_regeneráció + fortély vé_regeneráció_előző_kör × az előző körben elvesztett VÉ   // Harcos elme
    vé_csökkenés = MAX(0, vé_csökkenés - r)                                                         // §44.1
    utána lény-regeneráció (karakter.lény_regeneráció): vé_teljes → vé_csökkenés = 0;
      ép → ennyi seb gyógyul (§45.3: előbb ÉP, a maradék FP)
  az előző kör támadói (közrefogás, §44.5) és a küzdelem-szintű taktika-számlálók megmaradnak

kezdeményezés(résztvevők):
  per_küzdelem taktika-korlát: minden új deklarálású korlátos taktika +1; > max → érvénytelen (Öngyilkos roham 1x)
  minden résztvevőre:
    HA `letilt ké_dobás` (automatikus kudarc, md/081) → ké = -∞ (utolsó), dobás nincs
    különben ké = KÉ (§46) + kézi módosító + k20 (E/H: KÉ-dobás hatások, clamp ±2)
  sorrend = ké szerint csökkenő; egyenlő ké → egyidejű (a megadott sorrendben)
  támadások(harcos) = 0, ha az előző körben újratöltős lövést adott le (md/075: a kör az újratöltés);
                      távharcosnál a távfegyver harckerete (§17.4); különben az aktív fegyver támadásszáma (§46.2)
  sor = minden i = 1..MAX(támadások)-ra: a sorrend szerint azok i. támadása, akiknek van i.
  // "Lövész nyúl a fegyveréért" (md/150): a támadó KÉ-je - távolság (m), a lövész E/H-ja - hátrány (1 / 2)

támadási sor:
  a soron következő harcos csak a sor elején álló lehet; a harcképtelen / halott elején állók kimaradnak (elvesztik)
  akció: támadás (§44.2) | manőver (§47, a támadást használja el) | passz | lövés (§17)
  Kaszabolás: a harcképtelenné vált cél után bónusz-támadás a sor ELEJÉRE (fortély bónusz_támadás: max db / kör)

kör_vége:
  a fel nem használt támadások elvesznek (egy Akció / kör)
  `lejárat: első_csere` taktikák (Roham) lekerülnek, ha a csere nem történt meg
  kör += 1
```
Haldoklás-próba: §45.4.

Nem gépesített (md/063_01, md/064_02_01): mozgással kezdett kör → utolsó hely a kezdeményezésben; hátrasorolódás
(önkéntes hátrébb lépés a sorban); a KM előre dobott NJK-kezdeményezés listája; Akció átváltása mozgásra.

### 44.4 Pár-szabályok (adatból)

| Szabály | Adat | Hatás a feloldásban |
|---|---|---|
| Fegyverelőny / Fegyverhátrány | a két fegyverhossz + fortély `fegyverhossz` (Lovas / Léglovas harc +2, a helyzetben) | a pár helyzete a támadás idejére (session nélkül) - pl. Fárasztás +1 |
| Közrefogás (a védőn) | helyzet `letilt ellenfél_fegyverelőny` | a támadó Fegyverelőnye → Fegyverazonosság |
| Hátulról támadás | helyzet `letilt ellenfél_pajzs_vé` | a védő VÉ-jéből a pajzs / hárító bónusz (`veBónusz`) kiesik |
| Láthatatlan célpont | helyzet `letilt ellenfél_fárasztás` | Fárasztó taktikával nem támadható (hiba); nullázott Láthatatlannál igen |
| Vakharc fejlesztése 3. (a védőn) | fortély `hátrány ellenfél_té_dobás`, feltétel `ellenfél_harci_helyzet:<id>` | a láthatatlan támadó TÉ Előnye -1; csak sim, a webappban kézi |
| Orvtámadás | helyzet `letilt ellenfél_fegyveres_vé` | a védő VÉ-je puszta kézzel, pajzs nélkül (a fegyverviszony a valódi fegyverekből); a támadás / manőver után a helyzet lekerül a támadóról (yaml `lekerül`, `lekerülLe`) |
| Teljes Védekezés (a védőn) | taktika `override elszenvedett_vé_csökkentés_alap` (1) | elhibázott támadás VÉ csökkentése `1 + k20P`, fegyverviszonytól függetlenül |
| Lények méret különbsége | faj `méret_kategória` (1-7; `faj_meret.json`), alap `harc_feloldás.alap_méret_kategória` | elhibázott támadásnál +1 / kategória a nagyobbnak, a helyzet-bónuszokkal együtt max +3 |
| Gyengébb kéz | helyzet `letilt ügyesebb_kéz_sebzés` | kétkezesben a bal kéz fegyvere sebez (`harcFejlécÉrtékek().sebző`) - app és sim |
| Elpusztíthatatlan | fortély `seb_fp_csere` (1 / 2) | ≥ 3 ÉP-s sebnél N ÉP FP-ként (`applySebFpCserével`) - app és sim |
| Bunyó | `harc_feloldás.bunyó` (fegyverek, `fp_ép_arány` 5) | FP sebzés, sebzésenként minden 5. FP 1 valós ÉP |
| Roham / Öngyilkos roham | taktika `lejárat: első_csere` | a támadó első csapása megnyitja, a cél visszacsapása (vagy a kör vége) lezárja: a taktika lekerül |

Élőholt / szörny regeneráció (md/064_02_09): `karakter.lény_regeneráció` (`vé_teljes`, `ép`), `lényRegeneráció` (`harc/talalat.ts`)
kör elején - a sim `kör_eleje` lépése (a Harcos elme után) és a webapp Harc fül „Kör eleje” gombja. A Harcos elme-szerű (szörny 1.)
regeneráció a fortéllyal; a zónák (szörny 4.) a KM-re (kézi `beállít` / `seb`).

Öngyilkos roham „1x / küzdelem” (`per_küzdelem` megkötés): a sim kezdeményezéskor számolja és érvényesíti (a webappban - nincs
„küzdelem” fogalom - informatív marad). „Lövész nyúl a fegyveréért” (md/150): a sim `kezdeményezés` `fegyverért` mezője.

Nem modellezett (KM / későbbi): Harci láz (fokozat-lépkedés, TÉ/SP, extra ÉP), csatamágia (md/076), vérzés ütemezése
(KM; kézi `seb` lépéssel).

### 44.5 Fegyverviszony feloldása (pár-szinten)

Forrás: md/064_02_03 (Fegyverelőny), md/065_03_02 (Közrefogás), md/065_03_03 (Beszorítva).
Adat: `konstansok.yaml → harc_feloldás.fegyverviszony_küszöb`, fortély-cél `fegyverhossz` (Lovas / Léglovas harc +2),
a fegyver Fegyverhátrányba tevő extrája (Beszorítható), helyzet `letilt ellenfél_fegyverelőny` (Közrefogás).

```
input: támadó (T), védő (V) - a viszony mindig a TÁMADÓ szemszögéből
1. hossz:   d = fegyverhossz(T) - fegyverhossz(V)       // az aktív fegyver kategóriája + fortély `fegyverhossz` (§46.2 fegyvere)
            d >= küszöb → fegyverelőny;  d <= -küszöb → fegyverhátrány;  különben fegyverazonosság
            bármelyik félnek nincs számolható fegyvere → fegyverazonosság
2. Beszorítva (felülírja a hosszt):
            T és V is beszorított → fegyverazonosság; csak T → fegyverhátrány; csak V → fegyverelőny
3. Közrefogás:
            kézi: V-n `letilt ellenfél_fegyverelőny` helyzet (Közrefogás) ÉS fv == fegyverelőny → fegyverazonosság
            automatikus: fv == fegyverelőny ÉS T közrefogott   → fegyverazonosság
                         fv == fegyverhátrány ÉS V közrefogott (T-vel együtt számolva) → fegyverazonosság
            közrefogott(X) = X-et ebben vagy az előző körben ≥ 2 különböző, harcképes, ellenséges harcos támadta
                             közelharcban (lövés nem számít)
output: fv (T szemszögéből); V-é az ellentéte (előny ↔ hátrány, azonosság marad).
        A pár helyzete csak a támadás idejére érvényes (a session nem változik tartósan).
```

Shortcut: pozíció-modell nincs, ezért a „két oldalról” = „2+ támadó”. A webappban (egy-karakteres lap) a Fegyverviszony
kézi helyzet; a Beszorítva-átmenetet a `useFegyverviszonyAuto` hook állítja (csak az átmenetkor, a kézi választást nem írja
felül). Implementáció: `engine/harc/talalat.ts → fegyverviszony / beszorítvaFegyverviszony`, `sim/harc/fegyverviszony.ts →
párFegyverviszony / közrefogott`.

---

## §45 ÉP rubrika-könyvelés, haldoklás

Forrás: md/061_03 (Sebesülés, Haldoklás), md/fortelyok.harci/elpusztithatatlan.
Adat: `rules.json: ÉP`, `konstansok.yaml → sebesülés_kategóriák_száma`, `harc_feloldás.{elpusztíthatatlan_min_seb, bunyó,
haldoklás_próba}`, fortély-cél `seb_fp_csere`.

### 45.1 Rubrika-modell

```
rubrikák:  ÉP hosszú sor, balról jobbra töltődik; elem = { típus: '' | S | V | Z | FP, sorszám }
           (üres = típus '', sorszám 0). Tárolva csak a kitöltöttek: session.sebzések = [{típus, sorszám}].
oszlopMéret = ÉP / sebesülés_kategóriák_száma          // S1..S4 oszlopok (§3.1)
seb       = a kitöltött rubrikák száma (FP-vel együtt)
sorszám:  egy sebesülés-esemény azonosítója = a legkisebb még nem használt pozitív egész
sebTípus(jelleg): zúzó → Z, szúró → S, minden más (vágó-*) → V
```

### 45.2 Seb felvitele

```
applySeb(rubrikák, típus, érték):
  sorszám = legkisebb szabad sorszám
  maradék = érték
  HA típus != FP:                       // valós seb előbb az FP-rubrikákat írja felül, balról
    minden FP rubrikára balról, amíg maradék > 0: rubrika = {típus, sorszám}; maradék--
  minden üres rubrikára balról, amíg maradék > 0: rubrika = {típus, sorszám}; maradék--
  HA típus == FP:                       // túlcsordult FP (md/061_02): a tele sor FP-it balról ÉP-vé írja
    minden FP rubrikára balról, amíg maradék > 0: rubrika = {Z, sorszám}; maradék--
  // ami így sem fér el, elvész (a sor tele = haldoklás, 45.4)

applySebFpCserével(rubrikák, típus, érték, fpCsere, minSeb):   // Elpusztíthatatlan
  csere = (típus != FP ÉS érték >= minSeb) ? MIN(MAX(0, fpCsere), érték) : 0
  r = applySeb(rubrikák, típus, érték - csere)        // a valós rész előbb (az FP-ket írja felül)
  HA csere > 0: r = applySeb(r, FP, csere)            // az FP rész utána, új sorszámmal
  fpCsere = fortély-cél seb_fp_csere összege (1. fok 1, 2. fok 2), minSeb = elpusztíthatatlan_min_seb

Bunyó (a sebző fegyver a harc_feloldás.bunyó.fegyverek között):
  épRész = FLOOR(SP / bunyó.fp_ép_arány)              // sebzésenként: 9 FP → 1 ÉP + 8 FP
  applySeb(applySeb(rubrikák, Z, épRész), FP, SP - épRész)
```

### 45.3 Gyógyulás

```
applyGyógy(rubrikák, szűrő: 'ÉP' | 'FP', érték):
  jobbról balra haladva töröl `érték` db rubrikát, amelynek típusa illik a szűrőre
    (ÉP = S | V | Z, FP = FP)
  utána tömörítés: a megmaradt kitöltött rubrikák balra csúsznak, sorrendjük marad
```

### 45.4 Sérült fok, haldoklás, halál

```
calcSérültFok(seb, oszlopMéret, kategóriák):
  HA seb >= kategóriák × oszlopMéret → 3   // minden rubrika tele: Haldoklás
  HA seb > (kategóriák - 1) × oszlopMéret → 2   // utolsó kategória (S4)
  HA seb > (kategóriák - 2) × oszlopMéret → 1   // utolsó előtti (S3)
  egyébként                                → 0
  // kategóriák = konstansok.sebesülés_kategóriák_száma; a fok a Sérült (n) státuszt állítja automatikusan (§33)

haldoklik(karakter) = minden rubrika kitöltött (ÉP 0)

seb a célon (egy esemény), valós = a nem-FP rész (Elpusztíthatatlan csere és bunyó FP-része nélkül):
  voltHaldokló = haldoklik(cél)  (a seb ELŐTT)
  rubrikák frissítése (45.2)
  HA találatból jött: VÉ csökkenés vé_csökkenés_találatnál (§44.1)
  HA valós > 0 ÉS (voltHaldokló VAGY stabilizált) → halott
  Sérült státusz frissítése (calcSérültFok)

Haldoklás-próba: Tulajdonságpróba (haldoklás_próba.tulajdonság vs .nehézség), E/H nélkül; kudarc → halott.
  A Haldoklás státusz próba-tiltása erre nem vonatkozik. Ütemezés: KM (sim: `haldoklásKör`).
Stabilizálás: haldokló → stabilizált (a gyógyító próbát a KM / teszter dönti el); a stabilizáltnak nem kell
  haldoklás-próba, de minden további valós seb megöli.
```

Nem gépesített: Harci láz, vérzés ütemezése, a haldoklás-próba 2 percenkénti ütemezése,
stabilizálás (Kirurgia képzettségpróba, Nehézség 9, md/061_03).
Implementáció: `engine/harc/ep-logic.ts`, `engine/harc/talalat.ts → sebTípus`; a sebesülés-esemény (halál):
`sim/harc/seb.ts → sebAlkalmaz`, `haldoklásPróba`, `stabilizál`. Webapp: ÉP tábla (kézi seb / gyógyítás, Elpusztíthatatlan kapcsoló).

---

## §46 Aktuális harcértékek (pipeline)

A harc közben érvényes KÉ / TÉ / VÉ / SP egy helyen áll össze: a Harc fül fejléce, az NJK switcher és a sim ugyanezt
használja. A fegyverenkénti értékek (§5, §6, §8, §9, §13, §26, §27) már tartalmazzák a fortély- (§16), a fegyver- és a
harcmodor-hatásokat; itt jön a harci állapot.

Adat: `konstansok.yaml → sebesülés_kategóriák_száma, sebesülés_kategória_levonás, fájdalomtűrés_enyhítés,
több_támadás_TÉ_levonás`.

### 46.1 Sebesülés-levonás

```
téLevonások[i] = sebesülés_kategória_levonás[i] → a (cél: TÉ, mód: flat) módosító értéke, egyébként 0   // S1..S4
aktKat = seb == 0 ? 0 : MIN(3, CEIL(seb / oszlopMéret) - 1)     // 0-alapú: S1..S4
ftEnyhítés = a fájdalomtűrés_enyhítés tábla utolsó olyan sorának értéke, ahol Fájdalomtűrés szint >= sor.szint (különben 0)
téLevonás = téLevonások[aktKat] == 0 ? 0 : MIN(0, téLevonások[aktKat] + ftEnyhítés)   // az enyhítés nem visz pluszba
```

### 46.2 Aktív fegyver-kontextus

```
melyik fegyver-eredmény (result) adja a fejlécet, és milyen extrákkal:
  kétkezes harc aktív          → result = kétkezes eredmény (§26),   veBónusz = pajzsVÉ,         téExtra = 0
  fegyverfogás aktív (§27)     → result = jobb kéz fegyvere,          veBónusz = fogás.VÉ_bónusz, téExtra = fogás.TÉ_büntetés
  aktív_fegyver == 'pajzs'     → result = pajzs mint fegyver (§13.1), veBónusz = pajzsVÉ,         téExtra = 0
  egyébként                    → result = jobb kéz fegyvere (nincs: Puszta kéz), veBónusz = pajzsVÉ, téExtra = 0
```

### 46.3 Összerakás

```
taktikaMods = a taktika-effektek összege célonként (§21.1, §42)
helyzetMods = a harci helyzet effektek összege (§21.2, §42)

aktívTÉ = result.TÉ + téLevonás + taktikaMods.TÉ + téExtra
          + (result.támadások > 1 ? több_támadás_TÉ_levonás : 0)                       // §23
aktívVÉ = MAX(0, result.VÉ + veBónusz + taktikaMods.VÉ + helyzetMods.VÉ - session.vé_csökkenés)
maxVéCsökk = MAX(0, result.VÉ + veBónusz + taktikaMods.VÉ + helyzetMods.VÉ)  // a VÉ csökkenés plafonja (§44.1)

sebző fegyver = kétkezesben a bal kéz fegyvere, ha a `letilt ügyesebb_kéz_sebzés` helyzet aktív (Gyengébb kéz, md/065_05);
                egyébként a result fegyvere
sebzőDef = a sebző fegyver adata (extrák, kategória); kétkezes result: az ügyesebb kéz fegyvere (az összevont "A + B" név nem fegyver)
aktívSP = sebző.SP + taktikaMods.SP          // a fegyvertábla SP-je a taktika SP-t nem tartalmazza
KÉ      = a reactive KÉ + fortély / taktika / helyzet / státusz módosítók (§4)
```

A fegyvermód (§8 `módok[]`) a dobásnál választható: a választott mód TÉ / SP értéke = az elsődleges mód korrigált értéke +
(választott mód nyers értéke - elsődleges mód nyers értéke), így a korrekciók megmaradnak.

Implementáció: `engine/harc/harc-fejlec-calc.ts → harcFejlécÉrtékek`, `harc/aktiv-fegyver-ctx.ts`, `harc/shared.ts →
computeTÉ / computeVÉ`, `harc/pancel-calc.ts → calcFtEnyhítés`, `harc/tamadas-allapot.ts → támadóMód`.

---

## §47 Manőver feloldás (fázis-algoritmus)

Forrás: md/066_02 (MP), md/066_03 (Meglepetés / Orvtámadás), md/066_04 (fázisok, Ellenpróba), md/066_05-07, md/081.
Adat: `manoverek.yaml` (manőverenként: `nehézség`, `fázisok`, `fázis_cselekvő`, `ellenpróba_bünteti`,
`végrehajtás_té_módosító`, `követelmények`, `helyzetfüggő_módosítók`, `gépi_hatás`, `típus`), `konstansok.yaml → manőver`
(`max_mp_támadó`, `max_mp_védő`, `belharc_fok_szorzó`, `végrehajtás_kocka`, `ellenpróba_kocka`, `ellenpróba_normál_hiány_eh`, `sikertelen_manőver_vé_csökkentés`,
`sentinel_nem_kísérelhető`, `sentinel_immunis`, `globális_módosítók`, `nem_belharcos_módosítók`), `rules.json: manőver_pont`.
A manőver-lista és az alap Nehézségek: §21.4.

Szereplők: az **alkalmazó** (aktív mód) és a **cél** (passzív mód). Körönként legfeljebb 1 manőver alkalmazónként; a manőver
az alkalmazó egy támadását használja el.

### 47.1 Fázissor

```
fázisok = a `fázisok` mező betűi (M, V, E) az előfordulás sorrendjében, ismétlés és `*` jelölő nélkül
HA az alkalmazón Orvtámadás helyzet: fázisok = [E]            // md/066_03
HA az alkalmazón Meglepetés helyzet: fázisok -= M
HA a cél harcképtelen:              fázisok = [E]            // md/081: M auto-kudarc, V auto-siker
// passzív módban (webapp) ugyanez az `ellenem` kézi kapcsolóból, mert az áldozat sessionje nem tartja nyilván

cselekvő(fázis) = fázis_cselekvő[fázis] ?? (M → cél, V / E → alkalmazó)    // pl. Távoltartás: M → alkalmazó
```

### 47.2 Követelmények (0. lépés)

```
követelményTeljesül(köv) → true | false | null (null = csak a KM dönthet):
  egyéb                → null
  vagy                 → bármelyik true → true; mind false → false; különben null
  harci_helyzet        → a `kire` (alkalmazó / cél) sessionjében bármelyik `érték` helyzet aktív (`nincs`: egyik sem);
                         a cél sessionje nélkül (webapp) null
  fegyver_tiltás       → az ügyesebb kéz fegyverére az `érték` egyik harci helyzet tiltása sem él (§42.4); puszta kéz: true
  fegyver_kategória    → aktív fegyver kategóriája == érték   (aktív fegyver nélkül null)
  fegyver_sebzéstípus  → az elsődleges mód (`bármely_mód`: bármely mód) jellegének kezdőbetűje == érték (S/V/Z)
  képzettség           → szint >= érték; "harcmodor" elem nélkül = a HASZNÁLT harcmodor szintje (fegyver nélkül null)
  fortély              → felvett fok >= érték

Erős harci_helyzet követelmény gépileg hiányzik → a manőver nem választható (semmi nem fogy el).
kezdőDöntés = (van gépileg hiányzó Erős) ? 'erős' : (minden sor true) ? 'mind' : 'pending' (a KM dönt)
  KM-döntés: 'mind' | 'normál' (Normál hiány) | 'erős' (Erős hiány); gépileg hiányzó Normál mellett 'mind' nem választható.
  nincs követelmény → 'mind'
döntés == 'erős' → a manőver sikertelen (nem kísérelhető meg)
döntés == 'normál' → Hátrány (ellenpróba_normál_hiány_eh) az alkalmazó Ellenpróbáján
A ténylegesen használt fegyvermódnak is teljesítenie kell az Erős követelményeket (pl. Precíz támadás - pontra: szúrás).
```

### 47.3 Manőver Pont

```
MP-készlet = rules.json manőver_pont(harcmodor_összeg, tsz) - session.manőver_pont_használt
max elkölthető: alkalmazó MIN(készlet, max_mp_támadó); cél MIN(készlet, max_mp_védő);
                a cél 0, ha az alkalmazón Meglepetés vagy Orvtámadás van
Az MP mindkét oldalon a manőver végén fogy el (bármely kimenetel); megszakított manővernél megmarad.
```

### 47.4 Helyzetfüggő módosítók

```
táblák(alkalmazó) = manőver táblái (mód_oldal != passzív) + globális_módosítók + (nem belharcos ? nem_belharcos_módosítók : [])
táblák(cél)       = manőver táblái (mód_oldal == passzív)        // pl. fegyver-extrák: Lefegyverezhetőbb, Fegyvertörés-immunis
tábla mód: single (egy sor választható, -1 = egyik sem) | multi (soronként be / ki)
kezdőállapot: single → az első sor, amelynek `feltétel`-e teljesül; multi → soronként a feltétel; utána kézzel felülírható
  feltétel prefixek: taktika / harci_helyzet / fegyverfogás (aktív feltétel), fegyver_extra, fegyver_kategória,
  fegyver_sebzésjelleg (elsődleges mód), képzettség_szint:<képz>:<min>-<max>, cél_harci_helyzet, cél_páncél_lefedettség:<min>-<max>
  (az utóbbi kettő csak ha a cél ismert: sim); ismeretlen prefix → false
sentinelek (nem aritmetikai módosítók):
  kiválasztott sor értéke == sentinel_nem_kísérelhető → lehetetlen: az alkalmazó Ellenpróbája biztos kudarc
  kiválasztott sor értéke == sentinel_immunis         → immunis: a manőver sikertelen (a sor feltételéből a fegyver-extra a magyarázat)
szitModÖsszeg = a kiválasztott sorok összege (sentinel esetén 0)
```

### 47.5 Fázisok feloldása

```
M (Megakasztás): a cselekvő (alap: a cél) soron kívüli támadása a §44.2 szerint, de:
    - a több-támadás TÉ levonás (§23) NEM vonatkozik rá
    - elhibázott Megakasztás nem okoz VÉ csökkentést
    - Teljes Védekezés taktikájú cselekvőnél a Megakasztás elmarad (eredmény: nem talált)
    - találat: rendes sebzés (§44.2 4-5.)
V (Végrehajtás): az alkalmazó támadása: TÉ + végrehajtás_té_módosító + k20 (E/H) vs a cél aktuális VÉ-je
    - találat: nincs seb (sebző manővernél a találat adatai - mód, túldobás, k20 - megmaradnak az E utáni sebzéshez)
    - elhibázott V: a manőver sikertelen; a §44.2 3. VÉ csökkentés helyett a fix érték jár (lent)
E (Ellenpróba):
    módosító(oldal) = MP + (belharcos manőver ? Belharcos fok × belharc_fok_szorzó : 0) + szitModÖsszeg(oldal)
    alap     = alkalmazó Manőver Alap + módosító(alkalmazó)
    célszám  = nehézség + cél Manőver Alap + módosító(cél)
    E/H      = Normál követelmény-hiány Hátrány + az alkalmazó `manőver_ellenpróba` hatásai (§42), clamp ±2
    lehetetlen (47.4) → kudarc; egyébként siker = alap + k(ellenpróba_kocka, E/H) >= célszám

fázis sikeres a manőver szempontjából:
    E és ellenpróba_bünteti → bármely eredmény "sikeres" (a kudarc csak büntetést hoz: `büntetve`)
    egyébként: cselekvő == alkalmazó → a találat / elérés a siker; cselekvő == cél → a cél hibázása a siker

sikertelen manőver → VÉ csökkentés a célon (md/066_04), egyszer, a manőver végén:
    érték = a manőver DEFINÍCIÓJÁBAN van V fázis ? manőver.sikertelen_manőver_vé_csökkentés (1) : 0
    // nincs k20P, fegyverviszony, támadó-oldali szorzó; mindegy, melyik fázis buktatta (M-találat, elhibázott V, bukott E);
    // a cél VÉ-veszteség szorzója és plafonja érvényes (§44.1). Meg nem kísérelt manőver (Erős hiány, immunis): nincs.
```

### 47.6 Végeredmény és hatás

```
végeredmény:
  immunis VAGY döntés == 'erős'                    → sikertelen
  van követelmény ÉS döntés == 'pending'            → folyamatban
  bármely lezárt fázis nem sikeres                  → sikertelen (a további fázisok elmaradnak)
  van még dobatlan fázis                            → folyamatban
  egyébként                                         → sikeres
sikeres:
  gépi_hatás: helyzet_be / helyzet_ki a `kire` (alkalmazó / cél) helyzetlistáján; `közelharcból_ki` (Kibontakozás): újra lehet nekifutása (Roham); `sebzés`: a §44.2 7. pont szerint
  a `hatás` többi része szöveg (KM)
lezárás után (bármely kimenetel): MP elköltése (47.3), a `lekerül: manőver` helyzetek lekerülnek (pl. Orvtámadás)
```

Nem gépesített: a `hatás` szövegének nem gépi része, az `egyéb` követelmények, a webappban a cél oldala (VÉ, helyzetek,
páncél) - ott kézi.
Implementáció: `engine/harc/manover/` (a popup és a sim közös szabálylogikája), `engine/harc/dobasok.ts →
manőverDobás`; a fázisok összekötése és az M / V csapás: `sim/manover.ts`, `sim/harc/csapas.ts → csapás`; webapp: `ManoverDobasPopup`.

---

## §48 Kocka-primitívek (harc és próba közös)

Forrás: md/010_05_04, md/030_06_01 (E/H próbán), md/065 (KÉ, Támadó, Sebzés), md/072 (Célzó), md/066_04 (manőver), md/073.
Adat: `konstansok.yaml → próba.előny_hátrány_max`, `próba.<típus>.kocka`, `manőver.végrehajtás_kocka / ellenpróba_kocka`.

```
E/H szint (Előny / Hátrány):
  forrás-hatások: {mód: előny | hátrány | enyhít, érték}   // az előny pozitív, a hátrány negatív érték
  szint = CLAMP(Σ érték, -2, +2)                            // "szöveges" hatás nem számít
  // egy dobáson a források (taktika, helyzet, státusz, fortély, felszerelés, extrák) a §42 gyűjtőiből jönnek

E/H dobás (k = oldalszám):
  db = |szint| + 1 kocka
  szint >= 0 → a legnagyobb, szint < 0 → a legkisebb számít

dobások:
  KÉ dobás       = E/H k20                                  (§44.3)
  Támadó dobás   = E/H k20                                  (§44.2)
  Célzó dobás    = E/H k20                                  (§17)
  Sebzésdobás    = E/H k20                                  (§44.2)
  Manőver V      = E/H k(manőver.végrehajtás_kocka)  (20)   (§47.5)
  Manőver E      = E/H k(manőver.ellenpróba_kocka)   (10)   (§47.5)
  Lövéskitérés   = k10, E/H nélkül                          (§17.8)
  Tulajdonság- / Képzettségpróba: §37.1 / §37.2 (k6 / k10)

származtatott értékek a már eldobott k20-ból (nincs külön dobás):
  k20P(r)               = r ∈ {10, 20} → 2;  r páros → 1;  r páratlan → 0
                          // a sikertelen támadás VÉ-csökkentésének kockatagja (§44.2 3.)
  sebzésElőnyK20ból(r)  = r == 20 → +2;  16 <= r <= 19 → +1;  különben 0
  sebzésAlapElőny(r, mód) = sebzésElőnyK20ból(r) + (mód == másodlagos ? -1 : 0)
                          // a Támadó / Célzó k20 Előnye a Sebzésdobásra; a sebzés-hatásokkal együtt clamp ±2
```

Az E/H-skála határa a kocka-rétegben (`EH_SZINT_MAX`) a `konstansok.próba.előny_hátrány_max` szinkron másolata, az egyezést
teszt őrzi. Implementáció: `engine/dice.ts` (`rollElőnyHátrányDie`, `clampEHSzint`, `k20P`), `engine/harc/dobasok.ts`,
`engine/effekt.ts → kockaSzint`, `engine/harc/combat-roll-info.ts → sebzésElőnyK20ból`, `engine/harc/tamadas-allapot.ts →
sebzésAlapElőny`. A komponensek nem dobhatnak közvetlenül (eslint-szabály); a sim a seedelt `kocka`-t adja át.
