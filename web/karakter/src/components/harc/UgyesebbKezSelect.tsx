import type { HarcBaseProps } from './types';
import type { Karakter } from '../../engine/types';
import { getFegyverhossz, isPusztaKéz } from '../../engine/harc/fegyver-helpers';
import { FegyverSelectField } from './FegyverSelectField';

function isSpeciális(karakter: Karakter, idx: number): boolean {
  if (idx < 0) return true;
  return isPusztaKéz(karakter.fegyverek[idx]?.alap ?? '');
}

type Props = HarcBaseProps & { fegyverOpciók: { név: string; idx: number }[] };

export function UgyesebbKezSelect({ data, karakter, session, setSession, pushUndo, fegyverOpciók }: Props) {
  return (
    <FegyverSelectField
      label="Ügyesebb kéz"
      selectedIdx={session.aktív_fegyver_index}
      options={fegyverOpciók}
      onChange={idx => {
        pushUndo(`Fegyver: ${fegyverOpciók.find(f => f.idx === idx)?.név ?? 'Puszta kéz'}`, [{ field: 'session', prev: session }]);
        setSession(s => {
          if (isSpeciális(karakter, idx)) {
            return { ...s, aktív_fegyver_index: idx, fegyverfogás: 'egyfegyveres', kétkezes_harc: false, aktív_fegyver_bal_index: -1 };
          }
          let balIdx = s.aktív_fegyver_bal_index;
          if (balIdx >= 0) {
            const jobbFh = getFegyverhossz(data, karakter.fegyverek[idx]?.alap ?? '');
            const balFh = getFegyverhossz(data, karakter.fegyverek[balIdx]?.alap ?? '');
            if (balFh > jobbFh) {
              balIdx = -1;
            }
          }
          return { ...s, aktív_fegyver_index: idx, aktív_fegyver_bal_index: balIdx, kétkezes_harc: idx >= 0 && balIdx >= 0 && s.kétkezes_harc };
        });
      }}
    />
  );
}
