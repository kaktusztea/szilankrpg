import { Ikon } from '../common/Ikon';
import { useState } from 'react';
import { PopupOverlay } from '../PopupOverlay';
import { fortélyNév } from '../../engine/azonosito';
import type { GameData } from '../../engine/data-types';
import { extraKapcsol, extrakInfoTételek, type DobásCél, type ExtraInfoTétel, type ExtraKontextus, type ExtraStátusz, type KapcsoltExtrák } from '../../engine/extrak-info-calc';
import './dobas.css';

const STÁTUSZ_LABEL: Record<ExtraStátusz, string> = {
  aktív: 'aktív',
  inaktív: 'inaktív',
  fortély_kell: 'fortély kell',
  páncéltól_függ: 'páncéltól függ',
  feltételes: 'feltételes',
  emlékeztető: 'emlékeztető',
};

/**
 * A hatás-szöveg sor-szín osztálya: AKTÍV tétel esetén az EGÉSZ sor zöld (bónusz) / piros (büntetés)
 * a módosító előjele szerint - a (B) szabály (csak ha az extra a saját oldaladra él). Vegyes előjel
 * vagy nincs +/- módosító (csak ×/override): semleges. Nem aktív: semleges.
 */
function hatásSorSzínOsztály(szöveg: string, aktív: boolean): string {
  if (!aktív) return '';
  const vanPoz = /\+\d+/.test(szöveg);
  const vanNeg = /-\d+/.test(szöveg);
  if (vanPoz && !vanNeg) return ' extrak-mod-pos';
  if (vanNeg && !vanPoz) return ' extrak-mod-neg';
  return '';
}

/** One extra. `összecsukott` (its feltétel does not hold): only the header, opened by its name. */
function ExtraTétel({ t, data, onKapcsol }: { t: ExtraInfoTétel; data: Pick<GameData, 'fortelySummaries'>; onKapcsol?: () => void }) {
  const [nyitva, setNyitva] = useState(false);
  const [fortélyInfó, setFortélyInfó] = useState(false);
  const név = `${t.név}${t.forrás ? ` (${t.forrás})` : ''}`;
  const felirat = `${STÁTUSZ_LABEL[t.státusz]}${t.kézi ? ' (kézi)' : ''}`;
  const jelvény = `extrak-badge extrak-badge-${t.státusz}`;
  return (
    <div className={`extrak-tetel extrak-${t.előjel} extrak-${t.státusz}`}>
      <div className="extrak-tetel-fej">
        {t.összecsukott ? (
          <button type="button" className="extrak-tetel-nev extrak-lenyito" aria-expanded={nyitva} onClick={() => setNyitva(v => !v)}>
            <Ikon név={nyitva ? 'lenyit' : 'jobbra'} />{név}
          </button>
        ) : <span className="extrak-tetel-nev">{név}</span>}
        {onKapcsol ? (
          <button type="button" aria-pressed={t.státusz === 'aktív'} aria-label={`${t.név}: ${felirat}`}
            title={t.kézi ? 'Kézzel átkapcsolva' : 'Ki-be kapcsolás erre a támadásra'}
            className={`${jelvény} extrak-kapcsolo`} onClick={onKapcsol}>{felirat}</button>
        ) : t.hiányzóFortélyok.length > 0 ? (
          <button type="button" aria-label={`${t.név}: ${felirat}`} title="Melyik fortély kell?"
            className={`${jelvény} extrak-kapcsolo`} onClick={() => setFortélyInfó(true)}>{felirat}</button>
        ) : <span className={jelvény}>{felirat}</span>}
      </div>
      {(!t.összecsukott || nyitva) && <>
        {t.hatásSzöveg && <div className={`extrak-tetel-hatas${hatásSorSzínOsztály(t.hatásSzöveg, t.státusz === 'aktív')}`}>{t.hatásSzöveg}</div>}
        {t.leírás && <div className="extrak-tetel-leiras">{t.leírás}</div>}
      </>}
      {fortélyInfó && (
        <PopupOverlay onClose={() => setFortélyInfó(false)} centerText className="kep-prompt extrak-fortely-popup">
          {t.hiányzóFortélyok.map(id => <div key={id}>{fortélyNév(id, data)}</div>)}
        </PopupOverlay>
      )}
    </div>
  );
}

/**
 * „Extrák" gomb + popup a dobás-ablakokban (engine_spec §42, 2. fázis megjelenítő szelete).
 * A fegyver `fegyver_extrak.json`-beli extráit listázza, státusz-jelzéssel (`STÁTUSZ_LABEL`); a csak manőverben számító extra csak a Manőver ablakban látszik.
 * Ha van legalább egy AKTÍV extra, a gomb pulzál (figyelemfelhívás). Nincs extra → nem renderel.
 */
export function ExtrakInfo({ fegyverExtrák, data, kontextus, onKapcsol, cél, csakManőver = false, ikon = false }: {
  fegyverExtrák?: { id: string; forrás?: string }[];
  data: Pick<GameData, 'fegyverExtrák' | 'fortelySummaries'>;
  kontextus: ExtraKontextus;
  /** Switching by hand (the caller puts the result into `kontextus.kapcsoltExtrák`); without it the list is read-only. */
  onKapcsol?: (kapcsolt: KapcsoltExtrák) => void;
  /** The roll of this popup: only the extrák that count in it can be switched here. */
  cél?: DobásCél;
  /** Manőver ablak: csak az épp választott manőverre ható extrák + a cél pajzsa szerint TÉ-t adó (a többi dobásnál: minden, ami nem manőver-extra). */
  csakManőver?: boolean;
  /** Icon variant (Támadó / Célzó header): a pulsing sword button with a green dot when any extra is active. */
  ikon?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const tételek = extrakInfoTételek(fegyverExtrák, data.fegyverExtrák, kontextus, csakManőver);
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
                <ExtraTétel key={t.id} t={t} data={data}
                  onKapcsol={onKapcsol && cél && t.kapcsolhatóCélok.includes(cél) ? () => onKapcsol(extraKapcsol(data.fegyverExtrák![t.id], kontextus)) : undefined} />
              ))}
            </div>
          </div>
        </PopupOverlay>
      )}
    </>
  );
}
