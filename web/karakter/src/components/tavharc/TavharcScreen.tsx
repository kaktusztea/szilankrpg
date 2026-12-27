import { useCallback, useEffect, useState } from 'react';
import { aktívTávfegyverÉrtékek, választhatóTávfegyverek } from '../../engine/tavharc/tavfegyver-ertekek';
import { alapSzorzók, calcSzorzóÖsszeg, calcVÉ, type SzorzóState } from '../../engine/tavharc/tavharc-calc';
import { calcMaxCM } from '../../engine/harc/harcertekek-helpers';
import { Ikon } from '../common/Ikon';
import type { TavharcPopup, TavharcProps } from './types';
import { TavharcFegyverLista } from './TavharcFegyverLista';
import { TavharcGameSelector } from './TavharcGameSelector';
import { TavharcKalkulator } from './TavharcKalkulator';
import { TavharcKepzettsegekSection } from './TavharcKepzettsegekSection';
import { TavharcLoveskiteres } from './TavharcLoveskiteres';
import { TavharcPopups } from './TavharcPopups';
import { TavharcReszletek } from './TavharcReszletek';
import './TavharcScreen.css';

const KEZDŐ_TÁVOLSÁG_MÉTER = 10;

export function TavharcScreen(props: TavharcProps) {
  const { data, karakter, session, setSession, setKarakter, pushUndo, képzettségek, setKépzettségek, gameMode, pendingDobás, onPendingDobásConsumed } = props;
  const [popup, setPopup] = useState<TavharcPopup | null>(null);

  // ProbaHub CÉ chip: no direct roll (multipliers must be set first) - flash the CÉ-SP-VÉ box instead.
  // Counter so a repeated chip click re-triggers the animation (used as the box key).
  const [céFlash, setCéFlash] = useState(0);
  useEffect(() => {
    if (pendingDobás !== 'célzó') return;
    setCéFlash(n => n + 1);
    onPendingDobásConsumed?.();
  }, [pendingDobás, onPendingDobásConsumed]);

  const [távolság, setTávolság] = useState(KEZDŐ_TÁVOLSÁG_MÉTER);
  const értékek = aktívTávfegyverÉrtékek(karakter, session, data, távolság);
  const { def, bontás, cella } = értékek;
  const választható = választhatóTávfegyverek(karakter, data);

  const [szorzóState, setSzorzóState] = useState(() => alapSzorzók(data.tavharcSzorzok));
  const szorzóÖsszeg = calcSzorzóÖsszeg(data.tavharcSzorzok, szorzóState);
  const vé = calcVÉ(szorzóÖsszeg, cella);
  const onSzorzóChange = useCallback((mező: keyof SzorzóState, id: number) => setSzorzóState(s => ({ ...s, [mező]: id })), []);

  return (
    <div className="screen tavharc-screen">
      <h2><Ikon név="távharc" /> Távharc</h2>

      <TavharcKepzettsegekSection data={data} karakter={karakter} képzettségek={képzettségek} setKépzettségek={setKépzettségek} gameMode={gameMode}
        onDeleteKepz={kulcs => setPopup({ típus: 'harcmodor_törlése', kulcs })}
        onKepzSzint={kulcs => setPopup({ típus: 'harcmodor_szint', kulcs })} />

      {!gameMode && <TavharcFegyverLista {...props} onPopup={setPopup} />}

      {gameMode && <>
        <TavharcGameSelector összesFegyver={választható} setSession={setSession} mfFok={értékek.mfFok} idea={értékek.idea}
          isMágikus={bontás.isMágikus} karakter={karakter} data={data} session={session} />
        {def
          ? (
            <TavharcKalkulator értékek={értékek} vé={vé} távolság={távolság} céFlash={céFlash}
              szorzóÖsszeg={szorzóÖsszeg} szorzóState={szorzóState} onSzorzóChange={onSzorzóChange}
              onTávolságPopup={() => setPopup({ típus: 'távolság' })} onCéDobás={() => setPopup({ típus: 'célzó' })}
              karakter={karakter} data={data} />
          )
          : <TavharcLoveskiteres karakter={karakter} data={data} />}
        {!def && választható.length === 0 && <p className="th-no-fegyver">Nincs távfegyver felvéve</p>}
      </>}

      <TavharcReszletek bontás={bontás} extraCÉ={értékek.extraCÉ} gameMode={gameMode} karakter={karakter} setKarakter={setKarakter}
        pushUndo={pushUndo} maxCM={calcMaxCM(data, karakter.tsz)} />

      {popup && (
        <TavharcPopups {...props} popup={popup} onClose={() => setPopup(null)} értékek={értékek} vé={vé} távolság={távolság} setTávolság={setTávolság} />
      )}
    </div>
  );
}
