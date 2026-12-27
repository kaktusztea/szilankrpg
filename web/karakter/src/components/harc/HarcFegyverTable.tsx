import { jobbFegyver, PAJZS_ID } from '../../engine/fegyver-id';
import type { Karakter, Session } from '../../engine/types';
import type { GameData } from '../../engine/data-loader';
import type { harcFejlécÉrtékek } from '../../engine/harc/harc-fejlec-calc';
import { computeTÉ, computeVÉ } from '../../engine/harc/shared';
import type { FegyverResult } from '../../engine/harc/types';
import { lookupFegyver } from '../../engine/lookup';
import { előjeles } from '../../engine/utils';
import './HarcFegyver.css';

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

type Fejléc = ReturnType<typeof harcFejlécÉrtékek>;

interface Props {
  karakter: Karakter;
  session: Session;
  data: GameData;
  fejléc: Fejléc;
  véFlash: '' | 'down' | 'up';
  onTámInfoClick: (result: FegyverResult) => void;
  onFegyverInfoClick: (result: FegyverResult) => void;
}

/** SP (the automatic bonus apart, coloured) + damage type. */
function SpCella({ sp, bónusz, jelleg }: { sp: number; bónusz: number; jelleg: string }) {
  return (
    <td>
      {sp - bónusz}{bónusz !== 0 && <span className={bónusz > 0 ? 'sp-bonus-pos' : 'sp-bonus-neg'}>{előjeles(bónusz)}</span>}
      {jelleg && jelleg !== 'nincs' && <>
        {' '}<span className="harc-jelleg-teljes">{jelleg}</span>
        <span className="harc-jelleg-rovid" title={jelleg}>{jellegRövid(jelleg)}</span>
      </>}
    </td>
  );
}

function FegyverSor({ r, név, halvány, véBónusz, téExtra = 0, összHossz, props }: {
  r: FegyverResult;
  /** Megjelenített név: a fogás / kétkezes sor neve, különben példány-becenév > fegyver-def név (a `fegyver_név` a lookup kulcsa marad). */
  név?: string;
  /** Not the row that counts: dimmed. */
  halvány?: boolean;
  véBónusz: number;
  téExtra?: number;
  /** Kétkezes pair: the sum of the two lengths, in parentheses. */
  összHossz?: number;
  props: Props;
}) {
  const { data, session, fejléc: { hc, téLevonás }, véFlash, onTámInfoClick, onFegyverInfoClick } = props;
  const { taktikaMods, helyzetMods, fortelyMods } = hc;
  const té = computeTÉ(r.TÉ, téLevonás, taktikaMods['TÉ'], téExtra, r.támadások, data.konstansok.több_támadás_TÉ_levonás);
  const vé = computeVÉ(r.VÉ, véBónusz, taktikaMods['VÉ'] + (helyzetMods.VÉ ?? 0), session.vé_csökkenés);
  const spBónusz = ((r.fortély ?? fortelyMods)['SP'] ?? 0) + taktikaMods['SP'];
  const hosszBónusz = fortelyMods['fegyverhossz'] ?? 0;
  // §42.4: a sor saját aktív tiltásai (pl. túl hosszú / nem Közelharc) + a fegyver hiányzó használati követelményei
  const tiltott = !!r.tiltások?.length || !!r.használatHiány?.length;
  const [főNév, másodNév] = névRészek(név ?? r.becenév ?? r.fegyver_név);

  return (
    <tr className={halvány ? 'harc-row-dimmed' : 'harc-fegyver-active-row'}>
      <td className={`harc-fegyver-nev-clickable${tiltott ? ' harc-tiltott-warn' : ''}`} onClick={() => onFegyverInfoClick(r)}>
        {főNév}{másodNév && <span className="harc-nev-masod"> {másodNév}</span>}
      </td>
      <td className="harc-tam-clickable" onClick={() => onTámInfoClick(r)}>{r.támadások}</td>
      <td>{té}</td>
      <td className={véFlash && `ve-flash-${véFlash}`}>{vé}</td>
      <SpCella sp={r.SP + taktikaMods['SP']} bónusz={spBónusz} jelleg={r.jelleg} />
      <td className={hosszBónusz ? 'ph-bonus' : undefined}>
        {r.fegyverhossz + hosszBónusz}{összHossz != null && `(${összHossz + hosszBónusz})`}
      </td>
    </tr>
  );
}

/** Name of the weapon in the right hand. */
function aktívFegyverNév({ karakter, session, data, fejléc }: Props): string {
  if (session.aktív_fegyver === PAJZS_ID) return fejléc.hc.pajzsFegyverNév ?? '';
  const jobb = jobbFegyver(karakter, session);
  return jobb ? (lookupFegyver(data.fegyverek, jobb.alap)?.név ?? '') : 'Puszta kéz';
}

/** Weapon table: one row per weapon; a two-weapon / shield grip adds its own row on top and dims the rest. */
export function HarcFegyverTable(props: Props) {
  const { fegyverResults, kétkezesResult, fogásResult, pajzsVÉ, belharciAktív } = props.fejléc.hc;
  const aktívNév = aktívFegyverNév(props);
  const fogásSor = fogásResult && (fegyverResults.find(r => r.fegyver_név === aktívNév) ?? fegyverResults[0]);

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
        {kétkezesResult && <FegyverSor props={props} r={kétkezesResult} véBónusz={pajzsVÉ} összHossz={kétkezesResult.sumFegyverhossz} />}
        {!kétkezesResult && fogásResult && fogásSor && (
          <FegyverSor props={props} r={fogásSor} név={fogásResult.név} véBónusz={fogásResult.VÉ_bónusz} téExtra={fogásResult.TÉ_büntetés} />
        )}
        {fegyverResults.map((r, i) => (
          <FegyverSor key={i} props={props} r={r} véBónusz={fogásResult ? 0 : pajzsVÉ}
            halvány={!!kétkezesResult || !!fogásResult || r.fegyver_név !== aktívNév} />
        ))}
      </tbody>
    </table>
  );
}
