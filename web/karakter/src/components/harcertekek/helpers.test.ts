import { describe, it, expect } from 'vitest';
import type { GameData } from '../../engine/data-loader';
import type { Karakter } from '../../engine/types';
import { calcMaxHM, calcMaxAszimmetria, getHarcmodorok } from '../../engine/harc/harcertekek-helpers';
import { loadGameDataSync } from '../../__tests__/load-gamedata';

const data = {
  konstansok: {
    fegyver_kategória_harcmodor: { kardvívó: 'kardvívás', romboló: 'kardvívás', közelharci: 'közelharc' },
  },
  fortelySummaries: [
    { id: 'támadó_fokozás', név: 'Támadó fokozás', csoport: 'harci' },
    { id: 'mesterfegyver', név: 'Mesterfegyver', csoport: 'harci' },
    { id: 'meditáció', név: 'Meditáció', csoport: 'misztikus' },
  ],
  rules: loadGameDataSync().rules,
} as unknown as GameData;

describe('getHarcmodorok', () => {
  it('returns the de-duplicated harcmodor-elemek (konstansok.harcmodorok id-k)', () => {
    expect(getHarcmodorok(data)).toEqual(['kardvívás', 'közelharc']);
  });
});

describe('calcMaxHM', () => {
  it('sums harci fortély fokok (incl. Mesterfegyver) + harcmodor szintek + Alakzatharc', () => {
    const k = {
      fortélyok: [
        { id: 'támadó_fokozás', fok: 3, elem: '' },
        { id: 'mesterfegyver', fok: 2, elem: ''},  // counts too
        { id: 'meditáció', fok: 1, elem: '' },       // not harci → excluded
      ],
      képzettségek: [
        { id: 'harcmodor', elem: 'kardvívás', szint: 4 },
        { id: 'harcmodor', elem: 'közelharc', szint: 2 },
        { id: 'alakzatharc', elem: '', szint: 1 },
      ],
    } as unknown as Karakter;
    // (3+2) fortély + (4+2) harcmodor + 1 alakzatharc = 12
    expect(calcMaxHM(data, k)).toBe(12);
  });
});

describe('calcMaxAszimmetria', () => {
  // A formula a rules.json-ban él (`max_HM_aszimmetria`), az osztó a konstansokból jön:
  // ezért itt VALÓDI gamedatát használunk - így a teszt a bekötést is védi.
  const real = loadGameDataSync();
  const osztó = real.konstansok.hm_aszimmetria_osztó;

  it('floor(tsz / konstansok.hm_aszimmetria_osztó)', () => {
    expect(calcMaxAszimmetria(real, 10)).toBe(Math.floor(10 / osztó));
    expect(calcMaxAszimmetria(real, 21)).toBe(Math.floor(21 / osztó));
  });

  it('0, ha a TSz kisebb az osztónál', () => {
    expect(calcMaxAszimmetria(real, osztó - 1)).toBe(0);
  });
});
