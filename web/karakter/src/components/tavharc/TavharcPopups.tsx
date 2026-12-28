import type { Dispatch, SetStateAction } from 'react';
import { fortélyFokkal, képzKulcs } from '../../engine/azonosito';
import type { GameData } from '../../engine/data-loader';
import { harciKepzDisplayName } from '../../engine/harc/harcertekek-helpers';
import { getMfFok } from '../../engine/tavharc/mesterfegyver-calc';
import { távfegyverStatok, type AktívTávfegyverÉrtékek } from '../../engine/tavharc/tavfegyver-ertekek';
import type { Karakter, Session } from '../../engine/types';
import { FORTÉLY_FOK_VALUES } from '../../ui-constants';
import { HarciKepzettsegSzintPopup } from '../common/HarciKepzettsegSzintPopup';
import { IdeaSkala } from '../common/PickerComponents';
import { DeleteConfirmPopup } from '../DeleteConfirmPopup';
import { PopupOverlay } from '../PopupOverlay';
import { CelzoDobas } from './CelzoDobas';
import { TávolságPicker } from './TavolsagPicker';
import type { TavharcPopup, TavharcProps } from './types';

type SetKarakter = TavharcProps['setKarakter'];

const mesterfegyverrel = (k: Karakter, alap: string, fok: number) => fortélyFokkal(k.fortélyok, 'mesterfegyver', fok, [alap]);

function MesterfegyverPopup({ karakter, alap, setKarakter, onClose }: { karakter: Karakter; alap: string; setKarakter: SetKarakter; onClose: () => void }) {
  const jelenlegi = getMfFok(karakter, alap);
  function választ(fok: number) {
    setKarakter(prev => prev && { ...prev, fortélyok: mesterfegyverrel(prev, alap, fok) });
    onClose();
  }
  return (
    <PopupOverlay onClose={onClose}>
      <label className="kep-prompt-text-center">Mesterfegyver fok<br /><span className="overlay-desc-dim">{alap}</span></label>
      <div className="kep-prompt-flex-fok">
        {FORTÉLY_FOK_VALUES.map(fok => (
          <button key={fok} type="button" className={`fort-fok-btn szin-fortely${jelenlegi === fok ? ' active' : ''}`} onClick={() => választ(fok)}>{fok}</button>
        ))}
      </div>
    </PopupOverlay>
  );
}

/** Idea of a taken weapon, with a preview of the CÉ it gives. */
function IdeaPopup({ karakter, session, data, idx, setKarakter, onClose }: {
  karakter: Karakter; session: Session; data: GameData; idx: number; setKarakter: SetKarakter; onClose: () => void;
}) {
  const határ = data.konstansok.fegyver_idea_plusz_minusz;
  const { cé, ideaCÉ } = távfegyverStatok(karakter, session, data, idx);
  const állít = (idea: number) => setKarakter(prev => (
    prev ? { ...prev, távfegyverek: prev.távfegyverek.map((tf, i) => (i === idx ? { ...tf, idea } : tf)) } : prev
  ));
  return (
    <PopupOverlay onClose={onClose}>
      <label className="kep-prompt-text-center">Idea érték</label>
      <IdeaSkala minIdea={-határ} maxIdea={határ} current={karakter.távfegyverek[idx].idea} onSelect={állít} onKész={onClose}
        előnézet={[{ címke: 'CÉ', érték: String(cé), változás: ideaCÉ }]} />
    </PopupOverlay>
  );
}

/** Takes off a ranged weapon with its Mesterfegyver; the active selection moves on only when the active one goes. */
function fegyverNélkül(k: Karakter, idx: number): Karakter {
  const { id, alap } = k.távfegyverek[idx];
  const távfegyverek = k.távfegyverek.filter((_, i) => i !== idx);
  const session = k.session.aktív_távfegyver === id ? { ...k.session, aktív_távfegyver: távfegyverek[0]?.id ?? '' } : k.session;
  return { ...k, távfegyverek, fortélyok: mesterfegyverrel(k, alap, 0), session };
}

interface Props extends TavharcProps {
  popup: TavharcPopup;
  onClose: () => void;
  értékek: AktívTávfegyverÉrtékek;
  vé: number;
  távolság: number;
  setTávolság: Dispatch<SetStateAction<number>>;
}

/** The open popup of the Távharc fül. */
export function TavharcPopups({ popup, onClose, értékek, vé, távolság, setTávolság, setKarakter, képzettségek, setKépzettségek, ...sp }: Props) {
  const { karakter, session, data } = sp;
  switch (popup.típus) {
    case 'mesterfegyver':
      return <MesterfegyverPopup karakter={karakter} alap={karakter.távfegyverek[popup.idx].alap} setKarakter={setKarakter} onClose={onClose} />;
    case 'idea':
      return <IdeaPopup karakter={karakter} session={session} data={data} idx={popup.idx} setKarakter={setKarakter} onClose={onClose} />;
    case 'fegyver_törlése':
      return (
        <DeleteConfirmPopup label={karakter.távfegyverek[popup.idx].alap} buttonText="Távfegyver törlése" onClose={onClose}
          onConfirm={() => { setKarakter(prev => prev && fegyverNélkül(prev, popup.idx)); onClose(); }} />
      );
    case 'harcmodor_szint':
      return <HarciKepzettsegSzintPopup data={data} kulcs={popup.kulcs} képzettségek={képzettségek} setKépzettségek={setKépzettségek} onDone={onClose} />;
    case 'harcmodor_törlése':
      return (
        <DeleteConfirmPopup label={harciKepzDisplayName(data, popup.kulcs)} buttonText="Képzettség törlése" onClose={onClose}
          onConfirm={() => { setKépzettségek(prev => prev.filter(kp => képzKulcs(kp) !== popup.kulcs)); onClose(); }} />
      );
    case 'távolság':
      return (
        <PopupOverlay onClose={onClose}>
          <TávolságPicker távolság={távolság} osztó={értékek.bontás.osztó} onChange={setTávolság} />
        </PopupOverlay>
      );
    case 'célzó':
      return <CelzoDobas {...sp} értékek={értékek} vé={vé} onClose={onClose} />;
  }
}
