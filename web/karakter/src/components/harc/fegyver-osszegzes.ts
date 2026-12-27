import type { GameData } from '../../engine/data-loader';
import type { FegyverOpció } from '../../engine/harc/fegyver-helpers';
import { sessionFegyverviszony } from '../../engine/taktika/helyzet-helpers';
import type { Karakter, Session } from '../../engine/types';
import { buildPajzsFegyverNév, fortélyToggleAktív } from '../../engine/utils';
import { FV_NÉV } from '../picker/HelyzetPickerPopup';

/** Short name of a toggle fortély for the narrow chips: "Harci akrobatika" → "H. akrobatika". */
export const kapcsolóRövidNév = (név: string): string => (név.length > 14 ? név.replace('Harci ', 'H. ') : név);

/** Name of what is in the weaker hand, or null. */
function balKézNév(karakter: Karakter, session: Session, név: (id: string) => string): string | null {
  switch (session.fegyverfogás || 'egyfegyveres') {
    case 'egyfegyveres': return null;
    case 'fegyver_pajzs': return buildPajzsFegyverNév(karakter) ?? 'Pajzs';
    default: return session.aktív_fegyver_bal ? név(session.aktív_fegyver_bal) : null;
  }
}

/** One-line summary of the weapon setup: "Jobb + Bal" and "Fogás · Páncél: Igen · H. akrobatika: Nem". */
export function fegyverÖsszegzés(data: GameData, karakter: Karakter, session: Session, fegyverOpciók: FegyverOpció[]) {
  const név = (id: string) => fegyverOpciók.find(f => f.id === id)?.név ?? 'Puszta kéz';
  const igenNem = (be: boolean) => (be ? 'Igen' : 'Nem');
  const bal = balKézNév(karakter, session, név);
  const jobb = név(session.aktív_fegyver);

  const részek: string[] = [];
  // Egyfegyveres is the default: not worth showing in the summary
  const fogás = session.fegyverfogás || 'egyfegyveres';
  if (fogás !== 'egyfegyveres') részek.push(data.konstansok.fegyverfogás_opciók.find(o => o.id === fogás)?.név ?? fogás);
  const viszony = sessionFegyverviszony(session, data);
  if (viszony !== 'fegyverazonosság') részek.push(FV_NÉV[viszony]);
  if (karakter.páncél.alap) részek.push(`Páncél: ${igenNem(session.aktív_páncél)}`);
  // Session toggles the character actually has (SessionToggles stays mounted, so a disabled toggle is already forced off)
  for (const f of data.fortelySummaries.filter(d => d.session_toggle)) {
    if (!karakter.fortélyok.some(x => x.id === f.id && x.fok > 0)) continue;
    részek.push(`${kapcsolóRövidNév(f.név)}: ${igenNem(fortélyToggleAktív(session, f.id))}`);
  }
  return { fegyverek: bal ? `${jobb} + ${bal}` : jobb, részlet: részek.join(' · ') };
}
