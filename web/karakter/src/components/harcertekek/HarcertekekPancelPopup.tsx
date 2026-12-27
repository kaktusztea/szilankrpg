import type { ReactNode } from 'react';
import { fortélyFok } from '../../engine/azonosito';
import type { KonstansokRaw } from '../../engine/data-types';
import type { Karakter, PancelPeldany } from '../../engine/types';
import { tartomány } from '../../engine/utils';
import { FORTÉLY_FOK_VALUES } from '../../ui-constants';
import { ColumnPicker, FokRadios } from '../common/PickerComponents';
import { PopupOverlay } from '../PopupOverlay';
import type { PáncélMező } from './hooks';

type Mező = Exclude<PáncélMező, 'idea'>;

interface Props {
  mező: Mező;
  karakter: Karakter;
  konstansok: KonstansokRaw;
  onUpdate: (patch: Partial<PancelPeldany>) => void;
  onMerevvért: (fok: number) => void;
  /** Tap outside / Escape without a selection. */
  onClose: () => void;
}

// Header of each armour field picker (what is being set)
const CÍMEK: Record<Mező, ReactNode> = {
  struktúra: 'Struktúra', fémalapanyag: 'Fémalapanyag', kidolgozottság: 'Kidolgozottság', méret: 'Méret',
  végtagvédettség: <>Végtagvédettség<br /><span className="overlay-desc-dim">(csatolt darab)</span></>, rongálódás: 'Rongálódás',
  merevvért: 'Merevvértviselet fortély fok',
};

const opciók = (értékek: string[]) => értékek.map(v => ({ value: v, label: v }));

function Választó({ mező, karakter: { páncél, fortélyok }, konstansok, onUpdate, onMerevvért }: Omit<Props, 'onClose'>) {
  switch (mező) {
    case 'struktúra':
      return (
        <ColumnPicker wide current={páncél.alap}
          options={[{ value: '', label: '- nincs -' }, ...opciók(konstansok.páncél_struktúrák.map(s => s.struktúra))]}
          onSelect={alap => onUpdate({ alap, fémalapanyag: '', idea: 0 })} />
      );
    case 'fémalapanyag': {
      const anyagok = konstansok.páncél_fémalapanyagok.map(a => a.anyag);
      return <ColumnPicker options={opciók(anyagok)} current={páncél.fémalapanyag || anyagok[0]} onSelect={fémalapanyag => onUpdate({ fémalapanyag })} />;
    }
    case 'kidolgozottság':
      return (
        <ColumnPicker options={opciók(Object.keys(konstansok.páncél_csatolt_tag_mgt.hajlékonyvért_nem_fém))} current={páncél.kidolgozottság}
          onSelect={kidolgozottság => onUpdate({ kidolgozottság })} />
      );
    case 'méret':
      return (
        <ColumnPicker wide options={opciók(konstansok.páncél_méret_illeszkedés.map(m => m.fokozat))} current={páncél.méret_illeszkedés}
          onSelect={méret_illeszkedés => onUpdate({ méret_illeszkedés })} />
      );
    case 'végtagvédettség':
      return (
        <FokRadios values={tartomány(0, konstansok.páncél_max_végtagvédettség)} current={páncél.végtagvédettség}
          onSelect={végtagvédettség => onUpdate({ végtagvédettség })} />
      );
    case 'rongálódás':
      return (
        <FokRadios values={tartomány(0, konstansok.páncél_max_rongálódás)} current={páncél.rongálódás}
          onSelect={rongálódás => onUpdate({ rongálódás })} />
      );
    case 'merevvért':
      return <FokRadios values={FORTÉLY_FOK_VALUES} current={fortélyFok(fortélyok, 'merevvértviselet')} onSelect={onMerevvért} szín="fortely" />;
  }
}

/** Picker of one armour field. */
export function PancelPopup({ onClose, ...p }: Props) {
  return (
    <PopupOverlay onClose={onClose}>
      <label className="kep-prompt-text-center">{CÍMEK[p.mező]}</label>
      <Választó {...p} />
    </PopupOverlay>
  );
}
