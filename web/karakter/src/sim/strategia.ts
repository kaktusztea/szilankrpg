import { manőverTiltásOka } from '../engine/harc/combat-roll-info';
import type { GameData } from '../engine/data-loader';
import type { Karakter } from '../engine/types';
import { fortélyCélérték, harcFejlécÉrtékek } from './harc-cache';
import { karakterPáncélosztály } from '../engine/harc/tamadas-allapot';
import { képzettségSzint } from '../engine/azonosito';
import { buildRubrikák } from '../engine/harc/ep-logic';
import type { Fegyverviszony } from '../engine/harc/ve-csokkentes-calc';
import { aktívFegyverInfo, követelményÁllapot, aktívKönnyítések, manőverMaxMP, szitTáblákMódszerint } from '../engine/harc/manover';
import { fegyverhossz, haldoklik, harcképtelen, hosszFegyverviszony, közrefogott, párFegyverviszony } from './harc';
import { harcos, kitöltött, type Harcos, type Világ } from './vilag';
import { keretHibaSzöveg, keretHibák, tulajdonságPontok } from '../engine/keret/szabalyhuseg';
import { calcKpDetails } from '../engine/keret/kp-calc';
import type { Lépés } from './feloldas';
import type { ManőverLépés } from './manover';

/**
 * Built-in decision maker: a port of the Python `code/fegyvergenerator/taktikai_ai.py` (2026-12-04). At the start of every
 * round a weighted random choice: plan a manőver or not (the taktika comes from AI_STRATÉGIA, sim/auto.ts); target: the able opponent with the least ÉP, then the
 * lowest VÉ; the victim's counter MP is weighted random too. The situation is read from the real sim state (instead of the
 * Python model's approximations: requirements = engine, MP = the real pool, helyzetfüggő = the manőver's own table).
 * Melee only (as the Python AI). Decisions are steps (`beállít`, `manőver`), so a run is replayable.
 */

export type Rnd = () => number;

/** Python: BELHARC_KEZDEMENYEZES_KULONBSEG - heuristic, not a rule (fegyverhossz categories). */
const BELHARC_KEZDEMÉNYEZÉS_KÜLÖNBSÉG = 3;
const BELHARCI = 'Belharci helyzet';
const HÁTULRÓL = 'Hátulról támadás';
const FÖLDÖN = 'Földön fekve';
const ORVTÁMADÁS = 'Orvtámadás';

/** Per-fight memory (Python: `roham_elhasznalt`). */
export interface AiEmlék { rohamHasznált: Set<string> }

interface Helyzet {
  cél: string | null;
  fegyverhosszKülönbség: number;
  fegyverviszony: Fegyverviszony;
  sajátÉpArány: number;
  célÉpArány: number;
  /** Positive: the opponents outnumber the harcos. */
  túlerőEllene: number;
  /** Harcképes opponents (Kiváró: only against one, md/065_02). */
  ellenfélSzám: number;
  belharcban: boolean;
  erőKülönbség: number;
  többszörösTámadás: boolean;
  rohamElérhető: boolean;
  harcmodorSzint: number;
}

const helyzetek = (k: Karakter) => k.session.aktív_helyzetek;
const harcképes = (v: Világ, data: GameData) => v.harcosok.filter(h => !harcképtelen(h, data));

/** Remaining ÉP share (1 = unhurt) from the wound boxes. */
export function épArány(k: Karakter, data: GameData): number {
  const ép = harcFejlécÉrtékek(data, k).hc.épValue;
  if (ép <= 0) return 0;
  const telt = buildRubrikák(k.session.sebzések ?? [], ép).filter(r => r.típus !== '').length;
  return Math.max(0, 1 - telt / ép);
}

/** Python `celvalasztas`: the able opponent with the least remaining ÉP, then the lowest VÉ. */
export function célválasztás(v: Világ, id: string, data: GameData): string | null {
  const én = harcos(v, id);
  const jelöltek = harcképes(v, data).filter(h => h.oldal !== én.oldal).map(h => {
    const hc = harcFejlécÉrtékek(data, h.karakter);
    return { id: h.id, ép: épArány(h.karakter, data) * hc.hc.épValue, vé: hc.aktívVÉ ?? 0 };
  });
  jelöltek.sort((a, b) => a.ép - b.ép || a.vé - b.vé);
  return jelöltek[0]?.id ?? null;
}

function fegyverKategória(k: Karakter, data: GameData): string | undefined {
  return harcFejlécÉrtékek(data, k).sebzőDef?.kategória;
}

/** Python `belharcos_fegyver`: Közelharc-category weapon with the `belharcos_fegyver` extra. */
function belharcosFegyver(k: Karakter, data: GameData): boolean {
  const f = harcFejlécÉrtékek(data, k).sebzőDef;
  return !!f && f.kategória === 'közelharci' && !!f.extrák?.some(e => e.id === 'belharcos_fegyver');
}

/** Python `helyzet_felmeres`. */
function helyzetFelmérés(v: Világ, id: string, data: GameData, emlék: AiEmlék): Helyzet {
  const én = harcos(v, id);
  const k = én.karakter;
  const cél = célválasztás(v, id, data);
  const ck = cél ? harcos(v, cél).karakter : null;
  const th = harcFejlécÉrtékek(data, k);
  const ch = ck ? harcFejlécÉrtékek(data, ck) : null;
  const élők = harcképes(v, data);
  const mindkettő = !!ch?.ctx && !!th.ctx;
  return {
    cél,
    fegyverhosszKülönbség: mindkettő ? fegyverhossz(ch!) - fegyverhossz(th) : 0,
    fegyverviszony: ck ? hosszFegyverviszony(k, ck, data) : 'fegyverazonosság',
    sajátÉpArány: épArány(k, data),
    célÉpArány: ck ? épArány(ck, data) : 1,
    túlerőEllene: élők.filter(h => h.oldal !== én.oldal).length - élők.filter(h => h.oldal === én.oldal).length,
    ellenfélSzám: élők.filter(h => h.oldal !== én.oldal).length,
    belharcban: helyzetek(k).includes(BELHARCI),
    erőKülönbség: ck ? k.tulajdonságok.erő - ck.tulajdonságok.erő : 0,
    többszörösTámadás: (th.ctx?.result.támadások ?? 1) >= 2,
    rohamElérhető: !emlék.rohamHasznált.has(id) && !v.harc?.közelharcban?.includes(id),
    harcmodorSzint: th.ctx?.result.hk_harcmodor ?? 0,
  };
}

/** The Normál requirement on the current harcmodor (manoverek.yaml), 0 if none. */
function harcmodorKövetelmény(mid: string, data: GameData): number {
  const k = data.manoverek.find(m => m.id === mid)?.követelmények?.find(x => x.típus === 'képzettség' && x.név === 'harcmodor');
  return typeof k?.érték === 'number' ? k.érték : 0;
}

/** Python `manover_kovetelmeny_teljesul`: the candidate filter (and the KM's answer where the engine cannot decide). */
function pythonFeltétel(mid: string, v: Világ, id: string, cél: string, data: GameData, hm: number): boolean {
  const k = harcos(v, id).karakter;
  const ck = harcos(v, cél).karakter;
  const célNemFekszik = !helyzetek(ck).includes(FÖLDÖN);
  switch (mid) {
    case 'belharcba_kerülés': return belharcosFegyver(k, data) && !helyzetek(k).includes(BELHARCI);
    case 'belharcból_kibontakozás': return helyzetek(k).includes(BELHARCI);
    case 'mögékerülés': return !helyzetek(k).includes(HÁTULRÓL);
    case 'rávetődés_hátulról_észrevétlenül': return helyzetek(k).includes(ORVTÁMADÁS);
    case 'rávetődés_hátulról_egyszerűen': return helyzetek(k).includes(HÁTULRÓL);
    case 'földrevitel': return hm >= harcmodorKövetelmény(mid, data) && célNemFekszik;
    case 'átdobás_gáncsolás': return helyzetek(k).includes(BELHARCI) && célNemFekszik;
    case 'lábkirántás_szálfegyverrel': return fegyverKategória(k, data) === 'lándzsavívó' && célNemFekszik;
    case 'felállás_földről': return helyzetek(k).includes(FÖLDÖN);
    default: return false;
  }
}

type ManőverTáblák = GameData['manoverek'][number]['helyzetfüggő_módosítók'];

/** The Python model's Célszám modifier and the table it belongs to; `mod: 0` = none. */
function pythonHelyzetMód(mid: string, h: Helyzet): { kat: RegExp; mod: number } {
  if (mid === 'mögékerülés') {
    const arány = Math.abs(h.túlerőEllene) + 1;
    if (arány >= 4) return { kat: /túlerő/i, mod: -4 };
    return { kat: /túlerő/i, mod: arány === 3 ? -2 : 0 };
  }
  const erős = ['belharcba_kerülés', 'földrevitel', 'átdobás_gáncsolás', 'pajzzsal_felöklelés'].includes(mid);
  return { kat: /belharc körülmények|erő különbség/i, mod: erős ? -3 * Math.sign(h.erőKülönbség) : 0 };
}

/**
 * Python `*_helyzetfuggo_mod`: Erő difference (Belharc körülmények / Erő különbség) and outnumbering (Túlerő) as the
 * nearest row of the manőver's own table. The Python value is on the Célszám (- = easier), the sim table on the roll.
 */
function szituációs(mid: string, táblák: ManőverTáblák, data: GameData, belharcos: boolean, h: Helyzet): Pick<ManőverLépés, 'szituációs'> {
  const python = pythonHelyzetMód(mid, h);
  if (python.mod === 0) return {};
  const t = szitTáblákMódszerint(táblák, 'aktív', data, belharcos).find(x => python.kat.test(x.kategória) && x.mód !== 'multi');
  const cél = -python.mod;
  const sorok = (t?.sorok ?? []).map((s, i) => ({ i, é: s.érték })).filter(s => Math.sign(s.é) === Math.sign(cél));
  if (!t || !sorok.length) return {};
  sorok.sort((a, b) => Math.abs(a.é - cél) - Math.abs(b.é - cél));
  return { szituációs: { aktív: { [t.kategória]: sorok[0].i } } };
}

/** The manőver as a step (max MP), or null when the engine says an Erős requirement is missing. */
function manőverLépés(mid: string, v: Világ, id: string, cél: string, data: GameData, h: Helyzet): ManőverLépés | null {
  const def = data.manoverek.find(m => m.id === mid);
  if (!def) return null;
  const k = harcos(v, id).karakter;
  const { tk, ck } = párFegyverviszony(v, id, cél, data);
  const köv = követelményÁllapot(def.követelmények ?? [], k, data, tk.session, aktívFegyverInfo(k, k.session, data), ck.session);
  if (köv.erősHiány || manőverTiltásOka(def, tk.session, tk, data, { célSession: ck.session })) return null;
  // The KM's answer where the engine cannot decide.
  const kérdéses = !!def.követelmények?.length && köv.kezdőDöntés === 'pending';
  const követelmény: ManőverLépés['követelmény'] = köv.normálHiány ? 'normál' : 'mind';
  return {
    lépés: 'manőver', ki: id, cél, manőver: mid, mp: manőverMaxMP(k, k.session, data, 'aktív'),
    ...(kérdéses ? { követelmény } : {}), ...szituációs(def.id, def.helyzetfüggő_módosítók, data, def.típus === 'belharcos', h),
  };
}

/** Python `dontesi_szabalyok`: (action, weight) pairs available now. */
function szabályok(v: Világ, id: string, data: GameData, h: Helyzet): [string, number][] {
  const sz: [string, number][] = [];
  const m = (mid: string, w: number) => { if (h.cél && pythonFeltétel(mid, v, id, h.cél, data, h.harcmodorSzint)) sz.push([`manőver:${mid}`, w]); };
  if (h.fegyverhosszKülönbség >= BELHARC_KEZDEMÉNYEZÉS_KÜLÖNBSÉG) m('belharcba_kerülés', 3.0);
  if (h.belharcban && h.sajátÉpArány < 0.4) m('belharcból_kibontakozás', 2.5);
  if (h.túlerőEllene >= 1) m('mögékerülés', 1.5);
  m('felállás_földről', 5.0);
  m('földrevitel', 1.0);
  m('átdobás_gáncsolás', 2.0);
  m('lábkirántás_szálfegyverrel', 1.0);
  for (const mid of ['rávetődés_hátulról_észrevétlenül', 'rávetődés_hátulról_egyszerűen']) m(mid, 2.0);
  if (!h.belharcban) {
    if (h.rohamElérhető && h.fegyverviszony !== 'fegyverhátrány') sz.push(['taktika:roham', 1.2]);
    if (h.rohamElérhető && h.sajátÉpArány > 0.6 && h.célÉpArány < 0.35) sz.push(['taktika:öngyilkos_roham', 1.8]);
    if (h.fegyverviszony !== 'fegyverhátrány') sz.push(['taktika:fárasztás', 0.6]);
    sz.push(['taktika:kezdeményező', 0.8]);
    if (h.sajátÉpArány > 0.8 && h.ellenfélSzám === 1) sz.push(['taktika:kiváró', 1.0]);
    if (h.többszörösTámadás) sz.push(['taktika:plusz_támadás', 1.0]);
    if (h.sajátÉpArány > 0.5) sz.push(['taktika:támadás_erőből:1', 1.0]);
    if (h.sajátÉpArány < 0.5) sz.push(['taktika:visszafogott', 0.8]);
    sz.push(['taktika:tettetés', 0.3]);
    if (h.többszörösTámadás) sz.push(['taktika:1_támadás', 0.6]);
    sz.push(['taktika:érintő', 0.2]);
  }
  if (h.sajátÉpArány < 0.3) sz.push(['taktika:teljes_védekezés', 3.0]);
  else if (h.sajátÉpArány > 0.7 && !h.belharcban) sz.push(['taktika:támadó:3', 1.5]);
  else sz.push(['taktika:védő:3', 0.8]);
  sz.push(['nincs_váltás', 1.0]);
  return sz;
}

function súlyozott(sz: [string, number][], rnd: Rnd): string {
  const össz = sz.reduce((s, [, w]) => s + w, 0);
  let r = rnd() * össz;
  for (const [a, w] of sz) { r -= w; if (r <= 0) return a; }
  return sz[sz.length - 1][0];
}

/** A round's decision: steps to run now (taktika change) and an optional manőver for the harcos' first attack. */
export interface KörDöntés { lépések: Lépés[]; manőver?: ManőverLépés; akció: string }

/** Python `valassz_dontes` + `alkalmaz_dontes`. */
export function aiKörDöntés(v: Világ, id: string, data: GameData, rnd: Rnd, emlék: AiEmlék): KörDöntés {
  const h = helyzetFelmérés(v, id, data, emlék);
  const akció = súlyozott(szabályok(v, id, data, h), rnd);
  if (akció.startsWith('manőver:') && h.cél) {
    const l = manőverLépés(akció.slice('manőver:'.length), v, id, h.cél, data, h);
    return l ? { lépések: [], manőver: l, akció } : { lépések: [], akció: `${akció} (nem végezhető)` };
  }
  // A taktika roll only means "no manőver this round" (the Python weights keep the manőver rate); the taktika itself is
  // set by sim/auto.ts from AI_STRATÉGIA (sim/szabaly-strategia.ts).
  return { lépések: [], akció: akció.startsWith('taktika:') ? 'nincs_manőver' : akció };
}

/** Python `ellenfel_mp_counter_dontes`: the victim's counter MP (0..its max). */
export function aiEllenMp(v: Világ, célId: string, mid: string, támadóId: string, data: GameData, rnd: Rnd): number {
  const c = harcos(v, célId).karakter;
  const könnyítve = aktívKönnyítések(harcos(v, támadóId).karakter.session, data).length > 0;
  const max = manőverMaxMP(c, c.session, data, 'passzív', könnyítve);
  if (max <= 0) return 0;
  const ch = harcFejlécÉrtékek(data, c);
  let veszély = 0.3;
  if (mid === 'belharcba_kerülés' && ch.ctx && !belharcosFegyver(c, data)) veszély = 0.8;
  if (mid === 'mögékerülés') veszély = 0.5;
  const r = rnd();
  if (r > veszély) return 0;
  if (r > veszély / 2) return Math.max(1, Math.floor(max / 2));
  return max;
}

// ---------------------------------------------------------------- nézet (for an AI agent)

/** Can the harcos start this manőver now, as far as the machine knows. */
function követelményCímke(köv: ReturnType<typeof követelményÁllapot>): string {
  if (köv.erősHiány) return 'erős hiány';
  if (köv.kezdőDöntés === 'pending') return 'KM dönt';
  return köv.normálHiány ? 'normál hiány' : 'teljesül';
}

/** A compact view of one harcos for a decision (the full karakter JSON is too big for an agent). */
function nézet(v: Világ, id: string, data: GameData) {
  const h = harcos(v, id);
  const k = h.karakter;
  const hf = harcFejlécÉrtékek(data, k);
  const ép = hf.hc.épValue;
  return {
    id, oldal: h.oldal, ...kitöltött({ szerep: h.szerep, njk: h.njk }), név: k.név, tsz: k.tsz,
    ...(k.lény_regeneráció?.vé_teljes || k.lény_regeneráció?.ép ? { lényRegeneráció: k.lény_regeneráció } : {}), halott: !!h.halott, harcképtelen: harcképtelen(h, data), haldoklik: haldoklik(k, data), stabilizált: !!h.stabilizált,
    // Közrefogás: who attacked it in melee this round (a 2nd attacker neutralizes its Fegyverelőny - sim/harc.ts közrefogott).
    közrefogva: közrefogott(v, id, data), támadói: v.harc?.támadók?.[id] ?? [],
    ÉP: { max: ép, maradék: Math.round(épArány(k, data) * ép) },
    TÉ: hf.aktívTÉ, VÉ: hf.aktívVÉ, KÉ: hf.hc.ké, fegyver: hf.ctx?.result.fegyver_név ?? null, fegyverhossz: hf.ctx ? fegyverhossz(hf) : null,
    támadások: hf.ctx?.result.támadások ?? 0, SP: hf.aktívSP ?? null, átütés: hf.sebző?.Átütés ?? 0,
    sebzésjelleg: hf.sebző?.módok?.[0]?.jelleg ?? null, SFÉ: hf.hc.sfé_fizikai,
    páncélosztály: karakterPáncélosztály(k, k.session, data.sebzésjellegPáncélMátrix),
    véRegeneráció: fortélyCélérték(data, k, 'vé_regeneráció'), fájdalomtűrés: képzettségSzint(k.képzettségek, 'fájdalomtűrés'),
    vé_csökkenés: k.session.vé_csökkenés, manőverPont: manőverMaxMP(k, k.session, data, 'aktív'),
    taktikák: k.session.aktív_taktikák, helyzetek: k.session.aktív_helyzetek, státuszok: k.session.aktív_státuszok,
    manőverek: data.manoverek.filter(m => m.típus !== 'lovas' && !manőverTiltásOka(m, k.session, k, data)).map(m => {
      const köv = követelményÁllapot(m.követelmények ?? [], k, data, k.session, aktívFegyverInfo(k, k.session, data));
      return { id: m.id, nehézség: m.nehézség, fázisok: m.fázisok,
        követelmény: követelményCímke(köv) };
    }).filter(m => m.követelmény !== 'erős hiány'),
  };
}

/** The whole scene for an agent: round, the attack queue head, every harcos' view. */
export function jelenet(v: Világ, data: GameData) {
  return { kör: v.kör, következő: v.harc?.sor[0] ?? null, manőver: v.harc?.manőver ?? null, harcosok: v.harcosok.map((h: Harcos) => nézet(v, h.id, data)) };
}

/** `ellenoriz`: creation limits and the main combat values per harcos (for checking generated teams). */
export function keretJelentés(világ: Világ, data: GameData) {
  const nézetek = jelenet(világ, data).harcosok;
  return világ.harcosok.map(h => {
    const k = h.karakter;
    const kp = calcKpDetails(data, k);
    const tp = tulajdonságPontok(data, k.tulajdonságok, k.tsz);
    const n = nézetek.find(x => x.id === h.id)!;
    return {
      id: h.id, oldal: h.oldal, név: k.név, tsz: k.tsz, faj: k.hátterek?.faj, ...kitöltött({ szerep: h.szerep, njk: h.njk }),
      keretek: { KP: `${kp.elköltöttKp}/${kp.elköltöttKp + kp.maradékKp}`, primer: `${kp.primerKöltés}/${kp.primerKöltés + kp.primerMaradt}`, tulajdonságPont: `${tp.elköltött}/${tp.keret}` },
      hibák: keretHibák(data, k),
      harc: { ÉP: n.ÉP.max, KÉ: n.KÉ, TÉ: n.TÉ, VÉ: n.VÉ, SP: n.SP, fegyver: n.fegyver, támadások: n.támadások, páncélosztály: n.páncélosztály, SFÉ: n.SFÉ, MP: n.manőverPont },
    };
  });
}

/** Broken creation limits, one line each ("a: ..."). */
export const keretFigyelmeztetések = (v: Világ, data: GameData): string[] =>
  v.harcosok.flatMap(h => keretHibák(data, h.karakter).map(x => `${h.id}: ${keretHibaSzöveg(x)}`));
