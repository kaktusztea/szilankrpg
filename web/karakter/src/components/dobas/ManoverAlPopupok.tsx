import type { Karakter, Session } from '../../engine/types';
import type { GameData } from '../../engine/data-loader';
import type { ModositoSor } from '../../engine/data-types';
import { extraHordozóNév, könnyítőHelyzetek, type KönnyítőHelyzet } from '../../engine/harc/manover';
import { előjeles } from '../../engine/utils';
import { Ikon } from '../common/Ikon';
import { PopupOverlay } from '../PopupOverlay';
import { SzitPicker, szitSzín } from './SzitPicker';
import type { ManőverFolyamat } from './useManoverFolyamat';
import './dobas.css';
import './manover-dobas.css';

/** The small popups that open over the Manőver popup. */

const EXTRA_PREFIX = 'fegyver_extra:';

/** Helyzetfüggő módosítók of the Ellenpróba. */
export function ManoverSzitPicker({ szit, karakter, session, data, onClose }: {
  szit: ManőverFolyamat['szit']; karakter: Karakter; session: Session; data: GameData; onClose: () => void;
}) {
  function sor({ érték, leírás, feltétel }: ModositoSor) {
    // Fegyver-extrából feloldott sor: a hordozó neve (aktív fegyver VAGY használt pajzs) CSAK akkor jelenik meg
    // zárójelben, ha ténylegesen hordozza az extrát - "Fegyver extra: … (Tőrkard)".
    const hordozó = feltétel?.startsWith(EXTRA_PREFIX)
      ? extraHordozóNév(feltétel.slice(EXTRA_PREFIX.length), karakter, session, data) : null;
    // A sentinel (99) NEM dobásmódosító, hanem „nem kísérelhető meg" jelző → tiltó (piros) ✖.
    const tiltó = érték === data.konstansok.manőver.sentinel_nem_kísérelhető;
    return {
      érték: tiltó ? <Ikon név="kudarc" /> : előjeles(érték),
      leírás: hordozó ? `${leírás} (${hordozó})` : leírás,
      className: szitSzín(tiltó ? -1 : érték),
    };
  }
  return <SzitPicker {...szit} sor={sor} onClose={onClose} />;
}

/** Az áldozat oldalán: melyik fázisok maradnak ki, és az ellen-MP. */
const ellenemLeírás = (h: KönnyítőHelyzet) =>
  `${h.manőver_könnyítés.kihagyott_fázisok.includes('V') ? 'Csak Ellenpróba' : 'Nincs Megakasztás'}, nincs ellen-MP`;

/** Passive side: which easing helyzet the opponent uses against me. */
export function ManoverEllenemPicker({ data, ellenem, onVálaszt, onClose }: {
  data: GameData; ellenem: KönnyítőHelyzet | null; onVálaszt: (h: KönnyítőHelyzet | null) => void; onClose: () => void;
}) {
  return (
    <PopupOverlay className="kep-prompt vallas-picker" onClose={onClose}>
      <label className="kep-prompt-label-bold-mb">Ellenem</label>
      <div className="kep-prompt-flex-col-list">
        {[null, ...könnyítőHelyzetek(data)].map(h => (
          <button key={h?.id ?? 'alap'} type="button" className={`he-field-btn${ellenem?.id === h?.id ? ' vallas-active' : ''}`}
            onClick={() => onVálaszt(h)}>
            <div>{h?.név ?? 'Alap'}</div>
            {h && <div className="he-fegyver-alcim">{ellenemLeírás(h)}</div>}
          </button>
        ))}
      </div>
    </PopupOverlay>
  );
}

/** Asked when an outside click would lose the phases played so far. */
export function ManoverMegszakitas({ onFolytat, onMegszakít }: { onFolytat: () => void; onMegszakít: () => void }) {
  return (
    <PopupOverlay onClose={onFolytat} centerText className="kep-prompt torles-megerosites">
      <label className="kep-prompt-label-bold">Megszakítod a manővert?</label>
      <span className="overlay-desc-dim">Az eddigi fázisok eredménye elvész, a Manőver Pontok megmaradnak.</span>
      <div className="manover-megszakitas-gombok">
        <button type="button" className="he-field-btn" onClick={onFolytat}>Folytatás</button>
        <button type="button" className="btn-halvany-veszely" onClick={onMegszakít}>Megszakítás</button>
      </div>
    </PopupOverlay>
  );
}

/** Manőver TÉ módosító infó (Végrehajtás fázis). */
export function ManoverTePopup({ módosító, standard, aktívTÉ, onClose }: { módosító: number; standard: number; aktívTÉ: number | null; onClose: () => void }) {
  return (
    <PopupOverlay className="kep-prompt manover-te-popup" onClose={onClose}>
      <label className="kep-prompt-label-bold-mb">Manőver TÉ módosító</label>
      <div className="manover-te-body">
        {módosító > 0 ? (
          <div className="manover-te-row">
            <span className="manover-te-src">Végrehajtás fázis (standard)</span>
            <span className="manover-te-val manover-szit-pos">+{módosító}</span>
          </div>
        ) : (
          <div className="manover-te-none">
            Ennél a manővernél <strong>nincs</strong> a szokásos <strong>+{standard} TÉ</strong> a Végrehajtásra - sima támadást dobsz.
          </div>
        )}
      </div>
      <div className="manover-te-sum">TÉ összesen: <strong>{(aktívTÉ ?? 0) + módosító}</strong></div>
    </PopupOverlay>
  );
}
