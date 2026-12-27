import { Ikon } from '../common/Ikon';
import { fmtCode } from '../formatters';
import type { FortélySor } from './aktiv-calc';

/** Rows of the fortélyok bound to an active helyzet / taktika: "→ Név (fok): hatás ✔". An alapeset (fok 0) has its own colour. */
export function KotottFortelySorok({ sorok }: { sorok: FortélySor[] }) {
  return <>
    {sorok.map((s, j) => (
      <div key={j} className={`item-row aktiv-helyzet-fortely-sor ${s.fok === 0 ? 'aktiv-helyzet-alapeset' : 'aktiv-helyzet-aktiv'}`}>
        <span>→ {s.név} ({s.fok}): {fmtCode(s.hatás)} <Ikon név="pipa" /></span>
      </div>
    ))}
  </>;
}
