import { Ikon } from '../common/Ikon';
import type { FortelyCsoportProps } from './types';
import { harcmodorNév, képzettségSzint } from '../../engine/azonosito';
import { FortelyRow } from './FortelyRow';
import { NewFortelySelect } from './NewFortelySelect';
import { calcNyelvPontKeret, calcNyelvTúllépés, isSlotIngyenes } from './helpers';
import { lookupFegyver } from '../../engine/lookup';

export function FortelyCsoport({
  csoport, csoportLabel, csoportDefs, slotok, collapsed, gameMode, tsz,
  többszörösNevek, fortélyok, fegyverNevek,
  nyelvtanulásSzint, nyelvFokLabels, képzettségek, fajFortélyok, data,
  onToggleCollapse, onAddFortely, onToggleInfo, onFokChange, onRemove, onHint, infoTarget
}: FortelyCsoportProps) {
  if (gameMode && slotok.length === 0) return null;

  const usedNonMulti = new Set(slotok.filter(f => !f.elem).map(f => f.id));
  const available = csoportDefs.filter(d => !usedNonMulti.has(d.id) || többszörösNevek.has(d.id));

  const nyelvPontKeret = calcNyelvPontKeret(nyelvtanulásSzint, data.konstansok.nyelv_pont);
  const { overSet: nyelvOverSet } = calcNyelvTúllépés(slotok, nyelvPontKeret);

  // Szabad fortélyok: remaining free slots (same quota as the dropdown ●N indicator).
  const szabadMaradtIngyenes = Math.max(0, tsz - slotok.filter(s => !s.kiérdemelt).length);

  return (
    <div className="fort-csoport">
      <h3 className="csoport-label fort-csoport-label" onClick={onToggleCollapse}>
        {csoportLabel} <span className="dim">({slotok.length})</span>
        <span className="fort-csoport-arrow"><Ikon név={collapsed || slotok.length === 0 ? 'jobbra' : 'lenyit'} /></span>
        {csoport === 'szabad' && !gameMode && (
          <span className="fort-csoport-ingyenes">{szabadMaradtIngyenes > 0 ? `● ${szabadMaradtIngyenes} ingyenes még` : 'ingyenes keret elköltve'}</span>
        )}
        {/* Add button lives in the header row (no separate "+ Új fortély..." row per group).
            Misztikus: taken on the Misztikus tab (Felvett / Kiérdemelt choice, restrictions). */}
        {!gameMode && csoport !== 'misztikus' && available.length > 0 && (
          // stopPropagation: the picker is a portal, its clicks would otherwise bubble to the header (collapse toggle)
          <span className="csoport-uj" onClick={e => e.stopPropagation()}>
          <NewFortelySelect
            available={available}
            csoport={csoport}
            slotok={slotok}
            tsz={tsz}
            fortélyok={fortélyok}
            fegyverNevek={fegyverNevek}
            nyelvPontKeret={nyelvPontKeret}
            képzettségek={képzettségek}
            kepzettsegDefs={data.kepzettsegDefs}
            onAdd={onAddFortely}
          />
          </span>
        )}
      </h3>
      {!collapsed && (<>
        {slotok.map((slot, i) => {
          const globalIdx = fortélyok.indexOf(slot);
          const def = csoportDefs.find(d => d.id === slot.id);
          const isOpen = infoTarget === `${globalIdx}`;
          const isIngyenes = isSlotIngyenes(slot, csoport, slotok, tsz, def);

          // Fortély extends skills, but none of those skills is taken yet → warning:
          // red name (like skills with unmet requirement) + keep the info accordion
          // open in edit mode (otherwise the extension info is game-mode only).
          const kiterjeszt = def ? [...def.kiterjeszti_normál, ...def.kiterjeszti_erős] : (slot.kiterjeszti ?? []);
          const kiterjesztHiányos = kiterjeszt.length > 0
            && !kiterjeszt.some(kn => képzettségSzint(képzettségek, kn) >= 1);

          const fegyverHarcmodorNév = slot.elem ? (() => {
            const fd = lookupFegyver(data.fegyverek, slot.elem);
            const elem = fd ? data.konstansok.fegyver_kategória_harcmodor[fd.kategória] : undefined;
            return elem ? harcmodorNév(elem, data) : undefined;
          })() : undefined;

          return (
            <FortelyRow
              key={`${csoport}-${i}`}
              slot={slot}
              def={def}
              globalIdx={globalIdx}
              isIngyenes={isIngyenes}
              gameMode={gameMode}
              isOpen={isOpen || (!gameMode && kiterjesztHiányos)}
              kiterjesztHiányos={kiterjesztHiányos}
              overLimit={slot.id === 'nyelvismeret' ? nyelvOverSet.has(slot) : !!def && def.ingyenes_perszint > 0 && !isIngyenes}
              nyelvPontKeret={slot.id === 'nyelvismeret' ? nyelvPontKeret : undefined}
              nyelvFokLabels={nyelvFokLabels}
              képzettségek={képzettségek}
              fortélyok={fortélyok}
              data={data}
              fajFortélyok={fajFortélyok}
              fegyverHarcmodorNév={fegyverHarcmodorNév}
              onToggleInfo={() => onToggleInfo(globalIdx)}
              onFokChange={fok => onFokChange(globalIdx, fok)}
              onHint={onHint}
              onRemove={() => onRemove(globalIdx)}
            />
          );
        })}
      </>)}
    </div>
  );
}
