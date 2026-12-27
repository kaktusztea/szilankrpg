import { useState, type ReactNode } from 'react';
import { Ikon } from '../common/Ikon';
import { OverlayPortal } from '../common/OverlayPortal';
import { MdLink } from '../MdLink';
import { kattinthatóProps } from '../a11y';
import './picker.css';

export interface LenyithatóTétel {
  kulcs: string;
  név: ReactNode;
  mdFájl?: string;
  tiltva?: boolean;
  /** Content of the opened item; missing = nothing to open. */
  részletek?: () => ReactNode;
}

interface Props {
  cím: string;
  tételek: LenyithatóTétel[];
  /** The picker closes first. */
  onVálaszt: (kulcs: string) => void;
  onClose: () => void;
}

/** Which items show their details: one of them (by key), all, or none. */
type Nyitott = { kulcs: string } | 'mind' | null;

/** Picker list whose items open in place: a tap on the item chooses it, a tap on its arrow shows the details. */
export function LenyithatóPicker({ cím, tételek, onVálaszt, onClose }: Props) {
  const [nyitott, setNyitott] = useState<Nyitott>(null);
  const mindNyitva = nyitott === 'mind';

  function nyitva(kulcs: string): boolean {
    if (nyitott === null) return false;
    return nyitott === 'mind' || nyitott.kulcs === kulcs;
  }

  return (
    <OverlayPortal dismissible onClose={onClose}>
      <div className="fort-picker-popup" onClick={e => e.stopPropagation()}>
        <div className="fort-picker-header">
          <label>{cím}</label>
          <button type="button" className={`fort-picker-expand-all${mindNyitva ? ' fort-picker-dot-active' : ''}`} aria-label="Összes lenyitása"
            onClick={() => setNyitott(mindNyitva ? null : 'mind')}><Ikon név="lenyit" /></button>
          <button type="button" className="aktiv-picker-close" aria-label="Bezárás" onClick={onClose}><Ikon név="bezár" /></button>
        </div>
        <div className="fort-picker-list">
          {tételek.map(t => (
            <Tétel key={t.kulcs} tétel={t} nyitva={nyitva(t.kulcs)}
              onVálaszt={() => { onClose(); onVálaszt(t.kulcs); }}
              // An open item closes everything, also when all were open.
              onNyit={() => setNyitott(nyitva(t.kulcs) ? null : { kulcs: t.kulcs })} />
          ))}
        </div>
      </div>
    </OverlayPortal>
  );
}

function Tétel({ tétel, nyitva, onVálaszt, onNyit }: { tétel: LenyithatóTétel; nyitva: boolean; onVálaszt: () => void; onNyit: () => void }) {
  const { név, mdFájl, tiltva = false, részletek } = tétel;
  return (
    <div className={`fort-picker-item-wrap${tiltva ? ' fort-picker-disabled' : ''}`}>
      <div className="fort-picker-item-top" {...kattinthatóProps(onVálaszt, tiltva)}>
        <span className="fort-picker-item-name">{név}</span>
        {mdFájl && <span className="md-link-wrap" onClick={e => e.stopPropagation()}><MdLink mdFájl={mdFájl} /></span>}
        {részletek && (
          <button type="button" className={`fort-picker-dot${nyitva ? ' fort-picker-dot-active' : ''}`} aria-label="Részletek"
            onClick={e => { e.stopPropagation(); onNyit(); }}><Ikon név="lenyit" /></button>
        )}
      </div>
      {nyitva && részletek?.()}
    </div>
  );
}
