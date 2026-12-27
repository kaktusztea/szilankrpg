import { balFegyver, jobbFegyver } from '../fegyver-id';
import type { Kepzettseg } from '../types';
import type { Karakter, Session } from '../types';
import type { GameData } from '../data-loader';
import type { KonstansokRaw } from '../data-types';
import { fortélyFok } from '../azonosito';
import { isHárító } from './fegyver-helpers';
import { elsődlegesMód } from './fegyver-calc';
import { helyzetDefId, lookupFegyver, fortélyDef } from '../lookup';
import { buildPajzsFegyverNév } from '../utils';
import { alkalmazEffektek } from '../extrak-effekt';
import { használatHiány } from './manover-dobas-calc';
import { evaluate, buildContext } from '../reactive';
import { páncélStringKontextus, páncélSzámInputok } from './shared';
import { findMfFokByName } from '../mf-utils';

/** The armour's own values (Harcértékek fül; no session: worn or not does not matter here). */
export function calcPancelValues(k: Karakter, data: GameData): { sfé_fizikai: number; sfé_energia: number; mgt: number; ár: number } {
  if (!k.páncél.alap) return { sfé_fizikai: 0, sfé_energia: 0, mgt: 0, ár: 0 };
  const { konstansok } = data;
  const ctx = buildContext(k.tulajdonságok, k.tsz, konstansok, páncélSzámInputok(k.páncél));
  const computed = evaluate(data.rules, ctx, buildPancelLookups(konstansok), páncélStringKontextus(k.páncél));
  return {
    sfé_fizikai: computed.get('sfé_fizikai') ?? 0,
    sfé_energia: computed.get('sfé_energia') ?? 0,
    mgt: computed.get('páncél_MGT') ?? 0,
    ár: computed.get('páncél_ár') ?? 0,
  };
}

/** Páncél lookup táblák építése */
export function buildPancelLookups(
  konstansok: Pick<KonstansokRaw,
    'páncél_csatolt_tag_mgt' | 'páncél_struktúrák' | 'páncél_fémalapanyagok'
    | 'páncél_méret_illeszkedés' | 'merevvértviselet_bónuszok'
    | 'alapanyag_ár_szorzó' | 'ár_szorzó_idea' | 'páncél_ár_szorzó_kidolgozottság'>,
): Map<string, Record<string, number | string>[]> {
  const lookupArrays = new Map<string, Record<string, number | string>[]>();
  const csatoltMgt = konstansok.páncél_csatolt_tag_mgt;
  lookupArrays.set('csatolt_mgt_merev', Object.entries(csatoltMgt.merevvért_fém).map(([n, v]) => ({ név: n, érték: v })));
  lookupArrays.set('csatolt_mgt_fém', Object.entries(csatoltMgt.hajlékonyvért_fém).map(([n, v]) => ({ név: n, érték: v })));
  lookupArrays.set('csatolt_mgt_nemfém', Object.entries(csatoltMgt.hajlékonyvért_nem_fém).map(([n, v]) => ({ név: n, érték: v })));
  lookupArrays.set('struktúrák', konstansok.páncél_struktúrák.map(s => ({
    név: s.struktúra, mgt: s.mgt, struktúra_sfé_fizikai: s.sfé_fizikai,
    struktúra_sfé_energia: s.sfé_energia, merev: s.merev ? 1 : 0, fém: s.fém ? 1 : 0,
    struktúra_ár: s.ár_szorzó
  })));
  lookupArrays.set('fémalapanyagok', konstansok.páncél_fémalapanyagok.map(a => ({ anyag: a.anyag, mgt: a.mgt, sfé_bónusz: a.sfé_bónusz })));
  lookupArrays.set('méret_tábla', konstansok.páncél_méret_illeszkedés.map(m => ({ név: m.fokozat, érték: m.mgt })));
  lookupArrays.set('merevvért_tábla', konstansok.merevvértviselet_bónuszok.map(b => ({ fok: b.fok, csökkentés: b.TÉ_büntetés_csökkentés })));
  // Ár lookupok (páncél_ár szabály, rules.json): alapanyag + idea + kidolgozottság szorzók
  lookupArrays.set('alapanyag_ár', Object.entries(konstansok.alapanyag_ár_szorzó).map(([anyag, v]) => ({ anyag, érték: v })));
  lookupArrays.set('idea_ár', konstansok.ár_szorzó_idea.map(r => ({ idea: r.idea, érték: r.ár_szorzó })));
  lookupArrays.set('kidolgozottság_ár', Object.entries(konstansok.páncél_ár_szorzó_kidolgozottság).map(([n, v]) => ({ név: n, érték: v })));
  return lookupArrays;
}

/** Pajzsbénító extra (md/068_01_03) effect from its data: Pajzs-VÉ levonás (positive) and the target's Blokkolt helyzet name. */
export function pajzsBénítás(data: GameData, extraId: string | undefined): { levonás: number; helyzet: string } | null {
  const h = extraId ? data.fegyverExtrák[extraId]?.hatás : undefined;
  const vé = h?.find(x => x.cél === 'pajzs-VÉ');
  const helyzetId = h?.find(x => x.cél.startsWith('ellenfél_harci_helyzet:'))?.cél.split(':')[1];
  const helyzet = helyzetId ? helyzetDefId(data, helyzetId)?.név : undefined;
  return vé?.érték != null && helyzet ? { levonás: Math.abs(vé.érték), helyzet } : null;
}

/** Belharcban a pajzs legfeljebb "kis" pajzsként számít (testközelben a nagy pajzs használhatatlan). */
export function számítóPajzsméret(méret: string, belharcban: boolean, data: GameData): string {
  const méretek = ['kis', 'közepes', 'nagy'];
  const max = data.konstansok.belharc_pajzs_max_méret;
  return belharcban && méretek.indexOf(méret) > méretek.indexOf(max) ? max : méret;
}

/**
 * A fegyver mellett tartott pajzs VÉ-je és TÉ levonása (engine_spec §13): a pajzs saját VÉ-je + a Pajzshasználat fok bónusza
 * - rongálás - beakadt fegyver, majd a hiányzó használati követelmények (fokonként TÉ -3, fok nélkül VÉ fele ↓).
 */
export function pajzsVédelem(k: Karakter, session: Session, data: GameData): { VÉ: number; TÉ: number } {
  const méret = számítóPajzsméret(k.pajzs.méret, session.aktív_helyzetek.includes('Belharci helyzet'), data);
  const def = lookupFegyver(data.fegyverek, buildPajzsFegyverNév({ ...k, pajzs: { ...k.pajzs, méret } }) ?? '');
  if (!def) return { VÉ: 0, TÉ: 0 };
  const fok = fortélyFok(k.fortélyok, 'pajzshasználat');
  const bónusz = (fortélyDef(data, 'pajzshasználat')?.fokok.find(f => f.fok === fok)?.módosítók ?? [])
    .filter(m => m.cél === 'VÉ' && m.alcél === 'felszerelés:pajzs').reduce((s, m) => s + m.érték, 0);
  const levonás = (k.pajzs.vé_levonás ?? 0) + (pajzsBénítás(data, session.pajzs_bénítás)?.levonás ?? 0);
  const hatások = használatHiány(def, k, data, session).flatMap(h => (h.hiány === 'tiltás' ? [] : h.hiány));
  return {
    VÉ: Math.max(0, alkalmazEffektek(elsődlegesMód(def).VÉ + bónusz - levonás, hatások.filter(h => h.cél === 'VÉ'))),
    TÉ: alkalmazEffektek(0, hatások.filter(h => h.cél === 'TÉ')),
  };
}

/** Pajzs és Hárítófegyver VÉ + Fogás összesítő */
export function calcFogas(k: Karakter, session: Session, data: GameData, _fortelyMods: Record<string, number>): {
  pajzsVÉ: number;
  fogásResult: { név: string; VÉ_bónusz: number; TÉ_büntetés: number } | null;
} {
  const { konstansok } = data;

  const hasPajzs = session.fegyverfogás === 'fegyver_pajzs';
  const { VÉ: pajzsVÉ, TÉ: pajzsTÉBüntetés } = hasPajzs ? pajzsVédelem(k, session, data) : { VÉ: 0, TÉ: 0 };

  let hárítóVÉ = 0;
  let hárítóNév = '';
  if (session.fegyverfogás === 'fegyver_hárító') {
    const hFp = balFegyver(k, session);
    if (hFp) {
      const hDef = lookupFegyver(data.fegyverek, hFp.alap);
      if (isHárító(hDef)) {
        hárítóVÉ = elsődlegesMód(hDef!).VÉ;
        hárítóNév = hFp.név || hFp.alap;  // instance nickname for display
        const hMfFok = findMfFokByName(k, hDef!.név, hFp.alap);
        if (hMfFok) {
          const hMf = konstansok.mesterfegyver_bónuszok.find(b => b.fok === hMfFok);
          if (hMf) hárítóVÉ += hMf.VÉ;
        }
        const hatások = használatHiány(hDef!, k, data, session).flatMap(h => (h.hiány === 'tiltás' ? [] : h.hiány));
        hárítóVÉ = alkalmazEffektek(hárítóVÉ, hatások.filter(h => h.cél === 'VÉ'));
      }
    }
  }

  let fogásResult: { név: string; VÉ_bónusz: number; TÉ_büntetés: number } | null = null;
  if (pajzsVÉ > 0 || pajzsTÉBüntetés < 0) {  // the TÉ penalty stays even if the shield VÉ is 0
    const jobbFp = jobbFegyver(k, session);
    fogásResult = { név: (jobbFp?.név || jobbFp?.alap || 'Fegyver') + ' + Pajzs', VÉ_bónusz: pajzsVÉ, TÉ_büntetés: pajzsTÉBüntetés };
  } else if (session.fegyverfogás === 'fegyver_hárító' && hárítóVÉ > 0) {
    const jobbFp = jobbFegyver(k, session);
    fogásResult = { név: (jobbFp?.név || jobbFp?.alap || 'Fegyver') + ' + ' + hárítóNév, VÉ_bónusz: hárítóVÉ, TÉ_büntetés: 0 };
  }

  return { pajzsVÉ, fogásResult };
}

/** Fájdalomtűrés enyhítés lookup */
export function calcFtEnyhites(képzettségek: Kepzettseg[], ftTable: { szint: number; enyhítés: number }[]): number {
  const ftSzint = képzettségek.find(kp => kp.id === 'fájdalomtűrés')?.szint ?? 0;
  let enyhítés = 0;
  for (const row of ftTable) {
    if (ftSzint >= row.szint) enyhítés = row.enyhítés;
  }
  return enyhítés;
}
