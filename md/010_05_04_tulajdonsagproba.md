# Tulajdonságpróba

- [Tulajdonságpróba dobás](#tulajdonságpróba-dobás)
- [Kiemelt Siker/Kudarc](#kiemelt-sikerkudarc)
- [Helyzetfüggő módosítók](#helyzetfüggő-módosítók)
- [Előny-Hátrány dobások](#előny-hátrány-dobások)
- [Felszerelés hatása fizikai Tulajdonságpróbára](#felszerelés-hatása-fizikai-tulajdonságpróbára)
- [Összetett Tulajdonságpróba](#összetett-tulajdonságpróba)
- [Kombinált próbák](#kombinált-próbák)
- [Tulajdonság ellenpróba](#tulajdonság-ellenpróba)
- [Asszisztencia](#asszisztencia)
- [Sérülés hatása tulajdonságpróbára](#sérülés-hatása-tulajdonságpróbára)

## Tulajdonságpróba dobás

```
Tulajdonság + k6  vs  Célszám
```

Mikor a karakter olyan helyzetbe kerül, hogy valamelyik [Tulajdonságát](010_05_01_00_tulajdonsagok_listaja.md) kell próbára tennie, – tehát nem valamelyik képzettségét érintő ismeretre van szükség –, akkor Tulajdonságpróbát kell tennie. Ez a következőképpen történik:

A KM meghatároz egy `3-8`-ig terjedő célszámot Nehézségnek, a játékos pedig dob `k6`-tal, és az eredményt hozzáadja az adott **Tulajdonságának** értékéhez. Ha a kapott szám nagyobb, vagy egyenlő a célszámmal, akkor a próba sikerült. **Fontos**: az `1` és `6` dobások **NEM** kiemelt értékek, nem jelentenek kritikus hibát, vagy sikert.

```
Tulajdonságpróba célszám (k6)

3: Könnyű
4: Átlagos
5: Nehéz
6: Nagyon nehéz
7: Rendkívül nehéz
8: Emberfeletti
```

## Kiemelt Siker/Kudarc

⚜️ Ha `3` vagy annál nagyobb különbséggel rontottál, akkor kiemelten nagy hibát vétettél.

⚜️ Ha `3` vagy annál nagyobb különbséggel dobtál sikert, akkor kiemelten jól sikerült a próba.

A fenti kudarcnak/sikernek narratív hatása van, ezt maga a játékos mesélje el. Ha a KM-nek nem tetszik a játékos ötlete, felülbírálhatja.

<br />

---

## Helyzetfüggő módosítók

Ezek a Tulajdonságpróba dobás módosítói, amelyek adott szituációkban jelenhetnek meg.

Példa: ["Beszéd szájról olvasása" szituációban](szituaciok/beszed_szajrol_olvasasa.md) ha nagyobb távolságról próbálkozol, a dobásra `-1` módosítót kapsz.

A fenti csak egy egyedi példa volt - nem adunk általános módosító-listákat az egyes Tulajdonságokra. A KM az adott szituációban érzésre adjon dobásmódosítót. Fontos itt is, hogy NEM a Nehézség, hanem a dobott értéket változtatjuk.

<br />

---

## Előny-Hátrány dobások

A Szilánk későbbiekben tárgyalt [Státusz rendszere](080_hatasok_es_statuszok.md) alá tartoznak az [Előnyt, vagy Hátrányt okozó Hatások](081_hatasok.md#%EF%B8%8F-el%C5%91ny12-%C3%A9s-h%C3%A1tr%C3%A1ny-12-hat%C3%A1sok), melyek gyakorlatilag bármilyen kockadobást módosíthatnak, az épp aktuális Státusz leírásától függően. A kockadobásokat az alábbi mértékben képesek módosítani, tehát egy `5` fokú skálát kapunk a kezünkbe differenciálásra.

```
Min: Hátrány-2
Max: Előny+2
```

Természetesen a Tulajdonságpróba dobásokra is járhat **Előny**, vagy **Hátrány** - hogy mekkora, azt a [Státuszok](080_hatasok_es_statuszok.md) leírásánál részletezzük.

<br />

---

## Felszerelés hatása fizikai Tulajdonságpróbára

Túl sok cipelt tárgy  fizikai **Tulajdonságpróbák** végrehajtásában.

Ezt a [Felszerelés](010_03_06_felszereles.md) fejezet írja le.

<br />

---

## Összetett Tulajdonságpróba

Ha a karakternek egy olyan összetett próbát kell tennie, ami nem intézhető el `1 db` dobással (pl. több fázisból álló kombinált mozdulatsor, egy összetett, hosszan tartó, hullámzó érzelemimpulzus értelmezése **Érzékenység** próbával), akkor igazságtalan lenne a maximális nehézséget többször megdobatni vele, hiszen így drasztikusan lecsökken az esélye a sikerre. Ilyenkor a következő módszert használjuk:

`1.` A játékos dob egy próbát az indokolt maximális nehézségre.

```
Példa: "Nagyon nehéz"
  → Célszám: 6
```

`2.` Ezután dob több (a KM dönti el, hány) próbát **1 fokozattal alacsonyabb nehézség ellen**.

```
Például 2 db "Nehéz" próbát
  → Célszám: 5
```

Így a siker eloszlása sokkal fokozatosabb és a biztos tudást is jobban jutalmazzuk, valamint elkerüljük, hogy egy kezdő - csak azért, mert szerencséset dobott - egy hosszú, részletes, tudását jóval meghaladó feladatot "véletlenül" megcsinálhasson.

Hogy a másodlagos dobásból hány kell, az főleg attól függ, hogy a feladat "milyen hosszú", mennyire "többlépcsős".

Ha nagyon finom bontást akarunk, akkor akár `2` fokozattal alacsonyabb nehézségre is dobathatunk akár így is:

```
1x "Nagyon nehéz" (6)
1x "Nehéz"        (5)
1x "Átlagos"      (4)
```

<br />

### Példa Összetett Tulajdonságpróbára

**⚡ Elkapdosni a folyamatosan potyogó tányérokat**

**Tetves, a tolvaj**

```
Ügyesség: +2
Próba: "Nagyon nehéz" (6)
```

Mivel a feladat elég komplex és időben is elhúzódhat, ezért nem intézhető el a dolog `1 db` dobással. A KM `1 db` Másodlagos próbát ír elő.

Ekkor a próbák célszámai:

```
6: 50% esély
5: 66% esély

Ezzel kb. 33% esélye van a sikerre
( 0.5 * 0.66 )
```

 Látható, hogy az összetettebb feladatok nagyobb biztos tudást igényelnek. Tehát a próbák:

```
1x "Nagyon nehéz" (6)
1x "Nehéz"        (5)
```

<br />

---

## Kombinált próbák

Az összetett próbákhoz hasonlóak a Kombinált próbák: adódhat olyan helyzet, hogy a karakternek több fajta Tulajdonságát kell próbára tenni egy adott szituációban. Pl. **Erő** és **Ügyességpróbát** is dobnia kell.

Ilyenkor a KM határozza meg a feladat nehézségét és jelölje ki az **elsődleges** Tulajdonságot, azaz, hogy az adott szituációban melyik a dominánsabb, fontosabb. Tehát a fenti példánál maradva inkább az **Erőre**, vagy az **Ügyességre** van nagyobb szükség.

Ezután a kiválasztott elsődleges Tulajdonságra dobjon próbát a karakter a KM által előzően meghatározott nehézségre, majd pedig egy másik próbát a **másodlagos** Tulajdonságra, a fenti nehézségnél `1`-gyel könnyebb fokozattal.

#### Fontos❗

A fenti szám nincs kőbe vésve! Ha a KM a másodlagos Tulajdonság szerepét még kevésbé érzi fontosnak, akkor akár `2`-vel, vagy `3`-mal is csökkentheti annak Nehézségét.

#### ⚡Példa

Továbbra is az első példánál maradva: ha a feladat "Nagyon nehéz" (`6`) és a KM az adott szituációban az **Erő** Tulajdonságot ítéli **elsődlegesnek**, akkor a dobandó próbák a következőek lesznek:

```
Erőpróba: Nagyon nehéz (6)
Ügyességpróba: Nehéz   (5)
```

🔆Megjegyzés:\
Ha a KM szerint ebben az esetben az Ügyességpróba csak "apró kiegészítő", akkor az arra dobandó próba lehet "Átlagos" (`4`), vagy "Könnyű" (`3`) is.

<br />

---

### Tulajdonság ellenpróba

```
Tulajdonság + k6
      vs
Tulajdonság + k6
```

Ha két karakternek össze kell mérnie tudását egy konkrét Tulajdonsággal kapcsolatban (például ki tud tovább pénzt pörgetni a kezén), akkor **Tulajdonság ellenpróbát** kell dobniuk, amely a következőképpen néz ki:

Mindkét játékos dob (NJK esetén természetesen a KM) `k6`-tal, és az eredményt hozzáadja az adott Tulajdonságának értékéhez. Aki nagyobb számot kap eredményül, az nyer.

Ha az eredmények azonosak, akkor patthelyzet alakul ki, a KM belátása szerint (esetleg némi idő elteltével) új ellenpróba dobható. Ha az adott szituációban nem lehetséges patthelyzet, akkor újra kell dobni `k6`-tal (ekkor már nem kell hozzáadni a Tulajdonság értékét) és a nagyobb szám nyer.

<br />

---

### Asszisztencia

Társ segítése Tulajdonságpróba során.

Ekkor a segítő is megdobja ugyanazt a Tulajdonságpróbát. Választhat, hogy mennyi bónuszt ad társának - a **Nehézség** azonos, vagy `1` ponttal alacsonyabb, mint a megsegített fél próbájánál:

```
Adott Bónusz • Nehézség  

+2  •  (Nehézség - 1)
+4  •  azonos Nehézség 
```

Azt, hogy egy próbába hányan segíthetnek be, az helyzetfüggő, nem akarunk erre képletet megadni. A KM döntsön az ésszerűség határain belül.

<br />

---

### Sérülés hatása tulajdonságpróbára

Ha megsérül a karakter és `S3`, vagy `S4` sebesülés-kategóriába került, akkor ["Sérült" Státuszt](082_statuszok.md#%EF%B8%8F-s%C3%A9r%C3%BClt-1-s3) kap és az ott leírtak szerinti hatások sújtják a tulajdonságpróbáit.

---

🔗 [Szilánk](010_06_szilank.md) →

⚜️ [Nyitóoldal](szabalyrendszer.md#1-karakteralkotás)
