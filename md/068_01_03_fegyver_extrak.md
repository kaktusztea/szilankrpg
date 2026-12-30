## Fegyver Extrák

Egyes fegyverek egyedi, szituációs hatásokat hordoznak - ezeket **extráknak** nevezzük. A fegyverek statisztikáiban az "Extrák" lista hivatkozik rájuk névvel - a hatás mindig szituációs (nem a alapértékeket módosít), és csak akkor lép életbe, ha a feltétele teljesül. Az extrákat a fegyver tulajdonosára vonatkozó hatásuk szerint három csoportba soroltuk: **pozitív**, **negatív** és **semleges**.

### ❗ Megkötés

```
SUM: 0   (munka-cél)
```

Minden extrának előjeles `Táp` értéke van, attól függően, hogy pozitív, vagy negatív hatást hordoz.

```
±1  minimális hatás
±2  kis hatás, vagy ritka / választott helyzet
±4  érdemi hatás
±6  nagy, a harcot eldöntő hatás
```

**SUM** = egy fegyver összes extrájának táp-összege (az egyedi és a paraméterből jövő extráké is, lásd [Fegyvergenerátor](068_10_fegyvergenerator.md)).
A táp azt méri, mennyit ér az extra egy harcban: a haszna és a gyakorisága együtt. A ritka vagy választott helyzet alacsonyabb táp értékű, és a kizáró feltételek (pl. vérttelen / páncélos cél) gyakoriságát is a táp tartalmazza. Az extra szituációs, ezért általában előnyös helyzetben kapott "plusz".
A kiegyensúlyozás a kiosztás után, a kész fegyveren történik, nem a generátorban.
Egyes extrák csak a megfelelő fortéllyal élnek (`Feltétel: ... fortély`): a fortély ilyenkor csak "aktivátor", a bónuszt a fegyver extrája adja. A táp ettől függetlenül beleszámít a SUM-ba.
Cél: `0` (`±2` tűréssel).

## ⚜️ Pozitív extrák

A fegyver tulajdonosának előnyös hatások.

### Belharcos fegyver

```
id: belharcos_fegyver
Táp:     +2
Állapot: aktív
Hatás: "Belharci helyzet" harci helyzetben büntetés nélkül forgatható
```

### Fegyvertörés-immunis

```
id: fegyvertores_immunis
Táp:     +1
Állapot: passzív
Hatás: Fegyvertörés manőver nem hat ellene
```

A fegyver nem törhető el és nem vágható el.

### Fegyvertörésre alkalmas

```
id: fegyvertoresre_alkalmas
Táp:     +2
Állapot: aktív
Feltétel: Manőverfókusz: Fegyvertörés fortély
Hatás:    Fegyvertörés manőver Ellenpróba: +2
```

Nagyobb / alkalmasabb törésre (nehéz, kétkezes bárd, kalapács). A bónusz csak a [Manőverfókusz: Fegyvertörés](fortelyok.harci/manoverfokusz_fegyvertores.md) fortéllyal jár, a fortély önmagában nem ad bónuszt.

### Kopja lovas rohamban

```
id: kopjas_roham
Táp:     +4
Állapot: aktív
Feltétel: Lovas roham taktika
Hatás:    SP:+10 (kopja alap Sebzéséhez)
```

Harci- és tornakopja is. A fegyver `SP` mezője ezt NEM tartalmazza.

### Különleges felkészítés

```
id: kulonleges_felkeszites
Táp:     -  (felkészítés, SUM-ba nem számít)
Állapot: Aktív
Feltétel: Mesterfegyver fortély 1.fok az adott fegyverre
        + harci iskola (KM dönti el, narratív)
Hatás:    Mesterfegyver e fegyverre adott bónuszai megduplázódnak
```

A feltételek nélkül nem jár a bónusz. Lásd még: [Harci iskola](fortelyok.szabad/harci_iskola.md) 🔁 fortély.

### Láncos: pajzs részleges megkerülése

```
id: lancos_pajzs_reszleges_megkerulese
Táp:     +4
Állapot: aktív
Feltétel: cél pajzsot használ
Hatás:    Támadó dobás TÉ bónusz a cél pajzsa szerint
            Kis Pajzs:     +2
            Közepes Pajzs: +5
            Nagy Pajzs:    +8
```

A láncos fej részben megkerüli a pajzsot. A bónusz a pajzs VÉ-jének fele, a védő VÉ-je nem változik.

- A Manőverek [Végrehajtás](066_04_manover_vegbevitele.md#️2-végrehajtás-v) és Megakasztás fázisára is érvényes, azok is támadások.
- Belharcban minden pajzs Kis Pajzsnak számít.
- Nincs bónusz, ha a pajzs eleve nem véd: [Hátulról támadás](065_03_01_pozitiv_helyzetek.md#hátulról-támadás), [Orvtámadás](065_03_01_pozitiv_helyzetek.md#orvtámadás).

### Lefegyverzésre alkalmas

```
id: lefegyverzesre_alkalmas
Táp:     +2
Állapot: aktív
Feltétel: Manőverfókusz: Lefegyverzés fortély
Hatás:    Lefegyverzés manőver Ellenpróba: +2
```

Kimondottan alkalmas lefegyverzésre (bekötő markolat, kosár, horog, lánc, villás hegy). A bónusz csak a [Manőverfókusz: Lefegyverzés](fortelyok.harci/manoverfokusz_lefegyverzes.md) fortéllyal jár, a fortély önmagában nem ad bónuszt.

### Lóhátról hatékony

```
id: lohatrol_hatekony
Táp:     +1
Állapot: aktív
Feltétel: Lovas harc helyzet
Hatás:    SP:+2
```

Lendületből, lefelé vágó íves penge - a lovas kardforgatás fegyvere: a magasság és a ló lendülete nagyobb sebet ad. Paraméterből jön (lásd [Fegyvergenerátor](068_10_fegyvergenerator.md)).

### Manőver Áttörés alkalmas

```
id: manover_attores_alkalmas
Táp:     +1
Állapot: Aktív
Feltétel: Manőverfókuszok: Kitörés fortély
Hatás: Áttörés manőver Ellenpróba: +2
```

Könnyebb vele a harcolók vonalán áttörni. A bónusz csak a [Manőverfókuszok: Kitörés](fortelyok.harci/manoverfokuszok_kitores.md) fortéllyal jár, a fortély az Áttörésre önmagában nem ad bónuszt.

### Manőver Csonkolás alkalmas

```
id: manover_csonkolas_alkalmas
Táp:     +1
Állapot: Aktív
Hatás: Csonkolás (kéz) és Csonkolás (láb) manőver Ellenpróba: +2
```

Kimondottan alkalmas csonkolásra.

### Manőver Lábkirántás könnyebb

```
id: manover_labkirantas_konnyebb
Táp:     +2
Állapot: Aktív
Hatás: Lábkirántás manőver Ellenpróba: +2
```

A fegyver alkalmas az ellenfél lábának kirántására (kampó, horog, seprésre alkalmas nyél).

### Manőver Lefegyverzés ellene nehezebb

```
id: manover_lefegyverzes_ellene_nehezebb
Táp:     +1
Állapot: passzív
Hatás:   passzív fél (akié a fegyver)
         Lefegyverzés manőver Ellenpróba: +2
```

Az ilyen fegyvert nehezebben ütik ki a kezedből.

### Manőver Lóhátról lerántás alkalmas

```
id: manover_lohatrol_lerantas_alkalmas
Táp:     +1
Állapot: Aktív
Hatás: Lóhátról lerántás manőver Ellenpróba: +2
```

A fegyver kampója vagy horga alkalmas a lovas nyeregből lerántására (pl. alabárd).

### Manőver Lovas megakasztása

```
id: manover_lovas_megakasztasa
Táp:     +1
Állapot: Aktív
Hatás: Lovas, léglovas megakasztása manőver Ellenpróba: +2
```

Kimondottan alkalmas támadó lovasok megakasztására.

### Manőver Mesterjel alkalmas

```
id: manover_mesterjel_alkalmas
Táp:     0
Állapot: Aktív
Hatás: Mesterjel manőver Ellenpróba: +2
```

Kimondottan alkalmas Mesterjel bevésésére az ellenfél ruházatába.

### Manőver Precíz támadás pontosabb

```
id: manover_preciz_tamadas_pontosabb
Táp:     +2
Állapot: aktív
Feltétel: 'pengehegy' aktor + egykezes forgatás
        + Manőverfókuszok: Szike fortély
Hatás:
  - "Precíz támadás - páncéltalan területre" manőver Ellenpróba: +2
  - "Precíz támadás - pontra" manőver Ellenpróba: +2
```

Precíziós szúróhegy. A bónusz csak a [Manőverfókuszok: Szike](fortelyok.harci/manoverfokuszok_szike.md) fortéllyal jár, a fortély a Precíz támadásokra önmagában nem ad bónuszt.

### Manőver Precíz támadás - rések között

```
id: manover_preciz_tamadas_resek_kozott
Táp:     +2
Állapot: aktív
Feltétel: -
Hatás: 100 % páncélfedésnél is használható
```

Kimondottan alkalmas a páncél résein beszúrásra, még ha az ellenfél teljes fedésben is van.

### Manőver Távoltartás alkalmas

```
id: manover_tavoltartas_alkalmas
Táp:     +1
Állapot: Aktív
Hatás: Távoltartás manőver Ellenpróba: +2
```

Kimondottan alkalmas az ellenfél távoltartására.

### Manőver Terelés alkalmas

```
id: manover_tereles_alkalmas
Táp:     +1
Állapot: Aktív
Hatás: Terelés manőver Ellenpróba: +2
```

Hosszú, tömör fegyver, amivel az ellenfél irányítható (pl. pika).

### Pajzsbénító - kisebb

```
id: pajzsbénító_kisebb
Táp:     +2
Állapot: aktív
Feltétel: cél pajzsot használ; Célzó dobás találat: pajzsot
Hatás:  Kisebb hajítófegyver
        Cél Pajzs-VÉ: -3
        Harci helyzet: Blokkolt - közepesen
        Kihúzás: 1 Akció elhasználásával
        (1. támadás utáni 'maradék' is elég,
        ha van még támadás)
```

Hajítófegyver, pajzsba dobva megakad benne és akadályozza annak használatát.

Harci helyzet: [Blokkolt - közepesen](065_03_03_negativ_helyzetek.md#blokkolt---közepesen)

Akció elvesztése: [Akció elvesztése](063_01_harci_kor.md#akció-elvesztése)

### Pajzsbénító - szálfegyver

```
id: pajzsbénító_szálfegyver
Táp:     +2
Állapot: aktív
Feltétel: cél pajzsot használ; Célzó dobás találat: pajzsot
Hatás:  Szálfegyver
        Cél Pajzs-VÉ: -5
        Harci helyzet: Blokkolt - erősen
        Kihúzás: 1 Akció elhasználásával
        (1. támadás utáni 'maradék' is elég,
        ha van még támadás)
```

Hajított szálfegyver (dárda, pilum): a pajzsba fúródva a nyele lehúzza a pajzsot, és használhatatlanná teszi.

Harci helyzet: [Blokkolt - erősen](065_03_03_negativ_helyzetek.md#blokkolt---erősen)

Akció elvesztése: [Akció elvesztése](063_01_harci_kor.md#akció-elvesztése)

### Pajzs megkerülése

```
id: pajzs_megkerulese
Táp:     +6
Állapot: aktív
Feltétel: cél pajzsot használ
Hatás:    Támadó dobás TÉ bónusz a cél pajzsa szerint
            Kis Pajzs:     +3
            Közepes Pajzs: +10
            Nagy Pajzs:    +16
```

Hajlékony fegyver a pajzs mögé csap. A bónusz a pajzs teljes VÉ-je, a védő VÉ-je nem változik. A kivételek ugyanazok, mint a [Láncos: pajzs részleges megkerülése](#láncos-pajzs-részleges-megkerülése) extránál.

### Pajzsrongáló

```
id: pajzsrongáló
Táp:     +2
Állapot: aktív
Feltétel: cél pajzsot használ; Támadó dobás k20: 11-20
Hatás: cél Pajzs-VÉ: -1 (végleg)
```

Kimondottan pajzs megrongálására alkalmas fegyver.

### Páncélszúró belharcban

```
id: pancelszuro_belharcban
Táp:     +2
Állapot: aktív
Feltétel: Belharci helyzet
Hatás:    földön fekvő ellenfélnél: célpont páncél SFÉ: 0
```

Belharcban földön lévő ellenfélnél a rések közt szúr.

### Páncéltalant jobban sebez

```
id: panceltalant_jobban_sebez
Táp:     +2
Állapot: aktív
Feltétel: cél vérttelen
Hatás:    SP:+3
```

Vérttelen célon nagyobb sebet ejt. Példa: Meneth, Béltépő.

### Távharc Aquir kézben azonnali halál

```
id: tavharc_aquir_kezben_azonnali_halal
Táp:     +6
Állapot: Aktív
Feltétel: aquir használja
Hatás:    találatkor azonnali halál;
          az Átütés is csak aquir kézben érvényes (KM)
```

A fegyver teljes ereje csak aquir kézben bontakozik ki. Példa: Aquir nyílpuska.

### Távharc Behálózás

```
id: tavharc_behalozas
Táp:     +4
Állapot: aktív
Feltétel: Célzó dobás találat
Hatás:    Harci helyzet: Blokkolt - erősen
          Szabadulás: 1 Akció elhasználásával
          (1. támadás utáni 'maradék' is elég,
          ha van még támadás)
```

A célpontra borul, és erősen akadályozza a mozgásban. Példa: Dobóháló.

Harci helyzet: [Blokkolt - erősen](065_03_03_negativ_helyzetek.md#blokkolt---erősen)

Akció elvesztése: [Akció elvesztése](063_01_harci_kor.md#akció-elvesztése)

### Távharc Értékek csak készítő kezében

```
id: tavharc_ertekek_csak_keszito_kezeben
Táp:     0
Állapot: Aktív
Feltétel: a fegyvert a készítő-birtokos használja
Hatás: az értékek csak ekkor érvényesek;
       másnak az "Elf íj - nem elf kézben" értékei
```

Az egyedi (elf) íj teljes értéke csak a készítőjének jár. Példa: Elf íj.

### Távharc Hurok

```
id: tavharc_hurok
Táp:     +2
Állapot: aktív
Feltétel: Célzó dobás találat
Hatás:    Harci helyzet: Blokkolt - közepesen
          Szabadulás: 1 Akció elhasználásával
          (1. támadás utáni 'maradék' is elég,
          ha van még támadás)
```

A célpontra szorul, és akadályozza a mozgásban. Példa: Lasszó.

Harci helyzet: [Blokkolt - közepesen](065_03_03_negativ_helyzetek.md#blokkolt---közepesen)

Akció elvesztése: [Akció elvesztése](063_01_harci_kor.md#akció-elvesztése)

### Távharc Közeli célra pontos

```
id: tavharc_kozeli_celra_pontos
Táp:     +2
Állapot: aktív
Feltétel: célpont az 1. Cellában
Hatás:    CÉ:+3
```

Közeli célpontra különösen pontos. Példa: Hajítótőr (legfeljebb `3` méterre).

Kapcsolódik: [Cella](072_01_tavharc_ve_oszto_cella.md#cella)

### Távharc Lábra tekeredik

```
id: tavharc_labra_tekeredik
Táp:     +4
Állapot: aktív
Feltétel: Célzó dobás találat
Hatás:    Harci helyzet: Földön fekve
```

A célpont lábára tekeredik és elejti. Példa: Bola.

Harci helyzet: [Földön fekve](065_03_03_negativ_helyzetek.md#földön-fekve)

### Távharc Újratöltés (Kharei)

```
id: tavharc_ujratoltes_kharei
Táp:     +4
Állapot: Aktív
Hatás: 5 lövéses tár, körönként 1 lövés;
       az 5. lövés után újratöltés: 1 kör
```

Tölténytáras nyílpuska. Példa: Kharei nyílpuska.

<br />

---

## ⚜️ Negatív extrák

A fegyver tulajdonosának hátrányos hatások (a fegyver ára, ellensúlya).

### Beakad (20%)

```
id: beakadas_kockazat_kicsi
Táp:     -2
Állapot: Aktív
Hatás: sebző találat után ~20% esély, hogy beakad és
       harc közben nem húzható ki (KM dönti el)
```

A "Beakad (40%)" enyhébb változata: vágófegyvereknél (bárdok, balták, Béltépő), amelyek ritkábban ragadnak be, és a kétkezes Szigonynál, amelyet két kézzel könnyebb kirántani.

### Beakad (40%)

```
id: beakadas_kockazat
Táp:     -4
Állapot: Aktív
Hatás: sebző találat után ~40% esély, hogy beakad és
       harc közben nem húzható ki (KM dönti el)
```

### Beszorítható (enyhén)

```
id: beszorithato_enyhen
Táp:     -2
Állapot: passzív
Feltétel: Beszorítva harci helyzet
Hatás: fegyver-járulék (alap+MF+Idea) TÉ/VÉ feleződik
       Fegyverviszony: Fegyverhátrány
```

Közepesen hosszú fegyver (hossz `5`): beszorítva csak részben forgatható.

### Beszorítható (nagyon)

```
id: beszorithato_nagyon
Táp:     -4
Állapot: passzív
Feltétel: Beszorítva harci helyzet
Hatás: fegyver-járulék (alap+MF+Idea) TÉ/VÉ: 0
       Fegyverviszony: Fegyverhátrány
```

Hosszú fegyver (hossz `7` és felette): beszorítva nem forgatható rendesen. A karakter saját harcérték-része (tulajdonságok, harcmodor, harci fortélyok) változatlan.

### Fegyvertörésre alkalmatlan

```
id: fegyvertoresre_alkalmatlan
Táp:     -1
Állapot: aktív
Hatás:   Fegyvertörés manőver nem kísérelhető meg
```

Nem alkalmas fegyvertörésre.

### Fegyvertörésre kevésbé alkalmas

```
id: fegyvertoresre_kevesbe_alkalmas
Táp:     -1
Állapot: aktív
Hatás:   Fegyvertörés manőver Ellenpróba: -2
```

Kisebb / alkalmatlanabb törésre.

### Lefegyverzésre alkalmatlan

```
id: lefegyverzesre_alkalmatlan
Táp:     -1
Állapot: aktív
Hatás:   Lefegyverzés manőver nem kísérelhető meg
```

Nem alkalmas lefegyverzésre (pl. nehéz, nem megfogható, a fegyver formája kizárja).

### Lefegyverzésre kevésbé alkalmas

```
id: lefegyverzesre_kevesbe_alkalmas
Táp:     -1
Állapot: aktív
Hatás:   Lefegyverzés manőver Ellenpróba: -2
```

Nem kimondottan alkalmas lefegyverzésre.

### Manőver Fegyvertörés ellene könnyebb (fanyél)

```
id: manover_fegyvertores_ellene_konnyebb_fanyel
Táp:     -1
Állapot: passzív
Feltétel: passzív fél; ellenfél fegyvere fém
Hatás:    passzív fél (akié a fegyver)
          Fegyvertörés manőver Ellenpróba: -2
          (könnyebb eltörni)
```

Fegyvered nyele fából készült, az ellenfél az ilyet könnyebben eltöri.

### Törékeny penge

```
id: torekeny_penge
Táp:     -1
Állapot: passzív
Feltétel: passzív fél; ellenfél fegyvere fém
Hatás:    passzív fél (akié a fegyver)
          Fegyvertörés manőver Ellenpróba: -2
          (könnyebb eltörni)
```

Fegyvered pengéje vékony, az ellenfél az ilyet könnyebben eltöri.

### Manőver Lefegyverezés ellene könnyebb

```
id: manover_lefegyverezes_ellene_konnyebb
Táp:     -1
Állapot: passzív
Feltétel: egykezes forgatás, passzív fél
Hatás:    passzív fél (akié a fegyver)
          Lefegyverzés manőver Ellenpróba: -2
```

Az ilyen fegyvert az ellenfél könnyebben kiüti a kezedből.

### Önsebzés-kockázat: közepes

```
id: onsebzes_kockazat_kozepes
Táp:     -2
Állapot: Aktív
Hatás: támadó k20 egyben esélydobás:
       Küszöb alá dobva magadat sebzed
   Mf nélkül: 1-4
   Mf 1.fok: 1
   Mf 2-3.fok: nincs
```

Az "Önsebzés-kockázat: nagy" enyhébb változata: a fej (pl. lánc) visszacsaphat, de ritkábban. Példa: Buzogány, láncos.

### Önsebzés-kockázat: nagy

```
id: onsebzes_kockazat_nagy
Táp:     -6
Állapot: Aktív
Hatás: támadó k20 egyben esélydobás:
       Küszöb alá dobva magadat sebzed
   Mf nélkül: 1-10
   Mf 1.fok: 1-2
   Mf 2-3.fok: nincs
```

Köz- és önveszélyes fegyver. Részletek: [Ostorharc fegyverek](068_06_ostorharc_fegyverek.md).

### Pikás közrefogása

```
id: pikas_kozrefogasa
Táp:     -4
Állapot: passzív
Feltétel: Közrefogás helyzet + választott támadó (KM/játékos)
Hatás:    TÉ:0, VÉ:0 az egyik (választott) támadó ellen
```

Ha pikával harcolsz és közrefognak, a fegyver az egyik támadó ellen `TÉ/VÉ:0` harcértékű.

### SFÉ dupla ellene

```
id: sfe_duplazodik
Táp:     -6
Állapot: aktív
Feltétel: cél páncélos
Hatás:    célpont páncél SFÉ: duplán számít
```

Ez a penge páncél ellen különösen rossz.

### Távharc SFÉ duplán számít ellene

```
id: tavharc_sfe_duplan
Táp:     -6
Állapot: Aktív
Feltétel: -
Hatás:    célpont páncél SFÉ: duplán számít
```

A lövedék páncél ellen kifejezetten gyenge. Példa: Dobócsillag, Parittya.

### Távharc Újratöltés (Shad0ni)

```
id: tavharc_ujratoltes_shad0ni
Táp:     -4
Állapot: Aktív
Hatás: újratöltés 1 emberrel 3 kör,
       2 emberrel 1 kör (KM)
```

Nehéz, lassan tölthető páncéltörő. Példa: Shad0ni páncéltörő.

### Zúzó fegyver ellen rosszabb

```
id: zuzo_ellen_rosszabb
Táp:     -2
Állapot: passzív
Feltétel: ellenfél fegyverének sebzésjellege Zúzó
Hatás: elszenvedett VÉ csökkenésed duplázódik
```

Fegyvered nem túl alkalmas zúzó fegyverek támadásainak hárítására.

<br />

---

## ⚜️ Semleges extrák

Előnyt és hátrányt nem egyértelműen hozó hatások.

### Puszta kéz belharcban

```
id: puszta_kez_belharcban
Táp:     +0
Állapot: aktív
Feltétel: Belharci helyzet
Hatás:    TÉ:0, VÉ:0, SP:0
```

Puszta kéz belharcban: a fegyvertelen büntetés megszűnik. Természetes fegyver fortéllyal az SP 1 marad.

### Távharc Fúvócső (kicsi) hatás

```
id: tavharc_fuvocso_kicsi_hatas
Táp:     +0
Állapot: Aktív
Hatás: k20 Sebzésdobás: 20 → 1 ÉP, egyébként 0 ÉP
       (a méreg/altató a lényeg, KM)
```

A kis fúvócső maga alig sebez - a rajta bevitt méreg vagy altató a lényeg.

<br />

---

🔗 [Fegyverek sebzése](068_01_04_fegyverek_sebzese.md) →

⚜️ [Nyitóoldal](szabalyrendszer.md#6-harcrendszer-️)
