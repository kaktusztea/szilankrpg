import { useState } from 'react';
import type { Hely, Karakter } from '../../engine/types';
import type { GameData } from '../../engine/data-loader';
import { OverlayPortal } from '../common/OverlayPortal';
import { Ikon } from '../common/Ikon';
import { akadályÁllapot, type AkadályForrás, helyBeállítva } from '../../engine/felszereles';

interface Props {
  karakter: Karakter;
  setKarakter: React.Dispatch<React.SetStateAction<Karakter | null>>;
  data: GameData;
}

/** Az állapothoz tartozó informatív hatás-szöveg (md/010_03_07_akadaly.md). */
const ÁLLAPOT_HATÁS: Record<number, string> = {
  1: 'Státusz: Fizikai (1) + napi táv fele (hátráltatja a csapatot)',
  2: 'Státusz: Fizikai (2) + napi táv negyede (hátráltatja a csapatot)',
};

const viselveLabel = (f: AkadályForrás) => (f.típus === 'fegyver' ? 'nálad' : 'viselve');
const KÜLSŐ_LABEL = 'külső tárolóban';
const NINCS_LABEL = 'nincs nálad';

/**
 * Akadály accordion (✏️ overlay, a Felszerelés accordion alatt).
 *
 * Informatív (read-only) származtatott panel: a tartós viselet/cipelés Akadály-állapota
 * (md/010_03_07) a viselt páncél/pajzs és a cipelt fegyverek alapján. Nem additív - a legnagyobb forrás számít.
 * A header pöttyökkel jelzi az állapotot (üres/teli), mint a Felszerelés accordion.
 *
 * A források "viselve (fegyver: nálad) / külső tárolóban / nincs nálad" háromállapota UGYANAZT a tárolót
 * írja, mint a Felszerelés accordion AUTO-sorai (`helyBeállítva`) - egy igazságforrás, csak egy második belépési pont.
 */
export function AkadalySection({ karakter, setKarakter, data }: Props) {
  const [open, setOpen] = useState(false);
  const [picker, setPicker] = useState<AkadályForrás | null>(null);

  const { állapot, források } = akadályÁllapot(karakter, data);
  // A pötty-skála a maximális lehetséges állapot; teli = aktuális állapot.
  const MAX = Math.max(...Object.values(data.konstansok.akadály_állapot));

  const úton = karakter.felszerelés.úton === true;

  /** "Úton vagy" kapcsoló: az Akadály büntetései csak ekkor hatnak (md/010_03_07). */
  function setÚton(be: boolean) {
    setKarakter(prev => prev ? { ...prev, felszerelés: { ...prev.felszerelés, úton: be } } : prev);
  }

  /** A forrás áthelyezése; `hely` nélkül = viselve. */
  function válaszd(forrás: AkadályForrás, hely?: Hely) {
    setKarakter(prev => (prev ? helyBeállítva(prev, forrás.kulcs, hely) : prev));
    setPicker(null);
  }

  function chipLabel(forrás: AkadályForrás): string {
    if (!forrás.viselve) return forrás.külső ? KÜLSŐ_LABEL : NINCS_LABEL;
    return viselveLabel(forrás);
  }

  return (
    <details className="naplo-cp-section" open={open} onToggle={e => setOpen((e.target as HTMLDetailsElement).open)}>
      <summary className="naplo-cp-summary">
        <Ikon név="lenyit" className="naplo-cp-nyil" />
        Akadály
        <span className="felsz-dots akadaly-dots" title={`Akadály állapot: ${állapot}`}>
          {Array.from({ length: MAX }, (_, i) => (
            <span key={`a-${i}`} className={`felsz-dot${i < állapot ? ' filled' : ''}`} />
          ))}
        </span>
      </summary>

      <button
        className={`he-field-btn akadaly-uton-btn${úton ? ' on' : ''}`}
        aria-pressed={úton}
        onClick={() => setÚton(!úton)}
      >
        Úton vagy: <strong>{úton ? 'igen' : 'nem'}</strong>
      </button>

      {állapot > 0 && (
        <div className="felsz-warning">⚠ {ÁLLAPOT_HATÁS[állapot]}</div>
      )}

      {források.length === 0 ? (
        <p className="akadaly-ures">Nincs olyan felszerelés (fém páncél / közepes-nagy pajzs / nagy fegyver), ami Akadályt okozna.</p>
      ) : (
        <table className="felsz-table">
          <thead>
            <tr><th>Forrás</th><th>Állapot</th><th>Viselet</th></tr>
          </thead>
          <tbody>
            {források.map(forrás => (
              <tr key={forrás.kulcs} className={forrás.viselve && forrás.állapot > 0 ? '' : 'felsz-row-off'}>
                <td>{forrás.név}</td>
                <td style={{ textAlign: 'center' }}>{forrás.állapot > 0 ? forrás.állapot : '-'}</td>
                <td>
                  <button className="felsz-chip he-field-btn" onClick={() => setPicker(forrás)}>
                    {chipLabel(forrás)}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {picker && (
        <OverlayPortal dismissible onClose={() => setPicker(null)}>
          <div className="kep-prompt-box felsz-picker">
            <button className="felsz-picker-opt" onClick={() => válaszd(picker)}>{viselveLabel(picker)}</button>
            <button className="felsz-picker-opt" onClick={() => válaszd(picker, 'külső')}>{KÜLSŐ_LABEL}</button>
            <button className="felsz-picker-opt" onClick={() => válaszd(picker, 'nincs')}>{NINCS_LABEL}</button>
          </div>
        </OverlayPortal>
      )}
    </details>
  );
}
