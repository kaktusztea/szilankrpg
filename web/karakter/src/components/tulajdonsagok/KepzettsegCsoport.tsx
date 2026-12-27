import { Ikon } from '../common/Ikon';
import { useState } from 'react';
import { képzKulcs, TRADÍCIÓ_ID, findDef } from '../../engine/azonosito';
import type { GameData, KepzettsegDef, KiterjesztesEntry } from '../../engine/data-loader';
import type { Karakter } from '../../engine/types';
import type { KepzettsegSlot } from './types';
import type { KépzettségLimitek } from '../../engine/keret/kepzettseg-limit';
import { KepzettsegRow } from './KepzettsegRow';
import { KepzettsegPickerOverlay } from './KepzettsegPickerOverlay';
import { getAvailableNames, getKepzettsegekForCsoport, sortKepzettsegSlotok } from './helpers';

interface Props {
  data: GameData;
  karakter: Karakter;
  csoport: string;
  csoportLabel: string;
  gameMode: boolean;
  defsByGroup: Map<string, KepzettsegDef[]>;
  /** Képzettség max szintek a rules.json-ból (§19) */
  szintLimitek: KépzettségLimitek;
  fortélyFokok: Record<string, number>;
  collapsed: boolean;
  onToggleCollapse: () => void;
  /** Index of the open row (karakter.képzettségek), null = none. */
  infoTarget: number | null;
  setInfoTarget: (idx: number | null) => void;
  onToggleNegál: (képzettségKulcs: string, fortélyId: string) => void;
  onAddKepzettseg: (kulcs: string) => void;
  onSzintChange: (idx: number, szint: number) => void;
  onRemove: (idx: number, slot: KepzettsegSlot) => void;
}

export function KepzettsegCsoport({
  data, karakter, csoport, csoportLabel, gameMode, defsByGroup, szintLimitek, fortélyFokok, collapsed, onToggleCollapse,
  infoTarget, setInfoTarget, onToggleNegál, onAddKepzettseg, onSzintChange, onRemove,
}: Props) {
  const { képzettségek } = karakter;
  const { kepzettsegDefs, kiterjesztesek } = data;
  const slotok = sortKepzettsegSlotok(getKepzettsegekForCsoport(csoport, képzettségek, defsByGroup), kepzettsegDefs);
  if (gameMode && slotok.length === 0) return null;

  const available = getAvailableNames(csoport, slotok.map(képzKulcs), defsByGroup);
  const vanTradíció = képzettségek.some(k => k.id === TRADÍCIÓ_ID);

  return (
    <div className="kep-csoport">
      <h3 className="csoport-label kep-csoport-label" onClick={onToggleCollapse}>
        {csoportLabel} <span className="dim">({slotok.length})</span>
        <span className="csoport-nyil"><Ikon név={collapsed || slotok.length === 0 ? 'jobbra' : 'lenyit'} /></span>
        {/* Add button lives in the header row (no separate "+ Új képzettség..." row per group).
            Misztikus: taken on the Misztikus tab (faj / tradíció restrictions). */}
        {!gameMode && csoport !== 'misztikus' && available.length > 0 && (
          // stopPropagation: the picker is a portal, its clicks would otherwise bubble to the header (collapse toggle)
          <span className="csoport-uj" onClick={e => e.stopPropagation()}>
            <NewKepzettsegButton available={available} kepzettsegDefs={kepzettsegDefs} kiterjesztesek={kiterjesztesek} onAdd={onAddKepzettseg} />
          </span>
        )}
      </h3>
      {!collapsed && slotok.map((slot, i) => {
        const idx = képzettségek.indexOf(slot);
        const maxSzint = findDef(képzKulcs(slot), kepzettsegDefs)?.primer ? szintLimitek.primer : szintLimitek.szekunder;
        return (
          <KepzettsegRow
            key={`${csoport}-${i}`}
            data={data}
            karakter={karakter}
            idx={idx}
            gameMode={gameMode}
            fortélyFokok={fortélyFokok}
            overLimit={slot.szint > maxSzint}
            warning={slot.id.startsWith('arkánum_') && !vanTradíció}
            infoOpen={infoTarget === idx}
            onInfoToggle={() => setInfoTarget(infoTarget === idx ? null : idx)}
            onSzintChange={szint => onSzintChange(idx, szint)}
            onRemove={() => onRemove(idx, slot)}
            onToggleNegál={onToggleNegál}
          />
        );
      })}
    </div>
  );
}

function NewKepzettsegButton({ available, kepzettsegDefs, kiterjesztesek, onAdd }: {
  available: { label: string; value: string }[];
  kepzettsegDefs: KepzettsegDef[];
  kiterjesztesek: Record<string, KiterjesztesEntry[]>;
  onAdd: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="csoport-uj-btn" title="Új képzettség" aria-label="Új képzettség"
        onClick={e => { e.stopPropagation(); setOpen(true); }}><Ikon név="új" /></button>
      {open && (
        <KepzettsegPickerOverlay
          available={available}
          kepzettsegDefs={kepzettsegDefs}
          kiterjesztesek={kiterjesztesek}
          onAdd={onAdd}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
