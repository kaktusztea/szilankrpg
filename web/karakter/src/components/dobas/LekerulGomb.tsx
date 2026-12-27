import { useState } from 'react';
import type { GameData } from '../../engine/data-loader';
import type { LekerülőAkció } from '../../engine/data-types';
import type { PushUndo, Session } from '../../engine/types';
import { lekerülők, lekerülőkLe } from '../../engine/taktika/helyzet-helpers';
import { státuszDef } from '../../engine/lookup';
import { parseStátusz, státuszCímke } from '../../engine/statusz';
import './dobas.css';
import './manover-dobas.css';

interface Props {
  akció: LekerülőAkció;
  data: GameData;
  session: Session;
  setSession: (fn: (prev: Session) => Session) => void;
  pushUndo?: PushUndo;
  /** After the removal (e.g. hide the button). */
  onKész?: () => void;
}

/**
 * After an action (támadás / manőver): the helyzetek / státuszok with yaml `lekerül` for it, removable by one button
 * (e.g. Orvtámadás: 1st attack / manőver only). Flashes when it appears; nothing to remove → nothing shown.
 */
export function LekerulGomb({ akció, data, session, setSession, pushUndo, onKész }: Props) {
  const [levéve, setLevéve] = useState<string[] | null>(null);
  const l = lekerülők(session, data, akció);
  const nevek = levéve ?? [...l.helyzetek, ...l.státuszok.map(x => { const p = parseStátusz(x); return p ? státuszCímke(státuszDef(data, p.id), p) : x; })];
  if (!nevek.length) return null;
  return (
    <button type="button" className="manover-ve-csokk-btn lekerul-gomb" disabled={!!levéve}
      onClick={() => {
        pushUndo?.(`Lekerül: ${nevek.join(', ')}`, [{ field: 'session', prev: session }]);
        setSession(prev => lekerülőkLe(prev, data, akció));
        setLevéve(nevek);
        onKész?.();
      }}>
      {levéve ? `Levéve: ${nevek.join(', ')}` : `Lekerül: ${nevek.join(', ')}`}
    </button>
  );
}
