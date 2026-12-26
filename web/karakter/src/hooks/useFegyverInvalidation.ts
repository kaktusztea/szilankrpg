import { useEffect } from 'react';
import type { Karakter } from '../engine/types';
import { kézSzinkron } from '../engine/taktika/helyzet-helpers';

/**
 * Ha egy épp AKTÍV fegyver / pajzs kikerül a karaktertől (törölt, „nincs nálad", külső tárolóban), a Harc fül
 * essen vissza Puszta kézre / üres bal kézre, egyfegyveres fogással (`kézSzinkron`). A páncél ugyanígy lekerül.
 */
export function useFegyverInvalidation(
  karakter: Karakter | null,
  setKarakter: React.Dispatch<React.SetStateAction<Karakter | null>>,
) {
  useEffect(() => {
    if (!karakter) return;
    if (kézSzinkron(karakter) === karakter.session) return;
    setKarakter(prev => (prev ? { ...prev, session: kézSzinkron(prev) } : prev));
  }, [karakter?.fegyverek, karakter?.pajzs, karakter?.session.fegyverfogás, setKarakter]); // eslint-disable-line react-hooks/exhaustive-deps -- only on weapon-list / shield / grip change; full karakter dep would re-run on every edit

  // Páncél-struktúra „- nincs -" (páncél.alap üres) vagy külső tárolóban + Páncél viselve → kikapcsol (az SFÉ / MGT így 0, a chip letiltva).
  useEffect(() => {
    if (!karakter?.session.aktív_páncél || (karakter.páncél.alap && !karakter.páncél.hely)) return;
    setKarakter(prev => (prev ? { ...prev, session: { ...prev.session, aktív_páncél: false } } : prev));
  }, [karakter?.páncél.alap, karakter?.páncél.hely, karakter?.session.aktív_páncél, setKarakter]);
}
