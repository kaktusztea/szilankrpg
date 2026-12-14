## Fegyver Extrák

Egyes fegyverek egyedi, szituációs hatásokat hordoznak - ezeket **extráknak** nevezzük. A fegyvertáblák "Extrák" oszlopa hivatkozik rájuk névvel - a hatás mindig szituációs (nem a alapértékeket módosít), és csak akkor lép életbe, ha a feltétele teljesül. Az extrákat a fegyver tulajdonosára vonatkozó hatásuk szerint három csoportba soroltuk: **pozitív**, **negatív** és **semleges**.

### ❗ Megkötés

```
SUM: 0   (munka-cél)
```

Minden extrának előjeles `Súly` értéke van, attól függően, hogy pozitív, vagy negatív hatást hordoz.

```
±1  kis hatás, vagy ritka / választott helyzet
±2  érdemi hatás
±3  nagy, a harcot eldöntő hatás
```

**SUM** = egy fegyver egyedi extráinak súly-összege. A paraméterből jövő extrák (lásd [Fegyvergenerátor](068_10_fegyvergenerator.md)) nem számítanak bele: azokat a paraméter-sor már kiegyenlíti.
Cél: `0` (`±1` tűréssel).

## ⚜️ Pozitív extrák

A fegyver tulajdonosának előnyös hatások.

### Belharcos fegyver

```
id: belharcos_fegyver
Súly:     +2
Állapot: aktív
Hatás: "Belharci helyzet" harci helyzetben büntetés nélkül forgatható
```

### Fegyvertörés-immunis

```
id: fegyvertores_immunis
Súly:     +1  (paraméterből, SUM-ba nem számít)
Állapot: passzív
Hatás: Fegyvertörés manőver nem hat ellene
```

Hajlékony (nem merev) fegyver.

### Kopja lovas rohamban

```
id: kopjas_roham
Súly:     +3
Állapot: aktív
Feltétel: Lovas roham taktika
Hatás:    SP:+10 (kopja alap Sebzéséhez)
```

Harci- és tornakopja is. A táblák `SP` mezője ezt NEM tartalmazza.

### Különleges felkészítés

```
id: kulonleges_felkeszites
Súly:     -  (felkészítés, SUM-ba nem számít)
Állapot: Aktív
Feltétel: Mesterfegyver fortély 1.fok az adott fegyverre
        + harci iskola (KM dönti el, narratív)
Hatás:    Mesterfegyver e fegyverre adott bónuszai megduplázódnak
```

A feltételek nélkül nem jár a bónusz. Lásd még: [Harci iskola](fortelyok.szabad/harci_iskola.md) 🔁 fortély.

### Láncos: pajzs VÉ felezés

```
id: lancos_pajzs_ve_felezes
Súly:     +2  (paraméterből, SUM-ba nem számít)
Állapot: aktív
Feltétel: cél pajzsot használ
Hatás: pajzs adta VÉ feleződik
```

A láncos fej megkerüli a pajzsot.

### Lóhátról hatékony

```
id: lohatrol_hatekony
Súly:     +2  (paraméterből, SUM-ba nem számít)
Állapot: aktív
Feltétel: Lovas harc helyzet
Hatás:    ⭕ TÉ:+2 (hangolandó)
```

Lendületből, lefelé vágó íves penge - a lovas kardforgatás fegyvere. Paraméterből jön (lásd [Fegyvergenerátor](068_10_fegyvergenerator.md)).

### Manőver Áttörés alkalmas

```
id: manover_attores_alkalmas
Súly:     +1  (paraméterből, SUM-ba nem számít)
Állapot: Aktív
Hatás: Áttörés manőver Ellenpróba: +2
```

Könnyebb vele a harcolók vonalán áttörni.

### Manőver Csonkolás alkalmas

```
id: manover_csonkolas_alkalmas
Súly:     +1  (paraméterből, SUM-ba nem számít)
Állapot: Aktív
Hatás: Csonkolás (kéz) és Csonkolás (láb) manőver Ellenpróba: +2
```

Kimondottan alkalmas csonkolásra.

### Manőver Lábkirántás könnyebb (kampós véggel)

```
id: manover_labkirantas_konnyebb_kampos_veggel
Súly:     +1  (paraméterből, SUM-ba nem számít)
Állapot: Aktív
Feltétel: 'kampós' aktor + azzal az aktorral támadsz
Hatás: Lábkirántás manőver Ellenpróba: +2
```

A fegyver kampós vége (pl. glaive-szerű penge).

### Manőver Lefegyverzés ellene nehezebb

```
id: manover_lefegyverzes_ellene_nehezebb
Súly:     +1
Állapot: passzív
Hatás:   passzív fél (akié a fegyver)
         Lefegyverzés manőver Ellenpróba: +2
```

Az ilyen fegyvert nehezebben ütik ki a kezedből.

### Manőver Lovas megakasztása

```
id: manover_lovas_megakasztasa
Súly:     +1  (paraméterből, SUM-ba nem számít)
Állapot: Aktív
Hatás: Lovas megakasztása manőver Ellenpróba: +2
```

Kimondottan alkalmas támadó lovasok megakasztására.

### Manőver Mesterjel alkalmas

```
id: manover_mesterjel_alkalmas
Súly:     +1  (paraméterből, SUM-ba nem számít)
Állapot: Aktív
Hatás: Mesterjel manőver Ellenpróba: +2
```

Kimondottan alkalmas Mesterjel bevésésére az ellenfél ruházatába.

### Manőver Precíz támadás pontosabb

```
id: manover_preciz_tamadas_pontosabb
Súly:     +1  (paraméterből, SUM-ba nem számít)
Állapot: aktív
Feltétel: 'pengehegy' aktor + egykezes forgatás
Hatás:
  - "Precíz támadás - páncéltalan területre" manőver Ellenpróba: +2
  - "Precíz támadás - pontra" manőver Ellenpróba: +2
```

Precíziós szúróhegy.

### Manőver Precíz támadás - rések között

```
id: manover_preciz_tamadas_resek_kozott
Súly:     +2
Állapot: aktív
Feltétel: -
Hatás: 100 % páncélfedésnél is használható
```

Kimondottan alkalmas a páncél résein beszúrásra, még ha az ellenfél teljes fedésben is van.

### Manőver Távoltartás alkalmas

```
id: manover_tavoltartas_alkalmas
Súly:     +1  (paraméterből, SUM-ba nem számít)
Állapot: Aktív
Hatás: Távoltartás manőver Ellenpróba: +2
```

Kimondottan alkalmas az ellenfél távoltartására.

### Pajzs megkerülése

```
id: pajzs_megkerulese
Súly:     +3  (paraméterből, SUM-ba nem számít)
Állapot: aktív
Feltétel: cél pajzsot használ
Hatás: pajzs adta VÉ NEM számít ellene
       (teljes megkerülés)
```

Hajlékony fegyver a pajzs mögé csap.

### Pajzsbénító - kisebb

```
id: pajzsbénító_kisebb
Súly:     +2
Állapot: aktív
Feltétel: cél pajzsot használ; Célzó dobás találat: pajzsot
Hatás:  Kisebb hajítófegyver
             Cél Pajzs-VÉ: -3 (kihúzásig)
             Harci helyzet: Blokkolt - közepesen
```

Hajítófegyver, pajzsba dobva megakad benne és akadályozza annak használatát.

Harci helyzet: [Blokkolt - közepesen](065_03_03_negativ_helyzetek.md#blokkolt---közepesen), [Blokkolt - erősen](065_03_03_negativ_helyzetek.md#blokkolt---erősen)

### Pajzsbénító - szálfegyver

```
id: pajzsbénító_szálfegyver
Súly:     +2
Állapot: aktív
Feltétel: cél pajzsot használ; Célzó dobás találat: pajzsot
Hatás:  Szálfegyver
             Cél Pajzs-VÉ: -5 (kihúzásig)
             Harci helyzet: Blokkolt - erősen
```

Hajítófegyver, pajzsba dobva megakad benne és akadályozza annak használatát.

Harci helyzet: [Blokkolt - közepesen](065_03_03_negativ_helyzetek.md#blokkolt---közepesen), [Blokkolt - erősen](065_03_03_negativ_helyzetek.md#blokkolt---erősen)

### Pajzsrongáló

```
id: pajzsrongáló
Súly:     +1  (paraméterből, SUM-ba nem számít)
Állapot: aktív
Feltétel: cél pajzsot használ; Támadó dobás k20: 11-20
Hatás: cél Pajzs-VÉ: -1 (végleg)
```

Kimondottan pajzs megrongálására alkalmas fegyver.

### Páncélszúró belharcban

```
id: pancelszuro_belharcban
Súly:     +1
Állapot: aktív
Feltétel: Belharci helyzet
Hatás:    földön fekvő ellenfélnél: célpont páncél SFÉ: 0
```

Belharcban földön lévő ellenfélnél a rések közt szúr.

### Páncéltalant jobban sebez

```
id: panceltalant_jobban_sebez
Súly:     +2
Állapot: aktív
Feltétel: cél vérttelen
Hatás:    SP:+3
```

Vérttelen célon nagyobb sebet ejt. Példa: Meneth, Béltépő.

### Távharc Aquir kézben azonnali halál

```
id: tavharc_aquir_kezben_azonnali_halal
Súly:     +3
Állapot: Aktív
Feltétel: aquir használja
Hatás:    találatkor azonnali halál;
          az Átütés is csak aquir kézben érvényes (KM)
```

A fegyver teljes ereje csak aquir kézben bontakozik ki. Példa: Aquir nyílpuska.

### Távharc Értékek csak készítő kezében

```
id: tavharc_ertekek_csak_keszito_kezeben
Súly:     +1
Állapot: Aktív
Feltétel: a fegyvert a készítő-birtokos használja
Hatás: az értékek csak ekkor érvényesek;
       másnak az "Elf íj - nem elf kézben" értékei
```

Az egyedi (elf) íj teljes értéke csak a készítőjének jár. Példa: Elf íj.

### Távharc Közeli lövés automatikus bónusz

```
id: tavharc_kozeli_loves_automatikus_bonusz
Súly:     +2
Állapot: Aktív
Feltétel: célpont az 1. Cellában
Hatás:    automatikus Közeli lövés fortély CÉ:+10
```

Közeli célra a fegyver automatikusan megkapja a Közeli lövés fortély bónuszát. Példa: Hajítótőr.

### Távharc Újratöltés (Kharei)

```
id: tavharc_ujratoltes_kharei
Súly:     +2
Állapot: Aktív
Hatás: míg a tár ki nem fogy, sebesség-büntetés
       nélkül lő; utána újratöltés 1 kör (KM)
```

Tölténytáras nyílpuska. Példa: Kharei nyílpuska.

<br />

---

## ⚜️ Negatív extrák

A fegyver tulajdonosának hátrányos hatások (a fegyver ára, ellensúlya).

### Beakad (~50%)

```
id: beakadas_kockazat
Súly:     -2
Állapot: Aktív
Hatás: sebző találat után ~50% esély, hogy beakad és
       harc közben nem húzható ki (KM dönti el)
```

### Beszorítható (enyhén)

```
id: beszorithato_enyhen
Súly:     -1  (paraméterből, SUM-ba nem számít)
Állapot: passzív
Feltétel: Beszorítva harci helyzet
Hatás: fegyver-járulék (alap+MF+Idea) TÉ/VÉ feleződik
       Fegyverviszony: Fegyverhátrány
```

Közepesen hosszú fegyver (hossz `5`): beszorítva csak részben forgatható.

### Beszorítható (nagyon)

```
id: beszorithato_nagyon
Súly:     -2  (paraméterből, SUM-ba nem számít)
Állapot: passzív
Feltétel: Beszorítva harci helyzet
Hatás: fegyver-járulék (alap+MF+Idea) TÉ/VÉ: 0
       Fegyverviszony: Fegyverhátrány
```

Hosszú fegyver (hossz `7` és felette): beszorítva nem forgatható rendesen. A karakter saját harcérték-része (tulajdonságok, harcmodor, harci fortélyok) változatlan.

### Manőver Fegyvertörés ellene könnyebb (fanyél)

```
id: manover_fegyvertores_ellene_konnyebb_fanyel
Súly:     -1  (paraméterből, SUM-ba nem számít)
Állapot: passzív
Feltétel: passzív fél; ellenfél fegyvere fém
Hatás:    passzív fél (akié a fegyver)
          Fegyvertörés manőver Ellenpróba: -2
          (könnyebb eltörni)
```

Fegyvered nyele fából készült, az ellenfél az ilyet könnyebben eltöri.

### Manőver Lefegyverezés ellene könnyebb

```
id: manover_lefegyverezes_ellene_konnyebb
Súly:     -1
Állapot: passzív
Feltétel: egykezes forgatás, passzív fél
Hatás:    passzív fél (akié a fegyver)
          Lefegyverzés manőver Ellenpróba: -2
```

Az ilyen fegyvert az ellenfél könnyebben kiüti a kezedből.

### Önsebzés-kockázat

```
id: onsebzes_kockazat
Súly:     -3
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
Súly:     -2  (paraméterből, SUM-ba nem számít)
Állapot: passzív
Feltétel: Közrefogás helyzet + választott támadó (KM/játékos)
Hatás:    TÉ:0, VÉ:0 az egyik (választott) támadó ellen
```

Ha pikával harcolsz és közrefognak, a fegyver az egyik támadó ellen `TÉ/VÉ:0` harcértékű.

### Pocsék védekező (páncélos ellen)

```
id: pocsek_vedekezo_pancelos_ellen
Súly:     -2
Állapot: passzív
Feltétel: cél páncélos
Hatás:    VÉ:0
```

Páncélos ellenfél ellen a hárítási hátrány kiütközik.

### SFÉ dupla ellene

```
id: sfe_duplazodik
Súly:     -3
Állapot: aktív
Feltétel: cél páncélos
Hatás:    célpont páncél SFÉ: duplán számít
```

Ez a penge páncél ellen különösen rossz.

### Távharc SFÉ duplán számít ellene

```
id: tavharc_sfe_duplan
Súly:     -3
Állapot: Aktív
Feltétel: -
Hatás:    célpont páncél SFÉ: duplán számít
```

A lövedék páncél ellen kifejezetten gyenge. Példa: Dobócsillag, Parittya.

### Távharc Újratöltés (Shad0ni)

```
id: tavharc_ujratoltes_shad0ni
Súly:     -2
Állapot: Aktív
Hatás: újratöltés 1 emberrel 3 kör,
       2 emberrel 1 kör (KM)
```

Nehéz, lassan tölthető páncéltörő. Példa: Shad0ni páncéltörő.

### Zúzó fegyver ellen rosszabb

```
id: zuzo_ellen_rosszabb
Súly:     -2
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
Súly:     +0
Állapot: aktív
Feltétel: Belharci helyzet
Hatás:    TÉ:0, VÉ:0, SP:0
```

Puszta kéz belharcban: a fegyvertelen büntetés megszűnik. Természetes fegyver fortéllyal az SP 1 marad.

### Távharc Fúvócső (kicsi) hatás

```
id: tavharc_fuvocso_kicsi_hatas
Súly:     +0
Állapot: Aktív
Hatás: k20 Sebzésdobás: 20 → 1 ÉP, egyébként 0 ÉP
       (a méreg/altató a lényeg, KM)
```

A kis fúvócső maga alig sebez - a rajta bevitt méreg vagy altató a lényeg.

<br />

---

🔗 [Fegyverek sebzése](068_01_04_fegyverek_sebzese.md) →

⚜️ [Nyitóoldal](szabalyrendszer.md#6-harcrendszer-️)
