import type { GameData } from '../../engine/data-loader';

type Isten = GameData['tradiciok'][number]['altípusok'][number];

/** Gods grouped by pantheon (in the order of the data), by name within a group. */
export function PantheonLista({ istenek, aktív, onPick }: { istenek: Isten[]; aktív?: string; onPick: (név: string) => void }) {
  const pantheonok = [...new Set(istenek.map(i => i.pantheon || 'Egyéb'))];
  const név = (a: Isten, b: Isten) => a.név.localeCompare(b.név, 'hu');

  return (
    <>
      {pantheonok.map(pantheon => (
        <div key={pantheon} className="miszt-pantheon-group">
          <div className="miszt-section-label">{pantheon}</div>
          {istenek.filter(i => (i.pantheon || 'Egyéb') === pantheon).sort(név).map(isten => (
            <button key={isten.név} className={`he-field-btn${aktív === isten.név ? ' vallas-active' : ''}`} onClick={() => onPick(isten.név)}>
              {isten.név}
              {isten.leírás && <span className="kep-prompt-text-dim-sm"> - {isten.leírás}</span>}
            </button>
          ))}
        </div>
      ))}
    </>
  );
}
