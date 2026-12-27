import { useState } from 'react';
import { Ikon } from '../common/Ikon';
import { képzettségNév, képzettségSzint, TRADÍCIÓ_ID, findDef } from '../../engine/azonosito';
import { buildFortélyFokok } from '../../engine/proba/kepzettseg-proba-calc';
import { evaluate, buildContext } from '../../engine/reactive';
import { useHint } from '../../hooks/useHint';
import { HINT_DURATION_MS } from '../../ui-constants';
import type { MisztikusScreenProps, SectionContext } from './types';
import { useMisztikusPopups } from './useMisztikusPopups';
import { AuraPanel } from './AuraPanel';
import { TradícióSection } from './TradicioSection';
import { ArkánumokSection } from './ArkanumokSection';
import { FajMisztériumSection } from './FajMiszteriumSection';
import { ŐsiNyelvSection } from './OsiNyelvSection';
import { MisztikusFortélyokSection } from './MisztikusFortelyokSection';
import { MisztikusPopups } from './MisztikusPopups';
import './MisztikusScreen.css';

// Misztikus képzettség-azonosítók (kepzettsegek/*.yaml `id`).
const ARKÁNUM_PREFIX = 'arkánum_';
const ŐSI_NYELV_ID = 'ősi_nyelv_ismerete';

export function MisztikusScreen({ data, karakter, képzettségek, setKépzettségek, fortélyok, setFortélyok, gameMode }: MisztikusScreenProps) {
  const actions = useMisztikusPopups({ setKépzettségek, setFortélyok });
  const { hint, showHint } = useHint(HINT_DURATION_MS);
  const [infoTarget, setInfoTarget] = useState<string | null>(null);

  const computed = evaluate(data.rules, buildContext(karakter.tulajdonságok, karakter.tsz, data.konstansok, {}));
  const aura = computed.get('aura') ?? 0;

  const ctx: SectionContext = {
    maxSzint: karakter.tsz,
    gameMode,
    infoTarget,
    onInfoToggle: key => setInfoTarget(prev => (prev === key ? null : key)),
    findDef: kulcs => findDef(kulcs, data.kepzettsegDefs),
    név: kulcs => képzettségNév(kulcs, data),
    kiterjesztesek: data.kiterjesztesek,
    fortélyFokok: buildFortélyFokok(karakter.fortélyok),
    onEdit: kulcs => actions.setPopup({ fajta: 'szint', kulcs }),
    onDelete: kulcs => actions.setPopup({ fajta: 'törlés', kulcs }),
  };

  const névSzerint = (ilyen: (id: string) => boolean) => képzettségek
    .filter(k => ilyen(k.id))
    .sort((a, b) => képzettségNév(a, data).localeCompare(képzettségNév(b, data), 'hu'));

  const tradíció = képzettségek.find(k => k.id === TRADÍCIÓ_ID);
  const arkánumok = névSzerint(id => id.startsWith(ARKÁNUM_PREFIX));
  const elérhetőArkánumok = data.kepzettsegDefs.filter(d => d.id.startsWith(ARKÁNUM_PREFIX) && !arkánumok.some(a => a.id === d.id));

  // A faj misztérium képzettség a faj nevéből ("Faj misztérium: <faj>" def) - id szerint tárolva.
  const { faj } = karakter.hátterek;
  const fajMisztId = data.kepzettsegDefs.find(d => faj && d.név === `Faj misztérium: ${faj}`)?.id ?? '';
  const fajMisztSzint = fajMisztId ? képzettségSzint(képzettségek, fajMisztId) : 0;

  return (
    <div className="screen miszt-screen">
      <h2><Ikon név="misztikus" /> Misztikus</h2>

      <AuraPanel aura={aura} me={aura + data.konstansok.aura.mágiaellenállás_konstans} onMágiaAkarata={() => actions.setPopup({ fajta: 'mágiaAkarata' })} />
      <TradícióSection ctx={ctx} tradíció={tradíció} onPickTradíció={() => actions.setPopup({ fajta: 'tradíció' })} />
      <ArkánumokSection ctx={ctx} arkánumok={arkánumok} elérhetőArkánumok={elérhetőArkánumok}
        feloldva={!!tradíció || fajMisztSzint > 0} onAdd={actions.képzettségFelvétele} />
      <FajMisztériumSection ctx={ctx} fajNév={faj} fajMisztId={fajMisztId} szint={fajMisztSzint} />
      <ŐsiNyelvSection ctx={ctx} ősiNyelvek={névSzerint(id => id === ŐSI_NYELV_ID)}
        onAdd={() => actions.setPopup({ fajta: 'név', id: ŐSI_NYELV_ID })} onHint={showHint} />
      <MisztikusFortélyokSection
        data={data} fortélyok={fortélyok} képzettségek={képzettségek} gameMode={gameMode}
        infoTarget={infoTarget} onInfoToggle={ctx.onInfoToggle}
        onFelvétel={actions.fortélyFelvétele}
        onFokChange={idx => actions.setPopup({ fajta: 'fortélyFok', idx })}
        onDelete={idx => actions.setPopup({ fajta: 'fortélyTörlés', idx })}
        onHint={showHint} />

      {hint && <div className="he-hint">{hint}</div>}

      <MisztikusPopups data={data} karakter={karakter} actions={actions} />
    </div>
  );
}
