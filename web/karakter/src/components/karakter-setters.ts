import type { Karakter, Fortely, PushUndo } from '../engine/types';
import { képzettségSzint } from '../engine/azonosito';
import type { GameData } from '../engine/data-loader';
import { njkLimitBlocked } from '../hooks/njk-slots';
import { MAX_NJK_DB } from '../ui-constants';
import { nyelvFortély } from '../engine/lookup';

/** Generikus undo-aware field setter gyár. */
export function makeFieldSetter(
  karakter: Karakter,
  pushUndo: PushUndo,
  setKarakter: React.Dispatch<React.SetStateAction<Karakter | null>>,
) {
  return function setField<K extends keyof Karakter>(
    field: K,
    undoLabel: (prev: Karakter[K], next: Karakter[K]) => string,
  ) {
    return (val: Karakter[K]) => {
      // pushUndo must run OUTSIDE the setKarakter updater - StrictMode invokes
      // updaters twice in dev, which would push the undo entry twice.
      pushUndo(undoLabel(karakter[field], val), [{ field: field as string, prev: karakter[field] }], val);
      setKarakter(prev => prev ? { ...prev, [field]: val } : prev);
    };
  };
}

/** Anyanyelv setter factory: the native and the common language are free (kiérdemelt) Nyelvismeret entries. */
export function makeAnyanyelvSetter(
  setKarakter: React.Dispatch<React.SetStateAction<Karakter | null>>,
  data: GameData,
) {
  const { közös_nyelv: közösNyelv } = data.konstansok;
  const ingyenesNyelv = (elem: string): Fortely[] =>
    data.fortelySummaries.filter(d => d.többszörös_típus === 'nyelv').map(d => ({ id: d.id, fok: 1, elem, kiérdemelt: true }));
  return (v: string) => setKarakter(prev => {
    if (!prev) return prev;
    const filtered = prev.fortélyok.filter(f => !(nyelvFortély(data, f.id) && f.kiérdemelt));
    const ingyenesek = [...ingyenesNyelv(közösNyelv), ...(v && v !== közösNyelv ? ingyenesNyelv(v) : [])];
    return { ...prev, anyanyelv: v, fortélyok: [...ingyenesek, ...filtered] };
  });
}

/** Fortélyok screen props builder. */
export function buildFortelyokProps(karakter: Karakter, data: GameData) {
  const fegyverNevek = [...new Set(data.fegyverek.map(f => f.név))];
  const nyelvtanulásSzint = képzettségSzint(karakter.képzettségek, 'nyelvtanulás');
  return { fegyverNevek, nyelvtanulásSzint };
}

/**
 * JK/NJK setter: JK → NJK váltás csak a tárolt NJK limitig engedett,
 * felette toast figyelmeztetés (a chip inline kontroll, ezért nem modális).
 */
export function makeJkSetter(
  karakter: Karakter,
  setField: ReturnType<typeof makeFieldSetter>,
  onToast: (msg: string, type: 'success' | 'error') => void,
) {
  return (v: boolean) => {
    // v === false → NJK lesz; a saját slotját nem számoljuk kétszer (uid átadva)
    if (njkLimitBlocked(v, karakter.uid)) {
      onToast(`Maximum ${MAX_NJK_DB} NJK tárolható`, 'error');
      return;
    }
    setField('jk', (_, n) => `Típus: ${n ? 'JK' : 'NJK'}`)(v);
  };
}

/** Faj setter (nested hátterek.faj). */
export function makeFajSetter(
  karakter: Karakter,
  pushUndo: PushUndo,
  setKarakter: React.Dispatch<React.SetStateAction<Karakter | null>>,
) {
  return (v: string) => {
    // pushUndo outside the updater (StrictMode double-invokes updaters in dev).
    const nextHátterek = { ...karakter.hátterek, faj: v };
    pushUndo(`Faj: ${v}`, [{ field: 'hátterek', prev: karakter.hátterek }], nextHátterek);
    setKarakter(prev => prev ? { ...prev, hátterek: { ...prev.hátterek, faj: v } } : prev);
  };
}
