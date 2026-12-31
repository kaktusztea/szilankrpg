import type { FortelySummary, GameData } from '../../engine/data-loader';
import type { Karakter, Session } from '../../engine/types';
import { evaluateAlapesetek, type AktívAlapeset } from '../../engine/alapeset';
import { buildAktívFeltételek } from '../../engine/feltetelek';
import { eseményDef, fortélyDef, státuszDef, taktikaDef, helyzetDefId } from '../../engine/lookup';
import { parseStátusz, hatásKitöltve } from '../../engine/statusz';

// --- Types ---

interface HatásEntry { cél: string; mód: string; érték?: number; megjegyzés?: string; alcél?: string; hatás_név?: string; kivéve?: string[] }
export interface StátuszPerElem { név: string; alcím?: string; hatások: HatásEntry[] }
export interface TaktikaHatásPerElem { név: string; hatások: HatásEntry[] }
/** Row of a fortély; fok 0 = alapeset: what happens without the fortély. */
export interface FortélySor { név: string; fok: number; hatás: string }
/** Rows shown under an active helyzet / taktika, by its name. */
type KötöttSorok = Map<string, FortélySor[]>;

/** Aktív fül box-kombó fülkulcsok (alcsoport → fül leképezés). */
type FülKulcs = 'harci' | 'tavharc' | 'misztikus' | 'egyeb';
export const FÜL_SORREND: { kulcs: FülKulcs; cím: string }[] = [
  { kulcs: 'harci', cím: 'Harci' },
  { kulcs: 'tavharc', cím: 'Távharci' },
  { kulcs: 'misztikus', cím: 'Mágia' },
  { kulcs: 'egyeb', cím: 'Egyéb' },
];

/** Fortély alcsoport (könyvtárnév) → box-kombó fülkulcs. NEM a csoport mező (az a KP-t vezérli). */
export function fülKulcs(alcsoport?: string): FülKulcs {
  if (alcsoport === 'harci') return 'harci';
  if (alcsoport === 'tavharc') return 'tavharc';
  if (alcsoport === 'misztikus') return 'misztikus';
  return 'egyeb';
}

type FülPool<T> = Record<FülKulcs, T[]>;
const üresFülPool = <T,>(): FülPool<T> => ({ harci: [], tavharc: [], misztikus: [], egyeb: [] });

interface AktivCalcData {
  státuszPerElem: StátuszPerElem[];
  taktikaHatásPerElem: TaktikaHatásPerElem[];
  fortélyEmlékeztetők: FülPool<FortélySor>;
  helyzetFortélyok: KötöttSorok;
  taktikaFortélyok: KötöttSorok;
  alapesetek: FülPool<AktívAlapeset>;
  eseményNév: (id: string) => string;
}

// --- Sub-calculators ---

function calcStátuszHatások(session: Session, data: GameData): StátuszPerElem[] {
  return session.aktív_státuszok.flatMap(st => {
    const p = parseStátusz(st);
    const def = p && státuszDef(data, p.id);
    const fokDef = def?.fokok.find(f => f.fok === p?.fok);
    if (!p || !def || !fokDef) return [];
    // Alkategóriás státusz: a hatás-sor helyőrzője kitöltve (alcél: nyers érték, név / megjegyzés: címke)
    return [{ név: st, alcím: fokDef.alcím, hatások: fokDef.hatások.map(h => hatásKitöltve(h, def, p.alkategória)) }];
  });
}

function calcTaktikaHatások(session: Session, data: GameData): TaktikaHatásPerElem[] {
  return session.aktív_taktikák.flatMap(({ név, fok }) => {
    const def = taktikaDef(data, név);
    if (!def) return [];
    const hatások = def.fokozatos ? def.fokok?.find(f => f.fok === fok)?.hatások : def.hatások;
    if (!hatások?.length) return [];
    return [{ név: def.fokozatos ? `${def.név} (${fok})` : def.név, hatások }];
  });
}

const HELYZET_ELŐTAG = 'harci_helyzet:';
const TAKTIKA_ELŐTAG = 'taktika:';

/** The conditions of a modifier (one key, or a list of which all must hold). */
function feltételKulcsok(feltétel: unknown): string[] {
  if (Array.isArray(feltétel)) return (feltétel as { forrás?: string }[]).flatMap(f => f.forrás ?? []);
  return typeof feltétel === 'string' && feltétel ? [feltétel] : [];
}

/**
 * The active helyzet / taktika a fortély works in: the last one among its modifiers that apply now.
 * undefined = it is not bound to any, or not to one that is active.
 */
function aktívKötés(módosítók: { feltétel?: unknown }[], előtag: string, aktívFeltételek: Set<string>): string | undefined {
  return módosítók
    .flatMap(m => feltételKulcsok(m.feltétel).find(kulcs => kulcs.startsWith(előtag)) ?? [])
    .filter(kulcs => aktívFeltételek.has(kulcs))
    .at(-1);
}

const helyzetNév = (kulcs: string, data: GameData) => {
  const id = kulcs.slice(HELYZET_ELŐTAG.length);
  return helyzetDefId(data, id)?.név || id;
};
const taktikaNév = (kulcs: string, data: GameData) =>
  data.taktikak.find(t => t.feltétel_kulcs === kulcs)?.név || kulcs.slice(TAKTIKA_ELŐTAG.length);

function sorHozzáad(sorok: KötöttSorok, név: string, sor: FortélySor) {
  sorok.set(név, [...(sorok.get(név) ?? []), sor]);
}

/**
 * Is the fortély listed in the box of its group? `emlékeztető: false` = never (e.g. Mesterfegyver, which can be taken many times).
 * Harci / Távharci: always (even without text); Mágia / Egyéb: only when lacking it has a consequence too (it has a grade 0).
 */
function emlékeztetőbeKerül(def: FortelySummary): boolean {
  if (!def.emlékeztető) return false;
  const kulcs = fülKulcs(def.alcsoport);
  return kulcs === 'harci' || kulcs === 'tavharc' || def.fokok.some(f => f.fok === 0);
}

/** Every fortély goes to one place: under the active helyzet or taktika it works in, otherwise into the box of its group. */
function calcFortélyPool(karakter: Karakter, data: GameData, aktívFeltételek: Set<string>) {
  const fortélyEmlékeztetők = üresFülPool<FortélySor>();
  const helyzetFortélyok: KötöttSorok = new Map();
  const taktikaFortélyok: KötöttSorok = new Map();

  for (const { id, fok } of karakter.fortélyok) {
    const def = fortélyDef(data, id);
    const fokDef = def?.fokok.find(f => f.fok === fok);
    if (!def || !fokDef) continue;

    const sor = { név: def.név, fok, hatás: fokDef.hatás?.join(' ') ?? '' };
    const helyzet = aktívKötés(fokDef.módosítók ?? [], HELYZET_ELŐTAG, aktívFeltételek);
    const taktika = aktívKötés(fokDef.módosítók ?? [], TAKTIKA_ELŐTAG, aktívFeltételek);

    if (helyzet) sorHozzáad(helyzetFortélyok, helyzetNév(helyzet, data), sor);
    else if (taktika) sorHozzáad(taktikaFortélyok, taktikaNév(taktika, data), sor);
    else if (emlékeztetőbeKerül(def)) fortélyEmlékeztetők[fülKulcs(def.alcsoport)].push(sor);
  }
  return { fortélyEmlékeztetők, helyzetFortélyok, taktikaFortélyok };
}

/** Alapesetek of the fortélyok the character lacks; those bound to a helyzet are added under the helyzet instead. */
function calcAlapesetPool(
  data: GameData, karakter: Karakter, session: Session, aktívFeltételek: Set<string>, helyzetFortélyok: KötöttSorok,
): FülPool<AktívAlapeset> {
  const pool = üresFülPool<AktívAlapeset>();
  for (const ae of evaluateAlapesetek(data.fortelySummaries, karakter, session, aktívFeltételek)) {
    const helyzet = ae.módosítók.find(m => m.feltétel?.startsWith(HELYZET_ELŐTAG))?.feltétel;
    if (helyzet) {
      sorHozzáad(helyzetFortélyok, helyzetNév(helyzet, data), { név: `⚠ ${ae.fortély_név}`, fok: 0, hatás: ae.hatástext.join(' ') });
    } else {
      const def = data.fortelySummaries.find(d => d.név === ae.fortély_név);
      pool[fülKulcs(def?.alcsoport)].push(ae);
    }
  }
  return pool;
}

// --- Orchestrator ---

export function calcAktivData(data: GameData, karakter: Karakter, session: Session): AktivCalcData {
  const aktívFeltételek = buildAktívFeltételek(session, data);
  const fortélyok = calcFortélyPool(karakter, data, aktívFeltételek);

  /** Name of an event id; a " (…)" ending is kept as it is. */
  function eseményNév(id: string): string {
    const [, alap, vége] = id.match(/^(.+?)( \(.+\))$/) ?? [undefined, id, ''];
    return (eseményDef(data, alap)?.név ?? alap) + vége;
  }

  return {
    státuszPerElem: calcStátuszHatások(session, data),
    taktikaHatásPerElem: calcTaktikaHatások(session, data),
    ...fortélyok,
    alapesetek: calcAlapesetPool(data, karakter, session, aktívFeltételek, fortélyok.helyzetFortélyok),
    eseményNév,
  };
}
