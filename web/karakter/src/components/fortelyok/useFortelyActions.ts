import { useState } from 'react';
import type { FortelySummary, GameData } from '../../engine/data-loader';
import type { Fortely, Karakter } from '../../engine/types';
import type { FortélyJelölt } from './types';
import { EGYEDI_FORTELY_SENTINEL } from '../../ui-constants';
import { EGYEDI_FORTÉLY_ID } from '../../engine/azonosito';
import { fortélyDef } from '../../engine/lookup';
import { fegyverPótolva } from './helpers';

/** The open popup of the Fortélyok tab; the first four are the steps of taking a new fortély. */
export type FortélyPopup =
  | { fajta: 'elem'; def: FortelySummary }
  | { fajta: 'egyedi' }
  | { fajta: 'kiérdemelt'; jelölt: FortélyJelölt }
  | { fajta: 'fok'; jelölt: FortélyJelölt }
  | { fajta: 'törlés'; idx: number };

interface Opts {
  data: GameData;
  setFortélyok: React.Dispatch<React.SetStateAction<Fortely[]>>;
  setKarakter: React.Dispatch<React.SetStateAction<Karakter | null>>;
}

/** Taking, changing and deleting fortélyok. Nothing is added before the last step: cancelling leaves no undo entry. */
export function useFortelyActions({ data, setFortélyok, setKarakter }: Opts) {
  const [popup, setPopup] = useState<FortélyPopup | null>(null);

  const setFok = (idx: number, fok: number) => setFortélyok(prev => prev.map((f, i) => (i === idx ? { ...f, fok } : f)));
  const hozzáad = (f: Fortely) => setFortélyok(prev => [...prev, f]);

  /** Everything but the grade is known. */
  function fokKérése(jelölt: FortélyJelölt) {
    if ((fortélyDef(data, jelölt.id)?.maxfok ?? 1) > 1) {
      setPopup({ fajta: 'fok', jelölt });
    } else {
      hozzáad({ ...jelölt, fok: 1 });
      setPopup(null);
    }
  }

  function felvétel(id: string) {
    const def = fortélyDef(data, id);
    if (id === EGYEDI_FORTELY_SENTINEL) setPopup({ fajta: 'egyedi' });
    else if (def?.többszörös_típus) setPopup({ fajta: 'elem', def });
    else if (def?.csoport === 'szabad' && def.kiérdemelhető) setPopup({ fajta: 'kiérdemelt', jelölt: { id, elem: '' } });
    else fokKérése({ id, elem: '' });
  }

  function elemVálasztva(def: FortelySummary, elem: string) {
    const jelölt = { id: def.id, elem };
    if (def.kiérdemelhető) setPopup({ fajta: 'kiérdemelt', jelölt });
    else fokKérése(jelölt);
  }

  function egyediMegadva(név: string, kiterjeszti: string[]) {
    const jelölt: FortélyJelölt = { id: EGYEDI_FORTÉLY_ID, elem: név };
    if (kiterjeszti.length > 0) jelölt.kiterjeszti = kiterjeszti;
    setPopup({ fajta: 'kiérdemelt', jelölt });
  }

  function kiérdemeltVálasztva(jelölt: FortélyJelölt, kiérdemelt: boolean) {
    hozzáad(kiérdemelt ? { ...jelölt, fok: 1, kiérdemelt } : { ...jelölt, fok: 1 });
    setPopup(null);
  }

  function fokVálasztva(jelölt: FortélyJelölt, fok: number) {
    hozzáad({ ...jelölt, fok });
    // Mesterfegyver for a weapon the character does not have yet: the weapon comes with it.
    if (fortélyDef(data, jelölt.id)?.többszörös_típus === 'fegyver') {
      setKarakter(prev => prev && fegyverPótolva(prev, jelölt.elem, data));
    }
    setPopup(null);
  }

  function töröl(idx: number) {
    setFortélyok(prev => prev.filter((_, i) => i !== idx));
    setPopup(null);
  }

  return { popup, setPopup, setFok, felvétel, elemVálasztva, egyediMegadva, kiérdemeltVálasztva, fokVálasztva, töröl };
}
