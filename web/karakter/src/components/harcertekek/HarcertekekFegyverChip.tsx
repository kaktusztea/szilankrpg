import { árFormátum } from '../formatters';
import type { fegyverKártyaÉrtékek } from './fegyver-ar-calc';

/** Plain stats (no box), two lines: TÉ / VÉ / SP, then Sebesség / Ár. Labels neutral (no TÉ/VÉ colors: the card already has enough color). */
export function FegyverChip({ értékek: { TÉ, VÉ, SP, Sebesség, ár } }: { értékek: ReturnType<typeof fegyverKártyaÉrtékek> }) {
  const elválasztó = <span className="he-stat-sep"> · </span>;
  return (
    <div className="he-stat-sor">
      <div className="he-stat-fo">TÉ <b>{TÉ}</b>{elválasztó}VÉ <b>{VÉ}</b>{elválasztó}SP <b>{SP}</b></div>
      <div>Sebesség <b>{Sebesség ?? '-'}</b>{ár !== null && <>{elválasztó}Ár <b>{árFormátum(ár)}x</b></>}</div>
    </div>
  );
}
