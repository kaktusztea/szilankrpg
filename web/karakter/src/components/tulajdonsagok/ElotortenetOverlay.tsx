import { useState } from 'react';
import type { Előtörténet, Karakter } from '../../engine/types';
import type { GameData } from '../../engine/data-loader';
import { Ikon } from '../common/Ikon';
import { OverlayPortal } from '../common/OverlayPortal';
import { KorPicker } from './KorPicker';
import { VallasPickerOverlay } from './VallasPickerOverlay';
import { MAX_ELOTORTENET, MAX_ELOTORTENET_MEZŐ, MAX_NÉV, MAX_BECENÉV, MAX_SZÁRMAZÁS } from '../../ui-constants';

interface Props {
  karakter: Karakter;
  setKarakter: React.Dispatch<React.SetStateAction<Karakter | null>>;
  data: GameData;
  onClose: () => void;
}

export function ElotortenetOverlay({ karakter, setKarakter, data, onClose }: Props) {
  const [picker, setPicker] = useState<'vallás' | 'kor' | null>(null);
  const et = karakter.előtörténet;

  const setMező = (mezők: Partial<Karakter>) => setKarakter(prev => prev && { ...prev, ...mezők });
  const setEt = (mezők: Partial<Előtörténet>) =>
    setKarakter(prev => prev && { ...prev, előtörténet: { ...prev.előtörténet, ...mezők } });

  return (
    <OverlayPortal dismissible onClose={onClose}>
      <div className="fullscreen-overlay" onClick={e => e.stopPropagation()}>
        <div className="fullscreen-overlay-header">
          <button className="fullscreen-overlay-close" onClick={onClose}><Ikon név="bezár" /></button>
          <span className="fullscreen-overlay-title">Előtörténet</span>
        </div>
        <div className="fullscreen-overlay-body elotortenet-body">
          <SzövegMező felirat="Becenév" érték={karakter.becenév} max={MAX_BECENÉV} onChange={becenév => setMező({ becenév })} />
          <SzövegMező felirat="Név" érték={karakter.név} max={MAX_NÉV} onChange={név => setMező({ név })} />

          <div className="elotortenet-row">
            <div className="elotortenet-field elotortenet-field-narrow">
              <label className="elotortenet-label">Kor</label>
              <button type="button" className="he-field-btn" onClick={() => setPicker('kor')}>{karakter.kor}</button>
            </div>
            <div className="elotortenet-field elotortenet-field-flex1">
              <label className="elotortenet-label">Vallás</label>
              <button type="button" className="he-field-btn elotortenet-vallas-btn" onClick={() => setPicker('vallás')}>{karakter.vallás || 'Hitetlen'}</button>
            </div>
          </div>

          <SzövegMező felirat="Származás helye" érték={et.származás_helye} max={MAX_SZÁRMAZÁS} onChange={származás_helye => setEt({ származás_helye })} />
          <SzövegMező felirat="Szociális érzék" érték={et.szociális_érzék} max={MAX_ELOTORTENET_MEZŐ} méret="sm" onChange={szociális_érzék => setEt({ szociális_érzék })} />
          <SzövegMező felirat="Külső" érték={et.külső} max={MAX_ELOTORTENET_MEZŐ} méret="sm" onChange={külső => setEt({ külső })} />
          <SzövegMező felirat="Előtörténet" érték={et.előtörténet} max={MAX_ELOTORTENET} méret="lg" onChange={előtörténet => setEt({ előtörténet })} />
        </div>
      </div>

      {picker === 'vallás' && (
        <VallasPickerOverlay data={data} current={karakter.vallás}
          onPick={vallás => { setMező({ vallás }); setPicker(null); }} onClose={() => setPicker(null)} />
      )}
      {picker === 'kor' && (
        <OverlayPortal dismissible onClose={() => setPicker(null)}>
          <KorPicker kor={karakter.kor} onSelect={kor => setMező({ kor })} />
        </OverlayPortal>
      )}
    </OverlayPortal>
  );
}

const SOROK = { sm: 2, lg: 8 };

/** Labelled text field; with a `méret` it has several lines, the large one shows how much of its limit is used. */
function SzövegMező({ felirat, érték, max, méret, onChange }: {
  felirat: string;
  érték: string;
  max: number;
  méret?: keyof typeof SOROK;
  onChange: (érték: string) => void;
}) {
  const közös = {
    value: érték,
    maxLength: max,
    placeholder: `max ${max} karakter`,
    // maxLength does not stop every way of input (e.g. some mobile keyboards)
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(e.target.value.slice(0, max)),
  };
  return (
    <div className="elotortenet-field">
      <label className="elotortenet-label">{felirat}</label>
      {méret
        ? <textarea className={`field-input elotortenet-textarea-${méret}`} rows={SOROK[méret]} {...közös} />
        : <input className="field-input" {...közös} />}
      {méret === 'lg' && <span className="elotortenet-counter">{érték.length}/{max}</span>}
    </div>
  );
}
