import type { GameData } from '../engine/data-loader';
import type { Karakter, Tulajdonsagok } from '../engine/types';
import type { DobásHatás } from '../engine/harc/combat-roll-info';
import { EH_SZINT_MAX, type Kocka } from '../engine/dice';
import { képzKulcs } from '../engine/azonosito';
import {
  képzettségPróbaKontextus, képzettségPróbaÁllapot, tulajdonságPróbaKontextus, tulajdonságPróbaÁllapot,
  próbaDobás, type PróbaDobásParam,
} from '../engine/proba/proba-allapot';
import { SimHiba } from './kocka';
import { táblaVálasztás } from './tabla-valasztas';
import { harcos, type Világ } from './vilag';

/** The two próba steps: input check + the engine's próba logic (the same functions the popups use). */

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

const KÖZÖS_KULCSOK = ['lépés', 'ki', 'nehézség', 'ellenpróba', 'összetett', 'eh', 'módosító', 'érzék', 'szituációs', 'dobások'];
export const PRÓBA_KULCSOK = {
  tulajdonságpróba: [...KÖZÖS_KULCSOK, 'tulajdonság', 'fortélyBónuszok'],
  képzettségpróba: [...KÖZÖS_KULCSOK, 'képzettség', 'tulajdonság', 'kiterjesztések', 'helyzetfüggő', 'helyettesítés', 'vállalás', 'fizikai'],
};

export function tulajdonságpróba(világ: Világ, l: TulajdonságpróbaLépés, data: GameData, kocka: Kocka) {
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

type KépzettségKontextus = NonNullable<ReturnType<typeof képzettségPróbaKontextus>>;

/** The applied extension fortélyok as indexes of the skill's own list. */
function kiterjesztésIndexek(l: KépzettségpróbaLépés, c: KépzettségKontextus): number[] {
  return (l.kiterjesztések ?? []).map(id => {
    const i = c.kiterjesztesek.findIndex(e => e.fortély === id);
    if (i < 0) throw new SimHiba(`"${id}" nem kiterjesztő fortélya ennek: "${l.képzettség}" (${c.kiterjesztesek.map(e => e.fortély).join(', ') || 'nincs'})`);
    return i;
  });
}

/** The substituting skill: taken, another one, and on the minimum level. */
function helyettesítésEllenőrzés(l: KépzettségpróbaLépés, k: Karakter, minSzint: number) {
  if (l.helyettesítés === undefined) return;
  const h = k.képzettségek.find(kp => képzKulcs(kp) === l.helyettesítés);
  if (!h || l.helyettesítés === l.képzettség || h.szint < minSzint) {
    throw new SimHiba(`helyettesítés: felvett, másik, legalább ${minSzint}. szintű képzettség kell`);
  }
}

export function képzettségpróba(világ: Világ, l: KépzettségpróbaLépés, data: GameData, kocka: Kocka) {
  const k = harcos(világ, l.ki).karakter;
  if (!(l.tulajdonság in k.tulajdonságok)) throw new SimHiba(`ismeretlen tulajdonság: "${l.tulajdonság}"`);
  const felvett = l.képzettség === '' ? undefined : k.képzettségek.find(kp => képzKulcs(kp) === l.képzettség);
  const c = képzettségPróbaKontextus(k, data, l.képzettség, felvett?.szint ?? 0, !felvett);
  if (!c) throw new SimHiba(`ismeretlen képzettség: "${l.képzettség}"`);
  const pk = data.konstansok.próba;

  const kiterjesztések = kiterjesztésIndexek(l, c);
  const helyzetfüggő = táblaVálasztás(c.módosítóTáblák, l.helyzetfüggő, { single: {}, multi: {} }, 'helyzetfüggő');
  helyettesítésEllenőrzés(l, k, pk.helyettesítés.min_szint);
  const v = közösVálasztás(l, data);
  const vállalás = l.vállalás ?? 0;
  const á = képzettségPróbaÁllapot(c, {
    ...v, tulajdonság: l.tulajdonság as keyof Tulajdonsagok, kiterjesztések, szitMods: helyzetfüggő.single, multiMods: helyzetfüggő.multi,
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
