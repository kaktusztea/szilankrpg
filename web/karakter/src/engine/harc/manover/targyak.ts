import { balFegyver, jobbFegyver, PAJZS_ID } from '../../fegyver-id';
import { HARCMODOR_ID, képzettségSzint, fortélyFok } from '../../azonosito';
import type { Karakter, Session } from '../../types';
import type { GameData } from '../../data-loader';
import type { FegyverAlap, FegyverExtraDef } from '../../data-types';
import { buildPajzsFegyverNév } from '../../utils';
import { elsődlegesMód } from '../fegyver-helpers';
import { lookupFegyver, fegyverHarcmodorElem } from '../../lookup';

/**
 * The items in hand that matter to a manőver: the active weapon and the extrák carried by weapons / shield.
 */

/** Az aktív (támadó) fegyver a manőver-követelmény gépi kiértékeléséhez. */
export interface AktívFegyverInfo {
  kategória: string;   // pl. "kardvívó", "romboló" (fegyverek.json Kategória)
  sebzésMódja: string; // a jelleg teljes szava, pl. "vágó-egyenes", "szúró", "zúzó" (fegyverek_v2.json jelleg)
  sebzésMódok: string[]; // every mode's jelleg (`bármely_mód`)
  harcmodorSzint: number; // a fegyver kategóriájához tartozó (= használt) harcmodor szintje
}

/**
 * Az aktív jobb kéz fegyverének kategóriája + sebzésmódja + használt harcmodor-szintje a session alapján.
 * null, ha nincs kiválasztott fegyver (puszta kéz / pajzs) → a fegyver-követelmények manuálisak.
 * shortcut: a jobb kéz fegyvere a mérvadó (kétkezes/pajzs finomságát nem bontjuk - a kézifegyveres
 * manőver-követelményekhez ez elég; upgrade: aktív-fegyver-ctx bevonása, ha később kell.)
 */
export function aktívFegyverInfo(karakter: Karakter, session: Session, data: GameData): AktívFegyverInfo | null {
  const fp = jobbFegyver(karakter, session);
  if (!fp) return null;
  const def = lookupFegyver(data.fegyverek, fp.alap);
  if (!def) return null;
  const harcmodor = fegyverHarcmodorElem(data, def.kategória);
  return {
    kategória: def.kategória, sebzésMódja: elsődlegesMód(def).jelleg, sebzésMódok: def.módok.map(m => m.jelleg),
    harcmodorSzint: képzettségSzint(karakter.képzettségek, `${HARCMODOR_ID}/${harcmodor}`),
  };
}

/**
 * Az éppen HASZNÁLT felszerelés: az aktív (jobb kéz) fegyver, a bal kéz fegyvere (kétkezes harc /
 * fegyver+hárító fogás, pl. a hárító passzív extrái), majd a használt pajzs (fegyver+pajzs
 * fogás / pajzs mint fegyver). A pajzs a karakter.fegyverek-en KÍVÜL él (karakter.pajzs), ezért külön kell nézni.
 */
function kézbenLévőTárgyak(karakter: Karakter, session: Session, data: GameData): FegyverAlap[] {
  const bal = (session.fegyverfogás === 'kétkezes' || session.fegyverfogás === 'fegyver_hárító') ? balFegyver(karakter, session) : undefined;
  const ki: FegyverAlap[] = [];
  for (const fp of [jobbFegyver(karakter, session), bal]) {
    const fdef = fp ? lookupFegyver(data.fegyverek, fp.alap) : undefined;
    if (fdef) ki.push(fdef);
  }
  const pajzsHasznált = session.fegyverfogás === 'fegyver_pajzs' || session.aktív_fegyver === PAJZS_ID;
  const pajzsNév = pajzsHasznált ? buildPajzsFegyverNév(karakter) : null;
  const pdef = pajzsNév ? lookupFegyver(data.fegyverek, pajzsNév) : undefined;
  if (pdef) ki.push(pdef);
  return ki;
}

/** Az extrát hordozó, éppen használt felszerelés neve (l. kézbenLévőTárgyak); null, ha egyik sem hordozza. */
export function extraHordozóNév(extraId: string, karakter: Karakter, session: Session, data: GameData): string | null {
  return kézbenLévőTárgyak(karakter, session, data).find(f => f.extrák?.some(e => e.id === extraId))?.név ?? null;
}

/** A nem sebző tárgy extrája a Támadó ablakban akkor releváns, ha passzív, vagy manőverre / tiltás-feloldásra (Belharcos) hat. */
const támadásbanIsReleváns = (def: FegyverExtraDef | undefined): boolean =>
  def?.állapot === 'passzív' || !!def?.hatás?.some(h => h.cél.startsWith('manőver_') || h.cél.startsWith('tiltás:'));

/**
 * Az Extrák popup listája: a sebző fegyver, majd a többi kézben lévő tárgy (bal kéz, pajzs) extrái, id szerint
 * egyedi; ha több tárgy hordozza ugyanazt, mindegyik neve a forrásba kerül. Forrás csak akkor, ha legalább két tárgy
 * ad extrát. `támadóAblak`: a nem sebző tárgyak sebzésre / támadásra ható aktív extrái kimaradnak (nem erre a támadásra hatnak).
 */
export function kézbenLévőExtrák(sebzőDef: FegyverAlap | undefined, karakter: Karakter, session: Session, data: GameData, támadóAblak = false): { id: string; forrás?: string }[] {
  const tárgyak = [...(sebzőDef ? [sebzőDef] : []), ...kézbenLévőTárgyak(karakter, session, data).filter(t => t.név !== sebzőDef?.név)];
  const hordozók = new Map<string, string[]>();
  const adóTárgyak = new Set<string>();
  for (const t of tárgyak) {
    for (const { id } of t.extrák ?? []) {
      if (támadóAblak && t !== sebzőDef && !támadásbanIsReleváns(data.fegyverExtrák?.[id])) continue;
      hordozók.set(id, [...(hordozók.get(id) ?? []), t.név]);
      adóTárgyak.add(t.név);
    }
  }
  return [...hordozók].map(([id, nevek]) => (adóTárgyak.size > 1 ? { id, forrás: nevek.join(', ') } : { id }));
}

/**
 * Az extra `fortély` típusú feltételei teljesülnek-e a karakternél (a fortély "aktivátor": pl. a Manőverfókusz
 * csak a hozzá tartozó `…alkalmas` extrát kapcsolja be, önmagában nem ad bónuszt). A Mesterfegyver fortély
 * fegyverenkénti (a fegyver elemhez kötött), azt itt nem vizsgáljuk. Ismeretlen extra-def / nincs feltétel → true.
 */
export function extraFortélyokTeljesülnek(extraId: string, karakter: Karakter, data: GameData): boolean {
  return (data.fegyverExtrák?.[extraId]?.feltétel ?? []).every(f => {
    if (f.típus !== 'fortély') return true;
    const id = String(f.név ?? f.id);
    return id === 'mesterfegyver' || fortélyFok(karakter.fortélyok, id) >= Math.max(1, Number(f.érték ?? 1));
  });
}
