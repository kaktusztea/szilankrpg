import { jobbFegyver } from '../../engine/fegyver-id';
import type { HarcBaseProps } from './types';
import type { Session } from '../../engine/types';
import { PickerOverlay } from '../picker/PickerOverlay';
import { kétkezesLehetséges, isHárító } from '../../engine/harc/fegyver-helpers';
import { lookupFegyver, helyzetDef } from '../../engine/lookup';
import { státuszCsakEgyfegyveres } from '../../engine/effekt';

interface Props extends Pick<HarcBaseProps, 'data' | 'karakter' | 'session'> {
  onSelect: (patch: Partial<Session>) => void;
  onClose: () => void;
}

export function HarcFegyverfogas({ data, karakter, session, onSelect, onClose }: Props) {
  const jobbFp = jobbFegyver(karakter, session);
  const jobbDef = jobbFp ? lookupFegyver(data.fegyverek, jobbFp.alap) : null;
  const kétkezesFegyver = jobbDef?.módok.some(m => m.Forgatás === 'kétkezes') ?? false;

  function isDisabled(id: string): boolean {
    if (kétkezesFegyver && id !== 'egyfegyveres') return true;
    if (id !== 'egyfegyveres' && státuszCsakEgyfegyveres(session, data)) return true;
    if (id === 'fegyver_pajzs' && !karakter.pajzs?.méret) return true;
    // A pajzs "nincs"-re állítva a Felszerelésben → nem használható fegyverfogásként.
    if (id === 'fegyver_pajzs' && karakter.pajzs?.hely === 'nincs') return true;
    if (id === 'fegyver_hárító') {
      const hasHáritó = karakter.fegyverek.some(fp => isHárító(lookupFegyver(data.fegyverek, fp.alap)));
      const hasFortély = karakter.fortélyok.some(f => f.id === 'hárítófegyver_használat' && f.fok > 0);
      if (!hasHáritó || !hasFortély) return true;
    }
    if (id === 'kétkezes') {
      if (!kétkezesLehetséges(data, karakter, session.aktív_fegyver)) return true;
    }
    for (const ah of session.aktív_helyzetek) {
      const ahDef = helyzetDef(data, ah);
      if (ahDef?.tiltott_fegyverfogások?.includes(id)) return true;
    }
    return false;
  }

  function buildPatch(id: string): Partial<Session> {
    const patch: Partial<Session> = { fegyverfogás: id as Session['fegyverfogás'] };
    if (id !== 'kétkezes') patch.aktív_fegyver_bal = '';
    else if (!session.aktív_fegyver_bal) {
      const cand = karakter.fegyverek
        .map(fp => ({ id: fp.id, alap: fp.alap, fh: lookupFegyver(data.fegyverek, fp.alap)?.fegyverhossz ?? 99 }))
        .filter(e => e.alap.toLowerCase() !== 'puszta kéz' && !isHárító(lookupFegyver(data.fegyverek, e.alap)))
        .sort((a, b) => a.fh - b.fh);
      // Lehetőleg másik fegyver a gyengébb kézbe; ha nincs, ugyanaz (pl. 2 db tőr).
      const pick = cand.find(e => e.id !== session.aktív_fegyver) ?? cand[0];
      if (pick) patch.aktív_fegyver_bal = pick.id;
    }
    return patch;
  }

  return (
    <PickerOverlay title="Fegyverfogás" onClose={onClose}>
      {(data.konstansok.fegyverfogás_opciók as { id: string; név: string }[]).map(opt => {
        const disabled = isDisabled(opt.id);
        const active = session.fegyverfogás === opt.id;
        return (
          <button type="button" key={opt.id} disabled={disabled} aria-pressed={active}
            className={`aktiv-picker-item${disabled ? ' aktiv-picker-item-disabled-inline' : ''}${active ? ' aktiv-picker-item-active-accent' : ''}`}
            onClick={() => { if (!disabled) onSelect(buildPatch(opt.id)); }}>
            <span className="aktiv-picker-item-name">{opt.név}</span>
            {disabled && opt.id === 'fegyver_hárító' && <span className="aktiv-hint-disabled">Vegyél fel legalább 1 hárítófegyvert és a Hárítófegyver használat fortélyt.</span>}
          </button>
        );
      })}
    </PickerOverlay>
  );
}
