import { Ikon } from '../common/Ikon';
import type { FortelySummary, GameData } from '../../engine/data-loader';
import type { Fortely, Kepzettseg } from '../../engine/types';
import { harcmodorNév, képzettségSzint } from '../../engine/azonosito';
import { fegyverHarcmodorElem, lookupFegyver, nyelvFortély } from '../../engine/lookup';
import type { FortelyCsoportProps } from './types';
import { FortelyRow } from './FortelyRow';
import { NewFortelySelect } from './NewFortelySelect';
import { calcNyelvPontKeret, calcNyelvTúllépés, isSlotIngyenes, nyelvPontHasznált } from './helpers';

export function FortelyCsoport({
  csoport, csoportLabel, csoportDefs, slotok, collapsed, gameMode, tsz, fortélyok, fegyverNevek,
  nyelvtanulásSzint, képzettségek, fajFortélyok, data,
  onToggleCollapse, onAddFortely, onToggleInfo, onFokChange, onRemove, onHint, infoTarget,
}: FortelyCsoportProps) {
  if (gameMode && slotok.length === 0) return null;

  const felvettIdk = new Set(slotok.map(f => f.id));
  const available = csoportDefs.filter(d => !!d.többszörös_típus || !felvettIdk.has(d.id));
  const nyelvPontKeret = calcNyelvPontKeret(nyelvtanulásSzint, data.konstansok.nyelv_pont);
  const { overSet: nyelvOverSet } = calcNyelvTúllépés(slotok, nyelvPontKeret, data);

  return (
    <div className="fort-csoport">
      <h3 className="csoport-label fort-csoport-label" onClick={onToggleCollapse}>
        {csoportLabel} <span className="dim">({slotok.length})</span>
        <span className="csoport-nyil"><Ikon név={collapsed || slotok.length === 0 ? 'jobbra' : 'lenyit'} /></span>
        {csoport === 'szabad' && !gameMode && <SzabadKeret maradt={tsz - slotok.filter(s => !s.kiérdemelt).length} />}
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
              nyelvPontMaradt={nyelvPontKeret - nyelvPontHasznált(fortélyok, data)}
              képzettségek={képzettségek}
              kepzettsegDefs={data.kepzettsegDefs}
              onAdd={onAddFortely}
            />
          </span>
        )}
      </h3>
      {!collapsed && slotok.map((slot, i) => {
        const globalIdx = fortélyok.indexOf(slot);
        const def = csoportDefs.find(d => d.id === slot.id);
        const isNyelv = nyelvFortély(data, slot.id);
        const isIngyenes = isSlotIngyenes(slot, csoport, slotok, tsz, def);
        const kiterjesztHiányos = nincsMitKiterjeszteni(slot, def, képzettségek);

        return (
          <FortelyRow
            key={`${csoport}-${i}`}
            slot={slot}
            def={def}
            isIngyenes={isIngyenes}
            gameMode={gameMode}
            // Nothing to extend: open in edit mode too, otherwise the explanation would only show in game mode.
            isOpen={infoTarget === globalIdx || (!gameMode && kiterjesztHiányos)}
            kiterjesztHiányos={kiterjesztHiányos}
            overLimit={isNyelv ? nyelvOverSet.has(slot) : !!def && def.ingyenes_perszint > 0 && !isIngyenes}
            nyelvPontKeret={isNyelv ? nyelvPontKeret : undefined}
            képzettségek={képzettségek}
            fortélyok={fortélyok}
            data={data}
            fajFortélyok={fajFortélyok}
            fegyverHarcmodorNév={fegyverHarcmodora(data, slot.elem)}
            onToggleInfo={() => onToggleInfo(globalIdx)}
            onFokChange={fok => onFokChange(globalIdx, fok)}
            onHint={onHint}
            onRemove={() => onRemove(globalIdx)}
          />
        );
      })}
    </div>
  );
}

/** Remaining free slots of the Szabad fortélyok (same quota as the ●N mark in the picker). */
function SzabadKeret({ maradt }: { maradt: number }) {
  return <span className="fort-csoport-ingyenes">{maradt > 0 ? `● ${maradt} ingyenes még` : 'ingyenes keret elköltve'}</span>;
}

/** The fortély extends képzettségek, but the character has none of them. */
function nincsMitKiterjeszteni(slot: Fortely, def: FortelySummary | undefined, képzettségek: Kepzettseg[]): boolean {
  const kiterjeszt = def ? [...def.kiterjeszti_normál, ...def.kiterjeszti_erős] : (slot.kiterjeszti ?? []);
  return kiterjeszt.length > 0 && kiterjeszt.every(kulcs => képzettségSzint(képzettségek, kulcs) < 1);
}

/** Harcmodor name of the weapon a Mesterfegyver is for (requirement check); undefined for any other elem. */
function fegyverHarcmodora(data: GameData, elem: string): string | undefined {
  const fegyver = elem ? lookupFegyver(data.fegyverek, elem) : undefined;
  const harcmodor = fegyver && fegyverHarcmodorElem(data, fegyver.kategória);
  return harcmodor ? harcmodorNév(harcmodor, data) : undefined;
}
