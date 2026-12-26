import { Ikon } from '../common/Ikon';
import { useState } from 'react';
import { PopupOverlay } from '../PopupOverlay';
import type { FegyverExtraDef } from '../../engine/data-types';
import { extrakInfoTételek, type ExtraKontextus, type ExtraStátusz } from '../../engine/extrak-info-calc';
import './dobas.css';

const STÁTUSZ_LABEL: Record<ExtraStátusz, string> = {
  aktív: 'aktív',
  inaktív: 'inaktív',
  km: 'KM dönt',
};

/**
 * A hatás-szöveg sor-szín osztálya: AKTÍV tétel esetén az EGÉSZ sor zöld (bónusz) / piros (büntetés)
 * a módosító előjele szerint - a (B) szabály (csak ha az extra a saját oldaladra él). Vegyes előjel
 * vagy nincs +/- módosító (csak ×/override): semleges. Inaktív/KM: semleges.
 */
function hatásSorSzínOsztály(szöveg: string, aktív: boolean): string {
  if (!aktív) return '';
  const vanPoz = /\+\d+/.test(szöveg);
  const vanNeg = /-\d+/.test(szöveg);
  if (vanPoz && !vanNeg) return ' extrak-mod-pos';
  if (vanNeg && !vanPoz) return ' extrak-mod-neg';
  return '';
}

/**
 * „Extrák" gomb + popup a dobás-ablakokban (engine_spec §42, 2. fázis megjelenítő szelete).
 * A fegyver `fegyver_extrak.json`-beli extráit listázza, státusz-jelzéssel (aktív/inaktív/KM).
 * Ha van legalább egy AKTÍV extra, a gomb pulzál (figyelemfelhívás). Nincs extra → nem renderel.
 */
export function ExtrakInfo({ fegyverExtrák, extraDefs, kontextus, csakManőver = false, ikon = false }: {
  fegyverExtrák?: { id: string; forrás?: string }[];
  extraDefs?: Record<string, FegyverExtraDef>;
  kontextus: ExtraKontextus;
  /** Manőver ablak: csak az épp választott manőverre ható extrák (a többi dobásnál a teljes lista). */
  csakManőver?: boolean;
  /** Icon variant (Támadó / Célzó header): a pulsing sword button with a green dot when any extra is active. */
  ikon?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const tételek = extrakInfoTételek(fegyverExtrák, extraDefs, kontextus, csakManőver);
  if (tételek.length === 0) return null;

  const vanAktív = tételek.some(t => t.státusz === 'aktív');
  const aktívDb = tételek.filter(t => t.státusz === 'aktív').length;

  return (
    <>
      {ikon ? (
        <button type="button" className="extrak-ikon-btn" onClick={() => setOpen(true)}
          title={`Fegyver extrák${aktívDb > 0 ? ` (${aktívDb} aktív)` : ''}`} aria-label="Fegyver extrák">
          <Ikon név="fegyverExtra" />{vanAktív && <span className="extrak-ikon-pont" />}
        </button>
      ) : (
        <button
          className={`extrak-btn${vanAktív ? ' extrak-btn-pulse' : ''}`}
          onClick={() => setOpen(true)}
          title="Fegyver extrák"
        >
          <Ikon név="fegyverExtra" /> Fegyver extrák{aktívDb > 0 ? ` (${aktívDb} aktív)` : ''}
        </button>
      )}
      {open && (
        <PopupOverlay onClose={() => setOpen(false)} className="kep-prompt extrak-prompt">
          <div className="extrak-popup">
            <div className="ke-dobas-header">Fegyver extrák</div>
            <div className="extrak-lista">
              {tételek.map(t => (
                <div key={t.id} className={`extrak-tetel extrak-${t.státusz}`}>
                  <div className="extrak-tetel-fej">
                    <span className="extrak-tetel-nev">{t.név}{t.forrás && ` (${t.forrás})`}</span>
                    <span className={`extrak-badge extrak-badge-${t.státusz}`}>{STÁTUSZ_LABEL[t.státusz]}</span>
                  </div>
                  {t.hatásSzöveg && <div className={`extrak-tetel-hatas${hatásSorSzínOsztály(t.hatásSzöveg, t.státusz === 'aktív')}`}>{t.hatásSzöveg}</div>}
                  {t.leírás && <div className="extrak-tetel-leiras">{t.leírás}</div>}
                </div>
              ))}
            </div>
          </div>
        </PopupOverlay>
      )}
    </>
  );
}
