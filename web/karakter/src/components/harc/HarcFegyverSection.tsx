import { useState } from 'react';
import { balFegyver, jobbFegyver } from '../../engine/fegyver-id';
import { buildFegyverOpciók, getFegyverhossz } from '../../engine/harc/fegyver-helpers';
import { kétkezesHosszMegfelel, kétkezesKövetelményHiány } from '../../engine/ketkezes';
import { Ikon } from '../common/Ikon';
import type { SessionProps } from '../session-props';
import { fegyverÖsszegzés } from './fegyver-osszegzes';
import { FegyverfogasButton, FegyverviszonyButton, PancelToggle } from './FegyverGombok';
import { GyengebbKezSelect } from './GyengebbKezSelect';
import { SessionToggles } from './SessionToggles';
import { UgyesebbKezSelect } from './UgyesebbKezSelect';
import './HarcFegyver.css';

interface Props extends SessionProps {
  onShowFegyverfogás: () => void;
  páncélMGT: number;
  showHint: (msg: string) => void;
  gameMode?: boolean;
}

/** Warnings of the kétkezes weapon pair: missing fortély requirements (not a ban), too long pair (values become 0). */
function KetkezesFigyelmeztetes({ data, karakter, session }: Pick<Props, 'data' | 'karakter' | 'session'>) {
  const { kétkezes_harc_max_fegyverhossz: max, kétkezes_harc_max_össz_fegyverhossz: maxÖssz } = data.konstansok;
  const hiány = kétkezesKövetelményHiány(karakter, session, data);
  const hossz = (alap = '') => getFegyverhossz(data, alap);
  const bal = balFegyver(karakter, session);
  const túlHosszú = session.fegyverfogás === 'kétkezes' && !!bal
    && !kétkezesHosszMegfelel(hossz(jobbFegyver(karakter, session)?.alap), hossz(bal.alap), data.konstansok);
  return (
    <>
      {hiány.length > 0 && (
        <div className="harc-ketkezes-warning" role="status">⚠ Kétkezes harc követelmény: {hiány.join('; ')}</div>
      )}
      {túlHosszú && (
        <div className="harc-ketkezes-warning" role="status">
          ⚠ Túl hosszú fegyverpár (max {max} / össz {maxÖssz}): a fegyverek TÉ és VÉ értéke 0
        </div>
      )}
    </>
  );
}

export function HarcFegyverSection({ onShowFegyverfogás, páncélMGT, showHint, gameMode, ...sp }: Props) {
  const { data, karakter, session } = sp;
  const fegyverOpciók = buildFegyverOpciók(karakter, data);
  // Game mode on mobile: the setup rows collapse into a tappable summary line (CSS hides it on desktop).
  const [kinyitva, setKinyitva] = useState(false);
  const összegzés = gameMode ? fegyverÖsszegzés(data, karakter, session, fegyverOpciók) : null;

  return (
    <div className={`harc-fegyver-section${gameMode && !kinyitva ? ' osszecsukva' : ''}`}>
      {összegzés && (
        <button type="button" className="harc-fegyver-osszegzo" aria-expanded={kinyitva} onClick={() => setKinyitva(k => !k)}>
          <span className="harc-fegyver-osszegzo-szoveg">
            <span className="harc-fegyver-osszegzo-fegyver">{összegzés.fegyverek}</span>
            {összegzés.részlet && <span className="harc-fegyver-osszegzo-reszlet">{összegzés.részlet}</span>}
          </span>
          <span className={`harc-fegyver-osszegzo-nyil${kinyitva ? ' nyitva' : ''}`} aria-hidden="true"><Ikon név="lenyit" méret={22} /></span>
        </button>
      )}
      <div className="harc-fegyver-row">
        <UgyesebbKezSelect {...sp} fegyverOpciók={fegyverOpciók} />
        {session.fegyverfogás !== 'egyfegyveres' && <GyengebbKezSelect {...sp} fegyverOpciók={fegyverOpciók} />}
      </div>
      <div className="harc-fegyver-row">
        <SessionToggles {...sp} páncélMGT={páncélMGT} showHint={showHint} />
        <FegyverfogasButton {...sp} onClick={onShowFegyverfogás} />
        <PancelToggle {...sp} />
        <FegyverviszonyButton {...sp} />
      </div>
      <KetkezesFigyelmeztetes {...sp} />
    </div>
  );
}
