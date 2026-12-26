## Hajítófegyverek

Ezeknél a fegyvereknél a **Hajítás** harcmodort használjuk.

A Hajítófegyverek sebzése általánosságban **Szúró** jellegű. A kivételeket a fegyver "Sebzésjelleg" sora mutatja.

Az [Erőbónusz](064_02_06_erobonusz_erolimit.md) és [Erőbónusz limit](064_02_06_erobonusz_erolimit.md#er%C5%91b%C3%B3nusz-limit) hajítófegyverek esetén is a szokásos módon működik.

A lenti fegyverstatisztikák automatikusan generáltak. Az Extrák leírása: [Fegyver Extrák](068_01_03_fegyver_extrak.md).

<!-- tag: md_table_tavfegyver_hajitas_start -->

```
Bola
  CÉ: 0;  Osztó: 2;  SP: -
  Sebesség: 11
  Hatótáv: 20m
  Átütés: 0
  Erőlimit: 0
  Sebzésjelleg: -
  Forgatás: kétkezes
  Extrák:
    Távharc Lábra tekeredik
  Megjegyzés: -
```

```
Dárda
  CÉ: 3;  Osztó: 3;  SP: +3
  Sebesség: 9
  Hatótáv: 5m + (Erő x 3)
  Átütés: 3
  Erőlimit: 99
  Sebzésjelleg: szúró
  Forgatás: egykezes
  Extrák:
    Pajzsbénító - szálfegyver
  Megjegyzés: Követelmény: Erő +0.
```

```
Dobócsillag
  CÉ: 1;  Osztó: 2;  SP: -3
  Sebesség: 5
  Hatótáv: 15m
  Átütés: 0
  Erőlimit: 0
  Sebzésjelleg: szúró
  Forgatás: egykezes
  Extrák:
    Távharc SFÉ duplán számít ellene
  Megjegyzés: -
```

```
Dobóháló
  CÉ: 0;  Osztó: 2;  SP: -
  Sebesség: 11
  Hatótáv: 4m + Erő
  Átütés: 0
  Erőlimit: 0
  Sebzésjelleg: -
  Forgatás: kétkezes
  Extrák:
    Pajzsbénító - kisebb
    Távharc Behálózás
  Megjegyzés: -
```

```
Hajítóbárd
  CÉ: 2;  Osztó: 3;  SP: +2
  Sebesség: 7
  Hatótáv: 20m + (Erő x 4)
  Átütés: 0
  Erőlimit: 99
  Sebzésjelleg: zúzó
  Forgatás: egykezes
  Extrák:
    Pajzsbénító - kisebb
  Megjegyzés: -
```

```
Hajítótőr
  CÉ: 2;  Osztó: 3;  SP: +0
  Sebesség: 6
  Hatótáv: 10m
  Átütés: 0
  Erőlimit: 1
  Sebzésjelleg: szúró
  Forgatás: egykezes
  Extrák:
    Távharc Közeli célra pontos
  Megjegyzés: -
```

```
Kő
  CÉ: 1;  Osztó: 2;  SP: -10
  Sebesség: 6
  Hatótáv: 20m + (Erő x 5)
  Átütés: 0
  Erőlimit: 0
  Sebzésjelleg: zúzó
  Forgatás: egykezes
  Extrák: -
  Megjegyzés: -
```

```
Lasszó
  CÉ: 0;  Osztó: 1;  SP: -
  Sebesség: 10
  Hatótáv: 10m
  Átütés: 0
  Erőlimit: 0
  Sebzésjelleg: -
  Forgatás: kétkezes
  Extrák:
    Távharc Hurok
  Megjegyzés: Sebesülés az esés következtében lehet.
```

```
Parittya
  CÉ: 1;  Osztó: 3;  SP: +2
  Sebesség: 10
  Hatótáv: 70m
  Átütés: 0
  Erőlimit: 2
  Sebzésjelleg: zúzó
  Forgatás: egykezes
  Extrák:
    Távharc SFÉ duplán számít ellene
  Megjegyzés: -
```

```
Ramiera
  CÉ: 0;  Osztó: 2;  SP: +0
  Sebesség: 7
  Hatótáv: 10m
  Átütés: 0
  Erőlimit: 0
  Sebzésjelleg: szúró
  Forgatás: egykezes
  Extrák: -
  Megjegyzés: -
```

```
Tőr
  CÉ: 1;  Osztó: 2;  SP: +0
  Sebesség: 7
  Hatótáv: 10m
  Átütés: 0
  Erőlimit: 0
  Sebzésjelleg: szúró
  Forgatás: egykezes
  Extrák: -
  Megjegyzés: -
```

<!-- tag: md_table_tavfegyver_hajitas_end -->

### 🔆 Nem dobásra készített tárgy

Nevében a lényeg. Sámli, borospalack, kisasztal, malomkő...

```
Nem dobásra készített tárgy
  CÉ: 0 (mindig);  Osztó: 1;  SP: [-5] (KM dönt)
  Sebesség: 6-9
  Hatótáv: 5-10m + Erő
  Átütés: 0
  Erőlimit: [2]
  Sebzésjelleg: szúró / vágó / zúzó (KM dönt)
  Forgatás: egykezes / kétkezes
  Extrák: -
```

A harcértékek a tárgy jellegétől függnek, de a fenti értékek fölé nem nyúlhatnak.

Kapcsolódó távharci helyzet: [Hajítás nem dobásra készített tárgyakkal](074_tavharci_helyzetek.md#hajítás-nem-dobásra-készített-tárgyakkal)\
Kapcsolódó fortély: [Alkalmatlan tárgyak hajítása](fortelyok.tavharc/alkalmatlan_targyak_hajitasa.md)

---

🔗 [Lőfegyverek](068_08_lofegyverek.md) →

⚜️ [Nyitóoldal](szabalyrendszer.md#6-harcrendszer-️)
