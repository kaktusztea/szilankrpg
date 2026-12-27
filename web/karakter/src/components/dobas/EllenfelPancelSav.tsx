import { useState } from 'react';
import type { GameData, Páncélosztály } from '../../engine/data-types';
import { előjeles, előjelSzerint } from '../../engine/utils';
import { Ikon } from '../common/Ikon';
import { PopupOverlay } from '../PopupOverlay';
import './dobas.css';

/** Páncélosztály választó opciók (a mátrix 5 oszlopa) + megjelenítendő címke. */
const PÁNCÉLOSZTÁLYOK: { id: Páncélosztály; label: string; rövid: string }[] = [
  { id: 'csupasz', label: 'csupasz', rövid: 'csupasz' },
  { id: 'puha', label: 'puha', rövid: 'puha' },
  { id: 'bor', label: 'bőr', rövid: 'bőr' },
  { id: 'lanc', label: 'lánc', rövid: 'lánc' },
  { id: 'merev', label: 'pikkely/lemez', rövid: 'lemez' },
];

/** Ellenfél páncélja: mandatory, inline segmented bar (the damage roll is blocked until chosen) + the beast hide help. */
export function EllenfelPancelSav({ mátrix, páncél, delta, onSelect }: {
  mátrix: NonNullable<GameData['sebzésjellegPáncélMátrix']>;
  /** null = not chosen yet. */
  páncél: Páncélosztály | null;
  /** SP change of the chosen armour class. */
  delta: number;
  onSelect: (p: Páncélosztály) => void;
}) {
  const [bestiaSúgó, setBestiaSúgó] = useState(false); // paw icon: beast hide → armour class help (picks on tap)
  return (
    <>
      <div className={`pancel-sav${páncél === null ? ' pancel-sav-kell' : ''}`}>
        <div className="pancel-sav-cim">
          <span className="pancel-sav-cim-bal">Ellenfél páncélja
            <button type="button" className="pancel-bestia-btn" title="Bestiák páncélja" aria-label="Bestiák páncélja"
              onClick={() => setBestiaSúgó(true)}><Ikon név="mancs" /></button>
          </span>
          {páncél === null
            ? <span className="pancel-sav-valassz">válassz</span>
            : <span className={előjelSzerint(delta, 'pancel-valaszto-delta-pos', 'pancel-valaszto-delta-neg')}>SP {előjeles(delta)}</span>}
        </div>
        <div className="pancel-sav-gombok">
          {PÁNCÉLOSZTÁLYOK.map(p => (
            <button key={p.id} type="button" title={p.label} aria-pressed={páncél === p.id}
              className={páncél === p.id ? 'active' : ''} onClick={() => onSelect(p.id)}>{p.rövid}</button>
          ))}
        </div>
      </div>

      {bestiaSúgó && (
        <PopupOverlay onClose={() => setBestiaSúgó(false)}>
          <label className="kep-prompt-text-center">Bestia bőre / irhája</label>
          <div className="pancel-bestia-lista">
            {PÁNCÉLOSZTÁLYOK.map(p => (
              <button key={p.id} type="button" className={`pancel-bestia-sor${páncél === p.id ? ' active' : ''}`}
                onClick={() => { onSelect(p.id); setBestiaSúgó(false); }}>
                <span>{p.rövid}</span><span className="pancel-bestia-pelda">{mátrix.bestia_példák?.[p.id] ?? ''}</span>
              </button>
            ))}
          </div>
        </PopupOverlay>
      )}
    </>
  );
}
