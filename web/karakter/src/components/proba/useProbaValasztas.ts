import { useState } from 'react';

/** On/off set of the situational (`szituációs`) E/H rows - all off by default. */
function useKapcsolóHalmaz() {
  const [be, setBe] = useState<ReadonlySet<string>>(new Set());
  const vált = (k: string) => setBe(b => { const n = new Set(b); if (!n.delete(k)) n.add(k); return n; });
  return [be, vált] as const;
}

export type PróbaVálasztásÁllapot = ReturnType<typeof usePróbaVálasztás>;

/** The choices both próba popups have; the fields go as they are to the engine (engine/proba/proba-allapot.ts). */
export function usePróbaVálasztás() {
  /** null = not chosen, -1 = hidden (only the GM knows it). */
  const [nehézség, setNehézség] = useState<number | null>(null);
  const [ellenpróba, setEllenpróba] = useState(false);
  /** Összetett próba: number of the secondary rolls (0 = off). */
  const [összetettDb, setÖsszetettDb] = useState(0);
  /** Hand-set Előny/Hátrány (null = the level computed from the sources), like the Támadó dobás stepper. */
  const [ehKézi, setEhKézi] = useState<number | null>(null);
  /** Used sense for an alkategóriás státusz (Érzékvesztés: Látás): null = automatic (the first affected sense), undefined = off by hand. */
  const [érzék, setÉrzék] = useState<string | undefined | null>(null);
  // Helyzetfüggő státusz-sorok (szituációs, pl. Hangulat: kreatív / koncentráció): alapból ki, a lista alatt kapcsolhatók.
  const [szitBe, szitVált] = useKapcsolóHalmaz();
  return {
    választás: { nehézség, ellenpróba, összetettDb, ehKézi, érzék, szitBe },
    setNehézség, setEllenpróba, setÖsszetettDb, setEhKézi, setÉrzék, szitVált,
  };
}
