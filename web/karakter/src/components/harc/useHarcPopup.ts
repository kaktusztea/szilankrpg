import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ManoverEntry } from '../../engine/data-types';
import { harcképtelenForrások, tiltók } from '../../engine/harc/combat-roll-info';
import type { harcFejlécÉrtékek } from '../../engine/harc/harc-fejlec-calc';
import type { FegyverResult } from '../../engine/harc/types';
import { taktikaVéCsökkentésÁllapot } from '../../engine/harc/ve-csokkentes-calc';
import type { HarcBaseProps } from './types';

type Mód = 'aktív' | 'passzív';

/** A Harc fül popupjai (egyszerre egy); a típus a saját adatát viszi. */
export type HarcPopup =
  | { t: 'ké' } | { t: 'támadó' } | { t: 'fárasztás' }
  /** Harcképtelen / „Nem támadhatsz" info; `tovább`: a „Felülbírál" után nyíló (tiltott) popup. */
  | { t: 'harcképtelen' | 'nemTámadhat'; tovább: HarcPopup }
  /** Manőver nem végezhető info (md/081); `tovább`: the (blocked) active Manőver popup after „Felülbírál". */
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
  /** The attack with the active taktikák: Fárasztás → VÉ csökkentés popup, else the normal Támadó dobás. */
  const támadásFajta: 'fárasztás' | 'támadó' = taktika.fárasztásDef ? 'fárasztás' : 'támadó';

  // Harcképtelen (státusz `letilt harci_képesség`, md/081): nincs Támadó / aktív Manőver dobás, csak info.
  const harcképtelen = useMemo(() => harcképtelenForrások(session, karakter, data, feltételTeljesül),
    [session, karakter, data, feltételTeljesül]);

  // `letilt té_dobás` (Teljes Védekezés, leszorítva, a kézben lévő fegyver tiltott, ...): info a tiltó forrásokkal.
  const támadásTiltók = useMemo(() => tiltók('té_dobás', session, karakter, data, feltételTeljesül),
    [session, karakter, data, feltételTeljesül]);

  // A TÉ chip / ProbaHub TÉ chip közös dispatch-e: Harcképtelen → info, Nem támadhat → info, különben a támadás.
  const nyitTámadó = useCallback(() => {
    if (aktívTÉ == null) return;
    const támadás: HarcPopup = { t: támadásFajta };
    const tovább: HarcPopup = támadásTiltók.length ? { t: 'nemTámadhat', tovább: támadás } : támadás;
    nyit(harcképtelen.length ? { t: 'harcképtelen', tovább } : tovább);
  }, [aktívTÉ, harcképtelen, támadásTiltók, támadásFajta]);

  // Harcképtelen: aktív manővert nem hajthatsz végre (info); passzívnál az Ellenpróba marad (ManoverDobasPopup).
  function nyitManőver(manőver: ManoverEntry, mód: Mód) {
    const tovább: HarcPopup = { t: 'manőver', manőver, mód };
    if (mód === 'aktív' && harcképtelen.length) nyit({ t: 'harcképtelen', tovább });
    else nyit(tovább);
  }

  // ProbaHub 🗡️: a Harc fülre váltás után itt nyílik meg a Támadó dobás / Manőver / KÉ dobás (a pendinget rögtön consume-oljuk).
  useEffect(() => {
    if (!pendingDobás) return;
    if (pendingDobás === 'támadó') nyitTámadó();
    else nyit({ t: pendingDobás === 'manőver' ? 'manőverMód' : 'ké' });
    onPendingDobásConsumed?.();
  }, [pendingDobás, nyitTámadó, onPendingDobásConsumed]);

  return { nyitott, nyit, bezár, nyitTámadó, nyitManőver, taktika, harcképtelen, támadásTiltók };
}
