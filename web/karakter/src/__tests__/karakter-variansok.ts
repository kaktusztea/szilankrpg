/** Character and session variants shared by the regression snapshot tests. The labels are snapshot keys. */
import type { GameData } from '../engine/data-loader';
import type { Karakter, Session } from '../engine/types';
import { loadTestKarakter } from './load-gamedata';

/** `alap` owning every fortély, each at its `fokIndex`-th grade (at most its highest). */
export function mindenFortély(data: GameData, alap: Karakter, fokIndex: number): Karakter {
  const fortélyok = data.fortelySummaries.flatMap(fd => {
    const fokok = fd.fokok.map(f => f.fok).filter(f => f >= 1);
    const fok = fokok[Math.min(fokIndex, fokok.length - 1)];
    return fok ? [{ id: fd.id, fok, elem: '' }] : [];
  });
  return { ...alap, fortélyok };
}

/** The two sample characters, and the fighter with every fortély at three grade levels. */
export function regressziósKarakterek(data: GameData): [címke: string, karakter: Karakter][] {
  const harcos = loadTestKarakter(2);
  return [
    ['teszt2', harcos],
    ['teszt3', loadTestKarakter(3)],
    ...[0, 1, 2].map((i): [string, Karakter] => [`minden fortély ${i}`, mindenFortély(data, harcos, i)]),
  ];
}

/** `alap` with each taktika alone; the graded ones at several grades. */
export function taktikaVariánsok(data: GameData, alap: Session): [címke: string, session: Session][] {
  return data.taktikak.flatMap(t => {
    if (!t.fokozatos) return [[`taktika ${t.név}`, { ...alap, aktív_taktikák: [{ név: t.név }] }] as [string, Session]];
    return [1, 2, 3, 5].map((fok): [string, Session] =>
      [`taktika ${t.név} ${fok}`, { ...alap, aktív_taktikák: [{ név: t.név, fok }] }]);
  });
}
