# Szilánk RPG headless sim - belépő AI agenteknek

Olvasd el ezt elsőként (~5 perc). Utána csak azt a fejezetet nyisd meg a részletes kézikönyvből
([sim_agent_manual.md](sim_agent_manual.md)), amire a feladatodhoz szükséged van. Lásd a 3. pontot.

**Mi ez?** A Szilánk RPG szabályrendszerét a webapp GUI-ja nélkül játssza le: próbákat, szituációkat, közelharcot,
manővert, távharcot, teljes csatát, Monte Carlo statisztikát. A webapp **saját szabálymotorját** hívja
(`web/karakter/src/engine/`), ezért ugyanazt számolja, mint az app. A futás egy **kiinduló állapotból** (forgatókönyv) és
**lépések** sorából áll. Minden lépésből napló-bejegyzés lesz. A kockákat a `seed` adja, így a futás **determinisztikus**.

---

## 1. Melyik csatornát használd

| Ha... | Akkor |
|---|---|
| az eszközeid között van `szilank-sim` MCP szerver (eszközök: `betolt`, `lepes`, `nezet`, `allapot`, `harc_indit`, `harc_valasz`, `monte`, `kombo`, `ellenoriz`, `replay`, `naplo_mentes`) | Azt használd. A világot munkamenetben tartja. Relatív útvonal = a repó gyökeréhez képest. Kézikönyv: 11. fejezet. |
| csak `szilank_sim_nem_elerheto` eszközt látsz | A szerver nem indult. Az eszköz leírása megmondja az okát (pl. `npm ci` kell). Szólj a felhasználónak. |
| van shelled (nincs MCP) | CLI: `cd web/karakter && npm run sim:build` (egyszer, ~3 s), utána `node dist-sim/sim.mjs <parancs>`. |

Friss clone után előbb: `cd web/karakter && npm ci` (Node >= 20).

---

## 2. Próbáld ki (1 perc, CLI)

A `web/karakter` mappából. Ez a repó golden forgatókönyve: két azonos, 10. szintű karakter.

```bash
FK=src/sim/__golden__/harc-alap.forgatokonyv.json
printf '%s\n' '{"lépés":"kör_eleje"}' '{"lépés":"kezdeményezés"}' '{"lépés":"támadás","ki":"b","cél":"a"}' \
  | node dist-sim/sim.mjs step $FK --tiszta --naplo /tmp/pelda.naplo.json
node dist-sim/sim.mjs nezet $FK /tmp/pelda.naplo.json --tiszta     # ki következik, harcosonként TÉ / VÉ / ÉP ...
node dist-sim/sim.mjs monte $FK --n 50 --tiszta                    # 50 automatikus harc: JSON a stdout-on, összefoglaló a stderr-en
```

- A `step` minden bemeneti sorra egy napló-bejegyzést ír ki (JSON). Itt az utolsó a támadás: `támadóÉrték` 58,
  `védőVÉ` 65, `kimenet: nem_talált`. A célon VÉ-csökkentés lesz.
- Ha `"ki":"a"`-val próbálod, ezt kapod: `{"hiba":"most \"b\" következik (1. támadás)"}`. Ez a sim tipikus viselkedése:
  szigorú, és a hibaüzenet megmondja, mi a helyes.
- A `figyelmeztetés - keret-túllépés` sor a stderr-en a tesztkarakter miatt jön, ártalmatlan.
- `--tiszta`: a harcosok seb, helyzet és taktika nélkül indulnak. Ha bekapcsoltad, minden további hívásnál add meg,
  különben a napló nem játszható vissza.

---

## 3. Feladat → hova olvass tovább (sim_agent_manual.md)

| Feladat | Fejezet |
|---|---|
| Forgatókönyv írása, karakter betöltése, `módosít`, NJK | 3. |
| Csapat generálása (heterogén karakterek, KP-keretek, `ellenoriz`) | 3.1 |
| CLI parancsok (`run`, `step`, `auto`, `monte`, `kombo`, `nezet`, `allapot`, `replay`, `ellenoriz`) | 4. |
| Egy konkrét lépés mezői (próba, szituáció, támadás, manőver, lövés, `beállít`...) | 5. (gyors), teljes mezőlista: [sim_spec.md](sim_spec.md) |
| Saját harcos irányítása teljes csatában, a többit az AI viszi (**fő mód agentnek**) | 6. (kérdés-válasz protokoll, `jelenet`, taktikai repertoár) |
| A beépített ellenfél-AI viselkedése (kihasználható) | 7. |
| Mire figyelj, gyakori hibák | 8. |
| Mit NEM modellez a sim (ott te vagy a KM) | 9. |
| Karakter oda-vissza a webapp és a sim között | 10. |
| MCP eszközhívások menete | 11. |
| Tömeges, szituációs teszt: terep, felállás, agent-csapat (KM + 4 JK) | 12. |

---

## 4. Aranyszabályok

1. **Olvasd el a hibaüzenetet**, mielőtt újrapróbálod. Szinte mindig felsorolja a helyes értékeket: id-ket, ágakat, azt,
   hogy ki következik.
2. **Egy lépés = egy döntés.** A kör menetét és a támadási sorrendet a sim tartja. Kezdeményezés után csak a sor elején
   álló harcos léphet. Hogy ki az: `nezet` → `következő`.
3. **Nevek és id-k:** a taktikát és a harci helyzetet a `session`-ben **név** szerint add meg (`"Támadó"`,
   `"Földön fekve"`). A manővert és a szituációt **id** szerint (`"lefegyverzés"`, `"eses_magasbol"`). A forrás:
   `data/tables/*.json`.
4. **A kocka nem a tiéd.** A `dobások` mezővel kényszeríthetsz kockát, de csak "mi lett volna, ha" vizsgálathoz. Egy
   stratégia értékeléséhez több seeden futtass, vagy `monte`-val.
5. **Ahol a sim KM-döntést kér** (narratív feltétel, manőver `követelmény`, látás, terep), ott te vagy a KM. Légy
   következetes, és ha valamit `beállít`-tal teszel fel, írd le, miért.
6. **A naplóidat a repón kívülre írd** (pl. `/tmp`). A repóban csak a golden naplók élnek (`web/karakter/src/sim/__golden__/`),
   ezekhez ne nyúlj.
7. **Szabálykérdésnél** a szabálykönyv az `md/` alatt van: `grep -rln 'kulcsszó' md/`, majd olvasd el a talált fájl
   releváns szakaszát. A belépési pont `md/szabalyrendszer.md`. A `work/szilank.rpg.full.md` erre nem való (túl nagy, és
   elavult lehet).
8. **Ha hibás vagy hiányos szabályt találsz**, a forgatókönyvvel és a lépésekkel együtt jelezd: így pontosan
   reprodukálható.

---

## 5. Hasznos fájlok

| Mi | Hol |
|---|---|
| Minta-karakter (10. szint) / üres karakter-sablon | `data/karakter/test_karakter2.json` / `data/karakter/empty_karakter.json` |
| Kész forgatókönyvek és lépéssorok (mintának) | `web/karakter/src/sim/__golden__/*.forgatokonyv.json`, `*.lepesek.json` |
| Csapatfájl minta és séma | `web/karakter/src/sim/__golden__/pelda.csapat.json`, `data/schemas/csapat.yaml` |
| Játékadat (fegyverek, manőverek, taktikák, helyzetek, szituációk, szorzók) | `data/tables/*.json` |
| Embernek szóló változat (MCP bekötés, prompt-minták) | [sim_user_manual.md](sim_user_manual.md) |
| A sim kódja | `web/karakter/src/sim/` (CLI: `cli.ts`, MCP: `mcp.ts`) |
