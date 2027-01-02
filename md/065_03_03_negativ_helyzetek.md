# Negatív helyzetek

## Beszorítva

Szűk térben, beszorítva nagy méretű fegyvered technikáit nem tudod maradéktalanul alkalmazni.

Fegyver-extrák: [Beszorítható (enyhén)](068_01_03_fegyver_extrak.md#beszor%C3%ADthat%C3%B3-enyh%C3%A9n) és [Beszorítható (nagyon)](068_01_03_fegyver_extrak.md#beszor%C3%ADthat%C3%B3-nagyon)

Ha beszorított helyzetbe kerülsz ÉS fegyvered a fenti két fegyver-extra egyikét birtokolja:

```
Fegyver-extránál leírt büntetés
Fegyverviszony:
  Te: Fegyverhátrány
  Ellenfeled: Fegyverelőny
```

Ha ellenfeled is Beszorítva van, és az ő fegyvere is Beszorítható:
  
```
Fegyverviszony: Fegyverazonosság
                (mindkettőtökre)
```

<br />

---

## Blokkolt - közepesen

Valami fizikailag visszafog: tudsz mozogni és harcolni, de lassabban.\
Példa: rád akaszkodó ellenfél, pajzsodba akadt fegyver, lasszó, mágikus lassítás.

```
Hátrány-1 TÉ dobásra
Mozgás - feleződik
```

❌ Kizárja: Blokkolt - erősen

<br />

---

## Blokkolt - erősen

Valami fizikailag erősen visszafog: tudsz mozogni és harcolni, de jelentősen lassabban.\
Példa: rád akaszkodó ellenfél, pajzsodba akadt fegyver, dobóháló, mágikus lassítás.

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

A hatások a kör végéig tartanak.

Nem veszted el egyensúlyod, ha biztos tudásból megvan:

```
Akrobatika szint + Ügyesség + módosítók
      >=  12
```

🔆 Az [Akrobatika helyzetfüggő módosítói](kepzettsegek.primer/altalanos/akrobatika.md#helyzetfüggő-módosítók) itt is számítanak, például a merev páncél vagy a csúszós talaj.

🔆 **Emlékeztető**: a hajlékony páncél `-3`, a merev pedig `-6` Akrobatika módosítót jelent. Merev vértben tehát `18` értékű Akrobatika + Ügyesség kellene a talpon maradáshoz. A **Lovas áttörés** ezért (is) hatásos a vértes gyalogság ellen.

Okozza:

- [Lovas áttörés](067_04_lovas_manoverek.md#️-lovas-áttörés) manőver: a következő kör végéig tart
- [`k20 → 1` Támadó dobás](064_02_02_tamado_dobas.md#k20--1-dobás): ha elcsúszol (KM döntéseként)

❌ Kizárja: Magasabbról, Levegőből támadás

<br />

---

## Fegyver lánccsapdában

Ellenfeled láncos fegyverével foglyul ejtette a fegyvered: amíg ki nem szabadítod, nem használhatod.

```
Foglyul ejtett fegyver nem használható
Lefegyverzés ellened: +5 Ellenpróba bónusz
```

- Ha elengeded a fegyvered: sikeresen lefegyvereztek
- Ha tartod a fegyvered: [Helyhez kötve](#helyhez-kötve)
  - Ha nincs más fegyvered: [Pusztakezes harcértékekkel](065_03_04_fegyver_harci_helyzetek.md#pusztakezes-harc) harcolsz
  - Ha van fegyver a másik kezedben: annak harcértékeivel harcolsz

Okozza: [Lánccsapda](066_05_altalanos_manoverek.md#lánccsapda) manőver

Megszűnteti: [Lánccsapdából szabadítás](066_05_altalanos_manoverek.md#lánccsapdából-szabadítás) manőver, vagy a fegyver elengedése

<br />

---

## Földön fekve

```
Hátrány-2 TÉ dobásra
VÉ veszteség duplázódik
```

Okozza: [Földrevitel](066_05_altalanos_manoverek.md#földrevitel), [Lábkirántás szálfegyverrel](066_05_altalanos_manoverek.md#lábkirántás-szálfegyverrel), [Pajzzsal felöklelés](066_05_altalanos_manoverek.md#pajzzsal-felöklelés), [Átdobás, Gáncsolás](066_06_belharcos_manoverek.md#átdobás-gáncsolás), [Lóhátról lerántás](067_04_lovas_manoverek.md#️-lóhátról-lerántás) manőver, [Távharc Lábra tekeredik](068_01_03_fegyver_extrak.md#távharc-lábra-tekeredik) extra

Megszűnteti: [Felállás földről](066_05_altalanos_manoverek.md#felállás-földről) manőver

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

Okozza: [Garott](068_02_kozelharci_fegyverek.md#garottos-támadás) (a használóján), [Lánccsapda](066_05_altalanos_manoverek.md#lánccsapda) manőver, [Feszítés, Leszorítás](066_06_belharcos_manoverek.md#feszítés-leszorítás) manőver (a feszítőn)

Enyhíti: [Helyhez kötve fejlesztése](fortelyok.harci/helyhez_kotve_fejlesztese.md) fortély

[Átsiklás](066_05_altalanos_manoverek.md#átsiklás), [Mögékerülés](066_05_altalanos_manoverek.md#mögékerülés) és [Áttörés](066_05_altalanos_manoverek.md#áttörés) manőver tiltott ❌

❌ Kizárja: Lovas harc, Léglovas harc, Harci szekér, Földön fekve, Levegőből támadás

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
  lény +1 VÉ csökkentés bónuszt kap
```

Ez is [VÉ csökkentés bónusz](081_hatasok.md#-vé-csökkentés-bónusz-12), így a többi bónusszal együtt legfeljebb `+3`.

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

## Leszorítva - harcol

Belharcban leszorítottak: nem tudsz elmozdulni, és csak [Puszta kéz](065_03_04_fegyver_harci_helyzetek.md#pusztakezes-harc) értékeivel harcolhatsz.

```
Automatikus kudarc: KÉ dobás
Hátrány-2 TÉ dobásra
VÉ veszteség duplázódik
Mozgás - lecövekelt
```

A leszorító közben teljes lefogást is alkalmazhat: [Feszítés, Leszorítás 2](066_06_belharcos_manoverek.md#feszítés-leszorítás-2) manőver → [Leszorítva - tehetetlen](#leszorítva---tehetetlen).

- Okozza: [Feszítés, Leszorítás](066_06_belharcos_manoverek.md#feszítés-leszorítás) manőver
- Leszorító fél: [Helyhez kötve](#helyhez-kötve) harci helyzetben
- Megszűnteti:
  - [Leszorításból kijövetel](066_06_belharcos_manoverek.md#leszorításból-kijövetel) manőver
  - Ha a leszorító fél elenged, kilép a harcból, vagy harcképtelenné válik
- [Kibontakozás](066_05_altalanos_manoverek.md#kibontakozás), [Belharcból kibontakozás](066_06_belharcos_manoverek.md#belharcból-kibontakozás), [Átsiklás](066_05_altalanos_manoverek.md#átsiklás), [Mögékerülés](066_05_altalanos_manoverek.md#mögékerülés) és [Áttörés](066_05_altalanos_manoverek.md#áttörés) manőver tiltott ❌
- [Belharci helyzet](065_03_02_semleges_helyzetek.md#belharci-helyzet) a megszűnés után is megmarad.

❌ Kizárja: Leszorítva - tehetetlen, Földön fekve, Helyhez kötve

<br />

---

## Leszorítva - tehetetlen

Teljesen lefogtak: nem tudsz mozdulni, harcolni. Addig tart, amíg a leszorító fél tart, akár harc után is. Körönként dobni nem kell.

```
Automatikus kudarc: KÉ dobás
Nem támadhatsz
VÉ veszteség duplázódik

Mozgás - lecövekelt
Varázslás képesség elvesztése
Pszí használat elvesztése
```

- Okozza: [Feszítés, Leszorítás 2](066_06_belharcos_manoverek.md#feszítés-leszorítás-2) manőver
- Megszűnteti:
  - [Leszorításból kijövetel](066_06_belharcos_manoverek.md#leszorításból-kijövetel) manőver (körönként `1x`, `-3` módosítóval). ❌ Más manőver tiltott.
  - Ha a leszorító fél elenged, kilép a harcból, vagy harcképtelenné válik
- [Belharci helyzet](065_03_02_semleges_helyzetek.md#belharci-helyzet) a megszűnés után is megmarad.

❌ Kizárja: Leszorítva - harcol, Földön fekve, Helyhez kötve

### Megkötözés

A tehetetlen, leszorított ellenfél megkötözhető, ha van mivel.

- Státusz: ✴️ [Bénultság (1) Cselekvőképtelenség](082_statuszok.md#%EF%B8%8F-b%C3%A9nults%C3%A1g-1-cselekv%C5%91k%C3%A9ptelens%C3%A9g) szabadulásig
- Kiszabadulás: [Csomózás / Kötelékből szabadulás](fortelyok.altalanos/csomozas.md).

⭕TODO: Varázsolhat-e a megkötözött? A Bénultság (1) engedi a szellemi képességeket, a Leszorítva - tehetetlen viszont tiltja a varázslást. A mágiarendszerrel együtt döntendő el.⭕

⭕TODO: Használhat-e pszít a megkötözött? Ugyanez az eltérés, a mágiarendszerrel együtt döntendő el.⭕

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
SFÉ nem számít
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
SFÉ nem számít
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

`1` támadás feláldozásáért kitörölheted szemedből a vért.

---

🔗 [Harci helyzetek](065_03_00_harci_helyzetek.md) ↑

⚜️ [Nyitóoldal](szabalyrendszer.md#6-harcrendszer-️)
