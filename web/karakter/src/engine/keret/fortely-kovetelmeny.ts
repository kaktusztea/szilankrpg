import type { Kepzettseg } from '../types';
import type { FortelyFokSummary, GameData } from '../data-loader';
import { fortélyNév, fortélyFok, képzettségNév, képzettségSzint, isHarcmodorId, bontKépzKulcs, HARCMODOR_ID } from '../azonosito';

/**
 * Fortély felvételi követelmények (fortelyok.json `fokok[].követelmények`): a hiányzó feltételek feliratai. A Fortélyok fül
 * sor-jelzése (FortelyRow) és a karakteralkotási keretek (`szabalyhuseg.ts keretHibák` → sim `ellenoriz`) közös forrása.
 */

/** Követelmény-alcél feliratok (felszerelés-rész). */
const FELSZERELÉS_FELIRAT: Record<string, string> = {
  'felszerelés:nagyobb_fegyver': 'nagyobb fegyver',
  'felszerelés:kisebb_fegyver': 'kisebb fegyver',
};

export function checkKövetelmények(
  fokDef: FortelyFokSummary | undefined,
  képzettségek: Kepzettseg[],
  fortélyok: { id: string; fok: number }[],
  /** A hiány-feliratok fortély-/képzettség-neveihez (a követelmények id-vel hivatkoznak). */
  data: Pick<GameData, 'kepzettsegDefs' | 'fortelySummaries'>,
  fegyverHarcmodorNév?: string,
  /** A karakter fajának ajánlott fortélyai max fokkal (data.fajFortélyok[faj], fortély-id kulcs) - a `faj` típushoz. */
  fajFortélyok: Record<string, number> = {},
  fortélyId = '',
): string[] {
  if (!fokDef?.követelmények?.length) return [];
  const hiányzó: string[] = [];
  for (const kov of fokDef.követelmények) {
    const refek = Array.isArray(kov.név) ? kov.név : [kov.név];
    if (kov.típus === 'képzettség') {
      // "harcmodor" elem nélkül (pl. Kétkezes harc: a nagyobb / kisebb fegyver harcmodora): felvételkor a fegyver
      // még nem ismert → bármely közelharci harcmodor legmagasabb szintje (a pontos ellenőrzés a Harc fülön).
      const szint = (r: string) => r === HARCMODOR_ID
        ? Math.max(0, ...képzettségek.filter(kp => kp.id === HARCMODOR_ID).map(kp => kp.szint))
        : képzettségSzint(képzettségek, r);
      const teljesül = refek.some(r => szint(r) >= Number(kov.érték));
      if (!teljesül) {
        // Csupa harcmodor-elem (VAGY-lista) → „Harcmodor"; egyébként a nevek „/"-lel.
        const isHarcmodor = Array.isArray(kov.név) && refek.every(r => { const b = bontKépzKulcs(r); return isHarcmodorId(b.id) && !!b.elem; });
        const fegyverRész = kov.alcél ? ` (${FELSZERELÉS_FELIRAT[kov.alcél] ?? kov.alcél})` : '';
        const név = isHarcmodor || refek[0] === HARCMODOR_ID
          ? (fegyverHarcmodorNév ? `Harcmodor - ${fegyverHarcmodorNév}` : 'Harcmodor') + fegyverRész
          : refek.map(r => képzettségNév(r, data)).join('/');
        hiányzó.push(`${név} ≥ ${kov.érték}`);
      }
    } else if (kov.típus === 'fortély') {
      if (fortélyFok(fortélyok, refek[0]) < Number(kov.érték)) hiányzó.push(`${fortélyNév(refek[0], data)} fortély ≥ ${kov.érték}. fok`);
    } else if (kov.típus === 'tiltó_fortély') {
      // Tiltó követelmény: a megnevezett fortély megléte (fok >= érték) KIZÁRÓ ok.
      if (fortélyFok(fortélyok, refek[0]) >= Number(kov.érték)) hiányzó.push(`Nem lehet: ${fortélyNév(refek[0], data)} fortély`);
    } else if (kov.típus === 'faj') {
      // A faj ajánlja-e ezt a fortélyt legalább `érték` fokig (érzék / ajánlott fortélyok, md: hatterek.faji).
      if ((fajFortélyok[fortélyId] ?? 0) < Number(kov.érték)) hiányzó.push(`Faj Háttér (${fortélyNév(fortélyId, data)} ≥ ${kov.érték}. fok)`);
    }
    // típus 'min_fegyverméret': NEM felvételi feltétel - harci-helyzet-kötött, fegyverfüggő
    // WARNING (l. getMinFegyverhosszWarning). Itt tudatosan kihagyjuk, nem blokkolja a felvételt.
  }
  return hiányzó;
}
