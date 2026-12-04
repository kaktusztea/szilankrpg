import { Ikon } from '../common/Ikon';
import { useState } from 'react';
import { képzKulcs, TRADÍCIÓ_ID, findDef as findDefHelper } from '../../engine/azonosito';
import type { KepzettsegDef, KiterjesztesEntry } from '../../engine/data-loader';
import type { EsemenyEntry, PróbaEnyhítés, PróbaKonstansok, StatuszEntry } from '../../engine/data-types';
import type { Tulajdonsagok } from '../../engine/types';
import type { KepzettsegSlot } from './types';
import type { KépzettségLimitek } from '../../engine/keret/kepzettseg-limit';
import { KepzettsegRow } from './KepzettsegRow';
import { KepzettsegPickerOverlay } from './KepzettsegPickerOverlay';
import { getDisplayName, getAvailableNames, getKepzettsegekForCsoport, sortKepzettsegSlotok } from './helpers';
import type { FelszerelésHátrány } from '../../engine/felszereles';

interface Props {
  csoport: string;
  csoportLabel: string;
  gameMode: boolean;
  képzettségek: KepzettsegSlot[];
  defsByGroup: Map<string, KepzettsegDef[]>;
  kepzettsegDefs: KepzettsegDef[];
  kiterjesztesek: Record<string, KiterjesztesEntry[]>;
  /** Képzettség max szintek a rules.json-ból (§19) */
  szintLimitek: KépzettségLimitek;
  collapsed: boolean;
  onToggleCollapse: () => void;
  infoTarget: string | null;
  setInfoTarget: (v: string | null) => void;
  tulajdonságok: Tulajdonsagok;
  fortélyFokok: Record<string, number>;
  többszörösNevek: ReadonlySet<string>;
  negáltKulcsok: ReadonlySet<string>;
  onToggleNegál: (képzettségNév: string, fortélyNév: string) => void;
  onAddKepzettseg: (csoport: string, név: string) => void;
  onSzintChange: (globalIdx: number, szint: number) => void;
  onRemove: (globalIdx: number, slot: KepzettsegSlot) => void;
  aktívStátuszok: string[];
  statuszDefs: StatuszEntry[];
  esemenyek: EsemenyEntry[];
  felszHátrány: FelszerelésHátrány;
  próbaEnyhítésekByKép: Record<string, PróbaEnyhítés[]>;
  /** Fortély szituációs próba-bónuszai képzettségenként (a próba popup „Fortélyok" táblájához). */
  fortélyBónuszByKép?: Record<string, { érték: number; leírás: string }[]>;
  próba: PróbaKonstansok;
  tulajdonságSorrend: string[];
}

export function KepzettsegCsoport({
  csoport, csoportLabel, gameMode, képzettségek, defsByGroup, kepzettsegDefs,
  kiterjesztesek, szintLimitek, collapsed, onToggleCollapse, infoTarget, setInfoTarget,
  fortélyFokok, többszörösNevek, negáltKulcsok, onToggleNegál,
  tulajdonságok, onAddKepzettseg, onSzintChange, onRemove, aktívStátuszok, statuszDefs, esemenyek, felszHátrány, próbaEnyhítésekByKép, fortélyBónuszByKép, próba, tulajdonságSorrend
}: Props) {
  const slotok = sortKepzettsegSlotok(getKepzettsegekForCsoport(csoport, képzettségek, defsByGroup), kepzettsegDefs);
  if (gameMode && slotok.length === 0) return null;

  const usedKeys = slotok.map(képzKulcs);
  const available = getAvailableNames(csoport, usedKeys, defsByGroup);
  const boundFindDef = (név: string) => findDefHelper(név, kepzettsegDefs);

  return (
    <div className="kep-csoport">
      <h3 className="csoport-label kep-csoport-label" onClick={onToggleCollapse}>
        {csoportLabel} <span className="dim">({slotok.length})</span>
        <span className="kep-csoport-arrow"><Ikon név={collapsed || slotok.length === 0 ? 'jobbra' : 'lenyit'} /></span>
        {/* Add button lives in the header row (no separate "+ Új képzettség..." row per group).
            Misztikus: taken on the Misztikus tab (faj / tradíció restrictions). */}
        {!gameMode && csoport !== 'misztikus' && available.length > 0 && (
          // stopPropagation: the picker is a portal, its clicks would otherwise bubble to the header (collapse toggle)
          <span className="csoport-uj" onClick={e => e.stopPropagation()}>
            <NewKepzettsegButton available={available} kepzettsegDefs={kepzettsegDefs} kiterjesztesek={kiterjesztesek} onAdd={v => onAddKepzettseg(csoport, v)} />
          </span>
        )}
      </h3>
      {!collapsed && (<>
        {slotok.map((slot, i) => {
          const globalIdx = képzettségek.findIndex(k => k === slot);
          const kulcs = képzKulcs(slot);
          const kepDef = boundFindDef(kulcs);
          const maxSzint = kepDef?.primer ? szintLimitek.primer : szintLimitek.szekunder;
          return (
            <KepzettsegRow
              key={`${csoport}-${i}`}
              slot={slot}
              kepzettsegDefs={kepzettsegDefs}
              gameMode={gameMode}
              onSzintChange={szint => onSzintChange(globalIdx, szint)}
              onRemove={() => onRemove(globalIdx, slot)}
              kiterjesztesek={kiterjesztesek}
              infoOpen={infoTarget === `${globalIdx}`}
              onInfoToggle={() => setInfoTarget(infoTarget === `${globalIdx}` ? null : `${globalIdx}`)}
              displayName={getDisplayName(kulcs, kepzettsegDefs)}
              findDef={boundFindDef}
              overLimit={slot.szint > maxSzint}
              warning={slot.id.startsWith('arkánum_') && !képzettségek.some(k => k.id === TRADÍCIÓ_ID)}
              fortélyFokok={fortélyFokok}
              többszörösNevek={többszörösNevek}
              negáltKulcsok={negáltKulcsok}
              onToggleNegál={fortélyId => onToggleNegál(kulcs, fortélyId)}
              tulajdonságok={tulajdonságok}
              képzettségek={képzettségek}
              aktívStátuszok={aktívStátuszok}
              statuszDefs={statuszDefs}
              esemenyek={esemenyek}
              felszEH={csoport === 'fizikai' ? felszHátrány.ehSzint : 0}
              felszNemHarcol={csoport === 'fizikai' ? felszHátrány.nemHarcol : false}
              próbaEnyhítések={próbaEnyhítésekByKép[kulcs] || []}
              fortélyBónuszok={fortélyBónuszByKép?.[kulcs]}
              próba={próba}
              tulajdonságSorrend={tulajdonságSorrend}
            />
          );
        })}
      </>)}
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
