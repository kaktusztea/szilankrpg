import type { Karakter, Session } from '../../engine/types';
import type { GameData } from '../../engine/data-loader';
import type { harcFejlécÉrtékek } from '../../engine/harc/harc-fejlec-calc';
import { harcRészletek, type HarcértékBontás } from '../../engine/harc/harc-reszletek';
import { előjeles } from '../../engine/utils';

interface Props {
  fejléc: ReturnType<typeof harcFejlécÉrtékek>;
  karakter: Karakter;
  session: Session;
  data: GameData;
}

/** "Alap: 10 · Erő: 3 · MF: +1": own values always, modifiers only when they count. */
function bontásSzöveg({ alap, módosítók }: HarcértékBontás): string {
  return [
    ...alap.map(t => `${t.név}: ${t.érték}`),
    ...módosítók.filter(t => t.érték !== 0).map(t => `${t.név}: ${előjeles(t.érték)}`),
  ].join(' · ');
}

/** Részletes értékek (Harc fül): the header values item by item. */
export function HarcReszletek({ fejléc, karakter, session, data }: Props) {
  const r = harcRészletek(fejléc, karakter, session, data);
  if (!r) return null;

  return (
    // Collapsed by default (native <details>): the summary row stays visible, tap to expand
    <details className="debug-box harc-reszletek">
      <summary className="debug-box-title">Részletes értékek</summary>
      <Section label="Név">{r.fegyverNév} [{r.kategória}]</Section>
      <Section label={`Támadás/kör: ${r.támadások}`}>
        Harckeret: {r.harckeret.végső} ({bontásSzöveg(r.harckeret)}) ÷ Sebesség: {r.sebesség}
      </Section>
      <Section label={`TÉ: ${r.TÉ.végső}`}>{bontásSzöveg(r.TÉ)}</Section>
      <Section label={`VÉ: ${r.VÉ.végső}`}>{bontásSzöveg(r.VÉ)}</Section>
      <Section label={`SP: ${r.SP.végső} ${r.jelleg}`}>
        {bontásSzöveg(r.SP)}{r.erőlimit !== null && ` (Erőlimit: ${r.erőlimit})`}
      </Section>
      <Section label={`Fegyverhossz: ${r.fegyverhossz.végső}`}>
        {bontásSzöveg(r.fegyverhossz)}{r.összhossz !== null && ` · Összhossz: ${r.összhossz}`}
      </Section>
    </details>
  );
}

/** Egyszerű szekció wrapper. */
function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="harc-reszletek-section">
      <span className="harc-reszletek-label">{label}</span>
      <div className="harc-reszletek-indent">{children}</div>
    </div>
  );
}
