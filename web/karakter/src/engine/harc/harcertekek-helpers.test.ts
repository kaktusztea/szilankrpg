import { describe, it, expect } from 'vitest';
import type { GameData } from '../data-loader';
import type { Karakter } from '../types';
import {
  calcMaxCM, calcMaxHM, calcMaxAszimmetria, getAllKözelharciNames, getAllTávharciNames, getHarcmodorok, harciKepzDisplayName, közelMfKövetelményHiány,
} from './harcertekek-helpers';
import { validKarakter } from '../../__tests__/karakter-fixture';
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

describe('harci képzettségek listái és feliratai, valódi adattal', () => {
  const real = loadGameDataSync();
  it('a távolsági harcmodorok külön listában, a többi harci képzettség a közelharciban', () => {
    expect(getAllTávharciNames(real)).toEqual(['hajítás', 'íjászat', 'lövészet', 'ostromlövészet', 'mágikus célzás'].map(x => `távolsági_harcmodor/${x}`));
    const közelharci = getAllKözelharciNames(real);
    expect(közelharci).toEqual(expect.arrayContaining(['harcmodor/kardvívás', 'harcmodor/ostorharc', 'alakzatharc']));
    expect(közelharci.filter(x => x.startsWith('távolsági_harcmodor'))).toEqual([]);
  });
  it('felirat kulcsból', () => {
    expect(['harcmodor/kardvívás', 'távolsági_harcmodor/íjászat', 'alakzatharc'].map(x => harciKepzDisplayName(real, x)))
      .toEqual(['Harcmodor: Kardvívás', 'Táv. harcmodor: Íjászat', 'Alakzatharc']);
  });
  it('Max CM a szinttel nő', () => expect(calcMaxCM(real, 10)).toBe(10 * real.konstansok.arányok.max_cm_perszint));

  it('Mesterfegyver követelménye: a fegyver saját harcmodora számít', () => {
    const k = (elem: string, szint: number) => validKarakter({
      fortélyok: [{ id: 'mesterfegyver', elem: 'Kard, lovag', fok: 2 }], képzettségek: [{ id: 'harcmodor', elem, szint }],
    });
    expect(közelMfKövetelményHiány(real, k('kardvívás', 8), 'Kard, lovag')).toBeNull();
    expect(közelMfKövetelményHiány(real, k('kardvívás', 7), 'Kard, lovag')).toBe('⚠ Kardvívás ≥ 8');
    expect(közelMfKövetelményHiány(real, k('rombolás', 10), 'Kard, lovag')).toBe('⚠ Kardvívás ≥ 8');
    // No Mesterfegyver on it: nothing to require.
    expect(közelMfKövetelményHiány(real, k('kardvívás', 0), 'Tőr')).toBeNull();
  });
});
