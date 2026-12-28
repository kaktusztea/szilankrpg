import type { ReactNode } from 'react';
import type { ManőverFázis } from '../../engine/data-types';
import type { StatikusBónusz } from '../../engine/harc/combat-roll-info';
import { EhBlokk } from './DobasReszek';
import { ForrasLista } from './ForrasLista';
import { KeziBonuszBtn } from './KeziBonuszBtn';
import { ManoverDobasSor, ManoverFazisChipek } from './ManoverDobasReszek';
import { EllenprobaParbaj, ManoverFazisFejlec, ManoverKapszulak } from './ManoverFazisReszek';
import type { ManőverFolyamat } from './useManoverFolyamat';
import './dobas.css';
import './manover-dobas.css';

interface Props {
  m: ManőverFolyamat;
  aktívVÉ: number | null;
  /** "Ellenfél pajzsa" bar (TÉ bonus of the weapon against a shield); null when the weapon has none. */
  pajzsSáv: ReactNode;
  /** TÉ of the fegyver-extrák, already in the TÉ: listed behind the Bónusz button. */
  extraBónuszok: readonly StatikusBónusz[];
  onSzit: () => void;
}

/** What happens in the phase + the own value that matters. */
function FázisLeírás({ leírás, címke, érték, children }: { leírás: string; címke: string; érték: number | null; children?: ReactNode }) {
  return (
    <div className="manover-fazis-info">
      <div className="manover-fazis-desc">{leírás}</div>
      {érték != null && <div className="manover-fazis-ertek">{címke}: <strong>{érték}</strong></div>}
      {children}
    </div>
  );
}

function Megakasztás({ m, aktívVÉ, pajzsSáv }: Props) {
  if (m.aktív) return <FázisLeírás leírás="Ellenfél támad a VÉ-d ellen" címke="VÉ" érték={aktívVÉ} />;
  return <FázisLeírás leírás="Megakasztás támadás" címke="TÉ" érték={m.aktívTÉ}>{pajzsSáv}</FázisLeírás>;
}

function Végrehajtás({ m, aktívVÉ, pajzsSáv, extraBónuszok }: Props) {
  if (!m.aktív) return <FázisLeírás leírás={`Ellenfél támad TÉ+${m.manőver.végrehajtás_té_módosító}-gyel`} címke="VÉ" érték={aktívVÉ} />;
  const { téHatásSzint, téSzint, setTéSzint, téKézi, setTéKézi, vDobás, setVDobás } = m.dobások;
  return (
    <div className="manover-fazis-info manover-te-center">
      {!vDobás && pajzsSáv}
      {/* Same E/H block as the Támadó dobás: stepper + its sources (with "back to computed") */}
      {m.téVégső != null && !vDobás && <>
        <EhBlokk className="elony-blokk manover-elony-blokk" hatások={m.téHatások} szint={téSzint} alapSzint={téHatásSzint} setSzint={setTéSzint} />
        <KeziBonuszBtn bónusz={téKézi} extrák={extraBónuszok} onChange={setTéKézi} />
      </>}
      {m.téVégső != null && (
        <ManoverDobasSor alap={m.téVégső} alapLabel="TÉ" kocka={m.mk.végrehajtás_kocka} szint={téSzint} dobás={vDobás} setDobás={setVDobás} />
      )}
    </div>
  );
}

function Ellenpróba({ m, onSzit }: Props) {
  const { többlet, nehézség, alap, források, szint } = m.ellenpróba;
  const { szit, mk } = m;
  const kocka = mk.ellenpróba_kocka;
  const nagySikerSor = többlet > 0 && (
    <div className="manover-konnyites-chip">Megakasztás talált: csak legalább {többlet}-gyel túldobva sikeres (Nagy siker)</div>
  );
  const kapszulák = <ManoverKapszulak szit={szit} onSzit={onSzit} />;

  if (!m.aktív) {
    // Passzív: a passzív-oldali táblák (pl. fegyver-extrák: "Lefegyverzés ellene nehezebb +2") a passzív
    // fél szemszögéből értendők - pozitív = neki kedvez → az ellenfél célszáma nő (mint a költött MP).
    return (
      <div className="manover-fazis-info">
        {nagySikerSor}
        {kapszulák}
        <div className="manover-ep-vs-row">
          <span className="manover-ep-side">Célszám: <strong className="manover-celszam-ertek">{alap + nehézség}</strong></span>
        </div>
        <div className="manover-fazis-desc">Ellenfél dob: MA + k{kocka} ≥ célszám</div>
      </div>
    );
  }

  // §066_04: a Helyzetfüggő módosítók a DOBÁShoz adódnak (nem a Célszámhoz). A Célszám fix:
  // a Manőver Nehézsége + ellenfél Manőver Alapja. Pozitív módosító könnyít (nagyobb dobás).
  // Dobás után a módosítók (Helyzet, MP) zárolva: utólag már nem változtathatják az eredményt.
  const { eDobás } = m.dobások;
  const dobható = !szit.lehetetlen && !szit.immunis;
  return (
    <div className="manover-fazis-info">
      {nagySikerSor}
      {dobható && !eDobás && <>
        <EllenprobaParbaj alap={alap} kocka={kocka} szint={szint} célszám={nehézség} />
        {források.length > 0 && <ForrasLista hatások={források} szint={szint} alapSzint={szint} onVissza={() => {}} />}
      </>}
      {!eDobás && kapszulák}
      {dobható && (
        <ManoverDobasSor alap={alap} alapLabel="Alap" kocka={kocka} szint={szint} dobás={eDobás} setDobás={m.dobEllenpróba}
          cél={<><strong className="manover-celszam-ertek">{nehézség}</strong> + ellen MA</>} />
      )}
    </div>
  );
}

const FÁZISOK: Record<ManőverFázis, (props: Props) => ReactNode> = { M: Megakasztás, V: Végrehajtás, E: Ellenpróba };

/** Body of the active phase: mode-aware explanation, phase info and the outcome buttons. */
function AktívFázis({ fázis, ...props }: Props & { fázis: ManőverFázis }) {
  const { m } = props;
  const { vDobás, eDobás } = m.dobások;
  const Info = FÁZISOK[fázis];
  // A fázis_info mód-tudatos: aktív = alkalmazó nézőpont, passzív = elszenvedő nézőpont (data/sources/manoverek.yaml).
  const magyarázat = m.manőver.fázis_info?.[m.mód]?.[fázis];
  // A siker/kudarc gombok aktív V/E fázisban csak a Dobás UTÁN jelennek meg (a dobás adja az eredményt);
  // passzív módban az ellenfél dob → nincs gate.
  const dobásraVár = m.aktív && ((fázis === 'V' && !vDobás) || (fázis === 'E' && !eDobás));
  return (
    <>
      {magyarázat && <div className="manover-fazis-magyarazat">ⓘ {magyarázat}</div>}
      {/* E és V: a dobás-UI mindig kell (a magyarázat KIEGÉSZÍTI). M: a magyarázat helyettesíti a fix
          érték-sort (elkerüli az ellentmondást). */}
      {(fázis !== 'M' || !magyarázat) && <Info {...props} />}
      <ManoverFazisChipek fázis={fázis} mód={m.mód} manőver={m.manőver}
        biztosRontás={m.szit.lehetetlen && fázis === 'E' && m.aktív} letiltva={dobásraVár} onSiker={m.könyvel} />
    </>
  );
}

/** Rolled result shown in a closed phase header (aktív V/E only; passive mode has no own roll). */
function lezártÉrték({ aktív, vÖsszeg, dobások: { eDobás }, ellenpróba }: ManőverFolyamat, fázis: ManőverFázis): string | null {
  if (!aktív) return null;
  if (fázis === 'V' && vÖsszeg != null) return `${vÖsszeg}`;
  if (fázis === 'E' && eDobás) return `${ellenpróba.alap + eDobás.eredmény} vs ${ellenpróba.nehézség}+MA`;
  return null;
}

/** The phase cards: header for each, body for the active one. */
export function ManoverFazisok({ onTé, ...props }: Props & { onTé: () => void }) {
  const { m } = props;
  return (
    <div className="manover-dobas-fazisok">
      {m.fázisok.map((fázis, i) => {
        const aktív = i === m.aktívFázisIdx;
        const kész = m.eredmények[i] !== 'pending';
        // Nagy siker: a talált Megakasztás nem zárja le a manővert, de nem is siker.
        const sikeres = m.fázisSiker(i) && !(fázis === 'M' && m.ellenpróba.többlet > 0);
        return (
          <div key={i} className={`manover-fazis${aktív ? ' manover-fazis-aktiv' : ''}${kész ? ' manover-fazis-done' : ''}`}>
            <ManoverFazisFejlec fázis={fázis} aktív={aktív} kész={kész} sikeres={sikeres}
              lezártÉrték={kész ? lezártÉrték(m, fázis) : null} téVégső={m.téVégső} onTé={onTé} />
            {aktív && <AktívFázis fázis={fázis} {...props} />}
          </div>
        );
      })}
    </div>
  );
}
