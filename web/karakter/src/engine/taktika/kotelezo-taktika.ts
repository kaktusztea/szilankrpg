import type { GameData } from '../data-loader';
import type { Karakter, Session, AktívTaktika } from '../types';
import { parseStátusz, státuszCímke } from '../statusz';
import { státuszDef, taktikaDef } from '../lookup';
import { getExtraFokok } from './taktika-helpers';
import { isTaktikaAllowed } from './taktika-megkotes';

/** Egy kötelező taktika + a kötelezővé tevő státusz felirata (pl. „Félelem (1)") vagy taktika neve (pl. „(Lég)Lovas roham"). */
interface KötelezőForrás { taktika: AktívTaktika; forrás: string }

/**
 * The taktikák the active ones make compulsory (taktikak.yaml `kötelező_társ`: Lovas roham / galopp → 1 támadás). Skipped when the
 * társ itself is not allowed: with a single attack there is no multi-attack penalty to cancel.
 */
export function kötelezőTársak(session: Session, karakter: Karakter, data: GameData): KötelezőForrás[] {
  return session.aktív_taktikák.flatMap(({ név }) => {
    const id = taktikaDef(data, név)?.kötelező_társ;
    const társ = id && data.taktikak.find(t => t.id === id);
    if (!társ || !isTaktikaAllowed(társ.név, { ...session, aktív_taktikák: [] }, karakter, data)) return [];
    return [{ taktika: { név: társ.név }, forrás: név }];
  });
}

/**
 * Taktikák, amelyeket az aktív státuszok kötelezővé tesznek (statuszok.yaml `taktika_kötelező` Hatás, pl. Félelem (1):
 * Védő (3), Indulat: Támadó (MAX)). A `szituációs` (feltételes, pl. „egyszer") sor csak szöveg, nem kerül ide.
 * `MAX` = a karakter számára elérhető legmagasabb fok (skálázható taktika: harcmodor-szint szerint; legalább az alap legmagasabb fok).
 * Utánuk az aktív taktikák kötelező társai (`kötelezőTársak`).
 */
function kötelezőForrások(session: Session, karakter: Karakter, data: GameData): KötelezőForrás[] {
  const ki: KötelezőForrás[] = [];
  for (const st of session.aktív_státuszok) {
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
  return [...ki, ...kötelezőTársak(session, karakter, data).filter(t => !ki.some(k => k.taktika.név === t.taktika.név))];
}

export function kötelezőTaktikák(session: Session, karakter: Karakter, data: GameData): AktívTaktika[] {
  return kötelezőForrások(session, karakter, data).map(k => k.taktika);
}

/** A taktikát kötelezővé tevő státusz / taktika felirata, vagy null, ha a taktika nem kötelező (UI: zárolás + forrás-jelzés). */
export function kötelezőTaktikaOka(név: string, session: Session, karakter: Karakter, data: GameData): string | null {
  return kötelezőForrások(session, karakter, data).find(k => k.taktika.név === név)?.forrás ?? null;
}

/**
 * Kikényszerítés (idempotens): minden kötelező taktika aktív és a kötelező fokon van - a kézi törlés / fok-átállítás
 * visszaíródik, a `MAX` fok pedig követi a fegyver / harcmodor-szint változást. Nincs változás → ugyanaz a session objektum.
 */
export function kötelezőTaktikaKényszer(s: Session, karakter: Karakter, data: GameData): Session {
  let taktikák = s.aktív_taktikák;
  for (const u of kötelezőTaktikák(s, karakter, data)) {
    const i = taktikák.findIndex(a => a.név === u.név);
    if (i < 0) taktikák = [...taktikák, u];
    else if (taktikák[i].fok !== u.fok) taktikák = taktikák.map((a, j) => j === i ? u : a);
  }
  return taktikák === s.aktív_taktikák ? s : { ...s, aktív_taktikák: taktikák };
}

/**
 * Az `aktív_státuszok` / `aktív_taktikák` változása után a kötelező taktikák szinkronja (`prev` → `next`): ami már nem
 * kötelező (megszűnt a státusz, lekerült a taktika, amelynek a társa volt), az törlődik; ami kötelező, az (a kötelező fokon) beáll (`kötelezőTaktikaKényszer`).
 */
export function kötelezőTaktikaSzinkron(prev: Session, next: Session, karakter: Karakter, data: GameData): Session {
  const régi = kötelezőTaktikák(prev, karakter, data);
  const új = kötelezőTaktikák(next, karakter, data);
  const maradt = next.aktív_taktikák.filter(t => !régi.some(r => r.név === t.név) || új.some(u => u.név === t.név));
  const s = maradt.length === next.aktív_taktikák.length ? next : { ...next, aktív_taktikák: maradt };
  return kötelezőTaktikaKényszer(s, karakter, data);
}
