import { useState } from 'react';
import type { Karakter, Session, SetSession } from '../../engine/types';
import type { GameData } from '../../engine/data-loader';
import { célPajzsExtra, type ExtraKontextus } from '../../engine/extrak-info-calc';
import type { DobásHatás, DobásMegjegyzés } from '../../engine/harc/combat-roll-info';
import type { ManoverEntry } from '../../engine/data-types';
import type { Mód } from '../../engine/harc/manover';
import { PopupOverlay } from '../PopupOverlay';
import { useCélPajzs } from './CelPajzsSav';
import { ExtrakInfo } from './ExtrakInfo';
import { LekerulGomb } from './LekerulGomb';
import { ManoverKovetelmenyLepes, ManoverMpLepes, ManoverVegeredmeny } from './ManoverDobasReszek';
import { ManoverEllenemPicker, ManoverMegszakitas, ManoverSzitPicker, ManoverTePopup } from './ManoverAlPopupok';
import { ManoverFazisok } from './ManoverFazisTorzs';
import { ManoverFejlecChip } from './ManoverFazisReszek';
import { mondatokraTörve } from './TiltvaInfoPopup';
import { useManőverFolyamat, type ManőverFolyamat } from './useManoverFolyamat';
import './dobas.css';
import './manover-dobas.css';

interface Props {
  manőver: ManoverEntry;
  mód: Mód;
  karakter: Karakter;
  session: Session;
  setSession: SetSession;
  data: GameData;
  /** Manőver Alap - kanonikus érték a reactive engine-ből (rules.json: manőver_alap). */
  manőverAlap: number;
  /** Aktív fegyver TÉ - ugyanaz, mint a Támadó dobásé (fegyver, MF, fortély, taktika, helyzet, státusz); passzív módban a Megakasztásé
   *  (`megakasztásTÉ`: több-támadás levonás nélkül). */
  aktívTÉ: number | null;
  /** Aktív fegyver VÉ - ugyanaz, mint a Harc fülé (fegyver/pajzs, taktika, helyzet, VÉ-csökkenés). */
  aktívVÉ: number | null;
  /** Aktív TÉ-dobás hatások (helyzet/státusz Előny/Hátrány) - kezdőszint + forrás-sor, mint a Támadó dobásnál. */
  téHatások?: DobásHatás[];
  /** Own Manőver Ellenpróba E/H sources (every active source with `cél: manőver_ellenpróba`) - added to the Normál requirement-miss Hátrány, clamp [-2,+2]. */
  ellenpróbaHatások?: DobásHatás[];
  /** Az „Extrák" gomb listája: a kézben lévő tárgyak (sebző fegyver, bal kéz, pajzs) extrái, forrással + definíciók + kontextus. */
  fegyverExtrák?: { id: string; forrás?: string }[];
  /** A sebző fegyver extrái - a pajzs elleni TÉ bónuszhoz (Végrehajtás, passzív Megakasztás). */
  sebzőExtrák?: { id: string }[];
  extraKontextus?: ExtraKontextus;
  /** A sikertelen manőver (V dobás, ha volt) + a fix VÉ-csökkentésének a TÉ-chip history-ba vezetése
   *  (ugyanaz a `té_dobások` tömb, mint a Támadó dobásnál - a megjelenített érték az ellenfélé). */
  onTéDobás?: (té: number | undefined, vé_csökkentés: number) => void;
  /** Harcképtelen (md/081, `harcképtelenForrások`): passzív módban a Megakasztás / Végrehajtás kimarad, csak az Ellenpróba. */
  harcképtelen?: boolean;
  /** Nem támadhat (`tiltók('té_dobás')`): passzív módban a Megakasztás kimarad (md/066_04). */
  támadásTiltók?: DobásMegjegyzés[];
  onClose: () => void;
}

/** Why some phases are left out, and the passive side's "Ellenem" switch. */
function Könnyítések({ m, onEllenem }: { m: ManőverFolyamat; onEllenem: () => void }) {
  const { könnyítések, ellenem, fázisHaladás } = m;
  return (
    <>
      {könnyítések.length > 0 && (
        <div className="manover-konnyites-chip">
          {könnyítések.map(h => h.név).join(' + ')}: {könnyítések[könnyítések.length - 1].manőver_könnyítés.infó}
        </div>
      )}

      {m.harcképtelenKönnyítés && (
        <div className="manover-konnyites-chip">
          Harcképtelen: a Megakasztás automatikus kudarc, a Végrehajtás automatikus siker (az ellenfélé) - csak az Ellenpróbát dobod
        </div>
      )}

      {m.megakasztásTiltók.length > 0 && (
        <div className="manover-konnyites-chip">
          Nem támadhatsz, nincs Megakasztásod. {m.megakasztásTiltók.map(t => mondatokraTörve(`${t.forrás}: ${t.szöveg}`)[0]).join(' ')}
        </div>
      )}

      {/* Rare case (md/066_03): a small pill, only while it can still be changed or is set. */}
      {!m.aktív && (!fázisHaladás || ellenem !== null) && (
        <div className="dobas-kapszulak manover-ellenem">
          <button type="button" className="dobas-kapszula" disabled={fázisHaladás} onClick={onEllenem}
            title="Meglepetés: nincs Megakasztás · Orvtámadás: csak Ellenpróba · mindkettő: nincs ellen-MP">
            Ellenem <span className="dobas-kapszula-db">{ellenem?.név ?? 'alap'}</span>
          </button>
        </div>
      )}
    </>
  );
}

/** The button of the result bar: book the VÉ loss of a failed manőver, or set the harci helyzet changes of a successful one. */
function VégeredményAkció({ m, onVéCsökkentés }: { m: ManőverFolyamat; onVéCsökkentés: () => void }) {
  const { véCsökkentés, helyzet, végeredmény } = m;
  if (véCsökkentés > 0) {
    return (
      <button type="button" className="manover-ve-csokk-btn manover-ve-csokk-pulse" onClick={onVéCsökkentés}>
        Ellenfél VÉ csökkentés: {véCsökkentés}
      </button>
    );
  }
  if (!helyzet.alkalmazva && (végeredmény !== 'sikeres' || helyzet.változás.length === 0)) return null;
  return (
    <button type="button" className="manover-ve-csokk-btn" disabled={helyzet.alkalmazva} onClick={helyzet.alkalmaz}>
      {helyzet.alkalmazva ? 'Harci helyzet beállítva' : `Harci helyzet: ${helyzet.változás.join(', ')}`}
    </button>
  );
}

export function ManoverDobasPopup({
  manőver, mód, karakter, session, setSession, data, manőverAlap, aktívTÉ: alapTÉ, aktívVÉ, téHatások = [], ellenpróbaHatások = [],
  fegyverExtrák, sebzőExtrák, extraKontextus, onTéDobás, harcképtelen = false, támadásTiltók = [], onClose,
}: Props) {
  const { bónusz: pajzsBónusz, bónuszok: extraBónuszok, kontextus: pajzsKontextus, sáv: pajzsSáv } = useCélPajzs(session, data, sebzőExtrák, extraKontextus, mód === 'passzív');
  const aktívTÉ = alapTÉ != null ? alapTÉ + pajzsBónusz : null;
  const m = useManőverFolyamat({ manőver, mód, karakter, session, setSession, data, manőverAlap, aktívTÉ, téHatások, ellenpróbaHatások, harcképtelen, támadásTiltók });
  const { mp, követelmény, szit, végeredmény } = m;
  const folyamatban = végeredmény === 'folyamatban';
  // The TÉ-by-shield extra is listed only where the "Ellenfél pajzsa" bar shows: own Végrehajtás, or the passive side's Megakasztás.
  const énTámadok = mód === 'aktív' ? m.fázisok.includes('V') : m.fázisok.includes('M') && manőver.fázis_cselekvő?.M !== 'én';
  const listaExtrák = fegyverExtrák?.filter(({ id }) =>
    !célPajzsExtra(data.fegyverExtrák[id]) || (énTámadok && !!sebzőExtrák?.some(e => e.id === id)));

  // A popupon belül egyszerre legfeljebb egy al-popup nyitott.
  const [alPopup, setAlPopup] = useState<'té' | 'szit' | 'ellenem' | 'megszakítás' | null>(null);
  const alZár = () => setAlPopup(null);

  return (
    <>
      {/* Outside click in the middle of the multi-phase flow asks first (accidental tap would lose the phases) */}
      <PopupOverlay onClose={() => (m.vanHaladás && folyamatban ? setAlPopup('megszakítás') : onClose())}
        onEscape={() => { if (!alPopup || alPopup === 'megszakítás') onClose(); }}>
        <div className="manover-dobas-popup">
          <div className="manover-dobas-header">
            <span className="manover-dobas-title">{manőver.név} ({m.fázisok.join(' ')})</span>
            <ManoverFejlecChip mód={mód} aktFázis={m.aktívFázis} fázisok={m.fázisok} lezárt={!folyamatban}
              aktívTÉ={aktívTÉ} aktívVÉ={aktívVÉ} téMódosító={manőver.végrehajtás_té_módosító} />
            <span className="manover-dobas-mod-label">{m.aktív ? 'Aktív' : 'Passzív'}</span>
          </div>

          {/* A mód és a manőver a kontextusban: a manőver_állapot-feltételes extrák így helyes státuszt kapnak. */}
          {extraKontextus && (
            <ExtrakInfo fegyverExtrák={listaExtrák} data={data}
              kontextus={{ ...(pajzsKontextus ?? extraKontextus), manőverÁllapot: mód, aktívManőver: manőver.id }} csakManőver />
          )}

          <Könnyítések m={m} onEllenem={() => setAlPopup('ellenem')} />

          {mp.max > 0 && (
            <ManoverMpLepes mód={mód} max={mp.max} költött={mp.költött} kész={mp.kész} zárolt={m.vanLejátszottFázis}
              onSelect={mp.választ} onSzerkeszt={mp.szerkeszt} />
          )}

          {mp.kész && követelmény.van && (
            <ManoverKovetelmenyLepes követelmények={követelmény.lista} állapot={követelmény.állapot} data={data}
              döntés={követelmény.döntés} setDöntés={követelmény.setDöntés} kész={követelmény.kész} />
          )}

          <ManoverFazisok m={m} aktívVÉ={aktívVÉ} pajzsSáv={pajzsSáv} extraBónuszok={extraBónuszok} onSzit={() => setAlPopup('szit')} onTé={() => setAlPopup('té')} />

          {végeredmény !== 'folyamatban' && (
            <ManoverVegeredmeny végeredmény={végeredmény} mód={mód} manőver={manőver} büntetve={m.büntetve} nemTámadhat={m.nemTámadhat}
              immunisLeírás={szit.immunis ? szit.immunisLeírás : null}
              // The V roll (if any) + the fixed VÉ csökkentés go to the TÉ-chip history, the flow closes.
              alsóAkció={<VégeredményAkció m={m} onVéCsökkentés={() => { onTéDobás?.(m.vÖsszeg ?? undefined, m.véCsökkentés); onClose(); }} />}
              lekerülGomb={m.aktív ? <LekerulGomb akció="manőver" data={data} session={session} setSession={setSession} /> : undefined} />
          )}
        </div>
      </PopupOverlay>

      {alPopup === 'szit' && <ManoverSzitPicker szit={szit} karakter={karakter} session={session} data={data} onClose={alZár} />}
      {alPopup === 'megszakítás' && <ManoverMegszakitas onFolytat={alZár} onMegszakít={onClose} />}
      {alPopup === 'ellenem' && (
        <ManoverEllenemPicker data={data} ellenem={m.ellenem} onVálaszt={h => { m.váltEllenem(h); alZár(); }} onClose={alZár} />
      )}
      {alPopup === 'té' && (
        <ManoverTePopup módosító={manőver.végrehajtás_té_módosító} standard={m.mk.végrehajtás_TÉ_standard} aktívTÉ={aktívTÉ} onClose={alZár} />
      )}
    </>
  );
}
