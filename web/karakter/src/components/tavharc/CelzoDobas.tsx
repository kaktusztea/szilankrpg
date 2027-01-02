import { useMemo, useState } from 'react';
import { collectCéDobásInfo, collectDobásInfo, harcképtelenForrások, netElőnySzint, tiltók, távjellegMátrixKulcs } from '../../engine/harc/combat-roll-info';
import type { KapcsoltExtrák } from '../../engine/extrak-info-calc';
import { extraCÉBónuszok } from '../../engine/tavharc/tavharc-calc';
import type { AktívTávfegyverÉrtékek } from '../../engine/tavharc/tavfegyver-ertekek';
import { harcképtelenSzöveg, tiltásSzöveg, TiltvaInfoPopup } from '../dobas/TiltvaInfoPopup';
import type { SessionProps } from '../session-props';
import { CélzóDobasPopup } from './CelzoDobasPopup';

interface Props extends SessionProps {
  értékek: AktívTávfegyverÉrtékek;
  vé: number;
  onClose: () => void;
}

/** Célzó dobás of the active ranged weapon; Harcképtelen (md/081) or `letilt cé_dobás`: an info popup instead, which the GM can overrule for this roll. */
export function CelzoDobas({ értékek, vé, onClose, ...sp }: Props) {
  const { data, karakter, session } = sp;
  const { def, bontás, távSP, távSession } = értékek;
  const [kapcsoltExtrák, setKapcsoltExtrák] = useState<KapcsoltExtrák>({});
  const extraKontextus = { ...értékek.extraKontextus, kapcsoltExtrák };
  const harcképtelen = useMemo(() => harcképtelenForrások(session, karakter, data), [session, karakter, data]);
  const célzásTiltók = useMemo(() => tiltók('cé_dobás', session, karakter, data), [session, karakter, data]);
  const [felülbírálva, setFelülbírálva] = useState(false);

  if (harcképtelen.length + célzásTiltók.length > 0 && !felülbírálva) {
    return (
      <TiltvaInfoPopup cím={harcképtelen.length ? 'Harcképtelen' : 'Nem támadhatsz'} források={harcképtelen}
        szöveg={harcképtelen.length ? harcképtelenSzöveg(session, karakter, data) : tiltásSzöveg(célzásTiltók)}
        onFelülbírál={() => setFelülbírálva(true)} onClose={onClose} />
    );
  }

  // shortcut: a computed- / tulajdonság-forrású strukturált feltétel (pl. páncél_merev) itt mindig hamis, mert a fülön nincs
  // calcHarcComputed (ma egyetlen távharci kocka-hatás sem ilyen), upgrade: a collectDobásInfo 5. paramétere (közelharc:
  // hc.feltételTeljesül) + ugyanez a collectCéDobásInfo-nak.
  const { céHatások, céMegjegyzések } = collectCéDobásInfo(távSession, karakter, data);
  const { sebzésHatások } = collectDobásInfo(távSession, karakter, data);
  return (
    <CélzóDobasPopup {...sp} cé={bontás.cé} céBónuszok={extraCÉBónuszok(def, data, extraKontextus)} vé={vé}
      // SP_NINCS (-99) változatlanul átmegy: a SebzesPopup maga ismeri fel → "nem sebez".
      sp={távSP.sp} spBónuszok={távSP.bónuszok} átütés={def?.Átütés ?? 0}
      céHatások={céHatások} céMegjegyzések={céMegjegyzések} sebzésHatások={sebzésHatások} defaultSzint={netElőnySzint(céHatások)}
      // Ellenfél-páncél választó (mint a közelharci Sebzésnél): a sebzésjelleg betűje (S/V/Z) → a mátrix kulcsa; `spec` → nincs mátrix.
      jelleg={def && távjellegMátrixKulcs(def.sebzésjelleg)}
      fegyverExtrák={(def?.extrák ?? []).map(id => ({ id }))} extraKontextus={extraKontextus}
      onExtraKapcsol={setKapcsoltExtrák} onClose={onClose} />
  );
}
