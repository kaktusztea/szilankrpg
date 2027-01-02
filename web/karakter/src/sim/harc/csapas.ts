import { PUSZTA_KÉZ_ID } from '../../engine/fegyver-id';
import type { GameData } from '../../engine/data-loader';
import type { Karakter, Session } from '../../engine/types';
import { SP_NINCS } from '../../engine/data-types';
import { clampEHSzint, EH_SZINT_MAX, type Kocka } from '../../engine/dice';
import { sebzésDobás, támadóDobás } from '../../engine/harc/dobasok';
import { helyzetLetilt, gyűjtFortélyEffektek, gyűjtHelyzetEffektek, hatóHelyzetek } from '../../engine/effekt';
import type { CélPajzs } from '../../engine/extrak-info-calc';
import { harcFejlécÉrtékek, fortélyCélérték } from '../harc-cache';
import { collectDobásInfo, netElőnySzint, type DobásHatás } from '../../engine/harc/combat-roll-info';
import { calcVéCsökkentés, taktikaVéCsökkentésÁllapot, type Fegyverviszony } from '../../engine/harc/ve-csokkentes-calc';
import { sebTípus, túldobásSP, véVáltozás } from '../../engine/harc/talalat';
import { célPajzsTé, karakterPáncélosztály, páncélSpDelta, találatSFÉ, sebzésAlapElőny, támadóMód } from '../../engine/harc/tamadas-allapot';
import { EGYFEGYVERES } from '../../engine/taktika/helyzet-helpers';
import { aktívHatásokCélra, alkalmazEffektek } from '../../engine/extrak-effekt';
import { SimHiba } from '../kocka';
import { harcos, hatásSor, kitöltött, type HarcÁllapot, type Világ } from '../vilag';
import type { TámadásLépés } from './lepesek';
import { cserél, pajzsotHasznál, sessionCsere, méret, veszteség } from './allapot';
import { sorbólKövetkező, párEllenőrzés } from './sor';
import { párFegyverviszony } from './fegyverviszony';
import { érvénytelenTaktikákNélkül, taktikaTiltóHelyzet, lekerülLe, fárasztásTiltott, taktikaOverride, rohamCsere } from './taktika';
import { sebAlkalmaz } from './seb';

/**
 * One blow in phases: the situation of the pair → Támadó dobás → miss (VÉ csökkentés) or hit (damage, wound).
 */

export function támadás(v: Világ, l: TámadásLépés, data: GameData, kocka: Kocka) {
  párEllenőrzés(v, l.ki, l.cél, data);
  const { tétel, maradék, kimaradt } = sorbólKövetkező(v, l.ki, data);
  if (tétel?.táv) throw new SimHiba(`${l.ki} ebben a körben távharcol (kezdeményezés \`távharc\`): lövés`);
  const világ: Világ = v.harc ? { ...v, harc: { ...v.harc, sor: maradék } } : v;
  const r = csapás(világ, l.ki, l.cél, { ...l, fajta: 'támadás', tétel: tétel ?? null, kimaradt }, data, kocka);
  return { világ: lekerülLe(r.világ, l.ki, data, 'támadás'), eredmény: r.eredmény };
}

/** What kind of blow: a normal attack, a manőver Megakasztás (extra attack, no multi-attack penalty, a miss reduces
 *  no VÉ) or Végrehajtás (TÉ + the manőver's modifier, a hit wounds nobody, a miss reduces VÉ) - md/066_04. */
export interface CsapásOpció {
  /** `sebzés`: a successful manőver's damage (Precíz támadás): no Támadó dobás, `előző` = its Végrehajtás roll if any. */
  fajta: 'támadás' | 'megakasztás' | 'végrehajtás' | 'sebzés';
  előző?: ElőzőDobás | null;
  /** false: the target's SFÉ does not apply (Precíz támadás, gépi_hatás `sfé`). */
  sfé?: boolean;
  /** true: the sebzésjelleg modifier uses the `csupasz` column (Precíz támadás - páncéltalan, gépi_hatás `csupasz`). */
  csupasz?: boolean;
  /** ÉP added after SFÉ (Precíz támadás - pontra: +5, gépi_hatás `érték`). */
  épBónusz?: number;
  tétel?: HarcÁllapot['sor'][number] | null;
  kimaradt?: string[];
  /** Végrehajtás: the manőver's TÉ modifier. */
  extraTÉ?: number;
  mód?: number; eh?: number; sebzésEh?: number; kézi?: number; sebzésKézi?: number; elpusztíthatatlan?: boolean;
}

/** A Végrehajtás hit kept for the manőver's damage: túldobás SP + the k20's Előny on the Sebzésdobás. */
export interface ElőzőDobás { támadóÉrték: number; vé: number; k20: number }

/**
 * Sikertelen manőver → fix VÉ csökkentés a célon (md/066_04, `manőver.sikertelen_manőver_vé_csökkentés`); a cél
 * VÉ-veszteség szorzója és plafonja érvényes (mint minden VÉ csökkenésnél).
 */
export function fixVéCsökkentésCélon(v: Világ, cél: string, érték: number, data: GameData): { világ: Világ; tényleges: number } {
  const ck = harcos(v, cél).karakter;
  const ch = harcFejlécÉrtékek(data, ck);
  const r = véVáltozás(ck.session, érték, ch.hc.véVeszSzorzó, ch.hc.maxVéCsökk);
  return { világ: veszteség(cserél(v, cél, x => sessionCsere(x, r.session)), cél, r.diff), tényleges: r.diff };
}

type Fejléc = ReturnType<typeof harcFejlécÉrtékek>;

type Részlet = Record<string, unknown>;

interface CsapásEredmény { világ: Világ; eredmény: Részlet; talált: boolean }

/** Everything the phases of one blow share: built once, before any roll. */
interface CsapásHelyzet {
  ki: string;
  cél: string;
  l: CsapásOpció;
  data: GameData;
  /** The pair as stored: state changes are written onto these. */
  támadó: Karakter;
  célpont: Karakter;
  /** The pair with its Fegyverviszony helyzet set (for this blow only, not saved) and its Harc tab values. */
  tk: Karakter;
  ck: Karakter;
  th: Fejléc;
  ch: Fejléc;
  fegyverviszony: Fegyverviszony;
  /** The attacker's TÉ and the weapon that wounds (kétkezes harc: the Gyengébb kéz helyzet decides). */
  té: number;
  sebző: NonNullable<Fejléc['sebző']>;
  /** The target's VÉ, and the part its shield / parrying weapon gives. */
  célVÉ: number;
  célPajzsVÉ: number;
  taktika: ReturnType<typeof taktikaVéCsökkentésÁllapot>;
  /** Head of the step's result. */
  fej: Részlet;
}

function csapásHelyzet(v: Világ, ki: string, cél: string, l: CsapásOpció, data: GameData): CsapásHelyzet {
  const tétel = l.tétel ?? null;
  const pár = párFegyverviszony(v, ki, cél, data);
  const elsőTámadás = l.fajta === 'támadás' && tétel?.index === 1;
  const tk = érvénytelenTaktikákNélkül(v, ki, pár.tk, elsőTámadás, data);
  const ck = pár.ck;
  const th = harcFejlécÉrtékek(data, tk);
  const ch = harcFejlécÉrtékek(data, ck);
  if (th.aktívTÉ == null || !th.ctx || !th.sebző) throw new SimHiba(`${ki}: nincs aktív fegyver`);
  const tiltó = taktikaTiltóHelyzet(tk.session, data);
  if (tiltó && tk.session.aktív_taktikák.length) throw new SimHiba(`${ki}: ${tiltó} helyzetben harci taktika nem használható`);
  if (ch.aktívVÉ == null || !ch.ctx) throw new SimHiba(`${cél}: a VÉ nem számolható (nincs aktív fegyver)`);
  return {
    ki, cél, l, data, tk, ck, th, ch,
    támadó: harcos(v, ki).karakter,
    célpont: harcos(v, cél).karakter,
    fegyverviszony: pár.fv,
    té: th.aktívTÉ,
    sebző: th.sebző,
    célVÉ: ch.aktívVÉ,
    célPajzsVÉ: ch.ctx.veBónusz,
    taktika: taktikaVéCsökkentésÁllapot(data, tk, tk.session, th.hc.feltételTeljesül, th.hc.helyzetVéCsökkentés),
    fej: {
      ...(l.fajta === 'támadás' ? {} : { fajta: l.fajta }),
      támadó: ki, cél, sorTétel: tétel, kimaradt: l.kimaradt ?? [], fegyver: th.ctx.result.fegyver_név, fegyverviszony: pár.fv,
      ...kitöltött({ közrefogva: pár.közrefogva }),
    },
  };
}

/** Both are in melee from now on, and the target remembers its attacker (Közrefogás). */
function közelharcbaLép(v: Világ, ki: string, cél: string): Világ {
  if (!v.harc) return v;
  const közelharcban = [...new Set([...(v.harc.közelharcban ?? []), ki, cél])];
  const támadók = { ...v.harc.támadók, [cél]: [...new Set([...(v.harc.támadók?.[cél] ?? []), ki])] };
  return { ...v, harc: { ...v.harc, közelharcban, támadók } };
}

/** The target loses `érték` VÉ (its own loss multiplier and ceiling apply); the exchange of blows is over. */
function véVeszteségCélon(v: Világ, h: CsapásHelyzet, érték: number): { világ: Világ; tényleges: number } {
  const r = véVáltozás(h.célpont.session, érték, h.ch.hc.véVeszSzorzó, h.ch.hc.maxVéCsökk);
  const új = veszteség(cserél(v, h.cél, x => sessionCsere(x, r.session)), h.cél, r.diff);
  return { világ: rohamCsere(új, h.ki, h.cél, h.data), tényleges: r.diff };
}

/** Teljes Védekezés, or a helyzet with `letilt té_dobás` (Leszorítva - tehetetlen): no attack at all - a Megakasztás just does not happen (the manőver goes on). */
function nemTámad(v: Világ, h: CsapásHelyzet, ok: string): CsapásEredmény {
  if (h.l.fajta !== 'megakasztás') throw new SimHiba(`${h.ki}: ${ok} - nem támad (passz)`);
  return { világ: v, eredmény: { ...h.fej, kimenet: 'nem_támad', ok }, talált: false };
}

/** Fárasztás (md/065_02): no Támadó dobás - a fixed VÉ csökkentés on the target. */
function fárasztás(v: Világ, h: CsapásHelyzet, véCsökkentés: number): CsapásEredmény {
  if (fárasztásTiltott(h.célpont, h.data)) throw new SimHiba(`${h.cél}: Láthatatlan ellenfél ellen a Fárasztó taktika nem alkalmazható (md/065_02)`);
  const r = véVeszteségCélon(v, h, véCsökkentés);
  return { világ: r.világ, eredmény: { ...h.fej, kimenet: 'fárasztás', véCsökkentés: r.tényleges }, talált: false };
}

/** The weapon mode of the blow, with the values the Támadó dobás popup works with. */
function fegyverMód(h: CsapásHelyzet) {
  const index = h.l.mód ?? 0;
  const mód = támadóMód(h.sebző.módok, index, h.té, h.th.aktívSP ?? 0, h.sebző.Átütés);
  if (index > 0 && !mód.mód) throw new SimHiba(`mód: 0..${(h.sebző.módok?.length ?? 1) - 1}`);
  return { ...mód, kiírás: { index, fegyver: h.sebző.fegyver_név, jelleg: mód.mód?.jelleg, sebzéstípus: mód.sebzéstípus } };
}

type FegyverMód = ReturnType<typeof fegyverMód>;

/** The TÉ change that comes from the kind of the blow. */
function fajtaTÉ({ l, th, té, data }: CsapásHelyzet): number {
  /** The multi-attack penalty in the TÉ (a single attack or the 1 támadás taktika: none), as a positive number. */
  const levonva = (th.megakasztásTÉ ?? té) - té;
  switch (l.fajta) {
    case 'végrehajtás': return l.extraTÉ ?? 0;
    // An extra attack: the multi-attack penalty does not apply (md/066_04) - taken back out of the TÉ.
    case 'megakasztás': return levonva;
    // Kaszabolás bonus attack: the usual -3 always applies (may be in the TÉ already).
    default: return l.tétel?.bónusz && !levonva ? data.konstansok.több_támadás_TÉ_levonás : 0;
  }
}

/** The VÉ the attacker has to reach, and why it is not the target's plain VÉ. */
function célszámVÉ({ tk, ck, célVÉ, célPajzsVÉ, data }: CsapásHelyzet): { vé: number; kiírás: Részlet } {
  // Orvtámadás (`letilt ellenfél_fegyveres_vé`): the victim's bare-handed VÉ; only the VÉ, the Fegyverviszony stays.
  const pusztakezes = helyzetLetilt(tk.session, data, 'ellenfél_fegyveres_vé') ? pusztakezesVÉ(ck, data) : null;
  if (pusztakezes != null) return { vé: pusztakezes, kiírás: { pusztakezesVÉ: true, fegyveresVÉ: célVÉ } };
  // Hátulról támadás (`letilt ellenfél_pajzs_vé`): the target's shield / parrying weapon VÉ does not count.
  if (helyzetLetilt(tk.session, data, 'ellenfél_pajzs_vé')) return { vé: Math.max(0, célVÉ - célPajzsVÉ), kiírás: { pajzsVÉNemSzámít: célPajzsVÉ } };
  return { vé: célVÉ, kiírás: {} };
}

/** The Támadó dobás of the blow; `k20`: null when nothing was rolled (a manőver's damage without a Végrehajtás). */
interface CsapásDobás {
  támadóÉrték: number;
  vé: number;
  k20: number | null;
  /** The weapon extra's permanent Pajzs-VÉ change on the target's shield, hit or miss (Pajzsrongáló, md/068_01_03). */
  pajzsRongálás: number;
  kiírás: Részlet;
}

/** `sebzés`: the manőver's damage goes on from its Végrehajtás roll, if there was one. */
function előzőDobás(h: CsapásHelyzet, mód: FegyverMód): CsapásDobás {
  const előző = h.l.előző ?? null;
  return {
    támadóÉrték: előző?.támadóÉrték ?? 0, vé: előző?.vé ?? 0, k20: előző?.k20 ?? null, pajzsRongálás: 0,
    kiírás: { ...h.fej, mód: mód.kiírás, végrehajtás: előző },
  };
}

function csapásDobás(h: CsapásHelyzet, mód: FegyverMód, sajátTéHatások: DobásHatás[], kocka: Kocka): CsapásDobás {
  const { l, data, tk, ck, th } = h;
  const téHatások = [...sajátTéHatások, ...védőTéHatások(ck, tk.session, data)];
  const téEh = l.eh ?? netElőnySzint(téHatások);
  const célPajzs = (pajzsotHasznál(ck) ? ck.pajzs.méret : 'nincs') as CélPajzs;
  const extrák = th.sebzőDef?.extrák;
  // Láncos / Pajzs megkerülése: TÉ bonus by the target's shield size.
  const pajzsTÉ = célPajzsTé(célPajzs, ck.session, tk.session, data, extrák, th.hc.extraKontextus).bónusz;
  const té = mód.té + fajtaTÉ(h) + pajzsTÉ;
  const téDobás = támadóDobás(téEh, kocka);
  const támadóÉrték = té + (l.kézi ?? 0) + téDobás.eredmény;
  const célszám = célszámVÉ(h);
  const rongálás = aktívHatásokCélra(extrák, data.fegyverExtrák, { ...th.hc.extraKontextus, célPajzs, támadóK20: téDobás.eredmény }, 'pajzs-VÉ');
  const pajzsRongálás = alkalmazEffektek(0, rongálás);
  return {
    támadóÉrték, vé: célszám.vé, k20: téDobás.eredmény, pajzsRongálás,
    kiírás: {
      ...h.fej, mód: mód.kiírás,
      módok: h.sebző.módok.map(m => ({ jelleg: m.jelleg, sebzéstípus: m.sebzéstípus, TÉ: m.TÉ, SP: m.SP })),
      té, ...kitöltött({ pajzsTÉ }), téEh, téHatások: téHatások.map(hatásSor), téDobás, támadóÉrték, védőVÉ: célszám.vé,
      ...kitöltött({ pajzsRongálás }), ...célszám.kiírás,
    },
  };
}

/** The harcos' VÉ with bare hands, without shield / second weapon (md/065_03_01 Orvtámadás). */
function pusztakezesVÉ(k: Karakter, data: GameData): number | null {
  return harcFejlécÉrtékek(data, k, { ...k.session, aktív_fegyver: PUSZTA_KÉZ_ID, ...EGYFEGYVERES }).aktívVÉ;
}

/** The target's fortély effects on the attacker's Támadó dobás (Vakharc fejlesztése 3: Láthatatlan attacker, Előny -1). */
function védőTéHatások(védő: Karakter, támadó: Session, data: GameData): DobásHatás[] {
  const ellenfél = new Set(hatóHelyzetek(támadó, data).map(h => `ellenfél_harci_helyzet:${h.id}`));
  return gyűjtFortélyEffektek(védő, védő.session, data, new Set(), f => typeof f === 'string' && ellenfél.has(f))
    .filter(e => e.cél === 'ellenfél_té_dobás')
    .map(e => ({ forrás: `Ellenfél: ${e.forrás.név}`, cél: 'té_dobás', operátor: e.mód as DobásHatás['operátor'], érték: e.érték ?? 0 }));
}

function pajzsotRongál(v: Világ, cél: string, változás: number): Világ {
  if (!változás) return v;
  return cserél(v, cél, h => {
    const pajzs = { ...h.karakter.pajzs, vé_levonás: (h.karakter.pajzs.vé_levonás ?? 0) - változás };
    return { ...h, karakter: { ...h.karakter, pajzs } };
  });
}

/**
 * Sikertelen támadás → VÉ csökkentés (md/064_02_03): fegyverviszony + k20P (+ helyzet / méretkülönbség bónusz, max +3)
 * × taktika szorzó. A védő Teljes Védekezése (`override elszenvedett_vé_csökkentés_alap`): fegyverviszonytól független alap.
 */
function sikertelenTámadásVéCsökkentés(h: CsapásHelyzet, k20: number) {
  const { data, th, ch, ck } = h;
  const méretBónusz = Math.max(0, méret(h.támadó, data) - méret(h.célpont, data));
  const helyzetBónusz = th.hc.helyzetVéCsökkentés.reduce((össz, x) => össz + x.érték, 0);
  const bónusz = Math.min(data.konstansok.vé_csökkentés_bónusz_max, helyzetBónusz + méretBónusz);
  const tvAlap = taktikaOverride(ck, data, ch.hc.feltételTeljesül, 'elszenvedett_vé_csökkentés_alap');
  const alapTábla = tvAlap == null ? data.konstansok.vé_csökkentés_alap
    : { fegyverhátrány: tvAlap, fegyverazonosság: tvAlap, fegyverelőny: tvAlap };
  const vc = calcVéCsökkentés(h.fegyverviszony, k20, alapTábla, h.taktika.véCsökkentésSzorzó, bónusz);
  return { ...vc, méretBónusz, ...kitöltött({ teljesVédekezés: tvAlap != null }) };
}

function nemTalált(v: Világ, h: CsapásHelyzet, d: CsapásDobás): CsapásEredmény {
  const eredmény = { ...d.kiírás, kimenet: 'nem_talált' };
  // A missed Megakasztás causes NO VÉ csökkentés; a missed Végrehajtás fails the manőver, whose fixed
  // VÉ csökkentés comes at its end (md/066_04, manőverFázis).
  if (h.l.fajta !== 'támadás') return { világ: v, eredmény, talált: false };
  const vc = sikertelenTámadásVéCsökkentés(h, d.k20!);
  const r = véVeszteségCélon(v, h, vc.végső);
  return { világ: r.világ, eredmény: { ...eredmény, véCsökkentés: { ...vc, tényleges: r.tényleges } }, talált: false };
}

/** Találat (md/064_02_04, _07): túldobás, Sebzésdobás, páncél mátrix + extrák, SFÉ - Átütés → ÉP. */
function találatSebzés(h: CsapásHelyzet, mód: FegyverMód, d: CsapásDobás, info: ReturnType<typeof collectDobásInfo>, kocka: Kocka): { végsőSP: number; kiírás: Részlet } {
  const { l, data, th, célpont } = h;
  if (mód.sp === SP_NINCS || info.sebzésTiltók.length) {
    return { végsőSP: 0, kiírás: { nemSebez: info.sebzésTiltók.join(', ') || 'a fegyver nem sebez' } };
  }
  // No Támadó dobás (Orvtámadás / harcképtelen target manőver): no túldobás SP, no k20 Előny.
  const túldobás = d.k20 == null ? 0 : túldobásSP(d.támadóÉrték, d.vé, data.konstansok.harc_feloldás);
  const k20Előny = d.k20 == null ? 0 : sebzésAlapElőny(d.k20, mód.sebzéstípus, data.konstansok);
  const sebzésEh = l.sebzésEh ?? clampEHSzint(k20Előny + netElőnySzint(info.sebzésHatások));
  const páncélosztály = l.csupasz ? 'csupasz' : karakterPáncélosztály(célpont, célpont.session, data.sebzésjellegPáncélMátrix);
  const extrák = th.sebzőDef?.extrák;
  const kontextus = { ...th.hc.extraKontextus, aktorNév: mód.mód?.aktor ?? th.hc.extraKontextus.aktorNév };
  const páncél = páncélSpDelta(data.sebzésjellegPáncélMátrix, mód.mód?.jelleg, páncélosztály, extrák, data.fegyverExtrák, kontextus);
  const átütés = mód.átütés ?? 0;
  const dobás = sebzésDobás(sebzésEh, kocka);
  const sp = dobás.eredmény + mód.sp + páncél.delta + túldobás + (l.sebzésKézi ?? 0);
  const sfé = l.sfé === false ? 0
    : találatSFÉ(h.ch.hc.sfé_fizikai, átütés, extrák, data.fegyverExtrák, páncél.kontextus ?? th.hc.extraKontextus);
  const végsőSP = Math.max(0, sp - sfé) + (l.épBónusz ?? 0);
  return {
    végsőSP,
    kiírás: {
      sebzésEh, sebzésDobás: dobás, alapSP: mód.sp, túldobásSP: túldobás, páncélosztály, páncélDelta: páncél.delta, sp, sfé, átütés,
      ...kitöltött({ épBónusz: l.épBónusz }), végsőSP,
    },
  };
}

/** Kaszabolás: a bonus attack for putting the target out of the fight, up to the fortély's number per round; else null. */
function kaszabolás(v: Világ, ki: string, max: number): Világ | null {
  const használt = v.harc?.bónuszHasznált[ki] ?? 0;
  if (!v.harc || használt >= max) return null;
  const sor = [{ ki, index: 0, bónusz: true }, ...v.harc.sor];
  return { ...v, harc: { ...v.harc, sor, bónuszHasznált: { ...v.harc.bónuszHasznált, [ki]: használt + 1 } } };
}

function talált(v: Világ, h: CsapásHelyzet, mód: FegyverMód, d: CsapásDobás, info: ReturnType<typeof collectDobásInfo>, kocka: Kocka): CsapásEredmény {
  const { ki, cél, l, data } = h;
  const sebzés = találatSebzés(h, mód, d, info, kocka);
  // Bunyó (konstansok.harc_feloldás.bunyó): FP sebzés, minden `fp_ép_arány`. FP 1 valós ÉP.
  const bunyó = data.konstansok.harc_feloldás.bunyó.fegyverek.includes(h.sebző.fegyver_név);
  const típus = bunyó ? 'FP' : sebTípus(mód.mód?.jelleg);
  const seb = sebAlkalmaz(v, cél, sebzés.végsőSP, típus, data, { véTalálat: true, elpusztíthatatlan: l.elpusztíthatatlan, bunyó });
  const világ = rohamCsere(seb.világ, ki, cél, data);
  const bónusszal = seb.harcképtelenné ? kaszabolás(világ, ki, fortélyCélérték(data, h.támadó, 'bónusz_támadás')) : null;
  // The tester decides on the Győzelmi szabály (md/064_02_09).
  const események = [...seb.események, ...(seb.harcképtelenné ? ['győzelmi_szabály alkalmazható (hasonló tudású / erősebb ellenfél esetén)'] : [])];
  return {
    világ: bónusszal ?? világ,
    eredmény: { ...d.kiírás, kimenet: 'talált', ...sebzés.kiírás, ...seb.eredmény, bónuszTámadás: !!bónusszal, események },
    talált: true,
  };
}

/** One blow of `ki` on `cél`: Fegyverviszony, Támadó dobás, miss → VÉ csökkentés, hit → damage (támadás / Megakasztás). */
export function csapás(v: Világ, ki: string, cél: string, l: CsapásOpció, data: GameData, kocka: Kocka): CsapásEredmény {
  const h = csapásHelyzet(v, ki, cél, l, data);
  const kezdet = közelharcbaLép(v, ki, cél);
  const nemTámadOka = h.taktika.teljesVédekezésDef?.név
    ?? gyűjtHelyzetEffektek(h.tk.session, data).find(e => e.mód === 'letilt' && e.cél === 'té_dobás')?.forrás.név;
  if (nemTámadOka && l.fajta !== 'sebzés') return nemTámad(kezdet, h, nemTámadOka);
  if (h.taktika.fárasztásEredmény && l.fajta === 'támadás') return fárasztás(kezdet, h, h.taktika.fárasztásEredmény.végső);

  const mód = fegyverMód(h);
  if (Math.abs(l.eh ?? 0) > EH_SZINT_MAX || Math.abs(l.sebzésEh ?? 0) > EH_SZINT_MAX) throw new SimHiba('eh / sebzésEh: -2..+2');
  const info = collectDobásInfo(h.tk.session, h.tk, data, h.th.sebzőDef, h.th.hc.feltételTeljesül);
  const d = l.fajta === 'sebzés' ? előzőDobás(h, mód) : csapásDobás(h, mód, info.téHatások, kocka);
  const világ = pajzsotRongál(kezdet, cél, d.pajzsRongálás);

  if (l.fajta !== 'sebzés' && d.támadóÉrték < d.vé) return nemTalált(világ, h, d);
  // A hit Végrehajtás deals no wound (md/066_04 "de nem okoz sebet").
  if (l.fajta === 'végrehajtás') return { világ: rohamCsere(világ, ki, cél, data), eredmény: { ...d.kiírás, kimenet: 'talált' }, talált: true };
  return talált(világ, h, mód, d, info, kocka);
}
