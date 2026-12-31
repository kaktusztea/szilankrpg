import { fegyverHivatkozásHiba, fegyverIdHiba } from '../engine/fegyver-id';
import type { GameData } from '../engine/data-loader';
import type { Karakter } from '../engine/types';
import { taktikaDef } from '../engine/lookup';
import { getExtraFokok } from '../engine/taktika/taktika-helpers';
import { kötelezőTársak } from '../engine/taktika/kotelezo-taktika';
import { taktikaTiltásOka, véTúllép } from '../engine/taktika/taktika-megkotes';
import { SimHiba } from './kocka';
import { harcos, mezőÍr, type Változás, type Világ } from './vilag';
import { cserél, harcképtelen } from './harc';

/** Set a karakter field (path under the karakter, e.g. "session.aktív_státuszok", "tulajdonságok.erő"). */
/** `kombóSzabad`: session.aktív_taktikák without the kombó / fok / VÉ check (what-if combo search, sim/kombo.ts). */
export interface BeállítLépés { lépés: 'beállít'; ki: string; mező: string; érték: unknown; kombóSzabad?: boolean }

const TAKTIKA_MEZŐ = 'session.aktív_taktikák';

/** The taktikák must be a legal pick, as in the webapp picker: megkötések, kombó, available fok, VÉ ceiling, compulsory társ. */
export function taktikaHiba(karakter: Karakter, ellenfélSzám: number, data: GameData): string | null {
  const lista = karakter.session.aktív_taktikák;
  for (let i = 0; i < lista.length; i++) {
    const t = lista[i];
    const előtte = lista.slice(0, i);
    const ok = taktikaTiltásOka(t.név, { ...karakter.session, aktív_taktikák: előtte }, karakter, data);
    if (ok) return `${t.név}: ${ok}`;
    const def = taktikaDef(data, t.név)!;
    if (def.fokozatos) {
      const fokok = getExtraFokok(def, karakter, data).map(f => f.fok);
      if (t.fok == null || !fokok.includes(t.fok)) return `${t.név}: fok ${t.fok ?? 'hiányzik'}, elérhető: ${fokok.join(' / ')}`;
    }
    // Informative in the webapp (needs the scene): "Több ellenféllel való harc esetén" not allowed (Kiváró).
    if (ellenfélSzám > 1 && def.megkötések?.some(m => m.típus === 'többes_harc' && m.mód === 'tiltott')) return `${t.név}: több ellenfél (${ellenfélSzám}) ellen nem választható`;
    if (véTúllép(előtte, t.név, t.fok, data)) return `${t.név}: VÉ-eltolás ±${data.konstansok.taktika_vé_eltolás_limit} fölé menne`;
  }
  const hiányzó = kötelezőTársak(karakter.session, karakter, data).find(t => !lista.some(a => a.név === t.taktika.név));
  return hiányzó ? `${hiányzó.forrás}: kötelező mellé: ${hiányzó.taktika.név}` : null;
}

/** Weapon ids after the change: a new list needs ids and must keep the weapon in hand; a hand can only refer to an existing weapon. */
function fegyverHiba(karakter: Karakter, mező: string): string | null | undefined {
  const [gyökér, almező] = mező.split('.');
  if (gyökér === 'fegyverek') return fegyverIdHiba(karakter) ?? fegyverHivatkozásHiba(karakter, 'aktív_fegyver');
  if (gyökér === 'távfegyverek') return fegyverIdHiba(karakter) ?? fegyverHivatkozásHiba(karakter, 'aktív_távfegyver');
  if (almező === 'aktív_fegyver' || almező === 'aktív_fegyver_bal' || almező === 'aktív_távfegyver') return fegyverHivatkozásHiba(karakter, almező);
  return null;
}

/** Setting the taktikák is a new declaration: the per_küzdelem limits count them again (sim/harc taktikaKorlát). */
function újBejelentés(v: Világ, ki: string): Világ {
  if (!v.harc?.küzdelemFüggő?.[ki]) return v;
  const { [ki]: _, ...küzdelemFüggő } = v.harc.küzdelemFüggő;
  return { ...v, harc: { ...v.harc, küzdelemFüggő } };
}

export function beállít(világ: Világ, l: BeállítLépés, data: GameData): { világ: Világ; eredmény: null; változás: Változás[] } {
  const én = harcos(világ, l.ki);
  const karakter = structuredClone(én.karakter);
  let előtte: unknown;
  try { előtte = mezőÍr(karakter, l.mező, l.érték); } catch (e) { throw new SimHiba(`beállít: ${(e as Error).message}`); }
  const hiba = fegyverHiba(karakter, l.mező);
  if (hiba) throw new SimHiba(`beállít: ${hiba}`);
  if (l.mező === TAKTIKA_MEZŐ && !l.kombóSzabad) {
    const ellenfélSzám = világ.harcosok.filter(h => h.oldal !== én.oldal && !harcképtelen(h, data)).length;
    const tiltás = taktikaHiba(karakter, ellenfélSzám, data);
    if (tiltás) throw new SimHiba(`beállít: ${tiltás}`);
  }
  const alap = l.mező === TAKTIKA_MEZŐ ? újBejelentés(világ, l.ki) : világ;
  return {
    világ: cserél(alap, l.ki, h => ({ ...h, karakter })), eredmény: null,
    változás: [{ harcos: l.ki, mező: l.mező, előtte, utána: l.érték }],
  };
}
