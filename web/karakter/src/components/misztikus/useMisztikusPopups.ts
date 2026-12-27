import { useState } from 'react';
import type { FortelySummary } from '../../engine/data-loader';
import type { Fortely } from '../../engine/types';
import { bontKépzKulcs, képzKulcs, TRADÍCIÓ_ID } from '../../engine/azonosito';
import { felvételLépések } from '../common/FortelyFelvetel';
import type { MisztikusPopup, MisztikusScreenProps } from './types';

/** Popup state of the tab, together with the changes its popups make. */
export function useMisztikusPopups({ setKépzettségek, setFortélyok }: Pick<MisztikusScreenProps, 'setKépzettségek' | 'setFortélyok'>) {
  const [popup, setPopup] = useState<MisztikusPopup | null>(null);
  const zár = () => setPopup(null);

  /** Added at level 1 right away, then its level can be chosen. */
  function képzettségFelvétele(kulcs: string) {
    setKépzettségek(prev => [...prev, { ...bontKépzKulcs(kulcs), szint: 1 }]);
    setPopup({ fajta: 'szint', kulcs });
  }

  function képzettségTörlése(kulcs: string) {
    setKépzettségek(prev => prev.filter(k => képzKulcs(k) !== kulcs));
    zár();
  }

  /** Level 0 = not taken; the misztérium of the character's faj is listed even then, so it may have to be added here. */
  function szintVálasztva(kulcs: string, szint: number) {
    if (szint === 0) { képzettségTörlése(kulcs); return; }
    setKépzettségek(prev => (
      prev.some(k => képzKulcs(k) === kulcs)
        ? prev.map(k => (képzKulcs(k) === kulcs ? { ...k, szint } : k))
        : [...prev, { ...bontKépzKulcs(kulcs), szint }]
    ));
    zár();
  }

  function tradícióVálasztva(tradíció: string, altípus?: string) {
    képzettségFelvétele(`${TRADÍCIÓ_ID}/${altípus ? `${tradíció} (${altípus})` : tradíció}`);
  }

  function fortélyFelvétele(def: FortelySummary) {
    if (felvételLépések(def).length > 0) setPopup({ fajta: 'fortélyFelvétel', def });
    else fortélyHozzáadva({ id: def.id, fok: 1, elem: '' });
  }

  function fortélyHozzáadva(fortély: Fortely) {
    setFortélyok(prev => [...prev, fortély]);
    zár();
  }

  function fokVálasztva(idx: number, fok: number) {
    setFortélyok(prev => prev.map((f, i) => (i === idx ? { ...f, fok } : f)));
    zár();
  }

  function fortélyTörlése(idx: number) {
    setFortélyok(prev => prev.filter((_, i) => i !== idx));
    zár();
  }

  return {
    popup, setPopup, zár,
    képzettségFelvétele, képzettségTörlése, szintVálasztva, tradícióVálasztva,
    fortélyFelvétele, fortélyHozzáadva, fokVálasztva, fortélyTörlése,
  };
}

export type MisztikusActions = ReturnType<typeof useMisztikusPopups>;
