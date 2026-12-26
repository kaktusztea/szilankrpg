import { useEffect } from 'react';
import type { Karakter } from '../engine/types';

/**
 * Ha egy épp AKTÍV fegyvert „Felszerelésben: nem"-re állítanak (nincs a karakternél), a Harc fül
 * essen vissza Puszta kézre: a hivatkozó session-index(ek) reset (-1), kétkezes/fogás alaphelyzet.
 * Hasonlóan: ha a pajzsot „nincs"-re állítják (kizárt_auto) vagy törlik, és épp `fegyver_pajzs` fogás aktív,
 * váltson `egyfegyveres`-re. (A `removeFegyver` session-takarítás mintájára - useKarakterMutators.ts.)
 */
export function useFegyverInvalidation(
  karakter: Karakter | null,
  setKarakter: React.Dispatch<React.SetStateAction<Karakter | null>>,
) {
  useEffect(() => {
    if (!karakter) return;
    const s = karakter.session;
    const kizárt = (idx: number) => idx >= 0 && karakter.fegyverek[idx]?.felszerelésben === false;

    const jobbKizárt = kizárt(s.aktív_fegyver_index);
    const balKizárt = kizárt(s.aktív_fegyver_bal_index);
    if (!jobbKizárt && !balKizárt) return;

    setKarakter(prev => {
      if (!prev) return prev;
      const ps = prev.session;
      const next = { ...ps };
      if (kizárt(ps.aktív_fegyver_index)) {
        // Jobb kéz kiesett → Puszta kéz, egyfegyveres alaphelyzet.
        next.aktív_fegyver_index = -1;
        next.aktív_fegyver_bal_index = -1;
        next.kétkezes_harc = false;
        next.fegyverfogás = 'egyfegyveres';
      } else if (kizárt(ps.aktív_fegyver_bal_index)) {
        // Csak a bal kéz esett ki → bal reset, egyfegyveres.
        next.aktív_fegyver_bal_index = -1;
        next.kétkezes_harc = false;
        next.fegyverfogás = 'egyfegyveres';
      }
      return { ...prev, session: next };
    });
  }, [karakter?.fegyverek, setKarakter]); // eslint-disable-line react-hooks/exhaustive-deps -- only on weapon-list change; full karakter dep would re-run on every edit

  // Pajzs „nincs"-re állítva (kizárt_auto) vagy törölve + fegyver_pajzs fogás aktív → egyfegyveres.
  useEffect(() => {
    if (!karakter) return;
    const pajzsKizárt = !karakter.pajzs?.méret || (karakter.felszerelés?.kizárt_auto?.includes('pajzs') ?? false);
    if (!pajzsKizárt || karakter.session.fegyverfogás !== 'fegyver_pajzs') return;
    setKarakter(prev => {
      if (!prev) return prev;
      return { ...prev, session: { ...prev.session, fegyverfogás: 'egyfegyveres', aktív_pajzs: false, aktív_fegyver_bal_index: -1 } };
    });
  }, [karakter?.pajzs?.méret, karakter?.felszerelés?.kizárt_auto, karakter?.session.fegyverfogás, setKarakter]); // eslint-disable-line react-hooks/exhaustive-deps -- only on shield-exclusion / grip change

  // Páncél-struktúra „- nincs -" (páncél.alap üres) + Páncél viselve → kikapcsol (az SFÉ / MGT így 0, a chip letiltva).
  useEffect(() => {
    if (!karakter || karakter.páncél.alap || !karakter.session.aktív_páncél) return;
    setKarakter(prev => (prev ? { ...prev, session: { ...prev.session, aktív_páncél: false } } : prev));
  }, [karakter?.páncél.alap, karakter?.session.aktív_páncél, setKarakter]); // eslint-disable-line react-hooks/exhaustive-deps -- only on armour-structure / worn change
}
