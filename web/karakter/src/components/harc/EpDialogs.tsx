import { Ikon } from '../common/Ikon';
import { useState } from 'react';
import { SEB_TÍPUSOK, type SebTípus } from '../../engine/harc/ep-logic';
import { tartomány } from '../../engine/utils';
import { SEB_ALAP_MAX, SEB_BŐVÍTETT_MAX } from '../../ui-constants';

/** Captions under the seb type letters. */
const SEB_TÍPUS_FELIRAT: Record<string, string> = { S: 'szúró', V: 'vágó', Z: 'zúzó', FP: 'fájdalom' };

/** Sebesülés dialógus: típus + érték választás → onConfirm. */
export function SebDialog({ onConfirm, fpCsere = 0 }: { onConfirm: (t: SebTípus, v: number, fpCsere: boolean) => void; fpCsere?: number }) {
  const [típus, setTípus] = useState<SebTípus | ''>('');
  const [érték, setÉrték] = useState<number | null>(null);
  const [expanded, setExpanded] = useState(false);
  // Elpusztíthatatlan fortély: on by default ("forgatható át" - the player may decline).
  const [csere, setCsere] = useState(true);

  function handleTípus(t: SebTípus) {
    if (érték !== null) onConfirm(t, érték, csere);
    else setTípus(t);
  }

  function handleÉrték(n: number) {
    if (típus) onConfirm(típus, n, csere);
    else setÉrték(n);
  }

  return (
    <div className="kep-prompt seb-dialog" onClick={e => e.stopPropagation()}>
      <label className="overlay-label-center">Sebesülés</label>
      {/* Type chips with a caption (S / V / Z / FP alone is cryptic); same one-tap flow as before */}
      <div className="seb-dialog-tipusok">
        {SEB_TÍPUSOK.map(t => (
          <button key={t} className={`seb-dialog-tipus${típus === t ? ' active' : ''}`} onClick={() => handleTípus(t)}>
            <b>{t}</b><span>{SEB_TÍPUS_FELIRAT[t]}</span>
          </button>
        ))}
      </div>
      {fpCsere > 0 && (
        <div className="seb-dialog-tipusok">
          <button type="button" className={`seb-dialog-tipus${csere ? ' active' : ''}`} aria-pressed={csere} onClick={() => setCsere(v => !v)}>
            <b>{fpCsere} ÉP → FP</b><span>Elpusztíthatatlan</span>
          </button>
        </div>
      )}
      <div className="kep-szint-grid">
        {tartomány(1, SEB_ALAP_MAX).map(n => (
          <button key={n} className={`fort-fok-btn ${érték === n ? 'active' : ''}`} onClick={() => handleÉrték(n)}>{n}</button>
        ))}
      </div>
      {!expanded && <div className="ep-expand-btn" onClick={() => setExpanded(true)}><Ikon név="lenyit" /></div>}
      {expanded && (
        <div className="kep-szint-grid">
          {tartomány(SEB_ALAP_MAX + 1, SEB_BŐVÍTETT_MAX).map(n => (
            <button key={n} className={`fort-fok-btn ${érték === n ? 'active' : ''}`} onClick={() => handleÉrték(n)}>{n}</button>
          ))}
        </div>
      )}
    </div>
  );
}

type GyógyTípus = 'ÉP' | 'FP';
const GYÓGY_TÍPUSOK: { id: GyógyTípus; felirat: string }[] = [{ id: 'ÉP', felirat: 'életerő' }, { id: 'FP', felirat: 'fájdalom' }];

/** Gyógyulás dialógus: típus + érték választás → onConfirm. */
export function GyógyDialog({ maxÉP, maxFP, onConfirm }: { maxÉP: number; maxFP: number; onConfirm: (t: GyógyTípus, v: number) => void }) {
  const max = { ÉP: maxÉP, FP: maxFP };
  const választható = GYÓGY_TÍPUSOK.filter(({ id }) => max[id] > 0);
  const [típus, setTípus] = useState<GyógyTípus | null>(választható.length === 1 ? választható[0].id : null);

  return (
    <div className="kep-prompt seb-dialog" onClick={e => e.stopPropagation()}>
      <label className="overlay-label-center">Gyógyulás</label>
      <div className="seb-dialog-tipusok">
        {GYÓGY_TÍPUSOK.map(({ id, felirat }) => (
          <button key={id} type="button" disabled={max[id] === 0} className={`seb-dialog-tipus${típus === id ? ' active' : ''}`}
            onClick={() => setTípus(id)}><b>{id}</b><span>{felirat}</span></button>
        ))}
      </div>
      {típus && (
        <div className="kep-szint-grid">
          {tartomány(1, max[típus]).map(n => (
            <button key={n} type="button" className="fort-fok-btn" onClick={() => onConfirm(típus, n)}>{n}</button>
          ))}
        </div>
      )}
    </div>
  );
}
