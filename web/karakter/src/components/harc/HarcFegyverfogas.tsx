import type { HarcBaseProps } from './types';
import type { Session } from '../../engine/types';
import { PickerOverlay } from '../picker/PickerOverlay';
import { fogásElérhető, isHárító, isPusztaKéz } from '../../engine/harc/fegyver-helpers';
import { lookupFegyver, helyzetDef } from '../../engine/lookup';
import { státuszCsakEgyfegyveres } from '../../engine/effekt';

interface Props extends Pick<HarcBaseProps, 'data' | 'karakter' | 'session'> {
  onSelect: (patch: Partial<Session>) => void;
  onClose: () => void;
}

type Kontextus = Pick<Props, 'data' | 'karakter' | 'session'>;

/** The grip cannot be chosen: the equipment, a státusz (one usable hand) or an active harci helyzet forbids it. */
function fogásTiltott(id: string, { data, karakter, session }: Kontextus): boolean {
  return !fogásElérhető(id, data, karakter, session.aktív_fegyver)
    || (id !== 'egyfegyveres' && státuszCsakEgyfegyveres(session, data))
    || session.aktív_helyzetek.some(h => helyzetDef(data, h)?.tiltott_fegyverfogások?.includes(id));
}

/** The shortest weapon for the weaker hand. Lehetőleg másik fegyver; ha nincs, ugyanaz (pl. 2 db tőr). */
function balFegyverJavaslat({ data, karakter, session }: Kontextus): string | undefined {
  const hossz = (alap: string) => lookupFegyver(data.fegyverek, alap)?.fegyverhossz ?? Infinity;
  const jelöltek = karakter.fegyverek
    .filter(f => !f.hely && !isPusztaKéz(f.alap) && !isHárító(lookupFegyver(data.fegyverek, f.alap)))
    .sort((a, b) => hossz(a.alap) - hossz(b.alap));
  return (jelöltek.find(f => f.id !== session.aktív_fegyver) ?? jelöltek[0])?.id;
}

function fogásVáltás(id: string, k: Kontextus): Partial<Session> {
  const fegyverfogás = id as Session['fegyverfogás'];
  if (id !== 'kétkezes') return { fegyverfogás, aktív_fegyver_bal: '' };
  const bal = k.session.aktív_fegyver_bal || balFegyverJavaslat(k);
  return bal ? { fegyverfogás, aktív_fegyver_bal: bal } : { fegyverfogás };
}

export function HarcFegyverfogas({ onSelect, onClose, ...k }: Props) {
  return (
    <PickerOverlay title="Fegyverfogás" onClose={onClose}>
      {k.data.konstansok.fegyverfogás_opciók.map(opt => {
        const disabled = fogásTiltott(opt.id, k);
        const active = k.session.fegyverfogás === opt.id;
        return (
          <button type="button" key={opt.id} disabled={disabled} aria-pressed={active}
            className={`aktiv-picker-item${disabled ? ' aktiv-picker-item-disabled-inline' : ''}${active ? ' aktiv-picker-item-active-accent' : ''}`}
            onClick={() => onSelect(fogásVáltás(opt.id, k))}>
            <span className="aktiv-picker-item-name">{opt.név}</span>
            {disabled && opt.id === 'fegyver_hárító' && <span className="aktiv-hint-disabled">Vegyél fel legalább 1 hárítófegyvert és a Hárítófegyver használat fortélyt.</span>}
          </button>
        );
      })}
    </PickerOverlay>
  );
}
