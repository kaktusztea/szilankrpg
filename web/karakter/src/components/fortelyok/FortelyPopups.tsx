import { useState } from 'react';
import type { GameData } from '../../engine/data-loader';
import type { Fortely, Kepzettseg } from '../../engine/types';
import { képzettségNév, képzKulcs } from '../../engine/azonosito';
import { fortélyDef, nyelvFortély } from '../../engine/lookup';
import { tartomány } from '../../engine/utils';
import { MAX_EGYEDI_FORTELY_NÉV } from '../../ui-constants';
import { FokPickerPopup } from '../common/FokPickerPopup';
import { DeleteConfirmPopup } from '../DeleteConfirmPopup';
import { PopupOverlay } from '../PopupOverlay';
import { SpecPicker, buildFortelyPickerSource } from '../SpecPicker';
import type { FortélyJelölt } from './types';
import type { useFortelyActions } from './useFortelyActions';
import { calcSzabadFelvettKp, displayName, ingyenesKeretFigyelmeztetés } from './helpers';

interface Props {
  actions: ReturnType<typeof useFortelyActions>;
  data: GameData;
  fortélyok: Fortely[];
  képzettségek: Kepzettseg[];
  tsz: number;
}

export function FortelyPopups({ actions, data, fortélyok, képzettségek, tsz }: Props) {
  const { popup } = actions;
  const onClose = () => actions.setPopup(null);

  switch (popup?.fajta) {
    case 'elem': {
      const { def } = popup;
      const felvett = new Set(fortélyok.filter(f => f.id === def.id).map(f => f.elem));
      return <SpecPicker source={buildFortelyPickerSource(def, felvett, data)} onSelect={elem => actions.elemVálasztva(def, elem)} onCancel={onClose} />;
    }
    case 'egyedi':
      return <EgyediFortelyPopup data={data} képzettségek={képzettségek} onConfirm={actions.egyediMegadva} onCancel={onClose} />;
    case 'kiérdemelt':
      return (
        <KiérdemeltPopup
          név={displayName({ ...popup.jelölt, fok: 1 }, data)}
          felvettKp={calcSzabadFelvettKp(popup.jelölt.id, fortélyok, data, tsz)}
          figyelmeztetés={ingyenesKeretFigyelmeztetés(popup.jelölt.id, fortélyok, data.fortelySummaries, tsz)}
          onVálaszt={kiérdemelt => actions.kiérdemeltVálasztva(popup.jelölt, kiérdemelt)}
          onCancel={onClose}
        />
      );
    case 'fok':
      return <ÚjFokPopup data={data} jelölt={popup.jelölt} onSelect={fok => actions.fokVálasztva(popup.jelölt, fok)} onClose={onClose} />;
    case 'törlés':
      return (
        <DeleteConfirmPopup
          label={displayName(fortélyok[popup.idx], data)}
          buttonText="Fortély törlése"
          leírás="Minden foka törlődik. A visszavonás listából visszahozható."
          onConfirm={() => actions.töröl(popup.idx)}
          onClose={onClose}
        />
      );
    default:
      return null;
  }
}

function ÚjFokPopup({ data, jelölt, onSelect, onClose }: { data: GameData; jelölt: FortélyJelölt; onSelect: (fok: number) => void; onClose: () => void }) {
  const név = displayName({ ...jelölt, fok: 0 }, data);
  const nyelv = nyelvFortély(data, jelölt.id);
  return (
    <FokPickerPopup
      label={nyelv ? név : `${név} - fok:`}
      középre={nyelv}
      values={tartomány(1, fortélyDef(data, jelölt.id)?.maxfok ?? 1)}
      current={0}
      szín="fortely"
      feliratok={nyelv ? data.konstansok.nyelv_fok_nevek : undefined}
      onSelect={onSelect}
      onClose={onClose}
    />
  );
}

/** Bought for KP ("Felvett") or given by the KM ("Kiérdemelt")? */
function KiérdemeltPopup({ név, felvettKp, figyelmeztetés, onVálaszt, onCancel }: {
  név: string;
  felvettKp: number;
  /** The free quota is used up. */
  figyelmeztetés?: string;
  onVálaszt: (kiérdemelt: boolean) => void;
  onCancel: () => void;
}) {
  return (
    <PopupOverlay onClose={onCancel} className="kep-prompt kep-prompt-align-center kep-prompt-gap-12">
      <label className="kep-prompt-label-bold">{név}</label>
      {figyelmeztetés && <div className="info-panel info-panel-error overlay-desc-pre">⚠ {figyelmeztetés}</div>}
      <div className="kep-prompt-flex-btns">
        <button className="he-field-btn kep-prompt-btn-lg" onClick={() => onVálaszt(false)}>
          {figyelmeztetés ? 'Felvett (kereten felül)' : `Felvett (${felvettKp} KP)`}
        </button>
        <button className="he-field-btn kep-prompt-btn-lg" onClick={() => onVálaszt(true)}>⭐ Kiérdemelt</button>
      </div>
    </PopupOverlay>
  );
}

/** Name and extended képzettségek of a fortély that is not in the rulebook. */
function EgyediFortelyPopup({ képzettségek, data, onConfirm, onCancel }: {
  képzettségek: Kepzettseg[];
  data: GameData;
  onConfirm: (név: string, kiterjeszti: string[]) => void;
  onCancel: () => void;
}) {
  const [név, setNév] = useState('');
  const [kiterjeszti, setKiterjeszti] = useState<string[]>([]);
  const trimmed = név.trim();
  const választható = képzettségek
    .map(k => ({ kulcs: képzKulcs(k), felirat: képzettségNév(k, data) }))
    .sort((a, b) => a.felirat.localeCompare(b.felirat, 'hu'));

  function átvált(kulcs: string) {
    setKiterjeszti(prev => (prev.includes(kulcs) ? prev.filter(k => k !== kulcs) : [...prev, kulcs]));
  }

  return (
    <PopupOverlay onClose={onCancel} className="kep-prompt kep-prompt-align-center kep-prompt-gap-12">
      <label className="kep-prompt-label-bold">⭐ Egyedi fortély</label>
      <input
        className="field-input"
        type="text"
        placeholder={`Fortély neve (max ${MAX_EGYEDI_FORTELY_NÉV})`}
        maxLength={MAX_EGYEDI_FORTELY_NÉV}
        value={név}
        onChange={e => setNév(e.target.value)}
        autoFocus
      />
      {választható.length > 0 && (
        <div className="egyedi-kit-section">
          <label className="egyedi-kit-label">Kiterjeszti (opcionális):</label>
          <div className="egyedi-kit-list">
            {választható.map(({ kulcs, felirat }) => (
              <button key={kulcs} className={`egyedi-kit-btn${kiterjeszti.includes(kulcs) ? ' active' : ''}`} onClick={() => átvált(kulcs)}>{felirat}</button>
            ))}
          </div>
        </div>
      )}
      <button className="he-field-btn kep-prompt-btn-lg" disabled={trimmed.length === 0 || trimmed.length > MAX_EGYEDI_FORTELY_NÉV}
        onClick={() => onConfirm(trimmed, kiterjeszti)}>OK</button>
    </PopupOverlay>
  );
}
