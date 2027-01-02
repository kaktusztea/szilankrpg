# GUI Spec - Szilánk RPG Karakteralkotó

Mobil-first, responsive design. Tab-alapú navigáció (alsó tab bar).

---

## Technológia és konfig

- **Stack**: React 19 + Vite 6 + TypeScript 5.8
- **Base URL**: `/szilankrpg/`
- **Max szélesség**: 600px (centered)
- **Font**: `'Noto Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`
- **Base font-size**: 16px
- **Input min font-size**: 16px (iOS Safari auto-zoom prevention - 16px alatt a böngésző zoom-ol és nem áll vissza)
- **Context menu**: disabled (`onContextMenu preventDefault`)
- **User select**: disabled (`user-select: none`, `-webkit-touch-callout: none`)
- **Body height**: `100dvh` (dynamic viewport height, iOS safe area aware)
- **Overflow**: `hidden` (body szinten, screen slide-ok belül scrolloznak)

### iOS standalone webapp (Főképernyőhöz adás)

iOS-on minden böngésző WebKit-et használ. A "Főképernyőhöz adás" (standalone mód) egy speciális WebView, ami agresszívebb compositing optimalizációt alkalmaz:

- **Paint bug**: Ha egy scroll container (`overflow-y: auto`) tartalmának magassága csökken (DOM elemek törlése), a WebKit nem rajzolja újra a réteget - "eltűnik" a tartalom. Overlay/popup megnyitása kényszeríti a repaint-et.
- **Fix**: `.screen-slide`-on `transform: translateZ(0)` + `-webkit-overflow-scrolling: touch` → GPU layer promotion, ami kényszeríti a WebKit-et minden DOM mutációnál a réteg újrarajzolására.
- **Nem elég**: `offsetHeight` olvasás (force reflow), üres `minHeight` spacer, láthatatlan DOM elem. Csak a `translateZ(0)` saját compositing layer oldja meg.
- **Konvenció**: Inline `style={{}}` tilos - minden CSS-ből menjen (class-ok). A `translateZ(0)` nem hack, hanem a layout CSS állandó része.

## CSS változók (dark theme)

```css
--bg: #1a1a2e
--surface: #16213e
--surface-alt: #1a1a3a
--primary: #0f3460
--accent: #e94560
--text: #eee
--text-dim: #999
--input-bg: #2a2a4a
--success: #4caf50
--warning: #ff9800
--error: #f44336
--border: #444
--border-light: #333
--border-row: #3a3a5a
--border-input: #555
--card-bg: #2a2a3e

/* Entitás-paletta (szín-nyelv) */
--color-fortely: #ce93d8
--color-kepzettseg: #42a5f5
--color-hatter: #e0a050
--color-taktika: #90caf9
--color-helyzet: #4dd0e1
--color-statusz: #cd7c6f
--color-manover: #b0bec5
--color-misztikus: #9fa8da
--color-positive: #66bb6a

/* Háttér al-kategória (nem entitás-szín) */
--color-hatter-cat: #7eb8da

/* Legacy alias-ok (→ törlendő ha minden átállt) */
--color-section-blue: var(--color-kepzettseg)
--color-section-purple: var(--color-fortely)
--color-section-orange: var(--color-hatter)
--color-section-cat: var(--color-hatter-cat)
```

### CSS fájl struktúra (`src/styles/`)
| Fájl | Tartalom |
|------|----------|
| `variables.css` | CSS változók, reset, globális elemek (body, #root, .md-link) |
| `common.css` | Közös komponens stílusok (item-row, info-panel, item-delete, field-select, field-input, debug-box, picker, field-btn, hint, fmt-code) |
| `layout.css` | App layout (header, tab bar, main wrapper, screen slide) |
| `overlays.css` | Overlay/popup stílusok (.kep-prompt-overlay, picker-ek) |
| `screens.css` | Screen-specifikus közös stílusok |

### Közös CSS osztályok (`common.css`)
| Osztály | Leírás |
|---------|--------|
| `.item-row` | Lista sor (fortély, képzettség, misztikus, harci helyzet, taktika, státusz stb.) - flex, align center, gap 8px |
| `.item-row-new` | Új elem hozzáadás sor (opacity: 0.7) |
| `.item-delete` | Törlés gomb (✕) a sor végén (kék, 18px, border nélküli) |
| `.csoport-label` | Összecsukható szekció fejléc (17px bold, border-bottom, pointer) |
| `.info-panel` | Sor alá kinyíló részletek panel (surface-alt bg, border) |
| `.info-panel-row` | Info panel sor |
| `.info-panel-label` | Info panel label (dim szín) |
| `.info-panel-error` | Hibajelző info panel (piros) |
| `.field-select` | Select mező (input-bg, border, 16px) |
| `.field-input` | Input/textarea mező (input-bg, border, 16px) |
| `.debug-box` | Részletes/debug info box (dashed border, 12px, szürke) |
| `.debug-box-title` | Debug box cím (accent szín) |
| `.picker-controls` | ±gombos érték választó layout (flex, gap 16px) |
| `.picker-btn-lg` | Nagy picker gomb (44×44px, 22px font) |
| `.picker-value-lg` | Nagy picker érték kijelző (28px, centered) |
| `.fort-fok-btn` | Fok/szint kerek gomb (36×36px, border-radius 50%) |
| `.he-hint` / `.fort-hint` | Sticky hint bar (bottom, warning háttér, 14px bold) |
| `.he-hint-info` | Info típusú hint (success/zöld háttér) |

### Egyedi színek (nem CSS változók)
| Szín | Kód | Használat |
|------|-----|-----------|
| Narancssárga | `#e0a050` | Kategória fejlécek (aktív fül manőver picker, Státusz picker, Karma hátterek) |
| Manőver dobás picker kategóriák | `#6b9bd1` Általános · `#c98b5e` Belharci · `#8bbf6b` Lovas | Vékony színes bal-sáv + azonos színű szekció-fejléc (`ManoverPicker`, navigáció) |
| Lila | `#ce93d8` | Fortély nevek (Fortély bónusz pool) |
| Halvány kék | `#90caf9` | Taktika nevek (Hatás pool) |
| Türkiz | `#4dd0e1` | Harci helyzet nevek |
| Arany | `#ffd54f` | (felszabadult, volt: körülmény csoport) |
| Világoskék | `#7eb8da` | Háttér alkategória labelek (Származás, Jellem, stb.) |
| Sötét box háttér | `#1a1a2e` | Hatás pool box háttér |
| Kártya háttér | `#2a2a3e` | Hatás pool item, hatter-tag |
| Elválasztó | `#444` | Szekció vonalak, picker keret |
| Elválasztó (belső) | `#333` | Szekció border-bottom |

## KP sáv színek
- Normál háttér: `#2e7d32`
- Negatív háttér: `#c62828`

---

## Általános elvek

- **Mobile-first**: 320px szélességtől használható
- **Két mód**: Szerkesztő mód és Játék mód (toggle gomb a fejlécben)
  - Toggle gomb szín: Szerkesztő=`#ff9800`, Game=`#4caf50` (háttér), szöveg: `#000`, átmenet: 2000ms ease
- **Tab navigáció**: alul fix tab bar, horizontálisan scrollozható (minden tab közvetlenül elérhető, nincs "..." menü)
- **Screen váltás**: jobb-bal swipe gesztussal (mobilon, threshold: 30px), desktop-on tab kattintás
- **Swipe**: csak horizontális, `Math.abs(dx) > Math.abs(dy)` check
- **Tap interakció**: minden szerkesztő interakció egyetlen koppintásra (tap/click) reagál (Tulajdonságok, Képzettségek, Fortélyok, Név, Szint, Kor)
- **Popup overlay-ek**: `createPortal(document.body)`, `.kep-prompt-overlay` osztály, `position: fixed; inset: 0; z-index: 100`
- **Escape**: minden popup overlay bezárható
- **Overlay bezárás**: mellé kattintás (background click) + Escape. A kis megerősítő/érték-választó popupokon nincs ✕ gomb. Kivétel: az **Aktív fül picker overlay-jei** (Taktikák, Harci helyzetek, Manőver, Státuszok - közös `PickerOverlay`) jobb felső sarkában nagy ✕ bezáró gomb (`.aktiv-picker-close`, min. 44×44px tap-target) is van a mobil kényelemért; a háttér-katt/Escape továbbra is működik.
- **Accordion/collapse**: elemek lenyithatók koppintásra (Játék mód), másik koppintás becsukja
- **Szín kód**: sárga (`--warning`) = módosítható/köztes érték, zöld (`--success`) = teljes/számított, piros (`--error`/`--accent`) = hiba/limit túllépés/kiemelt

---

## App fejléc (header)

- `padding: 8px 12px`, háttér: `--primary`, `border-bottom: 1px solid #333`
- Bal: "Szilánk" (`font-weight: bold, 16px, white-space: nowrap`) - double-tap → verzió info sáv (5s, sárga, 14px bold)
- Bal mellette: Szilánk pont box (keretes, zöld szám, kattintás → Szilánk picker hub). A hub tartalma: (1) Szilánk értékválasztó 0…`konstansok.szilánk_max`, (2) elválasztókkal két külső link: "📖 Szabályrendszer" (`MD_BASE + szabalyrendszer.md`) és "📱 Webapp manuál" (`REPO_BASE + web/karakter/README.md`) - új tab, (3) két mindig nyitott próba blokk (nem összecsukható): Tulajdonságpróba (k6, célszám 3-8) és Képzettségpróba (k10, célszám 6-21) monospace. Dismissible (háttér-katt / Escape zár). Értékválasztás is zár.
- Jobb: gombok (`header-btns`, `gap: 6px`, `flex-shrink: 0`, `margin-left: auto`):
  - ↩ Visszavonás gomb: undo overlay-t nyit (`↩ N` alakban, N = undo stack mérete; disabled + csak `↩` ha üres). Label szöveg nélkül.
  - ✏️ Felszerelés, Verziók, Napló, Jegyzetek overlay gomb (mindkét mód) - összevont overlay (lásd 6b)
  - 🧑 Karakterek gomb (20% szélesebb padding): a Karakterek hub overlay-t nyitja (lásd lentebb) - ez az egyetlen karakter-kezelő menü
  - 🔧/🎮 Mód toggle: háttér `#ff9800`/`#4caf50`, szöveg `#000`, 15px, `white-space: nowrap`, 2000ms fade
- Megerősítő popup-ok (Új karakter): overlay, centered, label (bold) + dim szöveg + piros gomb
- Betöltési hiba popup: piros "Betöltési hiba" label + hibaüzenet + OK gomb

### Undo overlay
- Felugró popup: "Visszavonás" cím (pontosan középen) + kuka ikon gomb a jobb felső sarokban (`kuka`, keret nélkül, 22px; előzmények teljes törlése, megerősítés nélkül; disabled ha üres stack)
- Lista: legutóbbi felül, legrégebbi alul (max 6)
- Kiválasztás: kattintás → a kiválasztott + felette lévők piros háttérrel kiemelve
- "Visszaállítás (N művelet)" gomb: piros, csak kiválasztás után aktív
- Overlay mellé kattintás: bezár
- Jegyzetek és Napló NEM vonódik vissza (mindig friss marad)
- **Undo modell**: patch-alapú (minimális inverz műveletek, nem teljes snapshot). Coalescing: azonos elemre vonatkozó egymást követő szerkesztések egyetlen bejegyzéssé olvadnak. Noop detection: ha a coalesced patch visszaállna az eredeti értékre, az entry törlődik.
- Leírás formátum (minden fülről): `Képzettség: {név} {régi}→{új}`, `Fortély: {név} {régi}→{új}`, `{Tulajdonság}: {régi} → {új}`, `TSz: X → Y`, stb.

### Local Storage (multi-slot)
- `szilank_slots`: slot lista (max 16, ebből max 10 NJK; uid + név + tsz + mentés_dátum)
- `szilank_char_{uid}`: per-karakter JSON (session + `_undo` integrálva)
- `szilank_active`: aktív karakter uid
- Autosave: minden karakter/undo változáskor, ha `isDirty=true` és nem testMode
- "Új karakter": isDirty=false → nem mentődik amíg módosítás nem történik
- "Duplikál": deep clone, új uid, név ":2" suffix (ismétlésnél :3, :4...), a Karakterek ablak bezárul, az új karakter aktív, és (szerkesztő módban) a Tulajdonságok fülön azonnal feljön a Becenév + Név szerkesztő; ennek bezárásakor (mellé-katt vagy Escape) a Karakterek ablak újra megnyílik
- **Játék módban** (és verzió-nézetben) a slot sor "Másolat" és "Törlés" gombja inaktív (`disabled`, halvány)
- **Slot limit**: ha `MAX_KARAKTER_DB` (16) elérve → "Új karakter" / "Duplikál" / import / fájlból betöltés (új slot) helyett `SlotLimitOverlay` jelenik meg (`kind='total'`: "Karakter limit" felirat, piros, max szám kiírva, hint: töröld egy régit)
- **NJK limit**: `MAX_NJK_DB` (10) tárolt NJK felett nem jöhet létre új NJK. Betartatási pontok:
  - Import (fájl/URL/vágólap), fájlból betöltés, duplikálás NJK-ra → `SlotLimitOverlay kind='njk'` ("NJK limit")
  - Backup visszaállítás: a limit felett új NJK-k csendben kimaradnak (mint az összlimitnél); a `BackupRestoreOverlay` kiírja: „Tárolt NJK: X / 10 - új NJK kimarad"
  - JK/NJK toggle chip (Tulajdonságok fejléc): JK → NJK váltás blokkolva, piros toast („Maximum 10 NJK tárolható"). Ez a limit legkönnyebben elérhető útja, ezért nem modális.
- **Kvóta figyelmeztetés**: ha az autosave `setItem` kvótahibára fut, piros toast jelzi („A mentés nem sikerült: megtelt a böngésző tárhelye…"). A hiba korábban néma volt.
- Mentés overlay: "Aktuális karakter" / "Összes (backup)" → "Megosztás" / "Helyi mentés"
- **Fájlnév**: `{becenév||név}__{játékos}_{tsz}tsz.json` (ékezet nélkül, szóköz→`_`, dupla `__` elválasztja a karakter és játékos nevet)
- Karakterek hub overlay (🧑): az összes karakter-kezelés egy helyen. Felépítés fentről lefelé:
  - Fejléc: „Karakterek"
  - **Felső akció sor** (`.slot-actions-top`, ikon-only, `title` tooltip): `📄` Új karakter (disabled ha `!isDirty`) · `📁` Betöltés fájlból (import: single + backup restore) · `📦` Backup (összes karakter mentése - disabled ha `!isDirty`)
  - **Slot kártyák** (per karakter, 2-soros): a név több sorba tördelődik hosszú névnél (nincs csonkolás), a TSz suffix a név után folyik (lásd 1. sor).
    - **1. sor**: `● {név} ({tsz}sz)` (● = aktív, ○ = inaktív; katt → betöltés). A név több sorba tördelődik (`.slot-row-top` `overflow-wrap: break-word` - szóhatáron tör, túl hosszú szót szó közben vág), a TSz (`.slot-tsz`, `white-space: nowrap`) egyben marad, a név után folyik.
    - **2. sor** (ikon-only chipek, 38×38px, 18px, `title` tooltip): `🔗` Link másolása (URL export deflate+base64url → vágólapra; Toast: "Karakter link vágólapra másolva!") · `💾` Mentés fájlba (`single` JSON letöltése) · `📤` Megosztás (`single` JSON Web Share - **csak ha `navigator.share` elérhető**, azaz gyakorlatilag mobilon) · `⧉` Duplikál (az adott slot duplikálása, a másolat aktívvá válik, `:2` suffix) · `✕` törlés (piros chip, `.slot-chip-del`)
  - **Footer** (`.menu-footer`): kis `T` chip (teszt karakter betöltése, halvány keret) a build verzió bal oldalán, `⛶` teljes képernyő ikon (label nélkül) a jobb oldalán. Teljes képernyő: desktop → requestFullscreen/exitFullscreen; mobil → hint popup.
- **Fájlból betöltés**: single JSON és backup JSON egyaránt támogatott
  - Single: uid ütközés vizsgálat → ha létezik: importConfirm dialog (Felülírás / Új példány / Mégse)
  - Backup (`szilánk_backup: true`): `BackupRestoreOverlay` felugrik (multi-select lista, meglévők ⚠️ jelöléssel, megerősítő lépés)

---

## NJK switcher sáv (KM eszköz)

Második fix sáv közvetlenül a Header alatt (`NjkSwitcher.tsx`, `.njk-bar`). Célja: a Kalandmester harc közben egy kattintással váltogathat az NJK-k között anélkül, hogy a Karakterek hubot megnyitná.

- **Megjelenés feltétele**: az aktív karakter `jk === false` (NJK) **és** nem verzió-megtekintés (`viewingCheckpoint`) van. Egyetlen NJK esetén is látszik (jelzi az NJK módot).
- **Tartalom**: box (`.njk-box`) minden NJK slothoz (`jk === false`), feliratként `becenév`, ha üres akkor `név`, ha az is üres akkor „Névtelen". Nincs TSz suffix.
- **Sorrend**: ABC a megjelenített név szerint (`localeCompare('hu')`) - NEM `mentés_dátum`, hogy a boxok pozíciója autosave-kor ne rendeződjön át.
- **Tördelés**: a boxok tartalom szerinti szélességgel töltik a sávot; ha nem férnek bele, új sáv nyílik (`flex-wrap: wrap`). Nincs sáv-limit és nincs scroll - a sávok számát a tárolt NJK limit (`MAX_NJK_DB` = 10) tartja kordában. Nagyon hosszú neveknél a sáv tömöttebb lesz (`max-width: 100%` + ellipszis), ez elfogadott.
- **Aktív box**: `.njk-box-active` (accent keret + accent szöveg + bold). Katt rá: no-op.
- **Váltás**: `loadSlotKarakter(uid)` (ugyanaz a betöltő, amit a Karakterek hub slot kártyája használ) → `activateKarakter` (state + undo stack + testMode=false + isDirty=true; `useKarakterActions`). Az elhagyott karakter mentése az autosave-en keresztül már megtörtént (szinkron, minden `karakter` változásnál).
- **Késés**: a becenév átírása 1 render késéssel jelenik meg a sávon, mert a slot entry csak autosave-kor frissül.

### NJK harcértékek gyors megtekintése (KÉ/TÉ/VÉ)

A KM harc közben az NJK aktuális harcértékeit gyorsan, a Harc fülre váltás nélkül látja (`njkHarcértékStat`, `hooks/njk-slots.ts`). Az érték a Harc fül fejlécével AZONOS számításból jön (`engine/harc/harc-fejlec-calc.ts → harcFejlécÉrtékek`), így a kettő nem térhet el (2026-10-17 előtt a gyors-stat fortély/taktika/kétkezes nélküli közelítés volt).

- **Mit mutat**: `KÉ`, `TÉ`, `VÉ` pontosan úgy, mint a Harc fül fejléc-boxai, a karakter SAJÁT session-je szerint (aktív fegyver / kétkezes / fogás, fortélyok, taktika, helyzet, státusz, sebesülés TÉ-levonása, VÉ-csökkenés).
- **Fix fejléc** (`.njk-harcertek-fejlec`): a sáv elején, az **aktív** NJK harcértékei egy sorban: `KÉ x · TÉ y · VÉ z` (monospace, dim). Mindig látszik (hover-független).
- **Chip hover tooltip** (`.njk-harcertek-tooltip`): bármely NJK chip fölé húzva egér egy lebegő ablak nyílik a chip felett, KÉ/TÉ/VÉ egymás alatt. CSS-only (`:hover`), `@media (hover: hover)` - csak egérrel jelenik meg; érintőn a chip tap marad az NJK-váltáshoz (nincs ütközés). Hover-kor a `.njk-box overflow: visible`, hogy a kilógó tooltip ne vágódjon le.
- **ponytail**: a stat chipenként újraszámol minden rendernél (a `MAX_NJK_DB` = 10 plafon és az `életerőStat` már amúgy is így fut); nincs memoizálás. Upgrade, ha lassú: a tooltip-adat lazy számítása hover-kor.

### KM harci jelölés (NJK chip)

A KM harc közben megjelölheti, melyik NJK kivel harcol (pl. „A" = Attila ellenfele). A jelölés tisztán KM helyi eszköz: külön localStorage kulcsban (`szilank_km_jelolesek`, uid → `{ betű, szín, jegyzet }`, `hooks/km-jelolesek.ts`), NEM része a karakter sémának, NEM utazik URL-megosztásban vagy checkpointban. Slot törlésekor takarítódik (`deleteSlot` → `removeKmJelölés`).

- **Betű-picker** (`KmJelolesPicker.tsx`): a chipen **long-press** (`useLongPress`, 500 ms) → overlay popup A–Z színes karika chipekkel (`.km-jel-grid` / `.km-jel-chip`). Kiválasztás = bezárás (nincs OK gomb). „Nincs jelölés ❌" → törli a betűt. A short-tap marad az NJK-váltás.
- **Szín**: a szín NEM a betűből számolódik, hanem **felvételkor** dől el (`választSzínt`, `KM_JEL_SZÍNEK` 12 elemű paletta) a már használt színek ismeretében, hogy minden eltérő betű eltérő színt kapjon. Ugyanaz a betű ugyanazt a színt kapja (betű↔szín konzisztens); egy betűt több NJK is hordhat. A választott szín tárolódik (`szín` mező). A picker chipjei ugyanezt a színt mutatják előnézetként (`színÉrte` callback), de a döntés az `onPick`-ben rögzül.
- **Megjelenítés**: a kiválasztott betű színes karikában (`.njk-jel`) a chip legelején, a név előtt.
- **Jegyzet** (`KmJegyzetPopup.tsx`): a betű-karikára **tap** (a pointer eseményeket a karika elnyeli, hogy ne váltson NJK-t) → kis textarea popup (`.km-jegyzet-input`, max `MAX_KM_JEGYZET` = 120). Nincs OK/Kész gomb: mellé-kattintás vagy Escape ment és zár (`PopupOverlay onClose`). A karika `title` attribútuma a jegyzetet mutatja (hover).

### NJK mód: minden képzettség a 🎲 próba-hubban

NJK-nál (`jk === false`) a lebegő próba-hub (`ProbaHub.tsx`) Képzettségpróba listája a felvett képzettségeken túl minden dobható (`próba: dobható | ellenpróba`) képzettséget mutat, ABC-ben vegyesen. A fel nem vettek halványak, dőltek, szaggatott kerettel (`.proba-hub-chip-nincs`); tap → képzetlen próba arra a képzettségre (`ProbaCél képzetlen_képzettség`, szint 0, a képzettség helyzetfüggő módosítóival). JK-nál csak a felvett képzettségek látszanak.

---

## Szerkesztő mód vs Játék mód

| | Szerkesztő mód                          | Játék mód                   |
|---|------------------------------------------|----------------------------|
| Tulajdonságok            | szerkeszthető | read-only                  |
| Képzettségek             | szerkeszthető (szint, felvétel) | read-only    |
| Fortélyok                | szerkeszthető (fok, felvétel)   | read-only    |
| Harcértékek              | szerkeszthető | read-only                  |
| Fegyverek, Páncél        | szerkeszthető | read-only                  |
| Hátterek                 | szerkeszthető | read-only                  |
| **Aktív fül**            | szerkeszthető | **szerkeszthető** ✅        |
| **ÉP / VÉ csökkenés**   | szerkeszthető | **szerkeszthető** ✅        |
| **Manőver Pont használat** | szerkeszthető | **szerkeszthető** ✅      |
| **Jegyzetek**            | szerkeszthető | **szerkeszthető** ✅        |

### Viselkedés
- **Toggle gomb** a fejlécben (pl. 🔧/🎮 ikon): váltás a két mód között
- **Játék módban**: a szerkesztő kontrollok (input mezők, szint-állítók, felvétel gombok) eltűnnek - csak az értékek látszanak
- **Játék módban elérhető**: Aktív fül teljes egészében, VÉ csökkenés +/- gombok, ÉP jelölés, Manőver Pont felhasználás, Harcértékek fül (read-only)

---

## 1. Aktív fül/screen

A harc közbeni helyzetek, taktikák beállítása. Minden itt kiválasztott elem befolyásolja a "Harc" fülön megjelenő értékeket.
Mindkét módban (szerkesztő + game) elérhető és szerkeszthető.

### Tartalom (fentről lefelé)

| Elem | Típus | Leírás |
|------|-------|--------|
| Fegyver (Ügyesebb kéz) | field-btn dropdown | Karakter fegyver-példányai + "Puszta kéz" + Pajzs (ha van méret, idx:-2, zöld szín). A hárítófegyver szürke, nem választható ("csak a gyengébb kézben"). Mindig látható. |
| Fegyver (Gyengébb kéz) | field-btn dropdown | Csak ha Fegyverfogás ≠ Egyfegyveres. Kétkezesnél: fegyverek (nem hosszabb a jobb kéz fegyverénél; a hossz-limit (≤ 3 / össz ≤ 6) túllépése csak figyelmeztető sávot ad, a fegyverek TÉ / VÉ értéke 0, hárítók+pajzs+puszta kéz kiszűrve). Hárítónál: hárítófegyverek. Pajzsnál: disabled "Pajzs". |
| Session toggle fortélyok | field-btn toggle(k) | Generikus: yaml `session_toggle: true` → gomb. Disabled ha nincs fortély VAGY a fortély AKTUÁLIS fokának követelménye nem teljesül (fok-függő), a hiányzó feltételeket hint-ben kiírja. Pl. "H. akrobatika" (fok-függő: páncél_hajlékonyság nem_merev, max effektív MGT 5 ill. 10, össz fegyverméret ≤ 3 (kivéve két kézzel: hosszú bot, lándzsák), Akrobatika képzettség) |
| Fegyverfogás | field-btn → overlay picker | Egyfegyveres / Fegyver+pajzs / Fegyver+hárító / Kétkezes harc. Disabled logika: puszta kéz, kétkezes fegyver, nincs pajzs/hárító, + aktív helyzetek `tiltott_fegyverfogások` mezője (§38.4). Helyzet hozzáadáskor tiltott fogás → auto-reset Egyfegyveresre. |
| Fegyverviszony | field-btn → overlay picker | Fegyverhátrány / Fegyverazonosság / Fegyverelőny (rádió). Állapot: a `Fegyverelőny` / `Fegyverhátrány` harci helyzet a `session.aktív_helyzetek`-ben, egyik sem = Fegyverazonosság (`sessionFegyverviszony` / `fegyverviszonyBeállít`, `engine/taktika/helyzet-helpers.ts`); ugyanaz, mint a Harci helyzet választó Fegyverviszony csoportja. A VÉ csökkentés popup ezt jelöli ki előre (bármelyik választható; gombsorrend: Fegyverelőny / Fegyverazonosság / Fegyverhátrány, a kijelölt keret `--color-taktika` kék). A sim csapásonként a fegyverhosszakból számol, a session-értéket felülírja. Ha a Beszorítva helyzet aktív ÉS az aktív fegyvernek (jobb / bal kéz) van Beszorítható (enyhén / nagyon) extrája (`engine/effekt.ts` `fegyverhátrányosExtrák`), a label mellett villogó 💡 ikon (`FegyverviszonyInfo.tsx`) jelenik meg; koppintásra overlay popup az érintett extrák szabály-szövegével (data: extra `leírás`), sortöréssel, görgethetően (`max-height: 70vh`). A doboz ilyenkor `div` (a 💡 saját gomb), a feltétel teljesülésekor (átmenet) a Fegyverviszony automatikusan Fegyverhátrányra áll (`useFegyverviszonyAuto`, App-szinten), utána a játékos átállíthatja (pl. Fegyverazonosság, ha az ellenfele is beszorított); a feltétel megszűnésekor Fegyverazonosságra áll vissza (csak ha épp Fegyverhátrány: a kézzel állított Fegyverelőnyt nem bántja). |
| Páncél viselve | field-btn toggle | Hatással a Harc fül SFÉ-re. Ha nincs páncél-struktúra („- nincs -"): Nem + letiltva, az `aktív_páncél` automatikusan false |
| Hatás pool box | info szekció | Fortély bónuszok + Alapesetek (accordion) |
| Taktikák | overlay picker + chip | Sorrend: aktív (✔) → felvehető → tiltott (szürke, összecsukva: csak a név), csoporton belül ABC; fokozatos: 📶, két lépéses fokválasztó, chip katt → fok módosítás. Távharci taktikák a lista végén, "🏹 Távharci taktikák" fejléccel elválasztva. Chip: többsoros item-row (fejléc: név+fok bold + mods ✔ + ✕ gomb; alatta: hatás sor inline; opcionális megjegyzés sor) |
| Manőver | aktiv h3 fejléc + field-btn + overlay picker | Általános/Belharci/Lovas kategóriák, infó a box-ban (Nehézség+fázisok sor, hatás sor) |
| Harci helyzetek | overlay picker + chip | Legfelül "Fegyverviszony" csoport (közelharci választóban): a 3 érték rádióként, mindig pontosan egy kijelölve (l. Harc fül Fegyverviszony gomb). Alatta 4 csoportra bontva: Pozitív (zöld `#4caf50`), Semleges (narancs `#ff9800`), Negatív (piros `#f44336`), Távharci fejléccel. Csoporton belül ABC. Rejtett elemek (yaml `rejtett: true`) nem jelennek meg. Kizárás: yaml `kizár_helyzetek` (id alapú) szűri a pickert + hozzáadáskor eltávolít. Yaml `tiltja_taktikákat: true` → taktika picker disabled + meglévők törlődnek. |
| Státuszok | overlay picker + chip | Fizikai/Szellemi/Mágikus kategóriák, két lépéses fokválasztó, chip katt → fok ciklikus. Többszörös státuszok (yaml `többszörös: true`): alkategória almenü → fok. "Sérült" auto-kezelt: szürkítve a pickerben ("Sérült (auto)" label), chip locked (nincs ✕, fok nem kattintható). |
| Narratív Előny/Hátrányok | "+ Új" gomb → overlay popup | Popup: Hátrány-2/-1, Előny+1/+2 gombok (kötelező) + szöveg input + OK. Enter = OK. |

### Taktika kombó szabályok
- Picker csak a kompatibilis taktikákat kínálja (whitelist/blacklist + megkötések szűrés)
- Megkötések: `harci_helyzet/tiltott`, `harci_helyzet/szükséges` (§38), `fortély/szükséges` (§38), `harcmodor/tiltott`, `támadások/min`, `távfegyver_kategória/szükséges`
- `harci_helyzet/szükséges`: taktika disabled ha a szükséges helyzet(ek) egyike sincs aktív (pl. (Lég)Lovas roham → lovas_harc/léglovas_harc kell)
- `távfegyver_kategória/szükséges`: taktika disabled ha az aktív távfegyver kategóriája nem egyezik (pl. Kitartott célzás → csak íj/nyílpuska)
- Fokozatos taktikáknál két lépéses picker (taktika → fok)
- Státusz által kötelező taktika (Félelem / Indulat, §21.1): zárolt - a pickerben nem kapcsolható ki (🔒 "kötelező: <státusz>"), a chipen nincs ✕ és a fokválasztó nem nyílik; a chip alatt "Kötelező: <státusz>" sor. Ugyanígy a kötelező társ (`kötelező_társ`: Lovas roham / galopp → 1 támadás): a taktikával együtt jön és megy, forrásként a taktika neve látszik
- Chip kattintás fokozatos taktikánál: fokválasztó picker újra felugrik

### Taktika fortély bővítés (fok picker)
- Ha a taktikának van `fortély_bővítés` mezője és a karakter rendelkezik a megadott fortéllyal:
  - A fok picker extra fokokat jelenít meg (lineáris extrapoláció)
  - Extra fokok jelölése: lila pötty (`#ce93d8`, ●) a fok száma mellett
  - Ha a fortély törlődik/csökken és az aktív taktika fok > megengedett max → taktika automatikusan kikapcsol

### Aktív fül szekciók (a Hatás pool box-on kívül)
**Színek (redesign 2026-11-17)**: az `.aktiv-screen` saját helyi változói (`--akt-text`, `--akt-text-2`, `--akt-pos`, `--akt-neg`, `--akt-cat-*`), a globális entitás-színek (`--color-taktika` stb.) a többi fül miatt változatlanok. A nevek semlegesek; a kategóriát a sor bal oldali 3 px-es színes csíkja jelzi (taktika kék, helyzet türkiz, státusz lazac, fortély lila - `box-shadow: inset`). Leírások `--akt-text-2`, pozitív/negatív érték `--akt-pos`/`--akt-neg`. A fejléc és a lábléc (KP sáv, tab bar) nem része a redesignnak.
1. **Taktikák**: per-taktika sorok (`.item-row`). Kétsoros layout: fejléc sor (név+fok bold semleges `--akt-text`, módosítók előjel szerint `--akt-pos` / `--akt-neg` + ✔, jobb szélen ✕ gomb) + alatta hatás sor (inline, az adott taktika hatásai kiírva). Ha van `megjegyzés`: harmadik sor (dim szín). Ha van fortély aminek feltétele `taktika:{id}` → alatta indentálva: `→ Fortély (fok): hatástext ✔` (zöld ha aktív, szürke ha nem). Formátum: `Név (fok): TÉ: +X, VÉ: -Y ✔ • megjegyzés`
   - Skálázható taktikák (📶): extra fokok kék pöttyel (`●`, szín: `--color-kepzettseg`) jelölve a fok picker-ben. Megjelennek ha a karakter Harcmodor szintje eléri a küszöböt (konstansok.skálázható_taktika_max_fok). Támadó / Védő (`fokválasztás: alap_max`): csak a `3.` és a MAX fok. A VÉ ±12-t túllépő fok (a többi aktív taktikával együtt) halványan letiltva, ok-felirattal.
2. **Harci helyzetek**: per-helyzet sorok. Név bold semleges (`--akt-text`), utána az `infó` mező szövege (az „Előny+N"/„Hátrány-N" tokenek `--akt-pos`/`--akt-neg`, `fmtHatásSzöveg`). Ha van 0.fok alapeset aminek feltétele ez a helyzet: " Alapeset: {hatástext}" hozzáfűzve. Ha van fortély aminek feltétele `harci_helyzet:{id}` → alatta indentálva: `→ Fortély (fok): hatástext ✔` (zöld ha aktív, szürke ha nem).
3. **Manőver**: `<h3>` fejléc, field-btn. Manőver cím világos szürke (`#bbb`). Alatta: Nehézség+fázisok sor, hatás sor.

#### Manőver dobás popup (`ManoverDobasPopup.tsx`)
A Harc fül „⚔️ Manőver" gombjáról indul: előbb mód (Aktív = én hajtom végre / Passzív = ellenem), majd manőver választás (`ManoverPicker`, típus szerint csoportosítva - mindegyik kategória vékony színes bal-sávot + azonos színű fejlécet kap: kék/barna/zöld), végül a dobás popup. Az aktív manőver végeredményénél (siker és kudarc) villanó „Lekerül: ..." gomb, ha van `lekerül: manőver` helyzet / státusz (pl. Orvtámadás); ugyanez a Harc fülön a fejléc alatt egy rögzített támadás után (`lekerül: támadás`). Aktív módban a hiányzó Erős `harci_helyzet` követelményű manőver szürke, nem kattintható, az ok a részletek sorában („Hiányzó követelmény: ...").
- **Manőver nem végezhető** (`manőverTiltásOka`): aktív módban a `ManoverPicker` szürke, nem választható sora, a részletek helyén az okkal („Tiltja: Teljes Védekezés", „Hiányzó követelmény: ..."); passzív mód változatlan. A KM a tiltó taktika / helyzet kikapcsolásával bírálhatja felül.
- **Harcképtelen**: aktív mód nem indul (info popup); passzív módban a Megakasztás / Végrehajtás kimarad (`könnyítettFázisok`), chip: „Harcképtelen: a Megakasztás automatikus kudarc, a Végrehajtás automatikus siker (az ellenfélé) - csak az Ellenpróbát dobod".
- **Nem támadhat** (`támadásTiltók`, ugyanaz, mint a Támadó dobásnál): passzív módban a Megakasztás kimarad (`fázisokMegakasztóNélkül`), chip: „Nem támadhatsz, nincs Megakasztásod. Leszorítva - harcol: Csak Puszta kézzel harcolhatsz." (tiltónként az ok első mondata). Ahol a Megakasztást a manőver alkalmazója dobja (`fázis_cselekvő`, pl. Távoltartás), ott marad. A kihagyott fázisoknál mindig a megnyitáskori állapot számít (Meglepetés / Orvtámadás is): a „Lekerül" és a „Harci helyzet" gomb már nem változtatja meg az eredményt.
- **Manőver Pont lépés (mindkét mód, első lépés)**: az aktív / passzív választás után azonnal, a követelmény-lépés előtt: karikás fok-választó `0`, `+1` … max, előre kijelölt érték nélkül (aktív 4, passzív 2, de legfeljebb a karakter maradék MP-je; `manőverMaxMP`). Választás után egysoros összegzés („Manőver Pont +N"), az első fázis-eredményig visszanyitható. Ha nincs elkölthető MP (vagy Ellenem: Meglepetés / Orvtámadás), a lépés kimarad. Levonás: amikor a manőver végigér (bármilyen eredménnyel, legalább egy lejátszott fázissal); megszakított flow (bezárt popup) esetén az MP megmarad. Erős követelmény-hiánynál / immunis fegyvernél (nincs lejátszott fázis) sem vonódik le.
- **Gépi hatás gomb (sikeres manőver)**: ha a manőver `gépi_hatás`-a a saját oldalon (aktív: `kire: alkalmazó`, passzív: `kire: cél`) harci helyzetet tesz fel / vesz le, a végeredmény-sáv alján gomb: „Harci helyzet: + Belharci helyzet" → egy kattintással a session `aktív_helyzetek`-be írja (`gépiHelyzetVáltozás`), utána „Harci helyzet beállítva" (letiltva). A többi gépi hatás (seb, támadás-vesztés, halál) csak a sim-ben automatikus; az appban a `hatás` szöveg írja le.
- **Ellenem (passzív, ritka eset)**: kis „Ellenem" kapszula a fejléc alatt (csak amíg az első fázis-eredmény / dobás előtt állítható, vagy ha be van állítva) → al-popup: Alap / Meglepetés / Orvtámadás. Meglepetés → nincs Megakasztás, Orvtámadás → csak Ellenpróba, mindkettőnél nincs ellen-MP (md/066_03).
- **Header**: `Manőver név (fázisbetűk)` - pl. „Lánccsapda (V E)". A fázisokat a `parseFázisok` tiszta betűiből (M/V/E) képezi, szóközzel. Jobb oldalt Aktív/Passzív címke.
- **Fejléc-chip (fázis-tudatos VÉ/TÉ)**: a cím melletti chip pótolja a popup által eltakart HarcHeader VÉ/TÉ-dobozt. Passzív módban mindig `VÉ: x`. Aktív módban a jelenleg aktív fázistól függ: Megakasztás (M) fázisban `VÉ` (az ellenfél támad a VÉ-d ellen), V/E fázisban `TÉ: <nyers> (+<Végrehajtás-bónusz>)` bontva (a `(+N)` halvány/kisebb, hogy a Végrehajtás-fázis `aktívTÉ + N` chip-értéke ne tűnjön ellentmondásosnak; `N = 0`-nál nincs `(+0)`). Nincs aktív fázis (vég / követelmény-lépés) esetén a manőver Megakasztás-tartalma dönt. Logika: `fejlécChip` (`engine/harc/manover/fazis.ts`).
- **0. lépés - Követelmények** (csak ha a manővernek van `követelmények`-e, és aktív módban): a M/V/E fázisok ELŐTT. Minden követelmény egymás alatt listázva (🟨 Normál / 🟥 Erős jelzéssel); a gépi (képzettség/fortély) követelményeknél auto-eredmény (✓ zöld / ✗ piros), az informatív (`egyéb`) követelménynél fehér `?`. Gombok: **Teljesül mind** (zöld, tiltva ha gépi Normál hiány) · **Normál hiány** (sárga `#e0b84a` → Ellenpróba `k10 (Hátrány-2)`; a saját státusz E/H-jával összegezve, a források listája az Ellenpróba párbaj-sor alatt) · **Erős hiány** (piros → auto-kudarc). Egy „hiány" gomb CSAK akkor jelenik meg, ha az adott erősségnek van hiányozható eleme (informatív VAGY gépi-és-nem-teljesül); ha egy erősség minden eleme gépi és mind ✓, a gombja elrejtve. Ha gépi Erős követelmény hiányzik: nincs döntés, „a manőver nem kísérelhető meg" üzenet + auto-kudarc.
- **Fázisok lépegetése**: M/V/E fázisok egymás után; az aktív fázis diszkrét hideg-kék bal-keret + label. Fázisonként két gomb, középre igazítva. A szín az ALKALMAZÓ szempontját tükrözi: aktívban a manőver-siker felé vezető gomb zöld (nekem jó), a kudarc felé piros; PASSZÍVban fordul (ÉN védekezem → manőver-siker = piros). A végeredmény-sáv színe ugyanígy mód-függő. A FELIRATOK a KONKRÉT dobást írják le, a fázis CSELEKVŐJE (`fázis_cselekvő`, default M→ellenfél, V/E→én) + a mód alapján (`getFázisFelirat`): ha a megakasztó az ellenfél → „Elhibázta/Eltalált"; ha a cselekvő ÉN (támadás/megakasztás, pl. Távoltartás M) → „Talált/Nem talált"; Ellenpróbánál „Elértem/Nem értem el" (a nem-dobó félnél az „Elérte/…" alak). A belső siker-számítás cselekvő-alapú (`fázisSikeres`): én-cselekvőnél a találat, ellenfél-megakasztónál a hibázás a manőver-siker; a `useManoverFolyamat` ehhez igazítja a tárolt igen/nem-et.
  - **`ellenpróba_bünteti` manőverek** (Átsiklás, Kibontakozás): az Ellenpróba NEM buktató - mindkét kimenet sikeres manőver (leléptél), a rontás csak büntetés. Gombok: aktív „Sikeres" (zöld) / „Nem értem el" (piros); passzív (én védekezem, az ellenfél siklik) „Átjutott" (piros) / „Nem érte el" (zöld). A rontott-de-sikeres kimenet SÁRGA átmeneti végeredmény-sávot kap (`.manover-veg-buntetve`): „⚠ Átjutott, de megakaszthatod (1x)" / „⚠ Sikeres, de megakaszthatnak (1x)"; ha a passzív fél nem támadhat (tiltás vagy harcképtelen): „⚠ Átjutott, nem támadhatsz rá".
  - Ha a manővernek van `fázis_info[fázis]` szövege (pl. speciális `M*` - az alkalmazó adja a Megakasztást), az aktív fázis tetején hideg-kék `ⓘ` magyarázó sor jelenik meg. `M`/`V` fázisnál a magyarázat HELYETTESÍTI a fix érték-kijelzést; `E` fázisnál KIEGÉSZÍTŐ (a dobás-UI mindig megmarad).
- **Ellenfél pajzsa** sáv (`useCélPajzs`, ugyanaz, mint a Támadó dobásnál): aktív Végrehajtásnál a dobás előtt, passzív Megakasztásnál a TÉ alatt (ez a TÉ a több-támadás levonás nélküli `megakasztásTÉ`, engine_spec §23); a bónusz a TÉ-be (chip, bontás, dobás) beleszámít. A Végrehajtásnál a bónusz a Statikus bónuszok gomb mögött látszik, a passzív Megakasztásnál (ott nincs ilyen gomb) a sáv jobb szélén (`TÉ +N`).
- **(V)égrehajtás**: TÉ chip (kerekített, kattintható, `ⓘ`), középre. Kattintásra popup a manőver TÉ-módosítójáról: `végrehajtás_té_módosító > 0` → „+X (standard)"; `0` → kiemelt jelzés, hogy nincs a szokásos bónusz (sima támadás). A TÉ és a fázisok VÉ-je ugyanaz, mint a Harc fülön / Támadó dobásban (`aktívTÉ` / `aktívVÉ`: fegyver, MF, fortély, taktika, helyzet, státusz); a chip értéke `aktívTÉ + végrehajtás_té_módosító`. Aktív módban alatta k20 dobó-sor: E/H blokk (`ElonyLepteto` + `ForrasLista`, kezdőszint az aktív TÉ-hatásokból, ugyanúgy, mint a Támadó dobásnál) + **Statikus bónuszok gomb** (`KeziBonuszBtn` kapszula, kézi eseti TÉ-módosító; a TÉ-végösszegbe `aktívTÉ + téMód + kézi + k20` és a VÉ-csökkentés history-ba is beleszámít) + Dobás + kézi 🎲; eredmény a szám + mellette jobbra lenyíló nyíl (a „TÉ (X) + k20 (y)" bontás alapból csukva), a számra tap → törlés (újradobás). A Siker/Kudarc kézi (az ellenfél VÉ-je nem ismert).
  - **Extrák gomb** (`ExtrakInfo`): a popup tetején, ha a kézben lévő tárgyaknak (sebző fegyver, bal kéz / hárító, használt pajzs) van extrája; több extrát adó tárgynál a tétel neve mellett zárójelben a hordozó(k) (engine_spec §42.8). A kontextus a manőver-módhoz igazított (`manőverÁllapot` = aktív/passzív, `aktívManőver` = a manőver id-je), így a manőver-feltételes extrák (pl. Fegyvertörés-immunis passzív oldalon, vagy a kiválasztott manőverhez kötött hatás) helyes állapotot kapnak. Csak a választott manőverre ható extrák látszanak, plusz a sebző fegyver pajzs elleni TÉ-extrája, ha az „Ellenfél pajzsa" sáv is látszik (saját Végrehajtás, passzív Megakasztás).
- **(E)llenpróba**: a képlet és a gombok középre. Aktív módban a „vs" sor alatt k10 dobó-sor (Dobás + kézi 🎲; Normál követelmény-hiánynál Hátrány-2); eredmény „Dobás (X) + k10 (y) = Z" - csak a kocka tárolt, a módosító/MP utólagos változása az összegben élőben látszik. A Siker/Kudarc kézi (az ellenfél MA-ja nem ismert). Ezen a boxon belül:
  - **Kapszula-sor** (`dobas-kapszulak`, a Támadó dobás kapszuláival azonos stílus, normál betűvastagság): **Helyzet** kapszula (ha van módosító-tábla; mount-kor egyszer felvillan, `manover-szit-btn-flash`); az MP az első lépésben választható (fent). Érték: `0` halvány, `+N` zöld, `-N` piros; Helyzetnél `letilt` (piros) / `immunis` (zöld). Dobás után a kapszulák eltűnnek (utólag nem módosítható az eredmény). Aktív módban fölöttük egysoros párharc-képlet: `3 + k10 vs <Nehézség> + MA` (20px, Hátrány-2 esetén `H-2` jelzés; szűk helyen tördel), a kapszulák a bal oldalt (a dobást) módosítják; alattuk a Dobás sor. Az aktív E fázis címe középre igazított. Helyzet: overlay picker (kategóriánként single/multi). Az összeg a **dobáshoz** adódik (`dobásÉrték = Manőver Alap + MP + belharc + szitModÖsszeg`), a Célszám fix (`nehézség + ellen MA`). Szín-konvenció EGYSÉGES a képzettségpróbával: pozitív = zöld (könnyebb, nagyobb dobás), negatív = piros (nehezebb). A `99` sentinel sor (`konstansok.yaml` → `manőver.sentinel_nem_kísérelhető`) a pickerben `✖` piros (nem `+99` zöld); kiválasztva a kapszula jelzése „letilt" (piros), a dobás vs sor eltűnik és az E fázis siker (zöld) gombja is eltűnik - csak a rontott marad (biztos rontás). (2026-10 átállás célszám→dobó-oldalra, l. refactorlog/2026-10-10.md.)
  - A dobás-képlet `k10`-je `k10 (Hátrány-2)`-re vált (sárga), ha a 0. lépésben „Normál hiány" a döntés.
- **Végeredmény**: sikeres/sikertelen sáv; sikernél a `hatás` mondatonként külön sorban (yaml `hatás` lista), tördelve (popup `max-width`). A sikeres-box a `hatás`-ból KISZŰRI a `Sikertelen:` / `Kudarc:` (kudarc-eset) és a `Feltétel:` (követelmény/meta) előtagú sorokat - ezek a SIKERES kontextusban félrevezetők/feleslegesek (`eredményHatás` fn, prefix-alapú). A picker-leírás (`ManoverPicker`) a TELJES `hatás`-t mutatja, így a `Feltétel: ...` sorok ott informatívak.
4. **Státuszok**: per-elem megjelenítés (nem aggregált). Státusz hatás: `Név (fok) alcím` gesztenye/bordó (`#cd7c6f`), félkövér, alatta soronként fehér hatás sorok. Szöveges operátor: csak `megjegyzés` szöveg (cél nem jelenik meg).
5. **Narratív Előny/Hátrányok**: KM által hozzáadott szöveges + Előny/Hátrány értékek.

### Hatás pool box (`.aktiv-hatas-pool`)

A box-ok fölötti „Fortélyok és Alapesetek” címsor (`.aktiv-fortely-header`) egyetlen nyíllal nyitja/csukja az összes fül-boxot (Harci / Távharci / Mágia / Egyéb); alapból CSUKVA (`useState(false)`, nem perzisztált). A boxokon belüli Alapesetek accordion változatlan.
6. **Fortély bónuszok**: harci fortélyok narratív hatásszövegei (yaml `emlékeztető: true` flag alapján). Fortély név lila (`#ce93d8`). Nincs szekció cím.
7. **Alapesetek**: fortélyok 0.fokának hatástextjei (`<details>` accordion, alapból becsukva). Fejléc: "Alapesetek (N) ▾" szürke. Elemek: fortély név bold fehér + hatástext fehér. Csak feltétel teljesülésekor aktív.

### Stílus
- `.aktiv-field-btn`: keretezett label+érték (he-field-btn stílus)
- `.aktiv-hatas-pool`: sötét háttér (`#1a1a2e`), keretes box. Tartalom: Fortély bónuszok (felül) + Alapesetek accordion (alul, ha van).
- `.hatas-pool-item .fortely-nev`: lila (#ce93d8)
- `.aktiv-taktika-name`: halvány kék (`#90caf9`)
- Overlay picker: `.aktiv-picker` (görgethető, 80vh max), `.aktiv-picker-item` kártyák
- `.manover-category-label`: narancssárga kategória fejléc
- Szekció fejlécek: `<h3>` elem (Taktikák, Harci helyzetek, Státuszok, Manőver, Narratív)
- `.he-hint`: sticky hint bar alul, `white-space: pre-line` (többsoros hint támogatás)

### Viselkedés
- Minden módosítás azonnal frissíti a session-t → Harc fül értékei reagálnak

### Komponens struktúra (components/aktiv/)

| Komponens | Felelősség |
|-----------|------------|
| `AktivScreen.tsx` | Fő layout, szekciók összerakása (Taktikák + Helyzetek + Manőver + Státuszok + Hatás pool) |
| `AktivTaktikak.tsx` | Taktika picker + chip-ek + fok kezelés |
| `AktivHelyzetek.tsx` | Harci helyzet picker + chip-ek (Fegyverviszony rádió + pozitív/semleges/negatív) |
| `AktivStatuszok.tsx` | Státusz picker + chip-ek |
| `AktivHatasPool.tsx` | Hatás pool box (fortély bónuszok + alapesetek + státusz/taktika hatások) |
| `PickerOverlay.tsx` | Generikus picker overlay wrapper |
| `StatuszPickerOverlay.tsx` | Státusz választó overlay (kategóriák → státusz → alkategória, ha van: érzék / Tulajdonság / képzettség csoportonként, ill. `szabad_szöveg`-nél (Szakrális bélyeg) kötelező szövegmező, max hossz a data-ból, OK / Enter, üresen tiltott → fok; a felvett alkategória nem kínálható újra) |
| `TaktikaPickerList.tsx` | Taktika választó lista (pinned + többi) |
| `TaktikaFokPicker.tsx` | Fokozatos taktika fok-választó |
| `KeDobasPopup.tsx` (harc/) | Kezdeményezés (KÉ) dobás popup (E/H léptető, Harci helyzet / Bónusz kapszula, csukott bontás) |
| `ManoverDobasPopup.tsx` | Manőver dobás popup (követelmény 0. lépés, fázisok, Siker/Kudarc, MP+TÉ) |
| `useManoverFolyamat.ts` | A Manőver popup állapota és lépései (választások → fázis-eredmények → végeredmény) |
| `engine/harc/manover/` | Manőver szabálylogika (követelmény, fázisok, helyzetfüggő módosítók, eredmény-hatás) - a sim is ezt hívja |
| `aktiv-calc.ts` | Aktív fül kalkuláció (státusz/taktika hatások, fortély emlékeztetők, helyzet/taktika kötések, manőver bónuszok, alapesetek) |
| `taktika-megkotes.ts` (engine/taktika/) | Taktika megkötés-kiértékelés (`taktikaTiltásOka`; `isTaktikaAllowed` = nincs tiltás oka) |
| `taktika-helpers.ts` | Taktika módosító-formázás + fok-interpoláció |
| `helyzet-helpers.ts` (engine/taktika/) | Helyzet elérhetőség, felvétel (`helyzetFelvéve`), min fegyverhossz, infó |
| `NaploTab.tsx` + `CheckpointSection.tsx` + `NaploSection.tsx` | Verziók + Napló accordionok (overlay tartalom) |

Megjegyzés: a Manőver VÁLASZTÓ (`ManoverPicker.tsx`) és a teljes FEGYVER/FOGÁS szekció
(`HarcFegyverSection.tsx`, `HarcFegyverfogas.tsx`, `UgyesebbKezSelect.tsx`, `GyengebbKezSelect.tsx`,
`FegyverSelectField.tsx`, `aktiv-fegyver-ctx.ts`) a `components/harc/` mappában él (nem az `aktiv/`-ban),
mert a Harc fül is használja. A korábbi `AktivFegyverSection`/`AktivFegyverfogas`/`AktivManover`/
`AktivNarrativ`/`UgyesebbKezSelect(aktiv)` komponensek megszűntek/átszerveződtek.

### Harc fül komponens struktúra (components/harc/)

| Komponens | Felelősség |
|-----------|------------|
| `HarcScreen.tsx` | Fő harc screen (fegyver blokk + header boxok + fegyvertábla + ÉP tábla) |
| `harc-computed.ts` | `calcHarcComputed`: context build + reactive evaluate + feltétel dispatch |
| `fegyver-calc.ts` | buildFegyverRows, calcFegyverResults |
| `taktika-calc.ts` | calcTaktikaMods (fokozatos extrapoláció) |
| `pancel-calc.ts` | buildPancelLookups, calcFogás, calcFtEnyhítés |
| `HarcHeader.tsx` | KÉ, SFÉ, VÉ csökk, MP felső box sor |
| `HarcFegyverTable.tsx` | Fegyver harcértékek tábla |
| `EpTable.tsx` | ÉP sebesülés táblázat (S1-S4) |
| `HarcPopups.tsx` | Harc fül popup-ok (Tám info, VÉ history) |
| `HarcReszletek.tsx` | Részletes értékek box (aktív fegyver harcérték bontás) |
| `harc-reszletek.ts` (engine/harc/) | `harcRészletek`: a bontás sorai a fejléc eredményéből |
| `HarcFegyverSection.tsx` | Fegyver/fogás szekció (Ügyesebb + Gyengébb kéz + Fogás + páncél/pajzs toggle) - Aktív ÉS Harc fül közös |
| `HarcFegyverfogas.tsx` | Fegyverfogás picker (egyfegyveres/kétkezes/fegyver_pajzs/fegyver_hárító) |
| `UgyesebbKezSelect.tsx` / `GyengebbKezSelect.tsx` / `FegyverSelectField.tsx` | Fegyverválasztók: field-gomb → `ListaPicker` overlay (közös `FegyverSelectField`; egyetlen opciónál, pl. pajzs / egy hárító, csak kiírt érték) |
| `aktiv-fegyver-ctx.ts` | Aktív fegyver kontextus feloldás (kétkezes > fogás > pajzs > jobb kéz) |
| `ManoverPicker.tsx` | Manőver választó (mód + lista, 2 lépés) |

### Fegyverfogás választó

A Fegyverfogás (Egyfegyveres / Fegyver+pajzs / Fegyver+hárító / Kétkezes harc) dedikált választó az Aktív fülön.

**GUI terv:**
- **Fegyverfogás field-btn**: kattintásra overlay popup nyílik (szokásos `.kep-prompt-overlay` + `.aktiv-picker` stílus)
- **Popup tartalma**: egymás alatt a választható opciók (`.aktiv-picker-item` stílus):
  - Egyfegyveres (alap)
  - Fegyver + pajzs (csak ha van pajzs a karakteren)
  - Fegyver + hárítófegyver (csak ha van hárítófegyver + fortély)
  - Kétkezes harc (csak ha mindkét kézben fegyver ÉS össz fegyverhossz ≤ limit ÉS egyik fegyver fegyverhossza sem > per-fegyver limit)
- **Választás**: kattintás az opcióra → bezáródik, session frissül
- **Aktuális megjelenítés**: a field-btn label mutatja az aktív fogást (pl. "Fegyverfogás: Kétkezes harc")
- **Kiváltja**: a "2 kezes harc" és "Pajzs kézben" toggle gombok eltűnnek (beleolvadnak a Fegyverfogás választóba)

**Session hatás:**
- Egyfegyveres → Gyengébb kéz dropdown eltűnik
- Fegyver + pajzs → Gyengébb kéz: disabled "Pajzs"
- Fegyver + hárító → Gyengébb kéz: hárítófegyver választó (auto-select ha 1 db)
- Kétkezes harc → Gyengébb kéz: fegyver választó (nem hosszabb a jobb kéz fegyverénél; a hossz-limit (≤ 3 / össz ≤ 6) túllépése csak figyelmeztető sávot ad, a fegyverek TÉ / VÉ értéke 0, hárítók+pajzs+puszta kéz kiszűrve)

**Inkompatibilitás (inaktív + szürke a popup-ban, nem elrejtve):**
- Puszta kéz jobb kézben → Fegyverfogás választó disabled + szürke, fix "Egyfegyveres"
- Kétkezes fegyver jobb kézben → csak "Egyfegyveres" aktív, többi szürke; ha pajzs / hárító / 2. fegyver mellett VÁLTASZ rá, a fogás Egyfegyveresre áll
- Nincs pajzs a karakteren → "Fegyver + pajzs" szürke, disabled
- Nincs hárítófegyver / nincs fortély → "Fegyver + hárítófegyver" szürke, disabled + hint szöveg alatta
- Össz fegyverhossz > limit, valamelyik fegyver fegyverhossza > per-fegyver limit, vagy nincs nem-hárító fegyver bal kézhez → "Kétkezes harc" szürke, disabled

---

## 2. Harc fül/screen

A karakter aktuális harci értékei, az "Aktív" fül beállításai alapján számítva.
Fejléc: `<h2>🗡️ Harc</h2>`

### Tartalom

- **Fegyver blokk** (legfelül, a fejléc alatt):
  - Ügyesebb kéz fegyver dropdown (session toggle-ök: H. Akrobatika, Fegyverfogás, Páncél viselve)
  - `HarcFegyverSection` komponens (azonos az Aktív fül fegyver szekciójával)
  - Mobilon (≤480px) Játék módban alapból összecsukva: egy koppintható összefoglaló sor (`harc-fegyver-osszegzo`): 1. sor `Jobb + Bal` fegyvernév (fegyver+pajzsnál a pajzs neve), 2. sor kisebben `Fogás · Páncél: Igen/Nem · <session toggle>: Igen/Nem` (Egyfegyveres fogás nem jelenik meg) (csak a karakter által birtokolt toggle-fortélyok, páncél csak ha van). Koppintásra kinyílik a teljes blokk (jobb oldalt kerek háttérben `lenyit` chevron ikon, nyitva 180°-kal elforgatva). A kétkezes figyelmeztetés összecsukva is látszik. Desktopon és Szerkesztő módban nincs összefoglaló.
- **Felső box-sor** (egy sorban, egymás mellett, gap: 8px; mobilon ≤480px: 1. sor KÉ + SFÉ alacsony csempe (KÉ: név, érték, jobbra az előzmények 12px-en; SFÉ: név és alatta lefedettség % balra, érték jobbra), 2. sor TÉ teljes szélességben (név, érték, jobbra az előzmények keretes chipként, 13px), 3. sor VÉ teljes szélességben, egy sorban (név, érték, csökkenés-kapszula = reset, jobbra a kis 36px magas gombok `-3 -2 -1 +1` sorrendben); a nevek mobilon 20px-esek):
  - **KÉ box**: label `KÉ` (14px, bold, fehér, uppercase), érték (28px, bold, fehér). Kattintható (cursor: pointer, min-width: 64px).
    - Klikk → **KeDobasPopup** (Kezdeményezés dobás, a Támadó dobás mintájára; a Játék mód 🎲 hubjából is ugyanez nyílik), kétfázisú:
      - Fázis 1: ⚠ megjegyzés-sor(ok) az aktív helyzetek `megjegyzés_dobásra.ké_dobás` szövegéből (pl. Fegyverrántás váratlanul: a fegyverméret Hátránya KM-döntés, a játékos a léptetőn állítja; `helyzetDobásMegjegyzések`; mint a Támadó dobás ⚠ sorai) → képlet `KÉ [± kézi] + k20` → kapszulasor (`Harci helyzet N` - a közelharci helyzet-picker, hogy pl. a Fegyverrántás váratlanul helyben bekapcsolható - + `+ Bónusz`) → **E/H doboz** (`ElonyLepteto` + `ForrasLista`, `ké_dobás` hatások: státuszok, Fegyverrántás fortély a helyzettel; kezdőérték az aktív hatásokból, a helyzet-váltás azonnal tükröződik) → Dobás gomb (SZÁNDÉKOSAN nincs „kézi" dobás: a kezdeményezést sokan dobják egyszerre, a kézi bevitel lassítaná az asztalt). Taktika kapszula nincs (taktikának nincs `ké_dobás` hatása).
      - Automatikus kudarc (`letilt` `ké_dobás` hatás, md/081; `collectKéDobásInfo().automatikusKudarc`): Fázis 1 helyett „Automatikus kudarc: utolsónak cselekedhetsz a körben" + a forrás(ok) felirata (`kep-proba-tiltott`) + Felülbírál gomb (→ a rendes Fázis 1); bezáráskor nincs bejegyzés.
      - Fázis 2: eredmény (nagy szám, 48px, monospace) + mellette jobbra lenyíló nyíl; a bontás („KÉ (X) + k20 (Y) · Előny+N") alapból csukva; ⟲ gomb = újradobás.
      - Bezárás (mellé kattintás / Escape): a MEGDOBOTT eredmény push a session `ké_dobások` FIFO tömbbe (max 3, legújabb elöl); dobás előtti bezárásnál nincs bejegyzés.
    - Box alján: utolsó max 3 dobott érték egymás mellett (11px, monospace). Sorrend: legrégebbi balra, legújabb jobbra (a tárolás továbbra is legújabb elöl, a kijelzés fordítja). Színek jobbról balra egyre sötétülnek: #ccc → #888 → #555 (legújabb a legvilágosabb). A TÉ box előzmény-mini táblája ugyanígy: legújabb oszlop jobbra.
  - **SFÉ box**: label `SFÉ`, mellette (mobilon jobbra, asztalin alatta) a két érték SVG ikonnal (`Ikon`: pajzs = fizikai, energia = villám), azonos súllyal. Alatta teljes szélességben a páncél lefedettség: vékony sáv + `X%`. Kattintásra **PancelInfoPopup** nyílik (páncél név, struktúra, alapanyag, SFÉ bontás, lefedettség %, MGT, csatolt tagok részletek).
  - **VÉ csökk. box**: label (14px, bold, fehér, uppercase), érték (24px, bold, warning/sárga szín), alatta gombok: +1, +2, +3, -1, ⟲ (12px, 4px gap). Harcképtelennél az érték alatt `⚠ ellened auto Sebzés` (11px, warning szín). Dinamikusan csökkenti a Teljes harcértékek VÉ oszlopát.
  - **MA/MP box** (alsó sáv, a „⚔️ Manőver" gomb mellett, egysoros): `MA X · MP Y/Z` vízszintesen.
    - `MA` (Manőver Alap, §14): statikus, HM-ből derivált érték - label + érték dim színnel. **Tap** → `Manőver Alap` infó popup: képletsor az eredménnyel (`X = (HM / 10) ↑`, egységes 16px monospace; X = MA érték zöld + bold), alatta egy sor: `HM (TÉ+VÉ) = Y` (középre, nem kifeszítve). Mindkét módban elérhető.
    - `·` elválasztó (success/zöld, bold)
    - `MP`: label (18px, uppercase) + érték `Y/Z` (20px, bold, success/zöld, monospace). Default: max.
    - **Tap zóna**: a picker CSAK az elválasztótól jobbra (MP rész) nyílik → MP picker popup (0…max rács). Játék módon kívül a Szerk/Játék toggle villan.
  - Minden box: háttér surface szín, 1px solid #444 border, 6px border-radius, 8px 12px padding
- **Teljes harcértékek** tábla (fegyverenként):
  - Fegyver | Tám/kör | TÉ | VÉ | SP | Fegyverhossz
  - Mobilon (≤480px): csak vízszintes elválasztók (nincs cellarács), halvány fejléc háttér nélkül; aktív sor halvány kék háttér + bal oldali kék csík (keret helyett); fegyvernév aláhúzás nélkül, az összesítő sor nevének ` + ` utáni része második sorba (kisebb, halvány); SP alatt a jelleg rövidítve (`V-E`, `V-Í`, `Sz`, `Z`; magyar kettős betű egyben, `title`-ben a teljes név).
  - Fegyverfogás ≠ Egyfegyveres: összesítő sor felül (világoskék keret `#90caf9`), normál sorok halványítva (opacity: 0.4)
    - Kétkezes: összevont harcértékek (§26)
    - Fegyver+pajzs: jobb kéz fegyver + pajzsVÉ bónusz + TÉ büntetés (Pajzshasználat fok-függő), név: "Fegyver + Pajzs". Csak a lila sorban (normálból kiszűrve).
    - Fegyver+hárító: jobb kéz fegyver + hárítóVÉ bónusz, név: "Fegyver + Hárító: X"
  - Egyfegyveres: csak az Ügyesebb kézben kiválasztott fegyver sora normál, többi halványítva (opacity: 0.4)
  - Pajzs fegyver sor: ha van pajzs méret → megjelenik a fegyvertáblában (kategória: "pajzs", Közelharc harcmodor). Aktív ha idx=-2 kiválasztva.
  - Tám cella kattintható (Játék mód): info overlay popup (fegyver név, Sebesség, Harckeret). Bezárás: mellé katt / Escape.
  - TÉ label: accent/piros szín (azonos az ÉP TÉ levonás színével)
  - **Támadó dobás** (Játék mód): a `TÉ` fejléc (kattintható gomb) ÉS az éppen aktív fegyver sorának TÉ cellája (pontozott aláhúzás) rányomásra **TamadoDobasPopup**-ot nyit. Harcképtelen státusznál (`harcképtelenForrások`, md/081) helyette `TiltvaInfoPopup` („Harcképtelen" + a 081 szövege + a tiltó források, pl. „Bénultság (1): Harcképtelenség"); ugyanez az aktív Manőver és a Célzó dobás helyett. `letilt té_dobás` / `cé_dobás` esetén (`tiltók`: Teljes Védekezés, Leszorítva, hátasról kétkezes, foglyul ejtett fegyver; engine_spec §22.4) ugyanígy `TiltvaInfoPopup` „Nem támadhatsz" + „Forrás: ok" sorok; a Harcképtelen erősebb nála. Minden tiltó popupban (Harcképtelen, Nem támadhatsz, KÉ automatikus kudarc) **Felülbírál** gomb (másodlagos stílus, `tiltva-felulbiral-btn`): a KM mégis engedi, a tiltott dobás popup nyílik (Harcképtelen → a következő a láncban: Nem támadhatsz info / Fárasztás / Támadó, ill. az aktív Manőver; CÉ: a Célzó dobás bezárásáig). Kétfázisú:
    - Fázis 1 (képlet-központú elrendezés, 2026-11; a Célzó dobás ugyanígy):
      - Fejléc: „Támadó dobás" + jobbra **Fegyver extrák ikon** (`ExtrakInfo ikon`: lassan pulzáló kard „+" jellel, zöld pötty ha van aktív extra; csak ha van extra; ugyanaz a státusz-jelzős lista popup). A lista csak a ténylegesen sebző fegyver extráit mutatja, előjel szerint csoportosítva és színezve (pozitív: fakó zöld, semleges: szürke, negatív: fakó piros háttér). A csak manővernél számító extrák itt (és a Célzó / Sebzés ablakban) nem látszanak, csak a Manőver ablakban; ha a fegyvernek nincs más extrája, az ikon sem jelenik meg. Állapot-jelvények: `aktív`, `inaktív`, `fortély kell` (csak a hozzá kellő fortély hiányzik, pl. Lefegyverzésre alkalmas; koppintásra kis felugró doboz írja ki a fortély nevét), `páncéltól függ` (a Sebzésnél, a páncél kiválasztásakor eldől), `feltételes` (a webapp nem tudja eldönteni, a leírás mondja meg, min múlik), `emlékeztető` (szöveges szabály, a webapp nem számolja). Az inaktív és a `fortély kell` extrák alul állnak, egyenként összecsukva (név + jelvény, a névre koppintva nyílik). Az ablak dobásába számító extra (Támadó: TÉ, Célzó: CÉ, Sebzés: SP hatás) jelvénye gomb (ugyanaz a forma, vékony kerettel): ki-be kapcsolható erre a támadásra (a dobás és a Sebzése közös állapotot használ), alapból a feltétele dönt; a kézzel kikapcsolt a helyén marad, nyitva (engine_spec §42.8).
      - ⚠ megjegyzések (ha vannak) → **képlet** nagyban: `TÉ [± kézi] + k20` → mód-választó gomb (több módú fegyvernél; a választott mód TÉ/SP-jét adja tovább a Sebzésnek).
      - **Ellenfél pajzsa** sáv (nincs / Kis / Közepes / Nagy, alap: nincs): csak ha a sebző fegyver egyik extrájának van `cél_pajzs:<méret>` hatása (Láncos, Pajzs megkerülése), és a cél pajzsa véd (Hátulról támadásnál, Orvtámadásnál rejtve). A bónusz a `Bónusz` kapszulában és a képletben külön tagként látszik (`34 + 16 + k20`).
      - **Kapszulasor** (`TaktikaHelyzetChipek kapszula`): `Taktika N` / `Harci helyzet N` / `+ Bónusz` (`KeziBonuszBtn kapszula`; 0-nál halvány „+ Bónusz", különben `Bónusz +N`; a fegyver-extrák most számító TÉ-bónusza + a kézi, eseti módosító összege; a popup „Fegyver-extrák" listája forrással írja ki az extrákat, engine_spec §42.8).
      - **E/H doboz** (`.elony-blokk`, finom vonalú keret; a kapszulasorral közös `.dobas-oszlop` oszlopban, a szélesebbik határozza meg mindkettő szélességét): **Előny/Hátrány léptető** (`ElonyLepteto`, a dobozt kitölti: `−  Előny +1  +`, -2..+2; kezdőérték az aktív hatásokból). Alatta **forráslista** (`ForrasLista`): soronként `E+1 Hátulról támadás` (az Aktív fülön bekapcsolt harci helyzetek / taktikák / fortélyok hatásai); kézi felülírásnál `kézzel: E+2 · ⟲ vissza a forrásokra`.
      - **Dobás gomb** (kocka ikon + „Dobás") + halvány „kézi" link (`ManualDicePicker link`).
    - Fázis 2: eredmény (TÉ + k20); a szám mellett jobbra lenyíló nyíl (`.sebzes-bontas-nyil`, mint a Sebzés popupban), a részlet kiírás (`TÉ (X) + k20 (y) · Előny+N` ha volt E/H) alapból csukva, új dobásnál újra csukott; alatta két egyforma gomb: **Talált** (→ Sebzés dobás; ha k20≥16: `· Előny+1`, k20=20: `· Előny+2`) / **Nem talált** (→ VÉ csökkentés; taktika-szorzónál `· ×N (forrás)`).
    - Talált → **SebzesPopup** (képlet-központú, 2026-11; a széles blokkok egymás után, egységes térközzel): fejléc + Fegyver extrák ikon → megjegyzések → képlet `SP + k20`, alatta halványan `jelleg · Átütés N · benne bónusz ±N` (a képlet már tartalmazza a statikus bónuszt) → **Ellenfél páncélja** sáv (kis nagybetűs címke + SP-hatás; a kiválasztott elem erősebb háttérrel) → **Előny / Hátrány** blokk keret nélkül, ugyanolyan címkével (léptető, az érték csak szövegszínnel jelölve, kitöltés nélkül; forráslista: `E+N Támadó dobás (k20)` (távharcban `Célzó dobás (k20)`), `H-1 Másodlagos sebzéstípus`, aktív sebzés-hatások) → `Bónusz ±N` kapszula (automatikus, köztük a fegyver-extrák SP-je + kézi SP-bónusz, tap → bontó popup) → Dobás gomb (világoskék) + „kézi" link:
      - **Mód-választó** (csak több módú fegyvernél): a fegyver módjai (§26 módok[]) közül vált, delta-alapú TÉ/SP (a taktika mods megőrzésével). A választott mód sebzésjellege (S/V/Z) számít.
      - **Ellenfél páncélja** (KÖTELEZŐ): egysoros, közvetlenül koppintható sáv: csupasz / puha / bőr / lánc / lemez (a `merev` = pikkely/lemez, `title`-ben). Jobbra fent az SP-hatás (`SP ±N`: csak a sebzésjelleg × páncél mátrix; a fegyver-extrák SP-je, pl. `panceltalant_jobban_sebez` +3 vérttelen célon, a `Bónusz` kapszula listájában áll). Amíg nincs választva: narancs keret + „válassz" felirat, a Dobás gomb (és a kézi kocka) TILTVA. A címke mellett kis mancs ikon (`mancs` = lucide PawPrint): bestiákhoz súgó-választó popup („Bestia bőre / irhája”), soronként osztály + példa (`sebzesjelleg_pancel_matrix.yaml` → `bestia_példák`, forrás md/069_08); sorra koppintva kiválasztja az osztályt és bezár.
      - **Másodlagos sebzéstípus**: a forráslistában `H-1 Másodlagos sebzéstípus` sorként (nincs toggle; az alapértékbe már beszámít).
    - A `té_dobások` FIFO tömbbe (max 3, legújabb elöl) CSAK a végigvitt folyamat kerül: Sebzés eredménnyel (vagy "nem sebez" fegyverrel), illetve VÉ csökkentés eredménnyel. Ha a Támadó dobás (vagy a Sebzés a dobás előtt) Escape-pel / mellé kattintva félbemarad, NEM keletkezik bejegyzés.
    - Escape a **SebzesPopup**-ban: sebzésdobás ELŐTT csak a Sebzés zárul, vissza a Támadó dobáshoz (TÉ-eredmény megmarad);
      a sebzés-EREDMÉNYNÉL (és mellé kattintva) minden bezárul, a TÉ + SP együtt kerül a `té_dobások`-ba (2026-11-07).
      Közelharci találatnál a bejegyzés a fix VÉ csökkenést is viszi (`konstansok.vé_csökkenés_találatnál` = 3, md/064_02_07; "nem sebez" fegyvernél is; sebzésdobás ELŐTTI mellé-kattintásnál semmi nem rögzül), és a Sebzés popup kiírja: `VÉ −3`. Távharcban (Célzó dobás → Sebzés) ugyanez a `VÉ −3` felirat látszik (a távharcnak nincs `té_dobások` bejegyzése).
      A Célzó dobás Sebzés popupja ugyanígy (dobás előtt vissza a Célzó dobáshoz, eredménynél mindent zár).
    - Sebző fegyver: kétkezes harcban az ügyesebb kéz fegyvere (a kétkezes sor), **Gyengébb kéz** harci helyzetnél (`letilt
      ügyesebb_kéz_sebzés`, md/065_05) a bal kéz fegyvere: annak SP-je, Átütése, módjai és extrái (`harcFejlécÉrtékek().sebző`).
    - Komponensek: `TamadoDobasPopup.tsx`, `SebzesPopup.tsx`, `ElonyLepteto.tsx`, `ForrasLista.tsx`, `ManualDicePicker.tsx`, `KeziBonuszBtn.tsx` (fegyver-extra + kézi Statikus bónusz, közös a KÉ / Támadó / Célzó / Manőver dobásnak), `ExtrakInfo.tsx`, `combat-roll-info.ts`
  - VÉ label: warning/sárga szín (azonos a VÉ csökkenés box színével)
  - TÉ értékek: dinamikusan csökkennek sebesülés kategória TÉ levonással
  - VÉ értékek: dinamikusan csökkennek VÉ csökkenés értékkel
- **VÉ csökkenés box**: label `VÉ csökkenés` (bold, fehér, uppercase), érték negálva kijelezve (pl. -3, -5), alatta gombok: -3, -2, -1, +1 (sorrend: `konstansok.yaml` `vé_csökkentés_gombok`). Külön reset gomb nincs.
  - -3/-2/-1: VÉ csökkentés (disabled ha minden fegyver VÉ = 0 a táblázatban)
  - +1: VÉ visszaadás (disabled ha csökkenés = 0)
  - Előzmény-összevonás: azonos irányú változások `VÉ_COALESCE_MS` (5 s) ablakon belül egy bejegyzésbe kerülnek (-1, -2 → -3). Bármely más interakció a VÉ gombokon kívül (kattintás, menü, popup, fülváltás, billentyű) megszakítja az ablakot.
  - Reset: csak a VÉ csökkenés történet popup alján lévő `Visszaállítás` gombbal (halvány, piros keretes, fakó piros felirat). A csökkenés-jelző chip (`-N`, csak ha csökkenés > 0) nem reset: ugyanazt a történet popupot nyitja, mint az érték.
  - VÉ oszlop flash: sárga animáció csökkenéskor, zöld animáció +1-nél (1s fade-out)
  - Koppintás a label-re, az értékre vagy a csökkenés-jelző chipre: VÉ csökkenés történet popup (pl. "-3; -2; +1") + alján halvány, piros keretes `Visszaállítás` gomb (`reset` ikon, fakó piros felirat; azonnal visszaállít), mellé kopp bezárja
- **Fegyver infó popup**: a fegyvertábla ELSŐ oszlopa (fegyver név, pontozott aláhúzás) kattintható → **FegyverInfoPopup** overlay (`PopupOverlay`: portál + Escape + mellé-katt). Tartalom:
  - Meta info-grid: `Harcmodor: <név>: <szint>. szint`, `Anyag` (a felvett példányé), `Idea` (példány; ha eltér a fegyver alap Ideájától: `<idea> (alap: <default>)`), `Extrák` (a fegyver v2 extráinak nevei, vesszővel), `Használat` (a fegyver használati követelményei, soronként, a Min Erő is; a jelenleg biztosan nem teljesülő piros, `⚠`). Hiányzó TILTÓ követelménynél a fegyvertábla neve is piros, mint a belharci tiltásnál.
  - Harcértékek aktoronként (módonként) tábla: Aktor (+ elsődleges/másodlagos jelzés), TÉ, VÉ, SP (+jelleg), Át(ütés), Tám(adások). CSAK a fegyver-harcértékek (a `FegyverResult.módok`-ból), taktika/páncél/fogás módosító NÉLKÜL - statikus referencia.
  - Puszta kéz / pajzs (nincs felvett példány): az Anyag/Idea sor elrejtve, a harcérték + harcmodor + extrák mennek.
  - Komponensek: `FegyverInfoPopup.tsx`, `fegyver-info-calc.ts` (`buildFegyverInfó` pure adat).

### Formázás
- Fegyver táblázat számok (nem első oszlop): `font-family: monospace`
- VÉ csökkentés gombok: `font-family: monospace`
- SFÉ értékek (`<strong>`): `font-family: monospace`
- SFÉ lefedettség %: `font-family: monospace`
- ÉP számok: `font-family: monospace`
- Backtick formázás (`\`text\``): `<code>` elem, monospace, háttér `#333`, padding `0 3px`, border-radius `2px` - minden hatástext és infó megjelenítésnél (Aktív fül, Fortélyok fül)
  - Dinamikusan csökkenti a Teljes harcértékek VÉ oszlopát (Math.max(0,...) clamp).
- **ÉP táblázat**:
  - **Fejléc sor** (4 oszlopos grid, S1-S4-hez igazítva):
    - S1 pozíció: `ÉP: X(Y)` - X=max ÉP, Y=megmaradt ÉP
    - S2 pozíció: ÉP reset gomb (`reset` ikon, keret és háttér nélkül, 22px, centered; disabled ha nincs seb, megerősítő popup: „Sebek törlése" cím + „Mind a N kitöltött rubrika kiürül. A visszavonás listából visszahozható." + halvány, piros keretes „Törlés" gomb (`reset` ikon, fakó piros felirat, `.btn-halvany-veszely` - mint a VÉ visszaállítás); mégse = mellé kopp / Escape)
    - S3 pozíció: `⚔️ Seb` gomb (overlay popup, disabled ha minden rubrika ÉP sebekkel betelt)
    - S4 pozíció: `💚 Gyógy` gomb (overlay popup, disabled ha nincs seb)
    - **Kör eleje** gomb (`frissít` ikon, saját sor a gombok alatt, teljes szélességben, `.btn-kor-eleje`): csak ha a
      karakternek be van állítva élőholt / szörny regenerációja (`lény_regeneráció`, l. lent „Regeneráció”). Egy kopp = a kör eleji
      hatás (md/064_02_09): `vé_teljes` → a VÉ-csökkenés 0, `ép` → ennyi seb gyógyul (a Gyógy gomb logikájával): előbb az ÉP
      sebek, ha azok elfogytak, a maradék az FP sebekből; undo-címke: „Kör eleje: regeneráció VÉ +X ÉP +Y FP +Z”. Disabled, ha nincs mit visszaadni; Szerk módban is disabled.
      Logika: `engine/harc/talalat.ts lényRegeneráció` (a headless sim `kör_eleje` lépése is ezt hívja).
- **Regeneráció (élőholt, szörny)** - minden karakternél (JK / NJK), az ÉP táblázat alatt, ugyanabban a dobozban, vékony
  elválasztó vonallal (`harc/RegeneracioSection.tsx`):
  - Accordion: fejléc-sor `lenyit` / `jobbra` nyíllal + „Regeneráció” + halvány „élőholt, szörny” alcím. Alapból
    összecsukva, ha nincs beállítva (VÉ: Nem és ÉP / kör: 0), egyébként nyitva; a nyitott állapot karakterenként (`key={uid}`).
    Játék módba váltáskor beállítás nélkül mindig becsukódik (Szerk módban nyitva hagyva is); beállítva nyitva marad
  - Tartalom: két mező-gomb egy sorban, a fegyverfogás-sor `.aktiv-field-btn` mintájára (kis nagybetűs címke + érték):
    „VÉ KÖR ELEJÉN”: Teljes / Nem kapcsoló (`.aktiv-field-toggle`, bekapcsolva zöld; élőholt, szörny 2. kategória);
    „ÉP / KÖR”: −/+ léptető az érték két oldalán, 0-tól (szörny 3. kategória, pl. vámpír)
  - Szerk módban szerkeszthető, Játék módban read-only (kapcsoló nem kattintható, léptető gombok nélkül); undo-címke: „Regeneráció: …”
  - Mentés: `karakter.lény_regeneráció` (opcionális; ha mindkettő ki / 0, a mező törlődik). A Harcos elme-szerű (szörny 1.)
    regenerációhoz a fortélyt kell felvenni. Alkalmazás: a fenti „Kör eleje” gomb.
  - 4 oszlop (S1-S4), mindegyikben ÉP/4 db rubrika
  - Oszlop footer: TÉ levonás értékek - **Fájdalomtűrés képzettség szint alapján enyhítve** (konstansok.fájdalomtűrés_enyhítés táblából)
    - Dupla kopp a TÉ footer-en → navigál a Tul/Képz fülre, scroll a Fájdalomtűrés képzettséghez (ha felvéve)
  - Az aktuális sebesülés-kategória TÉ levonás footere invertált színnel kiemelve (0 sebnél is: S1 aktív)
  - Rubrikák fentről lefelé töltődnek S1→S2→S3→S4 sorrendben
  - Kitöltött rubrikák: típus+sorszám jelölés (V1, Z2, FP3)
  - Szín: ÉP sebek pirosas-narancs árnyalatok (sorszámonként enyhén eltérő), FP sebek lila
  - FP utáni ÉP seb: fentről lefelé felülírja a meglévő FP rubrikákat, majd üres helyeket tölt
  - Gyógyulás utáni compaction: kitöltött rubrikák tömörítődnek felülre
  - Sorszám újrahasználat: ha egy seb összes rubrikája begyógyult, a száma felszabadul
  - TÉ levonás dinamikusan vonódik le a Teljes harcértékek TÉ oszlopából (sebesülés kategória alapján)
  - **⚔️ Sebesülés overlay popup**:
    - Típus gombok: S, V, Z, FP (kerek, aktív=zöld) - kezdetben egyik sincs kiválasztva
    - Érték gombok: 1-15 (alapból látható, 5 oszlop grid) + ▾ lenyitó → 16-40 (rejtett)
    - Mindkettő kiválasztva → azonnal bezárul és érvényre lép. Nincs OK/Mégse.
    - **Elpusztíthatatlan** fortéllyal (fortély `seb_fp_csere` módosító): külön kapcsoló chip „N ÉP → FP" (alapból BE; a játékos
      élhet vele, nem kötelező). Legalább `harc_feloldás.elpusztíthatatlan_min_seb` (3) ÉP-s, nem FP sebnél legfeljebb N ÉP FP-ként
      kerül fel (a valós rész előbb, az FP utána) - `applySebFpCserével` (engine/harc/ep-logic.ts, a headless sim is ezt hívja).
      A visszavonás-felirat: „Sebesülés: X ÉP (V) - Elpusztíthatatlan: N → FP".
  - **💚 Gyógyulás overlay popup**:
    - Típus gombok: ÉP, FP (kerek, aktív=zöld, disabled ha az adott típusból nincs seb)
    - Ha csak egy típusú seb van → auto-select (nem kell választani)
    - Típus után: érték gombok (1..max, 5 oszlop grid)
    - Mindkettő kiválasztva → azonnal bezárul. Nincs OK/Mégse.
  - Mellé koppintás (overlay háttér) = cancel mindkét popup-nál
- **Manőver Pont**: Manőver Alap + aktuális/max MP + gombok (+1, -1). Default: max.
- **Részletes értékek** (ÉP tábla alatt, `.debug-box` stílus: dashed border, 12px, szürke):
  - Aktív fegyver (kétkezes összesítő / fogás sor / egyfegyveres ügyesebb kéz) harcérték bontása; a sorok összege = a fejlécben kiírt érték (a bontás a fejléc eredményéből készül: `harcRészletek`)
  - Formátum: a saját értékek mindig, a módosítók csak ha nem 0-k, előjellel; Erőlimit csak akkor, ha vág
  - Név: fegyver név + [kategória]
  - Támadás/kör: harcmodor szint (név), gyorsaság, sebesség, fortély harckeret, végső harckeret
  - TÉ: alap, erő, ügyesség, gyorsaság, HM, harcmodor, fegyver, MF, fortély, taktika, fogás, több tám, sérülés
  - VÉ: alap, gyorsaság, ügyesség, HM, harcmodor, fegyver, MF, fortély, fogás, pajzs, taktika, helyzet (pl. Láthatatlan +10), VÉ csökkenés
  - VÉ-csökkentés popup bontása: Fegyverviszony + k20P + helyzet-bővítés (pl. „+ Meglepetés (+2)") × szorzó; Fárasztás-ágon is listázva
  - SP: fegyver alap, erőbónusz (limit), MF, fortély, taktika
  - Fegyverhossz: alap, fortély bónusz, össz fegyverhossz (kétkezesnél)

---

## 2b. Távharc fül/screen (🏹)

Távharc kalkulátor - CÉ és célpont VÉ számítás. Engine spec: §17.
Fejléc: `<h2>🏹 Távharc</h2>`

### Szerkesztő mód

**Távfegyverek szekció:**
- Fegyver kártyák: a Harcértékek fül kompakt fegyverkártyájának mintájára (2026-11)
  - Cím: fegyvernév + MF fok lila pöttyökben (`FokPottyok`, 0-3, tap → MF popup; hibánál piros + hiba-sor). Alcím: `Idea ±N` (mágikus fegyvernél nincs).
  - Jobb felül ikon-gombok: ceruza → Idea popup (`IdeaSkala`, -5..+5, előnézet: CÉ; mágikus fegyvernél nincs), ✕ → törlés megerősítő popup.
  - Statisztika-sor (keret nélkül, monospace, 15px): `CÉ N · Támadás Nx · SP N` (nem sebző fegyvernél SP `-`).
- Aktív fegyver: zöld keret (a kártyára koppintva váltható; az ikon-gombok / pöttyök koppintása nem vált)
- „Távfegyverek” címsor végén `+` chip → `SpecPicker` (a Harcértékek fegyver-választó mintájára), harcmodor szerint csoportosítva (`tavfegyverek_v2.json`, 🔆 kiszűrve). Soronként: név + MF fok pöttyök, alatta a fegyver felvétel utáni harcértékei (`CÉ / Támadás / SP`, MF bónuszokkal; ugyanaz a számítás, mint a kártyán: `távfegyverStatok`).
- Játék mód fegyverválasztó (`TavharcGameSelector`): a felvett fegyvereknél név + MF pöttyök + `CÉ · Támadás · SP`.

**Hajítható fegyverek (alkalmatlan) szekció:**
- Alkalmatlan fegyver kártyák: a fortély elemei, majd a karakter közelharci fegyverei és pajzsa (nem törölhető, CÉ:0, Osztó:1); badge: "Fortély N. fok" vagy "Fortély nélkül: Hátrány-2"
- "Alkalmi tárgy" kártya mindig (nem törölhető, CÉ:0, Osztó:1, az Alkalmatlan tárgyak hajítása 2. fokánál Osztó:2); fortély nélkül badge: "Fortély nélkül: Hátrány-1"
- A hajítás-helyzetet nem kell kézzel bekapcsolni: a Célzó dobásnál magától hat (`távharcSession`)

**CM szerkesztő** (alul, "Részletes értékek" box mellett): −/+ gombok, a határon letiltva

**Részletes értékek** (alul, `.debug-box` stílus): CÉ összetevők bontása
- "Helyzet/Fortély CÉ" sor: aktív harci helyzetek CÉ flat bónusza + aktív taktikák CÉ módosítója (szűrő_harcmodorok figyelembe vételével) + feltételes fortély CÉ bónuszok. Per-fegyver számolva (fegyver harcmodor szűrés).

### Játék mód

**Fegyver sor:** select dropdown (távfegyverek + virtuális fortély-fegyverek) | MF badge | Idea badge

**Fő sor (th-main-row):**

| CÉ: X (Yx) | VÉ: Y | Szorzó × Cella / N × M | Táv: Xm |

- CÉ: fehér szöveg, `Yx` = támadások/kör
- VÉ: zöld (`#4caf50`) ha VÉ ≤ CÉ+1 (tuti találat), narancssárga (`#ffa726`) normál, piros (`#e53935`) ha lehetetlen (VÉ-CÉ > 20)
- **Célzó dobás** (Játék mód): a CÉ/VÉ box kattintható (cursor: pointer). Kattintásra `CélzóDobasPopup` nyílik (TamadoDobasPopup mintájára, két fázis):
  - **Fázis 1:** a Támadó dobás képlet-központú elrendezése (`terület="távharc"`: CSAK a távharci taktikák / helyzetek, a `rejtett` helyzetek és az `oldal: védő` taktikák (Lövéskitérés) nélkül; a dobás előtt az E/H szint és a CÉ követi a kapcsolást): fejléc + Fegyver extrák ikon → megjegyzések → képlet `CÉ [± bónusz] + k20 vs VÉ` (VÉ narancs; bónusz = fegyver-extrák CÉ-je + kézi, forrással a `Bónusz` kapszula mögött) → **Előny / Hátrány** blokk keret nélkül, kis nagybetűs címkével, teljes szélességben (mint a Sebzés popupban; `ElonyLepteto` + `ForrasLista`, `cé_dobás` hatások; a léptető értéke csak szövegszínnel jelölve) → kapszulasor (Taktika / Harci helyzet / + Bónusz) → Dobás gomb + „kézi" link
  - **Fázis 2:** Eredmény vs VÉ kijelzés (két nagy szám „vs"-sel), alatta részlet: `CÉ (X) + k20 [rolls] → Y`, alatta Találat (zöld) / Nem talált (piros).
  - Hatásforrások: harci helyzetek, taktikák (fokok), státuszok, fortélyok - mind aminek `cé_dobás` célú Előny/Hátrány hatása van.
  - **Sebzés** (Találat után, a közös `SebzesPopup`): SP = `calcTávSP` (alap + Erőbónusz + Mesterfegyver, §17.6); a „Statikus bónuszok" listája a bontást mutatja (Erőbónusz, „Mesterfegyver - <fegyver>"). Íjnál is így (nincs külön kapcsoló). A fegyverkártya és a kalkulátor SP-je ugyanez.
  - Mellé katt / Escape bezár.
- Szorzó×Cella: szürke (`#999`), nem kattintható
- Táv: zöld keret + zöld érték, kattintható → Távolság popup (−/+ gombok, cella kijelzés)

**Szorzó pickerek (2×2 + 1 grid, mindig nyitva):**
- Cél mozgása | Lövész mozgás | Méret | Észlelhetőség | Szél ereje
- Aktív elem: zöld keret, default: alapeset (Álló 1×, Mozdulatlan 0×, Átlagos 0×, Jól kivehető 0×, Szélcsend 0×)
- Formátum: `Nx: leírás`

**Lövéskitérés box (Játék mód, MINDIG látszik):** önálló, **védekező** eszköz (md/073) - a karakter a CÉLPONT, saját Akrobatikájával tér ki egy BEJÖVŐ (támadó) fegyver lövése elől. Teljesen független a kimenő lövés-kalkulátortól; nincs szükség felvett távfegyverre. Ha van kiválasztott (kimenő) fegyver: a szorzó-grid utolsó cellájában (Szél ereje mellett; keskeny képernyőn, ≤480 px, a grid 1 oszlopos, így alatta); ha nincs: standalone jelenik meg. Tartalma:
- Fejléc: „Lövéskitérés" címke + jobbra „Akrobatika + Gyorsaság: N" (szűk cellában a címke alá törik) (Akrobatika szint + Gyorsaság + a fortélyok `lövéskitérés` célú módosítója - Lövéskitérés fejlesztése: +2).
- Bejövő fegyver: 5 kategória-chip egy sorban (Tárgy / Korl. / Dobó / Íj / Nyílp.; title-ben a teljes név), halvány-kék kijelölt állapot. A kategória az md/078 szerint az Osztóból adódik (1=Nem alkalmas, 2=Korlátosan alkalmas, 3=Dobófegyver, 4=Íj, ≥5=Nyílpuska); konkrét fegyver nem kell, csak a kategória dönt. Alapállapot: nincs kategória, „Válassz bejövő fegyvert" hint.
- Távsáv-lista: a kiválasztott kategória `konstansok.lövéskitérés` sorai függőlegesen, soronként Táv / Célszám / Esély oszloppal (fölötte kis fejlécsor). Táv sávként: `előző max_táv-max_táv m` (első: `0-2 m`). Esély: `NN%`, 0-nál „lehetetlen", 1-nél „biztos". Semleges sor-háttér, csak az esély szövege színes: piros <30%, sárga, zöld >70%; kijelölt sor a szorzó-pickerek halványzöld kitöltése. A doboz szürke keretű (egy fokkal világosabb, mint a szorzó-dobozoké), eltérő háttérrel. Kategóriaváltás törli a sáv-választást. (A régi méter-léptető és „hatótávon kívül" gát megszűnt: a tábla utolsó sávja a határ.)
- „Kitérés · N%" teljes szélességű gomb: `Akrobatika+Gyorsaság + k10` képzettségpróba → popup (KÉ/TÉ dobás mintája), Siker/Sikertelen. Sáv nélkül tiltott („Válassz távot"). 0% esélynél a gomb nem dobható, piros „Lehetetlen", 100%-nál zöld „Biztos kitérés" felirattal (a keret is a felirat színű). Ha egy harci helyzet / státusz a mozgást tiltja: piros „Nem tudsz kitérni: <forrás>".

### Támadás db formátum
- `Xx` = X támadás / kör (1 + FLOOR(harckeret / sebesség))
- Sebesség = -1 (nyílpuska): `1/2 kör` alapeset, "Nyílpuska újratöltés fejlesztése" ≥1.fok + "Nyílpuska újratöltés" helyzet aktív → `1x`; táras nyílpuska (Kharei) → `1x`

### Popupok (createPortal)
- MF fok: 0–3 kerek gombok
- Idea: -5..+5 kerek gombok (3 sor)
- Távolság: −/+ gomb + szám + cella (hold gyorsulás)
- Törlés megerősítő

### Adatforrások
- `tables/tavfegyverek_v2.json` (név, CÉ, Osztó, Sebesség, Harcmodor, hatótáv_bázis/erő_szorzó, Kategória, sebzésjelleg)
- `tables/tavharc_szorzok.json` (5 kategória: célpont_mozgás, lövész_mozgás, célpont_méret, észlelhetőség, szél)
- `tables/harcmodor_kepzettsegek_bonuszok.json` (CÉ oszlop)
- `konstansok.mesterfegyver_bónuszok` (CÉ mező)

---

## 3. Tulajdonságok + Képzettségek fül/screen

### Fejléc (legfelül)
- **Becenév** sor (CSAK szerkesztő módban, full szélességű box): `Becenév: Agi` - tap a boxra → közös Becenév + Név szerkesztő popup (lásd lentebb; max 12 karakter). Jobb oldalon egy kétrészes kapszula (`.tul-becenev-kapszula`, alap kinézet mint a `.kocka-chip`):
  - bal rész: Előtörténet gomb (`előtörténet` ikon = lucide ScrollText, szürke) → Előtörténet overlay (lásd lentebb)
  - jobb rész (függőleges elválasztó után): JK/NJK toggle (`.tul-kapszula-jk`) → `jk` mező váltás (Játékos Karakter / Nem Játékos Karakter); JK zöld felirat, NJK alap szövegszín
- **Név + Szint** sor (CSAK szerkesztő módban, két box egymás mellett):
  - Név box (flex:1): `Név: von Agabor` - tap → ugyanaz a közös Becenév + Név popup (max 40 karakter). A popup: felül Becenév, alatta Név input; nincs OK/Mégse - a mellé-katt menti (üres név nem íródik felül) és zár, Enter a Becenév mezőben a Névre ugrik, a Névben ment és zár, Escape elveti a változtatást
  - Szint box: `Szint: 8` - tap → gombgrid popup (3-21, 5 oszlop flexbox, utolsó sor középre)
- **Játék módban**: `Név: "{név} ({faj}, {kor})"` full box + külön Szint box (Becenév + chipek rejtve)
- **Böngésző tab title**: `document.title = karakter.becenév || 'Szilánk'`
- **Faj + Kor** sor (CSAK szerkesztő módban):
  - Faj box (flex:1): `Faj: <érték>` - tap → `PickerOverlay` lista (faj nevek a tables/fajok.json-ból; aktuális ✓ + zöld keret; választás = bezárás)
  - Kor box: `Kor: 32` - tap → +/− overlay (long press gyorsítás: 200ms→30ms, 7s után ×10 lépés, 1–2000)
- **Anyanyelv** (CSAK szerkesztő módban): `Anyanyelv: <érték>` box - tap → `PickerOverlay` lista (`tables/nyelvek.json`, ABC sorrend; mint a Faj)
  - Módosítás → szinkronizálja kiérdemelt Nyelvismeret fortélyokat (Közös Alap + anyanyelv Alap, `kiérdemelt: true`)
- **Játékos box** (CSAK szerkesztő módban): `Játékos: Attila` - tap → szerkesztő popup (max 40 kar)
  - Mentés fájlnévben: `karakternév_játékosnév_Xtsz.json` (ha ki van töltve)

### Előtörténet overlay

Fullscreen overlay, a Tulajdonságok fejléc Becenév-kapszulájának Előtörténet (tekercs) gombjával nyílik (`ElotortenetOverlay.tsx`). ✕ vagy Escape / háttér-katt zárja. Biográfiai és narratív mezők egy helyen. Mezők (mind `.field-input`, karakterlimit `slice`-olva):

| Mező | Típus | Limit | Tárolás |
|------|-------|-------|---------|
| Becenév | input | 12 | `karakter.becenév` |
| Név | input | 40 | `karakter.név` |
| Kor | picker gomb (`KorPicker`) | 5–500 | `karakter.kor` |
| Vallás | picker gomb (`VallasPickerOverlay`) | - | `karakter.vallás` (üres = "Hitetlen") |
| Származás helye | input | 40 | `karakter.előtörténet.származás_helye` |
| Szociális érzék | textarea (2 sor) | 200 | `karakter.előtörténet.szociális_érzék` |
| Külső | textarea (2 sor) | 200 | `karakter.előtörténet.külső` |
| Előtörténet | textarea (8 sor) | 5000 | `karakter.előtörténet.előtörténet` (karakterszámláló: `{n}/5000`) |

- A Becenév/Név/Kor inline is szerkeszthető a fejlécben; itt egy helyen összefogva a többi biográfiai mezővel.
- `előtörténet` objektum: `{ származás_helye, szociális_érzék, külső, előtörténet }` (schema: `karakter.yaml`, betöltéskor `DEFAULT_ELOTORTENET` pótolja a hiányt).


### Tulajdonságok
- Tulajdonság pontok kijelzés (szerkesztő mód): `Tulajdonság pontok: X/Y` (piros ha túllépés)
- 8 tulajdonság fix 2 oszlop x 4 sor grid-ben (fentről lefelé, aztán következő oszlop)
- Megjelenítés: teljes név + érték egymás mellett, pl. `Erő: 3`
- Nem reszponzív, fix layout
- Szerkesztő módban: tap → popup overlay gomb-grid (-5..+7), érték választás azonnal bezárja
- Játék módban: tap → **Tulajdonságpróba popup** (`TulajdonsagProbaPopup`):
  - Fejléc: "Tulajdonságpróba" (normál font-weight) + jobb felső sarokban ⟲ reset gomb (36px, disabled dobás előtt, aktív dobás után → eredmény törlése, újradobás lehetősége)
  - Alcím: `{Tulajdonság neve} ({érték})` (kék szín, bold)
  - Nehézség gomblista (inline, `kep-proba-neh-list`): 3 (Könnyű), 4 (Átlagos), 5 (Nehéz), 6 (Nagyon nehéz), 7 (Rendkívül nehéz), 8 (Emberfeletti). Aktív: `vallas-active` class.
  - Előny/Hátrány picker gomb (field-btn → overlay popup): Hátrány-2, Hátrány-1, - (default), Előny+1, Előny+2. Placeholder: "→ Előny / Hátrány".
  - Összesítő sor: `{tulajdonság érték} vs {célszám}` (monospace)
  - **Dobás gomb** (k6): disabled amíg nincs Nehézség kiválasztva. Előny/Hátrány címke alatta (Előny → zöld, Hátrány → sárga).
  - Ha lehetetlen (`tulajdonság + 6 < célszám`): piros "Lehetetlen" label a Dobás gomb helyén.
  - Ha biztos siker (`tulajdonság + 1 >= célszám`): zöld "Biztos siker" label a Dobás gomb helyén.
  - Eredmény: nagy szám + vs + célszám, alatta Siker/Sikertelen, alatta k6 értékek (szóközzel elválasztva, kiválasztott bold).
  - Előny/Hátrány dobás k6-tal: Előny+N → (N+1) db k6 legnagyobb, Hátrány-N → (|N|+1) db k6 legkisebb.
  - Nehézség/Előny-Hátrány váltás törli az eredményt (újbóli Dobás gomb).
  - Escape: ha belső picker (Előny/Hátrány) nyitva → azt zárja; egyébként teljes popup bezárás.
  - Dismissible (háttér-katt zár)
- **Faj limit warning**: ha az érték meghaladja/alulmúlja a kiválasztott faj min/max keretét → sárga szín + automatikusan megjelenő info box (`Faj max: X` vagy `Faj min: X`), nem zárható kattintással

### Képzettségek (alatta, csoport-bontásban)
- Csoportok sorrendje: Fizikai → Világi → Alvilági → Művészeti → Tudományos
- Harci és Misztikus csoportok átkerültek: Harci → Harcértékek fül, Misztikus → Misztikus fül
- Csoportok összecsukhatóak (header koppintásra toggle, ▸/▾ nyíl + elemszám)
- Játék módban: üres csoportok elrejtve
- Minden képzettség: név + szint (0-15) + ✕ törlés gomb
- Szint színkód: 0=piros, 1-8=fehér, 9+=zöld, >tsz limit=piros
- Csoportonként 1 db "Új képzettség..." gomb (Szerkesztő módban): kattintásra overlay picker popup nyílik (azonos stílus mint a Fortély picker - `fort-picker-popup` CSS). Entry-k: képzettség név + 🔗 szabályrendszer link + ▾ lenyitó nyíl. Accordion tartalma: `KepzettsegDetails` közös komponens (Primer, Próba, Domináns, Kiterjesztő fortélyok, Szituáció linkek). Kiválasztás → azonnal felugrik a szint választó popup.
- Törlés (✕ gomb): szint=0 → azonnal töröl, szint>0 → piros "Törlés" gombot tartalmazó megerősítő dialógus
- Többszörös képzettségek felvételkor csoportosítva a testvéreik mellé kerülnek

#### Többszörös képzettségek
- A `többszörös` mező a képzettség YAML-ban **string lista** (nem boolean):
  - `[]` → egyszer felvehető, normál viselkedés
  - `["Közelharc", "Kardvívás", ...]` → fix lista, dropdown-ban `"AlapNév: AlNév"` formátumban
  - `["*"]` → szabad szöveges, custom dialógus (max 20 karakter), `"AlapNév: alnév"` formátumban
- Megjelenítés: prefixes (`"Harcmodor: Közelharc"`, `"Ősi nyelv ismerete: Enoszukei"`)
- Belső tárolás: fix listánál alnév önmagában, szabad szövegesnél `"AlapNév: xyz"`

#### Tradíció képzettség (speciális)
- Nem a `többszörös` yaml mezőt használja - saját picker logika
- Felvételkor: kétlépéses tradíció picker popup (`tables/tradiciok.json`-ból)
  - Altípus nélküli tradíciók (pl. Magasmágia): közvetlenül választható → `"Tradíció: Magasmágia"`
  - Altípusos tradíciók (Bárdmágia, Sámánmágia, Szakrális): második lépés altípus picker
  - Szakrális: pantheon-csoportosított isten lista (leírással)
  - Eredmény: `"Tradíció: Bárdmágia (Csepűrágó)"`, `"Tradíció: Szakrális (Darton)"`
- Egyszer felvehető: ha bármilyen `"Tradíció: ..."` létezik → eltűnik a dropdown-ból
- Primer képzettségként kezelt (prefix-match logikával)

#### Képzettség limitek
- Primer max szint = TSz, Szekunder max szint = TSz + 3
- Túllépés: név ÉS szint szám pirosra vált (`kep-over` CSS class)

#### Viselkedés Szerkesztő módban
- Rövid koppintás: nem csinál semmit
- Tap: szint választó popup (gombok 1-15 grid, 5x3 elrendezés, aktív=zöld), érték választás azonnal bezárja
- Escape: popup bezárás

#### Viselkedés Játék módban
- Koppintás: lenyílik accordion adatlap - `KepzettsegDetails` közös komponens:
  - **Primer** jelölés (ha primer képzettség)
  - **Próba**: dobható / nem dobható / ellenpróba
  - **Domináns tulajdonságok**: pl. "Ügyesség, Gyorsaság"
  - **Kiterjeszti Normál / Kiterjeszti Erős**: a kiterjesztő fortélyok két külön sorban, szintfüggő szín-jelzéssel. Felvett (fok ≥ 1) = zöld (`fort-req-met`, `--success`); hiányzó Normál = sárga (`kit-hiany-normal`, `--warning` - a próba Hátrány-2-vel még dobható); hiányzó Erős = piros (`kit-hiany-eros`, `--error` - a próba nem dobható). Ha a kiterjesztés-tételnek van leírása (`kiterjesztesek.json` `leírás`), a fortély neve kattintható (`kit-nev-info`, pontozott aláhúzás) → `PopupOverlay` a kapcsolat leírásával (`kit-info-popup`). Leírás nélkül a név nem kattintható. (2026-10-28)
  - **Szituációk**: kapcsolódó szituáció linkek (🔗 prefix, kék, új tab). Forrás: `data/sources/szituaciok.yaml` `kapcsolódik` (`képzettség:<id>` → `kepzettsegek.json` `kapcsolódó_szituációk`; `képzettség:<id>/<elem>` → `kapcsolódó_szituációk_elem`, a karakter eleme szerint, pl. Harcmodor: Közelharc → Belharc folyamata). Fortélynál ugyanez (`fortély:<id>` → `fortelyok.json` `kapcsolódó_szituációk`, a fortély info-panelen, pl. Úszás → Víz alatt bírni).
- **Szabályrendszer link** (🔗): mindig látható a sor jobb oldalán (nem az accordion-ban), mindkét módban
- **🎲 gomb**: csak Játék módban, csak accordion nyitva, a sor headerben jelenik meg
- **Közös komponens**: `KepzettsegDetails.tsx` - a picker és a game-mode accordion azonos komponenst használja
- **🎲 Képzettségpróba popup** (csak Játék módban, accordion alján): kattintásra `PopupOverlay`
  - Fejléc: "Képzettségpróba" (normál font-weight) + jobb felső sarokban ⟲ reset gomb (36px, disabled dobás előtt, aktív dobás után → eredmény törlése, újradobás lehetősége)
  - Alcím: `{képzettség neve} ({szint})` (kék szín, bold)
  - Két oszlopos inline gomblista (`kep-proba-dual-list`): bal oszlop = **Tulajdonság** (mind a 8, érték kijelezve), jobb oszlop = **Nehézség** (célszámok 6–21, apró ▾ lenyitó alul a 21 feletti célszámokhoz: 24, 27, 30). Aktív: `vallas-active` class. A képzettség **domináns tulajdonságai** (data: `domináns_tulajdonságok`) kiemelt háttérrel (`kep-proba-dominans`) - a megfelelő választás vizuális súgása. Képzetlen (konkrét képzettség nélküli) próbánál nincs kiemelés.
  - **Kiterjesztő fortély picker** (alattuk, csak ha a képzettségnek van kiterjesztő fortélya - md/030_08_01): field-btn gomb → overlay popup picker. Placeholder: "→ Kiterjesztő fortély". Opciók: `nincs ❌` (default, törzstudás - sima dobás) + a kiterjesztő fortélyok, mindegyik mellett kis státusz pötty (mint a Szabad fortély pötty): zöld=felvéve, sárga=hiányzó Normál, piros=hiányzó Erős. A kiterjesztés a fortély **foka** szerint statikus módosítót ad a próba alapjára (`calcMultiKiterjesztésMod`, konstansok.yaml `próba.képzettség.kiterjesztés_*`): Normál 0.fok (nincs felvéve) → `-3`, 1.fok → `+0`, 2.fok → `+2`. A módosító a chipen a fortély neve után látszik (pozitív zöld, negatív piros), és benne van az összesítő alapban. Erős 0.fok → a Dobás gomb helyett `Nem dobhatsz` piros felirat; 1-2.fok mint Normál. A kiterjesztés NEM Előny/Hátrány forrás (azt csak a Státuszok / Felszerelés adják). A Dobás gombban a „Dobás" felirat alatt megjelenik az aktuális `Előny+N`/`Hátrány-N` címke (Előny → zöld, Hátrány → sárga). Dobás után az eredmény szám és a Siker/Sikertelen felirat végén egy kis ▾ nyíl (`kep-proba-bontas-nyil`, alapból csukva, az ablak magassága nem nő; nyitva ▴ és a sor megjelenik) rejti a dobott k10 érték(ek)et (`k10: X` vagy több érték Előny/Hátrány esetén, az Előny/Hátrány címkével). Közös a Tulajdonságpróba popuppal (`ProbaEredmeny`).
  - **Dobás gomb**: szürke/inaktív, amíg nincs Tulajdonság ÉS Nehézség is kiválasztva. Ha a próba lehetetlen (tulajdonság + képzettség szint + max k10 (10) < célszám), a Dobás gomb helyén `Lehetetlen` piros felirat. Ha biztos siker (tulajdonság + szint + 1 >= célszám), a Dobás gomb helyén `Biztos siker` zöld felirat.
  - Összesítő sor: `{tulajdonság érték} + {szint} vs {célszám}` (monospace)
  - **Dobás gomb** → `Tulajdonság + Képzettség szint + k10` (rollK10). Eredmény inline a Lövéskitérés popup mintájára: két érték egy sorban - nagy eredményszám + kis „vs" + piros célszám -, alatta színes Siker / Sikertelen. Tulajdonság/nehézség váltás törli az eredményt (újbóli Dobás gomb jelenik meg).
  - Escape: ha belső picker (Kiterjesztő fortély) nyitva → azt zárja; egyébként teljes popup bezárás.
  - **Helyzetfüggő módosítók** picker (ha a képzettségnek van `helyzetfüggő_módosítók` tábla a yaml-ban): field-btn gomb → overlay popup. Kategóriánként lista (pl. "Fényviszonyok", "Zaj", "Anyag minősége"), soronként érték + leírás. Kiválasztott sor(ok) bónusza hozzáadódik a próba képlethez (`szitModÖsszeg`). Pozitív: zöld, negatív: piros megjelenítés. Dobás/eredmény resetelődik módosítóváltáskor.
  - **Szerepjátékos módosító**: nincs külön UI - a képzettség yaml `helyzetfüggő_módosítók` közé felvett standard `single` tábla ("Szerepjátékos módosító" kategória, `-3; 0; +3` sorok). Ugyanúgy jelenik meg és számol, mint a többi helyzetfüggő módosító. (Jelenleg: Befolyásolás, Nyomozás.)
  - **Aktív státuszok hatása** (automatikus): a session `aktív_státuszok`-ból kiszámolt Előny/Hátrány (`engine/statusz-proba.ts`). Ha a státusz `hatások[]`-ban van `képzettségpróba` célú `előny`/`hátrány`, az automatikusan bekalkulálódik a dobásba. E/H bontás accordion a Dobás gomb alatt. Alkategóriás státusz (pl. Érzékvesztés: Látás) érintette próbán (Észlelés) érzék-választó chip-sor (felirat nélkül, a sor kitöltve): a státusz alkategóriái, az érintettek ⚠-vel; alapból az első érintett kiválasztva, újrakattintás = egyik sem (más érzék / Intuíció). A büntetés csak a választott érzékre hat.
  - **Helyzetfüggő státusz-sorok** (`szituációs`, pl. Hangulat: kreatív / koncentráció, Eszmélet: Fájdalomtűrés áfiumtól): a forráslista alatt kapcsolható sorok (`SzituaciosEHLista`: szaggatott keret = ki, folytonos = be), alapból ki; a bekapcsolt sorok összege a forrás-szintbe számít (clamp előtt). Váltás törli az eredményt. Ugyanez a Tulajdonságpróba popupban (pl. Áldott / Átkozott Tulajdonság: feltétel esetén).
  - **Fortélyok** tábla (multi, a picker végén): a karakter fortélyainak szituációs próba-bónuszai erre a képzettségre (fortély `módosítók`: `képzettségpróba` + `alcél: képzettség:<név>`), felirat „Fortély (fok): megjegyzés", alapból KI - a helyzetet (pl. Fakír: kínzás) a játékos/KM dönti el. Forrás: `engine/effekt.ts → fortélyPróbaBónuszok`.
  - **Tulajdonságpróba popup**: Extrák → „Fortélyok" kapcsolók ugyanígy (`tulajdonság:<kulcs>`; Érzékenységnél az `érzék_próba` sorok is, pl. Emberentúli látás +2), a bekapcsoltak a Tulajdonság értékéhez adódnak.
  - **Próba enyhítések** (fortély yaml `próba_enyhítések[]`): ha a karakter rendelkezik a fortéllyal, az csökkenti/kioltja a helyzetfüggő módosítók negatív hatását (kategória + sor szintű illesztés).
  - **Módosító tábla módok** (`ModositoTabla.mód`): `'single'` (default, egy sor választható), `'multi'` (több sor összegződik).
  - Dismissible (háttér-katt zár)

### KP sáv (Szerkesztő módban, minden fülön)
- Fix sáv a tab-bar felett, két szekció (bal/jobb, független háttérszín)
- Bal: `Maradt KP: X` - zöld háttér (normál), piros ha X < 0
- Jobb: `Primer keret: Y` - zöld háttér (normál), piros ha Y < 0 (primer túllépés)
- Primer keret = primer_limit - primer_költés
- Primer költés = primer képzettségek KP + primer fortélyok KP + kp_hm + kp_cm
- Primer limit = összes_kp + fortély_bónusz_kp
- Dinamikusan frissül minden módosításnál
- Játék módban eltűnik
- **Kattintható** (cursor: pointer): klikk → KP info popup (`PopupOverlay`)
  - Cím: "KP képlet bontás"
  - Szekciók: Keret (Összes KP + formula, Szekunder KP + formula, Speciális KP, Összes keret összeg), Elköltött (Képzettségek, Fortélyok, HM, CM, összeg), Eredmény (Maradt KP: zöld/piros), Primer bontás (keret, költés, delta)
  - Formula sorok: dőlt, dim szín, kis betű (11px)
  - Stílus: `.kp-info-popup` (max-width: 320px), `.kp-info-section` (border-bottom elválasztó), `.kp-info-val` (monospace, bold, jobbra igazított), `.kp-info-pos`/`.kp-info-neg` (zöld/piros)

### Primer KP bontás doboz (Tul/Képz fül alja)
Részletes kategóriánkénti KP bontás: `.debug-box` stílus (dashed border, szürke szín, 12px betű).
- HM + CM, Harci képzettségek (harcmodorok + harci csoport), Misztikus képzettségek, Primer világi képzettségek, Harci fortélyok, Misztikus fortélyok
- Per-item részletezés behúzva (`· név (szint.sz): X KP`)
- Összeg sor: „Össz primer: X KP" (border-top elválasztó)

---

## 4. Fortélyok fül/screen

Fortélyok listája csoport szerint: ⚔️ Harci → 🏹 Távharc → 🔧 Általános → 👁️ Érzékek → 🆓 Szabad → ⭐ Kiemelt.
A "Misztikus" csoport a Misztikus fülre került (nem jelenik meg a Fortélyok fülön).
A "Távharc" csoport a `fortelyok/tavharc/` mappából jövő fortélyokat tartalmazza (logikailag harci, vizuálisan elkülönítve).

### Megjelenés
- Csoportok összecsukhatóak (header koppintásra toggle, ▸/▾ nyíl + elemszám)
- Játék módban: üres csoportok elrejtve
- Kompakt lista: név + fok pöttyök (●/○). Mindig 3 hely, balról jobbra töltődik (filled = felvett fok), maxfok feletti helyek láthatatlanok. Max fok elérve: zöld szín.
  - Nyelvismeret kivétel: fok szám helyett "Alap" (1) / "Udvari" (2) label, fok választó gombok lekerekített téglalapok, `.nyelvismeret-fok` class
- Ingyenes keret alatti többszörös fortélyoknál halvány zöld ● pötty a név mellett (`fort-ingyenes-dot` class)
- ✕ törlés gomb minden fortélynál (szerkesztő módban)
- Csoportonként 1 db "Új fortély..." gomb (szerkesztő módban): kattintásra overlay picker popup nyílik

### Fortély picker overlay (FortelyPickerOverlay)

Minden csoport "Új fortély..." gombjára nyíló overlay popup (azonos minta mint a Tradíció/Altípus picker).

**Felépítés:**
- Fejléc: "+ Új fortély" label + ✕ bezáró gomb (jobb felső sarok)
- Lista: görgethető kártya-lista (`.fort-picker-list`), max 80vh-60px magasság
- Háttér-katt / Escape: bezár (OverlayPortal dismissible)

**Entry (kártya) felépítése:**
- **Felső rész** (kattintásra kiválaszt + bezár):
  - Bal: Fortély neve (bold) + (maxfok) + opcionális jelölések (●N, 🎁KP)
  - Jobb szél: 🔗 szabályrendszer link (ha van md_fájl) + ▾ lenyitó nyíl (ha van tartalom)
- **Accordion details panel** (▾ nyíl kattintásra nyílik/csukódik, nyitva → ▴ rotate animáció):
  - Tartalom: `FortelyDetails` közös komponens (leírás, fokonkénti hatás, követelmény, kiterjesztés normál/erős)
  - Picker módban: összes fok hatása és követelménye megjelenik

**Jelölések a név sorban:**
- Normál: `FortélyNév (maxfok)`
- Ingyenes kerettel (Kultúrkör, Helyismeret): `●N` (N = maradék ingyenes keret, zöld szín)
- Szabad fortélyok: `●N` ha van szabad ingyenes keret (TSz db összesen a csoportból)
- Nyelvismeret: `●N` (N = maradék nyelvtanulás pont)
- KP-t adó (Vakság, stb.): `🎁6KP` vagy több foknál: `🎁6-12-18KP`
- `spec_típus: "fegyver"`: disabled (szürkítve) ha nincs fegyver a karakteren vagy mindhez felvéve
- `spec_típus: "nyelv"` (Nyelvismeret): disabled ha pont keret elfogyott
- Szabad csoport: lista alján "⭐ Egyedi fortély" entry (saját, egyedi fortély létrehozása)

**Stílus (FortelyokScreen.css):**
- `.fort-picker-popup`: saját background/border/border-radius, `max-height: 80vh; overflow-y: auto` - NEM flex layout (lásd Overlay Layout Konvenció)
- `.fort-picker-list`: flex column, padding, gap - NEM kap saját scroll (a szülő popup scrolloz)
- `.fort-picker-item-wrap`: kártya wrapper (input-bg, border, border-radius)
- `.fort-picker-item-top`: flex row (tartalom + opcionális md link + nyíl)
- `.fort-picker-dot`: 28×28 kerek gomb, ▾ nyíl (16px), katt → accordion toggle, nyitva: `rotate(180deg)` + `transition: 0.15s`
- `.fort-picker-disabled`: opacity 0.4, pointer-events none
- `.md-link-wrap`: inline span (stopPropagation wrapper a szabályrendszer linkhez)

**Komponens:** `FortelyPickerOverlay.tsx` (OverlayPortal, useState expandedNév)

### Többszörös fortélyok (generikus, `többszörösség` yaml mező alapján)
- `spec_típus: ""` → normál, egyszer felvehető
- `spec_típus` nem üres + `spec_lista: [...]` → fix lista dropdown (pl. Kultúrkör: 29 elem). Már felvett elemek kiszűrődnek.
- `spec_típus: "fegyver"` + `spec_lista: []` → dropdown a karakter fegyvereiből (Harcértékek fülről). Disabled ha nincs fegyver / mindhez felvéve.
- `spec_típus: "nyelv"` + `spec_lista: []` → custom styled gomb-lista overlay (`SpecPicker` csoportos ág: `.spec-picker` + `.spec-picker-csoport` narancssárga fejléccel + `.spec-picker-btn` gombok, `tables/nyelvek.json`-ból, max 70vh scrollozható). Mellé katt/Escape cancel. Már felvett nyelvek kiszűrődnek.
- `spec_típus` egyéb + `spec_lista: []` → freetext popup (max 20 karakter) (pl. Helyismeret, Páros harc)
- Felvett példányok neve: `"AlapNév - alnév"` formátum (pl. `"Kultúrkör - erv"`, `"Helyismeret - Erion"`)

### Szabad fortélyok speciális kezelés
- Csoport-szintű ingyenes keret: TSz db (az egész szabad csoportból összesen)
- Ingyenes keretbe eső fortélyok: halvány zöld ● pötty a név mellett
- Keret felett: 6 KP/db (szekunder KP-ból)
- Kiérdemelt fortélyok (`kiérdemelt: true`): ⭐ jelölés (fok>1: ⭐➕), nem fogyasztják se a keretet se a KP-t
- Felvételkor popup: "Felvett" / "⭐ Kiérdemelt" választó (csak `kiérdemelhető: true` fortélyoknál)
  - Kultúrkör / Helyismeret (`ingyenes_perszint`): ha a nem-kiérdemelt példányok elérték az ingyenes keretet, a popup piros figyelmeztetést mutat (`ingyenesKeretFigyelmeztetés`): efölött csak ⭐ Kiérdemelt, KP-ból nem; a gomb felirata ilyenkor "Felvett (kereten felül)" (választható marad, felvétel után a sor piros)
- **Egyedi fortély popup** (`EgyediFortelyPopup`): név input (max 20) + "Kiterjeszti (opcionális)" képzettség lista (ABC rendezés, hu locale, toggle gombok)

### Nyelvismeret pont keret
- Nyelvtanulás képzettség 4. szinttől: `(szint - 3) x 3` pont
- Fizetős fok számítás: nem-kiérdemelt teljes foka + kiérdemelt `max(0, fok-1)` (első fok ingyenes)
- Nyelvismeret fizetős össz-fok ≤ pont keret
- Túllépés: utolsó N fizetős sor piros (név + fok), incl. kiérdemelt ha fok>1
- Dropdown disabled ha keret elfogyott

### KP logika (fortélyok)
- `kp_perfok` yaml mező: `6` (normál), `0` (ingyenes/kiemelt, pl. Kultúrkör, Helyismeret, Nyelvismeret), negatív (KP-t ad; kiérdemelt példány nem ad)
- `ingyenes_perszint` yaml mező: `0` (nincs ingyenes), `2` (minden 2. TSz-en 1 db ingyenes, kezdve 1.TSz)
- Ingyenes keret képlet: `floor((TSz + 1) / ingyenes_perszint)`
- Az ingyenes keret feletti nem-kiérdemelt példány KP-ért NEM vehető: szabályhűség-hiba, a sor piros (csak kiérdemeltként, KM adja)
- Többszörös fortélyok KP számítása a base name alapján (`"Kultúrkör - erv"` → lookup `"Kultúrkör"`)

### Viselkedés Szerkesztő módban
- Rövid koppintás: nem csinál semmit
- Tap: fok választó popup (kerek radio gombok 1..maxfok, aktív=zöld), érték választás azonnal bezárja
  - maxfok=1 esetén NEM ugrik fel popup (se felvételkor, se tap-re) - ehelyett "1 fok a maximum" hint (2s)
- Felvételkor (`+ Misztikus fortély...` gomb → `ListaPicker` overlay): maxfok>1 → azonnal fok popup (egyik sem pre-selected, fok: 0-val kerül be); többszörös → megfelelő picker popup
- Mesterfegyver bejegyzések: szinkronizálva fegyver példányokból (Harcértékek fül). A Mesterfegyver
  `többszörös_típus: "fegyver"` - a picker a karakter fegyvereihez köti; felvétel a Fortélyok fülön is lehet.
- ✕ törlés: mindig megerősítő dialógus (piros "Törlés" gomb)
- Escape: popup bezárás

### Viselkedés Játék módban
- Koppintás: lenyílik inline accordion info panel (`.info-panel`) - `FortelyDetails` közös komponens:
  - Leírás (dőlt)
  - Hatás (aktuális fok hatás szövege)
  - Követelmény (ha van)
  - Kiterjeszti (normál + erős képzettség lista, zöld=felvett / szürke=hiányzó)
- Szabályrendszer link (🔗): mindig látható a sor jobb oldalán (nem az accordion-ban)
- **Közös komponens**: `FortelyDetails.tsx` - a picker és a game-mode accordion azonos komponenst használja

### Követelmény ellenőrzés
- Gépileg ellenőrizhető típusok: `képzettség` (szint), `fortély` (fok)
- Nem teljesülő követelmény: piros bal border (`.fort-kov-hiba`) + automatikus piros info sor (`.info-panel-error`, "⚠ Követelmény: X ≥ Y")
- OR lista (név tömbben): bármelyik egyezés elegendő
- Harcmodor összevonás: ha a követelmény lista összes eleme harcmodor → "Harcmodor ≥ X" (rövidített). Mesterfegyvernél fegyver-specifikus: "Harcmodor - Kardvívás ≥ X" (fegyver kategória → harcmodor lookup)
- Többszörös fortély követelmény (pl. Nyelvismeret): bármelyik példány teljesítheti
- Case-insensitive összehasonlítás mindkét típusnál
- Rendezés: azonos nevűek együtt (ABC) → azon belül fok desc

### Mód váltás
- Game → Szerkesztő váltáskor: info accordion resetelődik (nyitott panel bezáródik)

---

## 4b. Harcértékek fül/screen (🛡️)

HM vásárlás, fegyver és páncél konfiguráció. Szerkesztő módban teljes szerkeszthetőség, Játék módban read-only.

- Alap font-size: `16px` (konzisztens a többi füllel)
- Szekció fejlécek: `17px bold`

### HM szekció
- HM TÉ, HM VÉ: +/- gombok + érték
- Validáció: HM összeg ≤ max_HM, aszimmetria ≤ max_HM_aszimmetria
- Info sor: `HM keret: X`
- Piros szín ha túllépés
- CM szerkesztés: áthelyezve a Távharc fülre

### Harci képzettségek (szerkeszthető)
- Összes harci képzettség: harcmodor többszörösök (Közelharc, Kardvívás, stb.) + önálló (Alakzatharc, Harci láz)
- Display name: közelharci harcmodorok → "Harcmodor: X", távharci → "Táv. harcmodor: X", egyéb → csak a név
- `.item-row` stílusú box-ok (azonos a Tul/Képz fülön lévő sorokkal): név (flex:1) + ✕ + szint
- Kattintás a sorra: szint picker popup (grid gombok 1-15, mint Tul/Képz fülön)
- szint > tsz: piros (`kep-over`)
- ✕: megerősítő popup
- Dropdown: "+ Harci képzettség..." (nem felvett elemek)

### Fegyverek
- Fegyver példány kártyák listája
- Kompakt kártya (2026-11):
  - Cím: becenév, ha van, különben a fegyver típusneve (MK fegyvereknél suffix nélkül); mellette az MF fok pöttyökben (`.he-mf-dots`: max fok darab, teli / üres, fakó fortély-lila, mint a fortély fok-pöttyök; mindig látszik, 0-nál mind üres; hibánál piros; koppintás → MF fok választó), alatta a hiba-sor.
  - Alcím (12px, halvány): `típusnév (csak ha becenév a cím) · anyag (csak fém fegyvernél) · Idea N`.
  - Jobb felül ikon-gombok (keret nélkül): csomag = Felszerelésben toggle (zöld = igen, halvány = nem), ceruza = szerkesztés menü, ✕ = törlés (megerősítő popup).
  - Statisztika (keret nélkül, monospace, két sor): `TÉ N · VÉ N · SP N` / `Sebesség N · Ár Nx` (semleges címkék, az értékek kiemelve; `FegyverChip`, `fegyverÁr` szorzó; `ár_alap=null` fixed fegyvernél nincs ár, → engine_spec §43.2).
  - Felszerelésben = nem: a cím és a statisztika-sor halványítva (`.he-fegyver-card-ki`).
- Szerkesztés menü (ceruza → `ListaPicker`, címe a kártya címe): MF fok / Idea / Anyag (nem-fém fegyvernél tiltva) / Becenév sorok, jobbra az aktuális érték; választás → a mező saját popupja:
  - MF fok: kerek gombok 0-3. Piros szöveg ha a Mesterfegyver követelménye nem teljesül. Hiba esetén alatta kis betűs piros sor: `⚠ Harcmodor - Kardvívás ≥ X` (a fegyverhez tartozó konkrét harcmodor).
  - Idea: `IdeaSkala` popup (lásd lent az „Idea választó" pontot), előnézet: TÉ / VÉ / SP (változás a gyári Ideához képest) + Ár
  - Anyag: 1 oszlopos popup (acél, bronz, abbitacél, mithrill, lunír)
  - Felszerelésben: igen/nem toggle (kattintásra negál, `FegyverPeldany.hely: 'nincs'`). „nem" → a fegyver kikerül a Felszerelés keretből (§15) ÉS a Harc fül fegyverválasztóiban kiszürkül („… (nincs nálad)"); ha épp aktív, a Harc fül Puszta kézre esik vissza (`useFegyverInvalidation`). Jelzés: a kártya csomag-ikonja (lásd fent).
- \+ Új fegyver dropdown: kategóriánként csoportosítva (MK 2K variáns kiszűrve)

### Pajzs
- Kompakt kártya: méret (ceruza → méret választó), Pajzshasználat fok pöttyök, VÉ (és "fegyverként:" TÉ / SP / Sebesség).
- Alatta halvány sor, két gomb (md/068_01_03, kézi): "Rongálás" (0-10 → `pajzs.vé_levonás`, tartós) és "Beakadt fegyver"
  (nincs / a Pajzsbénító extrák → `session.pajzs_bénítás`; a Blokkolt helyzetet is fel- / leveszi, "nincs" = kihúzva). A levonást
  a `pajzsVédelem` vonja le a Pajzs-VÉ-ből (engine_spec §13.3); a kártya VÉ-je fegyver mellett ugyanez az érték, mint a Harc fülön.
- MK (másfélkezes) fegyverek: 1 kártya a Harcértékek fülön, 2 sor a Harc fülön (1K + 2K)
- Mesterfegyver szinkron: MF fok módosítás → `syncMfFortelyok` frissíti a fortélyok tömböt

- **Idea választó** (`IdeaSkala`, `common/PickerComponents.tsx`; fegyver / páncél / távfegyver közös): egysoros skála min..0..max (negatív oldal halványpiros, pozitív halványzöld, 0 kiemelt), alatta előnézet (címke + érték + változás). Koppintás → azonnal beállít, a popup NYITVA marad (a többi fok kipróbálható, az előnézet frissül); a már kiválasztott értékre újra koppintva, mellé koppintással vagy Escape-pel → bezárul.
- **Szerkesztés menü al-ablakai** (fegyver / páncél ceruza-menü): minden menüből nyitott al-ablak bezáráskor (választás után ÉS mellé koppintás / Escape / Mégse esetén is) visszatér a szerkesztés menübe (`usePopupState`: `nyit(popup, vissza)`). A közvetlenül (nem a menüből) nyitott popupok (pl. MF pöttyök, MGT, Rongálódás, Végtag) egyszerűen bezárulnak. Kapcsoló jellegű menüsor (Sisak) koppintásra vált, a menü nyitva marad (`ListaPicker` `marad`). Páncél eltávolításakor (Struktúra „- nincs -”) a menü nem tér vissza.

### Páncél
Kompakt kártya (2026-11, a fegyverkártya mintájára; `.he-fegyver-card`):
- Cím: a struktúra neve, mellette a Merevvértviselet fok lila pöttyökben (`FokPottyok`, 0-3, mindig látszik; tap → fok popup 0-3). Alcím (halvány): `fémalapanyag (csak fém struktúránál) · kidolgozottság · méret · Idea N`; MGT-büntetéses méret (nem passzol / borzalmas) fakó narancs (`.he-stat-figyel`, mint a Rongálódás).
- Jobb felül: „Páncél viselve" ikon-kapcsoló (`viselve` = lucide ShieldCheck, zöld = igen, halvány = nem; ugyanaz a `session.aktív_páncél`, mint a Harc fül „Páncél viselve" gombja, így szinkronban; nem viselve → cím + statisztika halványítva) + ceruza → szerkesztés menü (`ListaPicker`): Struktúra (lista + "- nincs -") / Fémalapanyag (csak fém) / Kidolgozottság (pocsék / átlagos / mestermunka) / Méret (passzol / nem passzol / borzalmas) / Idea (`IdeaSkala`, a struktúra szerinti ±N, előnézet: SFÉ F / SFÉ E (változás a 0-hoz képest) + Ár; tiltva, ha a struktúránál nem állítható) / Végtagvédettség (0-4) / Sisak (igen/nem - közvetlen váltás, nincs al-popup) / Rongálódás (0-5); jobbra az aktuális érték, választás → a mező saját popupja.
- Statisztika (keret nélkül, monospace, két sor): `SFÉ XF / YE · MGT Z` (15px; az MGT pontozott aláhúzású, tap → info hint: MGT bontás formula, 2s) / `Végtag N · [sisak ikon] · Ár Nx` (Végtag: aláhúzás nélkül koppintható → végtagvédettség popup 0-4) (sisak = lucide HardHat, zöld = van, halvány = nincs; tap → váltás) + harmadik sorban `Rongálódás N` fakó narancsban, csak ha > 0 (aláhúzás nélkül, tap → Rongálódás popup 0-5).
- Nincs struktúra: halvány „Nincs páncél" cím; a „Páncél” címsor végén `+` chip (→ Struktúra popup).
- Merevvértviselet fok pöttyök (név mellett, tap → fok popup): CSAK merev struktúránál (`páncél_struktúrák[].merev`: Pikkely fémpáncél, Lemezvért); hajlékonyvértnél és páncél nélkül rejtve (a fortély ott hatástalan; fok a Fortélyok fülön állítható).

### Pajzs
Kompakt kártya (mint a páncél):
- Cím: a pajzs neve (`buildPajzsFegyverNév`), mellette a Pajzshasználat fok lila pöttyökben (0-3, tap → fok popup; szinkronizálja a Pajzshasználat fortélyt). Ceruza → Méret popup (- nincs - / kis / közepes / nagy).
- Statisztika (egy sor): `VÉ N · TÉ N · SP N · Sebesség N` (Pajzshasználat fok bónusszal). VÉ soha nincs áthúzva; TÉ/SP/Sebesség áthúzva (`.he-strike`), ha NEM „csak pajzs harc" mód (egyfegyveres + pajzs az ügyesebb kézben).
- Nincs méret: halvány „Nincs pajzs" cím (pöttyök maradnak) + `+ Pajzs választása...` gomb (→ Méret popup).
- Pajzshasználat fortély szinkronizáció:
  - Pajzs fok módosítás → automatikusan létrehozza/frissíti a Pajzshasználat fortélyt (a `fortélyok[]` elejére)
  - A Fortélyok fülön normál fortélyként jelenik meg (szerkeszthető/felvehető ott is - a locked mechanizmus megszűnt)
- Pajzs fegyverként: ha van méret → Aktív fül Ügyesebb kéz dropdown-ban megjelenik (idx: -2, zöld szín)
  - Fegyverek dropdown-ban (Harcértékek fül): "pajzs" kategória kiszűrve (nem vehető fel külön)

---

## 5. Misztikus fül/screen (✨)

Misztikus képzettségek + Aura értékek. A misztikus csoport átkerült a Tul/Képz fülről ide.

### Felső sor (értékek, boxok)
- Mágiaellenállás: Aura + 10 (centered, 14px label, 20px érték)
- Mágia akarata: "{Aura} + k20" (centered) - **kattintható kártya** (`.aura-card-clickable`) → Mágia akarata popup
- Aura: reactive engine (centered)

### Mágia akarata popup (`MagiaAkarataPopup`)
Referencia-táblák a mágia akarata próbához, négy fül (`.miszt-magia-tab`):
1. **Aurakiterjesztés** - hatótáv → szellemkéz/zóna módosító tábla (Érintés 0/0 … Csatatér -9/-15)
2. **Auraerősítés** - formula `Aurahangolás + Önuralom + k10` (behelyettesített értékekkel) + Komplexitás→Bónusz tábla (9→+1 … 30→+15) + sikertelenség szabályai (Aura -2, regeneráció 1/óra, nincs auto kudarc)
3. **Összhang** - Előny-Hátrány eltolás (k10): Varázsló állapota + Áldozat állapota módosító listák
4. **Képzettség+** - Szint→Bónusz tábla (Támadó oldal + / Védelem −), példákkal
- Dismissible (háttér-katt / Escape zár)

### Képzettség szekciók (elválasztó vonalakkal, kék `#42a5f5` h3 label, 17px)
1. **Tradíció** - max 1 db, kétlépéses overlay picker (tradiciok.json → altípus ha van)
   - Altípus kiválasztás → mindkét picker bezárul (tradíció + altípus)
   - Altípus picker bezárás (Escape / háttér-katt) → visszalép a tradíció picker-re
   - Altípus picker címe: `{tradíció név} - Pantheon` (Szakrális) vagy `{tradíció név} - altípus` (többi)
   - Felvétel után szint popup felugrik
2. **Arkánumok** - több felvehető, `+ Arkánum...` gomb → `ListaPicker` overlay
   - Tradíció nélkül: picker disabled ("⚠ Tradíció szükséges"), felvett nevek piros
3. **Faj misztérium** - 1 db, faj választóhoz kötve (nem picker, nem törölhető), min szint: 0
4. **Ősi nyelv ismerete** - többször felvehető, free-text popup (név megadás)

### Szint választó
- Overlay popup (grid gombok), mint Tul/Képz fülön
- Min: 1 (kivéve Faj misztérium: 0)
- Max: 15, szint > tsz → piros (`kep-over`)

### Misztikus fortélyok szekció (legalul)
- Fortélyok fülről ide átkerült "misztikus" csoport
- `.item-row` stílusú sorok: név + pöttyök (fort-fok-dots, mint Fortélyok fülön) + ✕
- Kattintás sorra: fok picker popup (ha maxfok > 1), "1 fok a maximum" hint (ha maxfok = 1)
- ✕: megerősítő popup ("Fortély törlése")
- Felvétel: dropdown → `FortelyFelvetel.tsx` wizard (többszörös/kiérdemelt/fok lépések)
- ABC rendezés (hu locale)
- Ha fix lista (Belső/Külső síkok): minden elem felvéve → eltűnik a dropdown-ból
- Kiérdemelt: csak `kiérdemelhető: true` többszörös fortélyoknál (yaml mező; jelenleg egyik misztikus sem)

### Játék mód
- Csak felvett elemekkel rendelkező szekciók látszanak (cím + tartalom)
- Picker/szerkesztő elemek elrejtve

---

## 6. Hátterek fül/screen (🟡)

Szövegfelhő alapú háttér választó. Adatforrás: `tables/hatterek.json`.

### Tartalom
- **Faj háttér**: read-only chip (karakter.hátterek.faj), kattintásra navigál Tulajdonságok fülre
- **Leíró hátterek**: kategóriánként (Származás, Jellem, Küllem, Fóbia) - szövegfelhő, tap toggle
- **Karma hátterek**: egyetlen csoport - szövegfelhő, tap toggle

### Többszörös hátterek
- Leíró és karma hátterek egyaránt lehetnek `többszörös: true` (hatter.yaml séma)
- Többszörös elem: tap → free-text popup (kiegészítő szöveg megadása)
- Eredmény: `"Elem (szöveg)"` formátumban tárolódik a karakter hátterek tömbjében
- Többszörösen felvett elemek: külön chip-ek, egyenként törölhetők (✕ gomb)
- Nem többszörös elemek: normál toggle viselkedés (aktív/inaktív)

### Viselkedés
- Tap: aktivál/deaktivál (toggle) - többszörösnél popup
- Aktív elemek: színes kijelölés (leíró = zöld, karma = narancs), sor elejére rendezés, ABC sorrend
- Játék módban: nem szerkeszthető (tap nem reagál)
- Kategória label: világoskék (#7eb8da), bold
- Csoport fejléc (Leíró/Karma): narancssárga (#e0a050), uppercase

### Stílus
- `.hatter-tag`: lekerekített pill (border-radius: 12px), sötét háttér, szürke
- `.hatter-tag.active`: zöld háttér+keret (leíró) / narancs háttér+keret (karma) - egységes osztály, nincs `.karma` szeparáció

### Komponens struktúra (components/hatterek/)
| Komponens | Felelősség |
|-----------|------------|
| `HatterekScreen.tsx` | Fő layout, szekciók összerakása |
| `TagCloud.tsx` | Leíró háttér szövegfelhő (tap toggle + többszörös) |
| `KarmaCloud.tsx` | Karma háttér szövegfelhő (tap toggle + többszörös) |
| `FreeTextPopup.tsx` | Free-text kiegészítő popup (többszörös háttér felvételkor) |

---

## 6b. Felszerelés, Verziók, Napló, Jegyzetek overlay (✏️)

Fejléc ✏️ gombbal nyitható fullscreen overlay (nem tab). Mindkét módban (szerkesztő + game) elérhető. ✕ gomb vagy Escape bezárja. Cím: "✏️ Felszerelés, Verziók, Napló, Jegyzetek".

Egyetlen görgethető nézetben, felülről lefelé. A szekciók összecsukható `<details>` accordionok, azonos summary formázással (`.naplo-cp-summary`, bold 15px, kék `--color-taktika`):

### 0. Felszerelés (accordion, alapból csukva) - legfelső elem
- `<details>` (`.naplo-cp-section`), komponens: `FelszerelesSection.tsx`. Pure: `engine/felszereles.ts` (§15/§33.1).
- Summary: `Felszerelés  Max: X / Aktuális: Y` (X = `2 + Erő`, Y = terhelés). Túlterhelt (`Y > X`) esetén `.felsz-tul` (sárga) + figyelmeztető sor (Hátrány-N a Fizikai próbákra; nemHarcol esetén „nem tud harcolni").
- Táblázat (`.felsz-table`): **Név** | **Méret** oszlopok.
  - AUTO sorok: a felvett fegyverek + pajzs + páncél (read-only név). A méret-chip picker 3 opciós: a tárgy FIX értéke (nálad) / „nincs nálad" / „külső tárolóban"; a fegyver / pajzs / páncél saját `hely` mezőjét írja (`helyBeállítva`; páncélnál a nálad ↔ nincs a „Páncél viselve"). A nem-számító sor halvány (`.felsz-row-off`). Ami nincs nálad vagy külső tárolóban van, harcban nem használható: a fegyver / pajzs a Harc fül választóiban szürke (az ok kiírva), a páncél nem viselt (a „Páncél viselve" chip külső tárolónál letiltva).
  - Kézi sorok: szabad `név` input + méret-chip picker 4 opciós (`nincs`=törlés, `kicsi/közepes/nagy`). Tárolás: `felszerelés.tárgyak[]`.
  - Mindig 1 üres sor alul; a `név`-be írva új tárgy jön létre (default közepes) → új üres sor nyílik.
- Pont: kicsi:0, közepes:1, nagy:2; fegyver: a `fegyverek_v2.json` kész `felszerelés_pont`-ja (a generátor számolja: `max(hossz_pont, súly_pont)`); páncél csak ≥ `páncél_lefedettség_min` lefedettségnél. Konstans: `konstansok.yaml` `felszerelés`.
- Picker: `OverlayPortal` (createPortal, Escape zár, backdrop zár), kiválasztás = bezárás.

### 0b. Akadály (accordion, alapból csukva) - a Felszerelés alatt
- `<details>` (`.naplo-cp-section`), komponens: `AkadalySection.tsx`. Pure: `engine/felszereles.ts` `akadályÁllapot`.
- Informatív, read-only származtatott panel: a tartós viselet/cipelés Akadály-állapotát mutatja.
- Summary: `Akadály` + pötty-sor (`akadaly-dots`, állapot-szint); nyitva ⚠ hatás-szöveg (`ÁLLAPOT_HATÁS`).
- Táblázat (`.felsz-table`): forrásonként (páncél / pajzs / `akadály` > 0 fegyver) egy sor, chip-picker: `viselve` (fegyver: `nálad`) / `külső` / `nincs` (`AkadályForrás.kulcs` → `helyBeállítva`). A nem-számító forrás sora halvány (`.felsz-row-off`).
- Üres állapot: „Nincs olyan felszerelés (fém páncél / közepes-nagy pajzs / nagy fegyver), ami Akadályt okozna." (`.akadaly-ures`).
- „Úton vagy: igen/nem" kapcsoló (`felszerelés.úton`): az Akadály büntetései csak „igen" esetén hatnak. Alapértelmezés: **nem** (hiányzó mező = nem; URL-megosztásban csak az „igen" kódolódik: `fl.ut = 1`).
- **Automatikus „Fizikai (N)" státusz** (`useAkadalyStatusz`, a `useSérültStátusz`-szal közös `autoStátuszSession` logikával): amíg az Akadály aktív (fok > 0, ami csak „úton" kapcsolóval áll be), a „Fizikai" fok = max(kézi fok, Akadály-fok) (md/082: a magasabb fok érvényes; md/010_03_07: a legnagyobb tárgy számít). Amikor az Akadály 0-ra vált (úton ki VAGY páncél / pajzs / fegyver nincs nálad), a kézzel felvett fok áll vissza (`session.auto_státuszok.fizikai.alatta`), kézi fok nélkül a „Fizikai" lekerül. Ugyanígy a Sérült (N) az ÉP-rubrikák szerint.

### 1. Karakter verziók (accordion, alapból csukva)
- `<details>` (`.naplo-cp-section`, summary `.naplo-cp-summary`)
- Kiemelt verziók (checkpoint) listája, dátum szerint (legújabb elöl)
- Verzió sorra katt: checkpoint megtekintés (overlay bezár); ✕: törlés
- "+ Új checkpoint" gomb (max `MAX_CHECKPOINTS`); inline név-form
- Megtekintéskor a mód toggle disabled (`viewingCheckpoint`). Visszaállítás: `CheckpointRestoreOverlay` - két mód: "Töröljek minden ez utáni állapotot" (truncate) / "Új elemként fűzni a legutolsó után" (append). Logika → engine_spec §31b.

### 2. Napló (accordion, alapból csukva)
- `<details>` (`.naplo-cp-section .naplo-log-section`, summary `.naplo-log-summary`)
- Summary: "Napló (N)" - N = bejegyzések száma
- Játék session bejegyzések naplója (lásd viselkedés lentebb)

### 3. Jegyzetek (accordion, alapból NYITVA)
- `<details open>` (`.naplo-cp-section .naplo-notes-section`, summary `.naplo-notes-summary`)
- Summary: "Jegyzetek"
- Szabad szöveges `<textarea>` (`.app-jegyzetek-textarea`, `resize: vertical`)
- Tartalom a karakter fájlba mentődik (`jegyzetek` mező); placeholder: "Szabad jegyzetek..."

> A `.naplo-log-summary` és `.naplo-notes-summary` osztályoknak nincs saját színük - a közös `.naplo-cp-summary` kék színt öröklik (szemantikus jelölők).

> A próba táblák (Tulajdonság-/Képzettségpróba célszámok) átkerültek a Szilánk picker hubba (lásd Header szekció).

### Napló viselkedés
- Screen: `.naplo-screen` (embedded, padding 0)
- Fejléc: `.naplo-header` (`.naplo-btn-new` gomb)
- Ha nincs bejegyzés: `.naplo-empty` szürke szöveg
- Rekord sor: `.naplo-entry-header`, formátum: `[dátum] KM: Kaland neve`
- Kinyitott bejegyzés (accordion): `.naplo-panel .naplo-panel-view`, események `.naplo-events` (pre-wrap), gombok `.naplo-actions`
- Szerkesztő/új form: `.naplo-panel` / `.naplo-add-wrap`, mezők `.field-input` + `.naplo-input-short` / `.naplo-textarea`, dátum "Ma" gomb
- Kattintás rekord sorra: toggle accordion; mellé kattintás bezár (kivéve szerkesztés közben)
- Szerkesztés "Mentés": frissül + bezár; "Mégse": eldob, szerkesztés zár
- "+ Új bejegyzés": dátum mai napra; opcionális "Kiemelt verzió létrehozása" checkbox → checkpoint

### Tárolás
- `karakter.jegyzetek: string`
- `karakter.napló[]`: `{ dátum, km, kaland, események }`
- `karakter.checkpoints[]`: kiemelt verziók
- Mentéskor a karakter JSON-ba kerül (💾 gombbal)

---

---

## Tab bar

Alul fix, horizontálisan scrollozható szalag.

### Tab lista (sorrend - megjelenítés balról jobbra)
| ID | Label |
|----|-------|
| hatterek | 🟡 |
| fortelyok | 🟣 |
| tulajdonsagok | 🔵 |
| misztikus | ✨ |
| harcertekek | 🛡️ |
| tavharc | 🏹 |
| harc | 🗡️ |
| aktiv | ✳️ |

Overlay screen-ek:
| ID | Nyitás | Elérhetőség |
|----|--------|-------------|
| overlayScreen | ✏️ fejléc gomb | mindkét mód (Felszerelés, Verziók, Napló, Jegyzetek - lásd 6b) |

- Minden fül mindkét módban elérhető
- Default aktív tab induláskor: `tulajdonsagok` (index 5 az ALL_TABS-ban)
- **Tükrözött sorrend**: reverse() renderelés → a tömb utolsó eleme jelenik meg balra
- Screen slider is tükrözve: `translateX(-(ALL_TABS.length-1-activeTab)*100%)`, swipe irány invertált

### Stílus
- Tab gombok: fix 42×42px, `display: flex; align-items: center; justify-content: center; flex-shrink: 0`
- Inaktív szín: `--text-dim` (#999)
- Aktív tab: `--accent` szín (#e94560), bold
- Aktív tab indikátor: ezüst (`#b0bec5`) karika, `aspect-ratio: 1`, `border-radius: 50%`, height-ből számolt méret
  - Pozícionálás: gomb középpontjához igazítva (`centerX - size/2`)
  - Animáció: `transform 0.2s ease-out` (első renderkor nincs animáció)
- Háttér: `--surface`, `border-top: 1px solid #333`, padding: 4px 0, `gap: 4px`, `justify-content: center`

---

## Screen váltás animáció

- CSS transition: `transform 0.15s ease-out`
- Screen-ek horizontálisan egymás mellett (`display: flex`), **tükrözött sorrendben** renderelve
- Aktív screen: `--active-offset` = `ALL_TABS.length - 1 - activeTab`, a `.screen-slider` `translateX`-e ebből számol (`layout.css`)
- Csak szomszédos screen-ek renderelődnek: `Math.abs(i - activeTab) <= 1`
- Swipe gesztus: `onTouchStart`/`onTouchEnd` a `<main>` elemen, **invertált irány** (jobbra swipe = nagyobb index)
- **Swipe isolation**: `handleTouchStart` ellenőrzi `.closest('.kep-prompt-overlay')` → ha overlay nyitva, swipe letiltva
- **Item-row védelem**: `onTouchStart/End stopPropagation` a item-row elemeken (szerkesztő módban)
- **Screen slide padding**: 12px

---

## Popup overlay-ek (közös stílus)

- Overlay: `position: fixed; inset: 0; background: rgba(0,0,0,0.6); z-index: 100; touch-action: none`
- Tartalom: `background: --surface; border: 1px solid #555; border-radius: 8px; padding: 16px; min-width: 250px; touch-action: auto`
- Gombok (`.kep-prompt-btns`): `background: --primary; border: 1px solid #555; border-radius: 4px; padding: 4px 12px; font-size: 13px`
- Törlés gomb (`.btn-del-confirm`): `background: --error; color: #fff`
- Input mezők: `background: --input-bg; border: 1px solid #555; border-radius: 4px; padding: 6px 10px; font-size: 16px` (min 16px - iOS Safari auto-zoom prevention)
- Slider (`<input type="range">`): `width: 100%; accent-color: --accent`
- Szint grid gombok (`.fort-fok-btn`): `36px x 36px; border-radius: 50%; border: 2px solid #555; font-size: 16px; font-weight: bold`
  - Aktív: `border-color: --success; background: --success; color: #000`
- Szint grid (képzettségek): `grid-template-columns: repeat(5, 36px); gap: 6px`
- Fok radios (fortélyok): `flex; gap: 8px; justify-content: center`
- Értékválasztás azonnal bezárja a popup-ot (nincs OK/Mégse gomb)

### Overlay Layout Konvenció (scrollozható popup-ok)

A `.kep-prompt-overlay` (`display: flex; align-items: center; justify-content: center`) mint szülő flex container a gyermek popup elemet a viewport közepére centeri. **Ha a tartalom magasabb mint a viewport:**

- ❌ **NEM MŰKÖDIK**: `display: flex; flex-direction: column` a popup-on + `flex: 1; min-height: 0` a listán. A flex parent (`kep-prompt-overlay`) összenyomja a gyerekeket.
- ❌ **NEM MŰKÖDIK**: `max-height` a popup-on + `overflow: hidden` + flex list belül. A flex layout nem propagálja a height constraint-et.
- ✅ **MŰKÖDIK**: `max-height: Xvh; overflow-y: auto` közvetlenül a popup div-en (NEM flex layout). A popup maga scrollozódik. A belső lista nem kap saját scroll-t.
- ✅ **MŰKÖDIK (alternatív)**: Nyelv picker minta - `.kep-prompt spec-picker` class + `max-height: 70vh; overflow-y: auto`.

**Példák:**
- `.spec-picker`: `max-height: 70vh; overflow-y: auto` (a teljes popup scrolloz; nyelv/spec picker)
- `.fort-picker-popup`: `max-height: 80vh; overflow-y: auto` (a teljes popup scrolloz)
- `.aktiv-picker`: `max-height: 80vh; display: flex; flex-direction: column` - működik mert az elemszám sosem lépi túl a viewport-ot

---

## Adatfolyam

```
YAML források (data/sources/konstansok.yaml, sources/kepzettsegek/, sources/fortelyok/, sources/fajok/)
     ↓  generate_tables.py (automatikus: Vite indulás + prebuild)
tables/*.json (runtime adat)
     ↓  fetchJson (data-loader.ts)
GameData (memória) + rules.json
     ↓
Reactive Engine (evaluate) → computed values
     ↓
React komponensek
```

### Reactive Engine (`data/rules.json` + `engine/reactive.ts`)
Deklaratív számítási szabályok dependency graph-ban:
- **Skaláris képletek**: `+`, `-`, `*`, `/`, `floor()`, `ceil()`, `min()`, `max()`, `abs()`
- **Aggregáló függvények**: `sum(tömb, mező)`, `sum_lookup(tömb, mező, tábla, kulcs, érték)`, `sum_where(tömb, összegMező, szűrőMező, szűrőÉrték)`, `count(tömb)`
- **Lookup**: `lookup(tömb, kulcsMező, kulcsÉrték, értékMező)`
- **Feltételes**: `if(feltétel, then, else)` - ternary kifejezés
- **Topológiai sorrend**: automatikus dependency resolution (inputs mező alapján)
- **Context**: `buildContext()` - skaláris értékek (tulajdonságok, tsz, konstansok, HM, CM, páncél inputok, stb.)
- **ArrayContext**: tömbök (képzettségek, fortélyok, kp_tábla, harci_fortélyok: `keret/kp-calc.ts`; páncél táblák: `buildPancelLookups`)
- **StringContext**: string-keyed lookup-okhoz (pl. páncél_kidolgozottság → csatolt_mgt tábla kulcs)

A szabályok teljes listája: [engine_spec §41.9](engine_spec.md#419-teljes-szabálylista).

#### TS-ben maradó logika (nem deklaratív):
- Fájdalomtűrés enyhítés (küszöb-tábla lookup)

### Runtime adatbetöltés (GameData)
Minden adat `fetchJson`-nel:
- `tables/konstansok.json` - központi konstansok
- `tables/fegyverek_v2.json` - fegyver adatok (v2, `módok[]` szerkezet; a régi v1 kivezetve → `archive/data_fegyverek_v1/`)
- `tables/tavfegyverek_v2.json` - távfegyver adatok (a pajzs-adatok a `fegyverek_v2.json` pajzs-entryjeiben; a régi `pajzsok.json` archiválva)
- `tables/kepzettseg_kp.json` - KP költség tábla szintenként
- `tables/harcmodor_kepzettsegek_bonuszok.json` - harcmodor bónuszok szintenként
- `tables/kepzettsegek.json` - képzettség definíciók (+ helyzetfüggő_módosítók táblák)
- `tables/kiterjesztesek.json` - képzettség→fortély inverz mapping
- `tables/fajok.json` - 27 faj neve
- `tables/faj_tulajdonsag_keretek.json` - faj→tulajdonság min/max keretek
- `tables/primer_fortelyok.json` - primer fortélyok neve (harci + távharc + misztikus)
- `tables/fortelyok.json` - fortély összefoglaló
- `tables/tradiciok.json` (forrás: `sources/tradiciok.yaml`) - tradíciók (altípusokkal, Szakrális istenekkel)
- `tables/nyelvek.json` - nyelvek, sorrendben: `{ név, kategória }` (forrás: `sources/nyelvek.yaml`)
- `tables/taktikak.json` - taktikák (módosítók, fokok, kombó szabályok)
- `tables/harci_helyzetek.json` - harci helyzetek (id, infó, hatások, csoport)
- `tables/manoverek.json` - manőverek (id, típus, nehézség, fázisok, hatás lista, végrehajtás_té_módosító, követelmények, helyzetfüggő_módosítók)
- `tables/statuszok.json` - státuszok (fokok, hatások)
- `tables/esemenyek.json` - események / célpontok
- `tables/hatterek.json` - leíró + karma hátterek
- `tables/tavharc_szorzok.json` (forrás: `sources/tavharc_szorzok.yaml`) - 5 szorzó kategória (célpont mozgás, lövész, méret, észlelhetőség, szél)
- `data/rules.json` - reactive engine szabályok
- `data/karakter/empty_karakter.json` - üres karakter template (induláskor betöltődik, validálva)
- `data/karakter/test_karakter2.json` - teszt karakter (🧪 gomb, runtime fetch + validáció)

### Karakter state struktúra (Hook architektúra)
- **`useKarakterState`** hook: localStorage multi-slot kezelés, karakter load/save, undo stack
  - Exportál: `data, error, initialWarning, karakter, setKarakter, testMode, setTestMode, isDirty, setIsDirty, viewingMode, setViewingMode, undoStack, setUndoStack, pushUndo, undoTo, setFortélyok, setSession, saveErrors`
- **`useKarakterActions`** hook: magasabb szintű műveletek (slot limit ellenőrzés, backup restore kezelés)
  - Exportál: `activateKarakter, importKarakter, shareSlotUrl, saveSlotToFile, duplicateSlot, mindMentése, loadKarakter, deleteSlot`
- **`useUndoWrappedSetters`** hook: undo-aware setter wrapperek (pushUndo + setKarakter együtt)
  - Exportál: `setTulajdonságokUndo, setKépzettségekUndo, setFortélyokUndo`
- **`useUrlImport`** hook: URL hash import (app mount-kor automatikus)
- **`useSwipe`** hook: swipe gesztus kezelés (activeTab, tabCount, setActiveTab)
- **`useOverlays`** hook: overlay állapotkezelés (OverlayState objektum, setOverlay, Escape/Ctrl+S, toast auto-dismiss)
- **`useAutoSave`** hook: localStorage auto-mentés logika
- **`useGameDataLoader`** hook: GameData betöltés + karakter inicializálás
- **`useTaktikaInvalidation`** hook: Taktika fok invalidáció fortély törléskor
- **`useCheckpointNezet`** hook: régi verzió megnézése (csak olvasható), kilépés / visszaállítás / duplikálás
- **`useHoldRepeat`** hook: Hold-to-repeat gomb viselkedés (gyorsulás)
- `karakter: Karakter | null` - egyetlen unified state objektum (schema v4)
- Top-level: `schema_version`, `uid`, `név`, `becenév`, `játékos`, `jk`, `mentés_dátum`, `tsz`, `kor`, `anyanyelv`, `vallás`, `leírás`, `előtörténet`, `tulajdonságok`, `HM_TÉ`, `HM_VÉ`, `CM`, `képzettségek`, `fortélyok`, `hátterek`, `fegyverek`, `távfegyverek`, `páncél`, `pajzs`, `felszerelés`, `jegyzetek`, `napló`, `checkpoints`, `kiterjesztés_negálva`, `session`
- `session`: `szilánk`, `vé_csökkenés`, `vé_history`, `manőver_pont_használt`, `sebzések`, `aktív_fegyver`, `aktív_fegyver_bal`, `aktív_páncél`, `aktív_taktikák`, `aktív_helyzetek`, `aktív_manőver`, `aktív_státuszok`, `auto_státuszok`, `narratív_módosítók`, `harci_akrobatika`, `fegyverfogás`, `aktív_távfegyver`, `ké_dobások`, `té_dobások`
- `mentés_dátum`: mentéskor automatikusan kitöltve (YYYY-MM-DD HH:MM), betöltéskor read-only
- Inicializálás: `data.emptyKarakter` betöltéskor (validated)
- Mentés/betöltés: teljes `karakter` objektum JSON-ként (session-nel együtt)
- Név/TSz/Kor/Faj: lifted props → TulajdonsagokScreen

A Tulajdonságok/Képzettségek/Fortélyok/Harcértékek fülek **szerkesztő** jellegűek.
Az Aktív és Harc fülek **runtime** jellegűek (a harc közbeni állapotot kezelik).
A Jegyzetek fül mindkét módban írható.

---

## Szín nyelv

Egységes szín kódrendszer a webapp-ban - a szín vizuálisan jelzi az elem típusát/forrását.

| Szín | Kód | Jelentés | Példa |
|------|-----|----------|-------|
| Zöld | `#4caf50` / `var(--success)` | Aktív elem kiemelés, értékek | aktív fegyver keret, szorzó picker kijelölés |
| Lila | `--color-fortely` (`#ce93d8`) | Fortélyhoz kötött elem | MF fok gomb, Merevvértviselet gomb keret |
| Világoskék | `#90caf9` | Összevont/kombinált harcérték | Kétkezes harc összesítő sor, fegyverfogás sor, taktika chip név |
| Türkiz | `#4dd0e1` | Harci helyzet | helyzet chip nevek |
| Narancs | `#ffa726` | Figyelmeztetés, VÉ normál | távharc VÉ szín |
| Piros | `#e53935` | Hiba, lehetetlen, túllépés | VÉ-CÉ>20, MF követelmény hiba, HM overflow |
| Arany | `#ffd54f` | - (felszabadult, volt: körülmény csoport) | - |
| Szürke | `#888` / `#aaa` | Dimmed, read-only, infó | szekció fejléc, részletes értékek |
| Kék | `#42a5f5` / `var(--color-kepzettseg)` | Képzettség csoport label | Tul/Képz, Misztikus, Harcértékek szekció címek |
| Világos lila | `#ce93d8` / `var(--color-fortely)` | Fortély csoport label + Hatás pool fortély név | Fortélyok fül csoportok, fortély bónusz pool |
| Bordó | `#cd7c6f` / `var(--color-statusz)` | Státusz hatások | státusz név + alcím |
| Kékes szürke | `#b0bec5` / `var(--color-manover)` | Manőver elemek | manőver bónusz sorok |
| Halványlila | `#9fa8da` / `var(--color-misztikus)` | Misztikus elemek | misztikus szekció |
| Ezüst | `#b0bec5` | Aktív tab indikátor | tab karika keret |

---

## Hibakezelés

- **ScreenErrorBoundary**: minden tab screen renderelést React ErrorBoundary burkolja
  - Crash esetén: piros "⚠️ Hiba a megjelenítésben" üzenet + hiba szövege + "Újrapróbálás" gomb
  - A többi tab és a fejléc továbbra is működik
  - Console-ba részletes stack trace

---

## Overlay rendszer (AppOverlays)

Az összes globális overlay-t az `AppOverlays.tsx` komponens kezeli, központi `OverlayState` objektummal (`useOverlays` hook).

### OverlayState mezők

| Mező | Típus | Leírás |
|------|-------|--------|
| showSzilánkPicker | boolean | Szilánk picker hub (érték 0…`szilánk_max` + Szabályrendszer link + próba táblák) |

| showSlotList | boolean | Karakterek lista overlay |
| slotDeleteTarget | {uid, név} \| null | Slot törlés megerősítő |
| showSavePopup | boolean | Mentés mód választó (single/backup) |
| saveFile | {blob, filename} \| null | Fájl kész (megosztás/letöltés) overlay |
| loadError | string | Betöltési hiba popup |
| figyelmeztetés | string | Nem blokkoló figyelmeztetés a megnyitott karakterről (ismeretlen fortély, engine_spec §30b) |
| showFullscreenHint | boolean | Teljes képernyő hint (iOS/Android) |
| showNewConfirm | boolean | Új karakter megerősítő |
| showUndo | boolean | Undo overlay |
| undoSelected | number \| null | Kiválasztott undo pozíció |
| overlayScreen | boolean | Verziók/Napló/Jegyzetek fullscreen overlay nyitva |
| sharePopup | {név, copied, url?} \| null | URL share eredmény popup |
| toast | {msg, type} \| null | Toast üzenet (2.5s auto-dismiss) |
| importConfirm | {karakter, matchUid} \| null | Import ütközés confirm dialog |
| slotLimit | `'total'` \| `'njk'` \| null | Karakter- (16) vagy NJK-limit (10) elérve popup |
| backupRestore | {karakterek, dátum} \| null | Backup restore overlay (multi-select) |

### Közös viselkedés
- **Escape**: minden overlay bezárul (kivéve toast és importConfirm)
- **Ctrl+S**: save popup megnyílik
- **Toast**: success zöld (`#2e7d32`) / error piros (`#c62828`), auto-dismiss 2.5s
- **Overlay hátter katt** → dispatch Escape

### Overlay komponensek (components/overlays/)
- `OverlayPortal.tsx` - createPortal wrapper
- `SzilankPickerOverlay.tsx` - Szilánk pont (0…`szilánk_max`) + gyors-elérési hub (Szabályrendszer link, próba táblák)

- `NewCharConfirmOverlay.tsx` - Új karakter megerősítő
- `SlotListOverlay.tsx` - Karaktertár (slot lista + 🧪 teszt + 📁 fájlból)
- `SlotDeleteOverlay.tsx` - Slot törlés confirm (az egységes `DeleteConfirmPopup` megjelenéssel: cím + halvány leírás + halvány-veszély "Törlés" gomb; mellé-katt / Escape = mégse, csak ezt a popupot zárja, a Karakterek ablakot nem)
- `SaveOptionsPopup.tsx` - Mentés/Exportálás mód (link/fájl/share/QR, l. „Mentés/Exportálás popup")
- `SaveFileOverlay.tsx` - Fájl kész (📤 Megosztás / 💾 Letöltés)
- `UndoOverlay.tsx` - Visszavonás lista
- `LoadErrorOverlay.tsx` - Betöltési hiba; más címmel a karakter-figyelmeztetés is
- `FullscreenHintOverlay.tsx` - Teljes képernyő tipp
- `OverlayScreenOverlay.tsx` - Fullscreen overlay wrapper (Jegyzetek / Napló)
- `SharePopupOverlay.tsx` - URL share eredmény
- `ToastOverlay.tsx` - Toast üzenet
- `ImportConfirmOverlay.tsx` - Import ütközés (Felülírás / Új példány / Mégse)
- `SlotLimitOverlay.tsx` - Slot limit elérve (max karakter szám)
- `BackupRestoreOverlay.tsx` - Backup fájl visszaállítás (multi-select, felülírás jelzés, megerősítés)

---

## 7. Méreggenerátor overlay (TERV - NEM IMPLEMENTÁLT)

KM eszköz overlay (hasonló a Jegyzetek overlay-hez). Méreg paraméterek beállítása → komplexitás és jellemzők kiszámítása.

### Megnyitás
- ⚙️ menüből vagy dedikált fejléc gomb (TODO: eldöntendő)

### Tartalom

**Input szekció:**
| Paraméter | UI elem | Értéktartomány |
|-----------|---------|----------------|
| Típus (hordozó) | radio/select | Étel/ital, Légi, Kontakt, Fegyver |
| Erősség | stepper (−/+) | 1–10 |
| Súlyosság | stepper/select | 1–5 (label: hatás neve) |
| Elállás/Kiürülés | select | típustól függ (Fegyver: 0–6, egyéb: 0–3) |
| Hatóidő | select | 0–5 (lassú/gyors verzió opció) |
| Speciálisok | checkbox lista | +2/+3/+6 módosítók |

**Output szekció:**
- Komplexitás (nagy, bold szám)
- Minimum Mérgek szint
- Méregellenállás célszám (= Erősség)
- Érzékelés nehézsége (Érzékenység célszám módosítókkal)

**Preset gombok:**
- "Lórúgás", "Könnycsepp", "Múló évszakok" (preset betöltés → kitölti az inputokat)

### Viselkedés
- Minden input változás azonnal frissíti az output-ot (reaktív)
- Overlay bezárás: ✕ gomb / Escape / háttér kattintás
- Típus váltás: Elállás↔Kiürülés select automatikusan vált

---

## Karakter URL megosztás

### Export (Karaktertár overlay)

A Karakterek hub-ban minden slot 2-soros chip; az URL export a 2. sor **🔗** (Link másolása) ikon chipje.

| Elem | Viselkedés |
|------|-----------|
| 🔗 chip (Link másolása) | Kattintásra: karakter URL generálás (engine_spec §40) → vágólapra másolás |
| Toast | "Karakter link vágólapra másolva!" (success szín, 2 mp) |
| Fallback | Ha navigator.clipboard nem elérhető → window.prompt() az URL-lel |

Slot chip elrendezés:
```
● karakter név (TSz)
🔗  💾  📤  ⧉  ✕
```

### Mentés/Exportálás popup (SaveOptionsPopup)

A 💾 chipre nyíló overlay (slot-specifikus). Opciók:
- **🔗 Link másolása** - URL vágólapra (azonos a slot 🔗 chipjével)
- **💾 Mentés fájlba** - JSON letöltés
- **📤 Megosztás** - Web Share API (mobilon, ha elérhető)
- **📱 QR kód** - QR kód popup (lásd alább)
- **ℹ️ Infó gomb** - megosztási lehetőségek magyarázó szöveg (accordion)

### QR kód export (QrCodePopup)

QR kód generálás a karakter URL-ből (engine_spec §40). Dependency: `uqr`.

- SVG előnézet (inline renderelés, `renderSVG`)
- **PNG mentés** gomb: 512px canvas-alapú generálás, karakter név footer sávban a QR alatt
- **Canvas fingerprint védelem**: `vászonMérgezett()` (`engine/qr-kep.ts`) runtime check (Firefox `privacy.resistFingerprinting`) - ha aktív, warning jelenik meg
- Háttér-katt / Escape bezár

### Import (URL hash + fájl + vágólap + QR kép)

**URL hash import**: App mount-kor automatikusan fut, ha `window.location.hash` nem üres és legalább 20 karakter hosszú.

| Lépés | Viselkedés |
|-------|-----------|
| Decode siker | Ütközésvizsgálat: van-e már a Karaktertárban azonos NÉV + TSZ kombó? |
| Nincs ütközés | Karakter hozzáadása új slotként → aktívvá válik → Toast: "Karakter importálva: {név} ({tsz}sz)" |
| Van ütközés | Confirm dialog: "'{név} ({tsz}sz)' már létezik a Karaktertáradban." |
| Dialog: "Felülírás" | Meglévő slot felülírása az importált adatokkal (uid marad a régi) |
| Dialog: "Új példány" | Új uid-val hozzáadás (mint duplikátum) |
| Dialog: "Mégse" | Import elvetése, hash törlése |
| Decode hiba | Toast: "Érvénytelen karakter link" (error szín) |
| Végül | hash törlése: `history.replaceState(null, '', window.location.pathname + window.location.search)` |

**Import popup (ImportOptionsPopup)**: A 📁 gomb nyitja. Három import mód:
- **JSON fájlból** - fájlválasztó (single + backup)
- **Vágólapról** - clipboard text beolvasás (URL vagy JSON)
- **QR kód képből** - képfájl kiválasztás → `jsQR` dekódolás → URL import. Dependency: `jsqr`.

Confirm dialog stílus: az app meglévő overlay/modal stílusát követi (sötét háttér, centered box, 3 gomb sor).

---

## Workaround regiszter

Kódban `// WORKAROUND: <id>` kommenttel jelölve. Mindegyik platform-quirk vagy timing-issue, nem alkalmazás-logikai hiba.

| ID | Fájl | Leírás | Miért szükséges |
|----|------|--------|-----------------|
| `iOS-ghost-click` | `hooks/useOverlays.ts` | 400ms guard overlay backdrop dismiss-nél | iOS touchend→click event átmegy az alatta lévő elemre |
| `double-rAF-paint` | `hooks/useNativDialogus.ts` | Double requestAnimationFrame a save/download előtt | Natív file dialog blokkolja a main thread-et, a spinner paint 2 frame-et igényel |
| `tab-render-delay` | `components/harc/HarcScreen.tsx` | 200ms setTimeout scrollIntoView előtt tab váltásnál | Tab transition/animáció alatt a célelem még nem DOM-ban |
| `initial-position-no-transition` | `components/TabBar.tsx` | rAF delay a CSS transition engedélyezésére | Indikátor ne animáljon origóból mount-kor, csak pozíció beállítás után |
