import { useState } from 'react';
import type { Hely, Karakter, FelszerelésTárgy } from '../../engine/types';
import type { GameData } from '../../engine/data-loader';
import { Ikon } from '../common/Ikon';
import { OverlayPortal } from '../common/OverlayPortal';
import {
  felszerelésMax, felszerelésTerhelés, felszerelésSorok, felszerelésHátrány, helyBeállítva, type FelszerelésHátrány,
} from '../../engine/felszereles';
import { tartomány } from '../../engine/utils';
import './Felszereles.css';

interface Props {
  karakter: Karakter;
  setKarakter: React.Dispatch<React.SetStateAction<Karakter | null>>;
  data: GameData;
}

type Méret = FelszerelésTárgy['méret'];
const MÉRETEK: Méret[] = ['kicsi', 'közepes', 'nagy'];
const HELY_LABEL: Record<Hely, string> = { nincs: 'nincs nálad', külső: 'külső tárolóban' };
const HELYEK = Object.keys(HELY_LABEL) as Hely[];

/** The open size / place picker of a row. */
interface Választó {
  méretek: Méret[];
  onMéret: (méret: Méret) => void;
  onHely: (hely: Hely) => void;
}

/**
 * Felszerelés accordion (Verziók/Napló/Jegyzetek overlay legfelső eleme).
 * Fejléc: Max/Aktuális. Táblázat: fegyver/pajzs/páncél AUTO (read-only név), kézi tárgyak
 * (szabad név + méret), mindig 1 üres sor alul. Minden sor háromállapotú:
 * nálad (pont számít) / "nincs nálad" / "külső tárolóban" - utóbbi kettő 0 pont + kiszürkítve.
 * Az állapot a fegyver / pajzs / páncél / tárgy saját `hely` mezője (AUTO sornál `helyBeállítva`).
 */
export function FelszerelesSection({ karakter, setKarakter, data }: Props) {
  const [open, setOpen] = useState(false);
  const [választó, setVálasztó] = useState<Választó | null>(null);

  const max = felszerelésMax(karakter, data);
  const terhelés = felszerelésTerhelés(karakter, data);
  const { méret_pont } = data.konstansok.felszerelés;
  const autoSorok = felszerelésSorok(karakter, data).filter(s => s.típus !== 'kézi');
  const { tárgyak } = karakter.felszerelés;

  /** The size an automatic row counts as: the largest one its points reach. */
  const pontMérete = (pont: number): Méret => [...MÉRETEK].reverse().find(m => méret_pont[m] <= pont) ?? 'kicsi';

  function setTárgyak(módosít: (tárgyak: FelszerelésTárgy[]) => FelszerelésTárgy[]) {
    setKarakter(prev => prev && { ...prev, felszerelés: { ...prev.felszerelés, tárgyak: módosít(prev.felszerelés.tárgyak) } });
  }
  const setTárgy = (idx: number, mezők: Partial<FelszerelésTárgy>) =>
    setTárgyak(lista => lista.map((t, i) => (i === idx ? { ...t, ...mezők } : t)));
  const setAutoHely = (kulcs: string, hely?: Hely) => setKarakter(prev => prev && helyBeállítva(prev, kulcs, hely));

  return (
    <details className="naplo-cp-section" open={open} onToggle={e => setOpen((e.target as HTMLDetailsElement).open)}>
      <summary className="naplo-cp-summary">
        <Ikon név="lenyit" className="naplo-cp-nyil" />
        Felszerelés
        <TerhelésPöttyök max={max} terhelés={terhelés} />
      </summary>

      {terhelés > max && <Túlterhelt túllépés={terhelés - max} hátrány={felszerelésHátrány(terhelés, max, data)} />}

      <table className="felsz-table">
        <thead>
          <tr><th>Név</th><th>Méret</th><th aria-label="törlés"></th></tr>
        </thead>
        <tbody>
          {autoSorok.map(sor => (
            <Sor key={`auto-${sor.kulcs}`}
              név={sor.név}
              hely={helye(sor.külső, sor.számít)}
              pont={sor.pont}
              onChip={() => setVálasztó({
                méretek: [pontMérete(sor.pont)],
                onMéret: () => setAutoHely(sor.kulcs),
                onHely: hely => setAutoHely(sor.kulcs, hely),
              })}
              törlés={sor.számít ? { title: 'Nincs a karakternél', onClick: () => setAutoHely(sor.kulcs, 'nincs') } : undefined}
            />
          ))}
          {/* One array: the empty row keeps its key (and the focus) when typing into it creates the item. */}
          {[
            ...tárgyak.map((t, idx) => (
              <Sor key={`kézi-${idx}`}
                név={<NévMező név={t.név} onChange={név => setTárgy(idx, { név })} />}
                hely={t.hely}
                pont={méret_pont[t.méret]}
                onChip={() => setVálasztó({
                  méretek: MÉRETEK,
                  onMéret: méret => setTárgy(idx, { méret, hely: undefined }), // choosing a size also puts it back "on you"
                  onHely: hely => setTárgy(idx, { hely }),
                })}
                törlés={{ title: 'Tárgy törlése', onClick: () => setTárgyak(lista => lista.filter((_, i) => i !== idx)) }}
              />
            )),
            <Sor key={`kézi-${tárgyak.length}`}
              név={<NévMező név="" placeholder="+ új tárgy"
                onChange={név => { if (név.trim()) setTárgyak(lista => [...lista, { név, méret: 'közepes' }]); }} />}
            />,
          ]}
        </tbody>
      </table>

      {választó && (
        <HelyVálasztó {...választó} méretPont={méret_pont} onClose={() => setVálasztó(null)} />
      )}
    </details>
  );
}

/** Place of an automatic row; armour that is simply not worn also counts as "not on you". */
function helye(külső: boolean, számít: boolean): Hely | undefined {
  if (külső) return 'külső';
  return számít ? undefined : 'nincs';
}

function TerhelésPöttyök({ max, terhelés }: { max: number; terhelés: number }) {
  return (
    <span className="felsz-dots" title={`Max: ${max} / Aktuális: ${terhelés}`}>
      {tartomány(1, max).map(i => <span key={`k-${i}`} className={`felsz-dot${i <= terhelés ? ' filled' : ''}`} />)}
      {tartomány(max + 1, terhelés).map(i => <span key={`t-${i}`} className="felsz-dot filled over" />)}
    </span>
  );
}

/** md/010_03_06: -1 / -2 → Hátrány; below -2 the Hátrány no longer matters (no fighting, auto failure). */
function Túlterhelt({ túllépés, hátrány }: { túllépés: number; hátrány: FelszerelésHátrány }) {
  return (
    <div className="felsz-warning">
      {hátrány.nemHarcol
        ? <>⚠ Túlterhelt ({-túllépés}): nem tud harcolni, a Fizikai próbák automatikus kudarcok</>
        : <>⚠ Túlterhelt ({-túllépés}): Hátrány{hátrány.ehSzint} a Fizikai próbákra</>}
    </div>
  );
}

interface SorProps {
  név: React.ReactNode;
  hely?: Hely;
  /** No point = the empty row: no chip, no delete button. */
  pont?: number;
  onChip?: () => void;
  törlés?: { title: string; onClick: () => void };
}

function Sor({ név, hely, pont, onChip, törlés }: SorProps) {
  return (
    <tr className={hely ? 'felsz-row-off' : ''}>
      <td>{név}</td>
      <td>
        {pont !== undefined && (
          <button className="felsz-chip he-field-btn" onClick={onChip}>{hely ? HELY_LABEL[hely] : pont}</button>
        )}
      </td>
      <td>
        {törlés && (
          <button className="felsz-torol" title={törlés.title} onClick={törlés.onClick}><Ikon név="bezár" /></button>
        )}
      </td>
    </tr>
  );
}

function NévMező({ név, placeholder = '', onChange }: { név: string; placeholder?: string; onChange: (név: string) => void }) {
  return <input className="felsz-nev-input" value={név} placeholder={placeholder} onChange={e => onChange(e.target.value)} />;
}

function HelyVálasztó({ méretek, onMéret, onHely, méretPont, onClose }: Választó & { méretPont: Record<string, number>; onClose: () => void }) {
  return (
    <OverlayPortal dismissible onClose={onClose}>
      <div className="kep-prompt-box felsz-picker">
        {méretek.map(m => (
          <button key={m} className="felsz-picker-opt" onClick={() => { onMéret(m); onClose(); }}>{m} ({méretPont[m]})</button>
        ))}
        {HELYEK.map(h => (
          <button key={h} className="felsz-picker-opt" onClick={() => { onHely(h); onClose(); }}>{HELY_LABEL[h]}</button>
        ))}
      </div>
    </OverlayPortal>
  );
}
