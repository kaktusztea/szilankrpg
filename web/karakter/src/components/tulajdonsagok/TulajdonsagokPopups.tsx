import { useState } from 'react';
import type { Karakter } from '../../engine/types';
import { képzKulcs, képzettségTeljesNév } from '../../engine/azonosito';
import { tartomány } from '../../engine/utils';
import { MAX_FREETEXT_NÉV, MAX_NÉV, MAX_BECENÉV } from '../../ui-constants';
import { GridPickerPopup } from '../common/GridPickerPopup';
import { OverlayPortal } from '../common/OverlayPortal';
import { TextInputPopup } from '../common/TextInputPopup';
import { DeleteConfirmPopup } from '../DeleteConfirmPopup';
import { PopupOverlay } from '../PopupOverlay';
import type { Props as ScreenProps } from './types';
import { képzettségBeszúrva } from './helpers';
import { KorPicker } from './KorPicker';

/** The open popup of the Tulajdonságok tab. */
export type TulajdonságPopup =
  | { fajta: 'nevek' }
  | { fajta: 'tsz' }
  | { fajta: 'kor' }
  | { fajta: 'játékos' }
  /** Free-text element of a new képzettség, then its level. */
  | { fajta: 'alnév'; alapId: string }
  | { fajta: 'szint'; kulcs: string }
  | { fajta: 'törlés'; idx: number };

interface Props extends Pick<ScreenProps, 'data' | 'setKépzettségek' | 'setNév' | 'setBecenév' | 'setTsz' | 'setKor' | 'setJátékos'> {
  karakter: Karakter;
  popup: TulajdonságPopup | null;
  setPopup: (popup: TulajdonságPopup) => void;
  onClose: () => void;
}

export function TulajdonsagokPopups({ data, karakter, popup, setPopup, onClose, setKépzettségek, setNév, setBecenév, setTsz, setKor, setJátékos }: Props) {
  const { min_tsz, max_tsz, képzettség_max_szint } = data.konstansok.arányok;

  switch (popup?.fajta) {
    case 'nevek':
      return (
        <NevekPopup név={karakter.név} becenév={karakter.becenév} onClose={onClose}
          onMent={(név, becenév) => { setBecenév(becenév); if (név) setNév(név); /* the name cannot be empty */ }} />
      );
    case 'játékos':
      return <JátékosPopup játékos={karakter.játékos} onMent={setJátékos} onClose={onClose} />;
    case 'tsz':
      return (
        <GridPickerPopup label="Tapasztalati szint" values={tartomány(min_tsz, max_tsz)} current={karakter.tsz} gridClass="tsz-grid"
          onSelect={tsz => { setTsz(tsz); onClose(); }} onCancel={onClose} />
      );
    case 'kor':
      return (
        <OverlayPortal dismissible onClose={onClose}>
          <KorPicker kor={karakter.kor} onSelect={setKor} />
        </OverlayPortal>
      );
    case 'alnév':
      return (
        <AlnévPopup felirat={`${képzettségTeljesNév(popup.alapId, data)} - alnév:`} onClose={onClose}
          onConfirm={alnév => setPopup({ fajta: 'szint', kulcs: `${popup.alapId}/${alnév}` })} />
      );
    case 'szint':
      return (
        <GridPickerPopup label={`${képzettségTeljesNév(popup.kulcs, data)} - szint:`} szín="kepzettseg"
          values={tartomány(1, képzettség_max_szint)} current={0}
          onSelect={szint => { setKépzettségek(prev => képzettségBeszúrva(prev, popup.kulcs, szint)); onClose(); }} onCancel={onClose} />
      );
    case 'törlés':
      return (
        <DeleteConfirmPopup label={képzettségTeljesNév(képzKulcs(karakter.képzettségek[popup.idx]), data)} buttonText="Képzettség törlése"
          onConfirm={() => { setKépzettségek(prev => prev.filter((_, i) => i !== popup.idx)); onClose(); }} onClose={onClose} />
      );
    default:
      return null;
  }
}

/** Becenév + Név szerkesztő: egy ablak, nincs OK/Mégse - a mellé-katt menti és zár, Escape elvet */
function NevekPopup({ név, becenév, onMent, onClose }: { név: string; becenév: string; onMent: (név: string, becenév: string) => void; onClose: () => void }) {
  const [újNév, setÚjNév] = useState(név);
  const [újBecenév, setÚjBecenév] = useState(becenév);
  const ment = () => { onMent(újNév.trim(), újBecenév.trim()); onClose(); };

  return (
    <PopupOverlay onClose={ment} onEscape={onClose}>
      <label htmlFor="tul-becenev-input">{`Becenév (max ${MAX_BECENÉV})`}</label>
      <input id="tul-becenev-input" autoFocus maxLength={MAX_BECENÉV} value={újBecenév}
        onChange={e => setÚjBecenév(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter') document.getElementById('tul-nev-input')?.focus(); }} />
      <label htmlFor="tul-nev-input">Név</label>
      <input id="tul-nev-input" maxLength={MAX_NÉV} value={újNév}
        onChange={e => setÚjNév(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter') ment(); }} />
    </PopupOverlay>
  );
}

/** Játékos szerkesztő: no OK / Mégse - Enter or tap outside saves and closes, Escape discards */
function JátékosPopup({ játékos, onMent, onClose }: { játékos: string; onMent: (játékos: string) => void; onClose: () => void }) {
  const [érték, setÉrték] = useState(játékos);
  const ment = () => { onMent(érték.trim()); onClose(); };

  return (
    <PopupOverlay onClose={ment} onEscape={onClose}>
      <label htmlFor="tul-jatekos-input">Játékos neve</label>
      <input id="tul-jatekos-input" autoFocus maxLength={MAX_NÉV} value={érték}
        onChange={e => setÉrték(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter') ment(); }} />
    </PopupOverlay>
  );
}

function AlnévPopup({ felirat, onConfirm, onClose }: { felirat: string; onConfirm: (alnév: string) => void; onClose: () => void }) {
  const [alnév, setAlnév] = useState('');
  return (
    <TextInputPopup label={felirat} value={alnév} onChange={setAlnév} maxLength={MAX_FREETEXT_NÉV}
      disabled={!alnév.trim()} onConfirm={() => onConfirm(alnév.trim())} onCancel={onClose} />
  );
}
