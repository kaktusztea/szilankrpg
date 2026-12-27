import type { ReactNode } from 'react';
import { MD_BASE } from './MdLink';

/** "Label: content" row of an info panel. */
export function RészletSor({ felirat, children }: { felirat: string; children: ReactNode }) {
  return <div className="info-panel-row"><span className="info-panel-label">{felirat}:</span> {children}</div>;
}

/** Links to the rulebook situations that concern this fortély / képzettség. */
export function SzituációLinkek({ szituációk }: { szituációk: { név: string; fájl: string }[] }) {
  if (szituációk.length === 0) return null;
  return (
    <div className="info-panel-row info-panel-szit">
      <span className="info-panel-label">Szituációk:</span>
      <span className="info-panel-szit-list">
        {szituációk.map((sz, i) => (
          <a key={i} className="info-panel-szit-link" href={MD_BASE + sz.fájl} target="_blank" rel="noopener noreferrer">{sz.név}</a>
        ))}
      </span>
    </div>
  );
}
