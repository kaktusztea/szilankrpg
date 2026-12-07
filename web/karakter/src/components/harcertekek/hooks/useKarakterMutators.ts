import { useCallback } from 'react';
import type { GameData } from '../../../engine/data-loader';
import type { Karakter, FegyverPeldany, PajzsPeldany, PancelPeldany } from '../../../engine/types';
import { lookupFegyver } from '../../../engine/lookup';
import { pajzsBénítás } from '../../../engine/harc/pancel-calc';

type SetKarakter = React.Dispatch<React.SetStateAction<Karakter | null>>;

export function useKarakterMutators(data: GameData, setKarakter: SetKarakter) {
  const updateFegyver = useCallback((idx: number, patch: Partial<FegyverPeldany>) => {
    setKarakter(prev => {
      if (!prev) return prev;
      return { ...prev, fegyverek: prev.fegyverek.map((f, i) => i === idx ? { ...f, ...patch } : f) };
    });
  }, [setKarakter]);

  const removeFegyver = useCallback((idx: number) => {
    setKarakter(prev => {
      if (!prev) return prev;
      const removed = prev.fegyverek[idx];
      const fegyverek = prev.fegyverek.filter((_, i) => i !== idx);
      const fDef = lookupFegyver(data.fegyverek, removed.alap);
      const displayName = fDef?.név || removed.alap;
      const fortélyok = prev.fortélyok.filter(f => !(f.id === 'mesterfegyver' && (f.elem === displayName || f.elem === removed.alap)));
      const session = { ...prev.session };
      if (session.aktív_fegyver_index >= fegyverek.length) { session.aktív_fegyver_index = 0; session.kétkezes_harc = false; }
      if (session.aktív_fegyver_bal_index >= fegyverek.length) { session.aktív_fegyver_bal_index = -1; session.kétkezes_harc = false; }
      if (session.aktív_fegyver_index === session.aktív_fegyver_bal_index) { session.aktív_fegyver_bal_index = -1; session.kétkezes_harc = false; }
      return { ...prev, fegyverek, fortélyok, session };
    });
  }, [data, setKarakter]);

  const updatePancel = useCallback((patch: Partial<PancelPeldany>) => {
    setKarakter(prev => prev ? { ...prev, páncél: { ...prev.páncél, ...patch } } : prev);
  }, [setKarakter]);

  const updatePajzs = useCallback((patch: Partial<PajzsPeldany>) => {
    setKarakter(prev => prev ? { ...prev, pajzs: { ...prev.pajzs, ...patch } } : prev);
  }, [setKarakter]);

  /** Pajzsbénító (md/068_01_03): the stuck weapon's extra id ('' = kihúzva); swaps its Blokkolt helyzet too. */
  const setPajzsBénítás = useCallback((extraId: string) => {
    setKarakter(prev => {
      if (!prev) return prev;
      const régi = pajzsBénítás(data, prev.session.pajzs_bénítás)?.helyzet;
      const új = pajzsBénítás(data, extraId)?.helyzet;
      const helyzetek = prev.session.aktív_helyzetek.filter(h => h !== régi);
      return { ...prev, session: { ...prev.session, pajzs_bénítás: extraId || undefined, aktív_helyzetek: új && !helyzetek.includes(új) ? [...helyzetek, új] : helyzetek } };
    });
  }, [data, setKarakter]);

  const setMfFok = useCallback((fegyverAlap: string, fok: number) => {
    const fDef = lookupFegyver(data.fegyverek, fegyverAlap);
    const displayName = fDef?.név || fegyverAlap;
    setKarakter(prev => {
      if (!prev) return prev;
      let fortélyok = prev.fortélyok.filter(f => !(f.id === 'mesterfegyver' && (f.elem === displayName || f.elem === fegyverAlap)));
      if (fok > 0) fortélyok = [{ id: 'mesterfegyver', fok, elem: displayName }, ...fortélyok];
      return { ...prev, fortélyok };
    });
  }, [data, setKarakter]);

  const setPajzsFok = useCallback((fok: number) => {
    setKarakter(prev => {
      if (!prev) return prev;
      let fortélyok = prev.fortélyok.filter(f => f.id !== 'pajzshasználat');
      if (fok > 0) fortélyok = [{ id: 'pajzshasználat', fok, elem: '' }, ...fortélyok];
      return { ...prev, fortélyok };
    });
  }, [setKarakter]);

  const setMerevvertFok = useCallback((fok: number) => {
    setKarakter(prev => {
      if (!prev) return prev;
      let fortélyok = prev.fortélyok.filter(f => f.id !== 'merevvértviselet');
      if (fok > 0) fortélyok = [{ id: 'merevvértviselet', fok, elem: '' }, ...fortélyok];
      return { ...prev, fortélyok };
    });
  }, [setKarakter]);

  return { updateFegyver, removeFegyver, updatePancel, updatePajzs, setPajzsBénítás, setMfFok, setPajzsFok, setMerevvertFok };
}
