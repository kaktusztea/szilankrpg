import { useRef, useState } from 'react';

export type FegyverMező = 'mf' | 'idea' | 'anyag' | 'becenév' | 'törlés';
export type PáncélMező = 'struktúra' | 'fémalapanyag' | 'kidolgozottság' | 'méret' | 'idea' | 'végtagvédettség' | 'rongálódás' | 'merevvért';
export type PajzsMező = 'méret' | 'rongálás' | 'bénítás' | 'pajzshasználat';

/** The popups of the Harcértékek fül: which field of what is being set. */
export type HarcértékPopup =
  | { tárgy: 'fegyver'; idx: number; mező: FegyverMező }
  | { tárgy: 'páncél'; mező: PáncélMező }
  | { tárgy: 'pajzs'; mező: PajzsMező }
  | { tárgy: 'képzettség'; kulcs: string; mező: 'szint' | 'törlés' };

/**
 * One popup at a time. A popup opened from a card's edit menu goes back to that menu when it closes (after a selection AND
 * when dismissed); one opened directly (e.g. the MF dots) has no `vissza` and simply closes.
 */
export function usePopupState() {
  const [popup, setPopup] = useState<HarcértékPopup | null>(null);
  const menüVissza = useRef<(() => void) | undefined>(undefined);

  function nyit(új: HarcértékPopup, vissza?: () => void) {
    menüVissza.current = vissza;
    setPopup(új);
  }
  function zár() {
    setPopup(null);
    menüVissza.current?.();
    menüVissza.current = undefined;
  }
  return { popup, nyit, zár };
}
