import { fegyverFelvéve } from '../../engine/fegyver-id';
import { useState } from 'react';
import type { FortelySummary } from '../../engine/data-loader';
import type { GameData } from '../../engine/data-loader';
import type { Fortely, Karakter } from '../../engine/types';
import type { SzabadTypePicker } from './types';
import { EGYEDI_FORTELY_SENTINEL } from '../../ui-constants';
import { EGYEDI_FORTÉLY_ID } from '../../engine/azonosito';
import { fortélyDef } from '../../engine/lookup';

interface Opts {
  data: GameData;
  fortélyok: Fortely[];
  setFortélyok: React.Dispatch<React.SetStateAction<Fortely[]>>;
  karakter: Karakter;
  setKarakter: React.Dispatch<React.SetStateAction<Karakter | null>>;
}

export function useFortelyActions({ data, setFortélyok, karakter, setKarakter }: Opts) {
  const [pendingFort, setPendingFort] = useState<Fortely | null>(null);
  const [multiPickerDef, setMultiPickerDef] = useState<FortelySummary | null>(null);
  const [szabadTypePicker, setSzabadTypePicker] = useState<SzabadTypePicker | null>(null);
  const [egyediPicker, setEgyediPicker] = useState(false);

  function setFok(idx: number, fok: number) {
    setFortélyok(prev => prev.map((f, i) => i === idx ? { ...f, fok } : f));
  }

  function addFortely(id: string) {
    if (id === EGYEDI_FORTELY_SENTINEL) {
      setEgyediPicker(true);
      return;
    }
    const def = fortélyDef(data, id);
    if (def && def.csoport === 'szabad') {
      if (def.többszörös_típus) { setMultiPickerDef(def); return; }
      // Felvett / Kiérdemelt choice only for kiérdemelhető (yaml); otherwise added directly (szabad maxfok = 1)
      if (def.kiérdemelhető) { setSzabadTypePicker({ id, elem: '' }); return; }
    }
    if (def && def.többszörös_típus) { setMultiPickerDef(def); return; }
    // maxfok > 1: defer the insert until the user picks a fok (cancel = no add, no undo)
    if (def && def.maxfok > 1) {
      setPendingFort({ id, fok: 0, elem: '' });
      return;
    }
    setFortélyok(prev => [...prev, { id, fok: 1, elem: '' }]);
  }

  function confirmEgyedi(név: string, kiterjeszti: string[]) {
    setEgyediPicker(false);
    setSzabadTypePicker({ id: EGYEDI_FORTÉLY_ID, elem: név, kiterjeszti: kiterjeszti.length > 0 ? kiterjeszti : undefined });
  }

  function addMultiInstance(subName: string) {
    if (!multiPickerDef) return;
    if (multiPickerDef.kiérdemelhető) {
      setSzabadTypePicker({ id: multiPickerDef.id, elem: subName });
      setMultiPickerDef(null);
      return;
    }
    // maxfok > 1: defer the insert until the user picks a fok (cancel = no add, no undo)
    if (multiPickerDef.maxfok > 1) {
      setPendingFort({ id: multiPickerDef.id, fok: 0, elem: subName });
      setMultiPickerDef(null);
      return;
    }
    setFortélyok(prev => [...prev, { id: multiPickerDef.id, fok: 1, elem: subName }]);
    setMultiPickerDef(null);
  }

  function confirmSzabad(kiérdemelt: boolean) {
    if (!szabadTypePicker) return;
    const p = szabadTypePicker;
    setFortélyok(prev => [...prev, {
      id: p.id, fok: 1, elem: p.elem,
      ...(kiérdemelt ? { kiérdemelt: true } : {}),
      ...(p.kiterjeszti ? { kiterjeszti: p.kiterjeszti } : {}),
    }]);
    setSzabadTypePicker(null);
  }

  function confirmFok(fok: number) {
    if (!pendingFort) return;
    setFortélyok(prev => [...prev, { ...pendingFort, fok }]);
    // Auto-add weapon to karakter.fegyverek if this is a weapon-type fortély (Mesterfegyver)
    if (fortélyDef(data, pendingFort.id)?.többszörös_típus === 'fegyver' && pendingFort.elem) {
      ensureFegyverOnKarakter(pendingFort.elem);
    }
    setPendingFort(null);
  }

  /** If the weapon is not yet in karakter.fegyverek, add it automatically. */
  function ensureFegyverOnKarakter(fegyverNév: string) {
    const already = karakter.fegyverek.some(f => f.alap.toLowerCase() === fegyverNév.toLowerCase());
    if (already) return;
    const defaultAnyag = (data.konstansok.fegyver_anyagok as string[])[0] ?? '';
    setKarakter(prev => {
      if (!prev) return prev;
      if (prev.fegyverek.some(f => f.alap.toLowerCase() === fegyverNév.toLowerCase())) return prev;
      return fegyverFelvéve(prev, { alap: fegyverNév, név: '', anyag: defaultAnyag, idea: 0 });
    });
  }

  return {
    pendingFort, multiPickerDef, szabadTypePicker, egyediPicker,
    setPendingFort, setMultiPickerDef, setSzabadTypePicker, setEgyediPicker,
    setFok, addFortely, addMultiInstance, confirmSzabad, confirmEgyedi, confirmFok,
    pendingSlot: pendingFort,
  };
}
