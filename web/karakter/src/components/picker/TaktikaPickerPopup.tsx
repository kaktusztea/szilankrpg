import { useState } from 'react';
import type { AktívTaktika } from '../../engine/types';
import { PickerOverlay } from './PickerOverlay';
import { TaktikaPickerList } from './TaktikaPickerList';
import { TaktikaFokPicker } from './TaktikaFokPicker';
import type { HarcTerület } from '../../engine/taktika/taktika-helpers';
import { taktikaDef } from '../../engine/lookup';
import { kötelezőTaktikaSzinkron } from '../../engine/taktika/kotelezo-taktika';
import './picker.css';
import type { SessionProps } from '../session-props';

interface Props extends SessionProps {
  onClose: () => void;
  /** Csak az adott terület taktikái (l. TaktikaPickerList). */
  terület?: HarcTerület;
}

/**
 * Taktika választó/kapcsoló ablak (toggle): aktív taktikák ✔-pal, kikapcsolhatóan; a felvehetők
 * engedélyezve, a kizártak (kombó/megkötés/helyzet-tiltás) halványan letiltva. A session.aktív_taktikák
 * az EGYETLEN állapot - így az Aktív fül és a Támadó dobás popup ugyanazt kapcsolja, ugyanazzal a kizáró
 * logikával (isTaktikaAllowed a TaktikaPickerList-ben).
 */
export function TaktikaPickerPopup({ data, karakter, session, setSession, pushUndo, onClose, terület }: Props) {
  const [fokválasztó, setFokválasztó] = useState<string | null>(null);

  /** A compulsory társ (Lovas roham: 1 támadás) comes and goes with its taktika. */
  const setTaktikák = (f: (l: AktívTaktika[]) => AktívTaktika[]) =>
    setSession(s => kötelezőTaktikaSzinkron(s, { ...s, aktív_taktikák: f(s.aktív_taktikák) }, karakter, data));

  function addTaktika(név: string) {
    const def = taktikaDef(data, név);
    if (!def) return;
    pushUndo(`Taktika: ${név}`, [{ field: 'session', prev: session }]);
    const entry: AktívTaktika = { név, fok: def.fokozatos ? def.fokok?.[0]?.fok ?? 1 : undefined };
    setTaktikák(l => [...l, entry]);
  }

  function removeTaktika(név: string) {
    pushUndo(`Taktika−: ${név}`, [{ field: 'session', prev: session }]);
    setTaktikák(l => l.filter(t => t.név !== név));
  }

  function handleFokSelect(fok: number, isNew: boolean) {
    if (!fokválasztó) return;
    if (!isNew) {
      pushUndo(`Taktika: ${fokválasztó} fok→${fok}`, [{ field: 'session', prev: session }]);
      setTaktikák(l => l.map(t => t.név === fokválasztó ? { ...t, fok } : t));
    } else {
      pushUndo(`Taktika: ${fokválasztó}`, [{ field: 'session', prev: session }]);
      setTaktikák(l => [...l, { név: fokválasztó, fok }]);
    }
    setFokválasztó(null);
  }

  const listaCím = terület === 'távharc' ? 'Távharci taktika választó' : 'Taktika választó';
  return (
    <PickerOverlay title={fokválasztó ? `${fokválasztó} - fok választó` : listaCím} onClose={onClose}>
      {fokválasztó
        ? <TaktikaFokPicker fokválasztó={fokválasztó} data={data} karakter={karakter} session={session} onSelect={handleFokSelect} />
        : <TaktikaPickerList data={data} karakter={karakter} session={session}
            onAddSimple={addTaktika}
            onFokválasztó={setFokválasztó}
            onRemove={removeTaktika} terület={terület} />
      }
    </PickerOverlay>
  );
}
