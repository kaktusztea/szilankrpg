import { createElement, useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect } from 'vitest';
import { ManoverVegeredmeny } from './ManoverDobasReszek';
import { useManőverFolyamat, type ManőverFolyamat } from './useManoverFolyamat';
import { loadGameDataSync } from '../../__tests__/load-gamedata';
import { validKarakter } from '../../__tests__/karakter-fixture';
import type { Mód } from '../../engine/harc/manover';
import type { DobásMegjegyzés } from '../../engine/harc/combat-roll-info';

const data = loadGameDataSync();
const karakter = validKarakter();
const védekezés: DobásMegjegyzés = { forrás: 'Teljes Védekezés', szöveg: 'Nem támadsz, hátrálsz.' };

/** The flow opened with `nyitás`, then rendered again with `utána` (what a button of the result changes). */
function folyamat(id: string, mód: Mód, nyitás: { helyzetek?: string[]; tiltók?: DobásMegjegyzés[]; harcképtelen?: boolean }, utána = nyitás): ManőverFolyamat {
  let m!: ManőverFolyamat;
  function Próba() {
    const [most, setMost] = useState(nyitás);
    m = useManőverFolyamat({
      manőver: data.manoverek.find(x => x.id === id)!, mód, karakter, data, setSession: () => {},
      session: { ...karakter.session, aktív_helyzetek: most.helyzetek ?? [] },
      manőverAlap: 0, aktívTÉ: 0, téHatások: [], ellenpróbaHatások: [],
      harcképtelen: most.harcképtelen ?? false, támadásTiltók: most.tiltók ?? [],
    });
    if (most !== utána) setMost(utána);
    return null;
  }
  renderToStaticMarkup(createElement(Próba));
  return m;
}

describe('useManőverFolyamat: kihagyott fázisok', () => {
  it('a könnyítés a manőver végéig él, akkor is, ha a "Lekerül" gomb leveszi a helyzetet', () => {
    expect(folyamat('belharcba_kerülés', 'aktív', { helyzetek: ['Meglepetés'] }, {}).fázisok).toEqual(['E']);
  });
  it('passzív, nem támadhat: nincs Megakasztás, az oka megmarad; a megnyitáskori állapot számít', () => {
    const m = folyamat('belharcba_kerülés', 'passzív', { tiltók: [védekezés] }, {});
    expect([m.fázisok, m.megakasztásTiltók]).toEqual([['E'], [védekezés]]);
    expect(folyamat('belharcba_kerülés', 'passzív', {}, { tiltók: [védekezés] }).fázisok).toEqual(['M', 'E']);
  });
  it('a tiltás csak a saját Megakasztást érinti: aktív módban és Távoltartásnál nincs hatása', () => {
    for (const m of [folyamat('belharcba_kerülés', 'aktív', { tiltók: [védekezés] }), folyamat('távoltartás', 'passzív', { tiltók: [védekezés] })]) {
      expect([m.fázisok, m.megakasztásTiltók]).toEqual([['M', 'E'], []]);
    }
  });
  it('harcképtelen: csak az ő felirata látszik, a tiltásé nem', () => {
    const m = folyamat('belharcba_kerülés', 'passzív', { tiltók: [védekezés], harcképtelen: true });
    expect([m.fázisok, m.harcképtelenKönnyítés, m.megakasztásTiltók]).toEqual([['E'], true, []]);
  });
});

describe('Átsiklás / Kibontakozás rontott Ellenpróbával: a végeredmény felirata', () => {
  const felirat = (mód: Mód, nyitás: Parameters<typeof folyamat>[2] = {}) => renderToStaticMarkup(createElement(ManoverVegeredmeny, {
    végeredmény: 'sikeres', mód, manőver: data.manoverek.find(x => x.id === 'kibontakozás')!, büntetve: true, immunisLeírás: null,
    nemTámadhat: folyamat('kibontakozás', mód, nyitás).nemTámadhat,
  }));
  it('Megakasztás jár érte, de csak annak, aki támadhat', () => {
    expect(felirat('aktív')).toContain('Sikeres, de megakaszthatnak (1x)');
    expect(felirat('passzív')).toContain('Átjutott, de megakaszthatod (1x)');
    expect(felirat('passzív', { tiltók: [védekezés] })).toContain('Átjutott, nem támadhatsz rá');
    expect(felirat('passzív', { harcképtelen: true })).toContain('Átjutott, nem támadhatsz rá');
  });
});
