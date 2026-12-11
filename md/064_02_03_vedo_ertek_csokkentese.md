## Védő Érték csökkentése (TÉ < VÉ)

Harcban sikertelennek számít támadásod, ha a **Támadó dobásod** végső értéke nem éri el ellenfeled **Védő Értékét**.

Ebben az esetben viszont ideiglenesen **csökkented ellenfeled Védő Értékét** - a fáradást szimulálva, hiszen a harc, a védekezés komolyan igénybe veszik az védekező figyelmét, szellemi képességeit és állóképességét. Minél tovább tart a harc, annál veszélyesebbé válik a harc a folyamatosan csökkenő `VÉ` csökkenés miatt.

Egy tapasztalt harcos magasabb `Védő Értékkel` indul, így ő tovább képes magas szinten teljesíteni, de például több ellenfél ellen ő is hamar kifulladhat - mindenki folyamatosan csökkent rajta Védő Értéket - és váratlan vereséget szenvedhet.

Az, hogy milyen mértékben csökkented ellenfeled `Védő Értékét`, az fegyvereitek fegyverhossz-kategória-különbségétől függ. Értelemszerűen a nagyobb fegyverhossz-kategóriával rendelkező előnyben van. A fegyverméretekről bővebben [itt olvashatsz](068_01_00_fegyverek_altalanos_szabalyai.md).

A fentiek adminisztrálása elsőre plusz teherként tűnhet fel, valójában viszont a csökkenő `VÉ` rövidebb harcokat eredményez - főleg több ellenfél ellen küzdve, ami gyors vereséghez vezethet.

A `k20P` értékét a sikertelen Támadó dobás `k20` kockájáról olvasod le (Előny/Hátrány esetén a számító kockából), nincs külön dobás. Lásd: [Szimbólumok → k20P](006_szimbolumok_jelzok.md).

Az aktuális fegyverméretek különbségét [Harci helyzetekkel](065_03_04_fegyver_harci_helyzetek.md) (harci státuszokkal) modellezzük.

### ⚜️ [Fegyverhátrány](065_03_04_fegyver_harci_helyzetek.md#️-fegyverhátrány)

- Fegyvered mérete legalább `2 fegyverhossz-kategóriával` rövidebb ellenfeledénél
- VÉ csökkentés: `k20P`

### ⚜️ [Fegyverazonosság](065_03_04_fegyver_harci_helyzetek.md#️-fegyverazonosság)

- A felek fegyverhossz-kategóriáinak különbsége kisebb `2 kategóriánál`
- VÉ csökkentés: `1 + k20P`

### ⚜️ [Fegyverelőny](065_03_04_fegyver_harci_helyzetek.md#️-fegyverelőny)

- Fegyverméret-különbség legalább `+2` fegyverhossz-kategória
- VÉ csökkentés: `2 + k20P`
- ⚡ Példa: **Hosszú kard**  vs. **Tőr**
- ⚡ Példa: **Alabárd** vs **Hosszú kard**

---

### Több támadó és harci taktikák jelentősége - a VÉ csökkentés fényében

A `VÉ` csökkentéses rendszer előnye, hogy a több támadó okozta fenyegetés sokkal fajsúlyosabb lesz, hiszen többen, sokkal gyorsabban "leverik" a karakter aktuális **Védő Értékét**. A támadások száma is sokat számít, részben a `VÉ` csökkentés szempontjából, másrészt a sokkal erősebb, több támadással rendelkező karakternek jó esélye van az első körben elintéznie gyengébb ellenfelét, még ha annak magas is a **Védő Értéke** (első egy/két támadás `VÉ`-t csökkent, aztán találat).

Megnő a [Támadó/Védő taktika](065_02_harci_taktikak.md#támadó-taktika) jelentősége is. Egy sebesült harcos ellen jó lehet a **Támadó taktika**, bár megvannak a veszélyei is, váratlan vereséghez is vezethet. A harc elején pedig – ha az idő engedi – hasznos lehet a védekezést preferáló taktikát választani, kivéve, ha nem sietős az ellenfél elintézése. A megfelelő harcmodorok kombinálása is színessé, izgalmassá teszi a küzdelmet.

---

### VÉ csökkenés mérséklése

🔆 Az áldozat VÉ csökkenését a [Harcos Elme](fortelyok.harci/harcos_elme.md) fortély tanulása képes mérsékelni.

---

🔗 [Találat](064_02_04_talalat.md) →

⚜️ [Nyitóoldal](szabalyrendszer.md#6-harcrendszer-️)
