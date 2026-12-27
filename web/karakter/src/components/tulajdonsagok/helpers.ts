import type { KepzettsegDef } from '../../engine/data-loader';
import type { KepzettsegSlot } from './types';
import { bontKépzKulcs, képzettségNév, isHarcmodorId, HARCMODOR_ID, TÁVOLSÁGI_HARCMODOR_ID, TRADÍCIÓ_ID } from '../../engine/azonosito';

/** Option of the "+ Új képzettség" picker. `value`: the képzettség key (`<id>`, `<id>/<elem>`), or one of the two special forms below. */
export interface KépzettségOpció { label: string; value: string }

/** Free-text element: it has to be typed in first. */
const ALNÉV_ELŐTAG = '__prompt:';
const TRADÍCIÓ_OPCIÓ = '__tradicio';

/** The képzettség an option stands for. */
export function bontOpció(value: string): { id: string; alnévKell: boolean } {
  if (value === TRADÍCIÓ_OPCIÓ) return { id: TRADÍCIÓ_ID, alnévKell: false };
  if (value.startsWith(ALNÉV_ELŐTAG)) return { id: value.slice(ALNÉV_ELŐTAG.length), alnévKell: true };
  return { id: value.split('/')[0], alnévKell: false };
}

/** What can still be taken of one képzettség: itself, or its elements that are not taken yet. */
function felvehetőOpciók(d: KepzettsegDef, usedKeys: string[]): KépzettségOpció[] {
  if (d.id === TRADÍCIÓ_ID) {
    const vanMár = usedKeys.some(k => k.startsWith(`${TRADÍCIÓ_ID}/`));
    return vanMár ? [] : [{ label: d.név, value: TRADÍCIÓ_OPCIÓ }];
  }
  if (d.többszörös[0] === '*') return [{ label: `${d.név} (új)`, value: `${ALNÉV_ELŐTAG}${d.id}` }];

  const opciók = d.többszörös.length > 0
    // A harcmodor element is written in lower case (konstansok.harcmodorok).
    ? d.többszörös.map(elem => ({ label: `${d.név}: ${elem}`, value: `${d.id}/${isHarcmodorId(d.id) ? elem.toLowerCase() : elem}` }))
    : [{ label: d.név, value: d.id }];
  return opciók.filter(o => !usedKeys.includes(o.value));
}

/** Csoport felvehető képzettségei (többszörös kibontva), a Tradíció legelöl. */
export function getAvailableNames(csoport: string, usedKeys: string[], defsByGroup: Map<string, KepzettsegDef[]>): KépzettségOpció[] {
  const opciók = (defsByGroup.get(csoport) || []).flatMap(d => felvehetőOpciók(d, usedKeys));
  const tradíció = (o: KépzettségOpció) => o.value === TRADÍCIÓ_OPCIÓ;
  return [...opciók.filter(tradíció), ...opciók.filter(o => !tradíció(o))];
}

/** Adott csoportba tartozó felvett képzettség slot-ok (a def csoportja szerint). */
export function getKepzettsegekForCsoport(
  csoport: string,
  képzettségek: KepzettsegSlot[],
  defsByGroup: Map<string, KepzettsegDef[]>
): KepzettsegSlot[] {
  const idk = new Set((defsByGroup.get(csoport) || []).map(d => d.id));
  return képzettségek.filter(k => idk.has(k.id));
}

/** Kinds of képzettség listed before the others, in this order. */
const ELŐRE: ((id: string) => boolean)[] = [
  id => id === TRADÍCIÓ_ID,
  id => id.startsWith('arkánum_'),
  id => id === HARCMODOR_ID,
  id => id === TÁVOLSÁGI_HARCMODOR_ID,
];

/**
 * Képzettség slot-ok rendezése csoporton belül: Tradíció, Arkánumok, közelharci, távolsági harcmodorok,
 * majd név szerint.
 */
export function sortKepzettsegSlotok(slotok: KepzettsegSlot[], kepzettsegDefs: KepzettsegDef[] = []): KepzettsegSlot[] {
  function rang(k: KepzettsegSlot): number {
    const hely = ELŐRE.findIndex(ilyen => ilyen(k.id));
    return hely >= 0 ? hely : ELŐRE.length;
  }
  const név = (k: KepzettsegSlot) => képzettségNév(k, { kepzettsegDefs });
  return slotok.slice().sort((a, b) => (rang(a) - rang(b)) || név(a).localeCompare(név(b), 'hu'));
}

/**
 * defsByGroup Map-et épít a KepzettsegDef listából.
 */
export function buildDefsByGroup(kepzettsegDefs: KepzettsegDef[]): Map<string, KepzettsegDef[]> {
  const map = new Map<string, KepzettsegDef[]>();
  for (const d of kepzettsegDefs) {
    const arr = map.get(d.csoport) || [];
    arr.push(d);
    map.set(d.csoport, arr);
  }
  return map;
}

/** A new element of a többszörös képzettség goes after its siblings, anything else to the end. */
export function képzettségBeszúrva(képzettségek: KepzettsegSlot[], kulcs: string, szint: number): KepzettsegSlot[] {
  const új = { ...bontKépzKulcs(kulcs), szint };
  const utolsóTestvér = képzettségek.map(k => k.id).lastIndexOf(új.id);
  const hely = utolsóTestvér >= 0 ? utolsóTestvér + 1 : képzettségek.length;
  return [...képzettségek.slice(0, hely), új, ...képzettségek.slice(hely)];
}
