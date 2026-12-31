import { képzettségNév, képzettségSzint } from '../azonosito';
import type { FortelySummary, GameData } from '../data-types';
import { balFegyver, jobbFegyver } from '../fegyver-id';
import type { Karakter, Session } from '../types';
import { lookupFegyver } from '../lookup';
import { fogásSzerint, getFegyverhossz } from './fegyver-helpers';

type Követelmény = FortelySummary['fokok'][number]['követelmények'][number];

interface Állapot {
  karakter: Karakter;
  session: Session;
  data: GameData;
  /** Effective MGT of the armour (the Erő correction included, rules.json páncél_MGT). */
  páncélMGT: number;
}

/** Per requirement type (fortely yaml `fokok[].követelmények`): why the fortély cannot be used right now, or null. */
const AKADÁLYOK: Record<string, (köv: Követelmény, á: Állapot) => string | null> = {
  páncél_hajlékonyság: (köv, { karakter, session, data }) => {
    const merev = data.konstansok.páncél_struktúrák.find(s => s.struktúra === karakter.páncél.alap)?.merev;
    return köv.érték === 'nem_merev' && session.aktív_páncél && merev ? 'Páncél: nem-merev (Hajlékony) vért' : null;
  },
  max_effektív_mgt: (köv, { session, páncélMGT }) =>
    (session.aktív_páncél && páncélMGT > Number(köv.érték) ? `max effektív MGT: ${köv.érték}` : null),
  max_össz_fegyverméret: (köv, { karakter, session, data }) => {
    const jobb = lookupFegyver(data.fegyverek, jobbFegyver(karakter, session)?.alap ?? '');
    // `kivéve` (hosszú bot, lándzsa) holds only in both hands: with a busy other hand fogásSzerint gives the one-handed form.
    if (jobb && köv.kivéve?.includes(jobb.név) && fogásSzerint(jobb, karakter, session, data) === jobb) return null;
    const össz = [jobbFegyver(karakter, session), balFegyver(karakter, session)]
      .reduce((s, f) => s + getFegyverhossz(data, f?.alap ?? ''), 0);
    return össz > Number(köv.érték) ? `max össz fegyverméret: ${köv.érték} (most ${össz})` : null;
  },
  képzettség: (köv, { karakter, data }) => {
    const kulcsok = [köv.név].flat();
    if (kulcsok.some(kulcs => képzettségSzint(karakter.képzettségek, kulcs) >= Number(köv.érték))) return null;
    return `${kulcsok.map(kulcs => képzettségNév(kulcs, data)).join('/')} képzettség: >=${köv.érték}`;
  },
};

/**
 * A combat toggle fortély (`session_toggle`, e.g. Harci akrobatika) in the present equipment: the unmet requirements of the
 * learnt fok, in a fixed order. Empty = usable (or not learnt).
 */
export function kapcsolóAkadályok(fortély: FortelySummary, állapot: Állapot): string[] {
  const fok = állapot.karakter.fortélyok.find(f => f.id === fortély.id)?.fok;
  const követelmények = fortély.fokok.find(f => f.fok === fok)?.követelmények ?? [];
  return Object.entries(AKADÁLYOK).flatMap(([típus, akadály]) =>
    követelmények.filter(köv => köv.típus === típus).map(köv => akadály(köv, állapot)).filter(szöveg => szöveg !== null));
}
