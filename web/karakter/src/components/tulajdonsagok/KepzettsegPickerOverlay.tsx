import type { KepzettsegDef, KiterjesztesEntry } from '../../engine/data-loader';
import { KepzettsegDetails } from '../KepzettsegDetails';
import { LenyithatóPicker } from '../picker/LenyithatoPicker';
import { bontOpció, type KépzettségOpció } from './helpers';

interface Props {
  available: KépzettségOpció[];
  kepzettsegDefs: KepzettsegDef[];
  kiterjesztesek: Record<string, KiterjesztesEntry[]>;
  onAdd: (value: string) => void;
  onClose: () => void;
}

export function KepzettsegPickerOverlay({ available, kepzettsegDefs, kiterjesztesek, onAdd, onClose }: Props) {
  const tételek = available.map(opció => {
    const def = kepzettsegDefs.find(d => d.id === bontOpció(opció.value).id);
    return {
      kulcs: opció.value,
      név: opció.label,
      mdFájl: def?.md_fájl,
      részletek: def && (() => <KepzettsegDetails def={def} kit={kiterjesztesek[def.id] || []} />),
    };
  });
  return <LenyithatóPicker cím="+ Új képzettség" tételek={tételek} onVálaszt={onAdd} onClose={onClose} />;
}
