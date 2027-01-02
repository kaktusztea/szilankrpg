import type { GameData } from '../../data-loader';
import type { ManoverEntry, ManoverGépiHatás } from '../../data-types';
import type { Karakter, Session } from '../../types';
import { helyzetFelvéve, helyzetKizárja } from '../../taktika/helyzet-helpers';
import { parseFázisok } from './fazis';

/**
 * What a finished manőver does: effect lines, VÉ loss on failure, helyzet changes.
 */

/**
 * A "Manőver sikeres" boxban megjelenő hatás-sorok: a `hatás`-ból kiszűrjük a
 * kudarc-jellegű ("Sikertelen:" / "Kudarc:") és a feltétel/meta ("Feltétel:") sorokat -
 * ezek a SIKERES kontextusban félrevezetők/feleslegesek (a teljes `hatás` a pickerben látszik).
 * shortcut: prefix-alapú szűrés; ha a data külön jelöli a kudarc-sorokat, arra váltani.
 */
export function eredményHatás(hatás: string[]): string[] {
  return hatás.filter(s => !/^\s*(sikertelen|kudarc|feltétel)\b/i.test(s));
}

/**
 * A sikertelen manőver VÉ-csökkentése a célon (md/066_04): ha a manőver DEFINÍCIÓJÁBAN van Végrehajtás (V)
 * fázis, fix `sikertelen_manőver_vé_csökkentés` (1), egyébként 0. Nincs k20P, fegyverviszony, szorzó; bármelyik fázis buktatta.
 */
export function sikertelenManőverVéCsökkentés(manőver: Pick<ManoverEntry, 'fázisok'>, mk: Pick<GameData['konstansok']['manőver'], 'sikertelen_manőver_vé_csökkentés'>): number {
  return parseFázisok(manőver.fázisok).includes('V') ? mk.sikertelen_manőver_vé_csökkentés : 0;
}

/**
 * The harci helyzet changes of a successful manőver's `gépi_hatás` on one side (`kire`: the applier `alkalmazó` or the
 * target `cél`): the new session + the changes as "+ név" / "- név". Same for the popup button and the sim.
 * A new helyzet goes on like from the picker (`helyzetFelvéve`: what it excludes goes off); one that an active helyzet
 * excludes one-sidedly does not go on (Földrevitel on a Leszorítva target).
 */
export function gépiHelyzetVáltozás(
  hatások: ManoverGépiHatás[], kire: 'alkalmazó' | 'cél', session: Session, data: GameData, fegyverek: Karakter['fegyverek'],
): { session: Session; változás: string[] } {
  let új = session;
  for (const h of hatások) {
    const név = String(h.érték);
    if (h.kire !== kire) continue;
    if (h.típus === 'helyzet_be' && !új.aktív_helyzetek.includes(név) && !helyzetKizárja(új, név, data)) új = helyzetFelvéve(új, név, data, fegyverek);
    if (h.típus === 'helyzet_ki' && új.aktív_helyzetek.includes(név)) új = { ...új, aktív_helyzetek: új.aktív_helyzetek.filter(n => n !== név) };
  }
  const előtte = session.aktív_helyzetek;
  const utána = új.aktív_helyzetek;
  return { session: új, változás: [...utána.filter(n => !előtte.includes(n)).map(n => `+ ${n}`), ...előtte.filter(n => !utána.includes(n)).map(n => `- ${n}`)] };
}
