import { useEffect } from 'react';
import type { Karakter } from '../engine/types';
import type { GameData } from '../engine/data-loader';
import { isTaktikaAllowed, véTúllép } from '../engine/taktika/taktika-megkotes';
import { getExtraFokok } from '../engine/taktika/taktika-helpers';
import type { AktívTaktika } from '../engine/types';
import { taktikaDef } from '../engine/lookup';
import { kötelezőTaktikaKényszer, kötelezőTaktikák, kötelezőTaktikaSzinkron } from '../engine/taktika/kotelezo-taktika';

export function useTaktikaInvalidation(
  karakter: Karakter | null,
  data: GameData | null,
  setKarakter: React.Dispatch<React.SetStateAction<Karakter | null>>,
) {
  const session = karakter?.session;
  useEffect(() => {
    if (!karakter || !data) return;
    // A kötelező taktikák (státusz vagy társ-taktika miatt, a kötelező fokon) bent vannak és nem esnek ki: a státusz erősebb, mint a
    // megkötés; helyettük az ütköző (kombó) többi taktika esik ki.
    const session = kötelezőTaktikaKényszer(karakter.session, karakter, data);
    const kötelező = new Set(kötelezőTaktikák(session, karakter, data).map(t => t.név));
    let changed = session !== karakter.session;
    let újTaktikák: AktívTaktika[] = session.aktív_taktikák.flatMap(at => {
      if (kötelező.has(at.név)) return [at];
      const def = taktikaDef(data, at.név);
      // Megkötés/szűrő (fegyver, harcmodor, helyzet, szűrő_harcmodorok): ha már nem engedélyezett
      // az aktuális fegyver/session mellett (pl. íjról hajítóra váltás → Kitartott célzás), kiesik.
      if (!isTaktikaAllowed(at.név, session, karakter, data)) { changed = true; return []; }
      if (!def?.fokozatos || !def.fokok || at.fok == null) return [at];
      // Fok no longer available (fortély / Harcmodor level change, old save): `alap_max` falls back to the base fok, others drop.
      if (getExtraFokok(def, karakter, data).some(f => f.fok === at.fok)) return [at];
      changed = true;
      return def.fokválasztás === 'alap_max' ? [{ ...at, fok: def.fokok[0].fok }] : [];
    });
    // VÉ ceiling (md/010_11 ökölszabály): the latest non-mandatory tactics drop until the summed VÉ shift fits.
    const túl = (l: AktívTaktika[]) => l.length > 0 && véTúllép(l.slice(1), l[0].név, l[0].fok, data);
    while (túl(újTaktikák)) {
      let i = újTaktikák.length - 1;
      while (i >= 0 && kötelező.has(újTaktikák[i].név)) i--;
      if (i < 0) break;
      újTaktikák = újTaktikák.filter((_, j) => j !== i);
      changed = true;
    }
    // A dropped taktika takes its compulsory társ with it.
    const kész = changed ? kötelezőTaktikaSzinkron(session, { ...session, aktív_taktikák: újTaktikák }, karakter, data).aktív_taktikák : null;
    if (kész) setKarakter(prev => prev ? { ...prev, session: { ...prev.session, aktív_taktikák: kész } } : prev);
    // Fegyver/fegyverfogás/helyzet váltás is érvénytelenít (nem csak a fortélyok), ezért ezek is dep-ek.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on the inputs that can invalidate a tactic; full karakter dep would re-run on every edit
  }, [
    karakter?.fortélyok, data, setKarakter,
    session?.aktív_fegyver, session?.aktív_fegyver_bal, session?.aktív_távfegyver,
    session?.fegyverfogás, session?.aktív_helyzetek,
    // kötelező taktikák (státusz) + a `MAX` fok forrásai (fegyver, harcmodor-szint)
    session?.aktív_státuszok, karakter?.fegyverek, karakter?.képzettségek,
  ]);
}
