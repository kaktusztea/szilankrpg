import { PAJZS_ID } from '../../engine/fegyver-id';
import type { Karakter } from '../../engine/types';
import type { GameData } from '../../engine/data-loader';
import type { FegyverAlap } from '../../engine/data-types';
import { buildPajzsFegyverNév } from '../../engine/utils';
import { getMfBónusz } from '../../engine/mf-utils';
import { elsődlegesMód } from '../../engine/harc/fegyver-helpers';
import { lookupFegyver } from '../../engine/lookup';
import { pajzsBénítás, pajzsVédelem } from '../../engine/harc/pancel-calc';
import { Ikon } from '../common/Ikon';
import { FokPottyok } from '../common/FokPottyok';
import { MAX_FORTÉLY_FOK } from '../../ui-constants';
import type { PajzsMező } from './hooks';

/**
 * Next to a weapon only the shield's VÉ counts (pajzsVédelem, as on the Harc fül), the rest is a small, faded "fegyverként:" line;
 * the Pajzshasználat bonuses, TÉ / SP / Sebesség only when it is the sole weapon (Egyfegyveres - Pajzs).
 */
function PajzsStatok({ karakter: k, data, def, pajzsFok }: { karakter: Karakter; data: GameData; def: FegyverAlap; pajzsFok: number }) {
  const mód = elsődlegesMód(def);
  const mf = getMfBónusz(data.konstansok, pajzsFok);
  const TÉ = mód.TÉ + mf.TÉ;
  const SP = mód.SP + mf.SP;
  const sebesség = mód.Sebesség ?? '-';
  const elválasztó = <span className="he-stat-sep"> · </span>;
  if (k.session.fegyverfogás === 'egyfegyveres' && k.session.aktív_fegyver === PAJZS_ID) {
    return (
      <div className="he-stat-sor">
        <div>VÉ <b>{mód.VÉ + mf.VÉ}</b>{elválasztó}TÉ <b>{TÉ}</b>{elválasztó}SP <b>{SP}</b>{elválasztó}Sebesség <b>{sebesség}</b></div>
      </div>
    );
  }
  return (
    <div className="he-stat-sor">
      <div>VÉ <b>{pajzsVédelem(k, k.session, data).VÉ}</b></div>
      <div className="he-stat-halvany">fegyverként: TÉ {TÉ} · SP {SP} · Sebesség {sebesség}</div>
    </div>
  );
}

interface Props {
  data: GameData;
  karakter: Karakter;
  pajzsFok: number;
  onPopup: (mező: PajzsMező) => void;
}

export function PajzsSection({ data, karakter: k, pajzsFok, onPopup }: Props) {
  const pNév = buildPajzsFegyverNév(k);
  const pd = pNév ? lookupFegyver(data.fegyverek, pNév) : undefined;
  const bénítás = pajzsBénítás(data, k.session.pajzs_bénítás);
  const pajzsDots = <FokPottyok név="Pajzshasználat fok" fok={pajzsFok} max={MAX_FORTÉLY_FOK} onClick={() => onPopup('pajzshasználat')} />;

  return (
    <section className="he-section">
      <h3>Pajzs</h3>
      {/* Compact card like the weapon / armour cards: title + Pajzshasználat dots, edit = size picker */}
      <div className="he-fegyver-card">
        <div className="he-fegyver-header">
          <div className="he-fegyver-cim">
            <div className={`he-fegyver-nev${pNév ? '' : ' he-nincs'}`}>{pNév ?? 'Nincs pajzs'}{pajzsDots}</div>
          </div>
          {pNév && (
            <div className="he-fegyver-ikonok">
              <button type="button" className="he-ikon-btn" title="Méret" aria-label="Pajzs méret" onClick={() => onPopup('méret')}><Ikon név="szerkeszt" /></button>
            </div>
          )}
        </div>
        {pd && <PajzsStatok karakter={k} data={data} def={pd} pajzsFok={pajzsFok} />}
        {pNév && (
          // Pajzsrongáló / Pajzsbénító (md/068_01_03): manual, the Pajzs-VÉ levonás is in calcFogás.
          <div className="he-stat-halvany">
            <button type="button" className="he-stat-gomb" onClick={() => onPopup('rongálás')}>Rongálás <b>{k.pajzs.vé_levonás ? `-${k.pajzs.vé_levonás}` : 'nincs'}</b></button>
            {' · '}
            <button type="button" className="he-stat-gomb" onClick={() => onPopup('bénítás')}>Beakadt fegyver <b>{bénítás ? `-${bénítás.levonás}` : 'nincs'}</b></button>
          </div>
        )}
        {!pNév && <button type="button" className="he-add-select" onClick={() => onPopup('méret')}>+ Pajzs választása...</button>}
      </div>
    </section>
  );
}
