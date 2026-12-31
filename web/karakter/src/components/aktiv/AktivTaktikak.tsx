import { Ikon } from '../common/Ikon';
import { useState } from 'react';
import type { GameData } from '../../engine/data-loader';
import type { Karakter, Session, PushUndo, SetSession } from '../../engine/types';
import { fmtHatás, fmtHatásSzöveg } from '../formatters';
import { TaktikaPickerPopup } from '../picker/TaktikaPickerPopup';
import type { FortélySor, TaktikaHatásPerElem } from './aktiv-calc';
import { isTaktikaAllowed } from '../../engine/taktika/taktika-megkotes';
import { getTaktikaMods } from '../../engine/taktika/taktika-helpers';
import { taktikaDef } from '../../engine/lookup';
import { kötelezőTaktikaOka, kötelezőTaktikaSzinkron } from '../../engine/taktika/kotelezo-taktika';
import { KotottFortelySorok } from './KotottFortelySorok';

interface Props {
  data: GameData;
  karakter: Karakter;
  session: Session;
  setSession: SetSession;
  pushUndo: PushUndo;
  taktikaHatásPerElem: TaktikaHatásPerElem[];
  taktikaFortélyok: Map<string, FortélySor[]>;
  eseményNév: (id: string) => string;
}

export function AktivTaktikak({ data, karakter, session, setSession, pushUndo, taktikaHatásPerElem, taktikaFortélyok, eseményNév }: Props) {
  const [showPicker, setShowPicker] = useState(false);

  function removeTaktika(idx: number) {
    pushUndo(`Taktika−: ${session.aktív_taktikák[idx]?.név}`, [{ field: 'session', prev: session }]);
    setSession(s => kötelezőTaktikaSzinkron(s, { ...s, aktív_taktikák: s.aktív_taktikák.filter((_, i) => i !== idx) }, karakter, data));
  }

  const allDisabled = data.taktikak.every(t => session.aktív_taktikák.some(a => a.név === t.név) || !isTaktikaAllowed(t.név, session, karakter, data));

  return (
    <>
      <div className="aktiv-section aktiv-section-sm">
        <h3>Taktikák
          <button className="aktiv-add-btn aktiv-add-btn-sm" disabled={allDisabled} onClick={() => setShowPicker(true)}>+</button>
        </h3>
        {session.aktív_taktikák.map((t, i) => {
          const def = taktikaDef(data, t.név);
          const mods = getTaktikaMods(t, data);
          const hatásLabel = `${t.név}${t.fok != null ? ` (${t.fok})` : ''}`;
          const hatásEntry = taktikaHatásPerElem.find(h => h.név === hatásLabel);
          const kötelezőOk = kötelezőTaktikaOka(t.név, session, karakter, data);
          const kötöttFortélyok = taktikaFortélyok.get(t.név) || [];
          return (
            <div key={i} className="aktiv-flex-col">
              <div className={`item-row aktiv-taktika-item${def?.fokozatos && !kötelezőOk ? ' aktiv-taktika-row-clickable' : ''}`}
                onClick={() => { if (def?.fokozatos && !kötelezőOk) setShowPicker(true); }}>
                <div className="aktiv-flex-1">
                  <div className="aktiv-taktika-header">
                    <span>
                      <strong className="aktiv-taktika-name">{hatásLabel}</strong>
                      {mods.length > 0 && <span className="aktiv-taktika-mods"> {mods.map((m, k) => <span key={k}>{k > 0 && <span className="aktiv-mod-sep">, </span>}<span className={m.includes(':-') ? 'fmt-hatrany' : 'fmt-elony'}>{m}</span></span>)} <Ikon név="pipa" /></span>}
                    </span>
                    {!kötelezőOk && <button className="item-delete" onClick={e => { e.stopPropagation(); removeTaktika(i); }}><Ikon név="bezár" /></button>}
                  </div>
                  {hatásEntry && (
                    // One effect per line, like the Státuszok section
                    <div className="aktiv-taktika-hatas aktiv-statusz-hatasok">
                      {hatásEntry.hatások.map((h, j) => {
                        const txt = fmtHatás({ mód: h.mód, cél: h.cél, érték: h.érték, megjegyzés: h.megjegyzés, kivéve: h.kivéve }, eseményNév);
                        return txt ? <div key={j}>{fmtHatásSzöveg(txt)}</div> : null;
                      })}
                    </div>
                  )}
                  {kötelezőOk && <div className="aktiv-taktika-note"><Ikon név="zár" /> Kötelező: {kötelezőOk}</div>}
                  {def?.megjegyzés && <div className="aktiv-taktika-note">{def.megjegyzés}</div>}
                </div>
              </div>
              <KotottFortelySorok sorok={kötöttFortélyok} />
            </div>
          );
        })}
      </div>

      {showPicker && (
        <TaktikaPickerPopup data={data} karakter={karakter} session={session}
          setSession={setSession} pushUndo={pushUndo} onClose={() => setShowPicker(false)} />
      )}
    </>
  );
}
