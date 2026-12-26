import { jobbFegyver, PAJZS_ID } from '../../engine/fegyver-id';
import type { Karakter, Session } from '../../engine/types';
import type { GameData } from '../../engine/data-loader';
import { computeTÉ, computeVÉ } from '../../engine/harc/shared';
import type { FegyverResult } from '../../engine/harc/types';
import { lookupFegyver } from '../../engine/lookup';

/** Short damage-type label for the mobile table: "vágó-egyenes" → "V-E", "szúró" → "Sz" (Hungarian digraphs kept). */
function jellegRövid(jelleg: string): string {
  return jelleg.split('-').map(r => {
    const két = r.slice(0, 2);
    const betűk = ['sz', 'zs', 'cs', 'gy', 'ly', 'ny', 'ty', 'dz'].includes(két) ? két : r.slice(0, 1);
    return betűk.charAt(0).toUpperCase() + betűk.slice(1);
  }).join('-');
}

/** "Kard, lovag + Tőr" → main name + "+ Tőr" second part (two lines on mobile). */
function névRészek(név: string): [string, string | null] {
  const i = név.indexOf(' + ');
  return i < 0 ? [név, null] : [név.slice(0, i), név.slice(i + 1)];
}

interface HarcFegyverTableProps {
  karakter: Karakter;
  session: Session;
  data: GameData;
  fegyverResults: FegyverResult[];
  kétkezesResult: (FegyverResult & { sumFegyverhossz: number }) | null;
  fogásResult: { név: string; VÉ_bónusz: number; TÉ_büntetés: number } | null;
  pajzsVÉ: number;
  pajzsFegyverNév: string | null;
  taktikaMods: Record<string, number>;
  /** Harci helyzetek VÉ-módosítója (pl. Láthatatlan +10) - §42. */
  helyzetMods?: Record<string, number>;
  fortelyMods: Record<string, number>;
  téLevonás: number;
  belharciAktív: boolean;
  véFlash: '' | 'down' | 'up';
  onTámInfoClick: (info: { név: string; sebesség: number; harckeret: number; hk_harcmodor: number; hk_gyorsaság: number; hk_mgt: number; hk_fortély: number }) => void;
  onFegyverInfoClick: (result: FegyverResult) => void;
}

export function HarcFegyverTable({
  karakter, session, data, fegyverResults, kétkezesResult, fogásResult,
  pajzsVÉ, pajzsFegyverNév, taktikaMods, helyzetMods, fortelyMods,
  téLevonás, belharciAktív, véFlash, onTámInfoClick, onFegyverInfoClick,
}: HarcFegyverTableProps) {
  const { konstansok } = data;
  const többTámTÉ = konstansok.több_támadás_TÉ_levonás;
  const véFlashClass = véFlash === 'down' ? 've-flash-down' : véFlash === 'up' ? 've-flash-up' : '';
  const phBonusClass = fortelyMods['fegyverhossz'] ? 'ph-bonus' : undefined;
  const hasOverlayRow = !!(kétkezesResult || fogásResult);

  function getAktívFegyverNév(): string {
    if (session.aktív_fegyver === PAJZS_ID) return pajzsFegyverNév ?? '';
    const jobbFp = jobbFegyver(karakter, session);
    return jobbFp ? (lookupFegyver(data.fegyverek, jobbFp.alap)?.név ?? '') : 'Puszta kéz';
  }

  function renderRow(r: FegyverResult, opts: {
    veBónusz: number; téExtra: number; isOverlay: boolean; dimmed?: boolean;
    displayNév?: string; showPh2?: number;
  }) {
    const { veBónusz, téExtra, isOverlay, dimmed, displayNév, showPh2 } = opts;
    const té = computeTÉ(r.TÉ, téLevonás, taktikaMods['TÉ'], téExtra, r.támadások, többTámTÉ);
    const vé = computeVÉ(r.VÉ, veBónusz, taktikaMods['VÉ'] + (helyzetMods?.VÉ ?? 0), session.vé_csökkenés);
    const spTotal = r.SP + taktikaMods['SP'];
    const spBónusz = ((r.fortély ?? fortelyMods)['SP'] ?? 0) + taktikaMods['SP'];
    const spBase = spTotal - spBónusz;
    const ph = r.fegyverhossz + (fortelyMods['fegyverhossz'] ?? 0);
    // §42.4: a sor saját aktív tiltásai (pl. túl hosszú / nem Közelharc) + a fegyver hiányzó használati követelményei
    const tiltott = !!r.tiltások?.length || !!r.használatHiány?.length;
    // Megjelenített név: a fogás/kétkezes overlay-név (displayNév) > példány-becenév > fegyver-def név.
    // A `fegyver_név` MARAD a lookup/aktív-egyeztetés kulcsa (getAktívFegyverNév), csak a kijelzés vált.
    const név = displayNév ?? r.becenév ?? r.fegyver_név;
    const [főNév, másodNév] = névRészek(név);

    return (
      <tr key={név + (isOverlay ? '-overlay' : '')}
        className={isOverlay ? 'harc-fegyver-active-row' : dimmed ? 'harc-row-dimmed' : 'harc-fegyver-active-row'}>
        <td className={`harc-fegyver-nev-clickable${tiltott ? ' harc-tiltott-warn' : ''}`}
          onClick={() => onFegyverInfoClick(r)}>{főNév}{másodNév && <span className="harc-nev-masod"> {másodNév}</span>}</td>
        <td className="harc-tam-clickable" onClick={() => onTámInfoClick({ név: r.fegyver_név, sebesség: r.sebesség, harckeret: r.harckeret, hk_harcmodor: r.hk_harcmodor, hk_gyorsaság: r.hk_gyorsaság, hk_mgt: r.hk_mgt, hk_fortély: r.hk_fortély })}>{r.támadások}</td>
        <td>{té}</td>
        <td className={véFlashClass}>{vé}</td>
        <td>{spBónusz !== 0
          ? <>{spBase}<span className={spBónusz > 0 ? 'sp-bonus-pos' : 'sp-bonus-neg'}>{spBónusz > 0 ? '+' : ''}{spBónusz}</span></>
          : spTotal}{r.jelleg && r.jelleg !== 'nincs' && <>
            {' '}<span className="harc-jelleg-teljes">{r.jelleg}</span>
            <span className="harc-jelleg-rovid" title={r.jelleg}>{jellegRövid(r.jelleg)}</span>
          </>}</td>
        <td className={phBonusClass}>{showPh2 != null ? `${ph}(${showPh2 + (fortelyMods['fegyverhossz'] ?? 0)})` : ph}</td>
      </tr>
    );
  }

  function renderOverlayRow() {
    if (kétkezesResult) {
      return renderRow(kétkezesResult, {
        veBónusz: pajzsVÉ, téExtra: 0, isOverlay: true, showPh2: kétkezesResult.sumFegyverhossz,
      });
    }
    if (fogásResult) {
      const jobbNév = getAktívFegyverNév();
      const r = fegyverResults.find(fr => fr.fegyver_név === jobbNév) ?? fegyverResults[0];
      if (!r) return null;
      return renderRow(r, {
        veBónusz: fogásResult.VÉ_bónusz, téExtra: fogásResult.TÉ_büntetés,
        isOverlay: true, displayNév: fogásResult.név,
      });
    }
    return null;
  }

  return (
    <table className="harc-table">
      <thead>
        <tr>
          <th>{belharciAktív ? <span className="harc-belharc-label">BELHARC</span> : 'Fegyver'}</th>
          <th>Tám</th>
          <th className="te-col">TÉ</th>
          <th className="ve-col">VÉ</th><th>SP</th><th>Hossz</th>
        </tr>
      </thead>
      <tbody>
        {renderOverlayRow()}
        {fegyverResults.map(r => renderRow(r, {
          veBónusz: fogásResult ? 0 : pajzsVÉ,
          téExtra: 0,
          isOverlay: false,
          dimmed: hasOverlayRow || r.fegyver_név !== getAktívFegyverNév(),
        }))}
      </tbody>
    </table>
  );
}
