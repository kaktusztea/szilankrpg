import { Ikon } from '../common/Ikon';
import { useState, useEffect, useCallback } from 'react';
import type { SebzésRubrika } from '../../engine/types';
import { buildRubrikák, toSebzések, type Rubrika, applySeb, applySebFpCserével, applyGyógy } from '../../engine/harc/ep-logic';
import { tartomány } from '../../engine/utils';
import { useEscapeClose } from '../../hooks/useEscapeClose';
import { SebDialog, GyógyDialog } from './EpDialogs';
import { DialogPortal } from './DialogPortal';
import './EpTable.css';

interface Props {
  ÉP: number;
  kategóriák: number;
  onSebCountChange?: (count: number) => void;
  ftEnyhítés?: number;
  téLevonások: number[];
  onNavigate?: () => void;
  sebzések: SebzésRubrika[];
  onSebzésekChange: (sebzések: SebzésRubrika[], leírás: string) => void;
  gameMode?: boolean;
  /** Elpusztíthatatlan fortély: ennyi ÉP alakulhat FP-vé egy legalább `fpCsereMin` ÉP-s sebnél (0 = nincs). */
  fpCsere?: number;
  fpCsereMin?: number;
  /** Élőholt / szörny regeneráció (karakter.lény_regeneráció): a „Kör eleje” gomb; hiánya = nincs gomb. */
  onKörEleje?: () => void;
  körElejeTiltva?: boolean;
}

/** Cell colour: the shade varies by wound, so neighbouring wounds are told apart; purple = FP. */
function rubrikaSzín({ típus, sorszám }: Rubrika): string | undefined {
  if (!típus) return undefined;
  if (típus === 'FP') return `hsl(280, 28%, ${32 + (sorszám * 5) % 12}%)`;
  return `hsl(${(sorszám * 17) % 30}, 42%, ${33 + (sorszám * 3) % 10}%)`;
}

/** One sebesülés category: its cells and the TÉ penalty under them. */
function EpOszlop({ fejléc, rubrikák, aktív, téLevonás, onNavigate }: {
  fejléc: string; rubrikák: Rubrika[]; aktív: boolean; téLevonás: number; onNavigate?: () => void;
}) {
  return (
    <div className="ep-column">
      <div className="ep-col-header">{fejléc}</div>
      {rubrikák.map((r, sor) => (
        <div key={sor} className={`ep-cell ${r.típus ? 'filled' : ''}`} style={{ '--rubrika-szín': rubrikaSzín(r) }}>
          {r.típus && `${r.típus}${r.sorszám}`}
        </div>
      ))}
      <div className={`ep-col-footer ${aktív ? 'active-cat' : ''}`} onClick={() => onNavigate?.()}>TÉ: {téLevonás}</div>
    </div>
  );
}

export function EpTable({ ÉP, kategóriák, onSebCountChange, ftEnyhítés = 0, téLevonások, onNavigate, sebzések, onSebzésekChange, gameMode, fpCsere = 0, fpCsereMin = 0, onKörEleje, körElejeTiltva }: Props) {
  const oszlopMéret = ÉP / kategóriák;
  const rubrikák = buildRubrikák(sebzések, ÉP);

  const [nyitott, setNyitott] = useState<'seb' | 'gyógy' | 'reset' | null>(null);
  const bezár = useCallback(() => setNyitott(null), []);
  useEscapeClose(nyitott !== null, bezár);

  function sebesülés(típus: Parameters<typeof applySeb>[1], érték: number, fpCsereBe: boolean) {
    // Elpusztíthatatlan: part of the wound becomes FP (engine/harc/ep-logic.ts, shared with the headless sim).
    const r = applySebFpCserével(rubrikák, típus, érték, fpCsereBe ? fpCsere : 0, fpCsereMin);
    const label = típus === 'FP' ? `Sebesülés: ${érték} FP` : `Sebesülés: ${érték} ÉP (${típus})${r.csere ? ` - Elpusztíthatatlan: ${r.csere} → FP` : ''}`;
    onSebzésekChange(toSebzések(r.rubrikák), label);
    bezár();
  }

  function gyógyulás(típusSzűrő: 'FP' | 'ÉP', érték: number) {
    const label = típusSzűrő === 'FP' ? `Gyógyulás: ${érték} FP` : `Gyógyulás: ${érték} ÉP`;
    onSebzésekChange(toSebzések(applyGyógy(rubrikák, típusSzűrő, érték)), label);
    bezár();
  }

  function reset() {
    onSebzésekChange([], 'ÉP reset');
    bezár();
  }

  const kitöltött = rubrikák.filter(r => r.típus !== '').length;
  const aktKategória = kitöltött === 0 ? 1 : Math.min(kategóriák, Math.ceil(kitöltött / oszlopMéret));

  useEffect(() => {
    onSebCountChange?.(kitöltött);
  }, [kitöltött, onSebCountChange]);

  return (
    <div className="ep-table-wrapper">
      <div className="ep-table-header">
        <span><strong>ÉP: <span className="harc-monospace">{ÉP}({ÉP - kitöltött})</span></strong></span>
        <button type="button" className="btn-reset" title="ÉP reset" aria-label="ÉP reset" disabled={!gameMode || kitöltött === 0} onClick={() => setNyitott('reset')}><Ikon név="reset" /></button>
        <button type="button" className="btn-seb" disabled={!gameMode || (kitöltött === ÉP && rubrikák.every(r => r.típus !== 'FP'))} onClick={() => setNyitott('seb')}><Ikon név="manőver" /> Seb</button>
        <button type="button" className="btn-heal" disabled={!gameMode || kitöltött === 0} onClick={() => setNyitott('gyógy')}><Ikon név="gyógy" /> Gyógy</button>
        {onKörEleje && <button type="button" className="btn-kor-eleje" title="Kör eleje: regeneráció (élőholt / szörny)" disabled={!gameMode || körElejeTiltva} onClick={onKörEleje}><Ikon név="frissít" /> Kör eleje</button>}
      </div>

      <div className="ep-grid">
        {tartomány(0, kategóriák - 1).map(oszlop => (
          <EpOszlop key={oszlop} fejléc={`S${oszlop + 1}`} rubrikák={rubrikák.slice(oszlop * oszlopMéret, (oszlop + 1) * oszlopMéret)}
            aktív={aktKategória === oszlop + 1} téLevonás={téLevonások[oszlop] === 0 ? 0 : Math.min(0, téLevonások[oszlop] + ftEnyhítés)}
            onNavigate={onNavigate} />
        ))}
      </div>

      {nyitott === 'seb' && (
        <DialogPortal onClose={bezár}>
          <SebDialog onConfirm={sebesülés} fpCsere={fpCsere} />
        </DialogPortal>
      )}
      {nyitott === 'gyógy' && (
        <DialogPortal onClose={bezár}>
          <GyógyDialog
            maxÉP={rubrikák.filter(r => r.típus !== '' && r.típus !== 'FP').length}
            maxFP={rubrikák.filter(r => r.típus === 'FP').length}
            onConfirm={gyógyulás}
          />
        </DialogPortal>
      )}
      {nyitott === 'reset' && (
        <DialogPortal onClose={bezár}>
          {/* Title + what happens + quiet danger confirm (same look as the VÉ visszaállítás); cancel = tap outside / Escape */}
          <div className="kep-prompt torles-megerosites" onClick={e => e.stopPropagation()}>
            <label className="kep-prompt-label-bold">Sebek törlése</label>
            <span className="overlay-desc-dim">Mind a {kitöltött} kitöltött rubrika kiürül. A visszavonás listából visszahozható.</span>
            <button type="button" className="btn-halvany-veszely torles-megerosites-btn" onClick={reset}><Ikon név="reset" />Törlés</button>
          </div>
        </DialogPortal>
      )}
    </div>
  );
}
