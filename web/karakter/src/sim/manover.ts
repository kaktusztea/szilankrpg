import type { GameData } from '../engine/data-loader';
import type { Karakter } from '../engine/types';
import type { ManoverEntry, ModositoTabla } from '../engine/data-types';
import { clampEHSzint, type Kocka } from '../engine/dice';
import { manőverDobás } from '../engine/harc/dobasok';
import { harcFejlécÉrtékek } from './harc-cache';
import { collectManőverEllenpróbaHatások, netElőnySzint } from '../engine/harc/combat-roll-info';
import {
  aktívFegyverInfo, ellenpróbaTöbblet, fegyverMódHiány, követelményCimke, gépiHelyzetVáltozás, fázisCselekvő, getBelharcFok, helyzetKönnyítés, könnyítettFázisok, követelményÁllapot, helyzetKövetelményHiány,
  manőverEllenpróbaForrások, manőverEllenpróbaMódosító, manőverMaxMP, manőverVégeredmény, parseFázisok, szitModKezdőÁllapot,
  sikertelenManőverVéCsökkentés, szitModÁllapot, szitTáblákMódszerint,
} from '../engine/harc/manover-dobas-calc';
import { SimHiba } from './kocka';
import { harcos, type HarcÁllapot, type ManőverFolyamat, type Világ } from './vilag';
import { csapás, fixVéCsökkentésCélon, harcképtelen, lekerülLe, párEllenőrzés, párFegyverviszony, sebAlkalmaz, sorbólKövetkező, taktikaTiltóHelyzet } from './harc';

/**
 * Manőver (md/066_03-04): `manőver` starts it (choices committed before the rolls: MP, requirements, helyzetfüggő
 * rows - it uses up the applier's attack), then one `manőver_fázis` step per phase: Megakasztás (the opponent's extra
 * attack), Végrehajtás (TÉ + modifier vs VÉ, no wound; a miss reduces VÉ), Ellenpróba (Manőver Alap + k10 vs Célszám).
 * The rules come from engine/harc/manover-dobas-calc.ts (the popup uses the same functions).
 */

/** Helyzetfüggő rows: kategória → row index (single) / row indexes (multi); missing = the automatic start state. */
type SzitVálasztás = Record<string, number | number[]>;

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
  szituációs?: { aktív?: SzitVálasztás; passzív?: SzitVálasztás };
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
  return { világ: lekerülLe({ ...v, harc: { ...v.harc!, manőver: undefined } }, m.ki, data, 'manőver'), eredmény: { manőver: m.manőver, megszakítva: m.fázisok[m.eredmények.indexOf('pending')], mpMegmarad: { [m.ki]: m.mp, [m.cél]: m.ellenMp } } };
}

function manőverDef(data: GameData, id: string): ManoverEntry {
  const m = data.manoverek.find(x => x.id === id);
  if (!m) throw new SimHiba(`ismeretlen manőver: "${id}"`);
  return m;
}

/** Helyzetfüggő rows: the automatic start state (feltétel), overridden by the step's choice. */
function szitMod(táblák: ModositoTabla[], k: Karakter, data: GameData, v: SzitVálasztás | undefined, oldal: string, célLefedettség?: number, célHelyzetek?: string[]) {
  const { single, multi } = szitModKezdőÁllapot(táblák, k, k.session, data, célLefedettség, célHelyzetek);
  for (const [kat, sel] of Object.entries(v ?? {})) {
    const t = táblák.find(x => x.kategória === kat);
    if (!t) throw new SimHiba(`szituációs.${oldal}: ismeretlen kategória "${kat}" (${táblák.map(x => x.kategória).join(', ') || 'nincs'})`);
    const sorok = typeof sel === 'number' ? [sel] : sel;
    if (sorok.some(i => !(i in t.sorok) && i !== -1)) throw new SimHiba(`szituációs.${oldal}.${kat}: sorindex 0..${t.sorok.length - 1} (-1 = egyik sem)`);
    if (t.mód === 'multi') multi[kat] = t.sorok.map((_, i) => sorok.includes(i));
    else if (typeof sel === 'number') single[kat] = sel;
    else throw new SimHiba(`szituációs.${oldal}.${kat}: egyválasztós tábla, egy sorindex kell`);
  }
  return szitModÁllapot(táblák, single, multi, data);
}

export function manőver(v: Világ, l: ManőverLépés, data: GameData) {
  párEllenőrzés(v, l.ki, l.cél, data);
  const def = manőverDef(data, l.manőver);
  if (v.harc?.manőverHasznált?.includes(l.ki)) throw new SimHiba(`${l.ki}: ebben a körben már alkalmazott manővert (max 1 / kör)`);
  const { tétel, maradék, kimaradt } = sorbólKövetkező(v, l.ki, data);
  const t = harcos(v, l.ki).karakter;
  const c = harcos(v, l.cél).karakter;
  const belharcos = def.típus === 'belharcos';
  const tiltó = taktikaTiltóHelyzet(t.session, data);
  if (tiltó && t.session.aktív_taktikák.length) throw new SimHiba(`${l.ki}: ${tiltó} helyzetben harci taktika nem használható`);

  // Phases: the applier's Meglepetés / Orvtámadás (md/066_03); a harcképtelen defender: only the Ellenpróba (md/081).
  let fázisok = könnyítettFázisok(parseFázisok(def.fázisok), 'aktív', t.session);
  if (harcképtelen(harcos(v, l.cél), data)) fázisok = fázisok.filter(f => f === 'E');
  const kk = helyzetKönnyítés(t.session);

  // Harci helyzet requirements see the pair's Fegyverviszony; an Erős one missing: not selectable (nothing consumed).
  const { tk, ck } = párFegyverviszony(v, l.ki, l.cél, data);
  const hiány = helyzetKövetelményHiány(def.követelmények, t, data, tk.session, ck.session);
  if (hiány != null) throw new SimHiba(`${l.ki}: ${def.név} nem választható - hiányzó Erős követelmény: ${hiány}`);
  const köv = követelményÁllapot(def.követelmények ?? [], t, data, tk.session, aktívFegyverInfo(t, t.session, data), ck.session);
  // No requirement at all: nothing to decide (like the popup's skipped 0. step).
  let döntés = def.követelmények?.length ? köv.kezdőDöntés : 'mind';
  if (l.követelmény !== undefined) {
    if (döntés === 'erős' && l.követelmény !== 'erős') throw new SimHiba('követelmény: egy Erős követelmény gépileg hiányzik (auto-kudarc)');
    if (köv.normálHiány && l.követelmény === 'mind') throw new SimHiba('követelmény: egy Normál követelmény gépileg hiányzik (normál / erős)');
    döntés = l.követelmény;
  }
  if (döntés === 'pending') {
    throw new SimHiba(`követelmény kell (mind / normál / erős): ${def.követelmények.map((k, i) => `${k.erősség} ${k.leírás || k.név || k.típus}: ${köv.teljesülések[i] ?? '?'}`).join('; ')}`);
  }

  const mp = l.mp ?? 0;
  const ellenMp = l.ellenMp ?? 0;
  const maxMp = manőverMaxMP(t, t.session, data, 'aktív');
  const maxEllen = manőverMaxMP(c, c.session, data, 'passzív', kk.meglepetés || kk.orvtámadás);
  if (!Number.isInteger(mp) || mp < 0 || mp > maxMp) throw new SimHiba(`mp: 0..${maxMp}`);
  if (!Number.isInteger(ellenMp) || ellenMp < 0 || ellenMp > maxEllen) throw new SimHiba(`ellenMp: 0..${maxEllen}${maxEllen === 0 && (kk.meglepetés || kk.orvtámadás) ? ' (Meglepetés / Orvtámadás: nincs ellen-MP)' : ''}`);

  // The sim knows the target's armour (Precíz támadás lefedettség rows); the webapp does not.
  const aktív = szitMod(szitTáblákMódszerint(def.helyzetfüggő_módosítók, 'aktív', data, belharcos), t, data, l.szituációs?.aktív, 'aktív',
    harcFejlécÉrtékek(data, c).hc.páncélLefedettség, c.session.aktív_helyzetek);
  const passzív = szitMod(szitTáblákMódszerint(def.helyzetfüggő_módosítók, 'passzív', data, belharcos), c, data, l.szituációs?.passzív, 'passzív');

  const alapHarc = v.harc ?? ÜRES();
  const harc = { ...alapHarc, sor: maradék, manőverHasznált: [...(alapHarc.manőverHasznált ?? []), l.ki] };
  const fej = {
    ki: l.ki, cél: l.cél, manőver: def.id, sorTétel: tétel ?? null, kimaradt, fázisok, követelmény: { teljesülések: köv.teljesülések, döntés },
    mp, ellenMp, szitMod: { aktív: aktív.összeg, passzív: passzív.összeg },
  };
  // Erős requirement missing or an immune weapon: the manőver fails at once, nothing is rolled.
  if (döntés === 'erős' || passzív.immunis || !fázisok.length) {
    const ok = döntés === 'erős' ? 'Erős követelmény hiányzik' : passzív.immunis ? `immunis: ${passzív.immunisLeírás}` : 'nincs fázis';
    return { világ: lekerülLe({ ...v, harc }, l.ki, data, 'manőver'), eredmény: { ...fej, végeredmény: 'sikertelen', ok } };
  }
  const folyamat: ManőverFolyamat = {
    ki: l.ki, cél: l.cél, manőver: def.id, fázisok, eredmények: fázisok.map(() => 'pending'), mp, ellenMp,
    szitMod: { aktív: aktív.összeg, passzív: passzív.összeg, lehetetlen: aktív.lehetetlen }, követelményDöntés: döntés,
  };
  return { világ: { ...v, harc: { ...harc, manőver: folyamat } }, eredmény: { ...fej, végeredmény: 'folyamatban', következő: fázisok[0] } };
}

const ÜRES = (): HarcÁllapot => ({ sorrend: [], sor: [], bónuszHasznált: {}, körVeszteség: {}, előzőKörVeszteség: {}, csere: {} });

export function manőverFázis(v: Világ, l: ManőverFázisLépés, data: GameData, kocka: Kocka) {
  let m = v.harc?.manőver;
  if (!m) throw new SimHiba('nincs folyamatban lévő manőver (előbb: manőver)');
  const def = manőverDef(data, m.manőver);
  const i = m.eredmények.indexOf('pending');
  const fázis = m.fázisok[i];
  if (Math.abs(l.eh ?? 0) > 2) throw new SimHiba('eh: -2..+2');
  let világ: Világ = { ...v, harc: { ...v.harc!, manőver: undefined } };
  let eredmény: 'igen' | 'nem';
  let részlet: Record<string, unknown>;

  const sebez = def.gépi_hatás?.some(h => h.típus === 'sebzés') ?? false;
  if (fázis === 'E') {
    const sebzésMező = l.sebzésEh !== undefined || l.sebzésKézi !== undefined || l.elpusztíthatatlan !== undefined;
    if (!sebez && (l.mód !== undefined || sebzésMező)) throw new SimHiba('manőver_fázis E: mód / sebzésEh / sebzésKézi / elpusztíthatatlan nem kell');
    if (l.mód !== undefined && m.fázisok.includes('V')) throw new SimHiba('manőver_fázis E: a mód a Végrehajtásé (V lépés)');
    if (sebez && !m.fázisok.includes('V')) módEllenőrzés(v, m.ki, def, l.mód, data);
    const t = harcos(v, m.ki).karakter;
    const c = harcos(v, m.cél).karakter;
    const belharcos = def.típus === 'belharcos';
    const mk = data.konstansok.manőver;
    const th = harcFejlécÉrtékek(data, t);
    const ch = harcFejlécÉrtékek(data, c);
    const források = manőverEllenpróbaForrások(m.követelményDöntés, collectManőverEllenpróbaHatások(t.session, t, data, th.hc.feltételTeljesül), mk);
    const ehSzint = l.eh ?? clampEHSzint(netElőnySzint(források));
    const alap = th.hc.manőverAlap + manőverEllenpróbaMódosító(m.mp, getBelharcFok(t), m.szitMod.aktív, belharcos, mk) + (l.kézi ?? 0);
    const többlet = ellenpróbaTöbblet(def, m.fázisok, m.eredmények);
    const célszám = def.nehézség + többlet + ch.hc.manőverAlap + manőverEllenpróbaMódosító(m.ellenMp, getBelharcFok(c), m.szitMod.passzív, belharcos, mk);
    if (m.szitMod.lehetetlen) {
      eredmény = 'nem';
      részlet = { alap, célszám, lehetetlen: true };
    } else {
      const dobás = manőverDobás(ehSzint, mk.ellenpróba_kocka, kocka);
      eredmény = alap + dobás.eredmény >= célszám ? 'igen' : 'nem';
      részlet = { alap, ehSzint, ehForrások: források.map(h => `${h.forrás}: ${h.operátor} ${h.érték}`), dobás, összeg: alap + dobás.eredmény, célszám, ...(többlet ? { többlet } : {}) };
    }
  } else {
    // M: the actor is the opponent by default (Távoltartás: the applier); V: the applier.
    const cselekvő = fázis === 'M' ? fázisCselekvő('M', def.fázis_cselekvő) : 'én';
    const [ki, cél] = cselekvő === 'én' ? [m.ki, m.cél] : [m.cél, m.ki];
    if (fázis === 'V' && (l.sebzésEh !== undefined || l.sebzésKézi !== undefined || l.elpusztíthatatlan !== undefined)) {
      throw new SimHiba('manőver_fázis V: nem sebez (sebzésEh / sebzésKézi / elpusztíthatatlan nem kell)');
    }
    if (fázis === 'V') módEllenőrzés(v, ki, def, l.mód, data);
    const r = csapás(világ, ki, cél, {
      fajta: fázis === 'M' ? 'megakasztás' : 'végrehajtás', extraTÉ: def.végrehajtás_té_módosító,
      mód: l.mód, eh: l.eh, kézi: l.kézi, sebzésEh: l.sebzésEh, sebzésKézi: l.sebzésKézi, elpusztíthatatlan: l.elpusztíthatatlan,
    }, data, kocka);
    világ = r.világ;
    eredmény = r.talált ? 'igen' : 'nem';
    részlet = r.eredmény;
    // A sebző manőver's Végrehajtás hit: kept for the damage (túldobás, k20 Előny).
    if (fázis === 'V' && r.talált && sebez) {
      const e = r.eredmény as { támadóÉrték: number; védőVÉ: number; téDobás: { eredmény: number } };
      m = { ...m, végrehajtás: { mód: l.mód ?? 0, támadóÉrték: e.támadóÉrték, vé: e.védőVÉ, k20: e.téDobás.eredmény } };
    }
  }

  const eredmények = m.eredmények.map((e, j) => (j === i ? eredmény : e));
  const vég = manőverVégeredmény(def, m.fázisok, eredmények, { immunis: false, követelményDöntés: m.követelményDöntés, vanKövetelmény: false });
  if (vég === 'folyamatban') világ = { ...világ, harc: { ...világ.harc!, manőver: { ...m, eredmények } } };
  // MP is spent when the manőver is carried to its end, on both sides (any outcome); `manőver_megszakít` keeps it.
  else világ = mpKöltés(mpKöltés(világ, m.ki, m.mp), m.cél, m.ellenMp);
  let gépi: string[] = [];
  let sebzés: Record<string, unknown> | undefined;
  // Sikertelen manőver → fix VÉ csökkentés a célon, ha a definíciójában van Végrehajtás (md/066_04).
  let véCsökkentés: number | undefined;
  const véCsökkentésÉrték = vég === 'sikertelen' ? sikertelenManőverVéCsökkentés(def, data.konstansok.manőver) : 0;
  if (véCsökkentésÉrték > 0) ({ világ, tényleges: véCsökkentés } = fixVéCsökkentésCélon(világ, m.cél, véCsökkentésÉrték, data));
  if (vég === 'sikeres') ({ világ, alkalmazott: gépi, sebzés } = gépiHatások(világ, m, def, l, data, kocka));
  // Kibontakozás always gets clear (md/066_05): out of melee, so a Roham (nekifutás) is possible again.
  if (vég === 'sikeres' && def.id === 'kibontakozás' && világ.harc?.közelharcban)
    világ = { ...világ, harc: { ...világ.harc, közelharcban: világ.harc.közelharcban.filter(x => x !== m.ki) } };
  // `lekerül: manőver` (Orvtámadás) goes off after the manőver's damage (its bonuses count for that blow).
  if (vég !== 'folyamatban') világ = lekerülLe(világ, m.ki, data, 'manőver');
  const büntetve = vég === 'sikeres' && def.ellenpróba_bünteti && m.fázisok.some((f, j) => f === 'E' && eredmények[j] === 'nem');
  return {
    világ,
    eredmény: {
      manőver: def.id, fázis, eredmény, ...részlet, végeredmény: vég,
      ...(vég === 'folyamatban' ? { következő: m.fázisok[i + 1] } : {}),
      ...(büntetve ? { büntetve: true } : {}),
      // `gépi_hatás` is applied here; the rest of the `hatás` text is the tester's (e.g. `beállít`).
      ...(vég === 'sikeres' ? { hatás: def.hatás, gépiHatás: gépi } : {}),
      ...(sebzés ? { sebzés } : {}),
      ...(véCsökkentés !== undefined ? { véCsökkentés } : {}),
    },
  };
}

function mpKöltés(v: Világ, id: string, mp: number): Világ {
  if (!mp) return v;
  return { ...v, harcosok: v.harcosok.map(h => (h.id === id
    ? { ...h, karakter: { ...h.karakter, session: { ...h.karakter.session, manőver_pont_használt: h.karakter.session.manőver_pont_használt + mp } } }
    : h)) };
}

/** manoverek.yaml `gépi_hatás` of a successful manőver: harci helyzet on / off, fixed wound, weapon damage, lost next attack, death. */
/** The applier's weapon mode (V roll, or the damage without V) must meet the Erős weapon requirements (md/066_05 pontra: szúró). */
function módEllenőrzés(v: Világ, ki: string, def: ManoverEntry, mód: number | undefined, data: GameData) {
  const t = harcos(v, ki).karakter;
  const info = aktívFegyverInfo(t, t.session, data);
  const jelleg = harcFejlécÉrtékek(data, t).sebző?.módok?.[mód ?? 0]?.jelleg;
  const hiány = info && jelleg ? fegyverMódHiány(def.követelmények, t, data, info, jelleg) : null;
  if (hiány) throw new SimHiba(`${ki}: a ${mód ?? 0}. fegyvermód (${jelleg}) nem felel meg: ${követelményCimke(hiány, data)}`);
}

function gépiHatások(v: Világ, m: ManőverFolyamat, def: ManoverEntry, l: ManőverFázisLépés, data: GameData, kocka: Kocka) {
  let világ = v;
  const alkalmazott: string[] = [];
  let sebzés: Record<string, unknown> | undefined;
  for (const h of def.gépi_hatás ?? []) {
    const id = h.kire === 'alkalmazó' ? m.ki : m.cél;
    switch (h.típus) {
      case 'helyzet_be':
      case 'helyzet_ki': {
        const x = világ.harcosok.find(y => y.id === id)!;
        const r = gépiHelyzetVáltozás([h], h.kire, x.karakter.session.aktív_helyzetek);
        világ = { ...világ, harcosok: világ.harcosok.map(y => (y.id === id ? { ...y, karakter: { ...y.karakter, session: { ...y.karakter.session, aktív_helyzetek: r.helyzetek } } } : y)) };
        alkalmazott.push(...r.változás.map(v => `${id}: ${v}`));
        break;
      }
      case 'seb': {
        const r = sebAlkalmaz(világ, id, Number(h.érték), h.seb_típus ?? 'Z', data, kocka, { véTalálat: false, bunyó: false });
        világ = r.világ;
        alkalmazott.push(`${id}: ${h.érték} ÉP seb (${h.seb_típus})${r.események.length ? ` - ${r.események.join(', ')}` : ''}`);
        break;
      }
      case 'sebzés': {
        // Weapon damage as on a hit (Precíz támadás, md/066_05): the Végrehajtás roll if there was one.
        const vh = m.végrehajtás;
        const r = csapás(világ, m.ki, m.cél, {
          fajta: 'sebzés', előző: vh ?? null, mód: vh?.mód ?? l.mód, sebzésEh: l.sebzésEh, sebzésKézi: l.sebzésKézi,
          elpusztíthatatlan: l.elpusztíthatatlan, sfé: h.sfé, csupasz: h.csupasz, épBónusz: h.érték != null ? Number(h.érték) : undefined,
        }, data, kocka);
        világ = r.világ;
        sebzés = r.eredmény;
        const e = r.eredmény as { végsőSP?: number; nemSebez?: string | null; események?: string[] };
        alkalmazott.push(`${id}: ${e.nemSebez ? `nem sebez (${e.nemSebez})` : `${e.végsőSP} SP sebzés`}${e.események?.length ? ` - ${e.események.join(', ')}` : ''}`);
        break;
      }
      case 'támadás_vesztés': {
        const sor = világ.harc?.sor ?? [];
        const i = sor.findIndex(t => t.ki === id);
        if (i >= 0) világ = { ...világ, harc: { ...világ.harc!, sor: sor.filter((_, j) => j !== i) } };
        alkalmazott.push(i >= 0 ? `${id}: elveszti a következő támadását` : `${id}: nincs több támadása ebben a körben (a KM vezeti a következőre)`);
        break;
      }
      case 'halál':
        világ = { ...világ, harcosok: világ.harcosok.map(x => (x.id === id ? { ...x, halott: true } : x)) };
        alkalmazott.push(`${id}: meghal`);
        break;
    }
  }
  return { világ, alkalmazott, sebzés };
}
