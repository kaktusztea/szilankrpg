import type { GameData } from '../data-loader';
import type { ExtraKontextus } from '../extrak-info-calc';
import type { Karakter, Session } from '../types';
import { SP_NINCS } from '../data-types';
import { ALKALMI_TÁRGY_ID, aktívTávfegyver, alkalmatlanId } from '../fegyver-id';
import { buildAktívFeltételek } from '../feltetelek';
import { lookupTávfegyver } from '../lookup';
import { aktívStátuszIdk } from '../statusz';
import { getMfFok, távMfKövetelményHiány } from './mesterfegyver-calc';
import {
  calcCÉBontás, calcExtraCÉ, calcTámadásLabel, calcTávSP, calcÚjratöltésEnyhítés, getAktívTfDef, getAlkalmatlanInfo, getFortélyCÉ,
  távharcSession, type CÉBontás,
} from './tavharc-calc';

/** "3x" / "1/2x" attacks per round of a weapon with this CÉ breakdown; '-' for a mágikus one. */
function támadásFelirat(k: Karakter, session: Session, data: GameData, bontás: CÉBontás, tár: number | undefined): string {
  if (bontás.isMágikus) return '-';
  return calcTámadásLabel({
    harcmodorSzint: bontás.harcmodorSzint, sebesség: bontás.sebesség, tár,
    gyorsaság: k.tulajdonságok.gyorsaság,
    újratöltésEnyhítés: calcÚjratöltésEnyhítés(session, k, data),
    alapTámadás: data.konstansok.nyílpuska_alap_támadás,
  });
}

/** Stats of a taken ranged weapon (CÉ / Támadás / SP with its Mesterfegyver bonuses): the cards and the weapon pickers. */
export function távfegyverStatok(k: Karakter, session: Session, data: GameData, index: number) {
  const { alap, idea } = k.távfegyverek[index];
  const def = lookupTávfegyver(data.tavfegyverek, alap);
  const bontás = calcCÉBontás(k, data, session, def, idea, getFortélyCÉ(k, data, session, alap), alap);
  return {
    cé: bontás.cé,
    /** CÉ of the instance's Idea (included in `cé`). */
    ideaCÉ: bontás.idea,
    isMágikus: bontás.isMágikus,
    támadás: támadásFelirat(k, session, data, bontás, def?.tár),
    sp: def?.SP === SP_NINCS ? '-' : calcTávSP(k, data, def, alap).sp,
    mfFok: getMfFok(k, alap),
    /** Unmet Mesterfegyver requirement, or null. */
    mfHiány: távMfKövetelményHiány(k, data, alap),
  };
}

/** A weapon the Távharc fül can shoot / throw; `locked`: not a taken távfegyver but a thrown alkalmatlan weapon / tárgy. */
export interface VirtuálisFegyver {
  /** `session.aktív_távfegyver` value */
  id: string;
  alap: string;
  locked: boolean;
}

export function választhatóTávfegyverek(k: Karakter, data: GameData): VirtuálisFegyver[] {
  const { nevek, alkalmiTárgyNév } = getAlkalmatlanInfo(k, data);
  const lista = [
    ...k.távfegyverek.map(({ id, alap }) => ({ id, alap, locked: false })),
    ...nevek.map(név => ({ id: alkalmatlanId(név), alap: név, locked: true })),
  ];
  if (alkalmiTárgyNév) lista.push({ id: ALKALMI_TÁRGY_ID, alap: alkalmiTárgyNév, locked: true });
  return lista;
}

/** Everything the Távharc fül shows about the active ranged weapon at a distance (m). */
export function aktívTávfegyverÉrtékek(k: Karakter, session: Session, data: GameData, távolság: number) {
  const alkalmatlan = getAlkalmatlanInfo(k, data);
  /** undefined: no active weapon. */
  const def = getAktívTfDef(k, session, data, alkalmatlan);
  // The taken weapon; a thrown alkalmatlan one has none (→ no Mesterfegyver, no Idea).
  const példány = aktívTávfegyver(k, session);
  const alap = példány?.alap ?? '';
  const bontás = calcCÉBontás(k, data, session, def, példány?.idea, getFortélyCÉ(k, data, session, példány?.alap));
  const cella = Math.ceil(távolság / bontás.osztó);
  const mfFok = példány ? getMfFok(k, alap) : 0;

  // Alkalmatlan weapon / Alkalmi tárgy: its hajítás helyzet applies automatically (not stored in the session).
  const távSession = távharcSession(k, session, data, alkalmatlan);
  const extraKontextus: ExtraKontextus = {
    aktívFeltételek: buildAktívFeltételek(távSession, data),
    fortélyFokok: new Map(k.fortélyok.map(f => [f.id, f.fok])),
    fegyverMfFok: mfFok,
    cella,
    aktívStátuszok: aktívStátuszIdk(session.aktív_státuszok),
    aktívManőver: session.aktív_manőver || undefined,
  };
  const extraCÉ = calcExtraCÉ(def, data, extraKontextus);
  return {
    def, bontás, cella, mfFok, távSession, extraKontextus, extraCÉ,
    idea: példány?.idea ?? 0,
    cé: bontás.cé + extraCÉ,
    távSP: calcTávSP(k, data, def, alap),
    támadás: támadásFelirat(k, session, data, bontás, def?.tár),
  };
}

export type AktívTávfegyverÉrtékek = ReturnType<typeof aktívTávfegyverÉrtékek>;
