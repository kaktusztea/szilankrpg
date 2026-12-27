import { useEffect, useRef, useState } from 'react';
import type { Karakter, Session, SetSession } from '../../engine/types';
import type { GameData } from '../../engine/data-loader';
import type { ProbaDobás } from '../../engine/dice';
import { netElőnySzint, type DobásHatás } from '../../engine/harc/combat-roll-info';
import {
  type Mód, type FázisEredmény, type ManőverDef, type KövetelményDöntés, type KönnyítőHelyzet,
  követelményÁllapot, ellenpróbaTöbblet, parseFázisok, könnyítettFázisok, aktívKönnyítések, aktívFegyverInfo, getBelharcFok,
  gépiHelyzetVáltozás, manőverMaxMP, manőverEllenpróbaForrások, manőverEllenpróbaMódosító, manőverVégeredmény,
  ellenpróbaBiztosKudarc, fázisCselekvő, manőverFázisSikeres, sikertelenManőverVéCsökkentés,
  szitModKezdőÁllapot, szitTáblákMódszerint, szitModÁllapot,
} from '../../engine/harc/manover';

interface Bemenet {
  manőver: ManőverDef;
  mód: Mód;
  karakter: Karakter;
  session: Session;
  setSession: SetSession;
  data: GameData;
  manőverAlap: number;
  /** Weapon TÉ, the bonus against the opponent's shield included. */
  aktívTÉ: number | null;
  téHatások: DobásHatás[];
  ellenpróbaHatások: DobásHatás[];
  harcképtelen: boolean;
}

/** Everything the parts of the Manőver popup read from the flow. */
export type ManőverFolyamat = ReturnType<typeof useManőverFolyamat>;

const lezajlott = (e: FázisEredmény) => e !== 'pending';

/**
 * Helyzetfüggő módosítók - a dobó-oldalhoz illő táblák (mód_oldal szerint, §066_04). Aktív: aktív-oldali táblák +
 * globális módosítók (+ KM körülmény, belharcos manővernél nem); passzív: passzív-oldali táblák (fegyver-extrák).
 */
function useSzitMódosítók({ manőver, mód, karakter, session, data }: Bemenet) {
  const táblák = szitTáblákMódszerint(manőver.helyzetfüggő_módosítók, mód, data, manőver.típus === 'belharcos');
  const [kezdő] = useState(() => szitModKezdőÁllapot(táblák, karakter, session, data));
  const [szitMods, setSzitMods] = useState(kezdő.single);
  const [multiMods, setMultiMods] = useState(kezdő.multi);
  return { táblák, szitMods, setSzitMods, multiMods, setMultiMods, ...szitModÁllapot(táblák, szitMods, multiMods, data) };
}

/** Which phases are played, and their results. */
function useFázisok({ manőver, mód, session, data, harcképtelen }: Bemenet) {
  const összes = parseFázisok(manőver.fázisok);
  // Harcképtelen (md/081), passzív: a Megakasztás / Végrehajtás kimarad, csak az Ellenpróba.
  const csakEllenpróba = harcképtelen && mód === 'passzív';
  const könnyítések = mód === 'aktív' ? aktívKönnyítések(session, data) : [];
  // Passzív: az engem (áldozatot) érő Meglepetés / Orvtámadás (md/066_03) - a session nem tartja nyilván, kézi kapcsoló.
  const [ellenem, setEllenem] = useState<KönnyítőHelyzet | null>(null);
  const maradó = (h: KönnyítőHelyzet | null) => könnyítettFázisok(összes, h ? [h] : könnyítések, csakEllenpróba);
  const fázisok = maradó(ellenem);
  const [eredmények, setEredmények] = useState<FázisEredmény[]>(() => fázisok.map(() => 'pending'));
  return {
    fázisok, eredmények, setEredmények, könnyítések, ellenem,
    harcképtelenKönnyítés: csakEllenpróba && összes.some(f => f !== 'E'),
    /** The phase list changes: its results start again. */
    váltEllenem: (h: KönnyítőHelyzet | null) => { setEllenem(h); setEredmények(maradó(h).map(() => 'pending')); },
  };
}

/** 0. lépés: követelmények (CSAK aktív módban - az alkalmazóra vonatkoznak), egyszer kiértékelve. */
function useKövetelmények({ manőver, mód, karakter, session, data }: Bemenet) {
  const aktív = mód === 'aktív';
  const lista = aktív ? (manőver.követelmények ?? []) : [];
  const állapot = követelményÁllapot(lista, karakter, data, session, aktív ? aktívFegyverInfo(karakter, session, data) : null);
  // Gépi Erős hiány → auto-kudarc; minden gépileg teljesül → auto "mind" (nincs KM-jóváhagyás).
  const [döntés, setDöntés] = useState<KövetelményDöntés>(állapot.kezdőDöntés);
  const van = lista.length > 0;
  return { lista, állapot, döntés, setDöntés, van, kész: !van || döntés !== 'pending' };
}

/** Manőver Pont step (md/066_02): committed before the rolls; skipped when nothing can be spent. */
function useManőverPont({ mód, karakter, session, data }: Bemenet, meglepett: boolean) {
  const max = manőverMaxMP(karakter, session, data, mód, meglepett);
  const [költött, setKöltött] = useState(0);
  const [választva, setVálasztva] = useState(false);
  return {
    max, költött, kész: max === 0 || választva,
    választ: (n: number) => { setKöltött(n); setVálasztva(true); },
    szerkeszt: () => setVálasztva(false),
    nulláz: () => { setKöltött(0); setVálasztva(false); },
  };
}

/** The two rolls of the applier. Only the die is kept: the total is live (a later modifier / MP change counts). */
function useDobások(téHatások: DobásHatás[]) {
  const téHatásSzint = netElőnySzint(téHatások);
  const [téSzint, setTéSzint] = useState(téHatásSzint);
  const [téKézi, setTéKézi] = useState(0);
  const [vDobás, setVDobás] = useState<ProbaDobás | null>(null);
  const [eDobás, setEDobás] = useState<ProbaDobás | null>(null);
  return { téHatásSzint, téSzint, setTéSzint, téKézi, setTéKézi, vDobás, setVDobás, eDobás, setEDobás };
}

/** State and rules of one manőver: requirements → MP → phases → outcome (md/066). The popup and its parts only draw it. */
export function useManőverFolyamat(b: Bemenet) {
  const { manőver, mód, karakter, session, setSession, data, manőverAlap, aktívTÉ, téHatások, ellenpróbaHatások } = b;
  const mk = data.konstansok.manőver;
  const aktív = mód === 'aktív';
  const oldal = aktív ? 'alkalmazó' : 'cél';

  const szit = useSzitMódosítók(b);
  const { váltEllenem: váltFázisok, setEredmények, ...fázis } = useFázisok(b);
  const { fázisok, eredmények, ellenem } = fázis;
  const követelmény = useKövetelmények(b);
  const mp = useManőverPont(b, ellenem !== null);
  const dobások = useDobások(téHatások);
  const { vDobás, eDobás, setEDobás } = dobások;

  // ---- phases and outcome
  const fázisSiker = (i: number) => manőverFázisSikeres(fázisok[i], eredmények[i], manőver);
  const vanLejátszottFázis = eredmények.some(lezajlott);
  const elbukott = eredmények.some((e, i) => lezajlott(e) && !fázisSiker(i));
  const játszható = mp.kész && követelmény.kész && követelmény.döntés !== 'erős' && !elbukott && !szit.immunis;
  const aktívFázisIdx = játszható ? eredmények.findIndex(e => !lezajlott(e)) : -1;
  const aktívFázis = aktívFázisIdx >= 0 ? fázisok[aktívFázisIdx] : null;
  // Immunis weapon → the manőver fails at once (a success for the passive side).
  const végeredmény = manőverVégeredmény(manőver, fázisok, eredmények,
    { immunis: szit.immunis, követelményDöntés: követelmény.döntés, vanKövetelmény: követelmény.van });

  /**
   * A gombok a MANŐVER sikere felé mutatnak. A tárolt igen/nem reprezentáció a cselekvőtől
   * függ: én-cselekvőnél a találat (igen) a siker, ellenfél-megakasztónál a hibázás (nem).
   */
  function könyvel(siker: boolean) {
    if (aktívFázis === null) return;
    const énCselekszem = fázisCselekvő(aktívFázis, manőver.fázis_cselekvő) === 'én';
    const kimenet = siker === énCselekszem ? 'igen' : 'nem';
    setEredmények(eredmények.map((e, i) => (i === aktívFázisIdx ? kimenet : e)));
  }

  // ---- numbers of the rolls
  /** Final Végrehajtás TÉ (aktív mode only): base TÉ + manőver modifier + manual bonus. */
  const téVégső = aktív && aktívTÉ != null ? aktívTÉ + manőver.végrehajtás_té_módosító + dobások.téKézi : null;
  const vÖsszeg = téVégső != null && vDobás ? téVégső + vDobás.eredmény : null;
  // Nagy siker (md/066_06): találó Megakasztás után az Ellenpróba célszáma ennyivel nő (különben 0).
  const többlet = ellenpróbaTöbblet(manőver, fázisok, eredmények);
  const nehézség = manőver.nehézség + többlet;
  /** Ellenpróba modifiers (MP + belharc + situational): aktív → added to my roll, passzív → to the opponent's target. */
  const módosító = manőverEllenpróbaMódosító(mp.költött, getBelharcFok(karakter), szit.összeg, manőver.típus === 'belharcos', mk);
  // Normál requirement missing: Hátrány-2, plus the own E/H sources (státusz); summed with sign, clamp [-2,+2] (md/081).
  const források = aktív ? manőverEllenpróbaForrások(követelmény.döntés, ellenpróbaHatások, mk) : [];
  const ellenpróba = { többlet, nehézség, alap: manőverAlap + módosító, források, szint: netElőnySzint(források) };

  /** Aktív Ellenpróba roll: below the bare Nehézség the target can't be reached even with ellen MA 0 -> auto "Nem értem el". */
  function dobEllenpróba(d: ProbaDobás | null) {
    setEDobás(d);
    if (d && ellenpróbaBiztosKudarc(ellenpróba.alap + d.eredmény, nehézség)) könyvel(false);
  }

  // ---- consequences
  // The MP is spent when the manőver is carried to its end (any outcome, at least one phase played);
  // an interrupted flow (closed popup) keeps it. Once only.
  const mpLevonva = useRef(false);
  useEffect(() => {
    if (végeredmény === 'folyamatban' || !vanLejátszottFázis || mp.költött === 0 || mpLevonva.current) return;
    mpLevonva.current = true;
    setSession(prev => ({ ...prev, manőver_pont_használt: prev.manőver_pont_használt + mp.költött }));
  }, [végeredmény, vanLejátszottFázis, mp.költött, setSession]);

  // Successful manőver: the own side's harci helyzet changes of `gépi_hatás` (aktív = applier, passzív = target) by a button.
  const helyzetVáltozás = (helyzetek: string[]) => gépiHelyzetVáltozás(manőver.gépi_hatás ?? [], oldal, helyzetek);
  const [helyzetAlkalmazva, setHelyzetAlkalmazva] = useState(false);
  function alkalmazHelyzet() {
    setSession(prev => ({ ...prev, aktív_helyzetek: helyzetVáltozás(prev.aktív_helyzetek).helyzetek }));
    setHelyzetAlkalmazva(true);
  }

  const dobott = vDobás != null || eDobás != null;
  const fázisHaladás = vanLejátszottFázis || dobott;
  return {
    manőver, mód, aktív, data, mk, aktívTÉ, téHatások, szit, követelmény, mp, dobások, ellenpróba,
    ...fázis, aktívFázisIdx, aktívFázis, fázisSiker, könyvel, dobEllenpróba, téVégső, vÖsszeg, végeredmény, vanLejátszottFázis, fázisHaladás,
    /** Anything done in the flow yet - only then an outside click asks before closing. */
    vanHaladás: fázisHaladás || mp.költött > 0 || követelmény.döntés !== követelmény.állapot.kezdőDöntés,
    /** Passzív "Ellenem" kapcsoló: a fázissor változik → a fázis-eredmények és az ellen-MP újraindul. */
    váltEllenem: (h: KönnyítőHelyzet | null) => { váltFázisok(h); mp.nulláz(); },
    // Bünteti-manőver (Átsiklás/Kibontakozás) sikeres, de rontott ellenpróbával: átment, de megcsaphatták / megcsaptad.
    büntetve: végeredmény === 'sikeres' && manőver.ellenpróba_bünteti && fázisok.some((f, i) => f === 'E' && eredmények[i] === 'nem'),
    // Sikertelen manőver → fix VÉ csökkentés az ELLENFÉLEN, ha a definíciójában van Végrehajtás (md/066_04).
    // CSAK aktív módban és ha legalább egy fázis lezajlott (a meg nem kísérelt manővernél nincs); csak megjelenítés.
    véCsökkentés: aktív && végeredmény === 'sikertelen' && vanLejátszottFázis ? sikertelenManőverVéCsökkentés(manőver, mk) : 0,
    helyzet: { változás: helyzetVáltozás(session.aktív_helyzetek).változás, alkalmazva: helyzetAlkalmazva, alkalmaz: alkalmazHelyzet },
  };
}
