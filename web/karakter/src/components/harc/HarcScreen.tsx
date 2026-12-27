import { useState, useCallback } from 'react';
import { harcFejlécÉrtékek, fortélyCélérték } from '../../engine/harc/harc-fejlec-calc';
import { calcFtEnyhítés } from '../../engine/harc/pancel-calc';
import { lényRegeneráció } from '../../engine/harc/talalat';
import type { SebzésRubrika } from '../../engine/types';
import { useHint } from '../../hooks/useHint';
import { Ikon } from '../common/Ikon';
import { LekerulGomb } from '../dobas/LekerulGomb';
import { EpTable } from './EpTable';
import { HarcFegyverSection } from './HarcFegyverSection';
import { HarcFegyverTable } from './HarcFegyverTable';
import { HarcHeader } from './HarcHeader';
import { HarcPopups } from './HarcPopups';
import { HarcReszletek } from './HarcReszletek';
import { RegeneracioSection } from './RegeneracioSection';
import type { HarcBaseProps } from './types';
import { useHarcPopup } from './useHarcPopup';
import { useSérültStátusz } from './useSerultStatusz';
import { useVéCsökkenés } from './useVeCsokkenes';
import { VeSzorzoInfoPopup } from './VeSzorzoInfoPopup';
import './HarcScreen.css';

/** A Fájdalomtűrés képzettség id-je (ÉP-tábla → Tulajdonságok fül ugrás; a KepzettsegRow `data-kep` = kulcs). */
const FÁJDALOMTŰRÉS_ID = 'fájdalomtűrés';

/** Élőholt / szörny regeneráció (md/064_02_09): one tap = the round-start effect (shared with the sim's kör_eleje). */
function useKörEleje({ karakter, session, setSession, pushUndo }: HarcBaseProps, ép: number) {
  const regeneráció = karakter.lény_regeneráció;
  if (!regeneráció?.vé_teljes && !regeneráció?.ép) return undefined;

  const { vé, ép: épVissza, fp } = lényRegeneráció(session, regeneráció, ép);
  return {
    tiltva: !vé && !épVissza && !fp,
    onKörEleje: () => {
      const részek = [vé && ` VÉ +${vé}`, épVissza && ` ÉP +${épVissza}`, fp && ` FP +${fp}`].filter(Boolean);
      pushUndo(`Kör eleje: regeneráció${részek.join('')}`, [{ field: 'session', prev: session }]);
      setSession(prev => lényRegeneráció(prev, regeneráció, ép).session);
    },
  };
}

export function HarcScreen(props: HarcBaseProps) {
  const { data, karakter, session, setSession, setKarakter, pushUndo, onNavigate, gameMode } = props;
  const sp = { data, karakter, session, setSession, pushUndo };
  const [sebCount, setSebCount] = useState(0);

  // Fejléc-harcértékek: közös számítás (az NJK switcher is ezt mutatja) - harc-fejlec-calc.ts
  const fejléc = harcFejlécÉrtékek(data, karakter, session, sebCount);
  const { hc } = fejléc;
  const { hint, showHint } = useHint();
  const popup = useHarcPopup(props, fejléc);
  const { nyit } = popup;
  const { véFlash, changeVé, véSzorzóInfo, setVéSzorzóInfo } = useVéCsökkenés(session, setSession, pushUndo, hc.véVeszSzorzó, hc.maxVéCsökk);
  // Counter of recorded attacks: the Lekerül button (e.g. Orvtámadás) appears after each, flashing anew.
  const [támadásUtán, setTámadásUtán] = useState(0);
  const körEleje = useKörEleje(props, hc.épValue);
  useSérültStátusz(sebCount, hc.oszlopMéret, data, setSession);

  const handleSebzésekChange = useCallback((sebzések: SebzésRubrika[], leírás: string) => {
    pushUndo(leírás, [{ field: 'session', prev: session }]);
    setSession(prev => ({ ...prev, sebzések }));
  }, [setSession, pushUndo, session]);

  const vanFájdalomtűrés = karakter.képzettségek.some(kp => kp.id === FÁJDALOMTŰRÉS_ID);
  function ugrásFájdalomtűréshez() {
    onNavigate?.('tulajdonsagok');
    // WORKAROUND: tab-render-delay - 200ms wait for tab transition to complete before scrolling
    setTimeout(() => {
      document.querySelector(`[data-kep="${FÁJDALOMTŰRÉS_ID}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }, 200);
  }

  return (
    <div className="screen harc-screen">
      <h2><Ikon név="harc" /> Harc</h2>

      <HarcFegyverSection {...sp} onShowFegyverfogás={() => nyit({ t: 'fegyverfogás' })} páncélMGT={hc.páncélMGT} showHint={showHint} gameMode={gameMode} />

      <HarcHeader {...sp} fejléc={fejléc} gameMode={gameMode} harcképtelen={popup.harcképtelen.length > 0}
        onVéChange={changeVé}
        onVéLabelTap={() => { if (session.vé_csökkenés > 0) nyit({ t: 'véHistory' }); }}
        onKéClick={() => nyit({ t: 'ké' })}
        onTéClick={popup.nyitTámadó}
        onSféClick={() => nyit({ t: 'páncélInfo' })}
        onManőverClick={() => nyit({ t: 'manőverMód' })} />

      {támadásUtán > 0 && (
        <LekerulGomb key={támadásUtán} akció="támadás" data={data} session={session} setSession={setSession} pushUndo={pushUndo}
          onKész={() => setTámadásUtán(0)} />
      )}

      <HarcFegyverTable data={data} karakter={karakter} session={session} fejléc={fejléc} véFlash={véFlash}
        onTámInfoClick={result => nyit({ t: 'támInfo', result })}
        onFegyverInfoClick={result => nyit({ t: 'fegyverInfo', result })} />

      <div className="harc-section">
        <EpTable
          ÉP={hc.épValue}
          kategóriák={data.konstansok.sebesülés_kategóriák_száma}
          onSebCountChange={setSebCount}
          ftEnyhítés={calcFtEnyhítés(karakter.képzettségek, data.konstansok.fájdalomtűrés_enyhítés)}
          téLevonások={hc.téLevonások}
          onNavigate={vanFájdalomtűrés ? ugrásFájdalomtűréshez : undefined}
          sebzések={session.sebzések}
          onSebzésekChange={handleSebzésekChange}
          fpCsere={fortélyCélérték(data, karakter, 'seb_fp_csere', session)}
          fpCsereMin={data.konstansok.harc_feloldás.elpusztíthatatlan_min_seb}
          gameMode={gameMode}
          onKörEleje={körEleje?.onKörEleje}
          körElejeTiltva={körEleje?.tiltva}
        />
        {setKarakter && <RegeneracioSection key={karakter.uid} karakter={karakter} setKarakter={setKarakter} pushUndo={pushUndo} gameMode={!!gameMode} />}
      </div>

      <HarcReszletek fejléc={fejléc} karakter={karakter} session={session} data={data} />

      <HarcPopups {...props} popup={popup} fejléc={fejléc} onVéReset={() => changeVé(0, true)} onTámadás={() => setTámadásUtán(n => n + 1)} />

      {véSzorzóInfo !== null && (
        <VeSzorzoInfoPopup alap={véSzorzóInfo} szorzó={hc.véVeszSzorzó} forrás={hc.véVeszSzorzóForrás} onClose={() => setVéSzorzóInfo(null)} />
      )}
      {hint && <div className="he-hint">{hint}</div>}
    </div>
  );
}
