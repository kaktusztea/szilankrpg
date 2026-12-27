import { useEffect } from 'react';
import { státuszLetiltottFortélyok } from '../../engine/effekt';
import { kapcsolóAkadályok } from '../../engine/harc/kapcsolo-fortely';
import { fortélyToggleAktív } from '../../engine/utils';
import { kapcsolóRövidNév } from './fegyver-osszegzes';
import type { HarcBaseProps } from './types';

interface Props extends Pick<HarcBaseProps, 'data' | 'karakter' | 'session' | 'setSession'> {
  páncélMGT: number;
  showHint: (msg: string) => void;
}

/** Igen / Nem toggles of the `session_toggle` fortélyok (session key = fortély id). */
export function SessionToggles({ data, karakter, session, setSession, páncélMGT, showHint }: Props) {
  // Státusz által letiltott kapcsolós fortély (md/081 „Fortély hatás letiltása: X", pl. Fizikai (3) → Harci akrobatika)
  const státuszLetiltott = státuszLetiltottFortélyok(session, data);

  const kapcsolók = data.fortelySummaries.filter(d => d.session_toggle).map(fortély => {
    const letiltó = státuszLetiltott.get(fortély.id);
    const akadályok = letiltó
      ? [`${letiltó}: Fortély hatás letiltása`]
      : kapcsolóAkadályok(fortély, { karakter, session, data, páncélMGT });
    const megvan = karakter.fortélyok.some(f => f.id === fortély.id && f.fok > 0);
    return {
      id: fortély.id,
      név: fortély.név,
      aktív: fortélyToggleAktív(session, fortély.id),
      // A letiltott / nem teljesülő kapcsoló is kattintható: a tiltás okát hint-ben mutatja.
      okok: megvan ? akadályok : [`${fortély.név} fortély hiányzik`],
      kikapcsol: akadályok.length > 0,
    };
  });

  // Force OFF when it cannot be used
  const kikapcsolandó = kapcsolók.filter(k => k.aktív && k.kikapcsol).map(k => k.id).join(',');
  useEffect(() => {
    if (!kikapcsolandó) return;
    const ki = Object.fromEntries(kikapcsolandó.split(',').map(id => [id, false]));
    setSession(s => ({ ...s, ...ki }));
  }, [kikapcsolandó, setSession]);

  return (
    <>
      {kapcsolók.map(({ id, név, aktív, okok }) => {
        const tiltott = okok.length > 0;
        const be = aktív && !tiltott;
        return (
          <button type="button" key={id} className={`aktiv-field-btn aktiv-field-toggle ${be ? 'on' : ''} ${tiltott ? 'disabled' : ''}`}
            aria-pressed={be} aria-disabled={tiltott || undefined}
            onClick={() => (tiltott ? showHint(okok.join('\n')) : setSession(s => ({ ...s, [id]: !aktív })))}>
            <span className="aktiv-field-label">{kapcsolóRövidNév(név)}</span>
            <strong>{be ? 'Igen' : 'Nem'}</strong>
          </button>
        );
      })}
    </>
  );
}
