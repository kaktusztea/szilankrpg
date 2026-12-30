
## A harc menete – összefoglalás

### 🧮 Harcértékek

```
KÉ = 0
   + (Gyorsaság + Intelligencia)
   + Tapasztalati szint
   + Gyors kezdeményezés fortély bónusza

TÉ = 10
   + Erő + Ügyesség + Gyorsaság
   + TÉ HM
   + Harcmodor bónusz
   + Mf bónusz
   + Fegyver TÉ

VÉ = 30
   + Ügyesség + Gyorsaság
   + VÉ HM
   + Harcmodor bónusz
   + Mf bónusz
   + Fegyver VÉ
   + Pajzs VÉ
   +3 (Merevvértviselet 3. fok,
       min. 70% lefedettségnél)

CÉ = -15 (Konstans)
   + Önuralom
   + CM
   + Harcmodor bónusz
   + Mf bónusz
   + Fegyver CÉ

SP Alap =
   + fegyver alap sebzése
   + Erőbónusz
     (fegyverfüggő limit lehetséges)
   + Mesterfegyver fortély: +1 SP / fok
   + Fegyver mágia bónusz
```

<br />

---

### 🤞 Kezdeményezés

```
Kezdeményező dobás: KÉ + k20
```

<br />

---

### 🤺 Támadás

```
Támadó dobás: TÉ + k20

k20 dobás
    1: NEM számít kudarcnak
16-19: Sebzésdobásra Előny+1
   20: Sebzésdobásra Előny+2
```

```
Ha legalább 2 támadásod van:
  fix TÉ:-3 minden támadásra
  (az 1. támadásra is)

A levonás NEM additív.
```

```
Sebzés jellege
 → Elsődleges sebzési forma
   az alapértelmezett
 → Másodlagos támadási formával
   Hátrány-1 Sebzésdobásra

```

```
 Fegyverméret különbség
  határozza meg a
  VÉ csökkentést
```

<br />

---

### 😵 VÉ csökkentés ( TÉ < VÉ )

```
k20P == Támadó dobás k20 "egyes"
        része páratlan/páros/nullás

0: 1,3,5,7,9,11,13,15,17,19
1: 2,4,6,8,12,14,16,18
2: 10,20
```

#### [Fegyverhátrány](065_03_04_fegyver_harci_helyzetek.md#️-fegyverhátrány)

```
VÉ csökkentés
  k20P
```

#### [Fegyverazonosság](065_03_04_fegyver_harci_helyzetek.md#️-fegyverazonosság)

```
VÉ csökkentés
  1 + k20P
```

#### [Fegyverelőny](065_03_04_fegyver_harci_helyzetek.md#️-fegyverelőny)

```
VÉ csökkentés
  2 + k20P
```

<br />

---

### 🗡️ Fegyver sebzése

```
 k20 + Fegyver SP Alap
```

```
Módosítók
  Roham: SP:+5
  Támadás erőből taktika: SP:+1..+3
```

```
Többszörös találat bónusza
  TÉ >= VÉ + 5    SP:+3
  TÉ >= VÉ + 10   SP:+6
  TÉ >= VÉ + 15   SP:+9
```

<br />

---

### 💥 Találat, Sebzés ( TÉ >= VÉ )

```
SFÉ mindig érvényesül
  Fegyver Átütés csökkenti SFÉ
  aktuális értékét.

Fedetlen terület célzásához:
  → Precíz támadás - páncéltalan területre
  → Precíz támadás - pontra
```

```
ÉP = Fegyver SP
   + módosítók
   + bónuszok
   – SFÉ
```

```
Fárasztó taktika alkalmazásakor:
• nincs támadó dobás, nincs Sebzés
• 3 VÉ csökkentés
   +1: Fárasztás fortély
   +1: Fegyverelőnyben
```

Lásd: [Sebzés](064_02_07_sebzes.md)

Lásd: [Fárasztó taktika](065_02_harci_taktikak.md#fárasztó-taktika-)

<br />

---

### 🍎 VÉ regenerálódás

```
1 kör nyugodt pihenéssel töltött idő
  → visszatér a harcban
    elvesztett összes VÉ
    (sebesüléstől elvesztettek is)
```

```
Győzelmi szabály
  VÉ: +3
```

<br />

---

### 🔢 Támadások száma

```
1 + Plusz támadások

Plusz támadások (db) =
  Harckeret / (Fegyver Sebesség) ↓
```

Lásd: [Harckeret](063_04_tamadasok_szama_fegyverrel.md#harckeret) és [Fegyverek](068_00_fegyverek.md)

<br />

---

### 🚷 Mozgásgátló Tényező (MGT)

Lásd az [MGT fejezetet](069_03_MGT.md).

<br />

---

### 📖Csataszabályok

Nagy tömegjelenetben a sok statisztika kezelése drasztikusan lelassíthatja a játékot. Ilyenkor a következő – opcionális – szabályt javasoljuk:

```
• TÉ: +7 extra mindenkinek
• SP: +5 extra mindenkinek
• Nincs VÉ csökkentés
• Nincs Manőver használat
```

---

🔗 [Harc menete - részletes](064_02_00_harc_menete_reszletes.md) →

⚜️ [Nyitóoldal](szabalyrendszer.md#6-harcrendszer-️)
