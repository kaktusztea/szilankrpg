import type { GameData } from '../../engine/data-loader';
import { pajzsBénítás } from '../../engine/harc/pancel-calc';
import { SimHiba } from '../kocka';
import { harcos, type HarcÁllapot, type Világ } from '../vilag';
import type { PasszLépés, KihúzásLépés } from './lepesek';
import { cserél, sessionCsere, harcképtelen } from './allapot';

/**
 * The attack queue: whose turn it is.
 */

/** A started manőver must be finished first (its phases are steps of their own). */
export function függőManőverHiba(v: Világ) {
  const m = v.harc?.manőver;
  if (m) throw new SimHiba(`folyamatban: ${m.ki} "${m.manőver}" manővere (${m.fázisok[m.eredmények.indexOf('pending')]} fázis): manőver_fázis`);
}

/** The attack queue with dead / out-of-fight heads dropped (they lose their turn). */
function aktuálisSor(v: Világ, data: GameData) {
  const sor = [...(v.harc?.sor ?? [])];
  const kimaradt: string[] = [];
  while (sor.length && harcképtelen(harcos(v, sor[0].ki), data)) kimaradt.push(sor.shift()!.ki);
  return { sor, kimaradt };
}

export function sorbólKövetkező(v: Világ, ki: string, data: GameData) {
  függőManőverHiba(v);
  const { sor, kimaradt } = aktuálisSor(v, data);
  // `sorrend`: there was a kezdeményezés this round; without one the attacks are free (single tests).
  if (!sor.length && (v.harc?.sor.length || v.harc?.sorrend.length)) throw new SimHiba('a kör támadásai elfogytak: kör_vége / kör_eleje');
  if (sor.length && sor[0].ki !== ki) throw new SimHiba(`most "${sor[0].ki}" következik (${sor[0].bónusz ? 'Kaszabolás bónusz' : `${sor[0].index}.`} támadás)`);
  return { tétel: sor[0] as HarcÁllapot['sor'][number] | undefined, maradék: sor.slice(1), kimaradt };
}

export function párEllenőrzés(v: Világ, ki: string, cél: string, data: GameData) {
  if (ki === cél) throw new SimHiba('a cél nem lehet önmaga');
  if (harcos(v, cél).halott) throw new SimHiba(`${cél} halott`);
  if (harcképtelen(harcos(v, ki), data)) throw new SimHiba(`${ki} harcképtelen (passz)`);
}

export function passz(v: Világ, l: PasszLépés, data: GameData) {
  const { tétel, maradék, kimaradt } = sorbólKövetkező(v, l.ki, data);
  if (!tétel) throw new SimHiba('passz: nincs támadási sor (előbb kezdeményezés)');
  return { világ: { ...v, harc: { ...v.harc!, sor: maradék } }, eredmény: { passz: tétel, kimaradt } };
}

export function kihúzás(v: Világ, l: KihúzásLépés, data: GameData) {
  const s = harcos(v, l.ki).karakter.session;
  const b = pajzsBénítás(data, s.pajzs_bénítás);
  if (!b) throw new SimHiba(`kihúzás: ${l.ki} pajzsában nincs beakadt fegyver`);
  const { tétel, maradék, kimaradt } = sorbólKövetkező(v, l.ki, data);
  // md/063_01 Akció elvesztése: no attack left this round → it costs the next round's Akció, so it waits for that turn.
  // Round 0 without a kezdeményezés is before the fight: free (a shot there already makes a `harc` for its reload).
  if (v.harc && v.kör > 0 && !tétel) throw new SimHiba(`kihúzás: ${l.ki} harc közben csak a saját sorhelyén húzhatja ki (kör_eleje + kezdeményezés után)`);
  const elvesztett = tétel ? 1 + maradék.filter(t => t.ki === l.ki).length : 0;
  const harc = v.harc && { ...v.harc, sor: maradék.filter(t => t.ki !== l.ki) };
  const világ = cserél({ ...v, harc }, l.ki, h => sessionCsere(h, { ...s, pajzs_bénítás: undefined, aktív_helyzetek: s.aktív_helyzetek.filter(x => x !== b.helyzet) }));
  return { világ, eredmény: { kihúzás: l.ki, sorTétel: tétel ?? null, kimaradt, elvesztettTámadás: elvesztett, levettHelyzet: b.helyzet } };
}
