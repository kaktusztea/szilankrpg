import { Ikon } from '../common/Ikon';
import { useState } from 'react';
import type { Hely, Karakter, FelszerelésTárgy } from '../../engine/types';
import type { GameData } from '../../engine/data-loader';
import { OverlayPortal } from '../common/OverlayPortal';
import { felszerelésMax, felszerelésTerhelés, felszerelésSorok, felszerelésHátrány, type FelszerelésSor, helyBeállítva } from '../../engine/felszereles';

interface Props {
  karakter: Karakter;
  setKarakter: React.Dispatch<React.SetStateAction<Karakter | null>>;
  data: GameData;
}

type Méret = 'kicsi' | 'közepes' | 'nagy';
const MÉRET_LABEL: Record<Méret, string> = { kicsi: 'kicsi', közepes: 'közepes', nagy: 'nagy' };
const NINCS_LABEL = 'nincs nálad';
const KÜLSŐ_LABEL = 'külső tárolóban';

/** Melyik sor pickerje nyílt: auto (fix-érték méret-neve) vagy kézi (index). */
type PickerTarget =
  | { fajta: 'auto'; sor: FelszerelésSor; fixMéret: Méret }
  | { fajta: 'kézi'; idx: number };

/**
 * Felszerelés accordion (Verziók/Napló/Jegyzetek overlay legfelső eleme).
 * Fejléc: Max/Aktuális. Táblázat: fegyver/pajzs/páncél AUTO (read-only név), kézi tárgyak
 * (szabad név + méret), mindig 1 üres sor alul. Minden sor háromállapotú:
 * nálad (pont számít) / "nincs nálad" / "külső tárolóban" - utóbbi kettő 0 pont + kiszürkítve.
 * Az állapot a fegyver / pajzs / páncél / tárgy saját `hely` mezője (AUTO sornál `helyBeállítva`).
 */
export function FelszerelesSection({ karakter, setKarakter, data }: Props) {
  const [open, setOpen] = useState(false);
  const [picker, setPicker] = useState<PickerTarget | null>(null);

  const max = felszerelésMax(karakter, data);
  const terhelés = felszerelésTerhelés(karakter, data);
  const sorok = felszerelésSorok(karakter, data);
  const hátrány = felszerelésHátrány(terhelés, max, data);
  const túlterhelt = terhelés > max;

  const autoSorok = sorok.filter(s => s.típus !== 'kézi');

  // Kézi tárgyak + mindig egy üres sor a végén.
  const kézi = karakter.felszerelés.tárgyak;

  function setKézi(tárgyak: FelszerelésTárgy[]) {
    setKarakter(prev => prev ? { ...prev, felszerelés: { ...prev.felszerelés, tárgyak } } : prev);
  }

  function setKéziNév(idx: number, név: string) {
    if (idx === kézi.length) {
      // Üres sorba írtak → új tárgy (default közepes, nálad), ami után megjelenik a következő üres sor.
      if (név.trim()) setKézi([...kézi, { név, méret: 'közepes' }]);
    } else {
      const next = kézi.slice();
      next[idx] = { ...next[idx], név };
      setKézi(next);
    }
  }

  function setKéziMéret(idx: number, méret: Méret) {
    // Méret választása visszahelyezi a tárgyat „nálad" állapotba.
    setKézi(kézi.map((t, i) => (i === idx ? { ...t, méret, hely: undefined } : t)));
  }

  function setKéziHely(idx: number, hely: Hely) {
    const next = kézi.slice();
    next[idx] = { ...next[idx], hely };
    setKézi(next);
  }

  function törölKézi(idx: number) {
    setKézi(kézi.filter((_, i) => i !== idx));
  }

  const setAutoHely = (sor: FelszerelésSor, hely?: Hely) => setKarakter(prev => (prev ? helyBeállítva(prev, sor.kulcs, hely) : prev));

  /** A sor méret-chip felirata (háromállapot). */
  function chipLabel(sor: FelszerelésSor): string {
    if (sor.külső) return KÜLSŐ_LABEL;
    if (!sor.számít) return NINCS_LABEL;
    return `${sor.pont}`;
  }

  return (
    <details className="naplo-cp-section" open={open} onToggle={e => setOpen((e.target as HTMLDetailsElement).open)}>
      <summary className="naplo-cp-summary">
        <Ikon név="lenyit" className="naplo-cp-nyil" />
        Felszerelés
        <span className="felsz-dots" title={`Max: ${max} / Aktuális: ${terhelés}`}>
          {Array.from({ length: max }, (_, i) => (
            <span key={`k-${i}`} className={`felsz-dot${i < terhelés ? ' filled' : ''}`} />
          ))}
          {túlterhelt && Array.from({ length: terhelés - max }, (_, i) => (
            <span key={`t-${i}`} className="felsz-dot filled over" />
          ))}
        </span>
      </summary>

      {túlterhelt && (
        <div className="felsz-warning">
          {/* md/010_03_06: -1 / -2 → Hátrány; below -2 the Hátrány no longer matters (no fighting, auto failure) */}
          {hátrány.nemHarcol
            ? <>⚠ Túlterhelt ({max - terhelés}): nem tud harcolni, a Fizikai próbák automatikus kudarcok</>
            : <>⚠ Túlterhelt ({max - terhelés}): Hátrány{hátrány.ehSzint} a Fizikai próbákra</>}
        </div>
      )}

      <table className="felsz-table">
        <thead>
          <tr><th>Név</th><th>Méret</th><th aria-label="törlés"></th></tr>
        </thead>
        <tbody>
          {/* AUTO sorok (fegyver/pajzs/páncél) - read-only név, háromállapotú chip */}
          {autoSorok.map(sor => {
            const fixMéret: Méret = sor.pont >= 2 ? 'nagy' : sor.pont === 1 ? 'közepes' : 'kicsi';
            return (
              <tr key={`auto-${sor.kulcs}`} className={sor.számít ? '' : 'felsz-row-off'}>
                <td>{sor.név}</td>
                <td>
                  <button
                    className="felsz-chip he-field-btn"
                    onClick={() => setPicker({ fajta: 'auto', sor, fixMéret })}
                  >
                    {chipLabel(sor)}
                  </button>
                </td>
                <td>
                  {sor.számít && (
                    <button className="felsz-torol" title="Nincs a karakternél" onClick={() => setAutoHely(sor, 'nincs')}><Ikon név="bezár" /></button>
                  )}
                </td>
              </tr>
            );
          })}

          {/* Kézi tárgyak + 1 üres sor a végén */}
          {[...kézi, { név: '', méret: 'közepes' as Méret } as FelszerelésTárgy].map((t, idx) => {
            const üres = idx === kézi.length;
            const külső = t.hely === 'külső';
            const nincs = t.hely === 'nincs';
            const kiszürke = külső || nincs;
            const chip = külső ? KÜLSŐ_LABEL : nincs ? NINCS_LABEL : `${data.konstansok.felszerelés.méret_pont[t.méret]}`;
            return (
              <tr key={`kézi-${idx}`} className={!üres && kiszürke ? 'felsz-row-off' : ''}>
                <td>
                  <input
                    className="felsz-nev-input"
                    value={t.név}
                    placeholder={üres ? '+ új tárgy' : ''}
                    onChange={e => setKéziNév(idx, e.target.value)}
                  />
                </td>
                <td>
                  {!üres && (
                    <button className="felsz-chip he-field-btn" onClick={() => setPicker({ fajta: 'kézi', idx })}>
                      {chip}
                    </button>
                  )}
                </td>
                <td>
                  {!üres && (
                    <button className="felsz-torol" title="Tárgy törlése" onClick={() => törölKézi(idx)}><Ikon név="bezár" /></button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {picker && (
        <OverlayPortal dismissible onClose={() => setPicker(null)}>
          <div className="kep-prompt-box felsz-picker">
            {picker.fajta === 'auto' ? (
              <>
                <button className="felsz-picker-opt" onClick={() => { setAutoHely(picker.sor); setPicker(null); }}>
                  {MÉRET_LABEL[picker.fixMéret]} ({picker.sor.pont})
                </button>
                <button className="felsz-picker-opt" onClick={() => { setAutoHely(picker.sor, 'nincs'); setPicker(null); }}>{NINCS_LABEL}</button>
                <button className="felsz-picker-opt" onClick={() => { setAutoHely(picker.sor, 'külső'); setPicker(null); }}>{KÜLSŐ_LABEL}</button>
              </>
            ) : (
              <>
                {(['kicsi', 'közepes', 'nagy'] as Méret[]).map(m => (
                  <button key={m} className="felsz-picker-opt" onClick={() => { setKéziMéret(picker.idx, m); setPicker(null); }}>
                    {MÉRET_LABEL[m]} ({data.konstansok.felszerelés.méret_pont[m]})
                  </button>
                ))}
                <button className="felsz-picker-opt" onClick={() => { setKéziHely(picker.idx, 'nincs'); setPicker(null); }}>{NINCS_LABEL}</button>
                <button className="felsz-picker-opt" onClick={() => { setKéziHely(picker.idx, 'külső'); setPicker(null); }}>{KÜLSŐ_LABEL}</button>
              </>
            )}
          </div>
        </OverlayPortal>
      )}
    </details>
  );
}
