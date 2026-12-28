import { Ikon } from '../common/Ikon';
import { useState } from 'react';
import { PopupOverlay } from '../PopupOverlay';
import { bónuszÖsszeg, type StatikusBónusz } from '../../engine/harc/combat-roll-info';
import { BonuszLista } from './K20Reszek';
import { SkalaSav, SkalaSavFelirat } from './SkalaSav';
import './dobas.css';
import { előjelSzerint, előjeles, tartomány } from '../../engine/utils';

/** Kompakt (ritka) skála értékei: hármas lépések, középen a 0. */
const KOMPAKT: number[] = [-9, -6, -3, 0, 3, 6, 9];
/** Van-e az érték a kompakt grid-ben (különben a picker rögtön a részletes nézetben nyílik). */
export function kompaktTartalmazza(v: number): boolean {
  return v === 0 || KOMPAKT.includes(v);
}
/** Részletes nézet: két sáv, bónusz +1…+10 és levonás -1…-10 (a 0 = Nullázás gomb). */
const RÉSZLETES_BÓNUSZ: number[] = tartomány(1, 10);
const RÉSZLETES_LEVONÁS: number[] = RÉSZLETES_BÓNUSZ.map(n => -n);

/**
 * Általános kézi (eseti) módosító gomb a dobás-ablakokban: egy infóban olvasott szituációs bónuszt (pl. „+5 TÉ") lehet
 * beütni, ami a dobás végeredményéhez adódik. Felirata 0-nál „+ Bónusz", egyébként „Bónusz +3".
 * `extrák`: a fegyver-extrák ide számító bónuszai; a felirat a kettő összege, a popup forrással listázza őket.
 * A kompakt skála ▾ nyílra a teljes -10…+10 bomlik ki (két sáv).
 */
export function KeziBonuszBtn({ bónusz, extrák = [], onChange }: { bónusz: number; extrák?: readonly StatikusBónusz[]; onChange: (v: number) => void }) {
  const összeg = bónusz + bónuszÖsszeg(extrák);
  const [open, setOpen] = useState(false);
  // Ha a jelenlegi érték nincs a kompakt grid-ben, a picker rögtön a részletes nézetben nyílik.
  const [részletes, setRészletes] = useState(false);

  function nyit() {
    setRészletes(!kompaktTartalmazza(bónusz));
    setOpen(true);
  }
  function választ(v: number) {
    onChange(v === bónusz ? 0 : v); // ugyanaz újraválasztva → 0 (a 0 cella is nulláz)
    setOpen(false);
  }

  return (
    <>
      <button type="button" className={`dobas-kapszula ${előjelSzerint(összeg, 'sebzes-stat-pos', 'sebzes-stat-neg')}`} onClick={nyit}>
        {összeg === 0 ? '+ Bónusz' : `Bónusz ${előjeles(összeg)}`}
      </button>
      {open && (
        <PopupOverlay onClose={() => setOpen(false)}>
          <div className="sebzes-stat-popup">
            <label className="harc-popup-label kezi-bonusz-cim">Statikus bónuszok</label>
            {extrák.length > 0 && <>
              <BonuszLista cím="Fegyver-extrák" bónuszok={extrák} />
              <span className="sebzes-stat-manual-label">Kézi bónusz:</span>
            </>}
            {részletes ? (
              <>
                <div className="skala-sav-cim"><span className="sebzes-stat-manual-label">Bónusz</span></div>
                <SkalaSav értékek={RÉSZLETES_BÓNUSZ} érték={bónusz} onSelect={választ} />
                <div className="skala-sav-cim"><span className="sebzes-stat-manual-label">Levonás</span></div>
                <SkalaSav értékek={RÉSZLETES_LEVONÁS} érték={bónusz} onSelect={választ} />
                <button type="button" className="skala-sav-nullaz" disabled={bónusz === 0} onClick={() => választ(0)}>Nullázás</button>
              </>
            ) : (
              <>
                <SkalaSav értékek={KOMPAKT} érték={bónusz} onSelect={választ} előjellel />
                <SkalaSavFelirat />
                <button type="button" className="kezi-bonusz-kibont" onClick={() => setRészletes(true)} aria-label="Részletes nézet">
                  <Ikon név="lenyit" />
                </button>
              </>
            )}
          </div>
        </PopupOverlay>
      )}
    </>
  );
}
