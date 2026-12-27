import { useEffect, useMemo, useState } from 'react';
import { SzinKor } from '../common/SzinKor';
import { useHint } from '../../hooks/useHint';
import { HINT_DURATION_MS } from '../../ui-constants';
import type { FortelyokScreenProps } from './types';
import { buildDefsByGroup, getFortelyokForCsoport } from './helpers';
import { FortelyCsoport } from './FortelyCsoport';
import { FortelyPopups } from './FortelyPopups';
import { useFortelyActions } from './useFortelyActions';
import './FortelyokScreen.css';

export function FortelyokScreen({ data, gameMode, fortélyok, setFortélyok, karakter, setKarakter, tsz, fegyverNevek, nyelvtanulásSzint, képzettségek }: FortelyokScreenProps) {
  const [összecsukva, setÖsszecsukva] = useState<string[]>([]);
  /** Index of the row with its details open. */
  const [infoTarget, setInfoTarget] = useState<number | null>(null);
  const { hint, showHint } = useHint(HINT_DURATION_MS);
  const actions = useFortelyActions({ data, setFortélyok, setKarakter });
  const defsByGroup = useMemo(() => buildDefsByGroup(data.fortelySummaries), [data]);

  useEffect(() => { setInfoTarget(null); }, [gameMode]);

  function csoportVált(id: string) {
    setÖsszecsukva(prev => (prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]));
  }

  return (
    <div className="screen fort-screen">
      <h2><SzinKor szín="lila" /> Fortélyok</h2>
      <div className="fort-section">
        {data.konstansok.fortély_csoport_sorrend.map(({ id, label }) => (
          <FortelyCsoport
            key={id}
            csoport={id}
            csoportLabel={label}
            csoportDefs={defsByGroup.get(id) || []}
            slotok={getFortelyokForCsoport(id, fortélyok, defsByGroup)}
            collapsed={összecsukva.includes(id)}
            gameMode={gameMode}
            tsz={tsz}
            fortélyok={fortélyok}
            fegyverNevek={fegyverNevek}
            nyelvtanulásSzint={nyelvtanulásSzint}
            képzettségek={képzettségek}
            fajFortélyok={data.fajFortélyok[karakter.hátterek.faj] ?? {}}
            data={data}
            onToggleCollapse={() => csoportVált(id)}
            onAddFortely={actions.felvétel}
            onToggleInfo={idx => setInfoTarget(prev => (prev === idx ? null : idx))}
            onFokChange={actions.setFok}
            onRemove={idx => actions.setPopup({ fajta: 'törlés', idx })}
            onHint={showHint}
            infoTarget={infoTarget}
          />
        ))}
      </div>

      {hint && <div className="fort-hint">{hint}</div>}

      <FortelyPopups actions={actions} data={data} fortélyok={fortélyok} képzettségek={képzettségek} tsz={tsz} />
    </div>
  );
}
