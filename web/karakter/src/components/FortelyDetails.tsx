import type { Kepzettseg } from '../engine/types';
import type { KepzettsegDef, FortelySummary, FortelyFokSummary } from '../engine/data-loader';
import { képzettségNév, képzettségSzint } from '../engine/azonosito';
import { fmtCode } from './formatters';
import { RészletSor, SzituációLinkek } from './ReszletSorok';

interface Props {
  /** Képzettség-definíciók a kiterjesztett képzettségek neveihez (id → név). */
  kepzettsegDefs: KepzettsegDef[];
  def: FortelySummary;
  /** Aktuális fok def (game-mode); ha undefined → picker mód (összes fok) */
  fokDef?: FortelyFokSummary;
  /** Képzettségek listája szín-jelzéshez; ha undefined → nincs szín */
  képzettségek?: Kepzettseg[];
}

/** The requirement cells of the source table use '-' for "none". */
const valódiKövetelmények = (fok: FortelyFokSummary) => (fok.követelmény ?? []).filter(k => k && k !== '-');

export function FortelyDetails({ def, fokDef, képzettségek, kepzettsegDefs }: Props) {
  const fokok = fokDef ? [fokDef] : def.fokok.filter(f => f.fok >= 1);
  const többFok = !fokDef && def.maxfok > 1;

  return (
    <div className="info-panel">
      {def.leírás && <div className="fort-info-desc">{fmtCode(def.leírás)}</div>}

      {fokok.filter(f => f.hatás?.length > 0).map(f => (
        <RészletSor key={`hatás-${f.fok}`} felirat={többFok ? `${f.fok}. fok` : 'Hatás'}>{fmtCode(f.hatás.join(' '))}</RészletSor>
      ))}
      {fokok.filter(f => valódiKövetelmények(f).length > 0).map(f => (
        <RészletSor key={`köv-${f.fok}`} felirat={többFok ? `Köv. ${f.fok}. fok` : 'Követelmény'}>{fmtCode(valódiKövetelmények(f).join('; '))}</RészletSor>
      ))}

      <KiterjesztettKépzettségek felirat="Normál kiterjesztés" kulcsok={def.kiterjeszti_normál} képzettségek={képzettségek} kepzettsegDefs={kepzettsegDefs} />
      <KiterjesztettKépzettségek felirat="Erős kiterjesztés" kulcsok={def.kiterjeszti_erős} képzettségek={képzettségek} kepzettsegDefs={kepzettsegDefs} />
      <SzituációLinkek szituációk={def.kapcsolódó_szituációk ?? []} />
    </div>
  );
}

/** The képzettségek a fortély extends; with `képzettségek` coloured by whether the character has them. */
export function KiterjesztettKépzettségek({ felirat, kulcsok, képzettségek, kepzettsegDefs }: {
  felirat: string;
  /** Képzettség hivatkozási kulcsok. */
  kulcsok: string[];
  képzettségek?: Kepzettseg[];
  kepzettsegDefs: KepzettsegDef[];
}) {
  if (kulcsok.length === 0) return null;

  function osztály(kulcs: string): string | undefined {
    if (!képzettségek) return undefined;
    return képzettségSzint(képzettségek, kulcs) >= 1 ? 'fort-req-met' : 'fort-req-unmet';
  }

  return (
    <RészletSor felirat={felirat}>
      <span className="info-panel-kit">
        {kulcsok.map((kulcs, i) => (
          <span key={i} className={osztály(kulcs)}>{képzettségNév(kulcs, { kepzettsegDefs })}{i < kulcsok.length - 1 ? ', ' : ''}</span>
        ))}
      </span>
    </RészletSor>
  );
}
