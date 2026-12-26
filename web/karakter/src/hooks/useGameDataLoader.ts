import { useState, useEffect } from 'react';
import { loadGameData } from '../engine/data-loader';
import type { GameData } from '../engine/data-loader';
import type { Karakter } from '../engine/types';
import { validateKarakter, isValidKarakter, validateKarakterData, sémaVerzióHiba } from '../engine/validate';
import { generateUid } from '../engine/file-ops';
import { removeSlotData } from './slot-utils';

/**
 * Loads GameData, validates emptyKarakter, migrates legacy localStorage,
 * and initializes the karakter from localStorage or defaults.
 */
export function useGameDataLoader() {
  const [data, setData] = useState<GameData | null>(null);
  const [error, setError] = useState('');
  const [initialKarakter, setInitialKarakter] = useState<Karakter | null>(null);
  const [initialDirty, setInitialDirty] = useState(false);
  /** Nem blokkoló indulási figyelmeztetés (pl. elavult sémaverziójú aktív karakter → üres karakterrel indul). */
  const [initialWarning, setInitialWarning] = useState('');

  useEffect(() => {
    loadGameData().then(d => {
      setData(d);
      if (!isValidKarakter(d.emptyKarakter)) {
        const v = validateKarakter(d.emptyKarakter);
        const details = !v.valid ? v.missing.join(', ') : '';
        setError(`Az empty_karakter.json érvénytelen - hiányzó mezők: ${details}`);
        return;
      }
      const refErr = validateKarakterData(d.emptyKarakter, d);
      if (refErr) {
        setError(`empty_karakter.json referencia hiba: ${refErr}`);
        return;
      }

      // Multi-slot betöltés
      const activeUid = localStorage.getItem('szilank_active');
      if (activeUid) {
        const charData = localStorage.getItem(`szilank_char_${activeUid}`);
        if (charData) {
          try {
            const parsed = JSON.parse(charData);
            const vHiba = sémaVerzióHiba(parsed?.schema_version);
            if (vHiba) {
              // Elavult sémaverzió: a példányt eltávolítjuk a karaktertárból (konverzió nincs),
              // az üzenet overlay-ben, az app üres karakterrel indul.
              removeSlotData(activeUid);
              setInitialWarning(vHiba);
              setInitialKarakter({ ...d.emptyKarakter, uid: generateUid() });
              return;
            }
            const v = validateKarakter(parsed);
            if (v.valid) {
              setInitialKarakter({ ...parsed, uid: parsed.uid || activeUid });
              setInitialDirty(true);
              return;
            } else {
              setError(`Karakter betöltési hiba - hiányzó mezők: ${v.missing.join(', ')}`);
              return;
            }
          } catch { /* fall through */ }
        }
      }

      // Default: üres karakter
      setInitialKarakter({ ...d.emptyKarakter, uid: generateUid() });
    }).catch(e => setError(`Betöltési hiba: ${String(e)}`));
  }, []);

  return { data, error, initialKarakter, initialDirty, initialWarning };
}
