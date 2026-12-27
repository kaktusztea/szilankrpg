import { aktívTávfegyver, ALKALMI_TÁRGY_ID, alkalmatlanId } from '../fegyver-id';
import type { GameData } from '../data-loader';
import { képzettségSzint, fortélyFok } from '../azonosito';
import type { Karakter, Session } from '../types';
import { buildAktívFeltételek } from '../feltetelek';
import { getMfFok } from './mesterfegyver-calc';
import { gyűjtFortélyEffektek, értékCélra } from '../effekt';
import { aktívHatásokCélra, alkalmazEffektek } from '../extrak-effekt';
import type { ExtraKontextus } from '../extrak-info-calc';
import { helyzetDef, helyzetDefId, lookupFegyver, lookupTávfegyver, taktikaDef } from '../lookup';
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
  const id = alkalmatlan.nevek.some(n => alkalmatlanId(n) === aktív) ? 'hajítás_alkalmatlan_fegyverrel'
    : aktív === ALKALMI_TÁRGY_ID && alkalmatlan.alkalmiTárgyDef ? 'hajítás_nem_dobásra_készített'
    : null;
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

// --- Mesterfegyver: l. mesterfegyver-calc.ts ---

// --- CÉ kalkuláció ---

export function getFortélyCÉ(k: Karakter, data: GameData, session: Session, fegyverAlap?: string): number {
  const aktívFeltételek = buildAktívFeltételek(session, data);
  let total = 0;
  // Resolve target weapon def (explicit or the active one)
  const tfPeldanyR = fegyverAlap
    ? { alap: fegyverAlap }
    : aktívTávfegyver(k, session);
  const tfDefR = tfPeldanyR
    ? lookupTávfegyver(data.tavfegyverek, tfPeldanyR.alap)
    : undefined;
  // Helyzet hatások: CÉ flat bónuszok aktív helyzetekből
  for (const hNév of session.aktív_helyzetek) {
    const def = helyzetDef(data, hNév);
    if (!def?.hatások) continue;
    for (const h of def.hatások) {
      if (h.cél === 'CÉ' && h.mód === 'flat' && h.érték) total += h.érték;
    }
  }
  // Taktika módosítók: CÉ bónuszok aktív taktikákból
  for (const at of session.aktív_taktikák) {
    const def = taktikaDef(data, at.név);
    if (!def?.módosítók?.CÉ) continue;
    // szűrő_harcmodorok: bónusz csak akkor jár ha az aktív távfegyver harcmodora egyezik
    if (def.szűrő_harcmodorok?.length) {
      if (!tfDefR || !def.szűrő_harcmodorok.includes((tfDefR.harcmodor ?? '').toLowerCase())) continue;
    }
    total += def.módosítók.CÉ;
  }
  // Fortély módosítók: feltételes CÉ bónuszok
  for (const fDef of data.fortelySummaries) {
    const effFok = fortélyFok(k.fortélyok, fDef.id);
    const módosítók = fDef.fokok.find(f => f.fok === effFok)?.módosítók;
    if (!módosítók) continue;
    for (const mod of módosítók) {
      if (mod.cél !== 'CÉ' || !mod.feltétel || !aktívFeltételek.has(mod.feltétel)) continue;
      // If feltétel references a taktika with szűrő_harcmodorok, check weapon compatibility
      if (mod.feltétel.startsWith('taktika:')) {
        const tDef = data.taktikak.find(t => t.feltétel_kulcs === mod.feltétel);
        if (tDef?.szűrő_harcmodorok?.length) {
          if (!tfDefR || !tDef.szűrő_harcmodorok.includes((tfDefR.harcmodor ?? '').toLowerCase())) continue;
        }
      }
      total += mod.érték;
    }
  }
  return total;
}

export function calcCÉ(p: { céAlap: number; önuralom: number; CM: number; harcmodorCÉ: number; fegyverCÉ: number; mfCÉ: number; idea: number; fortélyCÉ: number }): number {
  return p.céAlap + p.önuralom + p.CM + p.harcmodorCÉ + p.fegyverCÉ + p.mfCÉ + p.idea + p.fortélyCÉ;
}

/** CÉ from the weapon's extras that hold for this shot (e.g. target in Cella 1). Distance-bound, so not part of calcCÉBontás. */
export function calcExtraCÉ(def: TavfegyverAlap | undefined, data: GameData, ctx: ExtraKontextus): number {
  return alkalmazEffektek(0, aktívHatásokCélra(def?.extrák?.map(id => ({ id })), data.fegyverExtrák, ctx, 'CÉ'));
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
  const harcmodorCÉ = data.harcmodorBonusz.find(b => b.szint === harcmodorSzint)?.CÉ ?? -9;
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

export function calcÚjratöltésEnyhítés(session: Session, k: Karakter): number {
  if (!session.aktív_helyzetek.includes('Nyílpuska újratöltés')) return 0;
  return fortélyFok(k.fortélyok, 'nyílpuska_újratöltés_fejlesztése');
}

// --- Szorzó összeg ---

export interface SzorzóState {
  célMozgásId: number;
  lövészMozgásId: number;
  méretId: number;
  észlelhetőségId: number;
  szélId: number;
}

export function calcSzorzóÖsszeg(szorzok: TavharcSzorzok, state: SzorzóState): number {
  const get = (list: TavharcSzorzoEntry[], id: number) => list.find(e => e.id === id)?.szorzó ?? 0;
  return get(szorzok.célpont_mozgás, state.célMozgásId)
    + get(szorzok.lövész_mozgás, state.lövészMozgásId)
    + get(szorzok.célpont_méret, state.méretId)
    + get(szorzok.észlelhetőség, state.észlelhetőségId)
    + get(szorzok.szél, state.szélId);
}

// --- Lövéskitérés: l. loveskiteres-calc.ts ---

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
