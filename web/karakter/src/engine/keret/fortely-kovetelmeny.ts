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

type Követelmény = NonNullable<FortelyFokSummary['követelmények']>[number];

interface KövetelményForrás {
  képzettségek: Kepzettseg[];
  fortélyok: { id: string; fok: number }[];
  /** A hiány-feliratok fortély-/képzettség-neveihez (a követelmények id-vel hivatkoznak). */
  data: Pick<GameData, 'kepzettsegDefs' | 'fortelySummaries'>;
  fegyverHarcmodorNév?: string;
  fajFortélyok: Record<string, number>;
  fortélyId: string;
}

const hivatkozások = (köv: Követelmény): string[] => [köv.név].flat();

/**
 * "harcmodor" elem nélkül (pl. Kétkezes harc: a nagyobb / kisebb fegyver harcmodora): felvételkor a fegyver
 * még nem ismert → bármely közelharci harcmodor legmagasabb szintje (a pontos ellenőrzés a Harc fülön).
 */
const követeltSzint = (képzettségek: Kepzettseg[], kulcs: string): number => (kulcs === HARCMODOR_ID
  ? Math.max(0, ...képzettségek.filter(kp => kp.id === HARCMODOR_ID).map(kp => kp.szint))
  : képzettségSzint(képzettségek, kulcs));

/** Csupa harcmodor-elem (VAGY-lista) → „Harcmodor"; egyébként a nevek „/"-lel. */
function képzettségFelirat(köv: Követelmény, { data, fegyverHarcmodorNév }: KövetelményForrás): string {
  const kulcsok = hivatkozások(köv);
  const harcmodorElemek = Array.isArray(köv.név) && kulcsok.every(kulcs => { const b = bontKépzKulcs(kulcs); return isHarcmodorId(b.id) && !!b.elem; });
  if (!harcmodorElemek && kulcsok[0] !== HARCMODOR_ID) return kulcsok.map(kulcs => képzettségNév(kulcs, data)).join('/');
  const fegyverRész = köv.alcél ? ` (${FELSZERELÉS_FELIRAT[köv.alcél] ?? köv.alcél})` : '';
  return `Harcmodor${fegyverHarcmodorNév ? ` - ${fegyverHarcmodorNév}` : ''}${fegyverRész}`;
}

/**
 * Per követelmény type: the text of what is missing, or null. `min_fegyverméret` is left out on purpose: NEM felvételi
 * feltétel - harci-helyzet-kötött, fegyverfüggő WARNING (l. getMinFegyverhosszWarning), nem blokkolja a felvételt.
 */
const KÖVETELMÉNYEK: Partial<Record<string, (köv: Követelmény, f: KövetelményForrás) => string | null>> = {
  képzettség: (köv, f) => (hivatkozások(köv).some(kulcs => követeltSzint(f.képzettségek, kulcs) >= Number(köv.érték))
    ? null : `${képzettségFelirat(köv, f)} ≥ ${köv.érték}`),
  fortély: (köv, { fortélyok, data }) => {
    const [id] = hivatkozások(köv);
    return fortélyFok(fortélyok, id) >= Number(köv.érték) ? null : `${fortélyNév(id, data)} fortély ≥ ${köv.érték}. fok`;
  },
  // Tiltó követelmény: a megnevezett fortély megléte (fok >= érték) KIZÁRÓ ok.
  tiltó_fortély: (köv, { fortélyok, data }) => {
    const [id] = hivatkozások(köv);
    return fortélyFok(fortélyok, id) >= Number(köv.érték) ? `Nem lehet: ${fortélyNév(id, data)} fortély` : null;
  },
  // A faj ajánlja-e ezt a fortélyt legalább `érték` fokig (érzék / ajánlott fortélyok, md: hatterek.faji).
  faj: (köv, { fajFortélyok, fortélyId, data }) => ((fajFortélyok[fortélyId] ?? 0) >= Number(köv.érték)
    ? null : `Faj Háttér (${fortélyNév(fortélyId, data)} ≥ ${köv.érték}. fok)`),
};

export function checkKövetelmények(
  fokDef: FortelyFokSummary | undefined,
  képzettségek: Kepzettseg[],
  fortélyok: KövetelményForrás['fortélyok'],
  data: KövetelményForrás['data'],
  fegyverHarcmodorNév?: string,
  /** A karakter fajának ajánlott fortélyai max fokkal (data.fajFortélyok[faj], fortély-id kulcs) - a `faj` típushoz. */
  fajFortélyok: Record<string, number> = {},
  fortélyId = '',
): string[] {
  const forrás: KövetelményForrás = { képzettségek, fortélyok, data, fegyverHarcmodorNév, fajFortélyok, fortélyId };
  return (fokDef?.követelmények ?? []).map(köv => KÖVETELMÉNYEK[köv.típus]?.(köv, forrás)).filter(hiány => hiány != null);
}
