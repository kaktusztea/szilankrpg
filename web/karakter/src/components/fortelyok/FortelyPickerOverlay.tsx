import type { Kepzettseg, Fortely } from '../../engine/types';
import type { KepzettsegDef, FortelySummary } from '../../engine/data-loader';
import { tartomány } from '../../engine/utils';
import { EGYEDI_FORTELY_SENTINEL, MAX_AZONOS_FORTÉLY } from '../../ui-constants';
import { FortelyDetails } from '../FortelyDetails';
import { LenyithatóPicker, type LenyithatóTétel } from '../picker/LenyithatoPicker';
import { isFreeTextPicker, RUNTIME_PICKER_TYPES } from '../SpecPicker';
import { ingyenesFortélyDb } from './helpers';

interface Props {
  available: FortelySummary[];
  csoport: string;
  /** Taken fortélyok of the group. */
  slotok: Fortely[];
  tsz: number;
  fortélyok: Fortely[];
  fegyverNevek: string[];
  nyelvPontMaradt: number;
  képzettségek: Kepzettseg[];
  kepzettsegDefs: KepzettsegDef[];
  onAdd: (id: string) => void;
  onClose: () => void;
}

export function FortelyPickerOverlay({ available, csoport, slotok, tsz, fortélyok, fegyverNevek, nyelvPontMaradt, képzettségek, kepzettsegDefs, onAdd, onClose }: Props) {
  const tételek: LenyithatóTétel[] = available.map(d => {
    const jelzés = keretJelzés(d, csoport, slotok, tsz, fortélyok, nyelvPontMaradt);
    return {
      kulcs: d.id,
      név: <>
        {d.név} <span className="fort-picker-item-maxfok">({d.maxfok})</span>
        {jelzés && <span className="fort-picker-item-suffix">{jelzés}</span>}
      </>,
      mdFájl: d.md_fájl,
      tiltva: nemVehetőFel(d, fortélyok, fegyverNevek, nyelvPontMaradt),
      részletek: vanRészlete(d) ? () => <FortelyDetails def={d} képzettségek={képzettségek} kepzettsegDefs={kepzettsegDefs} /> : undefined,
    };
  });
  if (csoport === 'szabad') tételek.push({ kulcs: EGYEDI_FORTELY_SENTINEL, név: '⭐ Egyedi fortély' });

  return <LenyithatóPicker cím="+ Új fortély" tételek={tételek} onVálaszt={onAdd} onClose={onClose} />;
}

function vanRészlete(d: FortelySummary): boolean {
  return !!d.leírás || d.kiterjeszti_normál.length > 0 || d.kiterjeszti_erős.length > 0
    || d.fokok.some(f => f.fok >= 1 && f.hatás?.length > 0);
}

/** ●N = still N free ones in the quota, 🎁 = KP given back per grade. */
function keretJelzés(d: FortelySummary, csoport: string, slotok: Fortely[], tsz: number, fortélyok: Fortely[], nyelvPontMaradt: number): string {
  const vásárolt = (lista: Fortely[]) => lista.filter(f => !f.kiérdemelt).length;
  const ingyenes = (maradt: number) => (maradt > 0 ? `●${maradt}` : '');

  if (d.többszörös_típus === 'nyelv') return ingyenes(nyelvPontMaradt);
  if (csoport === 'szabad') return ingyenes(tsz - vásárolt(slotok));
  if (d.ingyenes_perszint > 0) return ingyenes(ingyenesFortélyDb(d, tsz) - vásárolt(fortélyok.filter(f => f.id === d.id)));
  if (d.kp_perfok < 0) return `🎁${tartomány(1, d.maxfok).map(fok => fok * Math.abs(d.kp_perfok)).join('-')}KP`;
  return '';
}

function nemVehetőFel(d: FortelySummary, fortélyok: Fortely[], fegyverNevek: string[], nyelvPontMaradt: number): boolean {
  const felvettek = fortélyok.filter(f => f.id === d.id);
  if (isFreeTextPicker(d, RUNTIME_PICKER_TYPES)) return felvettek.length >= MAX_AZONOS_FORTÉLY;
  if (d.többszörös_típus === 'fegyver') return fegyverNevek.every(név => felvettek.some(f => f.elem === név));
  if (d.többszörös_típus === 'nyelv') return nyelvPontMaradt <= 0;
  return false;
}
