import { useState } from 'react';
import type { GameData } from '../../engine/data-loader';
import type { Karakter, Tulajdonsagok } from '../../engine/types';
import { tartomány } from '../../engine/utils';
import { ProbaDispatcher } from '../proba/ProbaDispatcher';
import { GridPickerPopup } from '../common/GridPickerPopup';

interface Props {
  data: GameData;
  karakter: Karakter;
  név: keyof Tulajdonsagok;
  gameMode: boolean;
  onChange: (v: number) => void;
}

export function TulajdonsagCell({ data, karakter, név, gameMode, onChange }: Props) {
  const [editing, setEditing] = useState(false);
  const [showProba, setShowProba] = useState(false);

  const label = név.charAt(0).toUpperCase() + név.slice(1);
  const érték = karakter.tulajdonságok[név];
  const [fajMin, fajMax] = data.fajKeretek[karakter.hátterek.faj]?.[név] ?? [];
  const { min, max } = data.konstansok.tulajdonság_érték;
  const overLimit = fajMax !== undefined && érték > fajMax;
  const underLimit = fajMin !== undefined && érték < fajMin;
  const hasWarning = overLimit || underLimit;

  return (
    <>
      <div
        className={`tul-cell${!gameMode ? ' editable' : ' tul-cell-game'}${hasWarning ? ' tul-warn' : ''}`}
        onClick={() => (gameMode ? setShowProba(true) : setEditing(true))}
      >
        <span className="tul-label">{label}:</span>
        <span className={`tul-value${hasWarning ? ' tul-value-warn' : ''}`}>{érték}</span>
        {hasWarning && (
          <div className="tul-warn-info">{overLimit ? `Faj max: ${fajMax}` : `Faj min: ${fajMin}`}</div>
        )}
      </div>
      {editing && (
        <GridPickerPopup
          label={label}
          values={tartomány(min, max)}
          current={érték}
          onSelect={v => { onChange(v); setEditing(false); }}
          onCancel={() => setEditing(false)}
          gridClass="tul-val-grid"
          szín="feher"
        />
      )}
      {showProba && (
        <ProbaDispatcher cél={{ típus: 'tulajdonság', kulcs: név }} data={data} karakter={karakter} onClose={() => setShowProba(false)} />
      )}
    </>
  );
}
