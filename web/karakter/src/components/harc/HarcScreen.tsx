import { Ikon } from '../common/Ikon';
import { sessionFegyverviszony } from '../../engine/taktika/helyzet-helpers';
import { useState, useCallback, useEffect, useMemo } from 'react';
import type { HarcBaseProps } from './types';
import type { SebzésRubrika } from '../../engine/types';
import { harcFejlécÉrtékek, fortélyCélérték } from '../../engine/harc/harc-fejlec-calc';
import { useHint } from '../../hooks/useHint';
import { HarcHeader } from './HarcHeader';
import { HarcFegyverTable } from './HarcFegyverTable';
import { FegyverInfoPopup } from './FegyverInfoPopup';
import { HarcPopups } from './HarcPopups';
import { EpTable } from './EpTable';
import { RegeneracioSection } from './RegeneracioSection';
import { HarcReszletek } from './HarcReszletek';
import { HarcFegyverSection } from './HarcFegyverSection';
import { HarcFegyverfogas } from './HarcFegyverfogas';
import { calcFtEnyhites as calcFtEnyhítés } from '../../engine/harc/pancel-calc';
import { lényRegeneráció } from '../../engine/harc/talalat';
import { pushDobás, pushTéDobás } from './DobasPopup';
import { KeDobasPopup } from './KeDobasPopup';
import { TamadoDobasPopup } from './TamadoDobasPopup';
import { VeCsokkentesPopup } from '../dobas/VeCsokkentesPopup';
import { TiltvaInfoPopup, harcképtelenSzöveg } from '../dobas/TiltvaInfoPopup';
import { taktikaVéCsökkentésÁllapot } from '../../engine/harc/ve-csokkentes-calc';
import { useSérültStátusz } from './useSerultStatusz';
import { useVéCsökkenés } from './useVeCsokkenes';
import { VeSzorzoInfoPopup } from './VeSzorzoInfoPopup';
import { PancelInfoPopup } from './PancelInfoPopup';
import { collectDobásInfo, collectManőverEllenpróbaHatások, harcképtelenForrások, manőverTiltóForrások } from '../../engine/harc/combat-roll-info';
import { ManoverDobasPopup } from '../dobas/ManoverDobasPopup';
import { ManoverPicker } from './ManoverPicker';
import { LekerulGomb } from '../dobas/LekerulGomb';
import { helyzetKövetelményHiány, kézbenLévőExtrák } from '../../engine/harc/manover-dobas-calc';
import './HarcScreen.css';
import type { FegyverResult } from '../../engine/harc/types';
import { lookupFegyver } from '../../engine/lookup';

type TámInfo = { név: string; sebesség: number; harckeret: number; hk_harcmodor: number; hk_gyorsaság: number; hk_mgt: number; hk_fortély: number };
type ManőverDef = HarcBaseProps['data']['manoverek'][number];
/** A Harc fül popupjai (egyszerre egy). */
type HarcPopup =
  | { t: 'ké' } | { t: 'támadó' } | { t: 'fárasztás' } | { t: 'teljesVédekezés' }
  /** Harcképtelen info; `tovább`: a „Felülbírál" után nyíló (tiltott) popup. */
  | { t: 'harcképtelen'; tovább: HarcPopup }
  /** Manőver nem végezhető info (md/081); `tovább`: the (blocked) active Manőver popup after „Felülbírál". */
  | { t: 'manőverTiltva'; tovább: HarcPopup }
  | { t: 'véHistory' } | { t: 'támInfo'; info: TámInfo } | { t: 'fegyverInfo'; result: FegyverResult }
  | { t: 'fegyverfogás' } | { t: 'páncélInfo' }
  | { t: 'manőverMód' } | { t: 'manőverLista'; mód: 'aktív' | 'passzív' } | { t: 'manőver'; manőver: ManőverDef; mód: 'aktív' | 'passzív' };

/** A Fájdalomtűrés képzettség id-je (ÉP-tábla → Tulajdonságok fül ugrás; a KepzettsegRow `data-kep` = kulcs). */
const FÁJDALOMTŰRÉS_ID = 'fájdalomtűrés';

export function HarcScreen({ data, karakter, session, setSession, setKarakter, pushUndo, onNavigate, gameMode, pendingDobás, onPendingDobásConsumed }: HarcBaseProps) {
  // Legfeljebb EGY Harc-popup nyitott (a típus a saját adatát viszi) - a „két popup egyszerre" állapot elő sem állhat.
  const [nyitott, setNyitott] = useState<HarcPopup | null>(null);
  const bezár = useCallback(() => setNyitott(null), []);
  const [sebCount, setSebCount] = useState(0);

  // Fejléc-harcértékek: közös számítás (az NJK switcher is ezt mutatja) - harc-fejlec-calc.ts
  const { hc, téLevonás, aktívTÉ, aktívVÉ, aktívSP, sebző } = harcFejlécÉrtékek(data, karakter, session, sebCount);
  const { hint, showHint } = useHint();

  const { véFlash, changeVé, véSzorzóInfo, setVéSzorzóInfo } = useVéCsökkenés(session, setSession, pushUndo, hc.véVeszSzorzó, hc.maxVéCsökk);

  // KÉ dobás handler
  const handleKéClick = useCallback(() => setNyitott({ t: 'ké' }), []);

  // A KÉ dobás csak a végigvitt (megdobott) eredményt rögzíti az előzménybe.
  const handleKéDobásClose = useCallback((eredmény: number | null) => {
    setNyitott(null);
    if (eredmény == null) return;
    setSession(prev => ({
      ...prev,
      ké_dobások: pushDobás(prev.ké_dobások ?? [], eredmény),
    }));
  }, [setSession]);

  // Counter of recorded attacks: the Lekerül button (e.g. Orvtámadás) appears after each, flashing anew.
  const [támadásUtán, setTámadásUtán] = useState(0);
  const handleTamadoClose = useCallback((eredmény: { té: number; sp?: number; vé_csökkentés?: number } | null) => {
    setNyitott(null);
    if (eredmény !== null) {
      setTámadásUtán(n => n + 1);
      setSession(prev => ({
        ...prev,
        té_dobások: pushTéDobás(prev.té_dobások ?? [], eredmény),
      }));
    }
  }, [setSession]);

  useSérültStátusz(sebCount, hc.oszlopMéret, data.konstansok.sebesülés_kategóriák_száma, setSession);


  const { fárasztásDef, fárasztásEredmény, véCsökkentésSzorzó, véCsökkentésSzorzóForrás, teljesVédekezésDef } =
    taktikaVéCsökkentésÁllapot(data, karakter, session, hc.feltételTeljesül, hc.helyzetVéCsökkentés);

  // Harcképtelen (státusz `letilt harci_képesség`, md/081): nincs Támadó / aktív Manőver dobás, csak info.
  const harcképtelen = useMemo(() => harcképtelenForrások(session, karakter, data, hc.feltételTeljesül),
    [session, karakter, data, hc.feltételTeljesül]);
  // Manőver nem végezhető (`letilt manőver`, md/081): no active Manőver, only info; passive (Ellenpróba) allowed.
  const manőverTiltók = useMemo(() => manőverTiltóForrások(session, karakter, data, hc.feltételTeljesül),
    [session, karakter, data, hc.feltételTeljesül]);

  // A TÉ chip / ProbaHub TÉ chip közös dispatch-e: Harcképtelen → info, Teljes Védekezés → info, Fárasztás → VÉ
  // csökkentés popup, különben rendes Támadó dobás. EGY igazságforrás (a pending effect és az onTéClick is ezt hívja).
  const openTámadóDobás = useCallback(() => {
    if (aktívTÉ == null) return;
    const tovább: HarcPopup = { t: teljesVédekezésDef ? 'teljesVédekezés' : fárasztásDef ? 'fárasztás' : 'támadó' };
    setNyitott(harcképtelen.length ? { t: 'harcképtelen', tovább } : tovább);
  }, [aktívTÉ, harcképtelen, teljesVédekezésDef, fárasztásDef]);

  // ProbaHub 🗡️: a Harc fülre váltás után itt nyílik meg a Támadó dobás / Manőver / KÉ dobás (a pendinget rögtön consume-oljuk).
  useEffect(() => {
    if (pendingDobás === 'támadó') openTámadóDobás();
    else if (pendingDobás === 'manőver') setNyitott({ t: 'manőverMód' });
    else if (pendingDobás === 'ké') setNyitott({ t: 'ké' });
    else return;
    onPendingDobásConsumed?.();
  }, [pendingDobás, openTámadóDobás, onPendingDobásConsumed]);

  const handleSebzésekChange = useCallback((sebzések: SebzésRubrika[], leírás: string) => {
    pushUndo(leírás, [{ field: 'session', prev: session }]);
    setSession(prev => ({ ...prev, sebzések }));
  }, [setSession, pushUndo, session]);

  // Élőholt / szörny regeneráció (md/064_02_09): one tap = the round-start effect (shared with the sim's kör_eleje).
  const lényReg = karakter.lény_regeneráció;
  const körEleje = lényRegeneráció(session, lényReg, hc.épValue);
  const handleKörEleje = useCallback(() => {
    const r = lényRegeneráció(session, lényReg, hc.épValue);
    pushUndo(`Kör eleje: regeneráció${r.vé ? ` VÉ +${r.vé}` : ''}${r.ép ? ` ÉP +${r.ép}` : ''}${r.fp ? ` FP +${r.fp}` : ''}`, [{ field: 'session', prev: session }]);
    setSession(prev => lényRegeneráció(prev, lényReg, hc.épValue).session);
  }, [session, lényReg, hc.épValue, pushUndo, setSession]);

  const handleNavigateToFt = useCallback(() => {
    onNavigate?.('tulajdonsagok');
    // WORKAROUND: tab-render-delay - 200ms wait for tab transition to complete before scrolling
    setTimeout(() => {
      document.querySelector(`[data-kep="${FÁJDALOMTŰRÉS_ID}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }, 200);
  }, [onNavigate]);

  const hasFt = karakter.képzettségek.some(kp => kp.id === FÁJDALOMTŰRÉS_ID);
  // A kézben lévő (a sebzést adó) fegyver definíciója (Támadó / Manőver popup: extrák + dobás-hatások); Gyengébb kéz → bal kéz.
  const aktívFegyverDef = sebző ? lookupFegyver(data.fegyverek, sebző.fegyver_név) : undefined;
  const dobásInfo = () => collectDobásInfo(session, karakter, data, aktívFegyverDef, hc.feltételTeljesül);
  // Extrák gomb: a sebző fegyver mellett a bal kéz (hárító) és a használt pajzs extrái is, forrással.
  // A Támadó ablakban a másik tárgy sebzésre ható aktív extrái kimaradnak; a Manőver ablak a teljes listát kapja.
  const extrakTámadó = kézbenLévőExtrák(aktívFegyverDef, karakter, session, data, true);
  const extrakManőver = kézbenLévőExtrák(aktívFegyverDef, karakter, session, data);

  return (
    <div className="screen harc-screen">
      <h2><Ikon név="harc" /> Harc</h2>

      <HarcFegyverSection
        data={data} karakter={karakter} session={session} setSession={setSession} pushUndo={pushUndo}
        onShowFegyverfogás={() => setNyitott({ t: 'fegyverfogás' })}
        páncélMGT={hc.páncélMGT} showHint={showHint} gameMode={gameMode}
      />

      <HarcHeader
        ké={hc.ké}
        aktívTÉ={aktívTÉ}
        aktívVÉ={aktívVÉ}
        sfé_fizikai={hc.sfé_fizikai}
        sfé_energia={hc.sfé_energia}
        páncélLefedettség={hc.páncélLefedettség}
        manöverPont={hc.manöverPont}
        manőverAlap={hc.manőverAlap}
        hm={karakter.HM_TÉ + karakter.HM_VÉ}
        maxVéCsökk={hc.maxVéCsökk}
        session={session}
        setSession={setSession}
        pushUndo={pushUndo}
        konstansok={data.konstansok}
        onVéChange={changeVé}
        onVéLabelTap={() => { if (session.vé_csökkenés > 0) setNyitott({ t: 'véHistory' }); }}
        onKéClick={handleKéClick}
        onTéClick={openTámadóDobás}
        onSféClick={() => setNyitott({ t: 'páncélInfo' })}
        onManőverClick={() => setNyitott({ t: 'manőverMód' })}
        harcképtelen={harcképtelen.length > 0}
        gameMode={gameMode}
      />
      {támadásUtán > 0 && (
        <LekerulGomb key={támadásUtán} akció="támadás" data={data} session={session} setSession={setSession} pushUndo={pushUndo}
          onKész={() => setTámadásUtán(0)} />
      )}

      <HarcFegyverTable
        karakter={karakter}
        session={session}
        data={data}
        fegyverResults={hc.fegyverResults}
        kétkezesResult={hc.kétkezesResult}
        fogásResult={hc.fogásResult}
        pajzsVÉ={hc.pajzsVÉ}
        pajzsFegyverNév={hc.pajzsFegyverNév}
        taktikaMods={hc.taktikaMods}
        helyzetMods={hc.helyzetMods}
        fortelyMods={hc.fortelyMods}
        téLevonás={téLevonás}
        belharciAktív={hc.belharciAktív}
        véFlash={véFlash}
        onTámInfoClick={info => setNyitott({ t: 'támInfo', info })}
        onFegyverInfoClick={result => setNyitott({ t: 'fegyverInfo', result })}
      />

      <div className="harc-section">
        <EpTable
          ÉP={hc.épValue}
          kategóriák={data.konstansok.sebesülés_kategóriák_száma}
          onSebCountChange={setSebCount}
          ftEnyhítés={calcFtEnyhítés(karakter.képzettségek, data.konstansok.fájdalomtűrés_enyhítés)}
          téLevonások={hc.téLevonások}
          onNavigate={hasFt ? handleNavigateToFt : undefined}
          sebzések={session.sebzések}
          onSebzésekChange={handleSebzésekChange}
          fpCsere={fortélyCélérték(data, karakter, 'seb_fp_csere', session)}
          fpCsereMin={data.konstansok.harc_feloldás.elpusztíthatatlan_min_seb}
          gameMode={gameMode}
          {...(lényReg?.vé_teljes || lényReg?.ép ? { onKörEleje: handleKörEleje, körElejeTiltva: !körEleje.vé && !körEleje.ép && !körEleje.fp } : {})}
        />
        {setKarakter && <RegeneracioSection key={karakter.uid} karakter={karakter} setKarakter={setKarakter} pushUndo={pushUndo} gameMode={!!gameMode} />}
      </div>

      <HarcReszletek
        karakter={karakter}
        session={session}
        data={data}
        fegyverResults={hc.fegyverResults}
        kétkezesResult={hc.kétkezesResult}
        fogásResult={hc.fogásResult}
        taktikaMods={hc.taktikaMods}
        helyzetMods={hc.helyzetMods}
        fortelyMods={hc.fortelyMods}
        téLevonás={téLevonás}
        pajzsVÉ={hc.pajzsVÉ}
        páncélMGT={hc.páncélMGT}
        merevvértBüntetés={hc.merevvértBüntetés}
      />

      <HarcPopups
        session={session}
        showVéHistory={nyitott?.t === 'véHistory'}
        támInfo={nyitott?.t === 'támInfo' ? nyitott.info : null}
        onVéReset={() => { changeVé(0, true); bezár(); }}
        onCloseAll={bezár}
      />

      {nyitott?.t === 'ké' && (
        <KeDobasPopup data={data} karakter={karakter} session={session} setSession={setSession} pushUndo={pushUndo} onClose={handleKéDobásClose} />
      )}

      {nyitott?.t === 'fegyverInfo' && (
        <FegyverInfoPopup result={nyitott.result} karakter={karakter} data={data} onClose={bezár} />
      )}

      {véSzorzóInfo !== null && (
        <VeSzorzoInfoPopup alap={véSzorzóInfo} szorzó={hc.véVeszSzorzó} forrás={hc.véVeszSzorzóForrás} onClose={() => setVéSzorzóInfo(null)} />
      )}

      {nyitott?.t === 'támadó' && aktívTÉ != null && (
        <TamadoDobasPopup
          té={aktívTÉ}
          sp={aktívSP ?? 0}
          átütés={sebző?.Átütés ?? 0}
          módok={sebző?.módok}
          fegyverNév={sebző?.fegyver_név}
          páncélMátrix={data.sebzésjellegPáncélMátrix}
          fegyverExtrák={aktívFegyverDef?.extrák}
          extrakInfoLista={extrakTámadó}
          extraDefs={data.fegyverExtrák}
          extraKontextus={hc.extraKontextus}
          dobásInfo={dobásInfo()}
          véCsökkentésAlap={data.konstansok.vé_csökkentés_alap}
          véCsökkenésTalálatnál={data.konstansok.vé_csökkenés_találatnál}
          véCsökkentésSzorzó={véCsökkentésSzorzó}
          véCsökkentésSzorzóForrás={véCsökkentésSzorzóForrás}
          helyzetVéCsökkentés={hc.helyzetVéCsökkentés}
          data={data}
          karakter={karakter}
          session={session}
          setSession={setSession}
          pushUndo={pushUndo}
          onClose={handleTamadoClose}
        />
      )}

      {nyitott?.t === 'fárasztás' && fárasztásEredmény && (
        <VeCsokkentesPopup
          k20={0}
          kijelölt={sessionFegyverviszony(session, data)}
          alapTáblázat={data.konstansok.vé_csökkentés_alap}
          taktikaVéCsökkentés={fárasztásEredmény}
          taktikaCím="Fárasztás taktika"
          onClose={bezár}
        />
      )}

      {nyitott?.t === 'teljesVédekezés' && teljesVédekezésDef && (
        <TiltvaInfoPopup
          cím="Teljes védekezés taktika"
          szöveg={teljesVédekezésDef.megjegyzés ?? ''}
          onFelülbírál={() => setNyitott({ t: fárasztásDef ? 'fárasztás' : 'támadó' })}
          onClose={bezár}
        />
      )}

      {nyitott?.t === 'harcképtelen' && (
        <TiltvaInfoPopup cím="Harcképtelen" szöveg={harcképtelenSzöveg(session, data)} források={harcképtelen}
          onFelülbírál={() => setNyitott(nyitott.tovább)} onClose={bezár} />
      )}

      {nyitott?.t === 'manőverTiltva' && (
        <TiltvaInfoPopup cím="Manőver nem végezhető" szöveg="Csak védekező félként vehetsz részt egy manőverben."
          források={manőverTiltók} onFelülbírál={() => setNyitott(nyitott.tovább)} onClose={bezár} />
      )}

      {nyitott?.t === 'fegyverfogás' && (
        <HarcFegyverfogas
          data={data} karakter={karakter} session={session}
          onSelect={(patch) => { pushUndo(`Fogás: ${patch.fegyverfogás}`, [{ field: 'session', prev: session }]); setSession(s => ({ ...s, ...patch })); bezár(); }}
          onClose={bezár}
        />
      )}

      {nyitott?.t === 'páncélInfo' && setKarakter && (
        <PancelInfoPopup
          karakter={karakter}
          sfé_fizikai={hc.sfé_fizikai}
          sfé_energia={hc.sfé_energia}
          mgt={hc.páncélMGT}
          lefedettség={hc.páncélLefedettség}
          setKarakter={setKarakter}
          onClose={bezár}
        />
      )}

      {hint && <div className="he-hint">{hint}</div>}

      {(nyitott?.t === 'manőverMód' || nyitott?.t === 'manőverLista') && (
        <ManoverPicker
          fázis={nyitott.t === 'manőverMód' ? 'mód' : 'lista'}
          manoverek={data.manoverek}
          onMód={mód => setNyitott({ t: 'manőverLista', mód })}
          onPick={m => {
            const mód = nyitott.t === 'manőverLista' ? nyitott.mód : 'aktív';
            // Harcképtelen: aktív manővert nem hajthatsz végre (info); passzívnál az Ellenpróba marad (ManoverDobasPopup).
            const tovább: HarcPopup = { t: 'manőver', manőver: m, mód };
            setNyitott(mód !== 'aktív' ? tovább
              : harcképtelen.length ? { t: 'harcképtelen', tovább }
              : manőverTiltók.length ? { t: 'manőverTiltva', tovább } : tovább);
          }}
          onClose={bezár}
          hiány={nyitott.t === 'manőverLista' && nyitott.mód === 'aktív'
            ? m => helyzetKövetelményHiány(m.követelmények, karakter, data, session) : undefined}
        />
      )}

      {nyitott?.t === 'manőver' && (
        <ManoverDobasPopup
          manőver={nyitott.manőver}
          mód={nyitott.mód}
          karakter={karakter}
          session={session}
          setSession={setSession}
          data={data}
          manőverAlap={hc.manőverAlap}
          aktívTÉ={aktívTÉ}
          aktívVÉ={aktívVÉ}
          téHatások={dobásInfo().téHatások}
          ellenpróbaHatások={collectManőverEllenpróbaHatások(session, karakter, data, hc.feltételTeljesül)}
          fegyverExtrák={extrakManőver}
          extraDefs={data.fegyverExtrák}
          extraKontextus={hc.extraKontextus}
          onTéDobás={(té, vé_csökkentés) => setSession(prev => ({ ...prev, té_dobások: pushTéDobás(prev.té_dobások ?? [], { té, vé_csökkentés }) }))}
          harcképtelen={harcképtelen.length > 0}
          onClose={bezár}
        />
      )}
    </div>
  );
}
