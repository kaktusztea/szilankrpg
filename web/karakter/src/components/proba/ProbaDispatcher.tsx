import type { Karakter } from '../../engine/types';
import type { GameData } from '../../engine/data-loader';
import { képzKulcs, képzettségTeljesNév, findDef } from '../../engine/azonosito';
import { képzettségPróbaKontextus, tulajdonságPróbaKontextus } from '../../engine/proba/proba-allapot';
import { TulajdonsagProbaPopup } from './TulajdonsagProbaPopup';
import { KepzettsegProbaPopup } from './KepzettsegProbaPopup';

/** Melyik próbát indítja a dispatcher (Próba-hub, Tulajdonságok fül). */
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
  /** Kiterjesztő fortély kézi felülbírálása (Tulajdonságok fül); hiányában (hub) nem szerkeszthető. */
  onToggleNegál?: (képzettségKulcs: string, fortélyId: string) => void;
  onClose: () => void;
}

/**
 * A közös képzettségpróba-popup bekötése egy adott képzettség-kulcsra (felvett / képzetlen / '' = általános képzetlen).
 * The context is the same builder the headless sim uses (engine/proba/proba-allapot.ts).
 */
function képzettségPopup(kulcs: string, szint: number, képzetlen: boolean, { data, karakter, onToggleNegál, onClose }: Props) {
  const ctx = képzettségPróbaKontextus(karakter, data, kulcs, szint, képzetlen);
  if (!ctx) return null;
  return (
    <KepzettsegProbaPopup
      {...ctx}
      képzettségNév={kulcs === '' ? 'Képzetlen próba' : képzettségTeljesNév(kulcs, data)}
      kepzettsegDefs={data.kepzettsegDefs}
      // Only a multi-instance fortély's extension can be overridden by hand.
      többszörösNevek={new Set(data.fortelySummaries.filter(d => d.többszörös_típus !== '').map(d => d.id))}
      onToggleNegál={fortélyId => onToggleNegál?.(kulcs, fortélyId)}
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

  // Képzetlen próba: általános (képzettségtől független) - szint 0, k10 vs célszám, a -3-at a popup
  // belső "Fizikai képzettség" kapcsolója vezérli (KM dönti el; §030_06_01). Nincs képzettség-választó.
  return képzettségPopup('', 0, true, props);
}
