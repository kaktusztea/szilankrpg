import { fegyverHivatkozásHiba, fegyverIdHiba } from '../engine/fegyver-id';
import type { GameData } from '../engine/data-loader';
import type { Karakter, Tulajdonsagok } from '../engine/types';
import { taktikaDef } from '../engine/lookup';
import { getExtraFokok } from '../engine/taktika/taktika-helpers';
import { taktikaTiltásOka, véTúllép } from '../engine/taktika/taktika-megkotes';
import type { DobásHatás } from '../engine/harc/combat-roll-info';
import { EH_SZINT_MAX, type Kocka } from '../engine/dice';
import { képzKulcs } from '../engine/azonosito';
import {
  képzettségPróbaKontextus, képzettségPróbaÁllapot, tulajdonságPróbaKontextus, tulajdonságPróbaÁllapot,
  próbaDobás, type PróbaDobásParam,
} from '../engine/proba/proba-allapot';
import { SimHiba, lépésKocka, type NaplóDobás } from './kocka';
import { autoStátuszCélok, autoStátuszok, harcos, mezőÍr, type Világ } from './vilag';
import { SZITUÁCIÓ_KULCSOK, ellenpróba, szituáció, type EllenpróbaLépés, type PróbaEredmény, type PróbaLépés, type SzituációLépés } from './szituacio';
import { MANŐVER_KULCSOK, manőver, manőverFázis, manőverMegszakít, type ManőverFázisLépés, type ManőverLépés, type ManőverMegszakítLépés } from './manover';
import { TÁVHARC_KULCSOK, lövés, területlövés, type LövésLépés, type TerületlövésLépés } from './tavharc';
import { függőManőverHiba, HARC_KULCSOK, győzelmi, haldoklásPróba, harcképtelen, kezdeményezés, kihúzás, körEleje, passz, rohamLejár, sebLépés, stabilizál, támadás, type HarcLépés } from './harc';

/**
 * Lépések (one action of the tester) and their resolution: (világ, lépés, kocka) → új világ + napló-bejegyzés.
 * The rules come from the engine (the same functions the popups use); here: input check + wiring + journal.
 */

/** Choices shared by both próbák. Omitted field = the popup's default. */
interface PróbaLépésKözös {
  /** Who rolls (harcos id). */
  ki: string;
  /** Target number; -1 = hidden (only the total); omit with `ellenpróba`. */
  nehézség?: number;
  ellenpróba?: boolean;
  /** Összetett próba: number of secondary rolls (0 = off). */
  összetett?: number;
  /** Hand-set Előny/Hátrány level (-2..+2); omitted = from the sources. */
  eh?: number;
  /** Dobásmódosító added to the roll (KM's call, or a szituáció's named modifiers). */
  módosító?: number;
  /** Sense for an alkategóriás státusz: omitted = automatic, null = none. */
  érzék?: string | null;
  /** Toggled-on situational státusz rows (the `szituációs[].kulcs` of the result). */
  szituációs?: string[];
  /** Forced die values in roll order (what-if / replay); the rest is rolled. */
  dobások?: number[];
}

export interface TulajdonságpróbaLépés extends PróbaLépésKözös {
  lépés: 'tulajdonságpróba';
  tulajdonság: string;
  /** Toggled-on fortély bonuses (indexes in the result's `fortélyBónuszok`). */
  fortélyBónuszok?: number[];
}

export interface KépzettségpróbaLépés extends PróbaLépésKözös {
  lépés: 'képzettségpróba';
  /** Skill key ("lexikum", "harcmodor/kardvívás"); not taken → untrained roll; '' = general untrained roll. */
  képzettség: string;
  tulajdonság: string;
  /** Extension fortély ids to apply. */
  kiterjesztések?: string[];
  /** Situational modifier tables: kategória → row index (single) or row indexes (multi). */
  helyzetfüggő?: Record<string, number | number[]>;
  /** Substituting (taken) skill key. */
  helyettesítés?: string;
  vállalás?: number;
  /** General untrained roll: fizikai (no +3) or szellemi. */
  fizikai?: boolean;
}

/** Set a karakter field (path under the karakter, e.g. "session.aktív_státuszok", "tulajdonságok.erő"). */
/** `kombóSzabad`: session.aktív_taktikák without the kombó / fok / VÉ check (what-if combo search, sim/kombo.ts). */
export interface BeállítLépés { lépés: 'beállít'; ki: string; mező: string; érték: unknown; kombóSzabad?: boolean }

export interface KörVégeLépés { lépés: 'kör_vége' }

export type Lépés = TulajdonságpróbaLépés | KépzettségpróbaLépés | SzituációLépés | EllenpróbaLépés | ManőverLépés | ManőverFázisLépés | ManőverMegszakítLépés | LövésLépés | TerületlövésLépés | BeállítLépés | KörVégeLépés | HarcLépés;

export interface Változás {
  harcos?: string;
  mező: string;
  előtte: unknown;
  utána: unknown;
  /** Why, when not the step itself (e.g. "auto: fizikai" - an automatic státusz source). */
  ok?: string;
}

export interface NaplóBejegyzés {
  n: number;
  kör: number;
  lépés: Lépés;
  dobások: NaplóDobás[];
  eredmény: unknown;
  változás: Változás[];
}

const KÖZÖS_KULCSOK = ['lépés', 'ki', 'nehézség', 'ellenpróba', 'összetett', 'eh', 'módosító', 'érzék', 'szituációs', 'dobások'];
/** Allowed keys per step type: a typo in a tester's step must fail loudly, not be ignored. */
const KULCSOK: Record<Lépés['lépés'], string[]> = {
  tulajdonságpróba: [...KÖZÖS_KULCSOK, 'tulajdonság', 'fortélyBónuszok'],
  képzettségpróba: [...KÖZÖS_KULCSOK, 'képzettség', 'tulajdonság', 'kiterjesztések', 'helyzetfüggő', 'helyettesítés', 'vállalás', 'fizikai'],
  beállít: ['lépés', 'ki', 'mező', 'érték', 'kombóSzabad'],
  kör_vége: ['lépés'],
  ...SZITUÁCIÓ_KULCSOK,
  ...MANŐVER_KULCSOK,
  ...TÁVHARC_KULCSOK,
  ...HARC_KULCSOK,
};

/**
 * Execute step number `n` (0-based). Pure: the input világ is not mutated.
 * `kényszer`: forced die values (replay); default = the step's own `dobások`.
 */
export function végrehajt(
  világ: Világ, lépés: Lépés, n: number, data: GameData, kényszer?: number[],
): { világ: Világ; bejegyzés: NaplóBejegyzés } {
  kulcsEllenőrzés(lépés);
  const { dobások: sajátKényszer, ...naplóLépés } = lépés as Lépés & { dobások?: number[] };
  const { kocka, dobások } = lépésKocka(világ.seed, n, kényszer ?? sajátKényszer);
  let új = világ;
  let eredmény: unknown = null;
  let változás: Változás[] = [];
  // Sub-próbák of a szituáció / ellenpróba: the same key check and logic as a plain próba step.
  const futtatPróba = (p: PróbaLépés): PróbaEredmény => {
    kulcsEllenőrzés(p as unknown as Lépés);
    return (p.lépés === 'tulajdonságpróba'
      ? tulajdonságpróba(világ, p as unknown as TulajdonságpróbaLépés, data, kocka)
      : képzettségpróba(világ, p as unknown as KépzettségpróbaLépés, data, kocka)) as PróbaEredmény;
  };
  switch (lépés.lépés) {
    case 'tulajdonságpróba': eredmény = tulajdonságpróba(világ, lépés, data, kocka); break;
    case 'képzettségpróba': eredmény = képzettségpróba(világ, lépés, data, kocka); break;
    case 'szituáció': eredmény = szituáció(lépés, data, futtatPróba); break;
    case 'ellenpróba': eredmény = ellenpróba(lépés, futtatPróba); break;
    case 'beállít': ({ világ: új, változás } = beállít(világ, lépés, data)); break;
    case 'manőver': ({ világ: új, eredmény } = manőver(világ, lépés, data)); break;
    case 'manőver_fázis': ({ világ: új, eredmény } = manőverFázis(világ, lépés, data, kocka)); break;
    case 'lövés': ({ világ: új, eredmény } = lövés(világ, lépés, data, kocka)); break;
    case 'területlövés': ({ világ: új, eredmény } = területlövés(világ, lépés, data, kocka)); break;
    case 'manőver_megszakít': ({ világ: új, eredmény } = manőverMegszakít(világ, data)); break;
    case 'kör_vége':
      függőManőverHiba(világ);
      // Attacks not taken are lost (md/063_01: one Akció per round); the losses stay for the next kör_eleje.
      eredmény = világ.harc?.sor.length ? { kimaradtTámadások: világ.harc.sor } : null;
      új = rohamLejár({ ...világ, kör: világ.kör + 1, ...(világ.harc ? { harc: { ...világ.harc, sor: [] } } : {}) }, data);
      változás = [{ mező: 'kör', előtte: világ.kör, utána: új.kör }];
      break;
    case 'kör_eleje': ({ világ: új, eredmény } = körEleje(világ, data)); break;
    case 'kezdeményezés': ({ világ: új, eredmény } = kezdeményezés(világ, lépés, data, kocka)); break;
    case 'támadás': ({ világ: új, eredmény } = támadás(világ, lépés, data, kocka)); break;
    case 'seb': ({ világ: új, eredmény } = sebLépés(világ, lépés, data, kocka)); break;
    case 'passz': ({ világ: új, eredmény } = passz(világ, lépés, data)); break;
    case 'kihúzás': ({ világ: új, eredmény } = kihúzás(világ, lépés, data)); break;
    case 'győzelmi_szabály': ({ világ: új, eredmény } = győzelmi(világ, lépés, data)); break;
    case 'haldoklás_próba': ({ világ: új, eredmény } = haldoklásPróba(világ, lépés, data, kocka)); break;
    case 'stabilizál': ({ világ: új, eredmény } = stabilizál(világ, lépés, data)); break;
  }
  if (lépés.lépés in HARC_KULCSOK || lépés.lépés in MANŐVER_KULCSOK || lépés.lépés in TÁVHARC_KULCSOK) változás = különbség(világ, új);
  else if (lépés.lépés === 'kör_vége') változás = [...változás, ...különbség(világ, új)];
  ({ világ: új, változás } = autoStátuszLépés(világ, új, változás, data));
  return { világ: új, bejegyzés: { n, kör: világ.kör, lépés: naplóLépés as Lépés, dobások, eredmény, változás } };
}

/** A typo in a tester's step must fail loudly, not be ignored. */
function kulcsEllenőrzés(lépés: Lépés) {
  const engedett = KULCSOK[lépés?.lépés];
  if (!engedett) throw new SimHiba(`ismeretlen lépés: "${(lépés as { lépés?: unknown } | null)?.lépés}" (${Object.keys(KULCSOK).join(', ')})`);
  const idegen = Object.keys(lépés).filter(k => !engedett.includes(k));
  if (idegen.length) throw new SimHiba(`${lépés.lépés}: ismeretlen mező: ${idegen.join(', ')} (lehet: ${engedett.join(', ')})`);
}

/** Changed session fields and halott / stabilizált flags of every harcos (combat steps touch several). */
function különbség(régi: Világ, új: Világ): Változás[] {
  const ki: Változás[] = [];
  for (const h of új.harcosok) {
    const r = régi.harcosok.find(x => x.id === h.id);
    if (!r || r === h) continue;
    for (const k of new Set([...Object.keys(r.karakter.session), ...Object.keys(h.karakter.session)])) {
      const a = (r.karakter.session as unknown as Record<string, unknown>)[k];
      const b = (h.karakter.session as unknown as Record<string, unknown>)[k];
      if (JSON.stringify(a) !== JSON.stringify(b)) ki.push({ harcos: h.id, mező: `session.${k}`, előtte: a, utána: b });
    }
    for (const k of ['halott', 'stabilizált'] as const) if (!!r[k] !== !!h[k]) ki.push({ harcos: h.id, mező: k, előtte: !!r[k], utána: !!h[k] });
  }
  return ki;
}

/** After a step: the automatic státuszok of every changed harcos whose source level moved (the app's hooks). */
function autoStátuszLépés(régi: Világ, új: Világ, változás: Változás[], data: GameData): { világ: Világ; változás: Változás[] } {
  const auto: Változás[] = [];
  const harcosok = új.harcosok.map(h => {
    const előző = régi.harcosok.find(x => x.id === h.id);
    if (!előző || előző.karakter === h.karakter) return h;
    const r = autoStátuszok(h.karakter, data, autoStátuszCélok(előző.karakter, data));
    if (!r.források.length) return h;
    auto.push({ harcos: h.id, mező: 'session.aktív_státuszok', előtte: h.karakter.session.aktív_státuszok,
      utána: r.karakter.session.aktív_státuszok, ok: `auto: ${r.források.join(', ')}` });
    return { ...h, karakter: r.karakter };
  });
  return auto.length ? { világ: { ...új, harcosok }, változás: [...változás, ...auto] } : { világ: új, változás };
}

// ---------------------------------------------------------------- próbák

function tulajdonságpróba(világ: Világ, l: TulajdonságpróbaLépés, data: GameData, kocka: Kocka) {
  const k = harcos(világ, l.ki).karakter;
  if (!(l.tulajdonság in k.tulajdonságok)) throw new SimHiba(`ismeretlen tulajdonság: "${l.tulajdonság}"`);
  const c = tulajdonságPróbaKontextus(k, data, l.tulajdonság);
  const bónuszBe = c.fortélyBónuszok.map(() => false);
  for (const i of l.fortélyBónuszok ?? []) {
    if (!(i in bónuszBe)) throw new SimHiba(`fortélyBónuszok: nincs ${i}. sor (${c.fortélyBónuszok.length} van)`);
    bónuszBe[i] = true;
  }
  const v = közösVálasztás(l, data);
  const á = tulajdonságPróbaÁllapot(c, { ...v, bónuszBe, módosító: l.módosító });
  szituációsEllenőrzés(l, á.státuszEH.szituációs);
  érzékEllenőrzés(l, á.érzékek.opciók);
  const p = data.konstansok.próba.tulajdonság;
  return {
    próba: 'tulajdonság', tulajdonság: l.tulajdonság,
    fortélyBónuszok: c.fortélyBónuszok,
    ...kimenet(á, v.ellenpróba, {
      bázis: á.bázis, ehSzint: á.ehSzint, kocka: p.kocka, célszám: v.nehézség, csakÖsszeg: v.ellenpróba || á.ismeretlen,
      összetettDb: v.összetettDb, másodlagosLevonás: p.másodlagos_levonás, kiemeltKülönbség: p.kiemelt_különbség,
      vállalás: 0, vállalásKocka: 0,
    }, kocka),
  };
}

function képzettségpróba(világ: Világ, l: KépzettségpróbaLépés, data: GameData, kocka: Kocka) {
  const k = harcos(világ, l.ki).karakter;
  if (!(l.tulajdonság in k.tulajdonságok)) throw new SimHiba(`ismeretlen tulajdonság: "${l.tulajdonság}"`);
  const felvett = l.képzettség === '' ? undefined : k.képzettségek.find(kp => képzKulcs(kp) === l.képzettség);
  const c = képzettségPróbaKontextus(k, data, l.képzettség, felvett?.szint ?? 0, !felvett);
  if (!c) throw new SimHiba(`ismeretlen képzettség: "${l.képzettség}"`);
  const pk = data.konstansok.próba;

  const kiterjesztések = (l.kiterjesztések ?? []).map(id => {
    const i = c.kiterjesztesek.findIndex(e => e.fortély === id);
    if (i < 0) throw new SimHiba(`"${id}" nem kiterjesztő fortélya ennek: "${l.képzettség}" (${c.kiterjesztesek.map(e => e.fortély).join(', ') || 'nincs'})`);
    return i;
  });
  const szitMods: Record<string, number> = {};
  const multiMods: Record<string, boolean[]> = {};
  for (const [kat, sel] of Object.entries(l.helyzetfüggő ?? {})) {
    const t = c.módosítóTáblák.find(x => x.kategória === kat);
    if (!t) throw new SimHiba(`ismeretlen helyzetfüggő kategória: "${kat}" (${c.módosítóTáblák.map(x => x.kategória).join(', ') || 'nincs'})`);
    const sorok = typeof sel === 'number' ? [sel] : sel;
    if (sorok.some(i => !(i in t.sorok))) throw new SimHiba(`${kat}: sorindex 0..${t.sorok.length - 1}`);
    if (t.mód === 'multi') multiMods[kat] = t.sorok.map((_, i) => sorok.includes(i));
    else if (typeof sel === 'number') szitMods[kat] = sel;
    else throw new SimHiba(`${kat}: egyválasztós tábla, egy sorindex kell`);
  }
  if (l.helyettesítés !== undefined) {
    const h = k.képzettségek.find(kp => képzKulcs(kp) === l.helyettesítés);
    if (!h || l.helyettesítés === l.képzettség || h.szint < pk.helyettesítés.min_szint) {
      throw new SimHiba(`helyettesítés: felvett, másik, legalább ${pk.helyettesítés.min_szint}. szintű képzettség kell`);
    }
  }
  const v = közösVálasztás(l, data);
  const vállalás = l.vállalás ?? 0;
  const á = képzettségPróbaÁllapot(c, {
    ...v, tulajdonság: l.tulajdonság as keyof Tulajdonsagok, kiterjesztések, szitMods, multiMods,
    helyettesítés: l.helyettesítés ?? null, vállalás, fizikaiKépzetlen: l.fizikai ?? false, módosító: l.módosító,
  });
  if (vállalás < 0 || vállalás > á.maxVállalás || (vállalás > 0 && v.összetettDb > 0)) {
    throw new SimHiba(`vállalás: 0..${á.maxVállalás}, összetett próbával nem`);
  }
  szituációsEllenőrzés(l, á.státuszEH.szituációs);
  érzékEllenőrzés(l, á.érzékek.opciók);
  return {
    próba: 'képzettség', képzettség: l.képzettség, tulajdonság: l.tulajdonság, szint: c.szint, képzetlen: c.képzetlen,
    effSzint: á.effSzint, kiterjesztésMód: á.kit.mod, helyzetfüggő: á.szitModÖsszeg, képzetlenBüntetés: á.képzetlenBüntetés,
    módosítóTáblák: c.módosítóTáblák.map(t => ({ kategória: t.kategória, mód: t.mód ?? 'single', sorok: t.sorok })),
    kiterjesztőFortélyok: c.kiterjesztesek.map(e => e.fortély),
    ...kimenet(á, v.ellenpróba, {
      bázis: á.bázis, ehSzint: á.ehSzint, kocka: pk.képzettség.kocka, célszám: á.effNehézség, csakÖsszeg: v.ellenpróba || á.ismeretlen,
      összetettDb: v.összetettDb, másodlagosLevonás: pk.képzettség.másodlagos_levonás, kiemeltKülönbség: pk.képzettség.kiemelt_különbség,
      vállalás, vállalásKocka: pk.vállalás.kocka,
    }, kocka),
  };
}

/** The choices both próbák share, checked. */
function közösVálasztás(l: PróbaLépésKözös, data: GameData) {
  const ellenpróba = l.ellenpróba ?? false;
  const nehézség = l.nehézség ?? null;
  if (ellenpróba === (nehézség !== null)) throw new SimHiba('pontosan egy kell: nehézség (célszám, -1 = rejtett) vagy ellenpróba: true');
  const összetettDb = l.összetett ?? 0;
  const max = data.konstansok.próba.összetett_max_másodlagos;
  if (összetettDb < 0 || összetettDb > max || (összetettDb > 0 && ellenpróba)) throw new SimHiba(`összetett: 0..${max}, ellenpróbával nem`);
  if (l.eh !== undefined && Math.abs(l.eh) > EH_SZINT_MAX) throw new SimHiba(`eh: -${EH_SZINT_MAX}..+${EH_SZINT_MAX}`);
  return {
    nehézség, ellenpróba, összetettDb, ehKézi: l.eh ?? null,
    érzék: l.érzék === undefined ? null : l.érzék ?? undefined,
    szitBe: new Set(l.szituációs ?? []),
  };
}

function szituációsEllenőrzés(l: PróbaLépésKözös, lista: { kulcs: string }[]) {
  const ismert = new Set(lista.map(x => x.kulcs));
  for (const x of l.szituációs ?? []) if (!ismert.has(x)) throw new SimHiba(`ismeretlen szituációs sor: "${x}"`);
}

function érzékEllenőrzés(l: PróbaLépésKözös, opciók: string[]) {
  if (typeof l.érzék === 'string' && !opciók.includes(l.érzék)) throw new SimHiba(`érzék: ${opciók.join(' / ') || 'nincs választható'}`);
}

function hatásSzöveg(h: DobásHatás): string {
  return h.operátor === 'szöveges' ? h.forrás : `${h.forrás}: ${h.operátor === 'hátrány' ? '-' : '+'}${h.érték}`;
}

/** Outcome as the popup shows it: banned → automatic failure; impossible / sure → no roll; else roll. */
function kimenet(
  á: { tiltásOk: string | null; lehetetlen: boolean; biztosSiker: boolean; ehForrásSzint: number; ehForrások: DobásHatás[]; érzék: string | undefined; érzékek: { opciók: string[] }; státuszEH: { szituációs: unknown[] } },
  ellenpróba: boolean, d: PróbaDobásParam, kocka: Kocka,
) {
  const közös = {
    bázis: d.bázis, célszám: d.csakÖsszeg ? null : d.célszám, ellenpróba, ehSzint: d.ehSzint, ehForrásSzint: á.ehForrásSzint,
    ehForrások: á.ehForrások.map(hatásSzöveg), érzék: á.érzék ?? null, érzékOpciók: á.érzékek.opciók, szituációs: á.státuszEH.szituációs,
  };
  if (á.tiltásOk) return { ...közös, kimenet: 'tiltott', siker: false, felirat: á.tiltásOk };
  if (á.lehetetlen) return { ...közös, kimenet: 'lehetetlen', siker: false, felirat: 'Lehetetlen' };
  if (á.biztosSiker) return { ...közös, kimenet: 'biztos_siker', siker: true, felirat: 'Biztos siker' };
  return { ...közös, kimenet: 'dobás', ...próbaDobás(d, kocka) };
}

// ---------------------------------------------------------------- állapot

/** The taktikák must be a legal pick, as in the webapp picker: megkötések, kombó, available fok, VÉ ceiling. */
export function taktikaHiba(karakter: Karakter, ellenfélSzám: number, data: GameData): string | null {
  const lista = karakter.session.aktív_taktikák;
  for (let i = 0; i < lista.length; i++) {
    const t = lista[i];
    const előtte = lista.slice(0, i);
    const ok = taktikaTiltásOka(t.név, { ...karakter.session, aktív_taktikák: előtte }, karakter, data);
    if (ok) return `${t.név}: ${ok}`;
    const def = taktikaDef(data, t.név)!;
    if (def.fokozatos) {
      const fokok = getExtraFokok(def, karakter, data).map(f => f.fok);
      if (t.fok == null || !fokok.includes(t.fok)) return `${t.név}: fok ${t.fok ?? 'hiányzik'}, elérhető: ${fokok.join(' / ')}`;
    }
    // Informative in the webapp (needs the scene): "Több ellenféllel való harc esetén" not allowed (Kiváró).
    if (ellenfélSzám > 1 && def.megkötések?.some(m => m.típus === 'többes_harc' && m.mód === 'tiltott')) return `${t.név}: több ellenfél (${ellenfélSzám}) ellen nem választható`;
    if (véTúllép(előtte, t.név, t.fok, data)) return `${t.név}: VÉ-eltolás ±${data.konstansok.taktika_vé_eltolás_limit} fölé menne`;
  }
  return null;
}

function beállít(világ: Világ, l: BeállítLépés, data: GameData): { világ: Világ; változás: Változás[] } {
  const karakter = structuredClone(harcos(világ, l.ki).karakter);
  let előtte: unknown;
  try { előtte = mezőÍr(karakter, l.mező, l.érték); } catch (e) { throw new SimHiba(`beállít: ${(e as Error).message}`); }
  // Weapon ids: a new list needs ids and must keep the weapon in hand; a hand can only refer to an existing weapon.
  const [gyökér, almező] = l.mező.split('.');
  const fegyverHiba = gyökér === 'fegyverek' ? fegyverIdHiba(karakter) ?? fegyverHivatkozásHiba(karakter, 'aktív_fegyver')
    : gyökér === 'távfegyverek' ? fegyverIdHiba(karakter) ?? fegyverHivatkozásHiba(karakter, 'aktív_távfegyver')
    : almező === 'aktív_fegyver' || almező === 'aktív_fegyver_bal' || almező === 'aktív_távfegyver' ? fegyverHivatkozásHiba(karakter, almező) : null;
  if (fegyverHiba) throw new SimHiba(`beállít: ${fegyverHiba}`);
  if (l.mező === 'session.aktív_taktikák' && !l.kombóSzabad) {
    const én = harcos(világ, l.ki);
    const ellenfélSzám = világ.harcosok.filter(h => h.oldal !== én.oldal && !harcképtelen(h, data)).length;
    const hiba = taktikaHiba(karakter, ellenfélSzám, data);
    if (hiba) throw new SimHiba(`beállít: ${hiba}`);
  }
  // Setting the taktikák is a new declaration: per_küzdelem limits count them again (sim/harc.ts taktikaKorlát).
  let harc = világ.harc;
  if (l.mező === 'session.aktív_taktikák' && harc?.küzdelemFüggő?.[l.ki]) {
    const { [l.ki]: _, ...függő } = harc.küzdelemFüggő;
    harc = { ...harc, küzdelemFüggő: függő };
  }
  return {
    világ: { ...világ, ...(harc ? { harc } : {}), harcosok: világ.harcosok.map(x => (x.id === l.ki ? { ...x, karakter } : x)) },
    változás: [{ harcos: l.ki, mező: l.mező, előtte, utána: l.érték }],
  };
}

/** Run steps from a világ; returns the end state and the journal. Stops at the first bad step (SimHiba). */
export function futtat(világ: Világ, lépések: Lépés[], data: GameData, kezdőN = 0): { világ: Világ; napló: NaplóBejegyzés[] } {
  const napló: NaplóBejegyzés[] = [];
  lépések.forEach((l, i) => {
    try {
      const r = végrehajt(világ, l, kezdőN + i, data);
      világ = r.világ;
      napló.push(r.bejegyzés);
    } catch (e) {
      if (e instanceof SimHiba) throw new SimHiba(`${kezdőN + i}. lépés: ${e.message}`);
      throw e;
    }
  });
  return { világ, napló };
}

/** Replay a journal (dice forced from it): every entry whose result / changes differ. */
export function visszajátszik(kezdő: Világ, napló: NaplóBejegyzés[], data: GameData): { n: number; várt: NaplóBejegyzés; kapott: NaplóBejegyzés | string }[] {
  const eltérések: { n: number; várt: NaplóBejegyzés; kapott: NaplóBejegyzés | string }[] = [];
  let világ = kezdő;
  for (const b of napló) {
    try {
      const r = végrehajt(világ, b.lépés, b.n, data, b.dobások.map(d => d.érték));
      világ = r.világ;
      if (JSON.stringify(r.bejegyzés) !== JSON.stringify(b)) eltérések.push({ n: b.n, várt: b, kapott: r.bejegyzés });
    } catch (e) {
      eltérések.push({ n: b.n, várt: b, kapott: String(e) });
      break;
    }
  }
  return eltérések;
}
