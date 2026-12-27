import type { KiterjesztesEntry } from '../engine/data-loader';

/** One entry of a group, with the name to show (without the prefix in a group of several). */
interface Tétel { kiterjesztés: KiterjesztesEntry; név: string }

export interface KiterjesztésCsoport {
  /** Common prefix; null = an entry on its own. */
  előtag: string | null;
  tételek: Tétel[];
}

/** Prefix separators in fortély names: "Tájtípus - erdős", "Kézműves: Asztalos". */
const ELŐTAG_RE = /^(.+?)(?: - |: )(.+)$/;

/** Groups entries sharing an "X - Y" / "X: Y" prefix (2+ items); others stay single, original order kept. */
export function kiterjesztésCsoportok(entries: KiterjesztesEntry[]): KiterjesztésCsoport[] {
  const bontott = entries.map(kiterjesztés => {
    const [, előtag, vége] = ELŐTAG_RE.exec(kiterjesztés.név) ?? [];
    const társak = entries.filter(e => ELŐTAG_RE.exec(e.név)?.[1] === előtag).length;
    if (!előtag || társak < 2) return { előtag: null, tétel: { kiterjesztés, név: kiterjesztés.név } };
    return { előtag, tétel: { kiterjesztés, név: vége } };
  });

  const csoportok: KiterjesztésCsoport[] = [];
  for (const { előtag, tétel } of bontott) {
    const meglévő = előtag !== null && csoportok.find(cs => cs.előtag === előtag);
    if (meglévő) meglévő.tételek.push(tétel);
    else csoportok.push({ előtag, tételek: [tétel] });
  }
  return csoportok;
}
