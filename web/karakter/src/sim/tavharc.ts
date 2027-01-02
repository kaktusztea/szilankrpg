import { aktívTávfegyver } from '../engine/fegyver-id';
import type { GameData } from '../engine/data-loader';
import type { Karakter, Session } from '../engine/types';
import { SP_NINCS, type TavfegyverAlap, type TavharcSzorzok } from '../engine/data-types';
import type { ExtraKontextus } from '../engine/extrak-info-calc';
import { tartomány } from '../engine/utils';
import { clampEHSzint, EH_SZINT_MAX, type Kocka } from '../engine/dice';
import { céDobás as céKocka, lövéskitérésDobás, sebzésDobás } from '../engine/harc/dobasok';
import { harcFejlécÉrtékek } from './harc-cache';
import { collectCéDobásInfo, collectDobásInfo, netElőnySzint, sebzésElőnyK20ból, távjellegMátrixKulcs, tiltók } from '../engine/harc/combat-roll-info';
import { aktuálisSFÉ, sebTípus } from '../engine/harc/talalat';
import { karakterPáncélosztály, páncélSpDelta, találatSFÉ } from '../engine/harc/tamadas-allapot';
import { calcAkrobatikaÉrték } from '../engine/tavharc/loveskiteres-calc';
import { alapSzorzók, calcCÉBontás, calcExtraCÉ, calcSzorzóÖsszeg, calcTávSP, calcÚjratöltésEnyhítés, getAktívTfDef, getAlkalmatlanInfo, getFortélyCÉ, távharcSession, távTámadásokSzáma, type SzorzóState } from '../engine/tavharc/tavharc-calc';
import { SimHiba } from './kocka';
import { harcos, hatásSor, kitöltött, ÜRES_HARC, type Világ } from './vilag';
import { lookupTávfegyver } from '../engine/lookup';
import { fortélyFok } from '../engine/azonosito';
import { cserél, pajzsotHasznál, párEllenőrzés, sebAlkalmaz, sessionCsere, sorbólKövetkező } from './harc';
import { pajzsBénítás } from '../engine/harc/pancel-calc';
import { helyzetFelvéve } from '../engine/taktika/helyzet-helpers';

/**
 * Távharc (md/07x): Célzó dobás CÉ + k20 vs cél VÉ (szorzók összege × cella, md/072), találat → Sebzésdobás (k20, Előny a
 * CÉ k20-ból) + táv-SP + páncél mátrix - SFÉ → ÉP, VÉ -3. A cél Lövéskitérése (md/073): Akrobatika + Gyorsaság + k10 a
 * fegyver-kategória + táv célszáma ellen; siker → a lövés elveszett, kudarc → célpont mozgás „Sikertelenül kitérő".
 * The numbers come from engine/tavharc/ (the Távharc fül uses the same functions).
 */

type SzorzóKulcs = keyof TavharcSzorzok;

export interface LövésLépés {
  lépés: 'lövés';
  ki: string;
  cél: string;
  /** Distance in metres (md/072 cella = távolság / Osztó ↑). */
  távolság: number;
  /** Szorzó ids per group (tavharc_szorzok.json); missing = the Távharc fül default. */
  szorzók?: Partial<Record<SzorzóKulcs, number>>;
  /** The target tries a Lövéskitérés against this incoming category (konstansok.lövéskitérés key). */
  kitérés?: string;
  /** Páros, kétkezes hajítás (md/073): two throws, each Hátrány-1, one attack (hajítófegyver). */
  páros?: boolean;
  /** Pajzsbénító extra (md/068_01_03): aimed at the target's shield; a hit sticks in it (Pajzs-VÉ levonás + Blokkolt) instead of wounding. */
  pajzsba?: boolean;
  eh?: number;
  kézi?: number;
  sebzésEh?: number;
  sebzésKézi?: number;
  elpusztíthatatlan?: boolean;
  dobások?: number[];
}

/**
 * Területlövés (md/077): several archers or crossbowmen on an area. Each target rolls
 * Alap + k20 + pajzs against 10; Alap = ⌊távolság / 10⌋ + arány (archers vs targets) - ⌊K⌋ - Íjászparancsnok fok × 2 (K: the
 * shooters' average level in the weapon's harcmodor). 10+ = no hit, 0-9 = 1, below 0 = 2 hits. Damage per hit: k20 Sebzésdobás + the chosen
 * bow's SP, páncél mátrix, SFÉ - Átütés.
 */
export interface TerületlövésLépés {
  lépés: 'területlövés';
  lövészek: string[];
  célpontok: string[];
  /** The team's one weapon (tavfegyverek name, bow or nyílpuska): its damage counts for every hit. */
  fegyver: string;
  távolság: number;
  /** Shield held toward the archers, per target. */
  pajzs?: Record<string, 'kicsi' | 'közepes' | 'nagy'>;
  elpusztíthatatlan?: boolean;
  dobások?: number[];
}

export const TÁVHARC_KULCSOK = {
  területlövés: ['lépés', 'lövészek', 'célpontok', 'fegyver', 'távolság', 'pajzs', 'elpusztíthatatlan', 'dobások'],
  lövés: ['lépés', 'ki', 'cél', 'távolság', 'szorzók', 'kitérés', 'páros', 'pajzsba', 'eh', 'kézi', 'sebzésEh', 'sebzésKézi', 'elpusztíthatatlan', 'dobások'],
};

/** Group → SzorzóState field. */
const SZORZÓ_MEZŐ: Record<SzorzóKulcs, keyof SzorzóState> = {
  célpont_mozgás: 'célMozgásId', lövész_mozgás: 'lövészMozgásId', célpont_méret: 'méretId', észlelhetőség: 'észlelhetőségId', szél: 'szélId',
};

type Részlet = Record<string, unknown>;

/** Everything the phases of one shot share: built once, before any roll. */
interface LövésHelyzet {
  l: LövésLépés;
  data: GameData;
  /** The shooter, its session with the thrown alkalmatlan weapon's helyzet (md/074), and the ranged weapon. */
  k: Karakter;
  ts: Session;
  def: NonNullable<ReturnType<typeof getAktívTfDef>>;
  fegyverAlap: string | undefined;
  osztó: number;
  cella: number;
  cé: number;
  extraKontextus: ExtraKontextus;
  /** `pajzsba`: the weapon's Pajzsbénító extra. */
  bénítóExtra: string | undefined;
}

/** `letilt cé_dobás` (Leszorítva, Teljes Védekezés): no ranged attack (the melee pair: harc/csapas.ts `nemTámad`). */
function lőhetEllenőrzés(ki: string, k: Karakter, data: GameData) {
  const [tiltó] = tiltók('cé_dobás', k.session, k, data);
  if (tiltó) throw new SimHiba(`${ki}: ${tiltó.forrás}: ${tiltó.szöveg} - nem lő (passz)`);
}

/** The shooter may shoot now: in its ranged turn, not reloading. Returns the queue without this attack. */
function lövésSora(v: Világ, ki: string, data: GameData) {
  // Ranged attacks come from the kezdeményezés `távharc` declaration (md/078 Harckeret / Sebesség).
  const { tétel, maradék, kimaradt } = sorbólKövetkező(v, ki, data);
  if (tétel && !tétel.táv) throw new SimHiba(`${ki} ebben a körben közelharcol: a kezdeményezésben \`távharc\` kell a lövéshez`);
  if (!tétel && v.harc?.újratöltés?.[ki] === v.kör - 1) throw new SimHiba(`${ki} újratölt (nyílpuska, md/075): ebben a körben nem lő`);
  return { tétel, kimaradt, világ: v.harc ? { ...v, harc: { ...v.harc, sor: maradék } } : v };
}

function lövésHelyzet(v: Világ, l: LövésLépés, data: GameData): LövésHelyzet {
  const k = harcos(v, l.ki).karakter;
  const alkalmatlan = getAlkalmatlanInfo(k, data);
  const def = getAktívTfDef(k, k.session, data, alkalmatlan);
  if (!def) throw new SimHiba(`${l.ki}: nincs aktív távfegyver (session.aktív_távfegyver)`);
  const példány = aktívTávfegyver(k, k.session);
  const bontás = calcCÉBontás(k, data, k.session, def, példány?.idea, getFortélyCÉ(k, data, k.session, példány?.alap));
  const cella = Math.ceil(l.távolság / bontás.osztó);
  const extraKontextus = { ...harcFejlécÉrtékek(data, k).hc.extraKontextus, cella };
  const bénítóExtra = l.pajzsba ? def.extrák?.find(id => pajzsBénítás(data, id)) : undefined;
  if (l.pajzsba && !bénítóExtra) throw new SimHiba(`pajzsba: ${def.név} nem Pajzsbénító (md/068_01_03)`);
  if (l.pajzsba && !pajzsotHasznál(harcos(v, l.cél).karakter)) throw new SimHiba(`pajzsba: ${l.cél} nem használ pajzsot`);
  return {
    l, data, k, def, cella, extraKontextus, bénítóExtra,
    // Alkalmatlan weapon / Alkalmi tárgy: its hajítás helyzet applies automatically (md/074).
    ts: távharcSession(k, k.session, data, alkalmatlan),
    fegyverAlap: példány?.alap,
    osztó: bontás.osztó,
    cé: bontás.cé + calcExtraCÉ(def, data, extraKontextus),
  };
}

/** Reload bookkeeping (md/075): a magazine counts its shots; without the reload fortély (or after its last bolt) the next round is the reload. */
function újratöltésKönyvelés(v: Világ, ki: string, k: Karakter, def: TavfegyverAlap, data: GameData): Világ {
  const lőtt = def.tár ? (v.harc?.tárLövés?.[ki] ?? 0) + 1 : 0;
  const újratölt = def.tár ? lőtt === def.tár : távTámadások(k, data, def).újratöltés;
  if (!def.tár && !újratölt) return v;
  const harc = { ...(v.harc ?? ÜRES_HARC) };
  if (def.tár) harc.tárLövés = { ...harc.tárLövés, [ki]: lőtt % def.tár };
  if (újratölt) harc.újratöltés = { ...harc.újratöltés, [ki]: v.kör };
  return { ...v, harc };
}

/** The VÉ multiplier rows: the Távharc fül defaults, then the step's choices. */
function szorzóÁllapot(sz: TavharcSzorzok, választás: LövésLépés['szorzók']): SzorzóState {
  const állapot = alapSzorzók(sz);
  for (const [csoport, id] of Object.entries(választás ?? {}) as [SzorzóKulcs, number][]) {
    const lista = sz[csoport];
    if (!lista) throw new SimHiba(`szorzók: ismeretlen csoport "${csoport}" (${Object.keys(SZORZÓ_MEZŐ).join(', ')})`);
    if (!lista.some(e => e.id === id)) throw new SimHiba(`szorzók.${csoport}: id ${lista.map(e => `${e.id} (${e.leírás})`).join(', ')}`);
    állapot[SZORZÓ_MEZŐ[csoport]] = id;
  }
  return állapot;
}

/** Lövéskitérés (md/073), before the Célzó dobás: Akrobatika + Gyorsaság + k10 vs the category's target number at the distance. */
function lövéskitérés(kategória: string, cél: Karakter, távolság: number, data: GameData, kocka: Kocka) {
  if (!Object.keys(data.konstansok.lövéskitérés).includes(kategória)) throw new SimHiba(`kitérés: ${Object.keys(data.konstansok.lövéskitérés).join(' / ')}`);
  const [tiltó] = tiltók('mozgás', cél.session, cél, data);
  if (tiltó) throw new SimHiba(`kitérés: a célpont nem tud helyet változtatni (${tiltó.forrás})`);
  const { sávok } = data.konstansok.lövéskitérés[kategória];
  // Beyond the last band the farthest band's target number applies.
  const { célszám } = sávok.find(s => távolság <= s.max_táv) ?? sávok[sávok.length - 1];
  const bázis = calcAkrobatikaÉrték(cél, data);
  const dobás = lövéskitérésDobás(kocka);
  const összeg = bázis + dobás;
  return { kategória, bázis, dobás, összeg, célszám, siker: összeg >= célszám };
}

/** Stuck in the shield (md/068_01_03): no wound, Pajzs-VÉ levonás + Blokkolt until kihúzás. */
function pajzsbaAkad(v: Világ, cél: string, extra: string, data: GameData) {
  const bénítás = pajzsBénítás(data, extra)!;
  const világ = cserél(v, cél, h => {
    const { session, fegyverek } = h.karakter;
    return sessionCsere(h, { ...helyzetFelvéve(session, bénítás.helyzet, data, fegyverek), pajzs_bénítás: extra });
  });
  return { világ, eredmény: { kimenet: 'pajzsba', pajzsBénítás: { extra, ...bénítás } } };
}

/** Sebzés (CelzoDobasPopup → SebzesPopup): Előny from the CÉ k20, táv-SP, páncél mátrix + extrák, SFÉ - Átütés. */
function lövésTalálat(v: Világ, { l, data, k, ts, def, fegyverAlap, extraKontextus }: LövésHelyzet, céK20: number, kocka: Kocka) {
  if (def.SP === SP_NINCS) return { világ: v, eredmény: { kimenet: 'talált', nemSebez: 'a fegyver nem sebez' } };
  const c = harcos(v, l.cél).karakter;
  const alap = calcTávSP(k, data, def, fegyverAlap ?? '');
  const jelleg = távjellegMátrixKulcs(def.sebzésjelleg);
  const sebzésEh = l.sebzésEh ?? clampEHSzint(sebzésElőnyK20ból(céK20, data.konstansok) + netElőnySzint(collectDobásInfo(ts, k, data).sebzésHatások));
  const páncélosztály = karakterPáncélosztály(c, c.session, data.sebzésjellegPáncélMátrix);
  const extrák = def.extrák?.map(id => ({ id }));
  const páncélDelta = jelleg ? páncélSpDelta(data.sebzésjellegPáncélMátrix, jelleg, páncélosztály, extrák, data.fegyverExtrák, extraKontextus).delta : 0;
  const dobás = sebzésDobás(sebzésEh, kocka);
  const sp = dobás.eredmény + alap.sp + páncélDelta + (l.sebzésKézi ?? 0);
  const átütés = def.Átütés ?? 0;
  const sfé = találatSFÉ(harcFejlécÉrtékek(data, c).hc.sfé_fizikai, átütés, extrák, data.fegyverExtrák, extraKontextus);
  const végsőSP = Math.max(0, sp - sfé);
  const seb = sebAlkalmaz(v, l.cél, végsőSP, sebTípus(jelleg), data, { véTalálat: true, elpusztíthatatlan: l.elpusztíthatatlan, bunyó: false });
  return {
    világ: seb.világ,
    eredmény: {
      kimenet: 'talált', sebzésEh, sebzésDobás: dobás, alapSP: alap.sp, spBónuszok: alap.bónuszok, páncélosztály,
      páncélDelta, sp, sfé, átütés, végsőSP, ...seb.eredmény, események: seb.események,
    },
  };
}

export function lövés(v: Világ, l: LövésLépés, data: GameData, kocka: Kocka): { világ: Világ; eredmény: Részlet } {
  párEllenőrzés(v, l.ki, l.cél, data);
  lőhetEllenőrzés(l.ki, harcos(v, l.ki).karakter, data);
  if (!(l.távolság > 0)) throw new SimHiba('távolság: pozitív (méter)');
  if (Math.abs(l.eh ?? 0) > EH_SZINT_MAX || Math.abs(l.sebzésEh ?? 0) > EH_SZINT_MAX) throw new SimHiba('eh / sebzésEh: -2..+2');
  const { tétel, kimaradt, világ: soron } = lövésSora(v, l.ki, data);
  const h = lövésHelyzet(v, l, data);
  const világ = újratöltésKönyvelés(soron, l.ki, h.k, h.def, data);

  const sz = data.tavharcSzorzok;
  const szorzók = szorzóÁllapot(sz, l.szorzók);
  const alap = { lövész: l.ki, cél: l.cél, sorTétel: tétel ?? null, kimaradt, fegyver: h.def.név, távolság: l.távolság, osztó: h.osztó, cella: h.cella, cé: h.cé };
  const kitérés = l.kitérés === undefined ? null : lövéskitérés(l.kitérés, harcos(v, l.cél).karakter, l.távolság, data, kocka);
  if (kitérés?.siker) return { világ, eredmény: { ...alap, kitérés, kimenet: 'kitért' } };
  if (kitérés) szorzók.célMozgásId = sz.célpont_mozgás.find(e => e.sikertelen_kitérés)?.id ?? szorzók.célMozgásId;

  const szorzóÖsszeg = calcSzorzóÖsszeg(sz, szorzók);
  const vé = szorzóÖsszeg * h.cella;
  const céInfo = collectCéDobásInfo(h.ts, h.k, data);
  const megjegyzések = céInfo.céMegjegyzések.map(m => `${m.forrás}: ${m.szöveg}`);
  const fej = { ...alap, szorzók, szorzóÖsszeg, vé, ...kitöltött({ kitérés, megjegyzések }) };

  /** One Célzó dobás + (hit) Sebzés. `páros`: Hátrány-1 on the CÉ roll (md/073 Páros, kétkezes hajítás). */
  const egyLövés = (vil: Világ): { világ: Világ; eredmény: Részlet } => {
    const céEh = l.eh ?? clampEHSzint(netElőnySzint(céInfo.céHatások) + (l.páros ? data.konstansok.távharc.páros_hajítás_eh : 0));
    const céDobás = céKocka(céEh, kocka);
    const célzóÉrték = h.cé + (l.kézi ?? 0) + céDobás.eredmény;
    const dobásRész = { céEh, céHatások: céInfo.céHatások.map(hatásSor), céDobás, célzóÉrték };
    if (célzóÉrték < vé) return { világ: vil, eredmény: { ...dobásRész, kimenet: 'nem_talált' } };
    const r = h.bénítóExtra ? pajzsbaAkad(vil, l.cél, h.bénítóExtra, data) : lövésTalálat(vil, h, céDobás.eredmény, kocka);
    return { világ: r.világ, eredmény: { ...dobásRész, ...r.eredmény } };
  };

  if (!l.páros) {
    const r = egyLövés(világ);
    return { világ: r.világ, eredmény: { ...fej, ...r.eredmény } };
  }
  // Páros, kétkezes hajítás (md/073): 2 Célzó dobás (both Hátrány-1), each hit wounds separately - 1 attack.
  if (h.def.kategória !== 'hajító') throw new SimHiba(`páros: csak hajítófegyverrel (${h.def.név}: ${h.def.kategória})`);
  const első = egyLövés(világ);
  const második = egyLövés(első.világ);
  const lövések = [első.eredmény, második.eredmény];
  const találat = lövések.filter(x => x.kimenet === 'talált').length;
  return { világ: második.világ, eredmény: { ...fej, páros: true, lövések, kimenet: `${találat} találat` } };
}

/** The ranged weapon's attacks per round, the active one by default (as the Távharc fül shows them: TavharcScreen → calcTámadásLabel). */
export function távTámadások(
  k: Karakter, data: GameData, def = getAktívTfDef(k, k.session, data, getAlkalmatlanInfo(k, data)),
): { szám: number; újratöltés: boolean } {
  if (!def) throw new SimHiba('nincs aktív távfegyver (session.aktív_távfegyver)');
  const bontás = calcCÉBontás(k, data, k.session, def, undefined, 0);
  if (bontás.isMágikus) return { szám: 1, újratöltés: false };
  return távTámadásokSzáma({
    harcmodorSzint: bontás.harcmodorSzint, gyorsaság: k.tulajdonságok.gyorsaság ?? 0, sebesség: bontás.sebesség,
    újratöltésEnyhítés: calcÚjratöltésEnyhítés(k.session, k, data), tár: def.tár,
  });
}

/** Archers vs targets (md/077 „Lövészek aránya"). The book leaves „jelentősen" / „sokkal" to the KM; here: under half / at least double. */
function lövészArány(lövész: number, célpont: number, arány: GameData['konstansok']['távharc']['területlövés']['arány']): number {
  if (lövész < célpont) return lövész * 2 < célpont ? arány.fele_alatt : arány.kevesebb;
  if (lövész === célpont) return 0;
  return lövész >= célpont * 2 ? arány.osztag : arány.több;
}

/** The archer's next ranged attack slot is used up (when there is an attack queue). */
function távTámadásFelhasznál(v: Világ, id: string): Világ {
  if (v.harc?.újratöltés?.[id] === v.kör - 1) throw new SimHiba(`${id} újratölt (nyílpuska, md/075): ebben a körben nem lő`);
  const sor = v.harc?.sor ?? [];
  if (!sor.length && !v.harc?.sorrend.length) return v;
  const i = sor.findIndex(t => t.ki === id && t.táv);
  if (i < 0) throw new SimHiba(`${id}: nincs távharci támadása ebben a körben (kezdeményezés \`távharc\`)`);
  return { ...v, harc: { ...v.harc!, sor: sor.filter((_, j) => j !== i) } };
}

/** One hit of the volley: k20 + the weapon's SP + páncél mátrix - SFÉ (Átütés), VÉ -3. */
function területTalálat(v: Világ, id: string, fegyver: TavfegyverAlap, elpusztíthatatlan: boolean | undefined, data: GameData, kocka: Kocka) {
  const c = harcos(v, id).karakter;
  const { sfé_fizikai, extraKontextus } = harcFejlécÉrtékek(data, c).hc;
  const jelleg = távjellegMátrixKulcs(fegyver.sebzésjelleg);
  const páncél = karakterPáncélosztály(c, c.session, data.sebzésjellegPáncélMátrix);
  const extrák = fegyver.extrák?.map(x => ({ id: x }));
  const páncélDelta = jelleg ? páncélSpDelta(data.sebzésjellegPáncélMátrix, jelleg, páncél, extrák, data.fegyverExtrák, extraKontextus).delta : 0;
  const dobás = sebzésDobás(0, kocka).eredmény;
  const sfé = aktuálisSFÉ(sfé_fizikai, fegyver.Átütés ?? 0);
  const végsőSP = Math.max(0, dobás + fegyver.SP + páncélDelta - sfé);
  const seb = sebAlkalmaz(v, id, végsőSP, sebTípus(jelleg), data, { véTalálat: true, elpusztíthatatlan, bunyó: false });
  return { világ: seb.világ, eredmény: { sebzésDobás: dobás, páncélDelta, sfé, végsőSP, ...seb.eredmény, események: seb.események } };
}

export function területlövés(v: Világ, l: TerületlövésLépés, data: GameData, kocka: Kocka) {
  if (!l.lövészek?.length || !l.célpontok?.length) throw new SimHiba('lövészek és célpontok: nem üres lista');
  if (!(l.távolság > 0)) throw new SimHiba('távolság: pozitív (méter)');
  const mindkettő = l.lövészek.filter(id => l.célpontok.includes(id));
  if (mindkettő.length) throw new SimHiba(`lövész nem lehet célpont is: ${mindkettő.join(', ')}`);
  // Lövészet without Sebesség = nyílpuska (not a fúvócső).
  const területFegyver = (f: TavfegyverAlap) => f.harcmodor === 'Íjászat' || (f.harcmodor === 'Lövészet' && f.Sebesség < 0);
  const fegyver = lookupTávfegyver(data.tavfegyverek, l.fegyver);
  if (!fegyver || !területFegyver(fegyver)) {
    throw new SimHiba(`fegyver: íj vagy nyílpuska (${data.tavfegyverek.filter(területFegyver).map(f => f.név).join(', ')})`);
  }
  let világ = v;
  const lövészKarakterek = l.lövészek.map(id => {
    const h = harcos(v, id);
    if (h.halott) throw new SimHiba(`${id} halott`);
    lőhetEllenőrzés(id, h.karakter, data);
    világ = újratöltésKönyvelés(távTámadásFelhasznál(világ, id), id, h.karakter, fegyver, data);
    return h.karakter;
  });
  const K = Math.floor(lövészKarakterek.reduce((s, k) => s + calcCÉBontás(k, data, k.session, fegyver, undefined, 0).harcmodorSzint, 0) / lövészKarakterek.length);
  const terület = data.konstansok.távharc.területlövés;
  const távolságRész = Math.floor(l.távolság / terület.távolság_osztó);
  const arány = lövészArány(l.lövészek.length, l.célpontok.length, terület.arány);
  const parancsnok = terület.parancsnok_perfok * Math.max(...lövészKarakterek.map(k => fortélyFok(k.fortélyok, 'vezető_íjászparancsnok')));
  const alap = távolságRész + arány - K - parancsnok;

  const célpontok = l.célpontok.map(id => {
    if (harcos(v, id).halott) throw new SimHiba(`${id} halott`);
    const pajzs = l.pajzs?.[id];
    if (pajzs !== undefined && !(pajzs in terület.pajzs)) throw new SimHiba(`pajzs.${id}: kicsi / közepes / nagy`);
    const dobás = céKocka(0, kocka).eredmény;
    const végeredmény = dobás + alap + (pajzs ? terület.pajzs[pajzs] : 0);
    const hiány = terület.nehézség - végeredmény;
    const találat = hiány > 0 ? Math.min(terület.max_találat, Math.ceil(hiány / terület.találat_lépcső)) : 0;
    // Every hit wounds separately.
    const sebek = tartomány(1, találat).map(() => {
      if (harcos(világ, id).halott) return { kimaradt: 'halott' };
      const r = területTalálat(világ, id, fegyver, l.elpusztíthatatlan, data, kocka);
      világ = r.világ;
      return r.eredmény;
    });
    return { id, ...kitöltött({ pajzs }), dobás, végeredmény, találat, sebek };
  });
  return { világ, eredmény: { lövészek: l.lövészek, fegyver: fegyver.név, K, távolság: l.távolság, távolságRész, arány, parancsnok, alap, sp: fegyver.SP, célpontok } };
}
