import { useEffect } from 'react';
import type { Karakter } from '../engine/types';
import { EGYFEGYVERES, kézSzinkron } from '../engine/taktika/helyzet-helpers';

/**
 * Ha egy épp AKTÍV fegyvert „Felszerelésben: nem"-re állítanak (nincs a karakternél), a Harc fül
 * essen vissza Puszta kézre / üres bal kézre, egyfegyveres fogással (`kézSzinkron`).
 * Hasonlóan: ha a pajzsot „nincs"-re állítják (`hely`) vagy törlik, és épp `fegyver_pajzs` fogás aktív,
 * váltson `egyfegyveres`-re.
 */
export function useFegyverInvalidation(
  karakter: Karakter | null,
  setKarakter: React.Dispatch<React.SetStateAction<Karakter | null>>,
) {
  useEffect(() => {
    if (!karakter) return;
    if (kézSzinkron(karakter) === karakter.session) return;
    setKarakter(prev => (prev ? { ...prev, session: kézSzinkron(prev) } : prev));
  }, [karakter?.fegyverek, setKarakter]); // eslint-disable-line react-hooks/exhaustive-deps -- only on weapon-list change; full karakter dep would re-run on every edit

  // Pajzs „nincs"-re állítva (`hely`) vagy törölve + fegyver_pajzs fogás aktív → egyfegyveres.
  useEffect(() => {
    if (!karakter) return;
    const pajzsKizárt = !karakter.pajzs?.méret || karakter.pajzs.hely === 'nincs';
    if (!pajzsKizárt || karakter.session.fegyverfogás !== 'fegyver_pajzs') return;
    setKarakter(prev => {
      if (!prev) return prev;
      return { ...prev, session: { ...prev.session, ...EGYFEGYVERES } };
    });
  }, [karakter?.pajzs?.méret, karakter?.pajzs?.hely, karakter?.session.fegyverfogás, setKarakter]); // eslint-disable-line react-hooks/exhaustive-deps -- only on shield-exclusion / grip change

  // Páncél-struktúra „- nincs -" (páncél.alap üres) + Páncél viselve → kikapcsol (az SFÉ / MGT így 0, a chip letiltva).
  useEffect(() => {
    if (!karakter || karakter.páncél.alap || !karakter.session.aktív_páncél) return;
    setKarakter(prev => (prev ? { ...prev, session: { ...prev.session, aktív_páncél: false } } : prev));
  }, [karakter?.páncél.alap, karakter?.session.aktív_páncél, setKarakter]); // eslint-disable-line react-hooks/exhaustive-deps -- only on armour-structure / worn change
}
