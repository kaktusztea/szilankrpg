import { useEffect, useRef } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { Karakter, Session } from '../engine/types';
import type { GameData } from '../engine/data-loader';
import { fegyverhátrányosExtra } from '../engine/fegyver-effekt';
import { fegyverviszonyBeállít, sessionFegyverviszony } from '../engine/taktika/helyzet-helpers';

/**
 * Beszorítva + Beszorítható fegyver (md/065_03_03): amint a feltétel teljesül, a Fegyverviszony Fegyverhátrányra áll;
 * amint megszűnik, Fegyverazonosságra (csak ha még Fegyverhátrány: a kézzel állított Fegyverelőnyt nem bántja).
 * Csak az átmenetre hat, így a játékos közben átállíthatja (pl. Fegyverazonosság, ha az ellenfele is beszorított);
 * betöltéskor / fülváltáskor nem írja felül a kézi választást. Nincs undo-bejegyzés (automatikus lépés).
 */
export function useFegyverviszonyAuto(karakter: Karakter | null, data: GameData | null, setSession: Dispatch<SetStateAction<Session>>) {
  const aktív = !!karakter && !!data && fegyverhátrányosExtra(karakter, karakter.session, data);
  const előző = useRef(aktív);
  useEffect(() => {
    const volt = előző.current;
    előző.current = aktív;
    if (aktív === volt || !data) return;
    setSession(s => {
      const hátrány = sessionFegyverviszony(s, data) === 'fegyverhátrány';
      if (aktív) return hátrány ? s : fegyverviszonyBeállít(s, 'fegyverhátrány', data);
      return hátrány ? fegyverviszonyBeállít(s, 'fegyverazonosság', data) : s; // only the auto-set value is cleared
    });
  }, [aktív, data, setSession]);
}
