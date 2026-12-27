import type { GameData } from '../../engine/data-loader';
import type { Karakter } from '../../engine/types';
import { képzettségNév, képzettségSzint, fortélyNév } from '../../engine/azonosito';
import { fortélyDef } from '../../engine/lookup';
import { tartomány } from '../../engine/utils';
import { FokPickerPopup } from '../common/FokPickerPopup';
import { FortélyFelvétel } from '../common/FortelyFelvetel';
import { DeleteConfirmPopup } from '../DeleteConfirmPopup';
import type { MisztikusActions } from './useMisztikusPopups';
import { MagiaAkarataPopup } from './popups/MagiaAkarataPopup';
import { SzintPickerPopup, TextPromptPopup, TradícióPickerPopup, AltípusPickerPopup } from './popups';

interface Props {
  data: GameData;
  karakter: Karakter;
  actions: MisztikusActions;
}

export function MisztikusPopups({ data, karakter, actions }: Props) {
  const { popup, setPopup, zár } = actions;
  const { képzettségek, fortélyok } = karakter;

  switch (popup?.fajta) {
    case 'szint':
      return (
        <SzintPickerPopup kulcs={popup.kulcs} név={képzettségNév(popup.kulcs, data)}
          currentSzint={képzettségSzint(képzettségek, popup.kulcs)} maxSzint={data.konstansok.arányok.képzettség_max_szint}
          onPick={szint => actions.szintVálasztva(popup.kulcs, szint)} onClose={zár} />
      );
    case 'törlés':
      return (
        <DeleteConfirmPopup label={képzettségNév(popup.kulcs, data)} buttonText="Képzettség törlése"
          onConfirm={() => actions.képzettségTörlése(popup.kulcs)} onClose={zár} />
      );
    case 'név':
      return (
        <TextPromptPopup target={képzettségNév(popup.id, data)}
          onConfirm={név => actions.képzettségFelvétele(`${popup.id}/${név}`)} onClose={zár} />
      );
    case 'tradíció':
      return (
        <TradícióPickerPopup opciók={data.tradiciok}
          onPick={actions.tradícióVálasztva} onPickAltípus={tradíció => setPopup({ fajta: 'altípus', tradíció })} onClose={zár} />
      );
    case 'altípus':
      return (
        <AltípusPickerPopup tradícióNév={popup.tradíció} opciók={data.tradiciok}
          onPick={actions.tradícióVálasztva} onClose={() => setPopup({ fajta: 'tradíció' })} />
      );
    case 'fortélyFelvétel':
      return (
        <FortélyFelvétel def={popup.def} felvettElemek={fortélyok.filter(f => f.id === popup.def.id).map(f => f.elem)}
          onDone={actions.fortélyHozzáadva} onCancel={zár} />
      );
    case 'fortélyFok': {
      const { id, fok } = fortélyok[popup.idx];
      return (
        <FokPickerPopup label={`${fortélyNév(id, data)} - fok:`} values={tartomány(1, fortélyDef(data, id)?.maxfok ?? 1)} current={fok}
          szín="fortely" onSelect={új => actions.fokVálasztva(popup.idx, új)} onClose={zár} />
      );
    }
    case 'fortélyTörlés': {
      const { id, elem } = fortélyok[popup.idx];
      const név = fortélyNév(id, data);
      return (
        <DeleteConfirmPopup label={elem ? `${név} - ${elem}` : név} buttonText="Fortély törlése"
          leírás="Minden foka törlődik. A visszavonás listából visszahozható."
          onConfirm={() => actions.fortélyTörlése(popup.idx)} onClose={zár} />
      );
    }
    case 'mágiaAkarata':
      return (
        <MagiaAkarataPopup önuralom={karakter.tulajdonságok.önuralom} aurahangolás={képzettségSzint(képzettségek, 'arkánum_aurahangolás')}
          aura={data.konstansok.aura} onClose={zár} />
      );
    default:
      return null;
  }
}
