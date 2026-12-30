## Területlövés

Ha több íjász vagy nyílpuskás próbál egy területet megszórni, tehát nem direkt célzott lövést leadni, akkor egyszerűsített játékmechanikát alkalmazunk. Csak íjakkal és nyílpuskákkal alkalmazható.

```
K: Lövészek átlagos
   Íjászat / Lövészet
   harcmodor szintje ↓
```

⚜️ Minden területen tartózkodó **Célpont** egyénileg dob ugyanarra az **Alap** értékre, amit a KM számít ki!

```
Nehézség: 10
    vs
Alap + k20 + Pajzs
            (ha van, a lövészek
             felé tartva)

Alap =
  + Távolság / 10 ↓
  + Lövészek aránya
  - K
  - Vezető: Íjászparancsnok: (2 fokonként)
```

```
Pajzs
  +3: Kis pajzs
  +6: Közepes pajzs
  +9: Nagy pajzs
```

```
Lövészek aránya (célpontokhoz képest)
  +6: jelentősen kevesebben
  +3: kevesebben
   0: ugyanannyian
  -3: több lövész
  -6: sokkal többen
      (lövészosztag)
```

🔆 A pajzs kivételével minden módosító közös: elég egyszer összeadni, a KM pedig bemondja a célpontoknak. Körönként dobnak, amíg lövik őket és hatótávon belül vannak. Ne legyünk kegyetlenek, ha megvan a távolság és hőseink aktívan menekülnek, elég lehet `1-2` kör is.

🔆 Nyílpuskával az [újratöltés](075_nyilpuskak_ujratoltese.md) miatt alapesetben csak minden `2.körben` lőnek.

Kapcsolódik: [Vezető: Íjászparancsnok](fortelyok.harci/vezeto_ijaszparancsnok.md) fortély, ha van ilyen a lövészek közt.

### Találatok száma

```
Dobás végeredménye
(módosítókkal együtt)

10 vagy több : megúsztad
0-9          : 1 találat ért
0 alatt      : 2 találat ért
```

### Sebzés

A támadó csapat egységes fegyvertípust választ, minden találat ezzel sebez. Mesterfegyver és Erőbónuszok nem számítanak.

```
Sebzés találatonként =
  k20 + Választott fegyver sebzése
```

### ⚡Példa

`10` íjász lő `4` célpontra, `60` méterről. Az íjászok átlagos szintje `6`, parancsnokuk nincs.

```
Alap = -6
  +6: Távolság (60m / 10)
  -6: sokkal többen (lövészosztag)
  -6: K
```

```
Dobás: 17 - 6     = 11: megúszta
Dobás: 12 - 6     =  6: 1 találat
Dobás:  9 - 6 + 6 =  9: 1 találat
            (közepes pajzs)
Dobás:  3 - 6     = -3: 2 találat
```

---

🔗 [Távharc fegyverek](078_tavharc_fegyverek.md) →

⚜️ [Nyitóoldal](szabalyrendszer.md#7-távolsági-harcrendszer-)
