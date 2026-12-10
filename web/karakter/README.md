# Szilánk Karakter webapp

Webes karakteralkotó és harckezelő alkalmazás a Szilánk RPG szabályrendszerhez. Mobilra és Desktopra is optimalizált.

Kliens mód kizárólag, tehát nincs szerver komponens, könnyen hosztolható egyénileg is például github.io alá.

---
## Módok

Az app két módban használható (fejléc jobb oldalán a **Szerk** / **Játék** gombbal váltható):

- **Szerkesztő mód** (csavarkulcs ikon, „Szerk"): karakter létrehozás és módosítás - minden mező szerkeszthető
- **Játék mód** (kontroller ikon, „Játék"): játék közben - csak a harc- és session-kezelés aktív, a karakter adatai írásvédettek

> Az app ikonjai egységes SVG ikonkészletből jönnek (a korábbi emojik helyett). A leírásban az ikonokat nevükkel jelöljük.

---
## Fejléc

A fejléc bal oldalán a **Szilánk pont** (keretes szám, kristályokkal) látható, jobb oldalán a gombok:

| Gomb | Funkció |
| ---- | ------- |
| Visszavonás nyíl | Visszavonás (undo) - a szám a visszavonható lépéseket mutatja |
| Ceruza | Felszerelés, Akadály, Verziók, Napló, Jegyzetek ablak (piros jelző pötty a sarkában, ha a Felszerelés túlterhelt vagy van Akadály-állapot) |
| Ember | Karakterek (karaktertár, mentés/betöltés) |
| Szerk / Játék | Szerkesztő ⇄ Játék mód váltás |

---
## Fülek

Az alsó tab-sorral navigálhatsz (swipe gesztussal is), balról jobbra:

| Ikon | Fül                          | Rövid leírás                                             |
| ---- | ---------------------------- | -------------------------------------------------------- |
| sárga kör | Hátterek                | Faj, Leíró és Karma hátterek választása (szövegfelhő)    |
| lila kör  | Fortélyok               | Fortélyok felvétele, fok állítás, követelmény-ellenőrzés |
| kék kör   | Tulajdonságok + Képzettségek | 8 tulajdonság + képzettségek csoportos listája      |
| csillogás | Misztikus               | Tradíció, Arkánumok, Faj misztérium, Misztikus fortélyok |
| pajzs     | Harcértékek             | HM/CM, fegyverek, páncél, pajzs beállítása               |
| íj        | Távharc                 | Távfegyverek, CÉ kalkulátor, célpont VÉ szorzók, Lövéskitérés |
| kard      | Harc                    | Teljes harcértékek, KÉ/TÉ dobás, VÉ csökkenés, ÉP/sebesülés, MP, Manőver |
| pulzusvonal | Aktív                 | Fegyverfogás, Fegyverviszony, taktikák, helyzetek, státuszok |

---
## Főbb funkciók

### Karakteralkotás (Szerkesztő mód)

- **Tulajdonságok**: koppintással popup-ból állíthatók (-5..+7), faj-korlátok ellenőrzésével
- **Képzettségek**: csoportokba rendezve, szint popup-pal (1-15), TSz limit jelzéssel
- **Fortélyok**: fok pöttyök (●/○), követelmény-ellenőrzés (piros jelzés nem teljesüléskor - a követelmény lehet tulajdonság, képzettség vagy másik fortély megléte is), többszörös fortélyok kezelése, egyedi Szabad fortély felvétele (saját név + kiterjesztés választás)
- **Fegyverek**: példányonként Mesterfegyver fok, Idea, Anyag beállítás; a fegyver chipen a számított **Ár** is megjelenik (ár-alap × anyag × Idea szorzók). Az új fegyver választóban (a „+" chip) fegyverenként a felvétel utáni harcértékek is látszanak (közelharcban TÉ/VÉ/SP, távharcban CÉ/Támadás/SP).
- **Páncél**: struktúra, fémalapanyag, kidolgozottság, sisak, végtag, méret - SFÉ és MGT automatikus számítás
- **KP sáv**: a tab-bar felett folyamatosan mutatja a maradék KP-t és a primer keretet
- **Regeneráció (élőholt, szörny)**: a Harc fülön az ÉP táblázat alatti, lenyitható szekcióban állítható: „VÉ kör elején: Teljes / Nem" és „ÉP / kör" érték. Beállítva a Harc fülön megjelenik a **Kör eleje** gomb, ami egy koppintással alkalmazza a kör eleji regenerációt (VÉ csökkenés nullázása, sebek gyógyítása).
- **Szöveges mezők** (név, becenév stb.): nincs OK / Mégse gomb, a beírt érték azonnal mentődik. Karakter duplikálása után automatikusan megnyílik a név szerkesztő.

### Harckezelés (Játék mód)

- **Aktív fül**: fegyverfogás (Egyfegyveres / Fegyver+pajzs / Fegyver+hárító / Kétkezes), Fegyverviszony, taktikák kombó-szabályokkal, harci helyzetek, státuszok - minden választás azonnal hat a Harc fülre
- **Harc fül**: fegyverenkénti TÉ/VÉ/SP/Támadás tábla, KÉ, TÉ, SFÉ, VÉ csökkenés boxok, MA/MP sáv és Manőver gomb, harcérték részletek bontás (TÉ/VÉ/SP összetevők: fegyver alap, MF, taktika, fortély, páncél stb.). Mobilon Játék módban a fegyver blokk alapból egy összefoglaló sorba csukódik (koppintásra kinyílik).
  - **Kezdeményezés dobás**: a KÉ boxra koppintva nyílik (a lebegő kocka menüből is). Első fázis: képlet `KÉ + k20`, **Harci helyzet** és **+ Bónusz** kapszula, Előny/Hátrány léptető a forrásaival (státuszok, pl. Fegyverrántás fortély + helyzet), a helyzetek KÉ-dobásra vonatkozó megjegyzései ⚠ sorban. Második fázis: nagy eredményszám, lenyíló bontással, ⟲ újradobás. Kézi kockabevitel szándékosan nincs. Ha egy státusz „Automatikus kudarc: KÉ dobás" hatású, az ablak ezt jelzi (utolsónak cselekedhetsz), **Felülbírál** gombbal mégis dobható. Az utolsó 3 dobás a KÉ boxban látszik (legújabb jobbra).
  - **Támadó dobás**: a fejléc TÉ boxra vagy a fegyvertábla TÉ cellájára koppintva - első fázisban képlet (`TÉ + k20`), **Taktika** / **Harci helyzet** / **+ Bónusz** kapszulák (a dobás előtt fülváltás nélkül módosíthatod az aktív taktikát/helyzetet, ill. kézi eseti módosítót üthetsz be), Előny/Hátrány léptető a forráslistával; második fázisban `TÉ + k20` eredmény lenyíló bontással, majd **Talált** / **Nem talált** gomb. Ha a k20 ≥ 16 → Előny+1, k20 = 20 → Előny+2 jelzés a sebzésre; k20 = 1 → narratív hátrány (kritikus kudarc) jelzés. Ha a fegyver Erő-követelményét (nehéz: Erő 2, súlyos: Erő 3) nem éred el, Hátrány jelenik meg a dobáson. Manuális dobás is lehetséges („kézi" link). Ha az aktív taktika nem tehet támadó dobást (pl. tisztán védekező), vagy egy státusz Harcképtelenné tesz, az ablak ezt jelzi (**Felülbírál** gombbal a KM mégis engedheti).
  - **Sebzésdobás**: a „Talált" után - képlet `SP + k20`, alatta jelleg, Átütés és bónusz; Előny/Hátrány léptető (forrás: a Támadó dobás k20-a, másodlagos sebzéstípus, sebzés-hatások), **Bónusz** kapszula (automatikus + kézi SP bónusz, koppintásra bontás), újradobás. Közelharci találatnál a Sebzés ablak a fix `VÉ −3` csökkenést is kiírja (a Célzó dobás sebzésénél is).
    - **Ellenfél páncélja**: kötelező, egysoros választó (csupasz / puha / bőr / lánc / lemez) - a sebzésjelleg (szúró/vágó/zúzó) és a páncél alapján módosítja az SP-t. Amíg nincs páncél választva, a dobás nem indítható. A címke melletti mancs ikonnal bestiákhoz súgó nyílik („Bestia bőre / irhája", osztályonként példákkal).
    - Ha a fegyver az adott móddal nem sebez (pl. bola, háló, lasszó), „Ez a fegyver nem sebez" jelzés jelenik meg.
  - **SFÉ infó**: az SFÉ boxra koppintva részletes páncél infó popup nyílik (páncél név, struktúra, alapanyag, SFÉ bontás, lefedettség %, MGT bontás).
  - **VÉ csökkentés**: a VÉ boxban a `-3 -2 -1` gombokkal csökkentheted a védőértéket (támadásonként), `+1` gombbal visszaadhatsz egyet. A rövid időn belüli, azonos irányú változások egy bejegyzésbe olvadnak. A label/érték koppintással a csökkentések története látszik, alján a **Visszaállítás** gombbal nullázható. Ha aktív taktika szorzót ad a VÉ-csökkentésre (pl. Roham / Öngyilkos roham ×2), a VÉ-csökkentés ablakban megjelenik a szorzó és a forrás-taktika; a Fegyverviszony is itt választható.
  - **MA / MP sáv**: `MA X · MP Y/Z`. Az MA-ra koppintva a Manőver Alap képlete látszik, az MP-re koppintva rácsos választóval állíthatod az aktuális manőver pontot.
  - **Manőver végrehajtása** (Manőver gomb a Harc fülön, vagy a kocka menüből): először mód választó (Aktív = én hajtom végre / Passzív = ellenem hajtják végre), majd manőver választás (kategóriánként színes csoportokban). A dobás ablak lépései:
    - **Manőver Pont**: első lépésben, előre kell eldönteni, mennyi MP-t költesz (aktív max 4, passzív max 2, legfeljebb a maradék MP). Az MP csak akkor vonódik le, ha a manőver végigér; bezárt ablaknál megmarad.
    - **Követelmények** (0. lépés, aktív mód): a manőver követelményei egymás alatt (Normál / Erős), a gépi követelményeknél (képzettség, fortély, harci helyzet) automatikus ✓ / ✗. Ha minden teljesül, automatikusan továbblép. Normál hiány → az Ellenpróba `k10 (Hátrány-2)`, Erős hiány → a manőver nem kísérelhető meg. A hiányzó Erős harci helyzet-követelményű manőverek a választóban szürkék.
    - **Fázisok** (M/V/E) egymás után; a gombok felirata és színe a konkrét dobást írja le az alkalmazó szemszögéből (aktívban zöld = nekem jó). A Végrehajtásnál TÉ chip + `k20` dobósor (Előny/Hátrány, **+ Bónusz**), az Ellenpróbánál `k10` dobósor és **Helyzet** kapszula (helyzetfüggő módosítók: pl. Erő-különbség, fegyverhossz, pajzs, körülmények; zöld = könnyít, piros = nehezít, „letilt" = az adott helyzetben nem kísérelhető meg).
    - **Ellenem** (passzív, ritka eset): Alap / Meglepetés (nincs Megakasztás) / Orvtámadás (csak Ellenpróba).
    - **Végeredmény**: Sikeres / Sikertelen sáv a manőver hatásaival. Ha a sikeres manőver harci helyzetet tesz fel vagy vesz le (pl. Belharc), egy gombbal beállítható. Ha egy aktív helyzet / státusz a manőver után lekerül (pl. Orvtámadás), villogó „Lekerül: ..." gomb jelenik meg (ugyanez a Harc fülön egy támadás után).
    - Ha a manőver ablakon kívülre koppintasz dobás közben, az app rákérdez a bezárásra. Harcképtelen státusznál az aktív manőver nem indul (Felülbírál lehetséges).
  - **Fegyverviszony** (Aktív fül): Fegyverhátrány / Fegyverazonosság / Fegyverelőny. Ha a Beszorítva helyzet aktív és a fegyvered beszorítható, a Fegyverviszony automatikusan Fegyverhátrányra áll (villogó infó ikonnal az érintett extrák leírásához); ez kézzel felülírható.
  - **Harci akrobatika ki/be** (Aktív fül): session kapcsoló (Igen/Nem) - letiltva ha hiányzik a fortély, nem megfelelő a páncél (struktúra vagy túl magas MGT), vagy kevés az Akrobatika képzettség szint (koppintásra megjelenik a hiányzó feltétel)
  - **Páncél viselve ki/be** (Aktív fül): session kapcsoló (Igen/Nem) - viseled-e épp a páncélt (hat az SFÉ-re, MGT-re és a Harci akrobatika elérhetőségére)
- **ÉP táblázat / Sebesülés**: S1-S4 rubrikák, TÉ levonás automatika (Fájdalomtűrés szerint enyhítve)
  - **Seb**: típus (S/V/Z/FP) + érték választás (1-15, bővíthető ▾ nagyobb értékekre)
  - **Gyógy**: ÉP vagy FP + érték választás (csak a meglévő sebekre)
  - **Sebek törlése** (reset ikon): megerősítés után minden rubrika kiürül (visszavonható)
  - **Kör eleje**: csak beállított Regeneráció esetén (l. Karakteralkotás)
- **Távharc**: CÉ + célpont VÉ kalkulátor szorzó-pickerekkel (mozgás, méret, szél stb.). A távfegyver kártyákon `CÉ · Támadás · SP` látszik. Mobilon a szorzó boxok 1 oszlopban, desktopon 2 oszlopban.
  - **Hajítható fegyverek (alkalmatlan)**: a közelharci fegyvereid, a pajzs és egy „Alkalmi tárgy" is hajítható (CÉ 0); fortély nélkül Hátránnyal. A hajítás-helyzetet nem kell kézzel bekapcsolni.
  - **Célzó dobás**: a CÉ/VÉ box-ra koppintva - első fázisban képlet (`CÉ + k20 vs VÉ`), Előny/Hátrány léptető és forrásai (harci helyzetek, taktikák, státuszok, fortélyok), **Taktika** / **Harci helyzet** / **+ Bónusz** kapszulák (csak a távharci taktikák / helyzetek); második fázisban az eredmény a kiszámolt VÉ-vel összevetve → Találat / Nem talált. Találat után Sebzés dobás indítható (ugyanaz az ablak, mint közelharcban, kötelező **Ellenfél páncélja** választóval). Manuális dobás is lehetséges.
  - **Lövéskitérés**: védekező eszköz, mindig látszik (felvett távfegyver sem kell). Válaszd ki a bejövő fegyver kategóriáját (Tárgy / Korl. / Dobó / Íj / Nyílp.), majd a távolság-sávot: soronként látszik a célszám és a kitérés esélye (%). A „Kitérés · N%" gombbal `Akrobatika+Gyorsaság + k10` dobás a célszám ellen → siker (kitértél) / sikertelen (a lövész jöhet). 0%-nál „Lehetetlen", 100%-nál „Biztos kitérés".

### Aktív fül

A sorok bal szélén vékony színes csík jelzi a kategóriát (taktika kék, helyzet türkiz, státusz lazac, fortély lila); a hatások soronként, külön sorban jelennek meg.

- **Fortélyok és Alapesetek** (egy címsorral nyitható / csukható, alapból becsukva):
  - **Fortély bónuszok**: harci fortélyok emlékeztetői (lila szín)
  - **Alapesetek**: fortélyok 0. fokának büntetései, ha nem rendelkezel a fortéllyal (pl. Lovas harc nélkül: TÉ/VÉ: -9)
- **Taktikák**: módosítók zöld ✔ jellel (beszámított jelzés). Skálázható taktikák extra fokjai kék pöttyel (●) jelölve, ha a Harcmodor szinted eléri a küszöböt. Taktikához kapcsolódó fortély bónuszok a chip alatt megjelennek. Ha egy státusz kötelező taktikát ír elő (pl. Félelem, Indulat), az a taktika automatikusan bekapcsol és zárolt (lakat, „Kötelező: <státusz>").
- **Harci helyzetek**: infó szöveg + kapcsolódó fortély bónuszok. A választó legfelül a Fegyverviszony csoporttal, alatta Pozitív / Semleges / Negatív / Távharci csoportokkal. Egymást kizáró helyzetek automatikusan kicserélődnek; egyes helyzetek letiltanak fegyverfogást vagy taktikát. Az egyszeri helyzetek (pl. Orvtámadás) egy támadás / manőver után „Lekerül" gombbal levehetők.
- **Státuszok**: fokozatonkénti hatások (Előny/Hátrány, letilt, szorzó, kötelező taktika stb.), soronként részletezve. A státuszok kombinálhatók; a tiltások (pl. Harcképtelen, KÉ automatikus kudarc) a harci dobásokon is érvényesülnek. Egyes státuszok automatikusak: a **Sérült** az ÉP-rubrikákból, a **Fizikai** az Akadályból számolódik (a kézzel felvett fokot nem írják felül tartósan). Végtag-státuszok (pl. Kéz / Láb használhatatlan) a fegyverfogást is korlátozzák.
- **Narratív Előny/Hátrányok**: a „+ Új" gombbal a KM által adott szöveges Előny/Hátrány vehető fel.

---
## Felszerelés, Akadály, Verziók, Napló, Jegyzetek (ceruza)

A fejléc ceruza gombjával nyíló ablak öt részből áll:

- **Felszerelés**: a cipelt tárgyak keretét kezeli. Fent a keret-kijelzés pöttyökkel (Max / Aktuális - a túlcsordulás piros pöttyel). A táblázat automatikusan tartalmazza a felvett fegyvereket, a pajzsot és a páncélt (ezek a saját adataikból számolódnak, „nincs" ↔ visel állapot kapcsolható), alattuk szabadon felvehető kézi tárgyak (név + méret). A pajzs/páncél „visel" állapota ugyanaz az igazságforrás, mint a Harc fül „Páncél viselve" kapcsolója és a Fegyver+pajzs fegyverfogás. A keret túllépése Hátrányt ad a Fizikai próbákra (§15/§33.1).
- **Akadály**: a hosszútávú viselet / barangolás okozta akadályozás (fém páncél, közepes/nagy pajzs). A fejlécben piros pöttyök jelzik az Akadály-állapotot (1 vagy 2). Informatív panel: megmutatja, melyik felszerelés (páncél / pajzs) okozza és milyen hatással (Fizikai státusz + csökkent napi táv). Forrásonként állítható a „viselve / külső tárolóban / nincs nálad" állapot (csak a viselt számít), ez ugyanaz az igazságforrás, mint a Felszerelés panelé. Nem additív: mindig a legnagyobb forrás számít. Az „Úton vagy: igen/nem" kapcsoló (alapból igen) dönti el, hogy az Akadály hat-e; amíg hat, a „Fizikai" státusz automatikusan legalább az Akadály fokán áll.
- **Karakter verziók**: kiemelt pillanatképek (checkpoint) a karakterről. Bármikor létrehozhatsz egyet, megtekintheted vagy visszaállhatsz rá. Visszaállításnál választhatsz: az utána lévő verziók törlése, vagy új verzióként hozzáfűzés. Napló bejegyzés írásakor opcionálisan automatikusan is készül verzió.
- **Napló**: játék session bejegyzések (dátum, KM, kaland neve, események). Összecsukható lista, szerkeszthető.
- **Jegyzetek**: szabad szöveges jegyzetmező (mindig nyitva).

## Előtörténet

A Tulajdonságok fül fejlécében az Előtörténet (tekercs ikon) gombbal nyíló ablak a karakter biográfiai adatait fogja össze: Becenév, Név, Kor, Vallás, Származás helye, Szociális érzék, Külső, és egy hosszú Előtörténet szövegmező (max 5000 karakter). Mellette egy **JK / NJK chip** is van, amivel a karakter Játékos ⇄ Nem Játékos Karakterré váltható (az NJK-k a Karakterek listában külön csoportba kerülnek, és megjelenik számukra az NJK switcher sáv).

---
## Rejtett funkciók

### Karakter megosztás és QR kód
A Karakterek ablakban (ember ikon) a slot sorában Mentés (floppy ikon) → megnyíló popup-ból érhető el:
- **URL link**: egyetlen URL-be tömöríti a karaktert és vágólapra másolja. Az URL megnyitásakor az app automatikusan importálja.
- **QR kód**: PNG képet generál a karakter URL-jéből, a karakter nevével a kód alatt. A kép letölthető vagy megosztható. Import: Importálás → „QR kód képfájlból" vagy „Vágólapról" (beillesztett QR kép) - az app beolvassa és importálja a karaktert.

### VÉ csökkenés történet

A Harc fülön a **VÉ** label-re, értékre vagy a csökkenés-jelzőre koppintva megjelenik a VÉ változások története (pl. "-3; -2; +1"), alján a **Visszaállítás** gombbal (nullázás). Mellé koppintás bezárja.

### Képzettség info panel (Játék mód)

A Tulajdonságok+Képzettségek, Harcértékek és Misztikus füleken játék módban a képzettség sorra koppintva kinyílik egy info panel: Próba, Domináns tulajdonságok, Kiterjesztő fortélyok, kapcsolódó Szituáció linkek, valamint 🔗 szabály link + kocka (Képzettségpróba dobás) gomb. A kiterjesztő fortélyok két sorban (Kiterjeszti Normál / Kiterjeszti Erős), szín-jelzéssel: zöld = a fortély megvan, sárga = hiányzó Normál kiterjesztés (a próba -3 módosítóval még dobható), piros = hiányzó Erős kiterjesztés (a próba nem dobható). Ha egy kiterjesztő fortély neve aláhúzott, rákoppintva felugrik a kapcsolat leírása (hogyan terjeszti ki az adott képzettséget).

### Lebegő kocka menü / próba-hub (Játék mód)

Játék módban a képernyő sarkában megjelenik egy lebegő **kocka** gomb, amivel bárhonnan (bármelyik fülről) indítható próba vagy harci dobás anélkül, hogy a megfelelő fülre/boxra kellene navigálni:

- **Tulajdonságpróba** / **Képzettségpróba** / képzetlen próba indítása (ugyanaz a dobás-ablak, mint a füleken). NJK-nál a felvett képzettségeken túl minden dobható képzettség megjelenik (a fel nem vettek halványan, szaggatott kerettel - képzetlen próbaként dobhatók).
- **Manőver** / **KÉ** / **TÉ** (Támadó dobás) - a hub a Harc fülre vált és megnyitja a dobás-ablakot
- **CÉ** - a hub a Távharc fülre vált és felvillantja a CÉ/VÉ boxot

A FAB automatikusan elrejtőzik, ha bármilyen más popup/ablak nyitva van, hogy ne zavarjon.

> A dobás-ablakokban (Kezdeményezés, Támadó, Célzó, Tulajdonság-, Képzettségpróba) a dobás-chipeken a kockatípus is látszik (k6 / k10 / k20).

### Tulajdonságpróba dobás (Játék mód)

A Tulajdonságok+Képzettségek fülön játék módban bármelyik Tulajdonság boxra koppintva megnyílik a Tulajdonságpróba ablak (`Tulajdonság + k6 vs Célszám`):

- **Nehézség** gomblista (inline): 3 (Könnyű) … 8 (Emberfeletti) - koppintással választható, aktív kiemelten jelölt
- **Előny/Hátrány** választó: Hátrány-2, Hátrány-1, - (default), Előny+1, Előny+2
- **Dobás**: az eredmény (legjobb/legrosszabb k6 az Előny/Hátrány szerint) a célszámhoz mérve → **Siker** (zöld) / **Sikertelen** (piros). Manuális dobás is lehetséges (saját kocka értékkel).
- **Kiemelt siker/kudarc**: ha az eredmény és a célszám különbsége ≥ 6, ⚜️ Kiemelt siker / ⚜️ Kiemelt kudarc jelenik meg
- Ha a célszám a max dobással (6) sem érhető el, „Lehetetlen" jelenik meg a Dobás gomb helyén
- **Extrák** (lenyitható szekció):
  - **Összetett próba**: 1 elsődleges + 1-3 másodlagos dobás (egyre könnyebb célszámmal); összesített Siker/Sikertelen
  - **Ellenpróba**: célszám nélkül dobsz - az eredményt az ellenfél dobásával kell összevetni
- ⟲ gombbal újradobhatod (eredmény törlése, nehézség marad)
- Escape / ✕: popup bezárása

### Képzettségpróba dobás (Játék mód)

A képzettség info paneljében a kocka gombbal nyíló ablak levezényli a képzettségpróbát (`Tulajdonság + Képzettség szint + k10 vs Célszám`):

- **Tulajdonság** és **Nehézség** gomblista (inline, két oszlopban). A Dobás gomb inaktív, amíg mindkettő nincs kiválasztva.
- **Nehézség**: alapból a 6 (Könnyű) … 21 (Emberfeletti) célszámok; a ▾ nyíllal a 21 felettiek is (24, 27, 30).
- A képzettség **domináns tulajdonságai** kiemelt háttérrel jelennek meg a Tulajdonság listában.
- **Kiterjesztő fortély** (ha a képzettséghez tartozik ilyen, popup): választható, hogy melyik fortély terjeszti ki a próbát. Kis státusz pötty jelzi: zöld = felvéve, sárga = hiányzó Normál kiterjesztés, piros = hiányzó Erős kiterjesztés. A fortély **foka** szerint a próba statikus módosítót kap (0.fok → -3, 1.fok → +0, 2.fok → +2), ami a chipen a fortély neve után látszik. Erős kiterjesztés hiányában a próba nem dobható („Nem dobhatsz").
- **Előny/Hátrány**: léptető a forrásaival (aktív státuszok, Felszerelés túlterhelés). A helyzetfüggő státusz-sorok (pl. Hangulat, Eszmélet: Fájdalomtűrés, Áldott / Átkozott) a forráslista alatt egyenként kapcsolhatók (alapból ki); a karakter fortélyainak helyzetfüggő próba-bónuszai is itt kapcsolhatók be. Ugyanez a Tulajdonságpróba ablakban is.
- **Helyzetfüggő módosítók** (ha a képzettséghez van ilyen tábla): kategóriánként választható módosítók (zöld = könnyít, piros = nehezít).- **Dobás**: az eredmény (a legjobb/legrosszabb k10 az Előny/Hátrány szerint) a célszámhoz mérve → **Siker** (zöld) / **Sikertelen** (piros). Manuális dobás is lehetséges (saját kocka értékkel).
- **Kiemelt siker/kudarc**: ha az eredmény és a célszám különbsége ≥ 6, ⚜️ Kiemelt siker / ⚜️ Kiemelt kudarc jelenik meg
- Ha a célszám a max dobással sem érhető el, „Lehetetlen" jelenik meg a Dobás gomb helyén.
- **Extrák** (lenyitható szekció):
  - **Összetett próba**: 1 elsődleges + 1-3 másodlagos dobás (könnyebb célszámmal); összesített Siker/Sikertelen
  - **Vállalás** (1-3): bónuszként hozzáadódik a próbához, de a dobás után k6 kritikus hiba ellenőrzés - ha k6 ≤ vállalás értéke, Kritikus Hiba
  - **Ellenpróba**: célszám nélkül dobsz - az eredményt az ellenfél dobásával kell összevetni
  - **Helyettesítés**: másik képzettséggel dobsz a próba eredeti képzettsége helyett (az eredeti szint helyett `floor(helyettesítő szint / 3)`, max 5 értékkel)
- ⟲ gombbal újradobhatod (eredmény törlése, beállítások maradnak)
- Escape / ✕: popup bezárása

### NJK switcher sáv és harci jelölés (KM eszköz)

Ha **NJK** (Nem Játékos Karakter) van kijelölve, a fejléc alatt megjelenik egy fix sáv az összes tárolt NJK-val (egy-egy box: becenév vagy név + Életerő állapot). A Kalandmester harc közben egyetlen koppintással válthat az NJK-k között, anélkül hogy a Karakterek ablakot megnyitná. A sáv tetején az aktív NJK gyors harcértékei (KÉ/TÉ/VÉ) láthatók; az egyes NJK boxokra mutatva (hover) azok harcértékei is felugranak egy kis lebegő ablakban. Ha egy NJK Életereje 0-ra csökken (kampec), a boxban az Életerő-kijelzés helyett 💀 jelenik meg.

Egy karakter a Tulajdonságok fül fejlécében a **JK / NJK chip**-pel tehető Nem Játékos Karakterré (a chip koppintással vált JK ⇄ NJK között).

Az NJK boxokon jelölhető, melyik NJK kivel harcol (pl. „A" = Attila ellenfele):

- **Betű felvétele**: az NJK boxot **hosszan lenyomva** (long-press) felugrik egy betű-picker - A–Z színes karika chipek. A választott betű egy színes karikában a box legelején, a név előtt jelenik meg. „Nincs jelölés ❌" törli a betűt.
- **Szín**: a betű színe automatikusan, felvételkor dől el úgy, hogy minden eltérő betű eltérő színt kapjon (ugyanaz a betű mindig ugyanazt a színt). Egy betűt több NJK is hordhat.
- **Jegyzet**: a box elején lévő betű-karikára **koppintva** felugrik egy kis jegyzet ablak, ahova a KM szabadon írhat (pl. „félkezű, akit Attila már hátbaszúrt egyszer"). Mellé koppintás / Escape ment és bezár.

### Szabály linkek (🔗)

Fortélyoknál és képzettségeknél megjelenik egy 🔗 ikon, ami a GitHub-on lévő szabályrendszer releváns oldalára navigál.

### Támadás szám info panel

A Harc fül fegyver táblázatában a **Tám** (Támadások száma) cellára koppintva egy info popup ugrik fel: fegyver neve, Sebesség értéke, és a számított Harckeret bontása (harcmodor, gyorsaság, MGT, fortély).

### Fegyver infó popup

A Harc fül fegyver táblázatában a fegyver **nevére** koppintva részletes infó popup nyílik: harcmodor szint, anyag, Idea, extrák, és a fegyver harcértékei aktoronként (TÉ/VÉ/SP/Átütés/Tám), elsődleges/másodlagos jelzéssel.

> A Harcértékek fülön minden fegyverhez megadható egy **becenév** (pl. „Apám kardja"), ami a megadott alaptípus helyett jelenik meg a fegyvertáblában, az infó popupban és a fegyverválasztó dropdownban is.

### Fegyver Extrák

A dobás-ablakokban (Támadó, Sebzés, Célzó, Manőver - ha a fegyvernek van extrája) a fejléc jobb oldalán megjelenik egy **Extrák** ikon (villanykörte). Rákoppintva listázza a fegyver extráit státusz-jelzéssel: aktív / inaktív / KM dönt. Ha a pillanatnyi harci helyzetben valamelyik extra épp hat, az ikonon zöld pötty jelzi. A manőver ablakban az extrák státusza a manőverhez és a módhoz (aktív / passzív) igazodik.

### Mágia akarata segédlet

A Misztikus fülön a **Mágia akarata** kártyára koppintva egy négyfüles referencia-ablak nyílik: Aurakiterjesztés (hatótáv módosítók), Auraerősítés (komplexitás→bónusz tábla), Összhang (előny-hátrány módosítók), Képzettség+ (szint→bónusz tábla).

### Szilánk pont és gyors-elérés (fejléc)
A fejlécben a "Szilánk" felirat melletti keretes számra koppintva megnyílik a Szilánk pont ablak, ami egyben gyors-elérési hub is:
- 0–3 közötti Szilánk pont érték választható
- **Szabályrendszer** link (a szabálykönyv GitHub oldalára navigál)
- **Webapp manuál** link (ez a README)
- **Segédlet pdf** link (a játék közbeni segédlet letöltése)

### Undo (Visszavonás)
A fejléc ↩ gombjával - max 6 lépés visszavonható. Minden szerkesztési művelet (tulajdonság, képzettség, fortély, harcérték, fegyver, taktika, VÉ csökkenés, sebzés stb.) visszaállítható.

### Verzió infó

A "Szilánk" feliratra duplán koppintva 5 másodpercre megjelenik a build verzió.

---
## Karaktertár

- Max 16 karakter tárolható a böngésző localStorage-ában (ebből legfeljebb 10 lehet NJK)
- Karakterek (ember ikon): slot lista (az aktív karakter kiemelve), soronként a névvel és TSz jelzéssel `(Nsz)`. Ha van NJK, a lista „Játékos karakterek" és „Nem Játékos karakterek" csoportokra bomlik.
- Felső sor: Új karakter, Importálás, Összes mentése (backup)
- Slot soronkénti gombok: Mentés/Exportálás, Duplikálás (utána a név szerkesztő nyílik), Törlés
- **Mentés/Exportálás** popup:
  - URL link (vágólapra)
  - QR kód (PNG letöltés, karakter névvel a kép alatt)
  - JSON fájlba
  - JSON megosztása (mobilon, natív share)
  - infó gomb: mit nem tartalmaz az URL/QR export (session, napló stb.)
- **Importálás** popup:
  - JSON fájlból (egyedi vagy backup)
  - QR kód képfájlból (galériából vagy fájlkezelőből)
  - Vágólapról (URL vagy beillesztett QR kép)

---
## Technikai tudnivalók

- **Automatikus mentés**: minden módosítás azonnal localStorage-ba mentődik
- **Elavult karakterek**: ha egy tárolt karakter régi (már nem támogatott) adat-sémával készült, az app betöltéskor jelzi és eltávolítja a karaktertárból (a karaktert újra kell kreálni; migrációs eszköz későbbi verzióváltásnál várható)
- **Offline működés**: egyszer betöltve az app internet nélkül is használható
- **Böngésző**: modern böngésző szükséges (Chrome, Firefox, Safari, Edge)
- **Képernyő**: 320px szélességtől használható, optimális: mobil (< 600px)

---
## Billentyűk és gesztusok

| Gesztus              | Hatás                         |
| -------------------- | ----------------------------- |
| Swipe (balra/jobbra) | Fül váltás                    |
| Koppintás            | Elem kiválasztása / értékadás |
| Escape               | Bármely popup bezárása        |
| Háttérre koppintás   | Ablak bezárása                |
