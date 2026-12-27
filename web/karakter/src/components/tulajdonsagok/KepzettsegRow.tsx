import { Ikon } from '../common/Ikon';
import { useState } from 'react';
import type { GameData } from '../../engine/data-loader';
import type { Karakter } from '../../engine/types';
import { képzKulcs, képzettségTeljesNév, findDef } from '../../engine/azonosito';
import { tartomány } from '../../engine/utils';
import { KepzettsegDetails } from '../KepzettsegDetails';
import { ProbaDispatcher } from '../proba/ProbaDispatcher';
import { GridPickerPopup } from '../common/GridPickerPopup';
import { TételSor } from '../TetelSor';
import { képzettségSzintOsztály } from '../formatters';

interface Props {
  data: GameData;
  karakter: Karakter;
  /** A sor képzettsége: index a `karakter.képzettségek`-ben. */
  idx: number;
  gameMode: boolean;
  /** Felvett fortélyok foka (id → fok) a részletek színezéséhez. */
  fortélyFokok: Record<string, number>;
  /** A szint a TSz-hez tartozó max fölött van. */
  overLimit: boolean;
  warning: boolean;
  infoOpen: boolean;
  onInfoToggle: () => void;
  onSzintChange: (szint: number) => void;
  onRemove: () => void;
  onToggleNegál: (képzettségKulcs: string, fortélyId: string) => void;
}

/** A szint megjelenése: 0 kiemelt hibaként, a többi a közös szabály szerint. */
function szintOsztály(szint: number, overLimit: boolean): string {
  return `${képzettségSzintOsztály(szint, overLimit)}${szint === 0 ? ' kep-szint-zero' : ''}`;
}

export function KepzettsegRow({
  data, karakter, idx, gameMode, fortélyFokok, overLimit, warning, infoOpen,
  onInfoToggle, onSzintChange, onRemove, onToggleNegál,
}: Props) {
  const [szintEditing, setSzintEditing] = useState(false);
  const [showProba, setShowProba] = useState(false);

  const slot = karakter.képzettségek[idx];
  const kulcs = képzKulcs(slot);
  const név = képzettségTeljesNév(kulcs, data);
  const def = findDef(kulcs, data.kepzettsegDefs);
  const infoLátszik = gameMode && infoOpen;

  return (
    <div className="item-wrapper">
      <TételSor
        gameMode={gameMode}
        dataKep={képzKulcs(slot)}
        név={név}
        névHiba={overLimit || warning}
        akciók={infoLátszik && (
          <span className="kep-header-actions" onClick={e => e.stopPropagation()}>
            <button className="kocka-chip kep-proba-dice-btn" title="Képzettségpróba dobás" aria-label="Képzettségpróba dobás" onClick={() => setShowProba(true)}>
              <Ikon név="kocka" méret={15} />k{data.konstansok.próba.képzettség.kocka}
            </button>
          </span>
        )}
        mdFájl={def?.md_fájl}
        érték={<span className={szintOsztály(slot.szint, overLimit)}>{slot.szint}</span>}
        onInfo={onInfoToggle}
        onSzerkeszt={() => setSzintEditing(true)}
        onRemove={onRemove}
      />

      {infoLátszik && def && (
        <KepzettsegDetails def={def} kit={data.kiterjesztesek[kulcs] || []} fortélyFokok={fortélyFokok} elem={slot.elem} />
      )}

      {showProba && def && (
        <ProbaDispatcher cél={{ típus: 'képzettség', idx }} data={data} karakter={karakter}
          onToggleNegál={onToggleNegál} onClose={() => setShowProba(false)} />
      )}

      {szintEditing && (
        <GridPickerPopup
          label={`${név} - szint:`}
          szín="kepzettseg"
          values={tartomány(1, data.konstansok.arányok.képzettség_max_szint)}
          current={slot.szint}
          onSelect={n => { onSzintChange(n); setSzintEditing(false); }}
          onCancel={() => setSzintEditing(false)}
        />
      )}
    </div>
  );
}
