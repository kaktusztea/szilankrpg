import type { Karakter } from '../engine/types';
import type { GameData } from '../engine/data-loader';
import { képzKulcs, findDef } from '../engine/azonosito';
import { képzettségPróbaKontextus, tulajdonságPróbaKontextus } from '../engine/proba/proba-allapot';
import { TulajdonsagProbaPopup } from './tulajdonsagok/TulajdonsagProbaPopup';
import { KepzettsegProbaPopup } from './tulajdonsagok/KepzettsegProbaPopup';
import { getDisplayName } from './tulajdonsagok/helpers';

/** Próba-hub cél: melyik próbát indítja a dispatcher. */
export type ProbaCél =
  | { típus: 'tulajdonság'; kulcs: string }
  | { típus: 'képzettség'; idx: number }
  /** Not-taken skill rolled untrained (NJK mode: the GM can reach every skill). */
  | { típus: 'képzetlen_képzettség'; kulcs: string }
  | { típus: 'képzetlen' };

interface Props {
  cél: ProbaCél;
  data: GameData;
  karakter: Karakter;
  többszörösNevek: ReadonlySet<string>;
  onClose: () => void;
}

/**
 * A közös képzettségpróba-popup bekötése egy adott képzettség-kulcsra (felvett / képzetlen / '' = általános képzetlen).
 * The context is the same builder the headless sim uses (engine/proba/proba-allapot.ts).
 */
function képzettségPopup(kulcs: string, szint: number, képzetlen: boolean, { data, karakter, többszörösNevek, onClose }: Props) {
  const ctx = képzettségPróbaKontextus(karakter, data, kulcs, szint, képzetlen);
  if (!ctx) return null;
  return (
    <KepzettsegProbaPopup
      {...ctx}
      képzettségNév={kulcs === '' ? 'Képzetlen próba' : getDisplayName(kulcs, data.kepzettsegDefs)}
      kepzettsegDefs={data.kepzettsegDefs}
      többszörösNevek={többszörösNevek}
      onToggleNegál={() => { /* a hubból nem szerkesztjük a negálást */ }}
      dobásKomment={findDef(kulcs, data.kepzettsegDefs)?.dobás_komment || []}
      tulajdonságSorrend={data.konstansok.tulajdonság_sorrend}
      onClose={onClose}
    />
  );
}

export function ProbaDispatcher(props: Props) {
  const { cél, data, karakter, onClose } = props;

  if (cél.típus === 'tulajdonság') {
    return <TulajdonsagProbaPopup {...tulajdonságPróbaKontextus(karakter, data, cél.kulcs)} onClose={onClose} />;
  }

  if (cél.típus === 'képzettség') {
    const kp = karakter.képzettségek[cél.idx];
    if (!kp) { onClose(); return null; }
    return képzettségPopup(képzKulcs(kp), kp.szint, false, props);
  }

  if (cél.típus === 'képzetlen_képzettség') return képzettségPopup(cél.kulcs, 0, true, props);

  // Képzetlen próba: általános (képzettségtől független) - szint 0, k10 vs célszám, a +3-at a popup
  // belső "Fizikai képzettség" kapcsolója vezérli (KM dönti el; §030_06_01). Nincs képzettség-választó.
  return képzettségPopup('', 0, true, props);
}
