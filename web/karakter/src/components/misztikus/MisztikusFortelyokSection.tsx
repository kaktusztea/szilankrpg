import { Ikon } from '../common/Ikon';
import { FortélyPöttyök } from '../common/FokPottyok';
import type { GameData, FortelySummary } from '../../engine/data-loader';
import type { Fortely, Kepzettseg } from '../../engine/types';
import { fortélyNév } from '../../engine/azonosito';
import { fortélyDef } from '../../engine/lookup';
import { MAX_AZONOS_FORTÉLY } from '../../ui-constants';
import { FortelyDetails } from '../FortelyDetails';
import { PluszGomb } from '../picker/ListaPicker';
import { isFreeTextPicker, RUNTIME_PICKER_TYPES } from '../SpecPicker';

interface Props {
  data: GameData;
  fortélyok: Fortely[];
  képzettségek: Kepzettseg[];
  gameMode: boolean;
  infoTarget: string | null;
  onInfoToggle: (key: string) => void;
  onFelvétel: (def: FortelySummary) => void;
  onFokChange: (globalIdx: number) => void;
  onDelete: (globalIdx: number) => void;
  onHint: (msg: string) => void;
}

/** Can one more of it be taken? `felvett`: the ones the character has. */
function felvehető(d: FortelySummary, felvett: Fortely[]): boolean {
  if (!d.többszörös_típus) return felvett.length === 0;
  if (isFreeTextPicker(d, RUNTIME_PICKER_TYPES)) return felvett.length < MAX_AZONOS_FORTÉLY;
  return d.többszörös_lista.some(elem => !felvett.some(f => f.elem === elem));
}

export function MisztikusFortélyokSection({ data, fortélyok, képzettségek, gameMode, infoTarget, onInfoToggle, onFelvétel, onFokChange, onDelete, onHint }: Props) {
  const defs = data.fortelySummaries.filter(d => d.csoport === 'misztikus');
  const felvettek = fortélyok
    .filter(f => defs.some(d => d.id === f.id))
    .sort((a, b) => fortélyNév(a, data).localeCompare(fortélyNév(b, data), 'hu'));
  const választható = defs.filter(d => felvehető(d, felvettek.filter(f => f.id === d.id)));

  if (gameMode && felvettek.length === 0) return null;

  return (
    <section className="miszt-section">
      <h3 className="miszt-section-title">
        Misztikus fortélyok
        {!gameMode && választható.length > 0 && (
          <span className="csoport-uj">
            <PluszGomb cím="Misztikus fortély" opciók={választható.map(d => ({ érték: d.id, név: d.név }))}
              onVálaszt={id => onFelvétel(defs.find(d => d.id === id)!)} />
          </span>
        )}
      </h3>
      {felvettek.map(f => {
        const idx = fortélyok.indexOf(f);
        const infoKey = `mf-${idx}`;
        return (
          <FortélySor key={infoKey} data={data} fortély={f} képzettségek={képzettségek} gameMode={gameMode} infoOpen={infoTarget === infoKey}
            onInfo={() => onInfoToggle(infoKey)} onFokChange={() => onFokChange(idx)} onDelete={() => onDelete(idx)} onHint={onHint} />
        );
      })}
    </section>
  );
}

function FortélySor({ data, fortély, képzettségek, gameMode, infoOpen, onInfo, onFokChange, onDelete, onHint }: {
  data: GameData;
  fortély: Fortely;
  képzettségek: Kepzettseg[];
  gameMode: boolean;
  infoOpen: boolean;
  onInfo: () => void;
  onFokChange: () => void;
  onDelete: () => void;
  onHint: (msg: string) => void;
}) {
  const def = fortélyDef(data, fortély.id);
  const maxfok = def?.maxfok ?? 1;
  const név = fortélyNév(fortély, data);

  function handleTap() {
    if (gameMode) onInfo();
    else if (maxfok > 1) onFokChange();
    else onHint('1 fok a maximum');
  }

  return (
    <div className="item-wrapper">
      <div className="item-row miszt-fort-row" onClick={handleTap}>
        <span className="item-nev miszt-fort-name">
          {fortély.elem ? `${név} - ${fortély.elem}` : név}{fortély.kiérdemelt && ' ⭐'}
        </span>
        {!gameMode && (
          <button className="item-delete" onClick={e => { e.stopPropagation(); onDelete(); }}><Ikon név="bezár" /></button>
        )}
        <FortélyPöttyök fok={fortély.fok} maxfok={maxfok} />
      </div>
      {gameMode && infoOpen && def && (
        <FortelyDetails def={def} fokDef={def.fokok.find(fd => fd.fok === fortély.fok)} képzettségek={képzettségek} kepzettsegDefs={data.kepzettsegDefs} />
      )}
    </div>
  );
}
