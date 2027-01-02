import { balFegyver, jobbFegyver, PAJZS_ID } from './fegyver-id';
import type { Karakter, Session } from './types';
import type { GameData, ExtraHatás } from './data-loader';
import type { FegyverAlap, FegyverExtraDef } from './data-types';
import { createFeltételEvaluator } from './feltetel-eval';
import { buildAktívFeltételek } from './feltetelek';
import { extraFeltételTeljesül } from './extrak-info-calc';
import { fegyverHarcmodorElem, helyzetDef, lookupFegyver } from './lookup';
import { buildPajzsFegyverNév } from './utils';
import { isPusztaKéz } from './harc/fegyver-helpers';

/**
 * Effects that hold per weapon in hand (engine_spec §42.4): bans, base value swaps, item share multipliers.
 *
 * Egy harci helyzet nevesített `tiltások[]`-a fegyverenként értékelődik ki (forrás: fegyver.fegyverhossz /
 * fegyver.harcmodor / fegyver.forgatás / fegyver.név / fegyver.foglyul_ejtett; üres feltétel = minden fegyverre él). Feltételben `tiltás:<id>`-ként hivatkozható; a fegyver
 * egy extrája `{cél: "tiltás:<id>", mód: letilt}` hatással feloldja (pl. belharcos_fegyver → belharc_fegyver).
 */

interface AktívTiltás { id: string; leírás: string; helyzet: string }

/** The weapon (or shield) in the dominant hand; undefined = bare hand. */
const jobbKézDef = (k: Karakter, session: Session, data: GameData): FegyverAlap | undefined =>
  lookupFegyver(data.fegyverek, (session.aktív_fegyver === PAJZS_ID ? buildPajzsFegyverNév(k) : jobbFegyver(k, session)?.alap) ?? '');

/** A kézben lévő fegyverek: jobb kéz (vagy pajzs) + bal kéz kétkezes / hárító fogásnál. Üres = puszta kéz. */
function aktívFegyverDefek(k: Karakter, session: Session, data: GameData): FegyverAlap[] {
  const ki: FegyverAlap[] = [];
  const jobb = jobbKézDef(k, session, data);
  if (jobb) ki.push(jobb);
  if (session.fegyverfogás === 'kétkezes' || session.fegyverfogás === 'fegyver_hárító') {
    const bal = lookupFegyver(data.fegyverek, balFegyver(k, session)?.alap ?? '');
    if (bal) ki.push(bal);
  }
  return ki;
}

/**
 * A fegyver extrái közül azok hatásai, amelyek top-level feltétele BIZTOSAN teljesül (KM / bizonytalan → kimarad),
 * és amelyeknek nincs saját al-feltétele.
 */
function biztosExtraHatások(fDef: FegyverAlap, data: GameData, aktívFeltételek: Set<string>): ExtraHatás[] {
  // shortcut: a kontextus csak a feltétel-kulcsokat ismeri (harci_helyzet/taktika); fortély-/státusz-/aktor-feltételű
  // extra itt nem teljesül - ma egyetlen numerikus fegyver-extra sem ilyen. Ha lesz: a teljes ExtraKontextust kell átadni.
  const ctx = { aktívFeltételek, fortélyFokok: new Map<string, number>(), aktívStátuszok: new Set<string>() };
  const ki: ExtraHatás[] = [];
  for (const { id } of fDef.extrák ?? []) {
    const def = data.fegyverExtrák?.[id];
    if (!def?.hatás?.length) continue;
    if (!(def.feltétel ?? []).every(f => extraFeltételTeljesül(f, ctx) === true)) continue;
    ki.push(...def.hatás.filter(h => !h.feltétel));
  }
  return ki;
}

/** Extra-hatás cél: a viselő Fegyverhátrányban van = az ellenfél Fegyverelőnyben (Beszorítható extrák, md/065_03_03). */
const ELLENFÉL_FEGYVERELŐNY = 'ellenfél_harci_helyzet:fegyverelőny';

/** A kézben lévő fegyverek biztosan aktív extrái, amelyek Fegyverhátrányba teszik a viselőt (Beszorítva + Beszorítható fegyver). */
export function fegyverhátrányosExtrák(k: Karakter, session: Session, data: GameData): FegyverExtraDef[] {
  const fk = buildAktívFeltételek(session, data);
  const ki = new Map<string, FegyverExtraDef>();
  for (const f of aktívFegyverDefek(k, session, data)) {
    for (const e of f.extrák ?? []) {
      const def = data.fegyverExtrák?.[e.id];
      if (def && biztosExtraHatások({ ...f, extrák: [e] }, data, fk).some(h => h.cél === ELLENFÉL_FEGYVERELŐNY)) ki.set(e.id, def);
    }
  }
  return [...ki.values()];
}

export const fegyverhátrányosExtra = (k: Karakter, session: Session, data: GameData): boolean => fegyverhátrányosExtrák(k, session, data).length > 0;

/** A fegyver extrái által feloldott tiltás-id-k. */
function feloldottTiltások(fDef: FegyverAlap, data: GameData, aktívFeltételek: Set<string>): Set<string> {
  const ki = new Set<string>();
  for (const h of biztosExtraHatások(fDef, data, aktívFeltételek)) {
    if (h.mód === 'letilt' && h.cél.startsWith('tiltás:')) ki.add(h.cél.slice('tiltás:'.length));
  }
  return ki;
}

/** Egy fegyverre ható aktív (nem feloldott) tiltások az aktív harci helyzetekből. */
export function tiltásokFegyverre(fDef: FegyverAlap, session: Session, data: GameData, aktívFeltételek: Set<string>): AktívTiltás[] {
  const helyzetek = session.aktív_helyzetek
    .map(n => helyzetDef(data, n))
    .filter(h => h?.tiltások?.length);
  if (!helyzetek.length) return [];
  // shortcut: the captured weapon is known by name, so two of the same kind are both banned; store the instance id if that matters
  const foglyul = !isPusztaKéz(fDef.név) && (session.foglyul_ejtett_fegyver ?? fDef.név) === fDef.név;
  const ctx = new Map([['fegyver.fegyverhossz', fDef.fegyverhossz], ['fegyver.foglyul_ejtett', Number(foglyul)]]);
  const sctx = new Map([
    ['fegyver.név', fDef.név],
    ['fegyver.harcmodor', fegyverHarcmodorElem(data, fDef.kategória)],
    // `egykezes_módok`: only kétkezes weapons have it, and with a lost hand the row holds those modes
    ['fegyver.forgatás', fDef.egykezes_módok ? 'kétkezes' : fDef.módok[0]?.Forgatás ?? ''],
  ]);
  const { feltételTeljesül } = createFeltételEvaluator(new Set(), session, new Map(), ctx, sctx);
  const feloldott = feloldottTiltások(fDef, data, aktívFeltételek);
  const ki: AktívTiltás[] = [];
  for (const h of helyzetek) {
    for (const t of h!.tiltások!) {
      if (!feloldott.has(t.id) && feltételTeljesül(t.feltétel)) ki.push({ id: t.id, leírás: t.leírás, helyzet: h!.név });
    }
  }
  return ki;
}

/** A kézben lévő fegyverek tiltásainak uniója (id szerint egyedi) - a nem fegyversor-szintű feltételekhez (pl. fortély). */
export function aktívTiltások(k: Karakter, session: Session, data: GameData, aktívFeltételek: Set<string>): AktívTiltás[] {
  const ki = new Map<string, AktívTiltás>();
  for (const fDef of aktívFegyverDefek(k, session, data)) {
    for (const t of tiltásokFegyverre(fDef, session, data, aktívFeltételek)) ki.set(t.id, t);
  }
  return [...ki.values()];
}

/** The bans on the weapon in the dominant hand alone (manőver requirement `fegyver_tiltás`). */
export function jobbKézTiltások(k: Karakter, session: Session, data: GameData): AktívTiltás[] {
  const def = jobbKézDef(k, session, data);
  return def ? tiltásokFegyverre(def, session, data, buildAktívFeltételek(session, data)) : [];
}

const FEGYVER_KOMPONENS = 'felszerelés:fegyver';

/**
 * EGY fegyverre ható alapérték-cserék (§42.3 bázis-csere, alcél felszerelés:fegyver): cél → új alapérték.
 * Források sorrendben (több override: az utolsó): a helyzetek `fegyver_override`-ja, majd a fegyver biztosan aktív
 * extrái (pl. Puszta kéz: puszta_kez_belharcban). A helyzet-feltétel a fegyver SAJÁT tiltásaival értékelődik ki
 * (a bemenet esetleges globális `tiltás:` kulcsait eldobja) - így soronként / kezenként helyes.
 */
export function fegyverOverrideÉrtékek(fDef: FegyverAlap, session: Session, data: GameData, aktívFeltételek: Set<string>): Map<string, number> {
  const ki = new Map<string, number>();
  const helyzetek = session.aktív_helyzetek.map(n => helyzetDef(data, n)).filter(h => h?.fegyver_override);
  const sor = new Set([...aktívFeltételek].filter(f => !f.startsWith('tiltás:')));
  for (const t of tiltásokFegyverre(fDef, session, data, aktívFeltételek)) sor.add(`tiltás:${t.id}`);
  const { feltételTeljesül } = createFeltételEvaluator(sor, session, new Map(), new Map(), new Map());
  for (const h of helyzetek) {
    if (!feltételTeljesül(h!.fegyver_override!.feltétel)) continue;
    for (const m of h!.fegyver_override!.módosítók) {
      if (m.mód === 'override' && m.alcél === FEGYVER_KOMPONENS) ki.set(m.cél, m.érték);
    }
  }
  for (const h of biztosExtraHatások(fDef, data, aktívFeltételek)) {
    if (h.mód === 'override' && h.alcél === FEGYVER_KOMPONENS && typeof h.érték === 'number') ki.set(h.cél, h.érték);
  }
  return ki;
}

const FEGYVER_JÁRULÉK_KOMPONENS = 'felszerelés:fegyver_járulék';

/**
 * EGY fegyverre ható, a fegyver TÁRGY-járulékára (alap hossz-járulék + Mesterfegyver + Idea) vonatkozó
 * szorzó/override hatások célonként (TÉ/VÉ), a biztosan aktív extrákból (pl. Beszorítható enyhén/nagyon).
 * A hívó (fegyver-calc) ezt a fegyver-járulék rész-összegre alkalmazza post-lépésben - a karakter-rész
 * (bázis + tulajdonságok + HM + harcmodor-szint + harci fortélyok) érintetlen marad. L. md/065_03_03 „Beszorítva".
 */
export function fegyverJárulékHatások(fDef: FegyverAlap, data: GameData, aktívFeltételek: Set<string>): Map<string, ExtraHatás[]> {
  const ki = new Map<string, ExtraHatás[]>();
  for (const h of biztosExtraHatások(fDef, data, aktívFeltételek)) {
    if (h.alcél !== FEGYVER_JÁRULÉK_KOMPONENS) continue;
    if (h.mód !== 'szorzó' && h.mód !== 'override') continue;
    if (typeof h.érték !== 'number') continue;
    (ki.get(h.cél) ?? ki.set(h.cél, []).get(h.cél)!).push(h);
  }
  return ki;
}
