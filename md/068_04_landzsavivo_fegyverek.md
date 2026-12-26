## Lándzsavívó fegyverek

A lenti fegyverstatisztikák automatikusan generáltak a Szilánk saját [Fegyvergenerátorrával](068_10_fegyvergenerator.md).

❕A lándzsavívó harcmodorban forgatott szálfegyverek használatához jelentős helyre van szükség. Amint beszűkült téren kell forgatni őket, a fegyveres a [Beszorítva](065_03_03_negativ_helyzetek.md#beszorítva) Harci helyzetbe kerül, és a hosszú fegyvere TÉ/VÉ értéke 0-ra esik. A fenti alól kivétel, ha két oldalról természetes, vagy épített kordonnal határolva áll a fegyveres és oldalról nem fenyegetve végzi a harcot (folyosón előre/hátra küzdeni).

Nagyobb szálfegyvereknél (is) jelentkezhet a [Fegyver felszerelést érintő](068_01_01_fegyverstatisztikak.md#️-felszerelés-pont) hatása.

<!-- tag: md_table_fegyver_start -->

```
Alabárd
  Hossz: 9
  Forgatás: kétkezes
  Aktorok:
    vágóél-íves-nagy
      Sebzésjelleg: vágó-íves
      Sebzéstípus: elsődleges
      TÉ: 8;  VÉ: 10;  SP: +10
      Sebesség: 12
      Átütés: 0
      Erőlimit: 99
    lándzsahegy-rövid-átlagos
      Sebzésjelleg: szúró
      Sebzéstípus: másodlagos
      TÉ: 8;  VÉ: 10;  SP: +9
      Sebesség: 11
      Átütés: 2
      Erőlimit: 99
    buzogányfej-tompa
      Sebzésjelleg: zúzó
      Sebzéstípus: másodlagos
      TÉ: 8;  VÉ: 8;  SP: +9
      Sebesség: 11
      Átütés: 0
      Erőlimit: 99
  Felszerelés pont: 2;  Akadály: 2
  Extrák:
    Manőver Lábkirántás könnyebb
    Manőver Lóhátról lerántás alkalmas
    Beszorítható (nagyon)
    Manőver Fegyvertörés ellene könnyebb (fanyél)
    Manőver Távoltartás alkalmas
    Manőver Lovas megakasztása
    Pajzsrongáló
  Súly: nehéz;  Min Erő: 2
  Megjegyzés: -
```

```
Bot, hosszú
  TÉ: 7;  VÉ: 7;  SP: +5
  Sebesség: 7
  Hossz: 7
  Átütés: 0
  Erőlimit: 2
  Aktorok:
    botvég
  Sebzésjelleg: zúzó
  Sebzéstípus: elsődleges
  Forgatás: kétkezes
  Felszerelés pont: 2;  Akadály: 1
  Extrák:
    Lefegyverzésre kevésbé alkalmas
    Manőver Lábkirántás könnyebb
    Manőver Lefegyverzés ellene nehezebb
    Beszorítható (nagyon)
    Manőver Fegyvertörés ellene könnyebb (fanyél)
    Manőver Távoltartás alkalmas
  Súly: átlagos;  Min Erő: -
  Megjegyzés: -
```

```
Kopja, harci
  TÉ: 13;  VÉ: 13;  SP: +10
  Sebesség: 99
  Hossz: 4
  Átütés: 5
  Erőlimit: 0
  Aktorok: -
  Sebzésjelleg: szúró
  Sebzéstípus: elsődleges
  Forgatás: egykezes
  Felszerelés pont: 2;  Akadály: 2
  Extrák:
    Kopja lovas rohamban
    Lefegyverzésre alkalmatlan
  Használat:
    Lovas harc vagy Léglovas harc
  Súly: átlagos;  Min Erő: -
  Megjegyzés: Lándzsavívás harcmodorban forgatandó. A fegyver rögzített volta
    miatt a személyes Erőbónusz nem számít (Erőlimit:0) - a ló lendülete már
    beszámításra került a Sebzés értékbe. Lovas roham taktika esetén a Sebzéshez
    +10 SP bónusz jár (a fenti SP mező ezt NEM tartalmazza).
```

```
Kopja, torna
  TÉ: 13;  VÉ: 13;  SP: -3
  Sebesség: 99
  Hossz: 4
  Átütés: 0
  Erőlimit: 0
  Aktorok: -
  Sebzésjelleg: szúró
  Sebzéstípus: elsődleges
  Forgatás: egykezes
  Felszerelés pont: 2;  Akadály: 2
  Extrák:
    Kopja lovas rohamban
    Lefegyverzésre alkalmatlan
  Használat:
    Lovas harc vagy Léglovas harc
  Súly: átlagos;  Min Erő: -
  Megjegyzés: Puhafa, lovagi tornákra való. A fegyver rögzített volta miatt a
    személyes Erőbónusz nem számít (Erőlimit:0) - a ló lendülete már
    beszámításra került a Sebzés értékbe. Lovas roham taktika esetén a Sebzéshez
    +10 SP bónusz jár (a fenti SP mező ezt NEM tartalmazza).
```

```
Lándzsa, átlagos
  Hossz: 9
  Forgatás: másfélkezes
  Aktorok:
    lándzsahegy-rövid-átlagos
      Sebzésjelleg: szúró
      Sebzéstípus: elsődleges
      TÉ: 10;  VÉ: 10;  SP: +9
      Sebesség: 9
      Átütés: 2
      Erőlimit: 99
    lándzsahegy-rövid-átlagos (1 kézzel)
      Sebzésjelleg: szúró
      Sebzéstípus: elsődleges
      TÉ: 8;  VÉ: 8;  SP: +9
      Sebesség: 9
      Átütés: 0
      Erőlimit: 2
  Felszerelés pont: 1;  Akadály: 1
  Extrák:
    Lefegyverzésre kevésbé alkalmas
    Beszorítható (nagyon)
    Manőver Fegyvertörés ellene könnyebb (fanyél)
    Manőver Távoltartás alkalmas
    Manőver Lovas megakasztása
  Súly: átlagos;  Min Erő: -
  Megjegyzés: -
```

```
Lándzsa, keskeny hegyű
  Hossz: 9
  Forgatás: másfélkezes
  Aktorok:
    lándzsahegy-rövid-keskeny
      Sebzésjelleg: szúró
      Sebzéstípus: elsődleges
      TÉ: 10;  VÉ: 10;  SP: +8
      Sebesség: 9
      Átütés: 4
      Erőlimit: 99
    lándzsahegy-rövid-keskeny (1 kézzel)
      Sebzésjelleg: szúró
      Sebzéstípus: elsődleges
      TÉ: 8;  VÉ: 8;  SP: +8
      Sebesség: 9
      Átütés: 0
      Erőlimit: 2
  Felszerelés pont: 1;  Akadály: 1
  Extrák:
    Lefegyverzésre kevésbé alkalmas
    Manőver Precíz támadás - rések között
    Beszorítható (nagyon)
    Manőver Fegyvertörés ellene könnyebb (fanyél)
    Manőver Távoltartás alkalmas
    Manőver Lovas megakasztása
  Súly: átlagos;  Min Erő: -
  Megjegyzés: -
```

```
Lándzsa, széles hegyű
  Hossz: 9
  Forgatás: másfélkezes
  Aktorok:
    lándzsahegy-rövid-széles
      Sebzésjelleg: szúró
      Sebzéstípus: elsődleges
      TÉ: 10;  VÉ: 10;  SP: +10
      Sebesség: 9
      Átütés: 0
      Erőlimit: 99
    lándzsahegy-rövid-széles (1 kézzel)
      Sebzésjelleg: szúró
      Sebzéstípus: elsődleges
      TÉ: 8;  VÉ: 8;  SP: +10
      Sebesség: 9
      Átütés: 0
      Erőlimit: 2
  Felszerelés pont: 1;  Akadály: 1
  Extrák:
    Lefegyverzésre kevésbé alkalmas
    Páncéltalant jobban sebez
    Beszorítható (nagyon)
    Manőver Fegyvertörés ellene könnyebb (fanyél)
    Manőver Távoltartás alkalmas
    Manőver Lovas megakasztása
  Súly: átlagos;  Min Erő: -
  Megjegyzés: -
```

```
Pika, keskeny hegyű
  TÉ: 13;  VÉ: 13;  SP: +8
  Sebesség: 10
  Hossz: 12
  Átütés: 4
  Erőlimit: 3
  Aktorok:
    lándzsahegy-rövid-keskeny
  Sebzésjelleg: szúró
  Sebzéstípus: elsődleges
  Forgatás: kétkezes
  Felszerelés pont: 2;  Akadály: 2
  Extrák:
    Lefegyverzésre alkalmatlan
    Manőver Terelés alkalmas
    Beszorítható (nagyon)
    Manőver Fegyvertörés ellene könnyebb (fanyél)
    Manőver Távoltartás alkalmas
    Manőver Lovas megakasztása
    Pikás közrefogása
  Súly: átlagos;  Min Erő: -
  Megjegyzés: -
```

```
Pika, széles hegyű
  TÉ: 13;  VÉ: 13;  SP: +10
  Sebesség: 10
  Hossz: 12
  Átütés: 0
  Erőlimit: 3
  Aktorok:
    lándzsahegy-rövid-széles
  Sebzésjelleg: szúró
  Sebzéstípus: elsődleges
  Forgatás: kétkezes
  Felszerelés pont: 2;  Akadály: 2
  Extrák:
    Lefegyverzésre alkalmatlan
    Manőver Terelés alkalmas
    Beszorítható (nagyon)
    Manőver Fegyvertörés ellene könnyebb (fanyél)
    Manőver Távoltartás alkalmas
    Manőver Lovas megakasztása
    Pikás közrefogása
  Súly: átlagos;  Min Erő: -
  Megjegyzés: -
```

```
Szigony, egykezes
  TÉ: 3;  VÉ: 3;  SP: +7
  Sebesség: 7
  Hossz: 3
  Átütés: 0
  Erőlimit: 3
  Aktorok:
    lándzsahegy-tőrhossz
  Sebzésjelleg: szúró
  Sebzéstípus: elsődleges
  Forgatás: egykezes
  Felszerelés pont: 0
  Extrák:
    Lefegyverzésre alkalmas
    Páncéltalant jobban sebez
    Beakad (40%)
    Manőver Fegyvertörés ellene könnyebb (fanyél)
  Súly: átlagos;  Min Erő: -
  Megjegyzés: -
```

```
Szigony, kétkezes
  TÉ: 9;  VÉ: 9;  SP: +8
  Sebesség: 9
  Hossz: 9
  Átütés: 2
  Erőlimit: 99
  Aktorok:
    lándzsahegy-rövid-átlagos
  Sebzésjelleg: szúró
  Sebzéstípus: elsődleges
  Forgatás: kétkezes
  Felszerelés pont: 2;  Akadály: 1
  Extrák:
    Lefegyverzésre alkalmas
    Páncéltalant jobban sebez
    Beakad (20%)
    Beszorítható (nagyon)
    Manőver Fegyvertörés ellene könnyebb (fanyél)
    Manőver Távoltartás alkalmas
    Manőver Lovas megakasztása
  Súly: átlagos;  Min Erő: -
  Megjegyzés: -
```

<!-- tag: md_table_fegyver_end -->

### Pikás közrefogása

Ha pikával harcolsz és közrefognak, a fegyver az egyik (választott) támadó ellen `0` harcértékűnek számít.

### Kopja lovas rohamban

[Lovas roham](067_03_lovas_harci_taktikak.md#lovas-roham--léglovas-roham) esetén a Kopja alap Sebzéséhez a `+10 SP` bónuszként még hozzáadódik. Harci és tornakopja esetén is.

**Erőbónusz**: a ló lendülete már beszámításra került a fegyver Sebzés értékébe. A fegyver rögzített volta miatt a személyes Erőbónusz nem számít (`0`).

---

🔗 [Romboló fegyverek](068_05_rombolo_fegyverek.md) →

⚜️ [Nyitóoldal](szabalyrendszer.md#6-harcrendszer-️)
