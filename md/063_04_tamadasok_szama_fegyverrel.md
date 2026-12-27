## Támadások száma fegyverrel / kör

```
Alapeset:
 fegyveres támadás száma:
 1 / kör
```

Néhány kivételnél ez kevesebb. Lásd a [Fegyver](068_00_fegyverek.md) táblázatot!

---

### Harckeret

```
Harckeret =
    aktuális Harcmodor szint
  + Gyorsaság tulajdonság
  - MGT (Páncél)
```

Egy karakter plusz támadásainak száma attól függ, hogy mennyire képzett az adott fegyver harcmodorában, mennyire fürge (`Gyorsaság` tulajdonság) és milyen páncélt visel.

Számszerűen: az aktuális fegyverhez tartozó harcmodor-képzettség szintje és a Gyorsaság tulajdonság összege határozzák meg az ún. **Harckeret** értéket, melyet a viselt páncél `MGT` értéke mérsékel. A Harckeret tehát harcmodoronként egyedi érték. Mivel a páncélok `MGT` értéke lejön a Harckeretből, így érdemes megfontolni: a több támadás, vagy a nagyobb védelem a fontosabb.

A **Harckeret** értéke a [Harckeret növelés](fortelyok.harci/harckeret_noveles.md) és [Kétkezes harc](fortelyok.harci/ketkezes_harc.md) fortélyok segítségével emelhető tovább.

<br />

---

### Fegyver Sebesség

Minden fegyvernek van egy egyedi **Sebesség** értéke. Minél kisebb ez a szám, annál fürgébb a fegyver és minél nagyobb, annál lomhább.

Kézifegyvereknél az alábbi módon kategorizálunk, de ez csak irányadó, a konkrét értékeket lásd a [Fegyverek](068_00_fegyverek.md) fejezet táblázataiban:

```
Hány Sebesség pontonként kap +1
  támadást a fegyveres

4-6:  rövid fegyverek
6-9:  egykezes és másfélkezes fegyverek
7-11: kétkezes fegyverek
7-12: szálfegyverek
```

<br />

---

### Plusz támadások száma (fegyverrel)

Az alap `1` támadáson felül kapott **plusz** támadások számát úgy kapjuk meg, hogy megvizsgáljuk, a fegyver `Sebesség` értéke hányszor van meg a karakter aktuális "**Harckeret**" értékében (lefelé kerekítve).

```
Plusz támadások (db) =
   Harckeret / (Fegyver Sebesség) ↓
```

<br />

---

### TÉ levonás támadásonként

```
Ha legalább 2 támadásod van:
  fix TÉ:-3 minden támadásra
  (az 1. támadásra is)

NEM additív.
```

```
Példa: TÉ=34

Max 1 támadás
  1.támadás: TÉ:34

Max 3 támadás
  1.támadás: TÉ:31
  2.támadás: TÉ:31
  3.támadás: TÉ:31
```

A levonás oka: így kerüljük el a plusz kapott támadások okozta radikális ugrást, ami a sikeres találatok esélyét illeti. Ne feledjük: legrosszabb esetben (nincs találat) még így is **Védő Érték csökkenést** okoz minden támadás, így a plusz támadások ereje már önmagában is elég hangsúlyos.

🔆 Ha csak `1` támadást szeretnél leadni a körben **levonás nélkül**, lásd: [1 támadás taktika](065_02_harci_taktikak.md#1-támadás-taktika).

<br />

---

### ⚡Példa több támadásra

```
Harckeret = 8
 +5: Kardvívás szintje
 +3: Gyorsaság

Fegyver: Hosszú kard
  Sebesség: 7
```

Mivel az aktuális Harckeret értékét (`8`) elérte a fegyver `7`-es Sebesség értéke, ezért `+1` támadás – összesen tehát már `2 db` jár körönként.

A `3.` támadást `14`-es, a `4.` támadást pedig `21`-es **Harckeret** értéknél kapod meg.

---

🔗 [Támadások száma varázsláskor](063_05_tamadasok_szama_varazslaskor.md) →

⚜️ [Nyitóoldal](szabalyrendszer.md#6-harcrendszer-️)
