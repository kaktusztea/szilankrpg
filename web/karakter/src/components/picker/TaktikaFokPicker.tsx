import type { GameData } from '../../engine/data-loader';
import type { Karakter, Session } from '../../engine/types';
import { getExtraFokok, formatFokMods } from '../../engine/taktika/taktika-helpers';
import { taktikaDef } from '../../engine/lookup';
import { véTúllép } from '../../engine/taktika/taktika-megkotes';
import './picker.css';

interface Props {
  fokválasztó: string;
  data: GameData;
  karakter: Karakter;
  session: Session;
  onSelect: (fok: number, isNew: boolean) => void;
}

export function TaktikaFokPicker({ fokválasztó, data, karakter, session, onSelect }: Props) {
  const def = taktikaDef(data, fokválasztó);
  if (!def?.fokok) return null;
  const existing = session.aktív_taktikák.findIndex(a => a.név === fokválasztó);
  const fokok = getExtraFokok(def, karakter, data);
  const maxBaseFok = def.fokok[def.fokok.length - 1].fok;
  const mások = session.aktív_taktikák.filter(a => a.név !== fokválasztó);

  return <>
    {fokok.map(f => {
      const tiltott = véTúllép(mások, fokválasztó, f.fok, data);
      return <div key={f.fok}
        className={`aktiv-picker-item${existing >= 0 && session.aktív_taktikák[existing].fok === f.fok ? ' active' : ''}${tiltott ? ' aktiv-picker-item-disabled-inline' : ''}`}
        onClick={() => { if (!tiltott) onSelect(f.fok, existing < 0); }}>
        <span className="aktiv-picker-item-name">{f.fok}. fok{f.fok > maxBaseFok && <span className="aktiv-extra-fok-dot">●</span>}</span>
        <span className="aktiv-picker-item-details">{formatFokMods(f)}</span>
        {tiltott && <span className="aktiv-picker-item-hatas">VÉ-eltolás ±{data.konstansok.taktika_vé_eltolás_limit} fölé menne</span>}
        {f.hatások?.length ? <span className="aktiv-picker-item-hatas">{f.hatások.map(h => h.megjegyzés || `${h.mód} ${h.érték ?? ''} ${h.cél}`).join(', ')}</span> : null}
      </div>;
    })}
  </>;
}
