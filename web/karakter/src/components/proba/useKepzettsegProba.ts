import { useState } from 'react';
import type { KepzettsegDef, KiterjesztesEntry, ModositoTabla } from '../../engine/data-types';
import { képzettségPróbaÁllapot, vállalásDobás, type KépzettségPróbaKontextus } from '../../engine/proba/proba-allapot';
import type { Tulajdonsagok } from '../../engine/types';
import { useProbaDobas } from './useProbaDobas';
import { usePróbaVálasztás } from './useProbaValasztas';

export interface KépzettségPróbaProps extends KépzettségPróbaKontextus {
  /** Megjelenített név (felirat). */
  képzettségNév: string;
  kepzettsegDefs: KepzettsegDef[];
  /** Többszörösen felvehető fortélyok id-i - csak ezek negálhatók (long-press). */
  többszörösNevek: ReadonlySet<string>;
  /** Egy többszörös kiterjesztő fortély teljesül/nem állapotának billentése. */
  onToggleNegál: (fortélyNév: string) => void;
  dobásKomment: { line: string }[];
  /** konstansok.tulajdonság_sorrend - a Tulajdonság-oszlop sorrendje. */
  tulajdonságSorrend: string[];
  onClose: () => void;
}

/** The small pickers over the popup (one at a time). */
export type ProbaPickerId = 'kit' | 'szit' | 'info' | 'hely' | 'vállalás' | 'összetett' | null;

export type KépzettségPróba = ReturnType<typeof useKépzettségPróba>;

/** Starting rows: single tables stand on their 0 row (if any), multi rows are off. */
const kezdőSzitMods = (táblák: ModositoTabla[]) => ({
  single: Object.fromEntries(táblák.filter(t => t.mód !== 'multi')
    .map(t => [t.kategória, t.sorok.findIndex(s => s.érték === 0)]).filter(([, i]) => i !== -1)) as Record<string, number>,
  multi: Object.fromEntries(táblák.filter(t => t.mód === 'multi').map(t => [t.kategória, t.sorok.map(() => false)])) as Record<string, boolean[]>,
});

/** State of the Képzettségpróba popup: the choices, what the rules make of them, and the roll. */
export function useKépzettségPróba(props: KépzettségPróbaProps) {
  const { próba, kiterjesztesek, módosítóTáblák } = props;
  const p = próba.képzettség;
  const [picker, setPicker] = useState<ProbaPickerId>(null);

  const v = usePróbaVálasztás();
  const [tulajdonság, setTulajdonság] = useState<keyof Tulajdonsagok | null>(null);
  /** Chosen kiterjesztő fortélyok (indexes into `kiterjesztesek`). */
  const [kitek, setKitek] = useState<ReadonlySet<number>>(new Set());
  /** 0 = none, 1-3 */
  const [vállalás, setVállalás] = useState(0);
  /** Key of the substituting skill, or null. */
  const [helyettesítés, setHelyettesítés] = useState<string | null>(null);
  // Általános képzetlen próba (nincs konkrét képzettség): a fizikai-e a próba, ez vezérli a -3-at.
  const [fizikaiKépzetlen, setFizikaiKépzetlen] = useState(false);
  const [kezdő] = useState(() => kezdőSzitMods(módosítóTáblák));
  const [szitMods, setSzitMods] = useState(kezdő.single);
  const [multiMods, setMultiMods] = useState(kezdő.multi);
  const [vállalásK6, setVállalásK6] = useState<number | null>(null);

  // The rules part (base, E/H, target number, bans) - shared with the headless sim (engine/proba/proba-allapot.ts).
  const á = képzettségPróbaÁllapot(props, {
    ...v.választás, tulajdonság, kiterjesztések: [...kitek], szitMods, multiMods, helyettesítés, vállalás, fizikaiKépzetlen,
  });

  const d = useProbaDobas({
    bázis: á.bázis, ehSzint: á.ehSzint, kocka: p.kocka, nehézség: v.választás.nehézség, összetettDb: v.választás.összetettDb,
    másodlagosLevonás: p.másodlagos_levonás,
    onDobott: () => { if (vállalás > 0) setVállalásK6(vállalásDobás(próba.vállalás.kocka)); },
    onReset: () => setVállalásK6(null),
  });

  return {
    props, v, á, d, picker, setPicker,
    tulajdonság, setTulajdonság, vállalás, setVállalás, vállalásK6, helyettesítés, setHelyettesítés,
    fizikaiKépzetlen, setFizikaiKépzetlen,
    kitek, setKitek, választottKitek: [...kitek].map(i => kiterjesztesek[i]),
    /** Effective fok of an extension fortély (the manual negation included). */
    kitFok: (k: KiterjesztesEntry): number => á.effFortélyFokok[k.fortély] ?? 0,
    szit: { táblák: módosítóTáblák, szitMods, setSzitMods, multiMods, setMultiMods },
  };
}
