# Negatív helyzetek

## Beszorítva

Szűk térben, beszorítva nem tudod fegyvered technikáit maradéktalanul alkalmazni. A hátrányt mértékét a fegyvered "Hossz" értéke dönti el. A büntetés a (fegyver-alap + Mesterfegyver bónusz + Idea bónusz) TÉ/VÉ összesített értékeket érinti.

```
Fegyver hossz értéke

hossz < 5
  → Rövid/közepes fegyver
  → nincs hatás
  
hossz = 5
  → Közepesen hosszú fegyverek
  → fegyver TÉ/VÉ értékei feleződnek

hossz: 7+
  → Hosszú fegyverek
  → fegyver TÉ/VÉ: 0
```

A fegyverenkénti büntetést a [Beszorítható (enyhén/nagyon)](065_03_04_fegyver_harci_helyzetek.md) fegyver-extra adja, a fegyverhossz-kategória szerint.

<br />

---

## Blokkolt - közepesen

Valami fizikailag visszafog: tudsz mozogni és harcolni, de lassabban.\
Példa: rád akaszkodó ellenfél, pajzsodba akadt fegyver, mágikus lassítás.

```
Hátrány-1 TÉ dobásra
Mozgás - feleződik
```

❌ Kizárja: Blokkolt - erősen

<br />

---

## Blokkolt - erősen

Valami fizikailag erősen visszafog: tudsz mozogni és harcolni, de jelentősen lassabban.\
Példa: rád akaszkodó ellenfél, pajzsodba akadt fegyver, mágikus lassítás.

```
Hátrány-2 TÉ dobásra
Mozgás - feleződik
```

❌ Kizárja: Blokkolt - közepesen

<br />

---

## Csúszós talaj

```
Hátrány-1 Támadó dobásra
```

Addig tart, amíg a csúszós felületen áll, mozog a karakter.

<br />

---

## Elvesztett egyensúly

```
Hátrány-1 Támadó dobásra
Többszörös támadás elvesztése
Mozgás - feleződik
```

A hatások alapból a kör végéig tartanak, kivéve, ha azonnal sikeres [Akrobatika](kepzettsegek.primer/altalanos/akrobatika.md) képzettségpróbát dobsz Nehéz (`12`) célszám ellen.

❌ Kizárja: Magasabbról, Levegőből támadás

<br />

---

## Földön fekve

```
Hátrány-2 TÉ dobásra
VÉ veszteség duplázódik
```

❌ Kizárja: Lovas harc, Léglovas harc, Harci szekér, Magasabbról, Levegőből támadás, Helyhez kötve, VÉ kiterjesztés, Közrefogás

<br />

---

## Gyengébb kéz

```
Hátrány-1 Támadó dobásra

Megszűnteti: Kétkezesség fortély
```

🔆 [Kétkezesség](fortelyok.harci/ketkezesseg.md) fortély: bármelyik kezeddel levonás nélkül tudsz harcolni - de csak `1` fegyverrel!

<br />

---

## Helyhez kötve

Valami helyhez rögzít: nem tudsz helyet változtatni, kitérni (pl. Garott, Lánccsapda).

```
Hátrány-1 TÉ dobásra
VÉ veszteség duplázódik
Mozgás - lecövekelt
```

Enyhíti: [Helyhez kötve fejlesztése](fortelyok.harci/helyhez_kotve_fejlesztese.md) fortély

❌ Kizárja: Lovas harc, Léglovas harc, Harci szekér, Belharci helyzet, Földön fekve, Levegőből támadás

<br />

---

## Lények méret különbsége

Az egyes fajokat méret kategóriákba osztályozzuk.

```
1: Bögöly
2: Erdőpille
3: Goblin, Gnóm
4: Ember, Törpe, Ork
5: Ogár
6: Wyvern
7: Sárkány
```

```
Minden egyes kategória
  különbségnél a nagyobb
  lény +1 VÉ csökkentést okoz
```

### ⚡ Példa

```
Goblin vs Ogár
  2 kategória különbség

Ogár
  +2 VÉ csökkentés bónusz
```

### Fegyverméret-különbség és lények mérete

A [Fegyverméret-különbség](065_03_04_fegyver_harci_helyzetek.md#fegyverviszony) és a fenti lények méret különbsége két, egymás **mellett** működő szabály.

<br />

---

## Vakharc - félhomályban

```
Hátrány-1 TÉ dobásra
```

🔆 Mérsékli: [Vakharc fejlesztése](fortelyok.harci/vakharc_fejlesztese.md), [Infralátás](fortelyok.erzekek/infralatas.md), [Ultralátás](fortelyok.erzekek/ultralatas.md) fortélyok

<br />

---

## Vakharc - sötétben

```
Hátrány-2 TÉ dobásra
```

🔆 Mérsékli: [Vakharc fejlesztése](fortelyok.harci/vakharc_fejlesztese.md), [Infralátás](fortelyok.erzekek/infralatas.md), [Ultralátás](fortelyok.erzekek/ultralatas.md) fortélyok

<br />

---

## Tűz ruhán - ég

Meggyulladt a ruhád egy ponton, még nem vészes, de hamar gond lehet.

```
Hátrány-1 Támadó dobásra

-5 + k20 SP / kör
```

#### ✖️ Megszűntetése (eloltás)

```
Harcban: 1 kör
Harcon kívül: 1 kör
```

<br />

---

## Tűz ruhán - lángol

Lángol a ruhád, folyamatosan sebződsz, csak segítséggel olthatod el, vagy ha nagy mennyiségű víz ér.

```
Hátrány-2 Támadó dobásra

0 + k20 SP / kör
```

#### ✖️ Megszűntetése (eloltás)

```
Harcban: Nem lehetséges
Harcon kívül: 2 kör,
  külső segítség szükséges
```

<br />

---

## Vér elvakít

```
Hátrány-1 Támadó dobásra
Hátrány-1 Érzék (Látás)
```

### ✖️ Megszűntetése harcban

1` támadás feláldozásáért kitörölheted szemedből a vért.

---

🔗 [Harci helyzetek](065_03_00_harci_helyzetek.md) ↑

⚜️ [Nyitóoldal](szabalyrendszer.md#6-harcrendszer-️)
