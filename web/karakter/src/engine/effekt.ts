/**
 * Egységes effekt-modell - gyűjtő + kiértékelő (engine_spec §42, 3. fázis).
 *
 * A gyűjtő az aktív forrásokból (fortély + alapeset, taktika) EGY effekt-listát állít elő a közös
 * alakban ({cél, alcél?, mód, érték}); a feltételeket a gyűjtés során értékeli ki (a lista csak aktív
 * effekteket tartalmaz). A kiértékelő a §42.3 precedenciát a meglévő `alkalmazEffektek` motorral adja.
 *
 * A `calcFortelyMods` / `calcTaktikaMods` vékony burkolók e modul fölött (2026-10-16, 4b-1); regressziós háló:
 * `effekt.regresszio.test.ts` (a régi kézi implementációval rögzített snapshot).
 * A fegyverenként kiértékelt hatások (tiltás-keret §42.4, fegyver_override): `fegyver-effekt.ts`.
 */
import { képzKulcs } from './azonosito';
import type { Fortely, Karakter, Session } from './types';
import type { FortelyFokSummary, FortelySummary, GameData } from './data-loader';
import { evaluateAlapesetek } from './alapeset';
import { alkalmazEffektek } from './extrak-effekt';
import { interpolateFokDef, fortélyToggleAktív } from './utils';
import { clampEHSzint } from './dice';
import { fortélyDef, helyzetDef, státuszDef, taktikaDef } from './lookup';
import { parseStátusz, státuszCímke, alkategóriaKitölt } from './statusz';
import type { HarciHelyzetEntry, StatuszHatas, TaktikaEntry } from './data-types';

type EffektForrásTípus = 'fortély' | 'alapeset' | 'taktika' | 'helyzet' | 'státusz';

export interface Effekt {
  cél: string;
  alcél?: string;
  mód: string;
  érték?: number;
  /** `scaled` + fegyverfüggő forrás (pl. "erőbónusz"): az arány itt marad, a fegyver-szabály szoroz vele (§8, §16). */
  arányForrás?: string;
  arány?: number;
  /** A forrás-sor szöveges kontextusa (pl. „Fájdalomtűrés próba kínzás esetén") - szituációs megjelenítéshez. */
  megjegyzés?: string;
  /** Státusz-sor: helyzetfüggő, nem automatikus (a próba popupban kapcsolható). */
  szituációs?: boolean;
  /** Státusz-sor: a Hatás-sablon kitöltött neve (pl. „Harcképtelenség"), feliratokhoz (§22.4). */
  hatásNév?: string;
  /** `letilt manőver`: the exceptions (manőver ids). */
  kivéve?: string[];
  forrás: {
    típus: EffektForrásTípus; név: string;
    /** fortély-forrásnál a fortély-id, státusz-forrásnál a státusz-id */ id?: string;
    /** státusz-forrásnál a fok alcíme (pl. „Zavart") - feliratokhoz */ alcím?: string;
    /** fortély-forrásnál a többszörös példány eleme (pl. fegyver) */ elem?: string;
    /** fokozatos taktika választott foka */ fok?: number;
  };
}

/**
 * Az aktív státuszok által letiltott fortélyok (md/081 „Fortély hatás letiltása: X"; státusz-hatás
 * `{mód: letilt, cél: fortély, alcél: fortély:<id>}`): fortély-id → a letiltó státusz neve (pl. „Fizikai (3) Elcsigázottság").
 */
export function státuszLetiltottFortélyok(session: Pick<Session, 'aktív_státuszok'>, data: Pick<GameData, 'statuszok'>): Map<string, string> {
  const ki = new Map<string, string>();
  if (!session.aktív_státuszok?.length || !data.statuszok) return ki;   // részleges (teszt-)adat: nincs státusz
  for (const e of gyűjtStátuszEffektek(session, data)) {
    if (e.mód === 'letilt' && e.cél === 'fortély' && e.alcél?.startsWith('fortély:')) ki.set(e.alcél.slice('fortély:'.length), `${e.forrás.név} ${e.forrás.alcím ?? ''}`.trim());
  }
  return ki;
}

/** Valamelyik aktív státusz csak Egyfegyveres fogást enged (md/081 „Csak egyfegyveres fogás", `letilt fegyverfogás`; pl. Kéz (1)). */
export function státuszCsakEgyfegyveres(session: Pick<Session, 'aktív_státuszok'>, data: Pick<GameData, 'statuszok'>): boolean {
  if (!session.aktív_státuszok?.length || !data.statuszok) return false;
  return gyűjtStátuszEffektek(session, data).some(e => e.mód === 'letilt' && e.cél === 'fegyverfogás');
}

interface FelvettFortély { felvett: Fortely; def: FortelySummary; módosítók: NonNullable<FortelyFokSummary['módosítók']> }

/** The karakter's fortélyok with the módosítók of the taken fok; the ones a státusz bans are left out (md/081). */
function élőFortélyok(k: Karakter, session: Session, data: GameData, letiltott = státuszLetiltottFortélyok(session, data)): FelvettFortély[] {
  const ki: FelvettFortély[] = [];
  for (const felvett of k.fortélyok) {
    if (letiltott.has(felvett.id)) continue;
    const def = fortélyDef(data, felvett.id);
    const módosítók = def?.fokok.find(f => f.fok === felvett.fok)?.módosítók;
    if (def && módosítók) ki.push({ felvett, def, módosítók });
  }
  return ki;
}

/** The mode and value of a fortély módosító; `scaled` from a képzettség is resolved here (floored), from the weapon later. */
function módosítóÉrték(mod: FelvettFortély['módosítók'][number], k: Karakter): Pick<Effekt, 'mód' | 'érték' | 'arányForrás' | 'arány'> {
  if (mod.mód !== 'scaled' || !mod.forrás) return { mód: mod.mód, érték: mod.érték };
  if (mod.forrás === 'erőbónusz') return { mód: 'scaled', arányForrás: 'erőbónusz', arány: mod.arány };
  const szint = k.képzettségek.find(kp => képzKulcs(kp) === mod.forrás)?.szint ?? 0;
  return { mód: 'scaled', érték: Math.floor(szint * mod.arány) };
}

/** Fortély-módosítók + alapesetek (fok 0) aktív effektjei. Státusz által letiltott fortély kimarad (md/081). */
export function gyűjtFortélyEffektek(
  k: Karakter, session: Session, data: GameData,
  aktívFeltételek: Set<string>,
  feltételTeljesül: (feltétel: unknown) => boolean,
): Effekt[] {
  const letiltott = státuszLetiltottFortélyok(session, data);
  const ki: Effekt[] = [];
  for (const { felvett, def, módosítók } of élőFortélyok(k, session, data, letiltott)) {
    const forrás = { típus: 'fortély' as const, név: def.név, id: def.id, ...(felvett.elem ? { elem: felvett.elem } : {}) };
    // Session-toggle fortély (pl. Harci akrobatika): a TÉ/VÉ hatás csak bekapcsolt állapotban él.
    const kikapcsolva = !!def.session_toggle && !fortélyToggleAktív(session, felvett.id);
    for (const mod of módosítók) {
      if (!feltételTeljesül(mod.feltétel)) continue;
      if (kikapcsolva && (mod.cél === 'TÉ' || mod.cél === 'VÉ')) continue;
      ki.push({
        cél: mod.cél, ...(mod.alcél ? { alcél: mod.alcél } : {}), ...(mod.megjegyzés ? { megjegyzés: mod.megjegyzés } : {}),
        forrás, ...módosítóÉrték(mod, k),
      });
    }
  }
  const letiltottNevek = new Set([...letiltott.keys()].map(id => fortélyDef(data, id)?.név));
  for (const ae of evaluateAlapesetek(data.fortelySummaries, k, session, aktívFeltételek)) {
    if (letiltottNevek.has(ae.fortély_név)) continue;
    for (const mod of ae.módosítók) {
      if (!mod.mód) continue; // a séma szerint kötelező; típusban opcionális
      ki.push({ cél: mod.cél, mód: mod.mód, érték: mod.érték, forrás: { típus: 'alapeset', név: ae.fortély_név } });
    }
  }
  return ki;
}

/**
 * Taktika módosítók a fortély switches off (`letilt`, e.g. Taktikafókusz: Visszafogott), as `"<taktika feltétel_kulcs>|<cél>"`
 * keys ("taktika:visszafogott|TÉ"). Number-independent: the taktika's contribution to that cél is dropped entirely.
 */
function taktikaLetiltások(k: Karakter, session: Session, data: GameData): Set<string> {
  const letiltva = new Set<string>();
  for (const { módosítók } of élőFortélyok(k, session, data)) {
    for (const mod of módosítók) {
      if (mod.mód === 'letilt' && typeof mod.feltétel === 'string' && mod.feltétel.startsWith('taktika:')) letiltva.add(`${mod.feltétel}|${mod.cél}`);
    }
  }
  return letiltva;
}

const TAKTIKA_CÉLOK = ['KÉ', 'TÉ', 'VÉ', 'SP'] as const;

/** The taktika's numbers: of the chosen fok (interpolated past the table), or its fixed ones. */
function taktikaMódosítók(def: TaktikaEntry, fok: number | undefined): Partial<Record<string, number>> | undefined {
  if (def.fokozatos && def.fokok && fok != null) {
    return interpolateFokDef(def.fokok, fok, !!def.fortély_bővítés || !!def.skálázható) as Partial<Record<string, number>> | undefined;
  }
  return def.módosítók;
}

/** The taktika's structured hatások: its own ones and the chosen fok's. */
function taktikaHatások(def: TaktikaEntry, fok: number): StatuszHatas[] {
  const fokHatások = def.fokozatos ? def.fokok?.find(f => f.fok === fok)?.hatások ?? [] : [];
  return [...(def.hatások ?? []), ...fokHatások];
}

/**
 * Aktív taktikák effektjei, taktikánként (forrás-bontással): a numerikus `módosítók` (fokozatosnál a fok-interpoláció)
 * + a strukturált `hatások[]` (a taktika szintjén és fokozatosnál a választott fokén; teljesült feltétellel).
 * A fortély `letilt` (pl. Taktikafókusz: Visszafogott) a taktika adott célú hozzájárulását ejti. Forrás-specifikus
 * korlát (§42.7, B döntés): a taktikák VÉ-összege a `taktika_vé_eltolás_limit` közé szorul - túllépésnél egy
 * „Taktika VÉ-plafon" korrekciós `flat` sor kerül a végére (így az összeg a plafon, a bontás megmarad).
 */
export function gyűjtTaktikaEffektek(
  session: Session, data: GameData, k: Karakter | undefined,
  feltételTeljesül: (feltétel: unknown) => boolean,
): Effekt[] {
  const letiltva = k ? taktikaLetiltások(k, session, data) : new Set<string>();
  const ki: Effekt[] = [];
  let véÖsszeg = 0;
  for (const aktív of session.aktív_taktikák) {
    const def = taktikaDef(data, aktív.név);
    if (!def) continue;
    const fok = aktív.fok ?? 1;
    const forrás = { típus: 'taktika' as const, név: aktív.név, ...(def.fokozatos ? { fok } : {}) };
    const számok = taktikaMódosítók(def, aktív.fok);
    for (const cél of TAKTIKA_CÉLOK) {
      const érték = számok?.[cél];
      if (!érték || letiltva.has(`${def.feltétel_kulcs}|${cél}`)) continue;
      ki.push({ cél, mód: 'flat', érték, forrás });
      if (cél === 'VÉ') véÖsszeg += érték;
    }
    for (const h of taktikaHatások(def, fok)) {
      if (h.feltétel && !feltételTeljesül(h.feltétel)) continue;
      ki.push({ cél: h.cél, mód: h.mód, érték: h.érték, ...(h.megjegyzés ? { megjegyzés: h.megjegyzés } : {}), ...(h.kivéve ? { kivéve: h.kivéve } : {}), forrás });
    }
  }
  const limit = data.konstansok.taktika_vé_eltolás_limit;
  const vágott = Math.max(-limit, Math.min(limit, véÖsszeg));
  if (vágott !== véÖsszeg) ki.push({ cél: 'VÉ', mód: 'flat', érték: vágott - véÖsszeg, forrás: { típus: 'taktika', név: 'Taktika VÉ-plafon' } });
  return ki;
}

/** Az aktív harci helyzetek, a másik aktív helyzet által nullázottak nélkül (`nullázza_helyzetek`: Vakharc → Láthatatlan, md/065_03_01). */
export function hatóHelyzetek(session: Pick<Session, 'aktív_helyzetek'>, data: GameData): HarciHelyzetEntry[] {
  const defek = session.aktív_helyzetek.map(név => helyzetDef(data, név)).filter(d => d !== undefined);
  const nullázott = new Set(defek.flatMap(d => d.nullázza_helyzetek ?? []));
  return defek.filter(d => !nullázott.has(d.id));
}

/**
 * Az aktív harci helyzetek `hatások[]`-a közös alakban (saját oldali hatások: pl. Takarásban VÉ +5, Meglepetés vé_csökkentés +2).
 * Feltételes hatás (`tiltás:<id>`: a kézben lévő fegyverre él-e) csak kiértékelővel: nélküle kimarad.
 */
export function gyűjtHelyzetEffektek(session: Session, data: GameData, feltételTeljesül: (feltétel: unknown) => boolean = f => !f): Effekt[] {
  const ki: Effekt[] = [];
  for (const def of hatóHelyzetek(session, data)) {
    const név = def.név;
    for (const h of def.hatások ?? []) {
      if (h.feltétel && !feltételTeljesül(h.feltétel)) continue;
      ki.push({ cél: h.cél, ...(h.alcél ? { alcél: h.alcél } : {}), mód: h.mód, érték: h.érték,
        ...(h.megjegyzés ? { megjegyzés: h.megjegyzés } : {}), ...(h.kivéve ? { kivéve: h.kivéve } : {}), forrás: { típus: 'helyzet', név } });
    }
  }
  return ki;
}

/** Egy saját oldali harci helyzet hatás `letilt <cél>`-t ad-e (Hátulról támadás, Közrefogás, ...). */
export function helyzetLetilt(s: Session, data: GameData, cél: string): boolean {
  return gyűjtHelyzetEffektek(s, data).some(e => e.mód === 'letilt' && e.cél === cél);
}

/**
 * Az aktív státuszok (`"<id> (fok)"` / `"<id>: <alkategória> (fok)"`, engine/statusz.ts) adott fokának `hatások[]`-a
 * közös alakban. Alkategóriás státusznál a hatás-sor `{alkategória}` helyőrzője (alcél, megjegyzés) a felvett
 * alkategóriát kapja (pl. Érzékvesztés: Látás → `alcél: érzék:Látás`; Átkozott Képzettség: lexikum → `képzettség:lexikum`).
 * A forrás neve a megjelenítési címke („Érzékvesztés: Látás (2)").
 */
export function gyűjtStátuszEffektek(
  session: Pick<Session, 'aktív_státuszok'>, data: Pick<GameData, 'statuszok'>,
): Effekt[] {
  const ki: Effekt[] = [];
  for (const st of session.aktív_státuszok) {
    const p = parseStátusz(st);
    if (!p) continue;
    const def = státuszDef(data, p.id);
    const fokDef = def?.fokok.find(f => f.fok === p.fok);
    if (!fokDef) continue;
    const név = státuszCímke(def, p);
    for (const h of fokDef.hatások) {
      const alcél = alkategóriaKitölt(h.alcél, p.alkategória);
      const megjegyzés = alkategóriaKitölt(h.megjegyzés, p.alkategória);
      ki.push({ cél: h.cél, ...(alcél ? { alcél } : {}), mód: h.mód, érték: h.érték, ...(megjegyzés ? { megjegyzés } : {}),
        ...(h.szituációs ? { szituációs: true } : {}), ...(h.hatás_név ? { hatásNév: h.hatás_név } : {}), forrás: { típus: 'státusz', név, id: p.id, alcím: fokDef.alcím } });
    }
  }
  return ki;
}

/**
 * A karakter fortélyainak próba-bónuszai (`flat`, a megadott próba-célra, illeszkedő alcéllal) SZITUÁCIÓS
 * módosító-sorokként: a bónuszok a szabálykönyv szerint helyzethez kötöttek (pl. Fakír: kínzás), ezért a próba
 * popupban kapcsolhatók, nem automatikusak (2026-10-16). Felirat: „Fortély (fok): megjegyzés".
 */
export function fortélyPróbaBónuszok(
  k: Karakter, data: GameData, célok: string[], alcélIllik: (alcél: string) => boolean,
): { érték: number; leírás: string }[] {
  return gyűjtFortélyEffektek(k, k.session, data, new Set(), f => !f)
    .filter(e => e.forrás.típus === 'fortély' && e.mód === 'flat' && célok.includes(e.cél) && !!e.alcél && alcélIllik(e.alcél)
      && typeof e.érték === 'number')
    .map(e => {
      const fok = k.fortélyok.find(f => f.id === e.forrás.id)?.fok;
      return { érték: e.érték!, leírás: `${e.forrás.név} (${fok}): ${e.megjegyzés ?? ''}`.replace(/: $/, '') };
    });
}

/** Egy cél additív (`flat`) effektjei forrás-bontással - a popupok bontás-sorához. */
export function flatBontás(effektek: Effekt[], cél: string): { forrás: string; érték: number }[] {
  return effektek
    .filter(e => e.cél === cél && !e.alcél && e.mód === 'flat' && typeof e.érték === 'number' && e.érték !== 0)
    .map(e => ({ forrás: e.forrás.név, érték: e.érték! }));
}

/** Egy cél (+ opcionális alcél, pontos egyezés) értéke a §42.3 precedenciával. Nem-numerikus effekt kimarad. */
export function értékCélra(effektek: Effekt[], cél: string, bázis = 0, alcél?: string): number {
  const hatások = effektek
    .filter(e => e.cél === cél && (e.alcél ?? '') === (alcél ?? '') && typeof e.érték === 'number')
    .map(e => ({ cél: e.cél, mód: e.mód, érték: e.érték }));
  return alkalmazEffektek(bázis, hatások);
}

/**
 * Kocka-dimenzió (§42.3 5. lépés): az előny / hátrány / enyhít hatások előjeles összege, clamp [-2, +2]
 * (előny +, hátrány −, enyhít +). A `szöveges` és a többi mód nem számít.
 */
export function kockaSzint(hatások: { mód: string; érték?: number }[]): number {
  return clampEHSzint(hatások.reduce((s, h) => (KOCKA_SZINT_MÓDOK.has(h.mód) ? s + (h.érték ?? 0) : s), 0));
}
const KOCKA_SZINT_MÓDOK = new Set(['előny', 'hátrány', 'enyhít']);

/** Fegyverfüggő `scaled` arányok összege (pl. SP + "erőbónusz": a fegyver Erőlimitje szerint szorzódik). */
export function arányÖsszeg(effektek: Effekt[], cél: string, arányForrás: string): number {
  return effektek.reduce((s, e) => (e.cél === cél && e.arányForrás === arányForrás ? s + (e.arány ?? 0) : s), 0);
}
