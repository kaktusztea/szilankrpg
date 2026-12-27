import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ManoverEntry } from '../../engine/data-types';
import { harcképtelenForrások, manőverTiltóForrások } from '../../engine/harc/combat-roll-info';
import type { harcFejlécÉrtékek } from '../../engine/harc/harc-fejlec-calc';
import type { FegyverResult } from '../../engine/harc/types';
import { taktikaVéCsökkentésÁllapot } from '../../engine/harc/ve-csokkentes-calc';
import type { HarcBaseProps } from './types';

type Mód = 'aktív' | 'passzív';

/** A Harc fül popupjai (egyszerre egy); a típus a saját adatát viszi. */
export type HarcPopup =
  | { t: 'ké' } | { t: 'támadó' } | { t: 'fárasztás' } | { t: 'teljesVédekezés' }
  /** Harcképtelen info; `tovább`: a „Felülbírál" után nyíló (tiltott) popup. */
  | { t: 'harcképtelen'; tovább: HarcPopup }
  /** Manőver nem végezhető info (md/081); `tovább`: the (blocked) active Manőver popup after „Felülbírál". */
  | { t: 'manőverTiltva'; tovább: HarcPopup }
  | { t: 'véHistory' } | { t: 'támInfo'; result: FegyverResult } | { t: 'fegyverInfo'; result: FegyverResult }
  | { t: 'fegyverfogás' } | { t: 'páncélInfo' }
  | { t: 'manőverMód' } | { t: 'manőverLista'; mód: Mód } | { t: 'manőver'; manőver: ManoverEntry; mód: Mód };

export type HarcPopupÁllapot = ReturnType<typeof useHarcPopup>;

/** Which popup of the Harc tab is open, and the rules of what a TÉ / Manőver tap opens. */
export function useHarcPopup(
  { data, karakter, session, pendingDobás, onPendingDobásConsumed }: HarcBaseProps,
  { hc, aktívTÉ }: ReturnType<typeof harcFejlécÉrtékek>,
) {
  const [nyitott, nyit] = useState<HarcPopup | null>(null);
  const bezár = useCallback(() => nyit(null), []);
  const { feltételTeljesül } = hc;

  const taktika = taktikaVéCsökkentésÁllapot(data, karakter, session, feltételTeljesül, hc.helyzetVéCsökkentés);
  const { fárasztásDef, teljesVédekezésDef } = taktika;
  /** The attack with the active taktikák: Fárasztás → VÉ csökkentés popup, else the normal Támadó dobás. */
  const támadásFajta: 'fárasztás' | 'támadó' = fárasztásDef ? 'fárasztás' : 'támadó';

  // Harcképtelen (státusz `letilt harci_képesség`, md/081): nincs Támadó / aktív Manőver dobás, csak info.
  const harcképtelen = useMemo(() => harcképtelenForrások(session, karakter, data, feltételTeljesül),
    [session, karakter, data, feltételTeljesül]);
  // Manőver nem végezhető (`letilt manőver`, md/081): no active Manőver, only info; passive (Ellenpróba) allowed.
  const manőverTiltók = useMemo(() => manőverTiltóForrások(session, karakter, data, feltételTeljesül),
    [session, karakter, data, feltételTeljesül]);

  // A TÉ chip / ProbaHub TÉ chip közös dispatch-e: Harcképtelen → info, Teljes Védekezés → info, különben a támadás.
  const nyitTámadó = useCallback(() => {
    if (aktívTÉ == null) return;
    const tovább: HarcPopup = { t: teljesVédekezésDef ? 'teljesVédekezés' : támadásFajta };
    nyit(harcképtelen.length ? { t: 'harcképtelen', tovább } : tovább);
  }, [aktívTÉ, harcképtelen, teljesVédekezésDef, támadásFajta]);

  // Harcképtelen / manőver-tiltás: aktív manővert nem hajthatsz végre (info); passzívnál az Ellenpróba marad (ManoverDobasPopup).
  function nyitManőver(manőver: ManoverEntry, mód: Mód) {
    const tovább: HarcPopup = { t: 'manőver', manőver, mód };
    if (mód === 'aktív' && harcképtelen.length) nyit({ t: 'harcképtelen', tovább });
    else if (mód === 'aktív' && manőverTiltók.length) nyit({ t: 'manőverTiltva', tovább });
    else nyit(tovább);
  }

  // ProbaHub 🗡️: a Harc fülre váltás után itt nyílik meg a Támadó dobás / Manőver / KÉ dobás (a pendinget rögtön consume-oljuk).
  useEffect(() => {
    if (!pendingDobás) return;
    if (pendingDobás === 'támadó') nyitTámadó();
    else nyit({ t: pendingDobás === 'manőver' ? 'manőverMód' : 'ké' });
    onPendingDobásConsumed?.();
  }, [pendingDobás, nyitTámadó, onPendingDobásConsumed]);

  return { nyitott, nyit, bezár, nyitTámadó, nyitManőver, taktika, támadásFajta, harcképtelen, manőverTiltók };
}
