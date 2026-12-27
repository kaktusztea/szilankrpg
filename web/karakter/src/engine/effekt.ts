/**
 * Egységes effekt-modell - gyűjtő + kiértékelő (engine_spec §42, 3. fázis).
 *
 * A gyűjtő az aktív forrásokból (fortély + alapeset, taktika) EGY effekt-listát állít elő a közös
 * alakban ({cél, alcél?, mód, érték}); a feltételeket a gyűjtés során értékeli ki (a lista csak aktív
 * effekteket tartalmaz). A kiértékelő a §42.3 precedenciát a meglévő `alkalmazEffektek` motorral adja.
 *
 * A `calcFortelyMods` / `calcTaktikaMods` vékony burkolók e modul fölött (2026-10-16, 4b-1); regressziós háló:
 * `effekt.regresszio.test.ts` (a régi kézi implementációval rögzített snapshot).
 * A fájl végén: a tiltás-keret (§42.4) és a fegyver_override soronkénti kiértékelése (2. szelet).
 */
import { balFegyver, jobbFegyver, PAJZS_ID } from './fegyver-id';
import { képzKulcs } from './azonosito';
import type { Karakter, Session } from './types';
import type { GameData, ExtraHatás } from './data-loader';
import { evaluateAlapesetek } from './alapeset';
import { alkalmazEffektek } from './extrak-effekt';
import { createFeltételEvaluator } from './feltetel-eval';
import { interpolateFokDef, buildPajzsFegyverNév, fortélyToggleAktív } from './utils';
import { extraFeltételTeljesül } from './extrak-info-calc';
import { buildAktívFeltételek } from './feltetelek';
import { clampEHSzint } from './dice';
import { lookupFegyver, fortélyDef, helyzetDef, státuszDef, taktikaDef } from './lookup';
import { parseStátusz, státuszCímke, alkategóriaKitölt } from './statusz';
import type { FegyverAlap, FegyverExtraDef, HarciHelyzetEntry } from './data-types';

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

/** Fortély-módosítók + alapesetek (fok 0) aktív effektjei. Státusz által letiltott fortély kimarad (md/081). */
export function gyűjtFortélyEffektek(
  k: Karakter, session: Session, data: GameData,
  aktívFeltételek: Set<string>,
  feltételTeljesül: (feltétel: unknown) => boolean,
): Effekt[] {
  const ki: Effekt[] = [];
  const letiltott = státuszLetiltottFortélyok(session, data);
  for (const kf of k.fortélyok) {
    if (letiltott.has(kf.id)) continue;
    const def = fortélyDef(data, kf.id);
    const fokDef = def?.fokok.find(fd => fd.fok === kf.fok);
    if (!def || !fokDef?.módosítók) continue;
    const forrás = { típus: 'fortély' as const, név: def.név, id: def.id, ...(kf.elem ? { elem: kf.elem } : {}) };
    for (const mod of fokDef.módosítók) {
      if (!feltételTeljesül(mod.feltétel)) continue;
      // Session-toggle fortély (pl. Harci akrobatika): a TÉ/VÉ hatás csak bekapcsolt állapotban él.
      if (def.session_toggle && (mod.cél === 'TÉ' || mod.cél === 'VÉ')
        && !fortélyToggleAktív(session, kf.id)) continue;
      const alap = { cél: mod.cél, ...(mod.alcél ? { alcél: mod.alcél } : {}), ...(mod.megjegyzés ? { megjegyzés: mod.megjegyzés } : {}), forrás };
      if (mod.mód === 'scaled' && mod.forrás === 'erőbónusz') {
        ki.push({ ...alap, mód: 'scaled', arányForrás: 'erőbónusz', arány: mod.arány });
      } else if (mod.mód === 'scaled' && mod.forrás) {
        // Képzettség-forrás: a gyűjtéskor feloldva (FLOOR), additív értékként megy tovább.
        const szint = k.képzettségek.find(kp => képzKulcs(kp) === mod.forrás)?.szint ?? 0;
        ki.push({ ...alap, mód: 'scaled', érték: Math.floor(szint * mod.arány) });
      } else {
        ki.push({ ...alap, mód: mod.mód, érték: mod.érték });
      }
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
 * Collect "letilt" fortély modifiers that neutralize a specific taktika modifier.
 * Returns a Set of `"${taktika_feltétel_kulcs}|${cél}"` keys (e.g. "taktika:visszafogott|TÉ").
 * Number-independent: the taktika's contribution to that cél is dropped entirely.
 */
function collectTaktikaLetiltások(k: Karakter, session: Session, data: GameData): Set<string> {
  const letiltva = new Set<string>();
  const státuszLetiltott = státuszLetiltottFortélyok(session, data);   // a letiltott fortély letiltása sem él
  for (const kf of k.fortélyok) {
    if (státuszLetiltott.has(kf.id)) continue;
    const def = fortélyDef(data, kf.id);
    if (!def) continue;
    const fokDef = def.fokok.find(fd => fd.fok === kf.fok);
    if (!fokDef?.módosítók) continue;
    for (const mod of fokDef.módosítók) {
      if (mod.mód === 'letilt' && typeof mod.feltétel === 'string' && mod.feltétel.startsWith('taktika:')) {
        letiltva.add(`${mod.feltétel}|${mod.cél}`);
      }
    }
  }
  return letiltva;
}

const TAKTIKA_CÉLOK = ['KÉ', 'TÉ', 'VÉ', 'SP'] as const;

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
  const letiltva = k ? collectTaktikaLetiltások(k, session, data) : new Set<string>();
  const ki: Effekt[] = [];
  let véÖsszeg = 0;
  for (const at of session.aktív_taktikák) {
    const def = taktikaDef(data, at.név);
    if (!def) continue;
    const forrás = { típus: 'taktika' as const, név: at.név, ...(def.fokozatos ? { fok: at.fok ?? 1 } : {}) };
    let mods: Partial<Record<string, number>> | undefined;
    if (def.fokozatos && def.fokok && at.fok != null) {
      mods = interpolateFokDef(def.fokok, at.fok, !!def.fortély_bővítés || !!def.skálázható) as typeof mods;
    } else if (def.módosítók) {
      mods = def.módosítók as typeof mods;
    }
    for (const cél of TAKTIKA_CÉLOK) {
      const v = mods?.[cél];
      if (!v || letiltva.has(`${def.feltétel_kulcs}|${cél}`)) continue;
      ki.push({ cél, mód: 'flat', érték: v, forrás });
      if (cél === 'VÉ') véÖsszeg += v;
    }
    const fokHatások = def.fokozatos ? def.fokok?.find(f => f.fok === (at.fok ?? 1))?.hatások ?? [] : [];
    for (const h of [...(def.hatások ?? []), ...fokHatások]) {
      if (h.feltétel && !feltételTeljesül(h.feltétel)) continue;
      ki.push({ cél: h.cél, mód: h.mód, érték: h.érték, ...(h.megjegyzés ? { megjegyzés: h.megjegyzés } : {}), forrás });
    }
  }
  const lim = data.konstansok.taktika_vé_eltolás_limit;
  const vágott = Math.max(-lim, Math.min(lim, véÖsszeg));
  if (vágott !== véÖsszeg) {
    ki.push({ cél: 'VÉ', mód: 'flat', érték: vágott - véÖsszeg, forrás: { típus: 'taktika', név: 'Taktika VÉ-plafon' } });
  }
  return ki;
}

/** Az aktív harci helyzetek, a másik aktív helyzet által nullázottak nélkül (`nullázza_helyzetek`: Vakharc → Láthatatlan, md/065_03_01). */
export function hatóHelyzetek(session: Pick<Session, 'aktív_helyzetek'>, data: GameData): HarciHelyzetEntry[] {
  const defek = session.aktív_helyzetek.map(név => helyzetDef(data, név)).filter(d => d !== undefined);
  const nullázott = new Set(defek.flatMap(d => d.nullázza_helyzetek ?? []));
  return defek.filter(d => !nullázott.has(d.id));
}

/** Az aktív harci helyzetek `hatások[]`-a közös alakban (saját oldali hatások: pl. Takarásban VÉ +5, Meglepetés vé_csökkentés +2). */
export function gyűjtHelyzetEffektek(session: Session, data: GameData): Effekt[] {
  const ki: Effekt[] = [];
  for (const def of hatóHelyzetek(session, data)) {
    const név = def.név;
    for (const h of def.hatások ?? []) {
      ki.push({ cél: h.cél, ...(h.alcél ? { alcél: h.alcél } : {}), mód: h.mód, érték: h.érték,
        ...(h.megjegyzés ? { megjegyzés: h.megjegyzés } : {}), forrás: { típus: 'helyzet', név } });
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

// ─── Tiltás-keret (engine_spec §42.4) ───────────────────────────────────────────────────────────
// Egy harci helyzet nevesített `tiltások[]`-a fegyverenként értékelődik ki (forrás: fegyver.fegyverhossz /
// fegyver.harcmodor / fegyver.forgatás; üres feltétel = minden fegyverre él). Feltételben `tiltás:<id>`-ként hivatkozható; a fegyver
// egy extrája `{cél: "tiltás:<id>", mód: letilt}` hatással feloldja (pl. belharcos_fegyver → belharc_fegyver).

interface AktívTiltás { id: string; leírás: string; helyzet: string }

/** A kézben lévő fegyverek: jobb kéz (vagy pajzs) + bal kéz kétkezes / hárító fogásnál. Üres = puszta kéz. */
function aktívFegyverDefek(k: Karakter, session: Session, data: GameData): FegyverAlap[] {
  const ki: FegyverAlap[] = [];
  const jobb = session.aktív_fegyver === PAJZS_ID
    ? lookupFegyver(data.fegyverek, buildPajzsFegyverNév(k) ?? '')
    : lookupFegyver(data.fegyverek, jobbFegyver(k, session)?.alap ?? '');
  if (jobb) ki.push(jobb);
  if (session.fegyverfogás === 'kétkezes' || session.fegyverfogás === 'fegyver_hárító') {
    const bal = lookupFegyver(data.fegyverek, balFegyver(k, session)?.alap ?? '');
    if (bal) ki.push(bal);
  }
  return ki;
}

/**
 * A fegyver extrái közül azok hatásai, amelyek top-level feltétele BIZTOSAN teljesül (KM / bizonytalan → kimarad),
 * és amelyeknek nincs saját al-feltétele.
 */
function biztosExtraHatások(fDef: FegyverAlap, data: GameData, aktívFeltételek: Set<string>): ExtraHatás[] {
  // ponytail: a kontextus csak a feltétel-kulcsokat ismeri (harci_helyzet/taktika); fortély-/státusz-/aktor-feltételű
  // extra itt nem teljesül - ma egyetlen numerikus fegyver-extra sem ilyen. Ha lesz: a teljes ExtraKontextust kell átadni.
  const ctx = { aktívFeltételek, fortélyFokok: new Map<string, number>(), aktívStátuszok: new Set<string>() };
  const ki: ExtraHatás[] = [];
  for (const { id } of fDef.extrák ?? []) {
    const def = data.fegyverExtrák?.[id];
    if (!def?.hatás?.length) continue;
    if (!(def.feltétel ?? []).every(f => extraFeltételTeljesül(f, ctx) === true)) continue;
    ki.push(...def.hatás.filter(h => !h.feltétel));
  }
  return ki;
}

/** Extra-hatás cél: a viselő Fegyverhátrányban van = az ellenfél Fegyverelőnyben (Beszorítható extrák, md/065_03_03). */
const ELLENFÉL_FEGYVERELŐNY = 'ellenfél_harci_helyzet:fegyverelőny';

/** A kézben lévő fegyverek biztosan aktív extrái, amelyek Fegyverhátrányba teszik a viselőt (Beszorítva + Beszorítható fegyver). */
export function fegyverhátrányosExtrák(k: Karakter, session: Session, data: GameData): FegyverExtraDef[] {
  const fk = buildAktívFeltételek(session, data);
  const ki = new Map<string, FegyverExtraDef>();
  for (const f of aktívFegyverDefek(k, session, data)) {
    for (const e of f.extrák ?? []) {
      const def = data.fegyverExtrák?.[e.id];
      if (def && biztosExtraHatások({ ...f, extrák: [e] }, data, fk).some(h => h.cél === ELLENFÉL_FEGYVERELŐNY)) ki.set(e.id, def);
    }
  }
  return [...ki.values()];
}

export const fegyverhátrányosExtra = (k: Karakter, session: Session, data: GameData): boolean => fegyverhátrányosExtrák(k, session, data).length > 0;

/** A fegyver extrái által feloldott tiltás-id-k. */
function feloldottTiltások(fDef: FegyverAlap, data: GameData, aktívFeltételek: Set<string>): Set<string> {
  const ki = new Set<string>();
  for (const h of biztosExtraHatások(fDef, data, aktívFeltételek)) {
    {
      if (h.mód === 'letilt' && h.cél.startsWith('tiltás:')) ki.add(h.cél.slice('tiltás:'.length));
    }
  }
  return ki;
}

/** Egy fegyverre ható aktív (nem feloldott) tiltások az aktív harci helyzetekből. */
export function tiltásokFegyverre(fDef: FegyverAlap, session: Session, data: GameData, aktívFeltételek: Set<string>): AktívTiltás[] {
  const helyzetek = session.aktív_helyzetek
    .map(n => helyzetDef(data, n))
    .filter(h => h?.tiltások?.length);
  if (!helyzetek.length) return [];
  const ctx = new Map([['fegyver.fegyverhossz', fDef.fegyverhossz]]);
  const sctx = new Map([
    ['fegyver.harcmodor', data.konstansok.fegyver_kategória_harcmodor[fDef.kategória] ?? 'közelharc'],
    // `egykezes_módok`: only kétkezes weapons have it, and with a lost hand the row holds those modes
    ['fegyver.forgatás', fDef.egykezes_módok ? 'kétkezes' : fDef.módok[0]?.Forgatás ?? ''],
  ]);
  const { feltételTeljesül } = createFeltételEvaluator(new Set(), session, new Map(), ctx, sctx);
  const feloldott = feloldottTiltások(fDef, data, aktívFeltételek);
  const ki: AktívTiltás[] = [];
  for (const h of helyzetek) {
    for (const t of h!.tiltások!) {
      if (!feloldott.has(t.id) && feltételTeljesül(t.feltétel)) ki.push({ id: t.id, leírás: t.leírás, helyzet: h!.név });
    }
  }
  return ki;
}

/** A kézben lévő fegyverek tiltásainak uniója (id szerint egyedi) - a nem fegyversor-szintű feltételekhez (pl. fortély). */
export function aktívTiltások(k: Karakter, session: Session, data: GameData, aktívFeltételek: Set<string>): AktívTiltás[] {
  const ki = new Map<string, AktívTiltás>();
  for (const fDef of aktívFegyverDefek(k, session, data)) {
    for (const t of tiltásokFegyverre(fDef, session, data, aktívFeltételek)) ki.set(t.id, t);
  }
  return [...ki.values()];
}

const FEGYVER_KOMPONENS = 'felszerelés:fegyver';

/**
 * EGY fegyverre ható alapérték-cserék (§42.3 bázis-csere, alcél felszerelés:fegyver): cél → új alapérték.
 * Források sorrendben (több override: az utolsó): a helyzetek `fegyver_override`-ja, majd a fegyver biztosan aktív
 * extrái (pl. Puszta kéz: puszta_kez_belharcban). A helyzet-feltétel a fegyver SAJÁT tiltásaival értékelődik ki
 * (a bemenet esetleges globális `tiltás:` kulcsait eldobja) - így soronként / kezenként helyes.
 */
export function fegyverOverrideÉrtékek(fDef: FegyverAlap, session: Session, data: GameData, aktívFeltételek: Set<string>): Map<string, number> {
  const ki = new Map<string, number>();
  const helyzetek = session.aktív_helyzetek.map(n => helyzetDef(data, n)).filter(h => h?.fegyver_override);
  const sor = new Set([...aktívFeltételek].filter(f => !f.startsWith('tiltás:')));
  for (const t of tiltásokFegyverre(fDef, session, data, aktívFeltételek)) sor.add(`tiltás:${t.id}`);
  const { feltételTeljesül } = createFeltételEvaluator(sor, session, new Map(), new Map(), new Map());
  for (const h of helyzetek) {
    if (!feltételTeljesül(h!.fegyver_override!.feltétel)) continue;
    for (const m of h!.fegyver_override!.módosítók) {
      if (m.mód === 'override' && m.alcél === FEGYVER_KOMPONENS) ki.set(m.cél, m.érték);
    }
  }
  for (const h of biztosExtraHatások(fDef, data, aktívFeltételek)) {
    if (h.mód === 'override' && h.alcél === FEGYVER_KOMPONENS && typeof h.érték === 'number') ki.set(h.cél, h.érték);
  }
  return ki;
}

const FEGYVER_JÁRULÉK_KOMPONENS = 'felszerelés:fegyver_járulék';

/**
 * EGY fegyverre ható, a fegyver TÁRGY-járulékára (alap hossz-járulék + Mesterfegyver + Idea) vonatkozó
 * szorzó/override hatások célonként (TÉ/VÉ), a biztosan aktív extrákból (pl. Beszorítható enyhén/nagyon).
 * A hívó (fegyver-calc) ezt a fegyver-járulék rész-összegre alkalmazza post-lépésben - a karakter-rész
 * (bázis + tulajdonságok + HM + harcmodor-szint + harci fortélyok) érintetlen marad. L. md/065_03_03 „Beszorítva".
 */
export function fegyverJárulékHatások(fDef: FegyverAlap, data: GameData, aktívFeltételek: Set<string>): Map<string, ExtraHatás[]> {
  const ki = new Map<string, ExtraHatás[]>();
  for (const h of biztosExtraHatások(fDef, data, aktívFeltételek)) {
    if (h.alcél !== FEGYVER_JÁRULÉK_KOMPONENS) continue;
    if (h.mód !== 'szorzó' && h.mód !== 'override') continue;
    if (typeof h.érték !== 'number') continue;
    (ki.get(h.cél) ?? ki.set(h.cél, []).get(h.cél)!).push(h);
  }
  return ki;
}
