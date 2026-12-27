import { describe, it, expect } from 'vitest';
import { createFeltételEvaluator } from './feltetel-eval';
import type { Session } from './types';

const session = { aktív_páncél: true, vé_csökkenés: 4 } as unknown as Session;
const e = createFeltételEvaluator(new Set(['harci_helyzet:lovas_harc']), session, new Map([['TÉ', 20]]), new Map([['tsz', 5]]), new Map([['fegyver_név', 'Tőr']]));
const teljesül = (forrás: string, operátor: string, érték: unknown) => e.feltételTeljesül([{ forrás, operátor, érték }]);

describe('createFeltételEvaluator', () => {
  it('forrás: aktív feltétel, session, számított érték, szám- és szövegkontextus', () => {
    expect(['harci_helyzet:lovas_harc', 'vé_csökkenés', 'TÉ', 'tsz', 'fegyver_név'].map(e.getFeltételÉrték)).toEqual([true, 4, 20, 5, 'Tőr']);
    // An inactive feltétel key is false, an unknown name has no value.
    expect([e.getFeltételÉrték('taktika:roham'), e.getFeltételÉrték('ismeretlen')]).toEqual([false, undefined]);
  });

  it('minden operátor a határon és mellette', () => {
    const eredmény = (operátor: string) => [4, 5, 6].map(érték => teljesül('tsz', operátor, érték));
    expect(eredmény('==')).toEqual([false, true, false]);
    expect(eredmény('!=')).toEqual([true, false, true]);
    expect(eredmény('>=')).toEqual([true, true, false]);
    expect(eredmény('<=')).toEqual([false, true, true]);
    expect(eredmény('>')).toEqual([true, false, false]);
    expect(eredmény('<')).toEqual([false, false, true]);
  });

  it('a logikai érték 0 / 1-ként is összevethető', () => {
    expect([teljesül('aktív_páncél', '==', 1), teljesül('aktív_páncél', '==', true), teljesül('aktív_páncél', '==', 0)]).toEqual([true, true, false]);
    expect(teljesül('taktika:roham', '==', false)).toBe(true);
  });

  it('üres feltétel teljesül; ismeretlen forrás, operátor vagy alak nem', () => {
    expect([undefined, '', []].map(e.feltételTeljesül)).toEqual([true, true, true]);
    expect([teljesül('ismeretlen', '!=', 1), teljesül('tsz', '~', 5), e.feltételTeljesül({ forrás: 'tsz' })]).toEqual([false, false, false]);
  });

  it('szöveges feltétel: aktív kulcs; lista: mindnek teljesülnie kell', () => {
    expect([e.feltételTeljesül('harci_helyzet:lovas_harc'), e.feltételTeljesül('taktika:roham')]).toEqual([true, false]);
    const tsz5 = { forrás: 'tsz', operátor: '==', érték: 5 };
    expect(e.feltételTeljesül([tsz5, { ...tsz5, érték: 6 }])).toBe(false);
  });
});
