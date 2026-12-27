import { useState } from 'react';
import { fortélyFok, fortélyFokkal, képzKulcs } from '../../engine/azonosito';
import type { GameData } from '../../engine/data-loader';
import { getMfFok, harciKepzDisplayName } from '../../engine/harc/harcertekek-helpers';
import { calcPancelValues, pajzsBénítás } from '../../engine/harc/pancel-calc';
import { lookupFegyver } from '../../engine/lookup';
import type { FegyverPeldany, Karakter, Kepzettseg, PajzsPeldany, PancelPeldany } from '../../engine/types';
import { tartomány } from '../../engine/utils';
import { FORTÉLY_FOK_VALUES } from '../../ui-constants';
import { HarciKepzettsegSzintPopup } from '../common/HarciKepzettsegSzintPopup';
import { ColumnPicker, FokRadios, IdeaSkala, type IdeaElőnézet } from '../common/PickerComponents';
import { TextInputPopup } from '../common/TextInputPopup';
import { DeleteConfirmPopup } from '../DeleteConfirmPopup';
import { árFormátum } from '../formatters';
import { PopupOverlay } from '../PopupOverlay';
import { fegyverKártyaÉrtékek, típusNév } from './fegyver-ar-calc';
import { PancelPopup } from './HarcertekekPancelPopup';
import type { FegyverMező, HarcértékPopup, PajzsMező } from './hooks';
import { fegyverMódosítva, fegyverNélkül, mesterfegyverrel, pajzsBénítással } from './karakter-modositok';

const MAX_BECENÉV_HOSSZ = 15;

interface PopupProps {
  data: GameData;
  karakter: Karakter;
  módosít: (változás: (k: Karakter) => Karakter) => void;
  /** Closes the popup (after a selection or without one); may return to the card's edit menu. */
  onClose: () => void;
}

/** Applies immediately; the popup stays open so other values can be tried (the preview updates). */
function IdeaPopup({ határ, idea, előnézet, onSelect, onClose }: {
  határ: number; idea: number; előnézet: IdeaElőnézet[]; onSelect: (idea: number) => void; onClose: () => void;
}) {
  return (
    <PopupOverlay onClose={onClose}>
      <label className="kep-prompt-text-center">Idea érték</label>
      <IdeaSkala minIdea={-határ} maxIdea={határ} current={idea} onSelect={onSelect} onKész={onClose} előnézet={előnézet} />
    </PopupOverlay>
  );
}

function fegyverElőnézet(k: Karakter, fegyver: FegyverPeldany, data: GameData): IdeaElőnézet[] {
  const def = lookupFegyver(data.fegyverek, fegyver.alap);
  if (!def) return [];
  const { TÉ, VÉ, SP, ideaHatás, ár } = fegyverKártyaÉrtékek(k, fegyver, def, data);
  const előnézet: IdeaElőnézet[] = [
    { címke: 'TÉ', érték: String(TÉ), változás: ideaHatás.TÉ },
    { címke: 'VÉ', érték: String(VÉ), változás: ideaHatás.VÉ },
    { címke: 'SP', érték: String(SP), változás: ideaHatás.SP },
  ];
  if (ár !== null) előnézet.push({ címke: 'Ár', érték: `${árFormátum(ár)}x` });
  return előnézet;
}

function páncélElőnézet(k: Karakter, data: GameData): IdeaElőnézet[] {
  const most = calcPancelValues(k, data);
  const ideaNélkül = calcPancelValues({ ...k, páncél: { ...k.páncél, idea: 0 } }, data);
  return [
    { címke: 'SFÉ F', érték: String(most.sfé_fizikai), változás: most.sfé_fizikai - ideaNélkül.sfé_fizikai },
    { címke: 'SFÉ E', érték: String(most.sfé_energia), változás: most.sfé_energia - ideaNélkül.sfé_energia },
    { címke: 'Ár', érték: `${árFormátum(most.ár)}x` },
  ];
}

function BecenévPopup({ kezdő, onMent, onClose }: { kezdő: string; onMent: (név: string) => void; onClose: () => void }) {
  const [szöveg, setSzöveg] = useState(kezdő);
  return (
    <TextInputPopup label={`Fegyver beceneve (max ${MAX_BECENÉV_HOSSZ}):`} value={szöveg} maxLength={MAX_BECENÉV_HOSSZ}
      onChange={setSzöveg} onConfirm={() => onMent(szöveg.trim())} onCancel={onClose} />
  );
}

function FegyverPopup({ idx, mező, data, karakter, módosít, onClose }: PopupProps & { idx: number; mező: FegyverMező }) {
  const { konstansok } = data;
  const fegyver = karakter.fegyverek[idx];
  /** Change and close. */
  const kész = (változás: (k: Karakter) => Karakter) => { módosít(változás); onClose(); };
  switch (mező) {
    case 'idea':
      return (
        <IdeaPopup határ={konstansok.fegyver_idea_plusz_minusz} idea={fegyver.idea} előnézet={fegyverElőnézet(karakter, fegyver, data)}
          onSelect={idea => módosít(k => fegyverMódosítva(k, idx, { idea }))} onClose={onClose} />
      );
    case 'mf':
      return (
        <PopupOverlay onClose={onClose}>
          <label className="kep-prompt-text-center">Mesterfegyver fok<br /><span className="overlay-desc-dim">{fegyver.név || fegyver.alap}</span></label>
          <FokRadios values={FORTÉLY_FOK_VALUES} current={getMfFok(data, karakter, fegyver.alap)} szín="fortely"
            onSelect={fok => kész(k => mesterfegyverrel(k, fegyver.alap, fok, data))} />
        </PopupOverlay>
      );
    case 'anyag':
      return (
        <PopupOverlay onClose={onClose}>
          <ColumnPicker options={konstansok.fegyver_anyagok.map(a => ({ value: a, label: a }))} current={fegyver.anyag}
            onSelect={anyag => kész(k => fegyverMódosítva(k, idx, { anyag }))} />
        </PopupOverlay>
      );
    case 'becenév':
      return <BecenévPopup kezdő={fegyver.név} onMent={név => kész(k => fegyverMódosítva(k, idx, { név }))} onClose={onClose} />;
    case 'törlés':
      return (
        <DeleteConfirmPopup label={típusNév(fegyver)} buttonText="Fegyver törlése"
          onConfirm={() => kész(k => fegyverNélkül(k, idx, data))} onClose={onClose} />
      );
  }
}

/** Options / current value / change of the shield's pickers. */
function pajzsVálasztó(mező: Exclude<PajzsMező, 'pajzshasználat'>, k: Karakter, data: GameData) {
  const pajzs = (patch: Partial<PajzsPeldany>) => (prev: Karakter): Karakter => ({ ...prev, pajzs: { ...prev.pajzs, ...patch } });
  switch (mező) {
    case 'méret':
      return {
        options: [{ value: '', label: '- nincs -' }, ...['kis', 'közepes', 'nagy'].map(m => ({ value: m, label: m }))],
        current: k.pajzs.méret,
        változás: (v: string) => pajzs({ méret: v }),
      };
    case 'rongálás':
      return {
        options: tartomány(0, data.konstansok.pajzs_max_vé_levonás).map(n => ({ value: String(n), label: n ? `Pajzs-VÉ -${n}` : '- ép -' })),
        current: String(k.pajzs.vé_levonás ?? 0),
        változás: (v: string) => pajzs({ vé_levonás: Number(v) || undefined }),
      };
    case 'bénítás': {
      const extrák = Object.values(data.fegyverExtrák).flatMap(({ id, név }) => {
        const bénítás = pajzsBénítás(data, id);
        return bénítás ? [{ value: id, label: `${név}: Pajzs-VÉ -${bénítás.levonás}, ${bénítás.helyzet}` }] : [];
      });
      return {
        options: [{ value: '', label: '- nincs (kihúzva) -' }, ...extrák],
        current: k.session.pajzs_bénítás ?? '',
        változás: (v: string) => (prev: Karakter) => pajzsBénítással(prev, v, data),
      };
    }
  }
}

function PajzsPopup({ mező, data, karakter, módosít, onClose }: PopupProps & { mező: PajzsMező }) {
  if (mező === 'pajzshasználat') {
    return (
      <PopupOverlay onClose={onClose}>
        <label className="kep-prompt-text-center">Pajzshasználat fortély fok</label>
        <FokRadios values={FORTÉLY_FOK_VALUES} current={fortélyFok(karakter.fortélyok, 'pajzshasználat')} szín="fortely"
          onSelect={fok => { módosít(k => ({ ...k, fortélyok: fortélyFokkal(k.fortélyok, 'pajzshasználat', fok) })); onClose(); }} />
      </PopupOverlay>
    );
  }
  const { options, current, változás } = pajzsVálasztó(mező, karakter, data);
  return (
    <PopupOverlay onClose={onClose}>
      <ColumnPicker wide options={options} current={current} onSelect={v => { módosít(változás(v)); onClose(); }} />
    </PopupOverlay>
  );
}

interface Props extends PopupProps {
  popup: HarcértékPopup;
  képzettségek: Kepzettseg[];
  setKépzettségek: React.Dispatch<React.SetStateAction<Kepzettseg[]>>;
}

/** The open popup of the Harcértékek fül. */
export function Popups({ popup, képzettségek, setKépzettségek, ...p }: Props) {
  const { data, karakter, módosít, onClose } = p;
  switch (popup.tárgy) {
    case 'fegyver':
      return <FegyverPopup {...p} idx={popup.idx} mező={popup.mező} />;
    case 'pajzs':
      return <PajzsPopup {...p} mező={popup.mező} />;
    case 'páncél': {
      const páncél = (patch: Partial<PancelPeldany>) => módosít(k => ({ ...k, páncél: { ...k.páncél, ...patch } }));
      if (popup.mező === 'idea') {
        const struktúra = data.konstansok.páncél_struktúrák.find(s => s.struktúra === karakter.páncél.alap);
        return (
          <IdeaPopup határ={struktúra?.idea_plusz_minusz ?? 0} idea={karakter.páncél.idea} előnézet={páncélElőnézet(karakter, data)}
            onSelect={idea => páncél({ idea })} onClose={onClose} />
        );
      }
      return (
        <PancelPopup mező={popup.mező} karakter={karakter} konstansok={data.konstansok} onClose={onClose}
          onUpdate={patch => { páncél(patch); onClose(); }}
          onMerevvért={fok => { módosít(k => ({ ...k, fortélyok: fortélyFokkal(k.fortélyok, 'merevvértviselet', fok) })); onClose(); }} />
      );
    }
    case 'képzettség':
      if (popup.mező === 'szint') {
        return <HarciKepzettsegSzintPopup data={data} kulcs={popup.kulcs} képzettségek={képzettségek} setKépzettségek={setKépzettségek} onDone={onClose} />;
      }
      return (
        <DeleteConfirmPopup label={harciKepzDisplayName(data, popup.kulcs)} buttonText="Képzettség törlése" onClose={onClose}
          onConfirm={() => { setKépzettségek(prev => prev.filter(kp => képzKulcs(kp) !== popup.kulcs)); onClose(); }} />
      );
  }
}
