# Fegyverrel kapcsolatos helyzetek

Fegyver-specifikus harci helyzetek (státuszok).

## Fegyverviszony

A felek által forgatott fegyverek hosszának egymáshoz mért viszonya meghatározza, hogy melyik fél hogyan csökkent Védő Értéket. Tehát a VÉ csökkentés esetén igaz a "*A hosszabb fegyver jobb*" mondás - de ne feledjük, más-más szituációkban előnybe kerülhetnek a rövidebb fegyverek is, mint például a [Beszorítva](065_03_03_negativ_helyzetek.md#beszorítva) harci helyzet.

### ⚜️ Fegyverhátrány

Fegyvered mérete legalább `2 fegyverhossz-kategóriával` rövidebb ellenfeledénél.
A `VÉ` csökkentést tekintve hátrányban vagy a **Fegyverazonossághoz** képest, viszont vannak szituációk, mint például a [Fárasztó taktika](065_02_harci_taktikak.md#f%C3%A1raszt%C3%B3-taktika-), ahol korlátozó tényező lehet.

Hatás: [VÉ csökkentés](064_02_03_vedo_ertek_csokkentese.md) ↓

```
k20P
```

### ⚜️ Fegyverazonosság

Fegyvered azonos hosszú, vagy a különbség kevesebb, mint `2 fegyverhossz-kategória` ellenfeledénél. Ha egy karakter Fegyverazonosság helyzetben van, akkor nyilván ellenfele is csak abban lehet.

Hatás: [VÉ csökkentés](064_02_03_vedo_ertek_csokkentese.md) ↓

```
1 + k20P
```

### ⚜️ Fegyverelőny

Fegyvered mérete legalább `2 fegyverhossz-kategóriával` hosszabb ellenfeledénél. **Csak akkor** kerül valaki Fegyverelőnybe - és így a másik Fegyverhátrányba - ha ez a fegyverhossz-kategória különbség megvan.

Hatás: [VÉ csökkentés](064_02_03_vedo_ertek_csokkentese.md) ↓

```
2 + k20P
```

<br />

---

## Gyengébb kéz

```
Hátrány-1 TÉ dobásra
```

🔆 [Kétkezesség](fortelyok.harci/ketkezesseg.md) fortély: bármelyik kezeddel levonás nélkül tudsz harcolni - de csak `1` fegyverrel!

<br />

---

## Hajítás alkalmatlan fegyverrel

```
Hátrány-2 Sebzésdobásra
Hátrány-2 CÉ dobásra
Fegyver CÉ = 0
SP: fegyver eredeti sebzése - 5
```

⚡ Példa: hosszú kard hajítása

🔆 Mérsékelheti: [Alkalmatlan fegyver hajítása](fortelyok.tavharc/alkalmatlan_fegyver_hajitasa.md) fortély

---

## Hajítás nem dobásra készített tárgyakkal

```
Hátrány-1 CÉ dobásra
Hátrány-1 Sebzésdobásra

Fegyver CÉ = 0
SP: -5 + k20 (FP vagy ÉP: KM dönt)
```

⚡ Példa: sámli hajítása

🔆 Bővebben: [Nem dobásra készített tárgyak harcértékei](068_07_hajitofegyverek.md#-nem-dobásra-készített-tárgy)

🔆 Mérsékelheti: [Alkalmatlan tárgyak hajítása](fortelyok.tavharc/alkalmatlan_targyak_hajitasa.md) fortély

<br />

---

## Képzetlen fegyverhasználat

→ [Harcmodor képzettségek és Bónuszaik](062_02_harcmodor_kepzettsegek_es_bonuszaik.md)

🔆 `3.szint` alatti kapcsolódó [Harcmodor](kepzettsegek.primer/harci/harcmodor.md) képzettségnél

<br />

---

## Pusztakezes harc

Egy fegyvertelen harcos jelentős hátrányban van egy fegyveressel szemben, ezért negatívak a [Puszta kéz](068_02_kozelharci_fegyverek.md) harcértékei.

```
Puszta kéz harcértékei

KÉ: -3, TÉ: -3, VÉ: -3
```

🔆 Kapcsolódik:

- [Természetes fegyver](fortelyok.harci/termeszetes_fegyver.md) fortély
- [Belharci helyzet](065_03_02_semleges_helyzetek.md#belharci-helyzet), ahol a Puszta kéz harcértékei `0`-ra emelkednek és járnak a **Belharcból** eredő esetleges módosítók is.

🔆 A **Puszta kéz** "egykezes" fegyvernek számít, tehát **nem** lehet vele **Kétkezes harcot** folytatni

<br />

---

## Sebzéstípusok

### ⚜️ Sebzéstípus: elsődleges

```
Sima Sebzésdobás
```

Fegyvered elsődleges [sebzési jellegével](068_01_04_fegyverek_sebzese.md) támadsz. Például a **Hosszú kard** esetén:

```
Elsődleges sebzéstípus == vágó-egyenes jelleg
```

### ⚜️ Sebzéstípus: másodlagos

```
Hátrány-1 Sebzésdobásra
```

Fegyvered másodlagos sebzési jellegével támadsz. Például a **Hosszú kard** esetén:

```
Másodlagos sebzéstípus == szúrás jelleg
```

### ⚜️ Sebzéstípus: alkalmatlan

```
Hátrány-2 Sebzésdobásra
```

Fegyvered nem erre a sebzési jellegre lett kialakítva. Például a **Hosszú kard** esetén:

```
Alkalmatlan sebzéstípus == zúzás jelleg
```

---

🔗 [Harci helyzetek](065_03_00_harci_helyzetek.md) ↑

⚜ [Nyitóoldal](szabalyrendszer.md#6-harcrendszer-️)
