# Fegyverstatisztikák

Kiszámolt, végleges fegyver harcértékek és tulajdonságok a fegyver alapértelmezett Idea fokozatán (`default_idea`). Ezek az értékek jelennek meg a fegyver-fejezetekben, több Aktor esetén Aktoronként bontva.

Néhány kivételtől eltekintve a fegyverek értékei a Szilánk [Fegyvergenerátorral](068_10_fegyvergenerator.md) készültek.

## ⚜️ Fegyverhossz kategóriák

```
0, 1, 2, 3, 5, 7, 9, 12
```

A **Hossz** mező a fegyver fegyverhossz-kategóriája. A fegyverek mérete **fegyverhossz-kategóriákba** sorolható (`0`-`12`, a kategóriaszám nő a fegyver méretével). Ez a kategória-szám (nem fizikai hosszmérték) adja meg a [Fegyverviszony](064_02_03_vedo_ertek_csokkentese.md) (Fegyverelőny/Fegyverhátrány/Fegyverazonosság) kiszámításának alapját.

```
0. kategória
- Kemény, tompa tárgy (Kő)
- Kés

1. kategória
- Tőr

2. kategória
- Romboló fegyverek
- Rövid kard
- Buzogány
- Csatabárd

3. kategória
- Hosszú kard
- Rapír
- Furkósbot
- Csatacsákány

5. kategória
- Másfélkezes kard

7. kategória
- Kétkezes kard
- Hosszú bot

9. kategória
- Lándzsa (másfélkezes)
- Alabárd (kétkezes)

12. kategória
- Pika (kétkezes)

Kivételek
- Garott: -1
- Kopja (harci, torna): 4
```

## ⚜️ Aktorok

```
Zúzó felületek
  → botvég
  → buzogányfej-tompa
  → buzogányfej-szöges
  → ököl
  → vasököl

Szúró felületek
  → pengehegy-apró
  → pengehegy-tőr
  → pengehegy-kard
  → pengehegy-rejtett

Lándzsahegyek
  → lándzsahegy-rövid-átlagos
  → lándzsahegy-rövid-széles
  → lándzsahegy-rövid-keskeny
  → lándzsahegy-tőrhossz
  → lándzsahegy-rövidkardhossz
  → lándzsahegy-hosszúkardhossz

Vágóélek (egyenes)
  → vágóél-egyenes-rövid
  → vágóél-egyenes-átlagos
  → vágóél-egyenes-nagy

Vágóélek (íves)
  → vágóél-íves-rövid
  → vágóél-íves-átlagos
  → vágóél-íves-nagy

Egyéb
  → kampós
```

A fegyver sebzésmódjai (pl. pengehegy, vágóél, buzogányfej). Egy több-módú fegyver (pl. kard szúr és vág) több sorban szerepel, Aktoronként.

## ⚜️ Sebzésjelleg

```
→ szúró
→ vágó-egyenes
→ vágó-íves
→ zúzó
```

```
FP (speciális)
 → Puha ütőfelület jellemzője (pl. Ököl)
 → A sebzés FP (ÉP helyett)
 → Minden 5. pont ÉP seb
```

## ⚜️ Sebzéstípus

```
→ elsődleges
→ másodlagos (Hátrány-1 Sebzésdobásra)
```

A sebzésmód rangja. `elsődleges` = alap mód (nincs büntetés); `másodlagos` = bejelentés után `Hátrány-1 Sebzésdobásra` (lehet több is). Lásd: [Fegyverek sebzése](068_01_04_fegyverek_sebzese.md#️-sebzéstípusok).

## ⚜️ TÉ / VÉ

A fegyver Támadó- és Védő Értéke.

## ⚜️ SP

A fegyver Sebzése (`k20 + X`).

## ⚜️ Erőbónusz limit

A sebzésbe (`SP`) extrán fordítható **Erő** Tulajdonság felső plafonja.\
Egyes fegyvereknél hiába magas az Erő értéke, egy bizonyos értéknél több **Erőbónuszt** nem kaphat velük a karakter. Ezek az egyedi limitek is szerepelnek a fegyverek statisztikáiban, valamint a [Szilánk webapp](https://kaktusztea.github.io/szilankrpg/) is kalkulál vele a Sebzés `SP` értékének meghatározásánál.

```
"Nincs limit" jelölése:
→ Fegyver Erőbónusz limit: 99
```

### ⚡Példa Erőbónusz limitre

```
→ Erő: +5
→ Fegyver Erőbónusz limit: +3

SP bónusz: csak +3
(erre a fegyverre)
```

## ⚜️ Átütés

```
Aktuális SFÉ = Páncél SFÉ - Átütés
```

A megtámadott páncél `SFÉ`-jéből levonandó érték. A legtöbb fegyvernél ez `0`.\
Jellemzően a kis területre nagy erőt koncentráló fegyverek jellemzője (⚡ példa: Csákány).

## ⚜️ Sebesség

```
4..12 érték

99: speciális, legfeljebb
    1 tám/kört tesz lehetővé
```

A fegyver forgatási Sebessége, ami a [támadások számára](063_04_tamadasok_szama_fegyverrel.md) van hatással (magasabb érték = lassabb fegyver).

## ⚜️ Forgatás

```
→ egykezes
→ másfélkezes
→ kétkezes
```

A fegyver forgatás-kategóriája.

## ⚜️ Felszerelés pont

A fegyver [Felszerelés keretet](010_03_06_felszereles.md) terhelő pontja.

## ⚜️ Akadály

Csak akkor szerepel, ha nem `0`. Az itt megadott [Akadály állapotot](010_03_07_akadaly.md) váltja ki a fegyver, ha egész nap cipeled. Harcértéket nem módosít.

## ⚜️ Extrák

Speciális, feltételekhez kötött tulajdonságok, hatások. Leírásukat lásd: [Fegyver Extrák](068_01_03_fegyver_extrak.md).

## ⚜️ Használat

Csak annál a fegyvernél szerepel, amelyiknek használati követelménye van (pl. Garott, Kopják, hárítófegyverek). Minden sorának teljesülnie kell, különben a fegyverrel **nem lehet támadni**.

Kivétel a pajzs: a [Pajzshasználat](fortelyok.harci/pajzshasznalat.md) fortély nélkül is használható, csak rosszabbul (`TÉ` levonás, fele `VÉ`), a fortélynál leírt fokozatok szerint.

A hárítófegyverek [Hárítófegyver használat](fortelyok.harci/haritofegyver_hasznalat.md) fortély nélkül `0` `VÉ`-t adnak, támadni pedig egyáltalán nem lehet velük.

Ugyanilyen követelmény a **Min Erő** is, csak külön mezőben: hiánya `Hátrány-1` a Támadó dobásra, lásd [Fegyverek Erő követelménye](064_02_06_erobonusz_erolimit.md#fegyverek-erő-követelménye).

---

🔗 [Fegyver Idea](068_01_02_fegyver_idea.md) →

⚜️ [Nyitóoldal](szabalyrendszer.md#6-harcrendszer-️)
