import type { GameData } from '../engine/data-loader';
import type { Karakter } from '../engine/types';
import type { ManoverEntry, ManoverGépiHatás, ModositoTabla } from '../engine/data-types';
import { clampEHSzint, EH_SZINT_MAX, type Kocka } from '../engine/dice';
import { manőverDobás } from '../engine/harc/dobasok';
import { harcFejlécÉrtékek } from './harc-cache';
import { collectManőverEllenpróbaHatások, netElőnySzint } from '../engine/harc/combat-roll-info';
import {
  aktívFegyverInfo, ellenpróbaTöbblet, fegyverMódHiány, követelményCimke, gépiHelyzetVáltozás, fázisCselekvő, getBelharcFok, aktívKönnyítések, könnyítettFázisok, követelményÁllapot, helyzetKövetelményHiány,
  manőverEllenpróbaForrások, manőverEllenpróbaMódosító, manőverMaxMP, manőverVégeredmény, parseFázisok, szitModKezdőÁllapot,
  sikertelenManőverVéCsökkentés, szitModÁllapot, szitTáblákMódszerint,
} from '../engine/harc/manover';
import { SimHiba } from './kocka';
import { táblaVálasztás, type TáblaVálasztás } from './tabla-valasztas';
import { harcos, hatásSor, kitöltött, ÜRES_HARC, type ManőverFolyamat, type Világ } from './vilag';
import { cserél, csapás, fixVéCsökkentésCélon, harcképtelen, lekerülLe, párEllenőrzés, párFegyverviszony, sebAlkalmaz, sessionCsere, sorbólKövetkező, taktikaTiltóHelyzet } from './harc';

/**
 * Manőver (md/066_03-04): `manőver` starts it (choices committed before the rolls: MP, requirements, helyzetfüggő
 * rows - it uses up the applier's attack), then one `manőver_fázis` step per phase: Megakasztás (the opponent's extra
 * attack), Végrehajtás (TÉ + modifier vs VÉ, no wound; a miss reduces VÉ), Ellenpróba (Manőver Alap + k10 vs Célszám).
 * The rules come from engine/harc/manover (the popup uses the same functions).
 */

export interface ManőverLépés {
  lépés: 'manőver';
  ki: string;
  cél: string;
  /** Manőver id (manoverek.yaml). */
  manőver: string;
  mp?: number;
  ellenMp?: number;
  /** KM decision on requirements the machine cannot judge: all met / a Normál one missing / an Erős one missing. */
  követelmény?: 'mind' | 'normál' | 'erős';
  szituációs?: { aktív?: TáblaVálasztás; passzív?: TáblaVálasztás };
}

export interface ManőverFázisLépés {
  lépés: 'manőver_fázis';
  /** Hand-set Előny/Hátrány / static bonus on this phase's roll. */
  eh?: number;
  kézi?: number;
  /** Megakasztás / Végrehajtás: the attacker's weapon mode; E of a `sebzés` manőver: damage choices, as in `támadás`
   *  (mód only without a V phase). SFÉ / ÉP bonus come from the manőver's gépi_hatás. */
  mód?: number;
  sebzésEh?: number;
  sebzésKézi?: number;
  elpusztíthatatlan?: boolean;
  dobások?: number[];
}

/** The manőver in progress is dropped: the MP is kept (the used-up attack and the manőver of the round are not given back). */
export interface ManőverMegszakítLépés { lépés: 'manőver_megszakít' }

export const MANŐVER_KULCSOK = {
  manőver: ['lépés', 'ki', 'cél', 'manőver', 'mp', 'ellenMp', 'követelmény', 'szituációs'],
  manőver_fázis: ['lépés', 'eh', 'kézi', 'mód', 'sebzésEh', 'sebzésKézi', 'elpusztíthatatlan', 'dobások'],
  manőver_megszakít: ['lépés'],
};

export function manőverMegszakít(v: Világ, data: GameData) {
  const m = v.harc?.manőver;
  if (!m) throw new SimHiba('nincs folyamatban lévő manőver');
  const világ = { ...v, harc: { ...v.harc!, manőver: undefined } };
  return {
    világ: lekerülLe(világ, m.ki, data, 'manőver'),
    eredmény: { manőver: m.manőver, megszakítva: m.fázisok[m.eredmények.indexOf('pending')], mpMegmarad: { [m.ki]: m.mp, [m.cél]: m.ellenMp } },
  };
}

function manőverDef(data: GameData, id: string): ManoverEntry {
  const m = data.manoverek.find(x => x.id === id);
  if (!m) throw new SimHiba(`ismeretlen manőver: "${id}"`);
  return m;
}

/** Helyzetfüggő rows: the automatic start state (feltétel), overridden by the step's choice. */
function szitMod(táblák: ModositoTabla[], k: Karakter, data: GameData, választás: TáblaVálasztás | undefined, oldal: string, célLefedettség?: number, célHelyzetek?: string[]) {
  const kezdő = szitModKezdőÁllapot(táblák, k, k.session, data, célLefedettség, célHelyzetek);
  const { single, multi } = táblaVálasztás(táblák, választás, kezdő, `szituációs.${oldal}`, true);
  return szitModÁllapot(táblák, single, multi, data);
}

type KövetelményDöntés = 'mind' | 'normál' | 'erős';

/** The requirement decision: what the machine can judge, the rest by the step's `követelmény` (KM). */
function követelményDöntés(def: ManoverEntry, köv: ReturnType<typeof követelményÁllapot>, választás: ManőverLépés['követelmény']): KövetelményDöntés {
  // No requirement at all: nothing to decide (like the popup's skipped 0. step).
  const gépi = def.követelmények?.length ? köv.kezdőDöntés : 'mind';
  if (választás !== undefined) {
    if (gépi === 'erős' && választás !== 'erős') throw new SimHiba('követelmény: egy Erős követelmény gépileg hiányzik (auto-kudarc)');
    if (köv.normálHiány && választás === 'mind') throw new SimHiba('követelmény: egy Normál követelmény gépileg hiányzik (normál / erős)');
    return választás;
  }
  if (gépi === 'pending') {
    const lista = def.követelmények.map((k, i) => `${k.erősség} ${k.leírás || k.név || k.típus}: ${köv.teljesülések[i] ?? '?'}`);
    throw new SimHiba(`követelmény kell (mind / normál / erős): ${lista.join('; ')}`);
  }
  return gépi;
}

/** The MP both sides commit before the rolls (md/066_02), checked. */
function mpVállalás(l: ManőverLépés, t: Karakter, c: Karakter, könnyítők: string[], data: GameData) {
  const mp = l.mp ?? 0;
  const ellenMp = l.ellenMp ?? 0;
  const max = manőverMaxMP(t, t.session, data, 'aktív');
  const maxEllen = manőverMaxMP(c, c.session, data, 'passzív', könnyítők.length > 0);
  if (!Number.isInteger(mp) || mp < 0 || mp > max) throw new SimHiba(`mp: 0..${max}`);
  if (!Number.isInteger(ellenMp) || ellenMp < 0 || ellenMp > maxEllen) {
    throw new SimHiba(`ellenMp: 0..${maxEllen}${könnyítők.length ? ` (${könnyítők.join(' / ')}: nincs ellen-MP)` : ''}`);
  }
  return { mp, ellenMp };
}

export function manőver(v: Világ, l: ManőverLépés, data: GameData) {
  párEllenőrzés(v, l.ki, l.cél, data);
  const def = manőverDef(data, l.manőver);
  const maxManőver = data.konstansok.max_manőver_per_kör;
  const eddigi = v.harc?.manőverHasznált?.filter(id => id === l.ki).length ?? 0;
  if (eddigi >= maxManőver) throw new SimHiba(`${l.ki}: ebben a körben már alkalmazott manővert (max ${maxManőver} / kör)`);
  const { tétel, maradék, kimaradt } = sorbólKövetkező(v, l.ki, data);
  const t = harcos(v, l.ki).karakter;
  const c = harcos(v, l.cél).karakter;
  const tiltó = taktikaTiltóHelyzet(t.session, data);
  if (tiltó && t.session.aktív_taktikák.length) throw new SimHiba(`${l.ki}: ${tiltó} helyzetben harci taktika nem használható`);

  // Phases: the applier's Meglepetés / Orvtámadás (md/066_03); a harcképtelen defender: only the Ellenpróba (md/081).
  const könnyítések = aktívKönnyítések(t.session, data);
  const fázisok = könnyítettFázisok(parseFázisok(def.fázisok), könnyítések, harcképtelen(harcos(v, l.cél), data));

  // Harci helyzet requirements see the pair's Fegyverviszony; an Erős one missing: not selectable (nothing consumed).
  const { tk, ck } = párFegyverviszony(v, l.ki, l.cél, data);
  const hiány = helyzetKövetelményHiány(def.követelmények, t, data, tk.session, ck.session);
  if (hiány != null) throw new SimHiba(`${l.ki}: ${def.név} nem választható - hiányzó Erős követelmény: ${hiány}`);
  const köv = követelményÁllapot(def.követelmények ?? [], t, data, tk.session, aktívFegyverInfo(t, t.session, data), ck.session);
  const döntés = követelményDöntés(def, köv, l.követelmény);
  const { mp, ellenMp } = mpVállalás(l, t, c, könnyítések.map(h => h.név), data);

  // The sim knows the target's armour (Precíz támadás lefedettség rows); the webapp does not.
  const belharcos = def.típus === 'belharcos';
  const célLefedettség = harcFejlécÉrtékek(data, c).hc.páncélLefedettség;
  const aktív = szitMod(szitTáblákMódszerint(def.helyzetfüggő_módosítók, 'aktív', data, belharcos), t, data, l.szituációs?.aktív, 'aktív',
    célLefedettség, c.session.aktív_helyzetek);
  const passzív = szitMod(szitTáblákMódszerint(def.helyzetfüggő_módosítók, 'passzív', data, belharcos), c, data, l.szituációs?.passzív, 'passzív');

  const alapHarc = v.harc ?? ÜRES_HARC;
  const harc = { ...alapHarc, sor: maradék, manőverHasznált: [...(alapHarc.manőverHasznált ?? []), l.ki] };
  const fej = {
    ki: l.ki, cél: l.cél, manőver: def.id, sorTétel: tétel ?? null, kimaradt, fázisok, követelmény: { teljesülések: köv.teljesülések, döntés },
    mp, ellenMp, szitMod: { aktív: aktív.összeg, passzív: passzív.összeg },
  };
  // The manőver fails at once, nothing is rolled.
  const azonnaliKudarc = (ok: string) => (
    { világ: lekerülLe({ ...v, harc }, l.ki, data, 'manőver'), eredmény: { ...fej, végeredmény: 'sikertelen', ok } }
  );
  if (döntés === 'erős') return azonnaliKudarc('Erős követelmény hiányzik');
  if (passzív.immunis) return azonnaliKudarc(`immunis: ${passzív.immunisLeírás}`);
  if (!fázisok.length) return azonnaliKudarc('nincs fázis');

  const folyamat: ManőverFolyamat = {
    ki: l.ki, cél: l.cél, manőver: def.id, fázisok, eredmények: fázisok.map(() => 'pending'), mp, ellenMp,
    szitMod: { aktív: aktív.összeg, passzív: passzív.összeg, lehetetlen: aktív.lehetetlen }, követelményDöntés: döntés,
  };
  return { világ: { ...v, harc: { ...harc, manőver: folyamat } }, eredmény: { ...fej, végeredmény: 'folyamatban', következő: fázisok[0] } };
}

type Részlet = Record<string, unknown>;

/** What one phase needs: the manőver in progress, its definition, the step's choices. */
interface FázisKontextus { m: ManőverFolyamat; def: ManoverEntry; l: ManőverFázisLépés; data: GameData; kocka: Kocka }
interface FázisEredmény { világ: Világ; siker: boolean; részlet: Részlet; végrehajtás?: ManőverFolyamat['végrehajtás'] }

/** The manőver wounds with the weapon (Precíz támadás). */
const sebzőManőver = (def: ManoverEntry): boolean => !!def.gépi_hatás?.some(h => h.típus === 'sebzés');
const vanSebzésMező = (l: ManőverFázisLépés): boolean => l.sebzésEh !== undefined || l.sebzésKézi !== undefined || l.elpusztíthatatlan !== undefined;

/** The applier's weapon mode (V roll, or the damage without V) must meet the Erős weapon requirements (md/066_05 pontra: szúró). */
function módEllenőrzés(v: Világ, ki: string, def: ManoverEntry, mód: number | undefined, data: GameData) {
  const t = harcos(v, ki).karakter;
  const info = aktívFegyverInfo(t, t.session, data);
  const jelleg = harcFejlécÉrtékek(data, t).sebző?.módok?.[mód ?? 0]?.jelleg;
  const hiány = info && jelleg ? fegyverMódHiány(def.követelmények, t, data, info, jelleg) : null;
  if (hiány) throw new SimHiba(`${ki}: a ${mód ?? 0}. fegyvermód (${jelleg}) nem felel meg: ${követelményCimke(hiány, data)}`);
}

/** Ellenpróba: Manőver Alap + k10 vs the Célszám (md/066_04). */
function ellenpróbaFázis(v: Világ, { m, def, l, data, kocka }: FázisKontextus): FázisEredmény {
  const vanVégrehajtás = m.fázisok.includes('V');
  if (!sebzőManőver(def) && (l.mód !== undefined || vanSebzésMező(l))) throw new SimHiba('manőver_fázis E: mód / sebzésEh / sebzésKézi / elpusztíthatatlan nem kell');
  if (l.mód !== undefined && vanVégrehajtás) throw new SimHiba('manőver_fázis E: a mód a Végrehajtásé (V lépés)');
  if (sebzőManőver(def) && !vanVégrehajtás) módEllenőrzés(v, m.ki, def, l.mód, data);

  const t = harcos(v, m.ki).karakter;
  const c = harcos(v, m.cél).karakter;
  const mk = data.konstansok.manőver;
  const belharcos = def.típus === 'belharcos';
  const th = harcFejlécÉrtékek(data, t).hc;
  const ch = harcFejlécÉrtékek(data, c).hc;
  const alap = th.manőverAlap + manőverEllenpróbaMódosító(m.mp, getBelharcFok(t), m.szitMod.aktív, belharcos, mk) + (l.kézi ?? 0);
  const többlet = ellenpróbaTöbblet(def, m.fázisok, m.eredmények);
  const célszám = def.nehézség + többlet + ch.manőverAlap + manőverEllenpróbaMódosító(m.ellenMp, getBelharcFok(c), m.szitMod.passzív, belharcos, mk);
  if (m.szitMod.lehetetlen) return { világ: v, siker: false, részlet: { alap, célszám, lehetetlen: true } };

  const források = manőverEllenpróbaForrások(m.követelményDöntés, collectManőverEllenpróbaHatások(t.session, t, data, th.feltételTeljesül), mk);
  const ehSzint = l.eh ?? clampEHSzint(netElőnySzint(források));
  const dobás = manőverDobás(ehSzint, mk.ellenpróba_kocka, kocka);
  const összeg = alap + dobás.eredmény;
  return {
    világ: v, siker: összeg >= célszám,
    részlet: { alap, ehSzint, ehForrások: források.map(hatásSor), dobás, összeg, célszám, ...kitöltött({ többlet }) },
  };
}

/** Megakasztás (by default the opponent's extra attack) or Végrehajtás (the applier's TÉ + modifier, no wound). */
function csapásFázis(v: Világ, fázis: 'M' | 'V', { m, def, l, data, kocka }: FázisKontextus): FázisEredmény {
  const cselekvő = fázis === 'M' ? fázisCselekvő('M', def.fázis_cselekvő) : 'én';
  const [ki, cél] = cselekvő === 'én' ? [m.ki, m.cél] : [m.cél, m.ki];
  if (fázis === 'V') {
    if (vanSebzésMező(l)) throw new SimHiba('manőver_fázis V: nem sebez (sebzésEh / sebzésKézi / elpusztíthatatlan nem kell)');
    módEllenőrzés(v, ki, def, l.mód, data);
  }
  const r = csapás(v, ki, cél, {
    fajta: fázis === 'M' ? 'megakasztás' : 'végrehajtás', extraTÉ: def.végrehajtás_té_módosító,
    mód: l.mód, eh: l.eh, kézi: l.kézi, sebzésEh: l.sebzésEh, sebzésKézi: l.sebzésKézi, elpusztíthatatlan: l.elpusztíthatatlan,
  }, data, kocka);
  const közös = { világ: r.világ, siker: r.talált, részlet: r.eredmény };
  if (fázis === 'M' || !r.talált || !sebzőManőver(def)) return közös;
  // A sebző manőver's Végrehajtás hit is kept for the damage (túldobás, k20 Előny).
  const e = r.eredmény as { támadóÉrték: number; védőVÉ: number; téDobás: { eredmény: number } };
  return { ...közös, végrehajtás: { mód: l.mód ?? 0, támadóÉrték: e.támadóÉrték, vé: e.védőVÉ, k20: e.téDobás.eredmény } };
}

/** The end of the manőver: spent MP, a failure's fixed VÉ csökkentés, a success' gépi_hatás, `lekerül: manőver` helyzetek. */
function manőverLezárás(v: Világ, sikeres: boolean, c: FázisKontextus) {
  const { m, def, data } = c;
  // MP is spent when the manőver is carried to its end, on both sides (any outcome); `manőver_megszakít` keeps it.
  let világ = mpKöltés(mpKöltés(v, m.ki, m.mp), m.cél, m.ellenMp);
  let véCsökkentés: number | undefined;
  let gépi: Omit<GépiEredmény, 'világ'> = { sorok: [] };
  if (sikeres) {
    ({ világ, ...gépi } = gépiHatások(világ, c));
  } else {
    // Sikertelen manőver → fix VÉ csökkentés a célon, ha a definíciójában van Végrehajtás (md/066_04).
    const érték = sikertelenManőverVéCsökkentés(def, data.konstansok.manőver);
    if (érték > 0) ({ világ, tényleges: véCsökkentés } = fixVéCsökkentésCélon(világ, m.cél, érték, data));
  }
  // Orvtámadás goes off after the manőver's damage (its bonuses count for that blow).
  return { világ: lekerülLe(világ, m.ki, data, 'manőver'), véCsökkentés, gépi };
}

export function manőverFázis(v: Világ, l: ManőverFázisLépés, data: GameData, kocka: Kocka) {
  const m = v.harc?.manőver;
  if (!m) throw new SimHiba('nincs folyamatban lévő manőver (előbb: manőver)');
  if (Math.abs(l.eh ?? 0) > EH_SZINT_MAX) throw new SimHiba('eh: -2..+2');
  const def = manőverDef(data, m.manőver);
  const i = m.eredmények.indexOf('pending');
  const fázis = m.fázisok[i];
  const c: FázisKontextus = { m, def, l, data, kocka };
  const kezdet: Világ = { ...v, harc: { ...v.harc!, manőver: undefined } };
  const r = fázis === 'E' ? ellenpróbaFázis(kezdet, c) : csapásFázis(kezdet, fázis, c);

  const eredmény = r.siker ? 'igen' : 'nem';
  const eredmények = m.eredmények.map((e, j) => (j === i ? eredmény : e));
  const folyamat: ManőverFolyamat = { ...m, eredmények, ...kitöltött({ végrehajtás: r.végrehajtás }) };
  const végeredmény = manőverVégeredmény(def, m.fázisok, eredmények, { immunis: false, követelményDöntés: m.követelményDöntés, vanKövetelmény: false });
  const fej = { manőver: def.id, fázis, eredmény, ...r.részlet, végeredmény };
  if (végeredmény === 'folyamatban') {
    return { világ: { ...r.világ, harc: { ...r.világ.harc!, manőver: folyamat } }, eredmény: { ...fej, következő: m.fázisok[i + 1] } };
  }
  const sikeres = végeredmény === 'sikeres';
  const vég = manőverLezárás(r.világ, sikeres, { ...c, m: folyamat });
  const büntetve = sikeres && !!def.ellenpróba_bünteti && m.fázisok.some((f, j) => f === 'E' && eredmények[j] === 'nem');
  return {
    világ: vég.világ,
    eredmény: {
      ...fej,
      ...kitöltött({ büntetve }),
      // `gépi_hatás` is applied here; the rest of the `hatás` text is the tester's (e.g. `beállít`).
      ...(sikeres ? { hatás: def.hatás, gépiHatás: vég.gépi.sorok } : {}),
      ...kitöltött({ sebzés: vég.gépi.sebzés }),
      ...(vég.véCsökkentés !== undefined ? { véCsökkentés: vég.véCsökkentés } : {}),
    },
  };
}

function mpKöltés(v: Világ, id: string, mp: number): Világ {
  if (!mp) return v;
  return cserél(v, id, h => sessionCsere(h, { ...h.karakter.session, manőver_pont_használt: h.karakter.session.manőver_pont_használt + mp }));
}

// ---------------------------------------------------------------- gépi hatás

/** `sorok`: what happened, for the step's result; `sebzés`: the details of the weapon damage. */
interface GépiEredmény { világ: Világ; sorok: string[]; sebzés?: Részlet }
type GépiHatás = (v: Világ, id: string, h: ManoverGépiHatás, c: FázisKontextus) => GépiEredmény;

const eseményekkel = (sor: string, események: string[] | undefined): string => (események?.length ? `${sor} - ${események.join(', ')}` : sor);

const helyzetVáltozás: GépiHatás = (v, id, h) => {
  const s = harcos(v, id).karakter.session;
  const r = gépiHelyzetVáltozás([h], h.kire, s.aktív_helyzetek);
  return { világ: cserél(v, id, x => sessionCsere(x, { ...s, aktív_helyzetek: r.helyzetek })), sorok: r.változás.map(x => `${id}: ${x}`) };
};

const fixSeb: GépiHatás = (v, id, h, { data, kocka }) => {
  const r = sebAlkalmaz(v, id, Number(h.érték), h.seb_típus ?? 'Z', data, kocka, { véTalálat: false, bunyó: false });
  return { világ: r.világ, sorok: [eseményekkel(`${id}: ${h.érték} ÉP seb (${h.seb_típus})`, r.események)] };
};

/** Weapon damage as on a hit (Precíz támadás, md/066_05): goes on from the Végrehajtás roll if there was one. */
const fegyverSebzés: GépiHatás = (v, id, h, { m, l, data, kocka }) => {
  const r = csapás(v, m.ki, m.cél, {
    fajta: 'sebzés', előző: m.végrehajtás ?? null, mód: m.végrehajtás?.mód ?? l.mód, sebzésEh: l.sebzésEh, sebzésKézi: l.sebzésKézi,
    elpusztíthatatlan: l.elpusztíthatatlan, sfé: h.sfé, csupasz: h.csupasz, épBónusz: h.érték != null ? Number(h.érték) : undefined,
  }, data, kocka);
  const e = r.eredmény as { végsőSP?: number; nemSebez?: string | null; események?: string[] };
  const sor = e.nemSebez ? `${id}: nem sebez (${e.nemSebez})` : `${id}: ${e.végsőSP} SP sebzés`;
  return { világ: r.világ, sorok: [eseményekkel(sor, e.események)], sebzés: r.eredmény };
};

const támadásVesztés: GépiHatás = (v, id) => {
  const sor = v.harc?.sor ?? [];
  const i = sor.findIndex(t => t.ki === id);
  if (i < 0) return { világ: v, sorok: [`${id}: nincs több támadása ebben a körben (a KM vezeti a következőre)`] };
  return { világ: { ...v, harc: { ...v.harc!, sor: sor.filter((_, j) => j !== i) } }, sorok: [`${id}: elveszti a következő támadását`] };
};

const halál: GépiHatás = (v, id) => ({ világ: cserél(v, id, h => ({ ...h, halott: true })), sorok: [`${id}: meghal`] });

/** Out of melee (Kibontakozás, md/066_05): a Roham (nekifutás) is possible again. */
const közelharcbólKi: GépiHatás = (v, id) => (
  { világ: v.harc?.közelharcban ? { ...v, harc: { ...v.harc, közelharcban: v.harc.közelharcban.filter(x => x !== id) } } : v, sorok: [] }
);

const GÉPI_HATÁSOK: Record<ManoverGépiHatás['típus'], GépiHatás> = {
  helyzet_be: helyzetVáltozás, helyzet_ki: helyzetVáltozás, seb: fixSeb, sebzés: fegyverSebzés,
  támadás_vesztés: támadásVesztés, halál, közelharcból_ki: közelharcbólKi,
};

/** manoverek.yaml `gépi_hatás` of a successful manőver, in order. */
function gépiHatások(v: Világ, c: FázisKontextus): GépiEredmény {
  let világ = v;
  const sorok: string[] = [];
  let sebzés: Részlet | undefined;
  for (const h of c.def.gépi_hatás ?? []) {
    const r = GÉPI_HATÁSOK[h.típus](világ, h.kire === 'alkalmazó' ? c.m.ki : c.m.cél, h, c);
    világ = r.világ;
    sorok.push(...r.sorok);
    sebzés = r.sebzés ?? sebzés;
  }
  return { világ, sorok, sebzés };
}
