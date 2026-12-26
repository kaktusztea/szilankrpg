import { aktívTávfegyver, ALKALMI_TÁRGY_ID, alkalmatlanId } from '../../engine/fegyver-id';
import { Ikon } from '../common/Ikon';
import { aktívStátuszIdk } from '../../engine/statusz';
import { useState, useCallback, useEffect, useMemo } from 'react';
import { harciKepzDisplayName, calcMaxCM } from '../../engine/harc/harcertekek-helpers';
import { képzKulcs } from '../../engine/azonosito';
import type { TavharcProps, VirtuálisFegyver, TavharcPopupState } from './types';
import { getAlkalmatlanInfo, getAktívTfDef, távharcSession, getFortélyCÉ, calcCÉBontás, calcExtraCÉ, calcTámadásLabel, calcVÉ, calcÚjratöltésEnyhítés, calcSzorzóÖsszeg, calcTávSP } from '../../engine/tavharc/tavharc-calc';
import { getMfFok } from '../../engine/tavharc/mesterfegyver-calc';
import { collectCéDobásInfo, netElőnySzint, collectDobásInfo, távjellegMátrixKulcs, harcképtelenForrások } from '../../engine/harc/combat-roll-info';
import { TiltvaInfoPopup, harcképtelenSzöveg } from '../dobas/TiltvaInfoPopup';
import { buildAktívFeltételek } from '../../engine/feltetelek';
import { TavharcLoveskiteres } from './TavharcLoveskiteres';
import { TavharcFegyverLista } from './TavharcFegyverLista';
import { TavharcGameSelector } from './TavharcGameSelector';
import { TavharcKalkulator } from './TavharcKalkulator';
import { TavharcReszletek } from './TavharcReszletek';
import { TavharcPopups } from './TavharcPopups';
import { TavharcKepzettsegekSection } from './TavharcKepzettsegekSection';
import { DeleteConfirmPopup } from '../DeleteConfirmPopup';
import { CélzóDobasPopup } from './CelzoDobasPopup';
import './TavharcScreen.css';
import { HarciKepzettsegSzintPopup } from '../common/HarciKepzettsegSzintPopup';

export function TavharcScreen({ data, karakter, session, setSession, setKarakter, pushUndo, képzettségek, setKépzettségek, gameMode, pendingDobás, onPendingDobásConsumed }: TavharcProps) {
  const k = karakter;
  const konstansok = data.konstansok;
  const szorzok = data.tavharcSzorzok;

  // --- Fegyver info ---
  const alkalmatlan = getAlkalmatlanInfo(k, data);
  const tfDef = getAktívTfDef(k, session, data, alkalmatlan);
  const tfPeldany = aktívTávfegyver(k, session);

  // --- Célzó dobás popup ---
  const [showCéDobás, setShowCéDobás] = useState(false);
  // Harcképtelen (md/081): a CÉ dobás helyett info popup.
  const harcképtelenRaw = useMemo(() => harcképtelenForrások(session, karakter, data), [session, karakter, data]);
  // „Felülbírál" (KM mégis engedi): a megnyitott CÉ dobás erejéig, bezáráskor visszaáll.
  const [felülbírálva, setFelülbírálva] = useState(false);
  const harcképtelen = felülbírálva ? [] : harcképtelenRaw;

  // ProbaHub CÉ chip: no direct roll (multipliers must be set first) - flash the CÉ-SP-VÉ box instead.
  // Counter so a repeated chip click re-triggers the animation (used as the box key).
  const [céFlash, setCéFlash] = useState(0);
  useEffect(() => {
    if (pendingDobás !== 'célzó') return;
    setCéFlash(n => n + 1);
    onPendingDobásConsumed?.();
  }, [pendingDobás, onPendingDobásConsumed]);

  // --- CÉ bontás ---
  // Per-fegyver CÉ-Idea delta (Modell 2, spec §17): az aktív példány Ideája a idea_default-tól eltérve
  // módosít 1:1 a CÉ-hez. A v2 CÉ a idea_default-ot MÁR tartalmazza.
  const ideaDelta = (tfPeldany?.idea ?? 0) - (tfDef?.idea_default ?? 0);
  const fortélyCÉ = getFortélyCÉ(k, data, session, tfPeldany?.alap);
  const bontás = calcCÉBontás(k, data, session, tfDef, ideaDelta, fortélyCÉ);
  // MF-kulcs: mint a calcCÉBontás (az aktív példány alapja; virtuális fegyvernél üres → nincs MF).
  const távSP = calcTávSP(k, data, tfDef, tfPeldany?.alap ?? '');

  // --- MF ---
  const mfFok = tfPeldany ? getMfFok(k, tfPeldany.alap) : 0;

  // --- Támadás ---
  const gyorsaság = k.tulajdonságok.gyorsaság ?? 0;
  const sebesség = tfDef?.Sebesség ?? -1;
  const újratöltésEnyhítés = calcÚjratöltésEnyhítés(session, k);
  const támadásLabel = bontás.isMágikus ? '-' : calcTámadásLabel({ harcmodorSzint: bontás.harcmodorSzint, gyorsaság, sebesség, újratöltésEnyhítés, alapTámadás: konstansok.nyílpuska_alap_támadás, tár: tfDef?.tár });

  // --- Távolság & VÉ ---
  const [távolság, setTávolság] = useState(10);
  const cella = Math.ceil(távolság / bontás.osztó);

  // Alkalmatlan weapon / Alkalmi tárgy: its hajítás helyzet applies automatically (not stored in the session).
  const ts = távharcSession(k, session, data, alkalmatlan);
  const extraKontextus = {
    aktívFeltételek: buildAktívFeltételek(ts, data),
    fortélyFokok: new Map(k.fortélyok.map(f => [f.id, f.fok])),
    fegyverMfFok: mfFok,
    cella,
    aktívStátuszok: aktívStátuszIdk(session.aktív_státuszok),
    aktívManőver: session.aktív_manőver || undefined,
  };
  const extraCÉ = calcExtraCÉ(tfDef, data, extraKontextus);
  const cé = bontás.cé + extraCÉ;

  // --- Szorzók (grouped) ---
  const [szorzóState, setSzorzóState] = useState({
    célMozgásId: szorzok.célpont_mozgás[0]?.id ?? 1,
    lövészMozgásId: szorzok.lövész_mozgás[0]?.id ?? 1,
    méretId: szorzok.célpont_méret.find(m => m.szorzó === 0)?.id ?? 4,
    észlelhetőségId: szorzok.észlelhetőség[0]?.id ?? 0,
    szélId: szorzok.szél[0]?.id ?? 0,
  });

  const szorzóÖsszeg = calcSzorzóÖsszeg(szorzok, szorzóState);

  const vé = calcVÉ(szorzóÖsszeg, cella);
  const onSzorzóChange = useCallback((key: keyof typeof szorzóState, id: number) => {
    setSzorzóState(s => ({ ...s, [key]: id }));
  }, []);

  // --- Virtuális fegyver lista ---
  const összesFegyver: VirtuálisFegyver[] = [
    ...k.távfegyverek.map(tf => ({ id: tf.id, alap: tf.alap, locked: false })),
    ...alkalmatlan.nevek.map(név => ({ id: alkalmatlanId(név), alap: név, locked: true })),
    ...(alkalmatlan.alkalmiTárgyNév ? [{ id: ALKALMI_TÁRGY_ID, alap: alkalmatlan.alkalmiTárgyNév, locked: true }] : []),
  ];

  // --- Popup state (grouped) ---
  const [popup, setPopup] = useState<TavharcPopupState>({ mfTarget: null, deleteTarget: null, ideaPopup: null, távolságPopup: false });
  const closePopup = useCallback((key: keyof TavharcPopupState) => {
    setPopup(s => ({ ...s, [key]: key === 'mfTarget' || key === 'deleteTarget' || key === 'ideaPopup' ? null : false }));
  }, []);

  // --- Képzettség popup state ---
  const [kepzSzintTarget, setKepzSzintTarget] = useState<string | null>(null);
  const [deleteKepzTarget, setDeleteKepzTarget] = useState<string | null>(null);

  return (
    <div className="screen tavharc-screen">
      <h2><Ikon név="távharc" /> Távharc</h2>

      <TavharcKepzettsegekSection
        data={data} karakter={karakter} képzettségek={képzettségek} setKépzettségek={setKépzettségek}
        gameMode={gameMode}
        onDeleteKepz={név => setDeleteKepzTarget(név)}
        onKepzSzint={név => setKepzSzintTarget(név)}
      />

      {!gameMode && (
        <TavharcFegyverLista
          data={data} karakter={karakter} session={session} setSession={setSession} setKarakter={setKarakter} pushUndo={pushUndo} képzettségek={képzettségek} setKépzettségek={setKépzettségek} gameMode={gameMode}
          onMfTarget={i => setPopup(s => ({ ...s, mfTarget: i }))}
          onDeleteTarget={i => setPopup(s => ({ ...s, deleteTarget: i }))}
          onIdeaPopup={i => setPopup(s => ({ ...s, ideaPopup: i }))}
        />
      )}

      {gameMode && (
        <TavharcGameSelector összesFegyver={összesFegyver} setSession={setSession} mfFok={mfFok} idea={tfPeldany?.idea ?? 0} isMágikus={bontás.isMágikus}
          karakter={k} data={data} session={session} />
      )}

      {tfDef && gameMode && (
        <TavharcKalkulator
          cé={cé} vé={vé} sp={távSP.sp} támadásLabel={támadásLabel} szorzóÖsszeg={szorzóÖsszeg} cella={cella} távolság={távolság}
          szorzok={szorzok} szorzóState={szorzóState} onSzorzóChange={onSzorzóChange}
          onTávolságPopup={() => setPopup(s => ({ ...s, távolságPopup: true }))}
          onCéDobás={() => setShowCéDobás(true)} céFlash={céFlash}
          karakter={k} data={data}
        />
      )}

      {gameMode && !tfDef && (
        <TavharcLoveskiteres karakter={k} data={data} />
      )}

      {!tfDef && összesFegyver.length === 0 && gameMode && (
        <p className="th-no-fegyver">Nincs távfegyver felvéve</p>
      )}

      <TavharcReszletek bontás={bontás} extraCÉ={extraCÉ} gameMode={gameMode} karakter={karakter} setKarakter={setKarakter} pushUndo={pushUndo} maxCM={calcMaxCM(data, karakter.tsz)} />

      <TavharcPopups
        karakter={karakter} data={data} session={session} setKarakter={setKarakter}
        popup={popup} closePopup={closePopup}
        távolság={távolság} setTávolság={setTávolság}
        osztó={bontás.osztó}
      />

      {kepzSzintTarget && (
        <HarciKepzettsegSzintPopup data={data} kulcs={kepzSzintTarget} képzettségek={képzettségek} setKépzettségek={setKépzettségek}
          onDone={() => setKepzSzintTarget(null)} />
      )}

      {deleteKepzTarget && (
        <DeleteConfirmPopup
          label={harciKepzDisplayName(data, deleteKepzTarget)}
          buttonText="Képzettség törlése"
          onConfirm={() => { setKépzettségek(prev => prev.filter(kp => képzKulcs(kp) !== deleteKepzTarget)); setDeleteKepzTarget(null); }}
          onClose={() => setDeleteKepzTarget(null)}
        />
      )}

      {showCéDobás && harcképtelen.length > 0 && (
        <TiltvaInfoPopup cím="Harcképtelen" szöveg={harcképtelenSzöveg(session, data)} források={harcképtelen}
          onFelülbírál={() => setFelülbírálva(true)} onClose={() => setShowCéDobás(false)} />
      )}

      {showCéDobás && harcképtelen.length === 0 && (() => {
        // ponytail: a távharci gyűjtés a feltétel-kiértékelőt nem kapja meg (nincs calcHarcComputed a fülön) → a
        // computed- / tulajdonság-forrású strukturált feltétel (pl. páncél_merev) itt mindig hamis; a "prefix:érték"
        // és a session-mezős feltétel működik. Ma egyetlen távharci kocka-hatás sem ilyen. Ha lesz: a collectDobásInfo
        // 5. paramétere már kész (közelharc: hc.feltételTeljesül), a collectCéDobásInfo-nak is kell + kiértékelő-helper.
        const céInfo = collectCéDobásInfo(ts, k, data);
        const dobásInfo = collectDobásInfo(ts, k, data);
        // SP_NINCS (-99) változatlanul átmegy: a SebzesPopup maga ismeri fel → "nem sebez".
        const fegyverÁtütés = tfDef?.Átütés ?? 0;
        // Ellenfél-páncél választó (ugyanaz, mint a közelharci Sebzésnél): a sebzésjelleg betűjét
        // (S/V/Z) a mátrix teljes-szavas kulcsára képezzük. `spec` → nincs mátrix-interakció.
        const jelleg = tfDef ? távjellegMátrixKulcs(tfDef.sebzésjelleg) : undefined;
        return (
          <CélzóDobasPopup
            cé={cé}
            vé={vé}
            sp={távSP.sp}
            spBónuszok={távSP.bónuszok}
            átütés={fegyverÁtütés}
            céHatások={céInfo.céHatások}
            céMegjegyzések={céInfo.céMegjegyzések}
            sebzésHatások={dobásInfo.sebzésHatások}
            defaultSzint={netElőnySzint(céInfo.céHatások)}
            jelleg={jelleg}
            páncélMátrix={jelleg ? data.sebzésjellegPáncélMátrix : undefined}
            fegyverExtrák={(tfDef?.extrák ?? []).map(id => ({ id }))}
            extraDefs={data.fegyverExtrák}
            extraKontextus={extraKontextus}
            data={data} karakter={k} session={session} setSession={setSession} pushUndo={pushUndo}
            onClose={() => { setShowCéDobás(false); setFelülbírálva(false); }}
          />
        );
      })()}
    </div>
  );
}
