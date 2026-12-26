import { balFegyver, jobbFegyver } from '../../engine/fegyver-id';
import type { HarcBaseProps } from './types';
import { csakEgyfegyveres, getFegyverhossz, type FegyverOpció } from '../../engine/harc/fegyver-helpers';
import { EGYFEGYVERES } from '../../engine/taktika/helyzet-helpers';
import { FegyverSelectField } from './FegyverSelectField';

type Props = HarcBaseProps & { fegyverOpciók: FegyverOpció[] };

export function UgyesebbKezSelect({ data, karakter, session, setSession, pushUndo, fegyverOpciók }: Props) {
  return (
    <FegyverSelectField
      label="Ügyesebb kéz"
      selectedId={session.aktív_fegyver}
      options={fegyverOpciók}
      onChange={id => {
        pushUndo(`Fegyver: ${fegyverOpciók.find(f => f.id === id)?.név ?? 'Puszta kéz'}`, [{ field: 'session', prev: session }]);
        setSession(s => {
          if (csakEgyfegyveres(data, karakter, id)) return { ...s, ...EGYFEGYVERES, aktív_fegyver: id };
          const új = { ...s, aktív_fegyver: id };
          const jobb = jobbFegyver(karakter, új), bal = balFegyver(karakter, új);
          // A longer weapon cannot stay in the weaker hand.
          const balMarad = !!bal && getFegyverhossz(data, bal.alap) <= getFegyverhossz(data, jobb?.alap ?? '');
          return { ...új, aktív_fegyver_bal: balMarad ? s.aktív_fegyver_bal : '' };
        });
      }}
    />
  );
}
