import type { GameData } from '../../engine/data-loader';
import type { Karakter } from '../../engine/types';
import { helyzetLetilt } from '../../engine/effekt';
import { fegyverhátrányosExtra } from '../../engine/fegyver-effekt';
import { harcFejlécÉrtékek } from '../harc-cache';
import type { Fegyverviszony } from '../../engine/harc/ve-csokkentes-calc';
import { beszorítvaFegyverviszony, ellenFegyverviszony, fegyverviszony } from '../../engine/harc/talalat';
import { fegyverviszonyBeállít } from '../../engine/taktika/helyzet-helpers';
import { harcos, type Világ } from '../vilag';
import { harcképtelen } from './allapot';

/**
 * The weapon relation of a pair, with the automatic Közrefogás.
 */

/** Fegyverhossz a fegyverviszonyhoz: az aktív fegyver + a fortély `fegyverhossz` módosítói (Lovas / Léglovas harc +2). */
export function fegyverhossz(h: ReturnType<typeof harcFejlécÉrtékek>): number {
  const r = h.ctx!.result;
  return r.fegyverhossz + (r.fortély?.['fegyverhossz'] ?? h.hc.fortelyMods['fegyverhossz'] ?? 0);
}

/** A támadó szemszögéből: fegyverhossz szerinti viszony, a Beszorítva (Beszorítható fegyver) felülírja. Közrefogás nélkül. */
export function hosszFegyverviszony(t: Karakter, c: Karakter, data: GameData): Fegyverviszony {
  const t0 = harcFejlécÉrtékek(data, t);
  const c0 = harcFejlécÉrtékek(data, c);
  if (!t0.ctx || !c0.ctx) return 'fegyverazonosság';
  const hossz = fegyverviszony(fegyverhossz(t0), fegyverhossz(c0), data.konstansok.harc_feloldás.fegyverviszony_küszöb);
  return beszorítvaFegyverviszony(hossz, fegyverhátrányosExtra(t, t.session, data), fegyverhátrányosExtra(c, c.session, data));
}

/**
 * Automatic Közrefogás (md/065_03_02): `id` is attacked in melee by 2+ able opponents in this or the previous round
 * (`plusz`: the attacker of the current blow counts too).
 * shortcut: no positions - "attacked by 2+" stands for "from two sides"; a map position model would replace it.
 */
export function közrefogott(v: Világ, id: string, data: GameData, plusz?: string): boolean {
  const ők = new Set([...(v.harc?.támadók?.[id] ?? []), ...(v.harc?.előzőTámadók?.[id] ?? []), ...(plusz ? [plusz] : [])]);
  const én = harcos(v, id);
  return [...ők].filter(x => { const h = harcos(v, x); return h.oldal !== én.oldal && !harcképtelen(h, data); }).length >= 2;
}

/**
 * Fegyverviszony a pár között (md/064_02_03, harcszimulacio.spec §5.2): fegyverhossz + fortély (Lovas harc: +2);
 * a védő Közrefogás helyzete (`letilt ellenfél_fegyverelőny`) a támadó Fegyverelőnyét semlegesíti. Automatikus
 * Közrefogás (md/065_03_02): a közrefogott harcos Fegyverelőnye semleges - ha ő támad, és ha őt támadják.
 * `tk` / `ck`: the pair with its Fegyverviszony helyzet set - for this action only, not saved. No weapon: Fegyverazonosság.
 */
export function párFegyverviszony(v: Világ, ki: string, cél: string, data: GameData) {
  const t = harcos(v, ki).karakter;
  const c = harcos(v, cél).karakter;
  let fv = hosszFegyverviszony(t, c, data);
  const kézi = helyzetLetilt(c.session, data, 'ellenfél_fegyverelőny');
  const auto = (fv === 'fegyverelőny' && közrefogott(v, ki, data)) || (fv === 'fegyverhátrány' && közrefogott(v, cél, data, ki));
  const közrefogva = kézi || auto;
  if ((fv === 'fegyverelőny' && kézi) || auto) fv = 'fegyverazonosság';
  const beállítva = (k: Karakter, viszony: Fegyverviszony): Karakter => ({ ...k, session: fegyverviszonyBeállít(k.session, viszony, data) });
  return { fv, közrefogva, tk: beállítva(t, fv), ck: beállítva(c, ellenFegyverviszony(fv)) };
}
