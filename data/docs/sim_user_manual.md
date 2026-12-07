# Szilánk RPG headless szimulátor - felhasználói kézikönyv

Ez a kézikönyv annak szól, aki egy AI agenttel (pl. Claude Code) akar szabályt tesztelni a Szilánk RPG-ben: próbát dobatni,
szituációt kipróbálni, párbajt vagy csapatcsatát lejátszatni, sok harcból statisztikát kérni. A szimulátor (sim) ugyanazt a
szabálykódot és játékadatot használja, mint a webes karakteralkotó, csak böngésző nélkül.

Kapcsolódó doksik:
- `SIM_START.md` - rövid belépő az AI-nak (ha egy agentet a simre indítasz, elég ezt megadnod: "olvasd el a data/docs/SIM_START.md-t")
- `sim_agent_manual.md` - az agentnek szóló kézikönyv (ezt olvassa az AI; neked csak akkor kell, ha a részletek érdekelnek)
- `sim_spec.md` - a pontos mező-referencia (lépések, napló, CLI, MCP eszközök)
- `data/schemas/csapat.yaml` - a csapatfájl sémája

---

## 1. Mire jó

- **Szabálytesztelés GUI nélkül**: egy próba, egy szituáció vagy egy teljes csata kiszámolása a hivatalos szabálykóddal.
- **Visszajátszható**: minden lépés naplóba kerül a kockadobásokkal együtt. A napló később újrajátszható - ha egy szabály
  változik, kiderül, mely eredmények térnek el.
- **Statisztika**: ugyanazt a csatát több százszor lejátssza (Monte Carlo), és megmondja a győzelmi arányt, a harcok hosszát,
  ki hányszor esett ki.
- **Vegyes csapatok**: teljes karakterekből álló csapatok (pl. kalózok és városőrök) - az AI-val generáltathatod is őket.
- **Kapcsolat a webappal**: a webappból mentett karakter JSON betölthető, és a sim végállapotából karakter JSON exportálható,
  amit a webapp visszatölt.

---

## 2. Előkészítés (egyszer)

Kell: a `szilank.code` repó, Node 20 vagy újabb (ajánlott 22), és a webapp függőségei.

```bash
cd web/karakter
npm ci
```

### 2.1 Claude Code (ajánlott)

A repó gyökerében van egy `.mcp.json`, ami a `szilank-sim` MCP szervert írja le. Ezért:

1. Indítsd a Claude Code-ot a repó gyökeréből (`cd szilank.code && claude`).
2. Az első indításkor rákérdez, engedélyezed-e a projekt MCP szerverét (`szilank-sim`) - engedélyezd.
3. Ellenőrzés: `/mcp` - a `szilank-sim` legyen „connected”. Induláskor a szerver maga lefordítja a simet (~3 mp).

Ha a szerver nem tud elindulni (hiányzik a `node_modules`, túl régi a Node, vagy elbukik a fordítás), akkor is elindul, de
csak egy `szilank_sim_nem_elerheto` eszközzel, amelynek leírása megmondja az okot és a teendőt. Ilyenkor kérdezd meg az
agentet: „Mi a baj a szilank-sim szerverrel?” Javítás után: `/mcp` → a szerver újraindítása.

### 2.2 Más MCP-kliens (pl. Claude Desktop)

A kliens konfigurációjába (Claude Desktop: `claude_desktop_config.json`) vedd fel, **abszolút útvonallal**:

```json
{
  "mcpServers": {
    "szilank-sim": {
      "command": "node",
      "args": ["/Users/<te>/repo/szilank.code/web/karakter/scripts/sim-mcp-start.mjs"]
    }
  }
}
```

A konfigban az útvonal abszolút legyen. A promptokban viszont a repón belüli fájlokra relatív útvonal is jó (pl.
`data/karakter/test_karakter2.json`): a szerver ezeket mindig a repó gyökeréhez képest érti, bárhonnan indítja a kliens. A
repón kívüli munkamappát (`~/szilank-sim-munka/`) abszolút útvonallal add meg.

### 2.3 MCP nélkül

Ugyanez parancssorból: `cd web/karakter && npm run sim:build`, majd `node dist-sim/sim.mjs <parancs> ...`
(l. `sim_agent_manual.md` 4. fejezet). Az agent MCP nélkül is tudja használni a parancssort, csak lassabban.

### 2.4 Hová kerüljenek a fájlok

A forgatókönyveket, csapatfájlokat és naplókat **ne a repóba** írasd, hanem egy külön munkamappába (pl.
`~/szilank-sim-munka/`). A repóban csak a regressziós („golden”) naplók élnek (`web/karakter/src/sim/__golden__/`).
Érdemes a promptba beleírni: „a fájlokat a ~/szilank-sim-munka/ mappába tedd”.

---

## 3. Mit tud a sim

| Terület | Mit számol | Megjegyzés |
|---|---|---|
| Próbák | Tulajdonságpróba, Képzettségpróba (célszámra vagy rejtett célszámra), Előny / Hátrány, kiterjesztő fortélyok, helyzetfüggő módosítók, összetett próba, Vállalás | md/030 |
| Ellenpróba | két próba egymás ellen, összetett ellenpróba (3 / 5 / ... kör), döntetlen | md/030_06_01 |
| Szituációk | az md/150 szituációk gépi próbái (nehézség-tábla, nevesített módosítók, ellenfél) | 33 / 47 szituációnak van gépi próbája, a harciakhoz lépés-recept |
| Közelharc | kezdeményezés, támadási sor, TÉ / VÉ, VÉ-csökkentés, sebzés, páncél, SFÉ, ÉP, S4 próba, haldoklás, Kaszabolás, taktikák, harci helyzetek, Fegyverelőny / -hátrány, Közrefogás (csapatban automatikus) | md/063-065 |
| Manőver | fázisonként (Megakasztás / Végrehajtás / Ellenpróba), követelmények, MP, helyzetfüggő módosítók, gépi hatás | md/066 |
| Távharc | lövés (szorzók, Lövéskitérés, Célzó dobás), lövésszám, nyílpuska-újratöltés, Páros hajítás, Területlövés | md/07x |
| Automatikus harc | körök végig, amíg egy oldal marad; minden harcost a beépített AI, egy egyszerű „mindig támad” irányító, vagy te (az agenten keresztül) irányít | |
| Monte Carlo | N harc egymás utáni seedekkel: győzelmi arány, körszám, harcosonkénti és oldalankénti túlélés, döntések gyakorisága | hívásonként max. 500 harc |
| Lények | élőholt / szörny regeneráció kör elején: teljes VÉ, ÉP / kör (a karakter `lény_regeneráció` mezője; a webappban a Harc fülön, az ÉP-tábla alatti „Regeneráció” lenyitóban állítható) | md/064_02_09 |
| Csapatok | csapatfájl teljes karakterekkel, szereppel, NJK-fajtával (átlag NJK: 0 MP); keret-ellenőrzés (KP, tulajdonságpont, képzettség-szint, CM, HM, fortély-fok és fortély-követelmények) | `ellenoriz` |
| Napló | mentés, visszajátszás (regresszió), állapot lekérése bármelyik lépés után, karakter export a webappba | |

**Amit (még) nem modellez:** mozgás és pozíció a térben (a Közrefogás ezért közelítés), Harci láz, lovas harc
döntései, csatamágia, egyes manőverek feltételes hatásai (ezeket kézzel lehet beállítani).

---

## 4. Hogyan promptolj

Általános tanácsok:
- **Mondd meg, kik vesznek részt**: melyik karakterfájl (a webappból mentett JSON, vagy `data/karakter/test_karakter2.json`),
  mi változzon rajta (fegyver, páncél, Erő...), vagy kérj generált csapatot.
- **Mondd meg, mit akarsz tudni**: egy konkrét dobás eredményét és levezetését, vagy statisztikát (hány harcból).
- **Tiszta lap**: a tesztkarakter sebekkel és státuszokkal van elmentve. Ha sértetlenül induljanak, mondd: „tiszta lappal”.
- **Ismételhetőség**: ha ugyanazt az eredményt akarod újra látni, adj meg seedet („seed 42”), és kérd a napló mentését.
- **Levezetés**: kérheted, hogy az agent a napló alapján magyarázza el, miből jött ki egy szám (TÉ, VÉ, sebzés, módosítók).

### 4.1 Képzettségpróba

> Töltsd be a `data/karakter/test_karakter2.json`-t „a” néven, tiszta lappal. Dobass vele Akrobatika képzettségpróbát
> Ügyességgel, 12-es nehézségre. Mutasd a célszámot, a dobást és hogy sikerült-e.

> Ugyanez Előny-1-gyel, és csúszós talajon (helyzetfüggő módosító).

> Dobass Észlelés + Érzékenység próbát rejtett célszámmal.

> Nyomozás próba Intelligenciával, 12-es nehézség, a Kihallgatás fortéllyal mint kiterjesztéssel. Mi a különbség, ha a
> karakternek nincs meg a fortély?

### 4.2 Tulajdonságpróba, összetett próba

> Erő tulajdonságpróba 8-as nehézségre „a”-val.

> Mászás összetett képzettségpróba (Ügyesség, Edzettség, Erő) a mászás szituáció példája szerint.

### 4.3 Ellenpróba

> Két karakter: „a” és „b” (mindkettő a tesztkarakter, „b” Ügyessége 5). Gyorsaság-ellenpróba közöttük, egyszeri, majd
> összetett, 3 körös. Ki nyert?

> Képzettség-ellenpróba: „a” Lopakodás-rejtőzés + Ügyesség, „b” Észlelés + Érzékenység ellen.

### 4.4 Szituáció (md/150)

> Milyen szituációkhoz van gépi próba? Listázd azokat, amelyek az Akrobatikát használják.

> Játszd le a kötéltánc szituációt „a”-val, átlagos szélben.

> A `lopas_kirablas` szituáció: a kalóz-1 lop, az őrmester figyel (Érzékenységgel). A kalóz használja a Bűvészet
> kiterjesztést, az őr a Keresés-rejtést.

### 4.5 Párbaj (1:1), lépésenként

> Készíts forgatókönyvet a ~/szilank-sim-munka/ mappába: „a” a tesztkarakter Kard, lovaggal, „b” ugyanaz Kard, kétkezessel
> és Erő 5-tel. Tiszta lappal, seed 7. Játsszatok le egy kört lépésenként: kezdeményezés, aztán a támadási sor szerint
> mindenki támadja a másikat. Minden támadás után írd ki a TÉ-t, a VÉ-t, a VÉ-csökkentést vagy a sebzést.

> Most „a” vegye fel a Támadó 2 taktikát, „b” a Védőt, és még egy kör.

> Mentsd a naplót, és add meg „b” karakter JSON-ját a végállapotban, hogy a webappba betölthessem.

### 4.6 Párbaj automatikusan

> Ugyanez a két karakter: játsszon le egy teljes harcot a beépített AI, maximum 20 kör. Ki nyert, hány kör alatt, milyen
> taktikákat és manővereket használtak?

### 4.7 Te irányítasz egy harcost

> Teljes harc, de „a”-t én irányítom: minden kör elején kérdezz meg, akarok-e taktikát váltani, és minden támadásnál, kit
> támadok (vagy manővert, passzt). „b”-t a beépített AI vezeti.

Az agent ilyenkor minden döntésnél megmutatja a helyzetet (ÉP, VÉ, taktikák, elérhető manőverek) és a válaszodra lép.

### 4.8 Manőver, távharc

> „a” próbálja ki a Lefegyverzést „b” ellen 2 MP-vel; „b” 1 ellen-MP-t tesz. Fázisonként mutasd az eredményt.

> „b” íjász, az íja a hátán; „a” kardos 6 méterről rátámad. Ki kezd? (Lövész nyúl a fegyveréért: „a” KÉ-je −6, „b”
> Hátrány-1 a KÉ dobásra.) Utána a kör lejátszása.

> „a” íjjal lő „b”-re 30 méterről, „b” fut. Mennyi a szorzó, a Célzó dobás, és talált-e? Utána Lövéskitérés-próbával is.

### 4.9 Csoportos összecsapás

Egyszerű, egy karakterfájlból:

> Készíts forgatókönyvet: 0. oldal: három harcos a tesztkarakterből (Kard, lovag; Kard, rövid; Kard, kétkezes Erő 5),
> 1. oldal: kettő (Kard, másfélkezes; Kard, lovag). Futtass 200 harcot tiszta lappal, és foglald össze oldalanként és
> harcosonként.

Generált csapatokkal:

> Generálj két csapatot a data/schemas/csapat.yaml szerint a ~/szilank-sim-munka/ mappába: az egyikben 5-9. szintű kalózok,
> a másikban 6-8. szintű városőrök vegyes fegyverzettel és egy 11. szintű városőr parancsnokkal. Teljes karakterek:
> szerephez illő képzettségek, nem harci és kiterjesztő fortélyok, a KP-keret közel teljesen elköltve. Ellenőrizd őket
> (ellenoriz), javítsd, amíg nincs keret-túllépés, aztán futtass 300 harcot közöttük.

> Melyik őr esik ki a legtöbbször? Mi változik, ha a kalózok kapitánya 11. szintű?

A sim csapatharcban magától alkalmazza a Közrefogást: akit egy körben két vagy több ellenfél támad közelharcban, annak a
Fegyverelőnye semleges lesz.

### 4.10 Statisztika, összehasonlítás

> Ugyanaz a két karakter, de „b” háromféle fegyverrel (Kard, kétkezes / Alabárd / Buzogány, egykezes): mindhárom
> változatból 500 harc, tiszta lappal. Táblázatban: győzelmi arány, átlagos körszám.

> Mennyit számít a lánc páncél? Ugyanaz a párbaj „b”-n páncéllal és anélkül, 500-500 harc.

Nagy csapatoknál egy harc kb. 1 másodperc, ezért egy hívás legfeljebb 500 harcot fut; többet az agent részletekben kér.

### 4.11 Regresszió szabályváltozás után

> Itt van egy korábban mentett napló (~/szilank-sim-munka/parbaj.naplo.json) és a forgatókönyve. Játszd vissza a mai
> szabályokkal: van-e eltérés, és ha igen, melyik lépésnél és miben?

---

## 5. Amit az eredményben kapsz

- **Egy lépés naplóbejegyzése**: a lépés, a kockadobások, az eredmény (célszám, összeg, siker; harcnál TÉ, VÉ, sebzés,
  fegyverviszony, közrefogás...) és az állapotváltozások (sebek, VÉ-csökkenés, státuszok).
- **Jelenet**: kör, ki következik, harcosonként ÉP, TÉ, VÉ, KÉ, fegyver, taktikák, helyzetek, MP, elérhető manőverek.
- **Harc vége**: győztes oldal, körszám, harcosonként halott / harcképtelen / maradék ÉP.
- **Monte Carlo**: győzelmi arány, körszám-eloszlás, oldalanként talpon maradók és kiesettek, harcosonkénti túlélés,
  taktikák és manőverek gyakorisága (sikerarány).
- **Ellenőrzés (csapat)**: tagonként KP / primer KP / tulajdonságpont (elköltött / keret), keret-túllépések, fő harcértékek.

Ha valami gyanús, kérd meg az agentet, hogy a napló alapján vezesse le - a napló minden dobást és módosítót tartalmaz, így
pontosan visszakövethető.

---

## 6. Hibakeresés

| Tünet | Teendő |
|---|---|
| `/mcp`-ben a `szilank-sim` nincs ott | A Claude Code-ot a repó gyökeréből indítsd; a `.mcp.json` ott van. |
| Csak a `szilank_sim_nem_elerheto` eszköz látszik | A leírása megmondja az okot (pl. `cd web/karakter && npm ci`), utána `/mcp` → újraindítás. |
| „ismeretlen mező” / „nincs ilyen mező” hiba | Elgépelt mező a lépésben vagy a módosításban - az agent ebből javít, szólj neki. |
| „most X következik” | Kezdeményezés után csak a soron következő harcos léphet. |
| Keret-túllépés figyelmeztetés betöltéskor | A karakter több KP-t / tulajdonságpontot költ, mint amennyi a szintjén jár. Kérd az `ellenoriz`-t, és javíttasd. |
| A visszajátszás eltérést mutat | A szabály vagy az adat megváltozott a napló óta - az eltérés a változás hatása (vagy hiba). |
| A Monte Carlo hívás túl hosszú | Kevesebb harc egy hívásban (pl. 100), több részletben. |
