import { useState } from 'react';
import type { KepzettsegDef } from '../../engine/data-loader';
import { checkKövetelmények } from '../../engine/keret/fortely-kovetelmeny';
import { nyelvFortély } from '../../engine/lookup';
import { tartomány } from '../../engine/utils';
import { FokPickerPopup } from '../common/FokPickerPopup';
import { FortélyPöttyök } from '../common/FokPottyok';
import { FortelyDetails, KiterjesztettKépzettségek } from '../FortelyDetails';
import { TételSor } from '../TetelSor';
import type { FortelyRowProps } from './types';
import { ajándékKp, displayName } from './helpers';

export function FortelyRow({
  slot, def, gameMode, isOpen, onToggleInfo, onFokChange, onRemove, isIngyenes, onHint, overLimit, nyelvPontKeret,
  képzettségek, fortélyok, data, fajFortélyok, fegyverHarcmodorNév, kiterjesztHiányos,
}: FortelyRowProps) {
  const [editing, setEditing] = useState(false);
  const maxfok = def?.maxfok ?? 1;
  const fokDef = def?.fokok.find(f => f.fok === slot.fok);
  const név = displayName(slot, data);
  const ajándék = ajándékKp(slot, def);
  const hiányzóKöv = checkKövetelmények(fokDef, képzettségek, fortélyok, data, fegyverHarcmodorNév, fajFortélyok, slot.id);
  const nyelvFokok = nyelvFortély(data, slot.id) ? data.konstansok.nyelv_fok_nevek : undefined;

  return (
    <div className="item-wrapper">
      <TételSor
        gameMode={gameMode}
        className={hiányzóKöv.length > 0 ? ' fort-kov-hiba' : ''}
        névHiba={overLimit || kiterjesztHiányos}
        név={<>
          {név}
          {isIngyenes && !slot.kiérdemelt && <span className="fort-ingyenes-dot">●</span>}
          {ajándék > 0 && <span className="fort-gift"> 🎁{ajándék}KP</span>}
        </>}
        mdFájl={def?.md_fájl}
        érték={
          <span className={`fort-fok${nyelvFokok ? ' nyelvismeret-fok' : ''}${overLimit ? ' item-over' : ''}`}>
            {nyelvFokok ? nyelvFokok[slot.fok] ?? slot.fok : <FortélyPöttyök fok={slot.fok} maxfok={maxfok} />}
          </span>
        }
        onInfo={onToggleInfo}
        onSzerkeszt={() => (maxfok > 1 ? setEditing(true) : onHint('1 fok a maximum'))}
        onRemove={onRemove}
      />

      {isOpen && <Részletek slot={slot} def={def} képzettségek={képzettségek} kepzettsegDefs={data.kepzettsegDefs} />}
      {isOpen && overLimit && <div className="info-panel info-panel-error">{keretTúllépés(nyelvPontKeret)}</div>}
      {hiányzóKöv.length > 0 && <div className="info-panel info-panel-error">⚠ Követelmény: {hiányzóKöv.join(', ')}</div>}

      {editing && (
        <FokPickerPopup
          label={nyelvFokok ? név : `${név} - fok:`}
          középre={!!nyelvFokok}
          values={tartomány(1, maxfok)}
          current={slot.fok}
          szín="fortely"
          feliratok={nyelvFokok}
          onSelect={fok => { onFokChange(fok); setEditing(false); }}
          onClose={() => setEditing(false)}
        />
      )}
    </div>
  );
}

/** Of the rulebook fortély, or of the character's own one (it only has the képzettségek it extends). */
function Részletek({ slot, def, képzettségek, kepzettsegDefs }: Pick<FortelyRowProps, 'slot' | 'def' | 'képzettségek'> & { kepzettsegDefs: KepzettsegDef[] }) {
  if (def) return <FortelyDetails def={def} fokDef={def.fokok.find(f => f.fok === slot.fok)} képzettségek={képzettségek} kepzettsegDefs={kepzettsegDefs} />;
  if (!slot.kiterjeszti?.length) return null;
  return (
    <div className="info-panel">
      <KiterjesztettKépzettségek felirat="Kiterjeszti" kulcsok={slot.kiterjeszti} képzettségek={képzettségek} kepzettsegDefs={kepzettsegDefs} />
    </div>
  );
}

function keretTúllépés(nyelvPontKeret: number | undefined): string {
  if (nyelvPontKeret !== undefined) {
    return `A felvehető Nyelvismeret fokok száma a Nyelvtanulás képzettség szintjétől függ. Túllépted a keretet! Max tanulható fok: ${nyelvPontKeret}`;
  }
  return 'Túllépted a szintenként ingyenes keretet. Efölött csak kiérdemeltként (KM adja) vehető fel, KP-ért nem.';
}
