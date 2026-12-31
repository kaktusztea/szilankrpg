import { Ikon } from '../common/Ikon';
import type { GameData } from '../../engine/data-loader';
import type { TaktikaEntry } from '../../engine/data-types';
import type { Karakter, Session } from '../../engine/types';
import { taktikaTiltásOka } from '../../engine/taktika/taktika-megkotes';
import { kötelezőTaktikaOka } from '../../engine/taktika/kotelezo-taktika';
import { formatFokMods, területIllik, type HarcTerület } from '../../engine/taktika/taktika-helpers';
import { előjeles } from '../../engine/utils';
import './picker.css';

interface Props {
  data: GameData;
  karakter: Karakter;
  session: Session;
  onAddSimple: (név: string) => void;
  onFokválasztó: (név: string) => void;
  /** Toggle-mód: ha adott, az aktív taktikák is megjelennek (kattintásra kikapcsolás).
   * Ha nincs, az add-only viselkedés marad (az aktívak kiszűrve). */
  onRemove?: (név: string) => void;
  /** Csak az adott terület taktikái (Támadó: közelharc, Célzó: távharc); nincs = mind (Aktív fül). */
  terület?: HarcTerület;
}

interface Tétel {
  t: TaktikaEntry;
  aktív: boolean;
  /** Why it cannot be switched on (exclusion / restriction). */
  tiltásOk: string | null;
  /** Why it cannot be switched off (a státusz / another taktika makes it compulsory). */
  kötelezőOk: string | null;
}

/** Távharci taktikák last; within a section active first, then selectable, then forbidden; then the pinned ones, then by name. */
function sorrend(rögzített: string[]) {
  const állapotRang = ({ aktív, tiltásOk }: Tétel) => {
    if (aktív) return 0;
    return tiltásOk === null ? 1 : 2;
  };
  const rögzítettRang = (név: string) => {
    const hely = rögzített.indexOf(név);
    return hely >= 0 ? hely : rögzített.length;
  };
  return (x: Tétel, y: Tétel) =>
    Number(x.t.csoport === 'távharc') - Number(y.t.csoport === 'távharc')
    || állapotRang(x) - állapotRang(y)
    || rögzítettRang(x.t.név) - rögzítettRang(y.t.név)
    || x.t.név.localeCompare(y.t.név, 'hu');
}

function módosítóSzöveg(t: TaktikaEntry): string {
  if (t.fokozatos && t.fokok) return t.fokok.map(f => `${f.fok}: ${formatFokMods(f)}`).join(' | ');
  return Object.entries(t.módosítók ?? {}).filter(([, v]) => v !== 0).map(([k, v]) => `${k}: ${előjeles(v)}`).join(', ');
}

export function TaktikaPickerList({ data, karakter, session, onAddSimple, onFokválasztó, onRemove, terület }: Props) {
  const toggle = !!onRemove;
  const aktívak = new Set(session.aktív_taktikák.map(a => a.név));
  const tételek = data.taktikak
    // Add-only módban az aktívak kiszűrve; toggle-módban mind látszik (aktív/felvehető/tiltott).
    .filter(t => toggle || !aktívak.has(t.név))
    .filter(t => területIllik(t.csoport, terület) && !(terület && t.oldal === 'védő'))
    .map((t): Tétel => {
      const aktív = aktívak.has(t.név);
      return {
        t, aktív,
        tiltásOk: toggle && !aktív ? taktikaTiltásOka(t.név, session, karakter, data) : null,
        kötelezőOk: aktív ? kötelezőTaktikaOka(t.név, session, karakter, data) : null,
      };
    })
    .sort(sorrend(data.konstansok.rögzített_taktikák));
  const elsőTávharci = tételek.findIndex(({ t }) => t.csoport === 'távharc');

  function kattintás({ t, aktív }: Tétel) {
    if (aktív) onRemove?.(t.név);
    else if (t.fokozatos) onFokválasztó(t.név);
    else onAddSimple(t.név);
  }

  return <>
    {tételek.map((tétel, i) => (
      <div key={tétel.t.név}>
        {i === elsőTávharci && !terület && (
          <div className="manover-category-label aktiv-picker-tavharc-header"><Ikon név="távharc" /> Távharci taktikák</div>
        )}
        <TaktikaGomb tétel={tétel} onClick={() => kattintás(tétel)} />
      </div>
    ))}
  </>;
}

/** One taktika. A forbidden one is really disabled and collapsed to its name. */
function TaktikaGomb({ tétel: { t, aktív, tiltásOk, kötelezőOk }, onClick }: { tétel: Tétel; onClick: () => void }) {
  const tiltott = tiltásOk !== null || kötelezőOk !== null;
  return (
    <button type="button" disabled={tiltott} onClick={onClick}
      className={`aktiv-picker-item${aktív ? ' aktiv-picker-item-active-accent' : ''}${tiltott ? ' aktiv-picker-item-disabled-inline' : ''}`}>
      <span className="aktiv-picker-item-name">
        {aktív && <><Ikon név="pipa" /> </>}{t.név}{t.fokozatos && <> <Ikon név="fokozatos" /></>}
      </span>
      {tiltásOk === null && <>
        <span className="aktiv-picker-item-details">{módosítóSzöveg(t)}</span>
        {kötelezőOk && <span className="aktiv-picker-item-tiltas"><Ikon név="zár" /> kötelező: {kötelezőOk}</span>}
        {t.megjegyzés && <span className="aktiv-picker-item-hatas">{t.megjegyzés}</span>}
      </>}
    </button>
  );
}
