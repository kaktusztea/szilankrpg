import type { GameData } from '../data-loader';
import type { Karakter, Session, AktívTaktika } from '../types';
import { parseStátusz, státuszCímke } from '../statusz';
import { státuszDef } from '../lookup';
import { getExtraFokok } from './taktika-helpers';

/** Egy kötelező taktika + a kötelezővé tevő státusz felirata (pl. „Félelem (1)"). */
interface KötelezőForrás { taktika: AktívTaktika; forrás: string }

/**
 * Taktikák, amelyeket az aktív státuszok kötelezővé tesznek (statuszok.yaml `taktika_kötelező` Hatás, pl. Félelem (1):
 * Védő (3), Indulat: Támadó (MAX)). A `szituációs` (feltételes, pl. „egyszer") sor csak szöveg, nem kerül ide.
 * `MAX` = a karakter számára elérhető legmagasabb fok (skálázható taktika: harcmodor-szint szerint; legalább az alap legmagasabb fok).
 */
function kötelezőForrások(aktívStátuszok: string[], karakter: Karakter, data: GameData): KötelezőForrás[] {
  const ki: KötelezőForrás[] = [];
  for (const st of aktívStátuszok) {
    const p = parseStátusz(st);
    if (!p) continue;
    const stDef = státuszDef(data, p.id);
    const fokDef = stDef?.fokok.find(f => f.fok === p.fok);
    for (const h of fokDef?.hatások ?? []) {
      if (h.hatás_id !== 'taktika_kötelező' || !h.taktika || h.szituációs) continue;
      const def = data.taktikak.find(t => t.id === h.taktika);
      if (!def || ki.some(k => k.taktika.név === def.név)) continue;
      let fok: number | undefined;
      if (h.taktika_fok === 'MAX') {
        const fokok = getExtraFokok(def, karakter, data);
        fok = fokok.length ? fokok[fokok.length - 1].fok : undefined;
      } else if (typeof h.taktika_fok === 'number') fok = h.taktika_fok;
      ki.push({ taktika: fok != null ? { név: def.név, fok } : { név: def.név }, forrás: státuszCímke(stDef, p) });
    }
  }
  return ki;
}

export function kötelezőTaktikák(aktívStátuszok: string[], karakter: Karakter, data: GameData): AktívTaktika[] {
  return kötelezőForrások(aktívStátuszok, karakter, data).map(k => k.taktika);
}

/** A taktikát kötelezővé tevő státusz felirata, vagy null, ha a taktika nem kötelező (UI: zárolás + forrás-jelzés). */
export function kötelezőTaktikaOka(név: string, session: Session, karakter: Karakter, data: GameData): string | null {
  return kötelezőForrások(session.aktív_státuszok, karakter, data).find(k => k.taktika.név === név)?.forrás ?? null;
}

/**
 * Kikényszerítés (idempotens): minden kötelező taktika aktív és a kötelező fokon van - a kézi törlés / fok-átállítás
 * visszaíródik, a `MAX` fok pedig követi a fegyver / harcmodor-szint változást. Nincs változás → ugyanaz a session objektum.
 */
export function kötelezőTaktikaKényszer(s: Session, karakter: Karakter, data: GameData): Session {
  let taktikák = s.aktív_taktikák;
  for (const u of kötelezőTaktikák(s.aktív_státuszok, karakter, data)) {
    const i = taktikák.findIndex(a => a.név === u.név);
    if (i < 0) taktikák = [...taktikák, u];
    else if (taktikák[i].fok !== u.fok) taktikák = taktikák.map((a, j) => j === i ? u : a);
  }
  return taktikák === s.aktív_taktikák ? s : { ...s, aktív_taktikák: taktikák };
}

/**
 * Az `aktív_státuszok` változása után a kötelező taktikák szinkronja (`prev` → `next`): ami a státusszal megszűnt, az a
 * taktika törlődik; ami kötelező, az (a kötelező fokon) beáll (`kötelezőTaktikaKényszer`).
 */
export function kötelezőTaktikaSzinkron(prev: Session, next: Session, karakter: Karakter, data: GameData): Session {
  const régi = kötelezőTaktikák(prev.aktív_státuszok, karakter, data);
  const új = kötelezőTaktikák(next.aktív_státuszok, karakter, data);
  const maradt = next.aktív_taktikák.filter(t => !régi.some(r => r.név === t.név) || új.some(u => u.név === t.név));
  const s = maradt.length === next.aktív_taktikák.length ? next : { ...next, aktív_taktikák: maradt };
  return kötelezőTaktikaKényszer(s, karakter, data);
}
