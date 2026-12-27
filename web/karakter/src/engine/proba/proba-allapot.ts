import type { Karakter, Kepzettseg, Tulajdonsagok } from '../types';
import type { GameData, KepzettsegDef, KiterjesztesEntry } from '../data-loader';
import type { EsemenyEntry, ModositoTabla, PróbaEnyhítés, PróbaKonstansok, StatuszEntry } from '../data-types';
import type { DobásHatás } from '../harc/combat-roll-info';
import { clampEHSzint, rollDie, rollElőnyHátrányDie, type Kocka, type ProbaDobás } from '../dice';
import { képzettségSzint, findDef } from '../azonosito';
import { felszerelésHátrány, felszerelésMax, felszerelésTerhelés, fizikaiTulajdonság } from '../felszereles';
import { fortélyBónuszokKépzettségenként, fortélyBónuszokTulajdonságonként, próbaEnyhítésekKépzettségenként } from './proba-forrasok';
import { calcStátuszPróbaEH, calcStátuszTulajdonságPróbaEH, próbaÉrzékek, szituációsSzint } from '../statusz-proba';
import { buildFortélyFokok, calcMultiKiterjesztésMod, calcSzitModÖsszeg, calcEffSzint, effektívFortélyFokok } from './kepzettseg-proba-calc';
import {
  probaLehetetlen, probaBiztosSiker, képzetlenCélszám, státuszEHForrások, felszerelésEHForrás,
  összetettCélszámok, összetettEredmény, eredményFelirat, type ÖsszetettEredmény,
} from './proba-common';

/**
 * Tulajdonság- és Képzettségpróba állapota a választásokból (§37) - a próba-popupok és a headless sim
 * (`sim/`) KÖZÖS számítása. A popup csak a választásokat tartja (useState) és ezt rendereli.
 */

/** Képzettségpróba: what the character + data give (the popup's props, no UI). */
export interface KépzettségPróbaKontextus {
  /** Hivatkozási kulcs ("lexikum", "harcmodor/kardvívás"); '' = általános képzetlen próba. */
  képzettségKulcs: string;
  képzettségCsoport: string;
  szint: number;
  tulajdonságok: Tulajdonsagok;
  kiterjesztesek: KiterjesztesEntry[];
  fortélyFokok: Record<string, number>;
  negáltKulcsok: ReadonlySet<string>;
  képzettségek: Kepzettseg[];
  aktívStátuszok: string[];
  statuszDefs: StatuszEntry[];
  esemenyek: EsemenyEntry[];
  módosítóTáblák: ModositoTabla[];
  próbaEnyhítések: PróbaEnyhítés[];
  felszEH: number;
  felszNemHarcol: boolean;
  próba: PróbaKonstansok;
  /** Képzetlen próba (szint 0, nem felvett képzettség). */
  képzetlen: boolean;
  /** Általános képzetlen próba: a `fizikaiKépzetlen` választás dönti a +3-at. */
  képzetlenFizikaiToggle: boolean;
}

/** Képzettségpróba: the player's / GM's choices (the popup's state). */
export interface KépzettségPróbaVálasztás {
  tulajdonság: keyof Tulajdonsagok | null;
  /** null = not chosen, -1 = hidden (only the GM knows it). */
  nehézség: number | null;
  ellenpróba: boolean;
  /** Indexes into `kiterjesztesek`. */
  kiterjesztések: number[];
  /** Single tables: kategória → chosen row index. */
  szitMods: Record<string, number>;
  /** Multi tables: kategória → row on/off. */
  multiMods: Record<string, boolean[]>;
  /** Substituting skill key, or null. */
  helyettesítés: string | null;
  vállalás: number;
  összetettDb: number;
  /** Hand-set Előny/Hátrány level; null = from the sources. */
  ehKézi: number | null;
  /** null = automatic (the first affected sense), undefined = none, string = that sense. */
  érzék: string | null | undefined;
  /** Toggled-on situational státusz rows (`SzituációsEH.kulcs`). */
  szitBe: ReadonlySet<string>;
  fizikaiKépzetlen: boolean;
  /** Extra dobásmódosító (headless sim: KM / szituáció); the popups have none. */
  módosító?: number;
}

/** What the státusz / felszerelés Előny-Hátrány of both próba kinds needs from the context and the choices. */
type EHKontextus = Pick<TulajdonságPróbaKontextus, 'aktívStátuszok' | 'statuszDefs' | 'esemenyek' | 'felszEH'>;
type EHVálasztás = Pick<TulajdonságPróbaVálasztás, 'ehKézi' | 'érzék' | 'szitBe'>;

/** The sense used and the Előny / Hátrány level: the sources' sum, unless set by hand. */
function próbaEH(c: EHKontextus, v: EHVálasztás, próba: { képzettség?: { kulcs: string; csoport: string }; tulajdonság?: string }) {
  const { képzettség, tulajdonság } = próba;
  const érzékek = próbaÉrzékek(c.aktívStátuszok, c.statuszDefs, c.esemenyek, képzettség?.kulcs ?? null, képzettség?.csoport ?? '', tulajdonság);
  const érzék = v.érzék === null ? érzékek.érintett[0] : v.érzék;
  const státuszEH = képzettség
    ? calcStátuszPróbaEH(c.aktívStátuszok, c.statuszDefs, c.esemenyek, képzettség.kulcs, képzettség.csoport, érzék, tulajdonság)
    : calcStátuszTulajdonságPróbaEH(c.aktívStátuszok, c.statuszDefs, c.esemenyek, tulajdonság ?? '', érzék);
  const ehForrásSzint = clampEHSzint(státuszEH.szint + szituációsSzint(státuszEH.szituációs, v.szitBe) + c.felszEH);
  return { érzékek, érzék, státuszEH, ehForrásSzint, ehSzint: v.ehKézi ?? ehForrásSzint };
}

const FELSZERELÉS_KUDARC = 'Automatikus kudarc (felszerelés túlterhelés)';

/** Why the Képzettségpróba cannot be rolled; precedence = the popup's message order. */
function képzettségTiltásOk(státuszEH: ReturnType<typeof calcStátuszPróbaEH>, felszNemHarcol: boolean, erősKiterjesztésHiány: boolean): string | null {
  if (státuszEH.tiltott) return státuszEH.források[0] || 'Automatikus kudarc';
  if (felszNemHarcol) return FELSZERELÉS_KUDARC;
  return erősKiterjesztésHiány ? 'Nem dobhatsz' : null;
}

/** md/010_03_06: below -2 Felszerelés, or a státusz `letilt` → automatic failure, no roll. */
function tulajdonságTiltásOk(státuszTiltott: boolean, felszNemHarcol: boolean): string | null {
  if (felszNemHarcol) return FELSZERELÉS_KUDARC;
  return státuszTiltott ? 'Automatikus kudarc (státusz)' : null;
}

/** What happens with the próba: refused, decided without a roll, or rolled. */
export function próbaKimenet(á: { tiltásOk: string | null; lehetetlen: boolean; biztosSiker: boolean }): 'tiltott' | 'lehetetlen' | 'biztos_siker' | 'dobás' {
  if (á.tiltásOk) return 'tiltott';
  if (á.lehetetlen) return 'lehetetlen';
  return á.biztosSiker ? 'biztos_siker' : 'dobás';
}

/** The roll-independent state of a Képzettségpróba. */
export function képzettségPróbaÁllapot(c: KépzettségPróbaKontextus, v: KépzettségPróbaVálasztás) {
  const p = c.próba.képzettség;
  const szitModÖsszeg = calcSzitModÖsszeg(c.módosítóTáblák, v.szitMods, v.multiMods, c.próbaEnyhítések);
  // Manually negated extensions count as REAL: effective fok map for this skill.
  const effFortélyFokok = effektívFortélyFokok(c.fortélyFokok, c.képzettségKulcs, c.kiterjesztesek, c.negáltKulcsok);
  // Extension fortély → static modifier on the base (md/030_08_01: -3 / +0 / +2 / +4; Erős missing → not rollable).
  const kit = calcMultiKiterjesztésMod(v.kiterjesztések.map(i => c.kiterjesztesek[i]), effFortélyFokok,
    { hiány: p.kiterjesztés_hiány ?? 0, fokbónusz: p.kiterjesztés_fokbónusz ?? 0 });
  // Státuszok: the fizikai / szellemi / érzék próba-kategória depends on the chosen Tulajdonság (md/010_11).
  const eh = próbaEH(c, v, { képzettség: { kulcs: c.képzettségKulcs, csoport: c.képzettségCsoport }, tulajdonság: v.tulajdonság ?? undefined });
  const { státuszEH } = eh;
  const tiltásOk = képzettségTiltásOk(státuszEH, c.felszNemHarcol, kit.tiltott);
  const ehForrások: DobásHatás[] = [...státuszEHForrások(státuszEH.források), ...felszerelésEHForrás(c.felszEH)];

  const ismeretlen = v.nehézség === -1;
  // Képzetlen: +büntetés on the target number, but not for a fizikai skill (§030_06_01).
  const fizikaiKépzettség = c.képzetlenFizikaiToggle ? v.fizikaiKépzetlen : c.képzettségCsoport === 'fizikai';
  const képzetlenBüntetés = c.képzetlen && !fizikaiKépzettség ? (p.képzetlen_büntetés ?? 0) : 0;
  const effNehézség = képzetlenCélszám(v.nehézség, c.képzetlen, fizikaiKépzettség, p.képzetlen_büntetés ?? 0);
  const kész = v.tulajdonság !== null && (v.ellenpróba || v.nehézség !== null);
  const tulÉrték = v.tulajdonság !== null ? c.tulajdonságok[v.tulajdonság] : 0;
  const helyettesítőSzint = v.helyettesítés ? képzettségSzint(c.képzettségek, v.helyettesítés) : null;
  const effSzint = calcEffSzint(c.szint, helyettesítőSzint, v.vállalás, szitModÖsszeg, c.próba.helyettesítés);
  const bázis = tulÉrték + effSzint + kit.mod + (v.módosító ?? 0);
  const vanCélszám = !v.ellenpróba && !ismeretlen && v.nehézség !== null;
  const lehetetlen = kész && vanCélszám && probaLehetetlen(bázis, p.kocka, effNehézség ?? 0);
  const biztosSiker = kész && vanCélszám && !lehetetlen && probaBiztosSiker(bázis, effNehézség ?? 0);

  return {
    ...eh, szitModÖsszeg, effFortélyFokok, kit, tiltásOk, ehForrások,
    ismeretlen, képzetlenBüntetés, effNehézség, kész, effSzint, bázis, vanCélszám, lehetetlen, biztosSiker,
    /** Max Vállalás: the constant, but at most the skill level. */
    maxVállalás: Math.min(c.próba.vállalás.max, c.szint),
  };
}

/** Tulajdonságpróba: what the character + data give. */
export interface TulajdonságPróbaKontextus {
  tulajdonságNév: string;
  érték: number;
  felszEH: number;
  felszNemHarcol: boolean;
  /** Fortély situational bonuses (toggleable, off by default). */
  fortélyBónuszok: { érték: number; leírás: string }[];
  aktívStátuszok: string[];
  statuszDefs: StatuszEntry[];
  esemenyek: EsemenyEntry[];
  próba: PróbaKonstansok;
}

/** Tulajdonságpróba: the choices. */
export interface TulajdonságPróbaVálasztás {
  bónuszBe: boolean[];
  nehézség: number | null;
  ellenpróba: boolean;
  összetettDb: number;
  ehKézi: number | null;
  érzék: string | null | undefined;
  szitBe: ReadonlySet<string>;
  /** Extra dobásmódosító (headless sim: KM / szituáció); the popups have none. */
  módosító?: number;
}

/** The roll-independent state of a Tulajdonságpróba (§37.1). */
export function tulajdonságPróbaÁllapot(c: TulajdonságPróbaKontextus, v: TulajdonságPróbaVálasztás) {
  const p = c.próba.tulajdonság;
  const bónusz = c.fortélyBónuszok.reduce((s, b, i) => s + (v.bónuszBe[i] ? b.érték : 0), 0);
  const bázis = c.érték + bónusz + (v.módosító ?? 0);
  const eh = próbaEH(c, v, { tulajdonság: c.tulajdonságNév });
  const { státuszEH } = eh;
  const ehForrások: DobásHatás[] = [...(c.felszNemHarcol ? [] : felszerelésEHForrás(c.felszEH)), ...státuszEHForrások(státuszEH.források)];
  const tiltásOk = tulajdonságTiltásOk(státuszEH.tiltott, c.felszNemHarcol);
  const ismeretlen = v.nehézség === -1;
  const kész = v.ellenpróba || v.nehézség !== null;
  const vanCélszám = !v.ellenpróba && !ismeretlen && v.nehézség !== null;
  const lehetetlen = vanCélszám && probaLehetetlen(bázis, p.kocka, v.nehézség!);
  const biztosSiker = vanCélszám && !lehetetlen && probaBiztosSiker(bázis, v.nehézség!);
  return { ...eh, bónusz, bázis, ehForrások, tiltásOk, ismeretlen, kész, vanCélszám, lehetetlen, biztosSiker };
}

/** A skill's situational modifier tables: its own (yaml `helyzetfüggő_módosítók`) + the fortély bonuses as one multi table. */
function próbaMódosítóTáblák(def: KepzettsegDef, fortélyBónuszok: { érték: number; leírás: string }[] | undefined): ModositoTabla[] {
  return [...(def.helyzetfüggő_módosítók || []),
    ...(fortélyBónuszok?.length ? [{ kategória: 'Fortélyok', mód: 'multi' as const, sorok: fortélyBónuszok }] : [])];
}

/**
 * Képzettségpróba context from a karakter (Próba-hub, headless sim). `kulcs` = skill key; '' = the general
 * untrained roll (no skill; the `fizikaiKépzetlen` choice decides the +3). null: unknown skill key.
 */
export function képzettségPróbaKontextus(
  karakter: Karakter, data: GameData, kulcs: string, szint: number, képzetlen: boolean,
): KépzettségPróbaKontextus | null {
  const általános = kulcs === '';
  const def = általános ? undefined : findDef(kulcs, data.kepzettsegDefs);
  if (!általános && !def) return null;
  const fizikai = def?.csoport === 'fizikai';
  const felsz = felszerelésHátrány(felszerelésTerhelés(karakter, data), felszerelésMax(karakter, data), data);
  return {
    képzettségKulcs: kulcs,
    képzettségCsoport: def?.csoport ?? '',
    szint: általános ? 0 : szint,
    tulajdonságok: karakter.tulajdonságok,
    kiterjesztesek: def ? data.kiterjesztesek[kulcs] || [] : [],
    fortélyFokok: buildFortélyFokok(karakter.fortélyok),
    negáltKulcsok: new Set(karakter.kiterjesztés_negálva),
    képzettségek: karakter.képzettségek,
    aktívStátuszok: karakter.session.aktív_státuszok,
    statuszDefs: data.statuszok,
    esemenyek: data.esemenyek,
    módosítóTáblák: def ? próbaMódosítóTáblák(def, fortélyBónuszokKépzettségenként(karakter, data)[kulcs]) : [],
    próbaEnyhítések: def ? próbaEnyhítésekKépzettségenként(karakter.fortélyok, data)[kulcs] ?? [] : [],
    felszEH: fizikai ? felsz.ehSzint : 0,
    felszNemHarcol: fizikai ? felsz.nemHarcol : false,
    próba: data.konstansok.próba,
    képzetlen: általános || képzetlen,
    képzetlenFizikaiToggle: általános,
  };
}

/** Tulajdonságpróba context from a karakter (Próba-hub, headless sim). */
export function tulajdonságPróbaKontextus(karakter: Karakter, data: GameData, név: string): TulajdonságPróbaKontextus {
  const fizikai = fizikaiTulajdonság(név, data);
  const felsz = felszerelésHátrány(felszerelésTerhelés(karakter, data), felszerelésMax(karakter, data), data);
  return {
    tulajdonságNév: név,
    érték: karakter.tulajdonságok[név as keyof Tulajdonsagok],
    felszEH: fizikai ? felsz.ehSzint : 0,
    felszNemHarcol: fizikai ? felsz.nemHarcol : false,
    fortélyBónuszok: fortélyBónuszokTulajdonságonként(karakter, data)[név] ?? [],
    aktívStátuszok: karakter.session.aktív_státuszok,
    statuszDefs: data.statuszok,
    esemenyek: data.esemenyek,
    próba: data.konstansok.próba,
  };
}

/** What a resolved roll needs (from either állapot). */
export interface PróbaDobásParam {
  bázis: number;
  ehSzint: number;
  kocka: number;
  /** Effective target number; null / -1 = none shown. */
  célszám: number | null;
  /** Ellenpróba / hidden target: only the total counts. */
  csakÖsszeg: boolean;
  összetettDb: number;
  másodlagosLevonás: number;
  kiemeltKülönbség: number;
  /** Vállalás level (0 = none) + its die. */
  vállalás: number;
  vállalásKocka: number;
}

export interface PróbaEredmény {
  dobás: ProbaDobás;
  /** bázis + the die. */
  összeg: number;
  /** null when there is no target number (ellenpróba / hidden). */
  siker: boolean | null;
  felirat: string | null;
  összetett: ÖsszetettEredmény | null;
  vállalás: { k6: number; kritikusHiba: boolean } | null;
}

/** The próba dice: the main die, then the összetett secondaries (one source for the popup and `próbaDobás`). */
export const próbaKockák = (ehSzint: number, oldalak: number, összetettDb: number, kocka: Kocka = rollDie): ProbaDobás[] =>
  Array.from({ length: összetettDb + 1 }, () => rollElőnyHátrányDie(ehSzint, oldalak, kocka));

/** The Vállalás die (md/030): rolled after the próba dice; at most the vállalás value is a Kritikus hiba. */
export const vállalásDobás = (oldalak: number, kocka: Kocka = rollDie): number => kocka(oldalak);

/** Roll and evaluate a próba - the popup's dice order: main die (+ összetett secondaries), then the Vállalás k6. */
export function próbaDobás(d: PróbaDobásParam, kocka: Kocka = rollDie): PróbaEredmény {
  const összetettAktív = d.összetettDb > 0 && d.célszám !== null;
  const dobások = próbaKockák(d.ehSzint, d.kocka, összetettAktív ? d.összetettDb : 0, kocka);
  const összetett = összetettAktív ? összetettEredmény(d.bázis, dobások, összetettCélszámok(d.célszám!, d.összetettDb, d.másodlagosLevonás)) : null;
  const összeg = d.bázis + dobások[0].eredmény;
  const vanCél = !d.csakÖsszeg && d.célszám !== null;
  const k6 = d.vállalás > 0 ? vállalásDobás(d.vállalásKocka, kocka) : null;
  let siker: boolean | null = null;
  if (összetett && !d.csakÖsszeg) siker = összetett.összSiker;
  else if (!összetett && vanCél) siker = összeg >= d.célszám!;
  return {
    dobás: dobások[0],
    összeg,
    siker,
    felirat: összetett || !vanCél ? null : eredményFelirat(összeg, d.célszám!, d.kiemeltKülönbség),
    összetett,
    vállalás: k6 === null ? null : { k6, kritikusHiba: k6 <= d.vállalás },
  };
}
