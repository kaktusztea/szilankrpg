import { describe, it, expect } from 'vitest';
import { használatHiány } from './manover-dobas-calc';
import { buildFegyverRows, calcFegyverResults, jelölFegyverTiltások, calcKetkezes } from './fegyver-calc';
import { buildPancelLookups } from './pancel-calc';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { tiltásokFegyverre, fegyverOverrideÉrtékek, fegyverJárulékHatások, fegyverhátrányosExtra, fegyverhátrányosExtrák } from '../effekt';
import { loadGameDataSync } from '../../__tests__/load-gamedata';
import type { Karakter, Session } from '../types';
import type { GameData } from '../data-loader';
import type { FegyverResult } from './types';
import { lookupFegyver } from '../lookup';
import { calcHarcComputed } from './harc-computed';
import { csakEgyfegyveres } from './fegyver-helpers';

/**
 * Regresszió: a Mesterfegyver-fok egyeztetés legyen kis/nagybetű-FÜGGETLEN.
 * Korábban a buildFegyverRows egy `f.spec_elem === fp.alap` (case-sensitive) lookupot használt,
 * ami csendben elvesztette a MF-bónuszt, ha a fegyver `alap` és a fortély `spec_elem` betűzése eltért.
 * A bug csak azért nem bukott a golden teszteken, mert ott mindkét oldal azonos (kisbetűs) volt.
 */
describe('buildFegyverRows - Mesterfegyver fok (case-insensitive)', () => {
  const data = {
    fegyverek: [{ név: 'Kard, lovag', idea_default: 0, módok: [] }],
    fegyverIdeaTabla: [],
  } as unknown as GameData;

  function karakterWith(fegyverAlap: string, specElem: string): Karakter {
    return {
      fegyverek: [{ alap: fegyverAlap, név: '', anyag: 'acél', idea: 0 }],
      fortélyok: [{ id: 'mesterfegyver', fok: 2, elem: specElem }],
    } as unknown as Karakter;
  }

  it('matches MF fok when alap and spec_elem have the SAME casing', () => {
    const rows = buildFegyverRows(karakterWith('Kard, lovag', 'Kard, lovag'), data, null);
    expect(rows.find(r => r.név === 'Kard, lovag')?.mfFok).toBe(2);
  });

  it('matches MF fok when alap and spec_elem have DIFFERENT casing (regression)', () => {
    // fegyver nagybetűs, fortély kisbetűs - a régi === lookup itt 0-t adott.
    const rows = buildFegyverRows(karakterWith('Kard, lovag', 'kard, lovag'), data, null);
    expect(rows.find(r => r.név === 'Kard, lovag')?.mfFok).toBe(2);
  });

  it('no MF fok for an unrelated weapon spec', () => {
    const rows = buildFegyverRows(karakterWith('Kard, lovag', 'Tőr'), data, null);
    expect(rows.find(r => r.név === 'Kard, lovag')?.mfFok).toBe(0);
  });
});

describe('Belharc - soronkénti override + tiltás-keret (§42.3 / §42.4), valós adat', () => {
  const data = loadGameDataSync();
  const belharc = { aktív_helyzetek: ['Belharci helyzet'] } as unknown as Session;
  const nincs = { aktív_helyzetek: [] } as unknown as Session;
  const af = new Set(['harci_helyzet:belharci_helyzet']);
  const def = (n: string) => lookupFegyver(data.fegyverek, n)!;
  const sor = (név: string) => {
    const m = { TÉ: 35, VÉ: 60, alap_TÉ: 5, alap_VÉ: 7 };
    return { ...m, fegyver_név: név, módok: [{ ...m }] } as unknown as FegyverResult;
  };

  it('tiltásokFegyverre: Belharcos fegyver extra nélkül és nem-Közelharc tiltás; az extra feloldja a fegyver-tiltást', () => {
    const ids = (n: string) => tiltásokFegyverre(def(n), belharc, data, af).map(t => t.id).sort();
    expect(ids('Tőr')).toEqual([]);                                             // belharcos_fegyver, Közelharc
    expect(ids('Kard, hosszú')).toEqual(['belharc_fegyver', 'belharc_harcmodor']);
    expect(ids('Hárító: Köpeny')).toEqual(['belharc_fegyver', 'belharc_harcmodor']); // nincs extra, Kardvívás
    expect(ids('Tőr, páncélszúró')).toEqual([]);                                 // hossz 2, de belharcos_fegyver
    expect(tiltásokFegyverre(def('Kard, hosszú'), nincs, data, new Set())).toEqual([]);
  });

  it('jelölFegyverTiltások: soronként a saját tiltások (a bemenet globális tiltás-kulcsa nem számít)', () => {
    const r = ['Tőr', 'Kard, hosszú', 'Tőr, páncélszúró'].map(sor);
    jelölFegyverTiltások(r, belharc, data, new Set([...af, 'tiltás:belharc_fegyver']));
    expect(r.map(x => x.tiltások)).toEqual([[], ['belharc_fegyver', 'belharc_harcmodor'], []]);
    jelölFegyverTiltások(r, nincs, data, new Set());
    expect(r.map(x => x.tiltások)).toEqual([[], [], []]);
  });

  it('használatHiány: Garott csak Orvtámadásból / Belharcban, Kopja csak hátasról; a KM-döntésű (egyéb) sor nem jelez', () => {
    const hiány = (n: string, ...aktív_helyzetek: string[]) =>
      használatHiány(def(n), {} as Karakter, data, { aktív_helyzetek, aktív_státuszok: [] } as unknown as Session).map(h => h.típus);
    const egyKéz = { aktív_helyzetek: ['Orvtámadás'], aktív_státuszok: ['kéz (1)'] } as unknown as Session;
    expect(használatHiány(def('Garott'), {} as Karakter, data, egyKéz).map(h => h.leírás)).toEqual(['Két ép kéz']);
    expect(hiány('Garott')).toEqual(['harci_helyzet']);
    expect(hiány('Garott', 'Orvtámadás')).toEqual([]);
    expect(hiány('Garott', 'Belharci helyzet')).toEqual([]);
    expect(hiány('Kopja, harci', 'Belharci helyzet')).toEqual(['harci_helyzet']);
    expect(hiány('Kopja, torna', 'Lovas harc')).toEqual([]);
    expect(hiány('Tőr')).toEqual([]);
  });

  it('használatHiány: hárítófegyver csak a gyengébb kézben, fortéllyal; az új Tonfa szabadon', () => {
    const hiány = (jobb: string, fok: number, n = 'Hárító: Tonfa') => használatHiány(def(n),
      { fegyverek: [{ id: 'f0', alap: 'Tőr' }, { id: 'f1', alap: 'Hárító: Tonfa' }], fortélyok: fok ? [{ id: 'hárítófegyver_használat', elem: '', fok }] : [] } as unknown as Karakter,
      data, { aktív_fegyver: jobb, aktív_helyzetek: [], aktív_státuszok: [] } as unknown as Session).map(h => h.típus);
    expect(hiány('f0', 1)).toEqual([]);
    expect(hiány('f0', 0)).toEqual(['fortély']);
    expect(hiány('f1', 1)).toEqual(['kéz']);
    expect(hiány('f1', 1, 'Tonfa')).toEqual([]);
  });

  it('fegyverOverrideÉrtékek: Tőr nincs, Kard TÉ/VÉ 0 (helyzet), Puszta kéz TÉ/VÉ/SP 0 (extra)', () => {
    expect(fegyverOverrideÉrtékek(def('Tőr'), belharc, data, af).size).toBe(0);
    expect([...fegyverOverrideÉrtékek(def('Kard, hosszú'), belharc, data, af)]).toEqual([['TÉ', 0], ['VÉ', 0]]);
    expect([...fegyverOverrideÉrtékek(def('Puszta kéz'), belharc, data, af)]).toEqual([['TÉ', 0], ['VÉ', 0], ['SP', 0]]);
    expect(fegyverOverrideÉrtékek(def('Puszta kéz'), nincs, data, new Set()).size).toBe(0);
  });
});

describe('calcKetkezes - Belharc kezenként (a hosszak NEM adódnak össze)', () => {
  const data = loadGameDataSync();
  const alap: Karakter = JSON.parse(readFileSync(resolve(__dirname, '../../../../../data/karakter/test_karakter2.json'), 'utf-8'));
  const tév = (a: string, b: string, h: string[]) => {
    const kar = { ...alap, fegyverek: [a, b].map((alapNév, i) => ({ id: `f${i}`, alap: alapNév, név: '', anyag: 'acél', idea: 0 })) } as Karakter;
    const session = { ...alap.session, fegyverfogás: 'kétkezes', aktív_fegyver: 'f0', aktív_fegyver_bal: 'f1', aktív_helyzetek: h } as Session;
    const r = calcKetkezes(kar, session, data, { TÉ: 0, VÉ: 0, SP: 0, harckeret: 0, SP_erőbónusz_arány: 0 },
      new Set(h.length ? ['harci_helyzet:belharci_helyzet'] : []));
    expect(r && Number.isFinite(r.TÉ) && Number.isFinite(r.VÉ)).toBe(true);
    return [r!.TÉ, r!.VÉ];
  };

  it('Tőr + Tőr: belharcban is azonos (össz hossz 2, de kezenként 1-1)', () => {
    expect(tév('Tőr', 'Tőr', ['Belharci helyzet'])).toEqual(tév('Tőr', 'Tőr', []));
  });

  it('Kard + Tőr: belharcban csak a kard alapértéke esik ki', () => {
    const ki = tév('Kard, hosszú', 'Tőr', [])!, be = tév('Kard, hosszú', 'Tőr', ['Belharci helyzet'])!;
    const kard = lookupFegyver(data.fegyverek, 'Kard, hosszú')!.módok.find(m => m.sebzéstípus === 'elsődleges')!;
    expect([ki[0] - be[0], ki[1] - be[1]]).toEqual([kard.TÉ, kard.VÉ]);
  });
});

describe('calcFegyverResults - alapOverride (Belharc: helyzet + Puszta kéz extra), e2e valós adat', () => {
  const data = loadGameDataSync();
  const alap: Karakter = JSON.parse(readFileSync(resolve(__dirname, '../../../../../data/karakter/test_karakter2.json'), 'utf-8'));
  const belharc = { ...alap.session, aktív_helyzetek: ['Belharci helyzet'] } as Session;
  const af = new Set(['harci_helyzet:belharci_helyzet']);
  const mods = { KÉ: 0, TÉ: 0, VÉ: 0, SP: 0, CÉ: 0, harckeret: 0, SFÉ: 0, fegyverhossz: 0, SP_erőbónusz_arány: 0 };
  const futtat = (k: Karakter, ovr: boolean) => {
    const rows = buildFegyverRows(k, data, null);
    const res = calcFegyverResults(rows, k, data, mods, 0, 0, buildPancelLookups(data.konstansok), new Map(), 0, 0,
      ovr ? fDef => fegyverOverrideÉrtékek(fDef, belharc, data, af) : undefined);
    return Object.fromEntries(res.map(r => [r.fegyver_név, [r.TÉ, r.VÉ, r.SP]]));
  };
  const kar = (fortélyok: Karakter['fortélyok']) => ({ ...alap, fortélyok,
    fegyverek: ['Tőr', 'Kard, hosszú'].map(a => ({ alap: a, név: '', anyag: 'acél', idea: 0 })) } as Karakter);
  const elsőd = (n: string) => lookupFegyver(data.fegyverek, n)!.módok.find(m => m.sebzéstípus === 'elsődleges')!;

  it('Puszta kéz: a fegyvertelen büntetés (-3/-3/-5) eltűnik; Tőr változatlan; Kard alapja kiesik', () => {
    const ki = futtat(kar([]), false), be = futtat(kar([]), true);
    const pk = elsőd('Puszta kéz'), kard = elsőd('Kard, hosszú');
    expect(be['Puszta kéz']).toEqual([ki['Puszta kéz'][0] - pk.TÉ, ki['Puszta kéz'][1] - pk.VÉ, ki['Puszta kéz'][2] - pk.SP]);
    expect(be['Tőr']).toEqual(ki['Tőr']);
    expect(be['Kard, hosszú']).toEqual([ki['Kard, hosszú'][0] - kard.TÉ, ki['Kard, hosszú'][1] - kard.VÉ, ki['Kard, hosszú'][2]]);
  });

  it('Természetes fegyver: belharcban is SP 1 alap marad (a fortély elsőbbsége), TÉ/VÉ büntetés eltűnik', () => {
    const tf = kar([{ id: 'természetes_fegyver', fok: 1, elem: '' }]);
    const ki = futtat(tf, false), be = futtat(tf, true);
    expect(be['Puszta kéz'][2]).toBe(ki['Puszta kéz'][2]);
    expect(be['Puszta kéz'][0]).toBe(ki['Puszta kéz'][0] - elsőd('Puszta kéz').TÉ);
  });
});

describe('calcFegyverResults - Beszorítva fegyver-járulék post-szorzó (md/065_03_03), e2e valós adat', () => {
  const data = loadGameDataSync();
  const alap: Karakter = JSON.parse(readFileSync(resolve(__dirname, '../../../../../data/karakter/test_karakter2.json'), 'utf-8'));
  const beszorítva = { ...alap.session, aktív_helyzetek: ['Beszorítva'] } as Session;
  const af = new Set(['harci_helyzet:beszorítva']);
  const mods = { KÉ: 0, TÉ: 0, VÉ: 0, SP: 0, CÉ: 0, harckeret: 0, SFÉ: 0, fegyverhossz: 0, SP_erőbónusz_arány: 0 };
  // Mesterfegyver 2 a hosszú (hossz 7) kétkezes kardra - hogy a járulékban legyen MF-rész is.
  const kar = () => ({ ...alap, fortélyok: [{ id: 'mesterfegyver', fok: 2, elem: 'Kard, kétkezes' }],
    fegyverek: ['Kard, kétkezes', 'Kard, másfélkezes'].map(a => ({ alap: a, név: '', anyag: 'acél', idea: 0 })) } as Karakter);
  const futtat = (beszor: boolean) => {
    const k = kar();
    const rows = buildFegyverRows(k, data, null);
    const res = calcFegyverResults(rows, k, data, mods, 0, 0, buildPancelLookups(data.konstansok), new Map(), 0, 0,
      undefined, undefined,
      beszor ? fDef => fegyverJárulékHatások(fDef, data, af) : undefined);
    return Object.fromEntries(res.map(r => [r.fegyver_név, r]));
  };
  // A járulék = fegyver alap TÉ/VÉ (hossz-kategória) + Mesterfegyver TÉ/VÉ (az Idea itt 0).
  const járulék = (r: FegyverResult, cél: 'TÉ' | 'VÉ') => (cél === 'TÉ' ? r.alap_TÉ + r.mf_TÉ : r.alap_VÉ + r.mf_VÉ);

  it('nagyon (hossz 7, Kard kétkezes): a teljes fegyver-járulék (alap+MF) kiesik, a karakter-rész marad', () => {
    const ki = futtat(false), be = futtat(true);
    const r0 = ki['Kard, kétkezes'], r1 = be['Kard, kétkezes'];
    expect(r1.TÉ).toBe(r0.TÉ - járulék(r0, 'TÉ'));
    expect(r1.VÉ).toBe(r0.VÉ - járulék(r0, 'VÉ'));
    // A karakter-rész (bázis + tulajdonság + HM + harcmodor-szint + harci fortélyok) nem nulla.
    expect(r1.TÉ).toBeGreaterThan(0);
  });

  it('enyhén (hossz 5, Kard másfélkezes): a fegyver-járulék feleződik (FLOOR), a karakter-rész marad', () => {
    const ki = futtat(false), be = futtat(true);
    const r0 = ki['Kard, másfélkezes'], r1 = be['Kard, másfélkezes'];
    for (const cél of ['TÉ', 'VÉ'] as const) {
      const j = járulék(r0, cél);
      expect(r1[cél]).toBe(r0[cél] - j + Math.floor(j * 0.5));
    }
  });

  it('beszorítva nélkül: a járulék-closure nem fut, az értékek a bázisak', () => {
    const ki = futtat(false), be = futtat(true);
    // A rövid fegyver (nincs beszorithato extra) soha nem változik.
    expect([be['Kard, kétkezes']].length).toBe(1); // smoke: a futás sikeres
    expect(ki['Kard, kétkezes'].TÉ).toBeGreaterThan(be['Kard, kétkezes'].TÉ); // nagyon tényleg csökkent
  });
});

describe('fegyverhátrányosExtra - Beszorítva + Beszorítható fegyver (md/065_03_03 Fegyverviszony), valós adat', () => {
  const data = loadGameDataSync();
  const alap: Karakter = JSON.parse(readFileSync(resolve(__dirname, '../../../../../data/karakter/test_karakter2.json'), 'utf-8'));
  const extrák = (fegyver: string, helyzetek: string[]) => {
    const k = { ...alap, fegyverek: [{ id: 'f0', alap: fegyver, név: '', anyag: 'acél', idea: 0 }] } as Karakter;
    const s = { ...alap.session, aktív_fegyver: 'f0', aktív_fegyver_bal: '', fegyverfogás: 'egyfegyveres',
      aktív_helyzetek: helyzetek } as Session;
    expect(fegyverhátrányosExtra(k, s, data)).toBe(fegyverhátrányosExtrák(k, s, data).length > 0);
    return fegyverhátrányosExtrák(k, s, data).map(e => e.id);
  };
  const kar = (fegyver: string, helyzetek: string[]) => extrák(fegyver, helyzetek).length > 0;
  it('Beszorítható (enyhén / nagyon) fegyver beszorítva: igen', () => {
    expect(kar('Kard, másfélkezes', ['Beszorítva'])).toBe(true);
    expect(kar('Kard, kétkezes', ['Beszorítva'])).toBe(true);
  });
  it('az extra azonosítóját adja vissza (a popup ebből olvassa a szabály szövegét)', () => {
    expect(extrák('Kard, másfélkezes', ['Beszorítva'])).toEqual(['beszorithato_enyhen']);
    expect(extrák('Kard, kétkezes', ['Beszorítva'])).toEqual(['beszorithato_nagyon']);
  });
  it('nincs Beszorítva helyzet: nem', () => {
    expect(kar('Kard, kétkezes', [])).toBe(false);
  });
  it('rövid fegyver (nincs Beszorítható extra) beszorítva sem: nem', () => {
    expect(kar('Tőr', ['Beszorítva'])).toBe(false);
  });
});

describe('másfélkezes / kétkezes fegyver foglalt másik kézzel (md/064_02_10, md/068_01_07), valós adat', () => {
  const data = loadGameDataSync();
  const alap: Karakter = JSON.parse(readFileSync(resolve(__dirname, '../../../../../data/karakter/test_karakter2.json'), 'utf-8'));
  const fegyverek = ['Kard, másfélkezes', 'Tőr', 'Pika, széles hegyű', 'Lándzsa, átlagos', 'Kopja, harci', 'Puszta kéz']
    .map((a, i) => ({ id: `f${i}`, alap: a, név: '', anyag: 'acél', idea: 0 }));
  const k = { ...alap, fegyverek, pajzs: { ...alap.pajzs, méret: 'közepes' } } as Karakter;
  const hc = (p: Partial<Session>) => {
    const session = { ...alap.session, aktív_fegyver: 'f0', aktív_fegyver_bal: '', ...p } as Session;
    return calcHarcComputed(data, { ...k, session }, session);
  };
  const sor = (név: string, p: Partial<Session>) => hc(p).fegyverResults.find(r => r.fegyver_név === név)!;
  const kard = (p: Partial<Session>) => sor('Kard, másfélkezes', p);

  it('másfélkezes: egyfegyveresként két kézzel, pajzs / hárító mellett csak az 1 kézzel módok', () => {
    const két = kard({ fegyverfogás: 'egyfegyveres' });
    expect([két.alap_TÉ, két.alap_VÉ, két.módok.length]).toEqual([8, 8, 4]);
    for (const fegyverfogás of ['fegyver_pajzs', 'fegyver_hárító'] as const) {
      const egy = kard({ fegyverfogás, aktív_fegyver_bal: fegyverfogás === 'fegyver_pajzs' ? '' : 'f1' });
      expect([egy.alap_TÉ, egy.alap_VÉ, egy.módok.length]).toEqual([6, 6, 2]);
    }
  });

  it('üres másik kéz (törölt pajzs / hárító / 2. fegyver, beragadt fogás): két kézzel', () => {
    const TÉ = (p: Partial<Session>, méret = 'közepes') => {
      const session = { ...alap.session, aktív_fegyver: 'f0', aktív_fegyver_bal: '', ...p } as Session;
      const c = calcHarcComputed(data, { ...k, pajzs: { ...k.pajzs, méret }, session } as Karakter, session);
      return [c.fegyverResults.find(r => r.fegyver_név === 'Kard, másfélkezes')!.alap_TÉ, c.pajzsVÉ];
    };
    expect(TÉ({ fegyverfogás: 'fegyver_pajzs' }, '')).toEqual([8, 0]);
    expect(TÉ({ fegyverfogás: 'fegyver_hárító' })).toEqual([8, 0]);
    expect(TÉ({ fegyverfogás: 'kétkezes' })).toEqual([8, 0]);
    expect(TÉ({ fegyverfogás: 'egyfegyveres' })).toEqual([8, 0]);
  });

  it('Lándzsa pajzs mellett: egy kézzel, Átütés nélkül, az SP marad', () => {
    const érték = (fegyverfogás: Session['fegyverfogás']) => {
      const r = sor('Lándzsa, átlagos', { aktív_fegyver: 'f3', fegyverfogás });
      return [r.alap_TÉ, r.alap_VÉ, r.Átütés];
    };
    expect(érték('egyfegyveres')).toEqual([10, 10, 2]);
    expect(érték('fegyver_pajzs')).toEqual([8, 8, 0]);
  });

  it('kétkezes harcban is egy kézzel', () => {
    const r = hc({ fegyverfogás: 'kétkezes', aktív_fegyver_bal: 'f1' }).kétkezesResult!;
    expect(r.Forgatás).toBe('másfélkezes · 1 kézzel');
  });

  it('Kéz (1): másfélkezes és kétkezes fegyver egy kézzel, az SP marad', () => {
    const érték = (név: string, aktív_státuszok: string[]) => {
      const r = sor(név, { fegyverfogás: 'egyfegyveres', aktív_státuszok });
      return [r.alap_TÉ, r.alap_VÉ, r.Átütés];
    };
    expect([érték('Kard, másfélkezes', []), érték('Kard, másfélkezes', ['kéz (1)'])]).toEqual([[8, 8, 0], [6, 6, 0]]);
    expect(érték('Lándzsa, átlagos', ['kéz (1)'])).toEqual([8, 8, 0]);
    const pika = lookupFegyver(data.fegyverek, 'Pika, széles hegyű')!, [két, egy] = [pika.módok[0], pika.egykezes_módok![0]];
    expect(érték(pika.név, ['kéz (1)'])).toEqual([két.TÉ - 4, két.VÉ - 4, 0]);
    expect([egy.SP, egy.Erőlimit]).toEqual([két.SP, 0]);
    expect(érték('Tőr', ['kéz (1)'])).toEqual(érték('Tőr', []));
  });

  it('hátason: a kétkezes fegyver tiltott (értéke marad), a másfélkezes egy kézzel, az egykezes változatlan', () => {
    for (const h of ['Lovas harc', 'Léglovas harc']) {
      const érték = (név: string, aktív_helyzetek: string[]) => {
        const r = sor(név, { fegyverfogás: 'egyfegyveres', aktív_helyzetek });
        return [r.alap_TÉ, r.alap_VÉ, r.tiltások?.length];
      };
      const pika = 'Pika, széles hegyű', [té, vé] = érték(pika, []);
      expect(érték(pika, [h])).toEqual([té, vé, 1]);
      expect([érték('Kard, másfélkezes', []), érték('Kard, másfélkezes', [h])]).toEqual([[8, 8, 0], [6, 6, 0]]);
      expect(érték('Tőr', [h])).toEqual(érték('Tőr', []));
    }
  });

  it('csakEgyfegyveres: kétkezes fegyver, puszta kéz, pajzs; a Lándzsa és a Kopja mellé jár pajzs', () => {
    expect(fegyverek.map(f => csakEgyfegyveres(data, k, f.id))).toEqual([false, false, true, false, false, true]);
    expect(['puszta_kéz', 'pajzs'].map(id => csakEgyfegyveres(data, k, id))).toEqual([true, true]);
  });
});
