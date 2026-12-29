## Páncél tagok és a védett terület

```
Torzó
  50% véd
  Csak torzót védi
  (elöl,hátul,oldalt)
```

```
Sisak
  10% véd (fejet)
```

```
Felkarok, Alkarok, Combok, Lábszárak
  +10% véd (páros tagonként)
```

---

## Védett terület

A páncél lefedettségi százaléka (`%`) azt jelzi, hogy a test mekkora részét védi a páncél. Ezt a fenti táblázatokból lehet kiszámolni.

A páncél `SFÉ` értéke **mindig, minden találatnál érvényesül**, amennyiben a Torzó elemet viseli a karakter. Ez egy egyszerűsítés, amely alól kivétel, ha a támadó sikeresen használja a [Precíz támadás - páncéltalan területre](066_05_altalanos_manoverek.md#precíz-támadás---páncéltalan-területre) vagy a [Precíz támadás - pontra](066_05_altalanos_manoverek.md#precíz-támadás---pontra) manővert, amellyel célzottan, fedetlen területet választhat.

`100%` páncél lefedettségnél:

- Nincs fedetlen terület, a Precíz támadás manőverek nem alkalmazhatóak, az `SFÉ` mindig érvényesül.
- A páncél résein át nem lehet beszúrni.
- **Kivétel**: a [Manőver Precíz támadás - rések között](068_01_03_fegyver_extrak.md#manőver-precíz-támadás---rések-között) extrával rendelkező fegyverrel a [Precíz támadás - pontra](066_05_altalanos_manoverek.md#precíz-támadás---pontra) manőver ilyenkor is alkalmazható.

---

### ⚡Példa

Torzót, felkart és alkart védő páncél a test `70%`-át védi:

```
70% = 50% + 10% + 10%
```

A lefedettség százalék a [Precíz támadás - páncéltalan területre](066_05_altalanos_manoverek.md#precíz-támadás---páncéltalan-területre) manőver Helyzetfüggő módosítóját határozza meg (`50%`: `0` ... `90%`: `-4`), ha az ellenfél fedetlen területet akar eltalálni.

---

🔗 [Merevvértviselet fortély bónuszai](069_05_merevvertviselet_fortely_bonuszai.md) →

⚜️ [Nyitóoldal](szabalyrendszer.md#6-harcrendszer-️)
