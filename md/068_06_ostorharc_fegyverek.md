## Ostorharc fegyverek

A lenti fegyverstatisztikák automatikusan generáltak a Szilánk saját [Fegyvergenerátorrával](068_10_fegyvergenerator.md).

<!-- tag: md_table_fegyver_start -->

```
Korbács
  TÉ: 3;  VÉ: 1;  SP: +3
  Sebesség: 7
  Hossz: 3
  Átütés: 0
  Erőlimit: 2
  Aktorok:
    botvég
  Sebzésjelleg: zúzó
  Sebzéstípus: elsődleges
  Forgatás: egykezes
  Felszerelés pont: 0
  Extrák:
    Fegyvertörésre alkalmatlan
    SFÉ dupla ellene
    Pajzs megkerülése
    Fegyvertörés-immunis
  Súly: átlagos;  Min Erő: -
  Megjegyzés: -
```

```
Ostor
  TÉ: 9;  VÉ: 7;  SP: +5
  Sebesség: 9
  Hossz: 9
  Átütés: 0
  Erőlimit: 3
  Aktorok:
    botvég
  Sebzésjelleg: zúzó
  Sebzéstípus: elsődleges
  Forgatás: egykezes
  Felszerelés pont: 0
  Extrák:
    Lefegyverzésre alkalmas
    Fegyvertörésre alkalmatlan
    SFÉ dupla ellene
    Beszorítható (nagyon)
    Pajzs megkerülése
    Fegyvertörés-immunis
    Manőver Távoltartás alkalmas
  Súly: átlagos;  Min Erő: -
  Megjegyzés: -
```

```
Ostorkard
  TÉ: 9;  VÉ: 7;  SP: +7
  Sebesség: 11
  Hossz: 9
  Átütés: 0
  Erőlimit: 99
  Aktorok:
    vágóél-íves-átlagos
  Sebzésjelleg: vágó-íves
  Sebzéstípus: elsődleges
  Forgatás: egykezes
  Felszerelés pont: 0
  Extrák:
    Önsebzés-kockázat: nagy
    Lefegyverzésre alkalmas
    Fegyvertörésre alkalmatlan
    Páncéltalant jobban sebez
    SFÉ dupla ellene
    Beszorítható (nagyon)
    Pajzs megkerülése
    Fegyvertörés-immunis
    Manőver Távoltartás alkalmas
  Súly: átlagos;  Min Erő: -
  Megjegyzés: Urumi néven is ismert.
```

<!-- tag: md_table_fegyver_end -->

<br />

### Ostorkard (Urumi)

Köz- és önveszélyes fegyver. Alacsonyabb [Mesterfegyver](fortelyok.harci/mesterfegyver.md) fortély ismeret esetén jó esély van rá, hogy magad is megsebezd.

A `k20` támadó dobás egyben esélydobás is: ha a lent leírt értékek vagy azok alá dobsz, akkor magadat is megsebzed. Ha "betalálsz", dobj rendes sebzést magad ellen.

```
k20 Sebzésdobás

Mf nélkül: 1-10
Mf: 1.fok: 1,2
Mf: 2.fok: -
Mf: 3.fok: -
```

- Nem lehet Alakzatharcban használni
- Hátulról támadó ellenfelek NEM kapják meg a harci helyzetből adódó bónuszokat!
