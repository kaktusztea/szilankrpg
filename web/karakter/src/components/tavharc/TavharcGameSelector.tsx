import { useState } from 'react';
import type { Karakter, Session, SetSession } from '../../engine/types';
import type { GameData } from '../../engine/data-loader';
import { távfegyverStatok, type VirtuálisFegyver } from '../../engine/tavharc/tavfegyver-ertekek';
import { PopupOverlay } from '../PopupOverlay';
import { Ikon } from '../common/Ikon';
import { FokPottyok } from '../common/FokPottyok';
import { MAX_FORTÉLY_FOK } from '../../ui-constants';
import { előjeles } from '../../engine/utils';

interface Props {
  összesFegyver: VirtuálisFegyver[];
  setSession: SetSession;
  mfFok: number;
  idea: number;
  isMágikus?: boolean;
  karakter: Karakter;
  data: GameData;
  session: Session;
}

export function TavharcGameSelector({ összesFegyver, setSession, mfFok, idea, isMágikus, karakter, data, session }: Props) {
  const [showPicker, setShowPicker] = useState(false);

  if (összesFegyver.length === 0) return null;

  const aktív = összesFegyver.find(f => f.id === session.aktív_távfegyver);
  const aktívNév = aktív ? `${aktív.locked ? '🔆 ' : ''}${aktív.alap}` : '-';

  return (
    <div className="th-row th-controls">
      <button className="he-field-btn th-game-fegyver-btn" aria-haspopup="dialog" onClick={() => setShowPicker(true)}>
        <span className="th-game-fegyver-szoveg">
          <span className="th-game-fegyver-nev"><strong>{aktívNév}</strong><FokPottyok név="MF fok" fok={mfFok} max={MAX_FORTÉLY_FOK} /></span>
          {!isMágikus && <span className="he-fegyver-alcim">Idea {előjeles(idea)}</span>}
        </span>
        <span className="th-game-fegyver-nyil" aria-hidden="true"><Ikon név="lenyit" méret={22} /></span>
      </button>

      {showPicker && (
        <PopupOverlay onClose={() => setShowPicker(false)}>
          <div className="th-fegyver-picker">
            {összesFegyver.map((tf, i) => {
              // Taken weapons (first in the list, in the karakter's order): stats with MF bonuses + MF dots, like the card
              const st = tf.locked ? null : távfegyverStatok(karakter, session, data, i);
              return (
                <button
                  key={tf.id}
                  className={`th-fegyver-picker-item${tf === aktív ? ' th-fegyver-picker-active' : ''}`}
                  onClick={() => { setSession(s => ({ ...s, aktív_távfegyver: tf.id })); setShowPicker(false); }}
                >
                  <span className="th-fegyver-picker-nev">
                    {tf.locked ? '🔆 ' : ''}{tf.alap}
                    {st && <FokPottyok név="MF fok" fok={st.mfFok} max={MAX_FORTÉLY_FOK} hiba={!!st.mfHiány} />}
                  </span>
                  {st && (
                    <span className="th-fegyver-picker-stat">
                      CÉ <b>{st.cé}</b> · Támadás <b>{st.támadás}</b> · SP <b>{st.sp}</b>
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </PopupOverlay>
      )}
    </div>
  );
}
