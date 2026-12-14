## Ostorharc fegyverek

A lenti fegyverstatisztikák automatikusan generáltak a Szilánk saját [Fegyvergenerátorrával](068_10_fegyvergenerator.md).

<!-- tag: md_table_fegyver_start -->

| Fegyver   | Aktorok             | Sebzésjelleg | Sebzéstípus |  TÉ |  VÉ |   SP | Erőlimit | Átütés | Sebesség | Forgatás | Hossz | Felsz.pont | Extrák                                                                                                                                                                                                                                  | Megj.                  |
| --------- | ------------------- | ------------ | ----------- | --: | --: | ---: | -------: | -----: | -------: | -------- | ----: | ---------: | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| Korbács   | botvég              | zúzó         | elsődleges  | `3` | `1` | `+3` |      `2` |    `0` |      `7` | egykezes |   `3` |        `0` | Fegyvertörésre alkalmatlan; SFÉ dupla ellene; Pajzs megkerülése; Fegyvertörés-immunis                                                                                                                                                   |                        |
| Ostor     | botvég              | zúzó         | elsődleges  | `9` | `7` | `+5` |      `3` |    `0` |      `9` | kétkezes |   `9` |        `2` | Lefegyverzésre alkalmas; Fegyvertörésre alkalmatlan; SFÉ dupla ellene; Beszorítható (nagyon); Pajzs megkerülése; Fegyvertörés-immunis; Manőver Távoltartás alkalmas; Felszerelés: 2                                                     |                        |
| Ostorkard | vágóél-íves-átlagos | vágó-íves    | elsődleges  | `9` | `7` | `+7` |     `99` |    `0` |     `11` | kétkezes |   `9` |        `2` | Önsebzés-kockázat: erős; Lefegyverzésre alkalmas; Fegyvertörésre alkalmatlan; Páncéltalant jobban sebez; SFÉ dupla ellene; Beszorítható (nagyon); Pajzs megkerülése; Fegyvertörés-immunis; Manőver Távoltartás alkalmas; Felszerelés: 2 | Urumi néven is ismert. |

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
