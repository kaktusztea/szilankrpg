import type { TéDobás } from '../../engine/types';
import { collectDobásInfo, collectManőverEllenpróbaHatások } from '../../engine/harc/combat-roll-info';
import type { harcFejlécÉrtékek } from '../../engine/harc/harc-fejlec-calc';
import { helyzetKövetelményHiány, kézbenLévőExtrák } from '../../engine/harc/manover';
import type { FegyverResult } from '../../engine/harc/types';
import { sessionFegyverviszony } from '../../engine/taktika/helyzet-helpers';
import { Ikon } from '../common/Ikon';
import { ManoverDobasPopup } from '../dobas/ManoverDobasPopup';
import { harcképtelenSzöveg, TiltvaInfoPopup } from '../dobas/TiltvaInfoPopup';
import { VeCsokkentesPopup } from '../dobas/VeCsokkentesPopup';
import { PopupOverlay } from '../PopupOverlay';
import { pushDobás, pushTéDobás } from './DobasPopup';
import { FegyverInfoPopup } from './FegyverInfoPopup';
import { HarcFegyverfogas } from './HarcFegyverfogas';
import { KeDobasPopup } from './KeDobasPopup';
import { ManoverPicker } from './ManoverPicker';
import { PancelInfoPopup } from './PancelInfoPopup';
import { TamadoDobasPopup } from './TamadoDobasPopup';
import type { HarcBaseProps } from './types';
import type { HarcPopup, HarcPopupÁllapot } from './useHarcPopup';
import './HarcPopups.css';

interface Props extends HarcBaseProps {
  popup: HarcPopupÁllapot;
  fejléc: ReturnType<typeof harcFejlécÉrtékek>;
  onVéReset: () => void;
  /** A Támadó dobás carried to its end (recorded in the history). */
  onTámadás: () => void;
}

function VeHistoryPopup({ történet, onReset, onClose }: { történet: number[]; onReset: () => void; onClose: () => void }) {
  return (
    <PopupOverlay onClose={onClose} centerText>
      <label className="harc-popup-label">VÉ csökkenés történet</label>
      <div className="harc-popup-text ve-history-list">
        {történet.length === 0 ? '-' : történet.map((v, i) => <span key={i}>{v > 0 ? `+${v}` : String(v)}</span>)}
      </div>
      {/* Quiet (outline) danger button: this popup is mainly for viewing */}
      <button type="button" className="btn-halvany-veszely ve-history-reset" onClick={onReset}><Ikon név="reset" />Visszaállítás</button>
    </PopupOverlay>
  );
}

/** Harckeret breakdown behind the attack count of the weapon table. */
function TamInfoPopup({ result: r, onClose }: { result: FegyverResult; onClose: () => void }) {
  const részek = [
    { érték: r.hk_harcmodor, szöveg: ` + ${r.hk_harcmodor} (Harcmodor)` },
    { érték: r.hk_gyorsaság, szöveg: ` + ${r.hk_gyorsaság} (Gyorsaság)` },
    { érték: r.hk_fortély, szöveg: ` + ${r.hk_fortély} (fortély)` },
    { érték: r.hk_mgt, szöveg: ` -${r.hk_mgt} (MGT)` },
  ].filter(rész => rész.érték !== 0);
  return (
    <PopupOverlay onClose={onClose}>
      <label className="harc-popup-label">{r.fegyver_név}</label>
      <div className="harc-popup-col">
        <span>Sebesség: {r.sebesség}</span>
        <span>Harckeret: {r.harckeret}</span>
        {részek.map(({ szöveg }) => <span key={szöveg} className="harc-popup-detail">{szöveg}</span>)}
      </div>
    </PopupOverlay>
  );
}

function TamadoPopup({ popup, fejléc, onTámadás, ...props }: Props) {
  const { data, karakter, session, setSession } = props;
  const { hc, aktívTÉ, aktívSP, sebző, sebzőDef } = fejléc;
  if (aktívTÉ == null) return null;

  function lezár(eredmény: TéDobás | null) {
    popup.bezár();
    if (eredmény === null) return;
    onTámadás();
    setSession(prev => ({ ...prev, té_dobások: pushTéDobás(prev.té_dobások ?? [], eredmény) }));
  }
  return (
    <TamadoDobasPopup
      data={data} karakter={karakter} session={session} setSession={setSession} pushUndo={props.pushUndo}
      té={aktívTÉ} sp={aktívSP ?? 0} átütés={sebző?.Átütés ?? 0} módok={sebző?.módok} fegyverNév={sebző?.fegyver_név}
      fegyverExtrák={sebzőDef?.extrák}
      // Extrák gomb: a sebző fegyver mellett a bal kéz (hárító) és a használt pajzs extrái is, forrással;
      // a másik tárgy sebzésre ható aktív extrái kimaradnak (a Manőver ablak a teljes listát kapja).
      extrakInfoLista={kézbenLévőExtrák(sebzőDef, karakter, session, data, true)}
      extraKontextus={hc.extraKontextus}
      dobásInfo={collectDobásInfo(session, karakter, data, sebzőDef, hc.feltételTeljesül)}
      véCsökkentésSzorzó={popup.taktika.véCsökkentésSzorzó}
      véCsökkentésSzorzóForrás={popup.taktika.véCsökkentésSzorzóForrás}
      helyzetVéCsökkentés={hc.helyzetVéCsökkentés}
      onClose={lezár}
    />
  );
}

function ManoverPopup({ popup, fejléc, nyitott, ...props }: Props & { nyitott: Extract<HarcPopup, { t: 'manőver' }> }) {
  const { data, karakter, session, setSession } = props;
  const { hc, aktívTÉ, aktívVÉ, sebzőDef } = fejléc;
  return (
    <ManoverDobasPopup
      manőver={nyitott.manőver} mód={nyitott.mód} data={data} karakter={karakter} session={session} setSession={setSession}
      manőverAlap={hc.manőverAlap} aktívTÉ={aktívTÉ} aktívVÉ={aktívVÉ}
      téHatások={collectDobásInfo(session, karakter, data, sebzőDef, hc.feltételTeljesül).téHatások}
      ellenpróbaHatások={collectManőverEllenpróbaHatások(session, karakter, data, hc.feltételTeljesül)}
      fegyverExtrák={kézbenLévőExtrák(sebzőDef, karakter, session, data)}
      sebzőExtrák={sebzőDef?.extrák}
      extraKontextus={hc.extraKontextus}
      onTéDobás={(té, vé_csökkentés) => setSession(prev => ({ ...prev, té_dobások: pushTéDobás(prev.té_dobások ?? [], { té, vé_csökkentés }) }))}
      harcképtelen={popup.harcképtelen.length > 0}
      onClose={popup.bezár}
    />
  );
}

/** The one open popup of the Harc tab (`useHarcPopup`). */
export function HarcPopups(props: Props) {
  const { popup, fejléc: { hc }, data, karakter, session, setSession, setKarakter, pushUndo } = props;
  const { nyitott, nyit, bezár, taktika } = popup;
  if (!nyitott) return null;

  /** Only a roll that was carried through goes into the history. */
  function kéLezár(eredmény: number | null) {
    bezár();
    if (eredmény != null) setSession(prev => ({ ...prev, ké_dobások: pushDobás(prev.ké_dobások ?? [], eredmény) }));
  }

  switch (nyitott.t) {
    case 'véHistory':
      return <VeHistoryPopup történet={session.vé_history} onReset={() => { props.onVéReset(); bezár(); }} onClose={bezár} />;
    case 'támInfo':
      return <TamInfoPopup result={nyitott.result} onClose={bezár} />;
    case 'fegyverInfo':
      return <FegyverInfoPopup result={nyitott.result} karakter={karakter} data={data} onClose={bezár} />;
    case 'ké':
      return <KeDobasPopup data={data} karakter={karakter} session={session} setSession={setSession} pushUndo={pushUndo} onClose={kéLezár} />;
    case 'támadó':
      return <TamadoPopup {...props} />;
    case 'fárasztás':
      return taktika.fárasztásEredmény && (
        <VeCsokkentesPopup k20={0} kijelölt={sessionFegyverviszony(session, data)} alapTáblázat={data.konstansok.vé_csökkentés_alap}
          taktikaVéCsökkentés={taktika.fárasztásEredmény} taktikaCím="Fárasztás taktika" onClose={bezár} />
      );
    case 'teljesVédekezés':
      return (
        <TiltvaInfoPopup cím="Teljes védekezés taktika" szöveg={taktika.teljesVédekezésDef?.megjegyzés ?? ''}
          onFelülbírál={() => nyit({ t: popup.támadásFajta })} onClose={bezár} />
      );
    case 'harcképtelen':
      return (
        <TiltvaInfoPopup cím="Harcképtelen" szöveg={harcképtelenSzöveg(session, data)} források={popup.harcképtelen}
          onFelülbírál={() => nyit(nyitott.tovább)} onClose={bezár} />
      );
    case 'manőverTiltva':
      return (
        <TiltvaInfoPopup cím="Manőver nem végezhető" szöveg="Csak védekező félként vehetsz részt egy manőverben."
          források={popup.manőverTiltók} onFelülbírál={() => nyit(nyitott.tovább)} onClose={bezár} />
      );
    case 'fegyverfogás':
      return (
        <HarcFegyverfogas data={data} karakter={karakter} session={session} onClose={bezár}
          onSelect={patch => {
            pushUndo(`Fogás: ${patch.fegyverfogás}`, [{ field: 'session', prev: session }]);
            setSession(s => ({ ...s, ...patch }));
            bezár();
          }} />
      );
    case 'páncélInfo':
      return setKarakter && (
        <PancelInfoPopup konstansok={data.konstansok} karakter={karakter} sfé_fizikai={hc.sfé_fizikai} sfé_energia={hc.sfé_energia}
          mgt={hc.páncélMGT} lefedettség={hc.páncélLefedettség} setKarakter={setKarakter} onClose={bezár} />
      );
    case 'manőverMód':
      return <ManoverPicker fázis="mód" manoverek={data.manoverek} onMód={mód => nyit({ t: 'manőverLista', mód })} onClose={bezár} />;
    case 'manőverLista':
      return (
        <ManoverPicker fázis="lista" manoverek={data.manoverek} onPick={manőver => popup.nyitManőver(manőver, nyitott.mód)} onClose={bezár}
          hiány={nyitott.mód === 'aktív' ? m => helyzetKövetelményHiány(m.követelmények, karakter, data, session) : undefined} />
      );
    case 'manőver':
      return <ManoverPopup {...props} nyitott={nyitott} />;
  }
}
