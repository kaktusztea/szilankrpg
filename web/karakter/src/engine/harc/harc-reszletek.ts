import type { Karakter, Session } from '../types';
import type { GameData } from '../data-loader';
import { harcmodorNév } from '../azonosito';
import type { harcFejlécÉrtékek } from './harc-fejlec-calc';
import type { KétkezesFegyverResult, KétkezesRész } from './types';

/** One labelled addend of a harcérték. */
export interface Tétel { név: string; érték: number }

/** `végső` = the sum of all items (asserted by harc-reszletek.test.ts), never below 0 for the VÉ and the Harckeret. */
export interface HarcértékBontás {
  végső: number;
  /** The character's own values: always shown. */
  alap: Tétel[];
  /** Everything else: shown when not 0. */
  módosítók: Tétel[];
}

export interface HarcRészletek {
  fegyverNév: string;
  kategória: string;
  támadások: number;
  sebesség: number;
  jelleg: string;
  /** Erőlimit of the damage dealing weapon, when it cuts the Erőbónusz. */
  erőlimit: number | null;
  harckeret: HarcértékBontás;
  TÉ: HarcértékBontás;
  VÉ: HarcértékBontás;
  SP: HarcértékBontás;
  fegyverhossz: HarcértékBontás;
  /** Summed length of a kétkezes pair, fortély included. */
  összhossz: number | null;
}

/** Weapon + Mesterfegyver + Idea items; a kétkezes pair lists both weapons. */
function fegyverTételek(cél: 'TÉ' | 'VÉ', r: { alap_TÉ: number; alap_VÉ: number; mf_TÉ: number; mf_VÉ: number; idea_TÉ: number; idea_VÉ: number }, kétkezes: KétkezesFegyverResult | null): Tétel[] {
  if (!kétkezes) return [{ név: 'Fegyver', érték: r[`alap_${cél}`] }, { név: 'MF', érték: r[`mf_${cél}`] }, { név: 'Idea', érték: r[`idea_${cél}`] }];
  const rész = (f: KétkezesRész): Tétel[] => [
    { név: f.név, érték: f[cél] },
    { név: `MF(${f.név})`, érték: f[`mf_${cél}`] },
    { név: `Idea(${f.név})`, érték: f[`idea_${cél}`] },
  ];
  return [...rész(kétkezes.nagyobb), ...rész(kétkezes.kisebb)];
}

/**
 * Részletes értékek (Harc fül): the items of the header values. Everything is read from the header's own result
 * (`harcFejlécÉrtékek`), nothing is calculated again. null = no weapon result to show.
 */
export function harcRészletek(fejléc: ReturnType<typeof harcFejlécÉrtékek>, karakter: Karakter, session: Session, data: GameData): HarcRészletek | null {
  const { hc, ctx, sebző, sebzőDef, téLevonás } = fejléc;
  if (!ctx || !sebző || fejléc.aktívTÉ === null || fejléc.aktívVÉ === null || fejléc.aktívSP === null) return null;
  const { konstansok } = data;
  const { erő, ügyesség, gyorsaság } = karakter.tulajdonságok;
  const r = ctx.result;
  const kétkezes = r === hc.kétkezesResult ? hc.kétkezesResult : null;
  const fortély = r.fortély ?? hc.fortelyMods;
  // Gyengébb kéz helyzet: the damage comes from the left hand's own row, not from the pair's.
  const sebzőFortély = sebző.fortély ?? hc.fortelyMods;
  const spKétkezes = sebző === hc.kétkezesResult ? hc.kétkezesResult : null;
  const fortélyHossz = hc.fortelyMods['fegyverhossz'] ?? 0;

  return {
    fegyverNév: r.fegyver_név,
    kategória: sebzőDef?.kategória ?? 'közelharci',
    támadások: r.támadások,
    sebesség: r.sebesség,
    jelleg: sebző.jelleg,
    erőlimit: sebző.erőlimit < erő ? sebző.erőlimit : null,
    harckeret: {
      végső: r.harckeret,
      alap: [{ név: harcmodorNév(r.harcmodor, data), érték: r.hk_harcmodor }, { név: 'Gyor', érték: r.hk_gyorsaság }],
      módosítók: [
        { név: 'MGT', érték: -r.hk_mgt },
        { név: 'Fortély', érték: r.hk_fortély },
        { név: 'Képzetlen kétkezes harc', érték: kétkezes?.hk_képzetlen ?? 0 },
        { név: 'Fegyverhossz', érték: kétkezes?.hk_fegyverhossz ?? 0 },
      ],
    },
    TÉ: {
      végső: fejléc.aktívTÉ,
      alap: [
        { név: 'Alap', érték: konstansok.harcérték_alap.TÉ }, { név: 'Erő', érték: erő }, { név: 'Ügy', érték: ügyesség },
        { név: 'Gyor', érték: gyorsaság }, { név: 'HM', érték: karakter.HM_TÉ },
      ],
      módosítók: [
        { név: 'Harcmodor', érték: r.harcmodor_TÉ },
        ...fegyverTételek('TÉ', r, kétkezes),
        { név: 'Beszorítva', érték: r.járulék_TÉ },
        { név: 'Fortély', érték: fortély['TÉ'] },
        { név: 'Merevvért', érték: -hc.merevvértBüntetés },
        { név: 'Taktika', érték: hc.taktikaMods['TÉ'] },
        { név: 'Fogás', érték: ctx.téExtra },
        { név: 'Több tám', érték: r.támadások > 1 ? konstansok.több_támadás_TÉ_levonás : 0 },
        { név: 'Sérülés', érték: téLevonás },
      ],
    },
    VÉ: {
      végső: fejléc.aktívVÉ,
      alap: [
        { név: 'Alap', érték: konstansok.harcérték_alap.VÉ }, { név: 'Gyor', érték: gyorsaság }, { név: 'Ügy', érték: ügyesség },
        { név: 'HM', érték: karakter.HM_VÉ },
      ],
      módosítók: [
        { név: 'Harcmodor', érték: r.harcmodor_VÉ },
        ...fegyverTételek('VÉ', r, kétkezes),
        { név: 'Beszorítva', érték: r.járulék_VÉ },
        { név: 'Fortély', érték: fortély['VÉ'] },
        { név: hc.fogásResult ? 'Fogás' : 'Pajzs', érték: ctx.veBónusz },
        { név: 'Taktika', érték: hc.taktikaMods['VÉ'] },
        { név: 'Helyzet', érték: hc.helyzetMods.VÉ },
        { név: 'Csökkenés', érték: -session.vé_csökkenés },
      ],
    },
    SP: {
      végső: fejléc.aktívSP,
      alap: [{ név: 'Fegyver', érték: sebző.alap_SP }, { név: 'Erőbónusz', érték: sebző.sp_erőbónusz }],
      módosítók: [
        ...(spKétkezes
          ? [spKétkezes.nagyobb, spKétkezes.kisebb].map(f => ({ név: `MF(${f.név})`, érték: f.mf_SP }))
          : [{ név: 'MF', érték: sebző.sp_mf }]),
        { név: 'Idea', érték: sebző.idea_SP },
        { név: 'Fortély', érték: sebzőFortély['SP'] },
        { név: 'Taktika', érték: hc.taktikaMods['SP'] },
      ],
    },
    fegyverhossz: {
      végső: r.fegyverhossz + fortélyHossz,
      alap: [{ név: 'Alap', érték: r.fegyverhossz }],
      módosítók: [{ név: 'Fortély', érték: fortélyHossz }],
    },
    összhossz: kétkezes ? kétkezes.sumFegyverhossz + fortélyHossz : null,
  };
}
