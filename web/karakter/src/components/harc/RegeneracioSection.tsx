import { useEffect, useState } from 'react';
import { Ikon } from '../common/Ikon';
import { kattinthatóProps } from '../a11y';
import type { Karakter, LényRegeneráció, PushUndo } from '../../engine/types';

interface Props {
  karakter: Karakter;
  setKarakter: React.Dispatch<React.SetStateAction<Karakter | null>>;
  pushUndo: PushUndo;
  gameMode: boolean;
}

/**
 * Élőholt / szörny regeneráció at round start (md/064_02_09): full VÉ and / or ÉP per round. Accordion under the Harc fül
 * ÉP table (every karakter); collapsed while nothing is set. Editable in Szerk mode; applied in Játék mode by the ÉP
 * table's „Kör eleje” button (engine/harc/talalat.ts lényRegeneráció). Mount with `key={uid}` (open state per karakter).
 */
export function RegeneracioSection({ karakter: k, setKarakter, pushUndo, gameMode }: Props) {
  const r: LényRegeneráció = k.lény_regeneráció ?? { vé_teljes: false, ép: 0 };
  const beállítva = r.vé_teljes || r.ép > 0;
  const [nyitva, setNyitva] = useState(beállítva);
  // Switching to Játék mode with nothing set: nothing to show, collapse (Szerk mode keeps what the user opened).
  useEffect(() => { if (gameMode && !beállítva) setNyitva(false); }, [gameMode, beállítva]);

  function set(új: LényRegeneráció, címke: string) {
    pushUndo(címke, [{ field: 'lény_regeneráció', prev: k.lény_regeneráció }]);
    // No regeneration = no field (the saved JSON stays as before).
    setKarakter(prev => {
      if (!prev) return prev;
      const { lény_regeneráció: _, ...rest } = prev;
      return új.vé_teljes || új.ép > 0 ? { ...rest, lény_regeneráció: új } : rest;
    });
  }

  return (
    <div className="regen-szekcio">
      <div className="regen-fejlec" aria-expanded={nyitva} {...kattinthatóProps(() => setNyitva(v => !v))}>
        <Ikon név={nyitva ? 'lenyit' : 'jobbra'} /> Regeneráció <span className="regen-alcim">mágia, élőholt, szörny</span>
      </div>
      {nyitva && (
        <div className="regen-mezok">
          <button type="button" className={`aktiv-field-btn aktiv-field-toggle${r.vé_teljes ? ' on' : ''}${gameMode ? ' regen-olvas' : ''}`}
            aria-pressed={r.vé_teljes} disabled={gameMode}
            onClick={() => set({ ...r, vé_teljes: !r.vé_teljes }, `Regeneráció: VÉ teljes ${r.vé_teljes ? '→ nem' : '→ igen'}`)}>
            <span className="aktiv-field-label">VÉ kör elején</span>
            <strong>{r.vé_teljes ? 'Teljes' : 'Nem'}</strong>
          </button>
          <div className="aktiv-field-btn regen-ep">
            <span className="aktiv-field-label">ÉP / kör</span>
            <div className="regen-lepteto">
              {!gameMode && <button type="button" aria-label="ÉP / kör csökkentése" disabled={r.ép <= 0}
                onClick={() => set({ ...r, ép: r.ép - 1 }, `Regeneráció: ÉP / kör ${r.ép} → ${r.ép - 1}`)}>−</button>}
              <strong>{r.ép}</strong>
              {!gameMode && <button type="button" aria-label="ÉP / kör növelése"
                onClick={() => set({ ...r, ép: r.ép + 1 }, `Regeneráció: ÉP / kör ${r.ép} → ${r.ép + 1}`)}>+</button>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
