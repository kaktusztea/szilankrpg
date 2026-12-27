import { harcértékVáltozásCímke } from './undo-cimke';
import { Ikon } from '../common/Ikon';
import type { Kepzettseg, PushUndo } from '../../engine/types';
import { fortélyFok } from '../../engine/azonosito';
import type { GameData } from '../../engine/data-loader';
import type { Karakter } from '../../engine/types';
import { usePopupState } from './hooks';
import './HarcertekekScreen.css';
import { useHint } from '../../hooks/useHint';
import { HmSection } from './HarcertekekHmSection';
import { HarciKepzettsegekSection } from './HarcertekekHarciKepzettsegekSection';
import { FegyverekSection } from './HarcertekekFegyverekSection';
import { PancelSection } from './HarcertekekPancelSection';
import { PajzsSection } from './HarcertekekPajzsSection';
import { Popups } from './HarcertekekPopups';

interface Props {
  data: GameData;
  karakter: Karakter;
  setKarakter: React.Dispatch<React.SetStateAction<Karakter | null>>;
  pushUndo: PushUndo;
  képzettségek: Kepzettseg[];
  setKépzettségek: React.Dispatch<React.SetStateAction<Kepzettseg[]>>;
  gameMode: boolean;
}

export function HarcertekekScreen({ data, karakter, setKarakter, pushUndo, képzettségek, setKépzettségek, gameMode }: Props) {
  const { hint, hintType, showHint } = useHint();

  // Undo-wrapping setKarakter for sections that don't use explicit patches (fegyverek, páncél)
  const undoSetKarakter: React.Dispatch<React.SetStateAction<Karakter | null>> = (updater) => {
    // Label says what changed (the updater is pure, so evaluating it here for the label is safe)
    const next = typeof updater === 'function' ? updater(karakter) : updater;
    pushUndo(harcértékVáltozásCímke(karakter, next));
    setKarakter(updater);
  };

  const módosít = (változás: (k: Karakter) => Karakter) => undoSetKarakter(prev => prev && változás(prev));

  const { popup, nyit, zár } = usePopupState();

  const merevvertFok = fortélyFok(karakter.fortélyok, 'merevvértviselet');
  const pajzsFok = fortélyFok(karakter.fortélyok, 'pajzshasználat');

  return (
    <div className="screen harcertekek-screen">
      <h2><Ikon név="pajzs" /> Harcértékek</h2>

      <HmSection data={data} karakter={karakter} setKarakter={setKarakter} pushUndo={pushUndo} gameMode={gameMode} />

      <HarciKepzettsegekSection
        data={data} karakter={karakter} képzettségek={képzettségek} setKépzettségek={setKépzettségek}
        gameMode={gameMode} onDeleteKepz={kulcs => nyit({ tárgy: 'képzettség', kulcs, mező: 'törlés' })}
        onKepzSzint={kulcs => nyit({ tárgy: 'képzettség', kulcs, mező: 'szint' })}
      />

      <FegyverekSection data={data} karakter={karakter} setKarakter={undoSetKarakter} gameMode={gameMode} onPopup={nyit} />

      <PancelSection data={data} karakter={karakter} módosít={módosít} merevvertFok={merevvertFok} showHint={showHint}
        onPopup={(mező, vissza) => nyit({ tárgy: 'páncél', mező }, vissza)} />

      <PajzsSection data={data} karakter={karakter} pajzsFok={pajzsFok} onPopup={mező => nyit({ tárgy: 'pajzs', mező })} />

      {popup && (
        <Popups popup={popup} data={data} karakter={karakter} módosít={módosít} onClose={zár}
          képzettségek={képzettségek} setKépzettségek={setKépzettségek} />
      )}

      {hint && <div className={`he-hint${hintType === 'info' ? ' he-hint-info' : ''}`}>{hint}</div>}
    </div>
  );
}
