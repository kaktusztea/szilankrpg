import { useState } from 'react';
import type { GameData } from '../../engine/data-loader';
import type { Session } from '../../engine/types';
import type { CélPajzs, ExtraKontextus } from '../../engine/extrak-info-calc';
import { célPajzsTé } from '../../engine/harc/tamadas-allapot';

const PAJZSOK: { id: CélPajzs; címke: string }[] = [
  { id: 'nincs', címke: 'nincs' }, { id: 'kis', címke: 'Kis' }, { id: 'közepes', címke: 'Közepes' }, { id: 'nagy', címke: 'Nagy' },
];

/**
 * TÉ bonus by the opponent's shield (Támadó dobás, Manőver): state + the "Ellenfél pajzsa" bar (`sáv`, null when the
 * weapon has no such extra or the shield does not protect). Belharc is mutual, so the attacker's own helyzet decides.
 */
export function useCélPajzs(session: Session, data: GameData, fegyverExtrák: { id: string }[] | undefined, extraKontextus: ExtraKontextus | undefined) {
  const [pajzs, setPajzs] = useState<CélPajzs>('nincs');
  const r = extraKontextus && célPajzsTé(pajzs, session.aktív_helyzetek.includes('Belharci helyzet'), session, data, fegyverExtrák, extraKontextus);
  const bónusz = r?.bónusz ?? 0;
  const sáv = r?.választható ? (
    <div className="pancel-sav">
      <div className="pancel-sav-cim"><span>Ellenfél pajzsa</span>
        {bónusz !== 0 && <span className="pancel-valaszto-delta-pos">TÉ +{bónusz}</span>}
      </div>
      <div className="pancel-sav-gombok">
        {PAJZSOK.map(p => (
          <button key={p.id} type="button" aria-pressed={pajzs === p.id} className={pajzs === p.id ? 'active' : ''}
            onClick={() => setPajzs(p.id)}>{p.címke}</button>
        ))}
      </div>
    </div>
  ) : null;
  return { bónusz, kontextus: r?.kontextus, sáv };
}
