import type { GameData } from '../../data-loader';
import type { ManoverGépiHatás } from '../../data-types';
import type { ManőverDef } from './tipusok';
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
 * Kivétel: `nincs_vé_csökkentés` (Forgószél) → 0.
 */
export function sikertelenManőverVéCsökkentés(manőver: Pick<ManőverDef, 'fázisok' | 'nincs_vé_csökkentés'>, mk: Pick<GameData['konstansok']['manőver'], 'sikertelen_manőver_vé_csökkentés'>): number {
  if (manőver.nincs_vé_csökkentés) return 0;
  return parseFázisok(manőver.fázisok).includes('V') ? mk.sikertelen_manőver_vé_csökkentés : 0;
}

/**
 * The harci helyzet changes of a successful manőver's `gépi_hatás` on one side (`kire`: the applier `alkalmazó` or the
 * target `cél`): the new `aktív_helyzetek` + the changes as "+ név" / "- név". Same for the popup button and the sim.
 */
export function gépiHelyzetVáltozás(
  hatások: ManoverGépiHatás[], kire: 'alkalmazó' | 'cél', helyzetek: string[],
): { helyzetek: string[]; változás: string[] } {
  let új = helyzetek;
  const változás: string[] = [];
  for (const h of hatások) {
    if (h.kire !== kire || (h.típus !== 'helyzet_be' && h.típus !== 'helyzet_ki')) continue;
    const név = String(h.érték);
    if (h.típus === 'helyzet_be' && !új.includes(név)) { új = [...új, név]; változás.push(`+ ${név}`); }
    if (h.típus === 'helyzet_ki' && új.includes(név)) { új = új.filter(n => n !== név); változás.push(`- ${név}`); }
  }
  return { helyzetek: új, változás };
}
