import { aktívTávfegyver, ALKALMI_TÁRGY_ID, alkalmatlanId } from '../fegyver-id';
import type { GameData } from '../data-loader';
import { képzettségSzint, fortélyFok } from '../azonosito';
import type { Karakter, Session } from '../types';
import { buildAktívFeltételek } from '../feltetelek';
import { getMfFok } from './mesterfegyver-calc';
import { gyűjtFortélyEffektek, értékCélra } from '../effekt';
import { extraBónuszok } from '../extrak-effekt';
import { bónuszÖsszeg, type StatikusBónusz } from '../harc/combat-roll-info';
import type { ExtraKontextus } from '../extrak-info-calc';
import { harcmodorBónusz, helyzetDef, helyzetDefId, lookupFegyver, lookupTávfegyver, taktikaDef } from '../lookup';
import { harcmodorSzűri } from '../taktika/taktika-megkotes';
import { buildPajzsFegyverNév, ideaDelta } from '../utils';
import type { TavfegyverAlap, TavharcSzorzok, TavharcSzorzoEntry } from '../data-types';
import { SP_NINCS } from '../data-types';

// --- Alkalmatlan fegyver info ---

export interface AlkalmatlanInfo {
  nevek: string[];
  def: TavfegyverAlap | undefined;
  alkalmiTárgyNév: string | null;
  alkalmiTárgyDef: TavfegyverAlap | undefined;
}

/** CÉ részletes összetevők (Részletek box-hoz és kalkulációhoz) */
export interface CÉBontás {
  céAlap: number;
  önuralom: number;
  CM: number;
  harcmodorCÉ: number;
  harcmodorNév: string;
  harcmodorSzint: number;
  fegyverCÉ: number;
  mfCÉ: number;
  idea: number;
  fortélyCÉ: number;
  cé: number;
  osztó: number;
  /** Weapon Sebesség with the fortély `sebesség` módosítók (Gyors lövés / hajítás); -1 = none (nyílpuska). */
  sebesség: number;
  isMágikus: boolean;
  mágikusTulajdonságCÉ: number;
}


/**
 * Throwable non-throwing weapons (md/074): the fortély elems, then every own melee weapon and the shield, also without
 * the fortély (the helyzet penalty applies, `távharcSession`). Left out: weapons with their own throwing profile (Tőr,
 * Kő, Ramiera) and the ones that deal no damage. The Alkalmi tárgy is always throwable.
 */
export function getAlkalmatlanInfo(k: Karakter, data: GameData): AlkalmatlanInfo {
  const fortélyNevek = k.fortélyok
    .filter(f => f.id === 'alkalmatlan_fegyver_hajítása' && f.elem)
    .map(f => f.elem);
  const sajátNevek = [...k.fegyverek.filter(f => !f.hely).map(f => f.alap), k.pajzs?.hely ? null : buildPajzsFegyverNév(k)]
    .filter((n): n is string => !!n && !lookupTávfegyver(data.tavfegyverek, n))
    .filter(n => { const sp = lookupFegyver(data.fegyverek, n)?.módok[0]?.SP; return sp !== undefined && sp !== SP_NINCS; });
  const nevek = [...new Set([...fortélyNevek, ...sajátNevek])];
  const def = data.tavfegyverek.find(d => d.név.startsWith('🔆'));

  const alkalmiTárgyNév = def ? 'Alkalmi tárgy' : null;
  // Osztó: alapból 1, az Alkalmatlan tárgyak hajítása fortély `alkalmi_tárgy_osztó` override-ja (2. fok: 2) cseréli.
  const alkalmiTárgyDef = def
    ? { ...def, Osztó: értékCélra(gyűjtFortélyEffektek(k, k.session, data, new Set(), f => !f), 'alkalmi_tárgy_osztó', 1) }
    : undefined;

  return { nevek, def, alkalmiTárgyNév, alkalmiTárgyDef };
}

/**
 * The session for a ranged roll: with an alkalmatlan weapon / Alkalmi tárgy active, its harci helyzet (md/074) is added,
 * so the penalty and the fortély `enyhít` (feltétel `harci_helyzet:...`) apply without a manual toggle. Ranged only:
 * not stored, so the melee rolls do not get it.
 */
export function távharcSession(k: Karakter, session: Session, data: GameData, alkalmatlan = getAlkalmatlanInfo(k, data)): Session {
  const aktív = session.aktív_távfegyver;
  let id: string | undefined;
  if (alkalmatlan.nevek.some(n => alkalmatlanId(n) === aktív)) id = 'hajítás_alkalmatlan_fegyverrel';
  else if (aktív === ALKALMI_TÁRGY_ID && alkalmatlan.alkalmiTárgyDef) id = 'hajítás_nem_dobásra_készített';
  const def = id ? helyzetDefId(data, id) : undefined;
  if (!def || session.aktív_helyzetek.includes(def.név)) return session;
  // A manually set, mutually exclusive hajítás helyzet (the other throw type) gives way.
  const kizárt = new Set((def.kizár_helyzetek ?? []).map(x => helyzetDefId(data, x)?.név));
  return { ...session, aktív_helyzetek: [...session.aktív_helyzetek.filter(h => !kizárt.has(h)), def.név] };
}

// --- Aktív távfegyver definíció ---

export function getAktívTfDef(
  k: Karakter, session: Session, data: GameData, alkalmatlan: AlkalmatlanInfo
): TavfegyverAlap | undefined {
  const peldany = aktívTávfegyver(k, session);
  if (peldany) return lookupTávfegyver(data.tavfegyverek, peldany.alap);

  const alkalmatlanNév = alkalmatlan.nevek.find(n => alkalmatlanId(n) === session.aktív_távfegyver);
  if (alkalmatlanNév) {
    // md/074 Hajítás alkalmatlan fegyverrel: the weapon's own SP (primary mode) - 5; the def's SP is that -5.
    const sp = lookupFegyver(data.fegyverek, alkalmatlanNév)?.módok[0]?.SP;
    return alkalmatlan.def && { ...alkalmatlan.def, SP: alkalmatlan.def.SP + (sp === undefined || sp === SP_NINCS ? 0 : sp) };
  }
  return session.aktív_távfegyver === ALKALMI_TÁRGY_ID ? alkalmatlan.alkalmiTárgyDef : undefined;
}

// --- CÉ kalkuláció ---

/** Flat CÉ of the active helyzetek. */
const helyzetCÉ = (session: Session, data: GameData): number => session.aktív_helyzetek
  .flatMap(név => helyzetDef(data, név)?.hatások ?? [])
  .filter(h => h.cél === 'CÉ' && h.mód === 'flat')
  .reduce((s, h) => s + (h.érték ?? 0), 0);

/** CÉ módosító of the active taktikák that work with this weapon's harcmodor. */
const taktikaCÉ = (session: Session, data: GameData, távfegyver: TavfegyverAlap | undefined): number => session.aktív_taktikák
  .map(a => taktikaDef(data, a.név))
  .filter(def => def !== undefined && !harcmodorSzűri(def, távfegyver))
  .reduce((s, def) => s + (def?.módosítók?.CÉ ?? 0), 0);

/** Conditional CÉ módosítók of the fortélyok; one tied to a taktika follows the taktika's own harcmodor filter. */
function feltételesFortélyCÉ(k: Karakter, session: Session, data: GameData, távfegyver: TavfegyverAlap | undefined): number {
  const aktívFeltételek = buildAktívFeltételek(session, data);
  const él = (feltétel: string) => {
    if (!aktívFeltételek.has(feltétel)) return false;
    const taktika = data.taktikak.find(t => t.feltétel_kulcs === feltétel);
    return !taktika || !harcmodorSzűri(taktika, távfegyver);
  };
  return data.fortelySummaries
    .flatMap(def => def.fokok.find(f => f.fok === fortélyFok(k.fortélyok, def.id))?.módosítók ?? [])
    .filter(mod => mod.cél === 'CÉ' && !!mod.feltétel && él(mod.feltétel))
    .reduce((s, mod) => s + mod.érték, 0);
}

/** CÉ from helyzetek, taktikák and fortélyok for a weapon (`fegyverAlap`; default: the active one). */
export function getFortélyCÉ(k: Karakter, data: GameData, session: Session, fegyverAlap?: string): number {
  const alap = fegyverAlap ?? aktívTávfegyver(k, session)?.alap;
  const távfegyver = alap ? lookupTávfegyver(data.tavfegyverek, alap) : undefined;
  return helyzetCÉ(session, data) + taktikaCÉ(session, data, távfegyver) + feltételesFortélyCÉ(k, session, data, távfegyver);
}

export function calcCÉ(p: { céAlap: number; önuralom: number; CM: number; harcmodorCÉ: number; fegyverCÉ: number; mfCÉ: number; idea: number; fortélyCÉ: number }): number {
  return p.céAlap + p.önuralom + p.CM + p.harcmodorCÉ + p.fegyverCÉ + p.mfCÉ + p.idea + p.fortélyCÉ;
}

/** CÉ from the weapon's extras that hold for this shot (e.g. target in Cella 1). Distance-bound, so not part of calcCÉBontás. */
export const calcExtraCÉ = (def: TavfegyverAlap | undefined, data: GameData, ctx: ExtraKontextus): number =>
  bónuszÖsszeg(extraCÉBónuszok(def, data, ctx));

/** Ugyanez extránként, forrással (Célzó dobás Bónusz listája). */
export function extraCÉBónuszok(def: TavfegyverAlap | undefined, data: GameData, ctx: ExtraKontextus): StatikusBónusz[] {
  return extraBónuszok(def?.extrák?.map(id => ({ id })), data.fegyverExtrák, ctx, 'CÉ');
}

/** Mágikus vs normál CÉ input - kategória alapján adaptálja az értékeket */
function getCÉInputs(k: Karakter, def: TavfegyverAlap | undefined, idea: number) {
  const isMágikus = def?.kategória === 'mágikus';
  const mágikusTulajdonságCÉ = k.tsz + (k.tulajdonságok.gyorsaság ?? 0) + (k.tulajdonságok.intelligencia ?? 0);
  return {
    önuralom: isMágikus ? mágikusTulajdonságCÉ : (k.tulajdonságok.önuralom ?? 0),
    // CM mindig számít - mágikus fegyvernél is (szabálykönyv 076: a mágikus
    // CÉ formula tartalmaz + CM-et; csak az Önuralmat váltja TSz+Gyo+Int).
    CM: k.CM,
    idea: isMágikus ? 0 : idea,
    isMágikus,
    mágikusTulajdonságCÉ,
  };
}

/**
 * Teljes CÉ bontás kiszámítása egy adott fegyverhez. `idea`: the weapon instance's Idea (undefined = no instance, the
 * factory Idea holds). CÉ moves like TÉ in the Idea table (md/068_01_02); fegyver.CÉ already contains the idea_default.
 */
export function calcCÉBontás(k: Karakter, data: GameData, session: Session, def: TavfegyverAlap | undefined, idea: number | undefined, fortélyCÉ: number, fegyverAlap?: string): CÉBontás {
  const konstansok = data.konstansok;
  const céAlap = konstansok.harcérték_alap.CÉ;
  const harcmodorNév = def?.harcmodor ?? 'Hajítás';
  const harcmodorSzint = képzettségSzint(k.képzettségek, `távolsági_harcmodor/${harcmodorNév.toLowerCase()}`);
  const harcmodorCÉ = harcmodorBónusz(data, harcmodorSzint).CÉ;
  const fegyverCÉ = def?.CÉ ?? 0;
  const mfAlap = fegyverAlap ?? aktívTávfegyver(k, session)?.alap ?? '';
  const mfFok = def ? getMfFok(k, mfAlap) : 0;
  const mfCÉ = konstansok.mesterfegyver_bónuszok.find(b => b.fok === mfFok)?.CÉ ?? 0;
  const ideaDefault = def?.idea_default ?? 0;
  const inp = getCÉInputs(k, def, ideaDelta(idea ?? ideaDefault, ideaDefault, data.fegyverIdeaTabla).TÉ);
  const osztó = def?.Osztó ?? 1;
  const sebességEffektek = gyűjtFortélyEffektek(k, session, data, new Set(), f => f === `távfegyver_harcmodor:${harcmodorNév.toLowerCase()}`);
  const alapSebesség = def?.Sebesség ?? -1;
  const sebesség = alapSebesség > 0 ? Math.max(1, értékCélra(sebességEffektek, 'sebesség', alapSebesség)) : -1;
  const cé = calcCÉ({ céAlap, önuralom: inp.önuralom, CM: inp.CM, harcmodorCÉ, fegyverCÉ, mfCÉ, idea: inp.idea, fortélyCÉ });

  return { céAlap, önuralom: inp.önuralom, CM: inp.CM, harcmodorCÉ, harcmodorNév, harcmodorSzint, fegyverCÉ, mfCÉ, idea: inp.idea, fortélyCÉ, cé, osztó, sebesség, isMágikus: inp.isMágikus, mágikusTulajdonságCÉ: inp.mágikusTulajdonságCÉ };
}

// --- Támadás ---

/**
 * Ranged attacks per round (md/078 Harckeret, md/075): 1 + ⌊(távolsági harcmodor szint + Gyorsaság) / Sebesség⌋, at least 1.
 * No Sebesség (nyílpuska): 1 every 2nd round (`újratöltés`), or every round with a magazine (`tár`) or with the Nyílpuska újratöltés fejlesztése fortély.
 */
export function távTámadásokSzáma(params: {
  harcmodorSzint: number; gyorsaság: number; sebesség: number; újratöltésEnyhítés: number; tár?: number;
}): { szám: number; újratöltés: boolean } {
  const { harcmodorSzint, gyorsaság, sebesség, újratöltésEnyhítés, tár } = params;
  if (sebesség <= 0) return { szám: 1, újratöltés: !tár && újratöltésEnyhítés < 1 };
  const harckeret = harcmodorSzint + gyorsaság;
  return { szám: harckeret <= 0 ? 1 : 1 + Math.floor(harckeret / sebesség), újratöltés: false };
}

export function calcTámadásLabel(params: {
  harcmodorSzint: number; gyorsaság: number; sebesség: number;
  újratöltésEnyhítés: number; alapTámadás: string; tár?: number;
}): string {
  const t = távTámadásokSzáma(params);
  return t.újratöltés ? params.alapTámadás : `${t.szám}x`;
}

// --- VÉ ---

export function calcVÉ(szorzóÖsszeg: number, cella: number): number {
  return szorzóÖsszeg >= 1 ? szorzóÖsszeg * cella : cella - Math.abs(szorzóÖsszeg);
}

// --- Újratöltés ---

const ÚJRATÖLTÉS_FELTÉTEL = 'harci_helyzet:nyílpuska_újratöltés';

/** Reload relief of the fortélyok (`enyhít` on `támadások_száma`, feltétel: the reload helyzet): 1+ = a shot every round. */
export function calcÚjratöltésEnyhítés(session: Session, k: Karakter, data: GameData): number {
  const aktív = buildAktívFeltételek(session, data);
  if (!aktív.has(ÚJRATÖLTÉS_FELTÉTEL)) return 0;
  // Only the reload's own relief: Testőr eases `támadások_száma` as well, but in the VÉ kiterjesztés helyzet.
  return gyűjtFortélyEffektek(k, session, data, aktív, f => f === ÚJRATÖLTÉS_FELTÉTEL)
    .filter(e => e.cél === 'támadások_száma' && e.mód === 'enyhít')
    .reduce((összeg, e) => összeg + (e.érték ?? 0), 0);
}

// --- Szorzó összeg ---

export interface SzorzóState {
  célMozgásId: number;
  lövészMozgásId: number;
  méretId: number;
  észlelhetőségId: number;
  szélId: number;
}

/** The starting multipliers: the first row of each group; the target's size is the one without a modifier. */
export function alapSzorzók(sz: TavharcSzorzok): SzorzóState {
  return {
    célMozgásId: sz.célpont_mozgás[0]?.id ?? 1,
    lövészMozgásId: sz.lövész_mozgás[0]?.id ?? 1,
    méretId: sz.célpont_méret.find(m => m.szorzó === 0)?.id ?? 4,
    észlelhetőségId: sz.észlelhetőség[0]?.id ?? 0,
    szélId: sz.szél[0]?.id ?? 0,
  };
}

export function calcSzorzóÖsszeg(szorzok: TavharcSzorzok, state: SzorzóState): number {
  const get = (list: TavharcSzorzoEntry[], id: number) => list.find(e => e.id === id)?.szorzó ?? 0;
  return get(szorzok.célpont_mozgás, state.célMozgásId)
    + get(szorzok.lövész_mozgás, state.lövészMozgásId)
    + get(szorzok.célpont_méret, state.méretId)
    + get(szorzok.észlelhetőség, state.észlelhetőségId)
    + get(szorzok.szél, state.szélId);
}

// --- Távharci SP (engine_spec §17.6) ---

interface TávSP {
  /** Az SP a biztos tagokkal (alap + Erőbónusz + Mesterfegyver); SP_NINCS / mágikus: a nyers érték. */
  sp: number;
  /** Bontás a Sebzés popup „Statikus bónuszok" listájához. */
  bónuszok: { forrás: string; érték: number }[];
}

/**
 * Távfegyver SP = alap SP + Erőbónusz (min(Erő, erőbónusz_limit), íjnál is)
 * + Mesterfegyver SP (konstansok.mesterfegyver_bónuszok). Fortély-SP nincs: az egyetlen ilyen feltétel (Orvtámadás)
 * távharcban nem végezhető; a Pajzshasználat pajzs-kötött. Idea: csak a CÉ-re hat (§17.7).
 */
export function calcTávSP(k: Karakter, data: GameData, def: TavfegyverAlap | undefined, mfAlap: string): TávSP {
  if (!def || def.SP === SP_NINCS || def.kategória === 'mágikus') return { sp: def?.SP ?? 0, bónuszok: [] };
  const erő = Math.max(0, Math.min(k.tulajdonságok.erő, def.erőbónusz_limit ?? 0));
  const mfSP = data.konstansok.mesterfegyver_bónuszok.find(b => b.fok === getMfFok(k, mfAlap))?.SP ?? 0;
  const bónuszok = [
    ...(erő ? [{ forrás: 'Erőbónusz', érték: erő }] : []),
    ...(mfSP ? [{ forrás: `Mesterfegyver - ${mfAlap}`, érték: mfSP }] : []),
  ];
  return { sp: def.SP + bónuszok.reduce((s, b) => s + b.érték, 0), bónuszok };
}
