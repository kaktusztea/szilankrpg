import { useState } from 'react';
import { OverlayPortal } from '../../common/OverlayPortal';
import type { KonstansokRaw } from '../../../engine/data-types';

type Aura = KonstansokRaw['aura'];

interface Props {
  önuralom: number;
  aurahangolás: number;
  aura: Aura;
  onClose: () => void;
}

const FÜLEK = ['Aurakiterjesztés', 'Auraerősítés', 'Összhang', 'Képzettség+'] as const;

/** Mágia akarata segédtáblák (md/103_04) - csak megjelenítés, a számok a `konstansok.aura`-ból jönnek. */
export function MagiaAkarataPopup({ önuralom, aurahangolás, aura, onClose }: Props) {
  const [fül, setFül] = useState<typeof FÜLEK[number]>('Aurakiterjesztés');

  return (
    <OverlayPortal dismissible onClose={onClose}>
      <div className="kep-prompt miszt-magia-popup" onClick={e => e.stopPropagation()}>
        <div className="miszt-magia-tabs">
          {FÜLEK.map(f => (
            <button key={f} className={`miszt-magia-tab${fül === f ? ' active' : ''}`} onClick={() => setFül(f)}>{f}</button>
          ))}
        </div>

        {fül === 'Aurakiterjesztés' && <AurakiterjesztesTab rows={aura.aurakiterjesztés_levonás} />}
        {fül === 'Auraerősítés' && <AuraerosítesTab önuralom={önuralom} aurahangolás={aurahangolás} rows={aura.auraerősítés_tábla} />}
        {fül === 'Összhang' && <OsszhangTab összhang={aura.összhang} />}
        {fül === 'Képzettség+' && <KepzettsegPlusTab rows={aura.képzettség_bónusz} />}
      </div>
    </OverlayPortal>
  );
}

function AurakiterjesztesTab({ rows }: { rows: Aura['aurakiterjesztés_levonás'] }) {
  return (
    <table className="miszt-magia-table">
      <thead>
        <tr><th></th><th>szellemkéz</th><th>zóna</th></tr>
      </thead>
      <tbody>
        {rows.map(r => (
          <tr key={r.táv}>
            <td className="miszt-magia-label">{r.táv}</td>
            <td className="miszt-magia-val">{r.szellemkéz}</td>
            <td className="miszt-magia-val">{r.zóna}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function AuraerosítesTab({ önuralom, aurahangolás, rows }: { önuralom: number; aurahangolás: number; rows: Aura['auraerősítés_tábla'] }) {
  return (
    <div>
      <p className="miszt-magia-formula">Aurahangolás + Önuralom + k10</p>
      <p className="miszt-magia-formula-vals">({aurahangolás} + {önuralom} + k10)</p>
      <table className="miszt-magia-table">
        <thead>
          <tr><th>Komplexitás</th><th>Bónusz</th></tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.komplexitás}>
              <td className="miszt-magia-val">{r.komplexitás}</td>
              <td className="miszt-magia-val">+{r.bónusz}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h4 className="miszt-osszh-title">Sikertelen:</h4>
      <ul className="miszt-magia-list">
        <li>Aura azonnal: <strong>-2</strong></li>
        <li>Regeneráció: 1 / óra</li>
        <li>NEM okoz auto kudarcot!</li>
      </ul>
    </div>
  );
}

function OsszhangTab({ összhang }: { összhang: Aura['összhang'] }) {
  return (
    <div className="miszt-osszh">
      <p className="miszt-magia-formula">Előny-Hátrány skálán eltolás (k10)</p>

      <h4 className="miszt-osszh-title">Varázsló állapota</h4>
      <ModositoTabla sorok={összhang.varázsló} />

      <h4 className="miszt-osszh-title">Áldozat állapota</h4>
      <ModositoTabla sorok={összhang.áldozat} />
    </div>
  );
}

function KepzettsegPlusTab({ rows }: { rows: Aura['képzettség_bónusz'] }) {
  return (
    <div className="miszt-osszh">
      <h4 className="miszt-osszh-title">Támadó oldal</h4>
      <table className="miszt-magia-table">
        <thead>
          <tr><th>Szint</th><th>Bónusz</th></tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.szint}>
              <td className="miszt-magia-val">{r.szint}</td>
              <td className="miszt-magia-val">+{r.bónusz}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="miszt-magia-example">
        Példa: tengerész-varázsló (Hajózás: 6.szint) bónusza <strong>+2</strong> Mágia akaratra ha háborgó tengeren őrültet varázsolni.
      </p>

      <h4 className="miszt-osszh-title">Védelem</h4>
      <table className="miszt-magia-table">
        <thead>
          <tr><th>Szint</th><th>Módosító</th></tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.szint}>
              <td className="miszt-magia-val">{r.szint}</td>
              <td className="miszt-magia-val">-{r.bónusz}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="miszt-magia-example">
        Példa: hajóskapitányra (Hajózás: 9.szint) nyugodt tengeren nehezebb (<strong>-3</strong>) őrületet varázsolni.
      </p>
    </div>
  );
}

/** Előjeles módosító + leírás sorok táblája (Varázsló / Áldozat állapota). */
function ModositoTabla({ sorok }: { sorok: { érték: number; leírás: string }[] }) {
  return (
    <table className="miszt-magia-table">
      <tbody>
        {sorok.map((r, i) => (
          <tr key={i}>
            <td className="miszt-magia-val">{r.érték > 0 ? `+${r.érték}` : r.érték}</td>
            <td className="miszt-magia-label">{r.leírás}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
