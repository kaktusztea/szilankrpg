import { balFegyver, isHárítóNév, PAJZS_ID, PUSZTA_KÉZ_ID } from '../fegyver-id';
import type { GameData } from '../data-loader';
import type { FegyverAlap, FegyverMod } from '../data-types';
import type { Hely, Karakter, Session } from '../types';
import { buildPajzsFegyverNév } from '../utils';
import { helyzetDef, lookupFegyver } from '../lookup';
import { státuszCsakEgyfegyveres } from '../effekt';

/** Bare-hand pseudo weapon (fegyverek_v2.json "Puszta kéz"); name compare is case-insensitive like every weapon lookup. */
export const isPusztaKéz = (alap: string): boolean => alap.toLowerCase() === 'puszta kéz';

/** Az elsődleges sebzéstípusú mód (a táblázat / harcérték-fejléc ezt mutatja alapból). */
export function elsődlegesMód(fDef: FegyverAlap): FegyverMod {
  return fDef.módok.find(m => m.sebzéstípus === 'elsődleges') ?? fDef.módok[0];
}

/** Fegyverhossz-kategória lookup közös helper */
export function getFegyverhossz(data: GameData, alap: string): number {
  return lookupFegyver(data.fegyverek, alap)?.fegyverhossz ?? 0;
}

/** Hárítófegyver-e (a `Hárító: ` névprefix jelöli, l. `fegyverek_fixed.json`). */
export function isHárító(fDef: { név: string } | undefined): boolean {
  return !!fDef && isHárítóNév(fDef.név);
}

/** Kétkezes fegyver, puszta kéz vagy pajzs a jobb kézben: csak Egyfegyveres fogás lehet (md/064_02_10: kétkezes fegyver mellé nem jár pajzs). */
export function csakEgyfegyveres(data: GameData, karakter: Karakter, jobbId: string): boolean {
  const alap = karakter.fegyverek.find(f => f.id === jobbId)?.alap;
  return !alap || isPusztaKéz(alap) || !!lookupFegyver(data.fegyverek, alap)?.módok.some(m => m.Forgatás === 'kétkezes');
}

/** Másfélkezes / kétkezes fegyver egy kézben: csak az "1 kézzel" módjai (md/068_01_07); más fegyver változatlan. */
export function egykézzelForgatva(fDef: FegyverAlap): FegyverAlap {
  const módok = fDef.egykezes_módok ?? fDef.módok.filter(m => m.Forgatás === 'másfélkezes · 1 kézzel');
  return módok.length ? { ...fDef, módok } : fDef;
}

/** A fegyver a jelen fogásban: egy kézzel, ha az egyik kéz kiesett (Kéz (1)), vagy a másikban tényleg van valami (pajzs, hárító, 2. fegyver; hátason a kantár, ott a kétkezes fegyver tiltott, nem egykezes). */
export function fogásSzerint(fDef: FegyverAlap, karakter: Karakter, session: Session, data: GameData): FegyverAlap {
  if (státuszCsakEgyfegyveres(session, data)) return egykézzelForgatva(fDef);
  if (!fDef.egykezes_módok && session.aktív_helyzetek.some(h => helyzetDef(data, h)?.egy_kéz)) return egykézzelForgatva(fDef);
  const fogás = session.fegyverfogás ?? 'egyfegyveres';
  const foglalt = fogás === 'fegyver_pajzs' ? !!karakter.pajzs?.méret
    : fogás !== 'egyfegyveres' && !!balFegyver(karakter, session);
  return foglalt ? egykézzelForgatva(fDef) : fDef;
}

/**
 * Kétkezes fogás elérhető-e az adott jobb kéz fegyverrel.
 * Egyazon fegyver mindkét kézben is megengedett (pl. 2 db tőr, §26), ezért
 * elég 1 nem-hárító fegyver - a jobb kéz fegyvere önmagával párosítható.
 */
export function kétkezesLehetséges(data: GameData, karakter: Karakter, jobbId: string): boolean {
  const jobbFp = karakter.fegyverek.find(f => f.id === jobbId);
  if (!jobbFp || isPusztaKéz(jobbFp.alap)) return false;
  const jobbDef = lookupFegyver(data.fegyverek, jobbFp.alap);
  if (jobbDef?.módok.some(m => m.Forgatás === 'kétkezes')) return false;
  return karakter.fegyverek.some(fp =>
    !fp.hely && !isPusztaKéz(fp.alap) &&
    !isHárító(lookupFegyver(data.fegyverek, fp.alap)));
}

/** Does the equipment allow this fegyverfogás with the weapon in the right hand (md/064_02_10)? */
export function fogásElérhető(fogás: string, data: GameData, karakter: Karakter, jobbId: string): boolean {
  if (fogás === 'egyfegyveres') return true;
  if (csakEgyfegyveres(data, karakter, jobbId)) return false;
  switch (fogás) {
    case 'fegyver_pajzs': return !!karakter.pajzs?.méret && !karakter.pajzs.hely;
    case 'fegyver_hárító': return karakter.fortélyok.some(f => f.id === 'hárítófegyver_használat' && f.fok > 0)
      && karakter.fegyverek.some(fp => !fp.hely && isHárító(lookupFegyver(data.fegyverek, fp.alap)));
    case 'kétkezes': return kétkezesLehetséges(data, karakter, jobbId);
    default: return true;
  }
}

/** An option of the weapon selects: `id` = the session value (instance id / puszta_kéz / pajzs), `disabled` = why it cannot be chosen. */
export interface FegyverOpció { név: string; id: string; disabled?: string }

/** Why something cannot be used in combat (`hely`); undefined = with the karakter. */
export function helyOk(hely?: Hely): string | undefined {
  if (!hely) return undefined;
  return hely === 'külső' ? 'külső tárolóban' : 'nincs nálad';
}

/** Fegyver opciók listázása */
export function buildFegyverOpciók(karakter: Karakter, data: GameData): FegyverOpció[] {
  const pajzsNév = buildPajzsFegyverNév(karakter);
  return [
    { név: 'Puszta kéz', id: PUSZTA_KÉZ_ID },
    ...karakter.fegyverek.map(f => {
      const fd = lookupFegyver(data.fegyverek, f.alap);
      // Megjelenített név: példány-becenév (f.név) > fegyver-def név > alap (lookup marad fd.név / f.alap).
      // A hárítófegyver csak a gyengébb kézbe való (ott a GyengebbKezSelect kínálja)
      const disabled = helyOk(f.hely) ?? (isHárítóNév(f.alap) ? 'csak a gyengébb kézben' : undefined);
      return { név: f.név || fd?.név || f.alap, id: f.id, disabled };
    }),
    ...(pajzsNév ? [{ név: pajzsNév, id: PAJZS_ID, disabled: helyOk(karakter.pajzs.hely) }] : []),
  ];
}
