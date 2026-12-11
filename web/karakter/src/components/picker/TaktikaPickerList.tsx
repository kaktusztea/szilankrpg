import { Ikon } from '../common/Ikon';
import type { GameData } from '../../engine/data-loader';
import type { Karakter, Session } from '../../engine/types';
import { taktikaTiltásOka } from '../../engine/taktika/taktika-megkotes';
import { kötelezőTaktikaOka } from '../../engine/taktika/kotelezo-taktika';
import { formatFokMods, területIllik, type HarcTerület } from '../../engine/taktika/taktika-helpers';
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

export function TaktikaPickerList({ data, karakter, session, onAddSimple, onFokválasztó, onRemove, terület }: Props) {
  const toggle = !!onRemove;
  const pinned = (data.konstansok.rögzített_taktikák ?? []) as string[];
  const items = data.taktikak
    // Add-only módban az aktívak kiszűrve; toggle-módban mind látszik (aktív/felvehető/tiltott).
    .filter(t => toggle || !session.aktív_taktikák.some(a => a.név === t.név))
    .filter(t => területIllik(t.csoport, terület) && !(terület && t.oldal === 'védő'))
    .map(t => {
      const aktív = session.aktív_taktikák.some(a => a.név === t.név);
      // Toggle-módban a nem-aktív, de nem-engedélyezett taktikák halványan/letiltva (okkal: kizárás/megkötés).
      const tiltásOk = toggle && !aktív ? taktikaTiltásOka(t.név, session, karakter, data) : null;
      // Státusz által kötelező taktika: zárolt (nem kapcsolható ki, a foka nem állítható).
      const kötelezőOk = aktív ? kötelezőTaktikaOka(t.név, session, karakter, data) : null;
      return { t, aktív, tiltásOk, kötelezőOk };
    })
    .sort((x, y) => {
      const a = x.t, b = y.t;
      // Távharci taktikák mindig a végére kerülnek
      const aRemote = a.csoport === 'távharc' ? 1 : 0;
      const bRemote = b.csoport === 'távharc' ? 1 : 0;
      if (aRemote !== bRemote) return aRemote - bRemote;
      // Within a section: active first, then selectable, then forbidden (collapsed)
      const rang = (i: typeof x) => i.aktív ? 0 : i.tiltásOk !== null ? 2 : 1;
      if (rang(x) !== rang(y)) return rang(x) - rang(y);
      const aPin = pinned.indexOf(a.név), bPin = pinned.indexOf(b.név);
      if (aPin >= 0 && bPin >= 0) return aPin - bPin;
      if (aPin >= 0) return -1;
      if (bPin >= 0) return 1;
      return a.név.localeCompare(b.név, 'hu');
    });

  let tavharcHeaderShown = false;

  return <>
    {items.map(({ t, aktív, tiltásOk, kötelezőOk }) => {
      const showHeader = t.csoport === 'távharc' && !tavharcHeaderShown && !terület;
      if (showHeader) tavharcHeaderShown = true;
      const tiltott = tiltásOk !== null || kötelezőOk !== null;
      // Forbidden, not active: collapsed to its name only
      const csukott = tiltásOk !== null;
      return <div key={t.név}>
        {showHeader && <div className="manover-category-label aktiv-picker-tavharc-header"><Ikon név="távharc" /> Távharci taktikák</div>}
        {/* Forbidden (combo / restriction): really disabled, collapsed to the name */}
        <button type="button" disabled={tiltott}
          className={`aktiv-picker-item${aktív ? ' aktiv-picker-item-active-accent' : ''}${tiltott ? ' aktiv-picker-item-disabled-inline' : ''}`}
          onClick={() => {
            if (aktív) { onRemove?.(t.név); return; }
            if (t.fokozatos) onFokválasztó(t.név);
            else onAddSimple(t.név);
          }}>
          <span className="aktiv-picker-item-name">{aktív ? <><Ikon név="pipa" /> </> : null}{t.név}{t.fokozatos ? <> <Ikon név="fokozatos" /></> : null}</span>
          {!csukott && <>
          <span className="aktiv-picker-item-details">
            {t.fokozatos && t.fokok
              ? t.fokok.map(f => `${f.fok}: ${formatFokMods(f)}`).join(' | ')
              : t.módosítók ? Object.entries(t.módosítók).filter(([, v]) => v !== 0).map(([k, v]) => `${k}: ${(v as number) > 0 ? '+' : ''}${v}`).join(', ') : ''}
          </span>
          {kötelezőOk && <span className="aktiv-picker-item-tiltas"><Ikon név="zár" /> kötelező: {kötelezőOk}</span>}
          {t.megjegyzés && <span className="aktiv-picker-item-hatas">{t.megjegyzés}</span>}
          </>}
        </button>
      </div>;
    })}
  </>;
}
