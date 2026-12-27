import { PUSZTA_KÉZ_ID } from '../engine/fegyver-id';
import type { GameData } from '../engine/data-loader';
import type { Karakter, Session } from '../engine/types';
import { SP_NINCS } from '../engine/data-types';
import { clampEHSzint, type Kocka } from '../engine/dice';
import { kéDobás, sebzésDobás, támadóDobás } from '../engine/harc/dobasok';
import { helyzetDef, taktikaDef } from '../engine/lookup';
import { fegyverhátrányosExtra, helyzetLetilt, gyűjtFortélyEffektek, gyűjtTaktikaEffektek, hatóHelyzetek } from '../engine/effekt';
import { parseStátusz } from '../engine/statusz';
import type { CélPajzs } from '../engine/extrak-info-calc';
import { harcFejlécÉrtékek, fortélyCélérték } from './harc-cache';
import { collectDobásInfo, collectKéDobásInfo, harcképtelenForrások, netElőnySzint, type DobásHatás } from '../engine/harc/combat-roll-info';
import { calcVéCsökkentés, taktikaVéCsökkentésÁllapot, type Fegyverviszony } from '../engine/harc/ve-csokkentes-calc';
import { applySeb, applySebFpCserével, buildRubrikák, toSebzések, type SebTípus } from '../engine/harc/ep-logic';
import { pajzsBénítás } from '../engine/harc/pancel-calc';
import { beszorítvaFegyverviszony, fegyverviszony, lényRegeneráció, sebTípus, túldobásSP, véRegeneráció, véVáltozás } from '../engine/harc/talalat';
import { célPajzsTé, karakterPáncélosztály, páncélSpDelta, találatSFÉ, sebzésAlapElőny, támadóMód } from '../engine/harc/tamadas-allapot';
import { képzettségPróbaKontextus, képzettségPróbaÁllapot, próbaDobás } from '../engine/proba/proba-allapot';
import { képzKulcs } from '../engine/azonosito';
import { EGYFEGYVERES, fegyverviszonyBeállít, lekerülőkLe } from '../engine/taktika/helyzet-helpers';
import type { LekerülőAkció } from '../engine/data-types';
import { SimHiba } from './kocka';
import { távTámadások } from './tavharc';
import { autoStátuszCélok, autoStátuszok, harcos, type HarcÁllapot, type Harcos, type Világ } from './vilag';

/**
 * Közelharci kör a sim-ben (md/063_01, md/064_02_*): kör eleje (VÉ regeneráció), kezdeményezés + támadási sor,
 * támadás (találat / VÉ csökkentés / sebzés / SFÉ / ÉP / S4 próba / Kaszabolás), haldoklás, Győzelmi szabály.
 * Az egy-karakteres számítás mind az engine-ből (ugyanaz, amit a Harc fül mutat); itt a két fél csatolása.
 */

export interface KörElejeLépés { lépés: 'kör_eleje' }
export interface KezdeményezésLépés {
  lépés: 'kezdeményezés';
  /** Participants (default: every living harcos). */
  résztvevők?: string[];
  /** Hand-set Előny/Hátrány per harcos. */
  eh?: Record<string, number>;
  /** Static bonus per harcos (the popup's „Statikus bónuszok"). */
  kézi?: Record<string, number>;
  /** Who fights with the active ranged weapon this round: their attacks = the ranged rate (md/078), `lövés` steps. */
  távharc?: string[];
  /** md/150 „Lövész nyúl a fegyveréért, támad rá egy harcos”: the attacker's KÉ − distance (m), the shooter's KÉ roll
   *  Hátrány-1 (small / medium weapon) or -2 (large) - the KM decides. */
  fegyverért?: { lövész: string; támadó: string; távolság: number; hátrány: 1 | 2 }[];
  dobások?: number[];
}
export interface TámadásLépés {
  lépés: 'támadás';
  ki: string;
  cél: string;
  /** Weapon mode index (the result's `módok`); default: the first. */
  mód?: number;
  /** Hand-set Előny/Hátrány on the Támadó dobás / on the Sebzésdobás. */
  eh?: number;
  sebzésEh?: number;
  /** Static bonus on the Támadó dobás / on the damage. */
  kézi?: number;
  sebzésKézi?: number;
  /** Elpusztíthatatlan fortély ÉP → FP átalakítás a célon (alap: igen; false = nem élnek vele). */
  elpusztíthatatlan?: boolean;
  dobások?: number[];
}
/** Kézi seb: vérzés, zuhanás, égés, mágia (md/064_02_08) - `sfé`: a viselt páncél SFÉ-je levonódik. */
export interface SebLépés { lépés: 'seb'; ki: string; érték: number; típus: SebTípus; sfé?: boolean; elpusztíthatatlan?: boolean; dobások?: number[] }
export interface PasszLépés { lépés: 'passz'; ki: string }
/** Pajzsbénító (md/068_01_03): pulling the stuck weapon out of the shield costs the Akció (md/063_01) - the rest of the round's attacks. */
export interface KihúzásLépés { lépés: 'kihúzás'; ki: string }
export interface GyőzelmiLépés { lépés: 'győzelmi_szabály'; ki: string }
export interface HaldoklásPróbaLépés { lépés: 'haldoklás_próba'; ki: string; dobások?: number[] }
export interface StabilizálLépés { lépés: 'stabilizál'; ki: string }

export type HarcLépés = KörElejeLépés | KezdeményezésLépés | TámadásLépés | SebLépés | PasszLépés | KihúzásLépés | GyőzelmiLépés | HaldoklásPróbaLépés | StabilizálLépés;

export const HARC_KULCSOK: Record<HarcLépés['lépés'], string[]> = {
  kör_eleje: ['lépés'],
  kezdeményezés: ['lépés', 'résztvevők', 'eh', 'kézi', 'távharc', 'fegyverért', 'dobások'],
  támadás: ['lépés', 'ki', 'cél', 'mód', 'eh', 'sebzésEh', 'kézi', 'sebzésKézi', 'elpusztíthatatlan', 'dobások'],
  seb: ['lépés', 'ki', 'érték', 'típus', 'sfé', 'elpusztíthatatlan', 'dobások'],
  passz: ['lépés', 'ki'],
  kihúzás: ['lépés', 'ki'],
  győzelmi_szabály: ['lépés', 'ki'],
  haldoklás_próba: ['lépés', 'ki', 'dobások'],
  stabilizál: ['lépés', 'ki'],
};

/** A started manőver must be finished first (its phases are steps of their own). */
export function függőManőverHiba(v: Világ) {
  const m = v.harc?.manőver;
  if (m) throw new SimHiba(`folyamatban: ${m.ki} "${m.manőver}" manővere (${m.fázisok[m.eredmények.indexOf('pending')]} fázis): manőver_fázis`);
}

const ÜRES_HARC: HarcÁllapot = { sorrend: [], sor: [], bónuszHasznált: {}, körVeszteség: {}, előzőKörVeszteség: {}, csere: {} };

export function cserél(v: Világ, id: string, f: (h: Harcos) => Harcos): Világ {
  return { ...v, harcosok: v.harcosok.map(h => (h.id === id ? f(h) : h)) };
}
/** The fighter holds a shield (calcFogas: Fegyver + pajzs fogás, with a size). */
export const pajzsotHasznál = (k: Karakter): boolean => k.session.fegyverfogás === 'fegyver_pajzs' && !!k.pajzs.méret;
export const sessionCsere = (h: Harcos, session: Session): Harcos => ({ ...h, karakter: { ...h.karakter, session } });

/** Every ÉP box filled = ÉP 0 → dying (md/061_03). */
export function haldoklik(k: Karakter, data: GameData): boolean {
  const ép = harcFejlécÉrtékek(data, k).hc.épValue;
  return buildRubrikák(k.session.sebzések ?? [], ép).every(r => r.típus !== '');
}

/** Out of the fight: dead, or a `letilt harci_képesség` source (Ájulás, Haldoklás, ...). */
export function harcképtelen(h: Harcos, data: GameData): boolean {
  if (h.halott) return true;
  const hc = harcFejlécÉrtékek(data, h.karakter).hc;
  return harcképtelenForrások(h.karakter.session, h.karakter, data, hc.feltételTeljesül).length > 0;
}


// ---------------------------------------------------------------- kör eleje, kezdeményezés

export function körEleje(v: Világ, data: GameData) {
  függőManőverHiba(v);
  const előző = v.harc?.körVeszteség ?? {};
  const regeneráció: Record<string, number> = {};
  const épRegeneráció: Record<string, number> = {};
  const fpRegeneráció: Record<string, number> = {};
  let új: Világ = { ...v, harc: { ...ÜRES_HARC, előzőKörVeszteség: előző, ...(v.harc?.újratöltés ? { újratöltés: v.harc.újratöltés } : {}), ...(v.harc?.tárLövés ? { tárLövés: v.harc.tárLövés } : {}),
    ...(v.harc?.támadók ? { előzőTámadók: v.harc.támadók } : {}), ...(v.harc?.küzdelemTaktikák ? { küzdelemTaktikák: v.harc.küzdelemTaktikák } : {}),
    ...(v.harc?.küzdelemFüggő ? { küzdelemFüggő: v.harc.küzdelemFüggő } : {}), ...(v.harc?.közelharcban ? { közelharcban: v.harc.közelharcban } : {}) } };
  for (const h of v.harcosok) {
    if (h.halott) continue;
    // Harcos elme (md/fortelyok.harci/harcos_elme): fix + (3. fok) the previous round's lost VÉ.
    const r = fortélyCélérték(data, h.karakter, 'vé_regeneráció') + fortélyCélérték(data, h.karakter, 'vé_regeneráció_előző_kör') * (előző[h.id] ?? 0);
    const fortély = véRegeneráció(h.karakter.session, r);
    // Élőholt / szörny (md/064_02_09, karakter.lény_regeneráció): teljes VÉ, ÉP / kör - after Harcos elme.
    const lény = lényRegeneráció(fortély.session, h.karakter.lény_regeneráció, harcFejlécÉrtékek(data, h.karakter).hc.épValue);
    if (fortély.visszanyert + lény.vé) regeneráció[h.id] = fortély.visszanyert + lény.vé;
    if (lény.ép) épRegeneráció[h.id] = lény.ép;
    if (lény.fp) fpRegeneráció[h.id] = lény.fp;
    if (fortély.visszanyert || lény.vé || lény.ép || lény.fp) új = cserél(új, h.id, x => sessionCsere(x, lény.session));
  }
  return { világ: új, eredmény: { regeneráció, ...(Object.keys(épRegeneráció).length ? { épRegeneráció } : {}),
    ...(Object.keys(fpRegeneráció).length ? { fpRegeneráció } : {}) } };
}

export function kezdeményezés(v: Világ, l: KezdeményezésLépés, data: GameData, kocka: Kocka) {
  const ids = l.résztvevők ?? v.harcosok.filter(h => !h.halott).map(h => h.id);
  const { küzdelemTaktikák, küzdelemFüggő } = taktikaKorlát(v, ids, data);
  // „Lövész nyúl a fegyveréért”: extra KÉ / Hátrány on top of the hand-set ones.
  const fkézi: Record<string, number> = {};
  const feh: Record<string, number> = {};
  for (const f of l.fegyverért ?? []) {
    if (!ids.includes(f.lövész) || !ids.includes(f.támadó)) throw new SimHiba('fegyverért: a lövész és a támadó is résztvevő legyen');
    if (!(f.távolság >= 0) || (f.hátrány !== 1 && f.hátrány !== 2)) throw new SimHiba('fegyverért: távolság ≥ 0 (m), hátrány 1 (kicsi / közepes) vagy 2 (nagy lőfegyver)');
    fkézi[f.támadó] = (fkézi[f.támadó] ?? 0) - f.távolság;
    feh[f.lövész] = (feh[f.lövész] ?? 0) - f.hátrány;
  }
  const dobások = ids.map(id => {
    const h = harcos(v, id);
    if (h.halott) throw new SimHiba(`${id} halott`);
    const k = h.karakter;
    const hc = harcFejlécÉrtékek(data, k).hc;
    const { kéHatások, automatikusKudarc } = collectKéDobásInfo(k.session, k, data, hc.feltételTeljesül);
    // md/081 Automatikus kudarc (KÉ dobás): no roll, acts last in the round.
    if (automatikusKudarc.length) return { id, ké: -Infinity, automatikusKudarc };
    if (Math.abs(l.eh?.[id] ?? 0) > 2) throw new SimHiba(`eh.${id}: -2..+2`);
    const eh = clampEHSzint((l.eh?.[id] ?? netElőnySzint(kéHatások)) + (feh[id] ?? 0));
    const kézi = (l.kézi?.[id] ?? 0) + (fkézi[id] ?? 0);
    const dobás = kéDobás(eh, kocka);
    return { id, alap: hc.ké, kézi, eh, dobás, ké: hc.ké + kézi + dobás.eredmény };
  });
  // Highest first; a tie stays in the given order and is marked simultaneous. Kiváró (md/065_02) gives up the KÉ: after the rest.
  const vár = new Set(ids.filter(id => kiváró(harcos(v, id).karakter, data)));
  const rendezett = [...dobások].sort((a, b) => Number(vár.has(a.id)) - Number(vár.has(b.id)) || b.ké - a.ké);
  const sorrend = rendezett.map((d, i) => ({ id: d.id, ké: d.ké,
    ...(i > 0 && d.ké === rendezett[i - 1].ké && vár.has(d.id) === vár.has(rendezett[i - 1].id) ? { egyidejű: true } : {}) }));
  // Kiváró TÉ +3 needs no wound since now (csapás → kiváróNélkül).
  const kiváróSeb = Object.fromEntries([...vár].map(id => [id, JSON.stringify(harcos(v, id).karakter.session.sebzések)]));
  const táv = new Set(l.távharc ?? []);
  for (const id of táv) if (!ids.includes(id)) throw new SimHiba(`távharc: "${id}" nem résztvevő`);
  // md/075: after a reloading nyílpuska shot the whole next round is the reload (no attack at all).
  const újratölt = ids.filter(id => v.harc?.újratöltés?.[id] === v.kör - 1);
  const támadások = Object.fromEntries(ids.map(id => [id, újratölt.includes(id) ? 0
    : táv.has(id) ? távTámadások(harcos(v, id).karakter, data).szám
      : harcFejlécÉrtékek(data, harcos(v, id).karakter).ctx?.result.támadások ?? 0]));
  // Plusz támadás (md/065_02): +1 melee attack this round, paid with an immediate VÉ csökkenés.
  const plusz = ids.filter(id => !táv.has(id) && támadások[id] > 0 && vanTaktika(harcos(v, id).karakter, 'plusz_támadás', data));
  for (const id of plusz) támadások[id]++;
  const sor: HarcÁllapot['sor'] = [];
  for (let i = 1; i <= Math.max(0, ...Object.values(támadások)); i++) {
    for (const s of sorrend) if (i <= támadások[s.id]) sor.push({ ki: s.id, index: i, ...(táv.has(s.id) ? { táv: true } : {}) });
  }
  const harc = { ...(v.harc ?? ÜRES_HARC), sorrend: sorrend.map(s => (Number.isFinite(s.ké) ? s : { ...s, ké: 0 })), sor, ...(vár.size ? { kiváróSeb } : {}), ...(küzdelemTaktikák ? { küzdelemTaktikák } : {}), ...(küzdelemFüggő ? { küzdelemFüggő } : {}) };
  let világ: Világ = { ...v, harc };
  const pluszVé: Record<string, number> = {};
  for (const id of plusz) {
    const r = fixVéCsökkentésCélon(világ, id, data.konstansok.harc_feloldás.plusz_támadás_vé_csökkenés, data);
    világ = r.világ;
    pluszVé[id] = r.tényleges;
  }
  return { világ, eredmény: { dobások: dobások.map(d => ({ ...d, ké: Number.isFinite(d.ké) ? d.ké : null })), sorrend: harc.sorrend, sor,
    ...(plusz.length ? { pluszTámadásVéCsökkenés: pluszVé } : {}), ...(újratölt.length ? { újratölt } : {}), ...(l.fegyverért?.length ? { fegyverért: l.fegyverért } : {}) } };
}

/**
 * `per_küzdelem` taktika limits (taktikak.yaml megkötés, e.g. Öngyilkos roham „Max 1x / küzdelem”, md/065_02): a taktika is
 * declared before the kezdeményezés, so every kezdeményezés counts the active ones; over the limit → SimHiba.
 * The fight = the scene (kept across rounds in `harc.küzdelemTaktikák`). A taktika carried over from an earlier round
 * without a new `beállít` (e.g. a Roham whose first exchange never happened) is not a new declaration: not counted again.
 */
function taktikaKorlát(v: Világ, ids: string[], data: GameData) {
  let számláló = v.harc?.küzdelemTaktikák;
  let függő = v.harc?.küzdelemFüggő;
  for (const id of ids) {
    const korlátos: string[] = [];
    for (const t of harcos(v, id).karakter.session.aktív_taktikák) {
      if (nekifutásHiányzik(v, id, t.név, data)) throw new SimHiba(`${id}: ${t.név} - nekifutás kell (min 5-10 m), már közelharcban (md/065_02)`);
      const max = taktikaDef(data, t.név)?.megkötések?.find(m => m.típus === 'per_küzdelem' && m.mód === 'max')?.érték;
      if (typeof max !== 'number') continue;
      korlátos.push(t.név);
      if (függő?.[id]?.includes(t.név)) continue;
      const db = (számláló?.[id]?.[t.név] ?? 0) + 1;
      if (db > max) throw new SimHiba(`${id}: ${t.név} - max ${max}x / küzdelem (md/065_02)`);
      számláló = { ...számláló, [id]: { ...számláló?.[id], [t.név]: db } };
    }
    if (korlátos.length || függő?.[id]) függő = { ...függő, [id]: korlátos };
  }
  return { küzdelemTaktikák: számláló, küzdelemFüggő: függő };
}

/** A `nekifutás` taktika (Roham, Öngyilkos roham) declared by one already in melee this fight (`harc.közelharcban`). */
export function nekifutásHiányzik(v: Világ, id: string, név: string, data: GameData) {
  return !!v.harc?.közelharcban?.includes(id) && !!taktikaDef(data, név)?.megkötések?.some(m => m.típus === 'nekifutás');
}

/** The attack queue with dead / out-of-fight heads dropped (they lose their turn). */
function aktuálisSor(v: Világ, data: GameData) {
  const sor = [...(v.harc?.sor ?? [])];
  const kimaradt: string[] = [];
  while (sor.length && harcképtelen(harcos(v, sor[0].ki), data)) kimaradt.push(sor.shift()!.ki);
  return { sor, kimaradt };
}

export function sorbólKövetkező(v: Világ, ki: string, data: GameData) {
  függőManőverHiba(v);
  const { sor, kimaradt } = aktuálisSor(v, data);
  if (v.harc?.sor.length && !sor.length) throw new SimHiba('a kör támadásai elfogytak: kör_vége / kör_eleje');
  if (sor.length && sor[0].ki !== ki) throw new SimHiba(`most "${sor[0].ki}" következik (${sor[0].bónusz ? 'Kaszabolás bónusz' : `${sor[0].index}.`} támadás)`);
  return { tétel: sor[0] as HarcÁllapot['sor'][number] | undefined, maradék: sor.slice(1), kimaradt };
}

export function passz(v: Világ, l: PasszLépés, data: GameData) {
  const { tétel, maradék, kimaradt } = sorbólKövetkező(v, l.ki, data);
  if (!tétel) throw new SimHiba('passz: nincs támadási sor (előbb kezdeményezés)');
  return { világ: { ...v, harc: { ...v.harc!, sor: maradék } }, eredmény: { passz: tétel, kimaradt } };
}

export function kihúzás(v: Világ, l: KihúzásLépés, data: GameData) {
  const s = harcos(v, l.ki).karakter.session;
  const b = pajzsBénítás(data, s.pajzs_bénítás);
  if (!b) throw new SimHiba(`kihúzás: ${l.ki} pajzsában nincs beakadt fegyver`);
  const { tétel, maradék, kimaradt } = sorbólKövetkező(v, l.ki, data);
  const elvesztett = tétel ? 1 + maradék.filter(t => t.ki === l.ki).length : 0;
  const harc = v.harc && { ...v.harc, sor: maradék.filter(t => t.ki !== l.ki) };
  const világ = cserél({ ...v, harc }, l.ki, h => sessionCsere(h, { ...s, pajzs_bénítás: undefined, aktív_helyzetek: s.aktív_helyzetek.filter(x => x !== b.helyzet) }));
  return { világ, eredmény: { kihúzás: l.ki, sorTétel: tétel ?? null, kimaradt, elvesztettTámadás: elvesztett, levettHelyzet: b.helyzet } };
}

// ---------------------------------------------------------------- támadás

export function támadás(v: Világ, l: TámadásLépés, data: GameData, kocka: Kocka) {
  párEllenőrzés(v, l.ki, l.cél, data);
  const { tétel, maradék, kimaradt } = sorbólKövetkező(v, l.ki, data);
  if (tétel?.táv) throw new SimHiba(`${l.ki} ebben a körben távharcol (kezdeményezés \`távharc\`): lövés`);
  const világ: Világ = v.harc ? { ...v, harc: { ...v.harc, sor: maradék } } : v;
  const r = csapás(világ, l.ki, l.cél, { ...l, fajta: 'támadás', tétel: tétel ?? null, kimaradt }, data, kocka);
  return { világ: lekerülLe(r.világ, l.ki, data, 'támadás'), eredmény: r.eredmény };
}

export function párEllenőrzés(v: Világ, ki: string, cél: string, data: GameData) {
  if (ki === cél) throw new SimHiba('a cél nem lehet önmaga');
  if (harcos(v, cél).halott) throw new SimHiba(`${cél} halott`);
  if (harcképtelen(harcos(v, ki), data)) throw new SimHiba(`${ki} harcképtelen (passz)`);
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

/** A támadó szemszögéből: fegyverhossz szerinti viszony, a Beszorítva (Beszorítható fegyver) felülírja. Közrefogás nélkül. */
export function hosszFegyverviszony(t: Karakter, c: Karakter, data: GameData): Fegyverviszony {
  const t0 = harcFejlécÉrtékek(data, t);
  const c0 = harcFejlécÉrtékek(data, c);
  if (!t0.ctx || !c0.ctx) return 'fegyverazonosság';
  const hossz = fegyverviszony(fegyverhossz(t0), fegyverhossz(c0), data.konstansok.harc_feloldás.fegyverviszony_küszöb);
  return beszorítvaFegyverviszony(hossz, fegyverhátrányosExtra(t, t.session, data), fegyverhátrányosExtra(c, c.session, data));
}

/**
 * Fegyverviszony a pár között (md/064_02_03, harcszimulacio.spec §5.2): fegyverhossz + fortély (Lovas harc: +2);
 * a védő Közrefogás helyzete (`letilt ellenfél_fegyverelőny`) a támadó Fegyverelőnyét semlegesíti. Automatikus
 * Közrefogás (md/065_03_02): a közrefogott harcos Fegyverelőnye semleges - ha ő támad, és ha őt támadják.
 * `tk` / `ck`: the pair with its Fegyverviszony helyzet set - for this action only, not saved. No weapon: Fegyverazonosság.
 */
export function párFegyverviszony(v: Világ, ki: string, cél: string, data: GameData) {
  const t = harcos(v, ki).karakter;
  const c = harcos(v, cél).karakter;
  let fv = hosszFegyverviszony(t, c, data);
  const kézi = helyzetLetilt(c.session, data, 'ellenfél_fegyverelőny');
  const auto = (fv === 'fegyverelőny' && közrefogott(v, ki, data)) || (fv === 'fegyverhátrány' && közrefogott(v, cél, data, ki));
  const közrefogva = kézi || auto;
  if ((fv === 'fegyverelőny' && kézi) || auto) fv = 'fegyverazonosság';
  const ellen: Fegyverviszony = fv === 'fegyverelőny' ? 'fegyverhátrány' : fv === 'fegyverhátrány' ? 'fegyverelőny' : fv;
  return { fv, közrefogva, tk: { ...t, session: fegyverviszonyBeállít(t.session, fv, data) }, ck: { ...c, session: fegyverviszonyBeállít(c.session, ellen, data) } };
}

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

const vanTaktika = (k: Karakter, id: string, data: GameData) => k.session.aktív_taktikák.some(t => taktikaDef(data, t.név)?.id === id);
const kiváró = (k: Karakter, data: GameData) => vanTaktika(k, 'kiváró', data);

/** Kiváró TÉ +3 (md/065_02) only on the first attack of the round, and only if no wound since the kezdeményezés
 *  (where it gave up the KÉ); otherwise the blow is counted without the Kiváró. */
function kiváróNélkül(v: Világ, ki: string, k: Karakter, első: boolean, data: GameData): Karakter {
  if (!kiváró(k, data)) return k;
  if (első && v.harc?.kiváróSeb?.[ki] === JSON.stringify(k.session.sebzések)) return k;
  return { ...k, session: { ...k.session, aktív_taktikák: k.session.aktív_taktikák.filter(t => taktikaDef(data, t.név)?.id !== 'kiváró') } };
}

/** One blow of `ki` on `cél`: Fegyverviszony, Támadó dobás, miss → VÉ csökkentés, hit → damage (támadás / Megakasztás). */
export function csapás(v: Világ, ki: string, cél: string, l: CsapásOpció, data: GameData, kocka: Kocka): { világ: Világ; eredmény: Record<string, unknown>; talált: boolean } {
  const t = harcos(v, ki);
  const c = harcos(v, cél);
  let világ = v;
  const tétel = l.tétel ?? null;
  const kimaradt = l.kimaradt ?? [];
  const kf = data.konstansok.harc_feloldás;

  const { fv, közrefogva, tk: tk0, ck } = párFegyverviszony(v, ki, cél, data);
  const tk = kiváróNélkül(v, ki, tk0, l.fajta === 'támadás' && tétel?.index === 1, data);
  if (világ.harc) {
    const eddig = világ.harc.támadók?.[cél] ?? [];
    const kh = világ.harc.közelharcban ?? [];
    const közelharcban = kh.includes(ki) && kh.includes(cél) ? kh : [...new Set([...kh, ki, cél])];
    világ = { ...világ, harc: { ...világ.harc, közelharcban, ...(eddig.includes(ki) ? {} : { támadók: { ...világ.harc.támadók, [cél]: [...eddig, ki] } }) } };
  }
  const th = harcFejlécÉrtékek(data, tk);
  const ch = harcFejlécÉrtékek(data, ck);
  if (th.aktívTÉ == null || !th.ctx || !th.sebző) throw new SimHiba(`${ki}: nincs aktív fegyver`);
  const tiltó = taktikaTiltóHelyzet(tk.session, data);
  if (tiltó && tk.session.aktív_taktikák.length) throw new SimHiba(`${ki}: ${tiltó} helyzetben harci taktika nem használható`);
  if (ch.aktívVÉ == null || !ch.ctx) throw new SimHiba(`${cél}: a VÉ nem számolható (nincs aktív fegyver)`);
  const taktika = taktikaVéCsökkentésÁllapot(data, tk, tk.session, th.hc.feltételTeljesül, th.hc.helyzetVéCsökkentés);
  const alap = { ...(l.fajta === 'támadás' ? {} : { fajta: l.fajta }), támadó: ki, cél, sorTétel: tétel, kimaradt, fegyver: th.ctx.result.fegyver_név, fegyverviszony: fv, ...(közrefogva ? { közrefogva: true } : {}) };

  if (taktika.teljesVédekezésDef && l.fajta !== 'sebzés') {
    // Teljes Védekezés: no attack at all - a Megakasztás just does not happen (the manőver goes on).
    if (l.fajta !== 'megakasztás') throw new SimHiba(`${ki}: Teljes Védekezés taktika - nem támad (passz)`);
    return { világ, eredmény: { ...alap, kimenet: 'nem_támad', ok: 'Teljes Védekezés' }, talált: false };
  }
  // Fárasztás (md/065_02): no Támadó dobás - a fixed VÉ csökkentés on the target.
  if (taktika.fárasztásEredmény && l.fajta === 'támadás') {
    if (fárasztásTiltott(c.karakter, data)) throw new SimHiba(`${cél}: Láthatatlan ellenfél ellen a Fárasztó taktika nem alkalmazható (md/065_02)`);
    const r = véVáltozás(c.karakter.session, taktika.fárasztásEredmény.végső, ch.hc.véVeszSzorzó, ch.hc.maxVéCsökk);
    világ = cserél(világ, cél, x => sessionCsere(x, r.session));
    világ = rohamCsere(veszteség(világ, cél, r.diff), ki, cél, data);
    return { világ, eredmény: { ...alap, kimenet: 'fárasztás', véCsökkentés: r.diff }, talált: false };
  }

  // Támadó dobás (TamadoDobasPopup); a sebzést adó fegyver kétkezesben a Gyengébb kéz helyzettől függ (th.sebző).
  const mód = támadóMód(th.sebző.módok, l.mód ?? 0, th.aktívTÉ, th.aktívSP ?? 0, th.sebző.Átütés);
  if ((l.mód ?? 0) > 0 && !mód.mód) throw new SimHiba(`mód: 0..${(th.sebző.módok?.length ?? 1) - 1}`);
  const fegyverDef = th.sebzőDef;
  const info = collectDobásInfo(tk.session, tk, data, fegyverDef, th.hc.feltételTeljesül);
  const téHatások = [...info.téHatások, ...védőTéHatások(ck, tk.session, data)];
  const eh = l.eh ?? netElőnySzint(téHatások);
  if (Math.abs(eh) > 2 || Math.abs(l.sebzésEh ?? 0) > 2) throw new SimHiba('eh / sebzésEh: -2..+2');
  // Kaszabolás bonus attack: the usual -3 always applies (already in the TÉ when there are 2+ attacks).
  const levonás = data.konstansok.több_támadás_TÉ_levonás;
  const bónuszLevonás = l.fajta === 'végrehajtás' ? (l.extraTÉ ?? 0)
    // Megakasztás: an extra attack, the multi-attack penalty does not apply (md/066_04) - taken back out of the TÉ.
    : l.fajta === 'megakasztás' ? (th.ctx.result.támadások >= 2 ? -levonás : 0)
      : tétel?.bónusz && th.ctx.result.támadások < 2 ? levonás : 0;
  const sebzésFajta = l.fajta === 'sebzés';
  const előző = l.előző ?? null;
  // Láncos / Pajzs megkerülése: TÉ bonus by the target's shield size.
  const pajzsTÉ = célPajzsTé(pajzsotHasznál(ck) ? ck.pajzs.méret as CélPajzs : 'nincs', ck.session.aktív_helyzetek.includes('Belharci helyzet'),
    tk.session, data, fegyverDef?.extrák, th.hc.extraKontextus).bónusz;
  const téÖsszes = mód.té + bónuszLevonás + pajzsTÉ;
  const téDobás = sebzésFajta ? null : támadóDobás(eh, kocka);
  const támadóÉrték = téDobás ? téÖsszes + (l.kézi ?? 0) + téDobás.eredmény : (előző?.támadóÉrték ?? 0);
  const k20 = téDobás?.eredmény ?? előző?.k20 ?? null;
  // Hátulról támadás (`letilt ellenfél_pajzs_vé`): the target's shield / parrying weapon VÉ does not count.
  const pajzsNélkül = helyzetLetilt(tk.session, data, 'ellenfél_pajzs_vé');
  // Orvtámadás (`letilt ellenfél_fegyveres_vé`): the victim's bare-handed VÉ; only the VÉ, the Fegyverviszony stays.
  const pusztakezes = helyzetLetilt(tk.session, data, 'ellenfél_fegyveres_vé') ? pusztakezesVÉ(ck, data) : null;
  const vé = sebzésFajta ? (előző?.vé ?? 0) : pusztakezes ?? (pajzsNélkül ? Math.max(0, ch.aktívVÉ - ch.ctx.veBónusz) : ch.aktívVÉ);
  // Pajzsrongáló (md/068_01_03): Támadó dobás k20 11-20 against a shield user → permanent Pajzs-VÉ -1, hit or miss.
  const rongál = !!téDobás && téDobás.eredmény >= 11 && !!fegyverDef?.extrák?.some(e => e.id === 'pajzsrongáló') && pajzsotHasznál(c.karakter);
  if (rongál) világ = cserél(világ, cél, x => ({ ...x, karakter: { ...x.karakter, pajzs: { ...x.karakter.pajzs, vé_levonás: (x.karakter.pajzs.vé_levonás ?? 0) + 1 } } }));
  const módRész = { ...alap, mód: { index: l.mód ?? 0, fegyver: th.sebző.fegyver_név, jelleg: mód.mód?.jelleg, sebzéstípus: mód.sebzéstípus } };
  const dobásRész = sebzésFajta ? { ...módRész, végrehajtás: előző } : {
    ...módRész,
    módok: th.sebző.módok.map(m => ({ jelleg: m.jelleg, sebzéstípus: m.sebzéstípus, TÉ: m.TÉ, SP: m.SP })),
    té: téÖsszes, ...(pajzsTÉ ? { pajzsTÉ } : {}), téEh: eh, téHatások: téHatások.map(h => `${h.forrás.replace('\n', ' ')}: ${h.operátor} ${h.érték}`),
    téDobás, támadóÉrték, védőVÉ: vé, ...(rongál ? { pajzsRongálás: -1 } : {}), ...(pusztakezes != null ? { pusztakezesVÉ: true, fegyveresVÉ: ch.aktívVÉ } : pajzsNélkül ? { pajzsVÉNemSzámít: ch.ctx.veBónusz } : {}),
  };

  if (!sebzésFajta && támadóÉrték < vé && (l.fajta === 'megakasztás' || l.fajta === 'végrehajtás')) {
    // A missed Megakasztás causes NO VÉ csökkentés; a missed Végrehajtás fails the manőver, whose fixed
    // VÉ csökkentés comes at its end (md/066_04, manőverFázis).
    return { világ, eredmény: { ...dobásRész, kimenet: 'nem_talált' }, talált: false };
  }
  if (!sebzésFajta && támadóÉrték < vé) {
    // Sikertelen támadás → VÉ csökkentés (md/064_02_03): fegyverviszony + k20P (+ helyzet / méretkülönbség bónusz, max +3)
    // × taktika szorzó. A védő Teljes Védekezése (`override elszenvedett_vé_csökkentés_alap`): fegyverviszonytól független alap.
    const méretBónusz = Math.max(0, méret(t.karakter, data) - méret(c.karakter, data));
    const flat = Math.min(data.konstansok.vé_csökkentés_bónusz_max, th.hc.helyzetVéCsökkentés.reduce((s, h) => s + h.érték, 0) + méretBónusz);
    const tvAlap = taktikaOverride(ck, data, ch.hc.feltételTeljesül, 'elszenvedett_vé_csökkentés_alap');
    const alapTábla = tvAlap == null ? data.konstansok.vé_csökkentés_alap : { fegyverhátrány: tvAlap, fegyverazonosság: tvAlap, fegyverelőny: tvAlap };
    const vc = calcVéCsökkentés(fv, k20!, alapTábla, taktika.véCsökkentésSzorzó, flat);
    const r = véVáltozás(c.karakter.session, vc.végső, ch.hc.véVeszSzorzó, ch.hc.maxVéCsökk);
    világ = cserél(világ, cél, x => sessionCsere(x, r.session));
    világ = rohamCsere(veszteség(világ, cél, r.diff), ki, cél, data);
    return { világ, eredmény: { ...dobásRész, kimenet: 'nem_talált', véCsökkentés: { ...vc, méretBónusz, ...(tvAlap != null ? { teljesVédekezés: true } : {}), tényleges: r.diff } }, talált: false };
  }
  if (l.fajta === 'végrehajtás') {
    // A hit Végrehajtás deals no wound (md/066_04 "de nem okoz sebet").
    return { világ: rohamCsere(világ, ki, cél, data), eredmény: { ...dobásRész, kimenet: 'talált' }, talált: true };
  }

  // Találat (md/064_02_04, _07): túldobás, Sebzésdobás, páncél mátrix + extrák, SFÉ - Átütés → ÉP, VÉ -3.
  const nemSebez = mód.sp === SP_NINCS || info.sebzésTiltók.length > 0;
  let sebzés: Record<string, unknown> = { nemSebez: nemSebez ? info.sebzésTiltók.join(', ') || 'a fegyver nem sebez' : null };
  let végsőSP = 0;
  if (!nemSebez) {
    // No Támadó dobás (Orvtámadás / harcképtelen target manőver): no túldobás SP, no k20 Előny.
    const túl = k20 == null ? 0 : túldobásSP(támadóÉrték, vé, kf);
    const sebEh = l.sebzésEh ?? clampEHSzint((k20 == null ? 0 : sebzésAlapElőny(k20, mód.sebzéstípus)) + netElőnySzint(info.sebzésHatások));
    const páncél = l.csupasz ? 'csupasz' : karakterPáncélosztály(c.karakter, c.karakter.session, data.sebzésjellegPáncélMátrix);
    const pd = páncélSpDelta(data.sebzésjellegPáncélMátrix, mód.mód?.jelleg, páncél, fegyverDef?.extrák, data.fegyverExtrák,
      { ...th.hc.extraKontextus, aktorNév: mód.mód?.aktor ?? th.hc.extraKontextus.aktorNév });
    const sebDobás = sebzésDobás(sebEh, kocka);
    const sp = sebDobás.eredmény + mód.sp + pd.delta + túl + (l.sebzésKézi ?? 0);
    const sfé = l.sfé === false ? 0 : találatSFÉ(ch.hc.sfé_fizikai, mód.átütés ?? 0, fegyverDef?.extrák, data.fegyverExtrák, pd.kontextus ?? th.hc.extraKontextus);
    végsőSP = Math.max(0, sp - sfé) + (l.épBónusz ?? 0);
    sebzés = { sebzésEh: sebEh, sebzésDobás: sebDobás, alapSP: mód.sp, túldobásSP: túl, páncélosztály: páncél, páncélDelta: pd.delta, sp, sfé, átütés: mód.átütés ?? 0, ...(l.épBónusz ? { épBónusz: l.épBónusz } : {}), végsőSP };
  }
  // Bunyó (konstansok.harc_feloldás.bunyó): FP sebzés, minden `fp_ép_arány`. FP 1 valós ÉP.
  const bunyó = kf.bunyó.fegyverek.includes(th.sebző.fegyver_név);
  const seb = sebAlkalmaz(világ, cél, végsőSP, bunyó ? 'FP' : sebTípus(mód.mód?.jelleg), data, kocka,
    { véTalálat: true, elpusztíthatatlan: l.elpusztíthatatlan, bunyó });
  világ = rohamCsere(seb.világ, ki, cél, data);

  // Became out of the fight: Kaszabolás bonus attack, Győzelmi szabály hint (the tester decides: md/064_02_09).
  let bónuszTámadás = false;
  if (seb.harcképtelenné && világ.harc) {
    const max = fortélyCélérték(data, t.karakter, 'bónusz_támadás');
    const használt = világ.harc.bónuszHasznált[ki] ?? 0;
    if (használt < max) {
      bónuszTámadás = true;
      világ = { ...világ, harc: { ...világ.harc, sor: [{ ki: ki, index: 0, bónusz: true }, ...világ.harc.sor], bónuszHasznált: { ...világ.harc.bónuszHasznált, [ki]: használt + 1 } } };
    }
  }
  if (seb.harcképtelenné) seb.események.push('győzelmi_szabály alkalmazható (hasonló tudású / erősebb ellenfél esetén)');
  return { világ, eredmény: { ...dobásRész, kimenet: 'talált', ...sebzés, ...seb.eredmény, bónuszTámadás, események: seb.események }, talált: true };
}

/** Kézi seb (vérzés, zuhanás, égés, mágia - md/064_02_08): ugyanaz a feldolgozás, mint a találaté, VÉ -3 nélkül. */
export function sebLépés(v: Világ, l: SebLépés, data: GameData, kocka: Kocka) {
  const h = harcos(v, l.ki);
  if (h.halott) throw new SimHiba(`${l.ki} halott`);
  if (!Number.isInteger(l.érték) || l.érték < 0) throw new SimHiba('érték: nem negatív egész');
  if (!['S', 'V', 'Z', 'FP'].includes(l.típus)) throw new SimHiba('típus: S / V / Z / FP');
  const sfé = l.sfé ? harcFejlécÉrtékek(data, h.karakter).hc.sfé_fizikai : 0;
  const végsőSP = Math.max(0, l.érték - sfé);
  const r = sebAlkalmaz(v, l.ki, végsőSP, l.típus, data, kocka, { véTalálat: false, elpusztíthatatlan: l.elpusztíthatatlan, bunyó: false });
  return { világ: r.világ, eredmény: { érték: l.érték, sfé, végsőSP, ...r.eredmény, események: r.események } };
}

/**
 * Seb a célon: ÉP rubrikák (Elpusztíthatatlan: ÉP → FP; bunyó: FP + minden 5. FP 1 ÉP), találatnál VÉ -3, haldokló /
 * stabilizált halála, automatikus Sérült, S4 próba (md/061_04: S4-be lépéskor és minden további sebnél S4-ben).
 */
export function sebAlkalmaz(
  v: Világ, id: string, végsőSP: number, típus: SebTípus, data: GameData, kocka: Kocka,
  o: { véTalálat: boolean; elpusztíthatatlan?: boolean; bunyó: boolean },
) {
  const c = harcos(v, id);
  const kf = data.konstansok.harc_feloldás;
  const cK = c.karakter;
  const ch = harcFejlécÉrtékek(data, cK);
  const voltHaldokló = haldoklik(cK, data);
  const voltHarcképtelen = harcképtelen(c, data);
  let rubrikák = buildRubrikák(cK.session.sebzések ?? [], ch.hc.épValue);
  let fpCsere = 0;
  let bunyóÉP = 0;
  if (végsőSP > 0 && o.bunyó) {
    bunyóÉP = Math.floor(végsőSP / kf.bunyó.fp_ép_arány);
    rubrikák = applySeb(applySeb(rubrikák, 'Z', bunyóÉP), 'FP', végsőSP - bunyóÉP);
  } else if (végsőSP > 0) {
    const max = o.elpusztíthatatlan === false ? 0 : fortélyCélérték(data, cK, 'seb_fp_csere');
    const r = applySebFpCserével(rubrikák, típus, végsőSP, max, kf.elpusztíthatatlan_min_seb);
    rubrikák = r.rubrikák;
    fpCsere = r.csere;
  }
  // Real (non-FP) damage kills a dying / stabilised character (md/061_03).
  const valós = típus === 'FP' && !o.bunyó ? 0 : végsőSP - fpCsere - (o.bunyó ? végsőSP - bunyóÉP : 0);
  let session: Session = { ...cK.session, sebzések: toSebzések(rubrikák) };
  let véCsökkenés = 0;
  if (o.véTalálat) {
    const r = véVáltozás(session, data.konstansok.vé_csökkenés_találatnál, ch.hc.véVeszSzorzó, ch.hc.maxVéCsökk);
    session = r.session;
    véCsökkenés = r.diff;
  }
  let célH: Harcos = { ...c, karakter: { ...cK, session } };
  if (valós > 0 && (voltHaldokló || c.stabilizált)) célH = { ...célH, halott: true };
  // The Sérült státusz now (before the S4 próba, which is rolled in the new state) - idempotent with the step's auto pass.
  célH = { ...célH, karakter: autoStátuszok(célH.karakter, data, autoStátuszCélok(cK, data)).karakter };

  // shortcut: Harci láz 2. fokozattól nincs S4 próba (md) - a Harci láz fokozat nincs modellezve; a teszter `beállít`-tal kezeli.
  let s4: unknown = null;
  const ch2 = harcFejlécÉrtékek(data, célH.karakter).hc;
  const seb = buildRubrikák(célH.karakter.session.sebzések ?? [], ch2.épValue).filter(x => x.típus !== '').length;
  if (végsőSP > 0 && !célH.halott && !haldoklik(célH.karakter, data) && seb > (data.konstansok.sebesülés_kategóriák_száma - 1) * ch2.oszlopMéret) {
    const p = S4Próba(célH.karakter, data, kocka);
    s4 = p.eredmény;
    if (p.kudarc) célH = { ...célH, karakter: státuszBe(célH.karakter, kf.s4_próba.kudarc_státusz) };
  }
  const világ = cserél(v, id, () => célH);
  const események: string[] = [];
  const harcképtelenné = !voltHarcképtelen && harcképtelen(célH, data);
  if (harcképtelenné) események.push(célH.halott ? `${id} meghalt` : `${id} harcképtelen`);
  else if (célH.halott && !c.halott) események.push(`${id} meghalt`);
  else if (!voltHaldokló && haldoklik(célH.karakter, data)) események.push(`${id} haldoklik`);
  return {
    világ, harcképtelenné, események,
    eredmény: { véCsökkenés, s4Próba: s4, ...(fpCsere ? { elpusztíthatatlanFP: fpCsere } : {}), ...(o.bunyó && végsőSP > 0 ? { bunyó: { fp: végsőSP - bunyóÉP, ép: bunyóÉP } } : {}) },
  };
}

/** Fegyverhossz a fegyverviszonyhoz: az aktív fegyver + a fortély `fegyverhossz` módosítói (Lovas / Léglovas harc +2). */
export function fegyverhossz(h: ReturnType<typeof harcFejlécÉrtékek>): number {
  const r = h.ctx!.result;
  return r.fegyverhossz + (r.fortély?.['fegyverhossz'] ?? h.hc.fortelyMods['fegyverhossz'] ?? 0);
}

/**
 * Automatic Közrefogás (md/065_03_02): `id` is attacked in melee by 2+ able opponents in this or the previous round
 * (`plusz`: the attacker of the current blow counts too).
 * shortcut: no positions - "attacked by 2+" stands for "from two sides"; a map position model would replace it.
 */
export function közrefogott(v: Világ, id: string, data: GameData, plusz?: string): boolean {
  const ők = new Set([...(v.harc?.támadók?.[id] ?? []), ...(v.harc?.előzőTámadók?.[id] ?? []), ...(plusz ? [plusz] : [])]);
  const én = harcos(v, id);
  return [...ők].filter(x => { const h = harcos(v, x); return h.oldal !== én.oldal && !harcképtelen(h, data); }).length >= 2;
}

/** The active harci helyzet that forbids every taktika (`tiltja_taktikákat`: Orvtámadás), if any. */
export function taktikaTiltóHelyzet(s: Session, data: GameData): string | undefined {
  return s.aktív_helyzetek.find(h => helyzetDef(data, h)?.tiltja_taktikákat);
}

/** The harcos' VÉ with bare hands, without shield / second weapon (md/065_03_01 Orvtámadás). */
function pusztakezesVÉ(k: Karakter, data: GameData): number | null {
  return harcFejlécÉrtékek(data, k, { ...k.session, aktív_fegyver: PUSZTA_KÉZ_ID, ...EGYFEGYVERES }).aktívVÉ;
}

/** yaml `lekerül`: the helyzetek / státuszok that go off once this action of `id` is done (Orvtámadás: 1st attack / manőver, md/065_03_01). */
export function lekerülLe(v: Világ, id: string, data: GameData, akció: LekerülőAkció): Világ {
  const s = harcos(v, id).karakter.session;
  const új = lekerülőkLe(s, data, akció);
  return új === s ? v : cserél(v, id, h => sessionCsere(h, új));
}

/** Fárasztó taktika cannot be used against this target (Láthatatlan, unless a Vakharc nullifies it). */
export function fárasztásTiltott(cél: Karakter, data: GameData): boolean {
  return helyzetLetilt(cél.session, data, 'ellenfél_fárasztás');
}

/** The target's fortély effects on the attacker's Támadó dobás (Vakharc fejlesztése 3: Láthatatlan attacker, Előny -1). */
function védőTéHatások(védő: Karakter, támadó: Session, data: GameData): DobásHatás[] {
  const ellenfél = new Set(hatóHelyzetek(támadó, data).map(h => `ellenfél_harci_helyzet:${h.id}`));
  return gyűjtFortélyEffektek(védő, védő.session, data, new Set(), f => typeof f === 'string' && ellenfél.has(f))
    .filter(e => e.cél === 'ellenfél_té_dobás')
    .map(e => ({ forrás: `Ellenfél: ${e.forrás.név}`, cél: 'té_dobás', operátor: e.mód as DobásHatás['operátor'], érték: e.érték ?? 0 }));
}

/** A pár Fegyverelőny / Fegyverhátrány helyzete erre a támadásra (a kézi ilyen helyzet helyett). */

/** Egy taktika `override` hatásának értéke a célra (pl. Teljes Védekezés: elszenvedett VÉ csökkentés alapja), vagy null. */
function taktikaOverride(k: Karakter, data: GameData, feltételTeljesül: (f: unknown) => boolean, cél: string): number | null {
  const e = gyűjtTaktikaEffektek(k.session, data, k, feltételTeljesül).find(x => x.cél === cél && x.mód === 'override');
  return typeof e?.érték === 'number' ? e.érték : null;
}

/** Lénykategória a fajból (data.fajMéret), különben az alapérték (4 = Ember). */
function méret(k: Karakter, data: GameData): number {
  return data.fajMéret[k.hátterek.faj ?? ''] ?? data.konstansok.harc_feloldás.alap_méret_kategória;
}

/**
 * Roham / Öngyilkos roham (`lejárat: első_csere`): az első oda-vissza csapás után lejár. A támadó első csapása
 * megnyitja a cserét; a cél visszacsapása lezárja (a támadó taktikája lekerül). Kör végén a nyitott cserék is lezárulnak.
 */
function rohamCsere(v: Világ, ki: string, cél: string, data: GameData): Világ {
  if (!v.harc) return v;
  const csere = { ...v.harc.csere };
  let új = v;
  if (csere[cél] === ki) { új = lejáróTaktikaLe(új, cél, data); delete csere[cél]; }
  else if (!csere[ki] && harcos(új, ki).karakter.session.aktív_taktikák.some(t => taktikaDef(data, t.név)?.lejárat === 'első_csere')) csere[ki] = cél;
  return { ...új, harc: { ...új.harc!, csere } };
}

export function rohamLejár(v: Világ, data: GameData): Világ {
  if (!v.harc) return v;
  let új = v;
  for (const id of Object.keys(v.harc.csere)) új = lejáróTaktikaLe(új, id, data);
  return { ...új, harc: { ...új.harc!, csere: {} } };
}

function lejáróTaktikaLe(v: Világ, id: string, data: GameData): Világ {
  return cserél(v, id, h => sessionCsere(h, { ...h.karakter.session,
    aktív_taktikák: h.karakter.session.aktív_taktikák.filter(t => taktikaDef(data, t.név)?.lejárat !== 'első_csere') }));
}

function veszteség(v: Világ, id: string, diff: number): Világ {
  if (!v.harc || diff <= 0) return v;
  return { ...v, harc: { ...v.harc, körVeszteség: { ...v.harc.körVeszteség, [id]: (v.harc.körVeszteség[id] ?? 0) + diff } } };
}

/** Replace (or add) a státusz with the same id (e.g. "eszmélet (3)"). */
function státuszBe(k: Karakter, státusz: string): Karakter {
  const id = parseStátusz(státusz)?.id;
  const többi = k.session.aktív_státuszok.filter(s => parseStátusz(s)?.id !== id);
  return { ...k, session: { ...k.session, aktív_státuszok: [...többi, státusz] } };
}

/** md/061_04 S4 próba with the F1 próba resolver (the character's own skill level, or untrained). */
function S4Próba(k: Karakter, data: GameData, kocka: Kocka) {
  const p = data.konstansok.harc_feloldás.s4_próba;
  const felvett = k.képzettségek.find(kp => képzKulcs(kp) === p.képzettség);
  const c = képzettségPróbaKontextus(k, data, p.képzettség, felvett?.szint ?? 0, !felvett)!;
  const á = képzettségPróbaÁllapot(c, {
    tulajdonság: p.tulajdonság as keyof Karakter['tulajdonságok'], nehézség: p.nehézség, ellenpróba: false, kiterjesztések: [],
    szitMods: {}, multiMods: {}, helyettesítés: null, vállalás: 0, összetettDb: 0, ehKézi: null, érzék: null, szitBe: new Set(), fizikaiKépzetlen: false,
  });
  const pk = data.konstansok.próba;
  const d = á.tiltásOk || á.lehetetlen || á.biztosSiker ? null : próbaDobás({
    bázis: á.bázis, ehSzint: á.ehSzint, kocka: pk.képzettség.kocka, célszám: á.effNehézség, csakÖsszeg: false, összetettDb: 0,
    másodlagosLevonás: pk.képzettség.másodlagos_levonás, kiemeltKülönbség: pk.képzettség.kiemelt_különbség, vállalás: 0, vállalásKocka: 0,
  }, kocka);
  const siker = d ? !!d.siker : á.biztosSiker;
  return {
    kudarc: !siker,
    eredmény: { képzettség: p.képzettség, tulajdonság: p.tulajdonság, bázis: á.bázis, célszám: á.effNehézség, ehSzint: á.ehSzint,
      kimenet: á.tiltásOk ? 'tiltott' : á.lehetetlen ? 'lehetetlen' : á.biztosSiker ? 'biztos_siker' : 'dobás', dobás: d?.dobás ?? null, összeg: d?.összeg ?? null, siker },
  };
}

// ---------------------------------------------------------------- haldoklás, Győzelmi szabály

/** md/061_03 Haldoklás: Edzettség Tulajdonságpróba vs 4 (Átlagos), kudarc → halál. Rolled although Haldoklás bans próbák - it IS the dying roll. */
export function haldoklásPróba(v: Világ, l: HaldoklásPróbaLépés, data: GameData, kocka: Kocka) {
  const h = harcos(v, l.ki);
  if (h.halott || h.stabilizált || !haldoklik(h.karakter, data)) throw new SimHiba(`${l.ki} nem haldoklik (vagy stabilizált / halott)`);
  const p = data.konstansok.harc_feloldás.haldoklás_próba;
  const pk = data.konstansok.próba.tulajdonság;
  const bázis = h.karakter.tulajdonságok[p.tulajdonság as keyof Karakter['tulajdonságok']];
  const d = próbaDobás({ bázis, ehSzint: 0, kocka: pk.kocka, célszám: p.nehézség, csakÖsszeg: false, összetettDb: 0,
    másodlagosLevonás: 0, kiemeltKülönbség: pk.kiemelt_különbség, vállalás: 0, vállalásKocka: 0 }, kocka);
  const világ = d.siker ? v : cserél(v, l.ki, x => ({ ...x, halott: true }));
  return { világ, eredmény: { tulajdonság: p.tulajdonság, bázis, célszám: p.nehézség, ...d, halott: !d.siker } };
}

export function stabilizál(v: Világ, l: StabilizálLépés, data: GameData) {
  const h = harcos(v, l.ki);
  if (h.halott || !haldoklik(h.karakter, data)) throw new SimHiba(`${l.ki} nem haldoklik`);
  return { világ: cserél(v, l.ki, x => ({ ...x, stabilizált: true })), eredmény: { stabilizált: l.ki } };
}

/** md/064_02_09 Győzelmi szabály: +3 VÉ back. The tester judges „hasonló tudású / erősebb". */
export function győzelmi(v: Világ, l: GyőzelmiLépés, data: GameData) {
  const h = harcos(v, l.ki);
  if (h.halott) throw new SimHiba(`${l.ki} halott`);
  const { session, visszanyert } = véRegeneráció(h.karakter.session, data.konstansok.harc_feloldás.győzelmi_vé_visszanyerés);
  return { világ: cserél(v, l.ki, x => sessionCsere(x, session)), eredmény: { visszanyert } };
}
