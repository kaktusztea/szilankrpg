import type { GameData } from '../../engine/data-loader';
import { clampEHSzint, EH_SZINT_MAX, type Kocka } from '../../engine/dice';
import { kéDobás } from '../../engine/harc/dobasok';
import { harcFejlécÉrtékek, fortélyCélérték } from '../harc-cache';
import { collectKéDobásInfo, netElőnySzint } from '../../engine/harc/combat-roll-info';
import { lényRegeneráció, véRegeneráció } from '../../engine/harc/talalat';
import { SimHiba } from '../kocka';
import { távTámadások } from '../tavharc';
import { harcos, kitöltött, ÜRES_HARC, type HarcÁllapot, type Világ } from '../vilag';
import type { KezdeményezésLépés } from './lepesek';
import { cserél, sessionCsere } from './allapot';
import { függőManőverHiba } from './sor';
import { taktikaKorlát, taktikáiKözt } from './taktika';
import { fixVéCsökkentésCélon } from './csapas';

/**
 * Round start (VÉ regeneration) and kezdeményezés: the KÉ order and the attack queue built from it.
 */

/** What a new round keeps of the fight's state (the rest starts empty). */
const KÖRÖN_ÁT_MARAD = ['újratöltés', 'tárLövés', 'küzdelemTaktikák', 'küzdelemFüggő', 'közelharcban'] as const;

function újKörHarc(előző: HarcÁllapot | undefined): HarcÁllapot {
  const harc: HarcÁllapot = { ...ÜRES_HARC, előzőKörVeszteség: előző?.körVeszteség ?? {} };
  if (!előző) return harc;
  for (const mező of KÖRÖN_ÁT_MARAD) if (előző[mező]) Object.assign(harc, { [mező]: előző[mező] });
  if (előző.támadók) harc.előzőTámadók = előző.támadók;
  return harc;
}

export function körEleje(v: Világ, data: GameData) {
  függőManőverHiba(v);
  const harc = újKörHarc(v.harc);
  const regeneráció: Record<string, number> = {};
  const épRegeneráció: Record<string, number> = {};
  const fpRegeneráció: Record<string, number> = {};
  let új: Világ = { ...v, harc };
  for (const h of v.harcosok) {
    if (h.halott) continue;
    // Harcos elme (md/fortelyok.harci/harcos_elme): fix + (3. fok) the previous round's lost VÉ.
    const fix = fortélyCélérték(data, h.karakter, 'vé_regeneráció');
    const előzőKörből = fortélyCélérték(data, h.karakter, 'vé_regeneráció_előző_kör') * (harc.előzőKörVeszteség[h.id] ?? 0);
    const fortély = véRegeneráció(h.karakter.session, fix + előzőKörből);
    // Élőholt / szörny (md/064_02_09, karakter.lény_regeneráció): teljes VÉ, ÉP / kör - after Harcos elme.
    const lény = lényRegeneráció(fortély.session, h.karakter.lény_regeneráció, harcFejlécÉrtékek(data, h.karakter).hc.épValue);
    const vé = fortély.visszanyert + lény.vé;
    if (vé) regeneráció[h.id] = vé;
    if (lény.ép) épRegeneráció[h.id] = lény.ép;
    if (lény.fp) fpRegeneráció[h.id] = lény.fp;
    if (vé || lény.ép || lény.fp) új = cserél(új, h.id, x => sessionCsere(x, lény.session));
  }
  return { világ: új, eredmény: { regeneráció, ...kitöltött({ épRegeneráció, fpRegeneráció }) } };
}

/** One harcos' KÉ roll; `ké: -Infinity`: automatikus kudarc, acts last. */
interface KéEredmény { id: string; ké: number }

/** „Lövész nyúl a fegyveréért” (md/150): extra KÉ / Hátrány per harcos on top of the hand-set ones. */
function fegyverértMódosítók(fegyverért: NonNullable<KezdeményezésLépés['fegyverért']>, ids: string[]) {
  const kézi: Record<string, number> = {};
  const eh: Record<string, number> = {};
  for (const f of fegyverért) {
    if (!ids.includes(f.lövész) || !ids.includes(f.támadó)) throw new SimHiba('fegyverért: a lövész és a támadó is résztvevő legyen');
    if (!(f.távolság >= 0) || (f.hátrány !== 1 && f.hátrány !== 2)) throw new SimHiba('fegyverért: távolság ≥ 0 (m), hátrány 1 (kicsi / közepes) vagy 2 (nagy lőfegyver)');
    kézi[f.támadó] = (kézi[f.támadó] ?? 0) - f.távolság;
    eh[f.lövész] = (eh[f.lövész] ?? 0) - f.hátrány;
  }
  return { kézi, eh };
}

function kéDobások(v: Világ, ids: string[], l: KezdeményezésLépés, data: GameData, kocka: Kocka): KéEredmény[] {
  const fegyverért = fegyverértMódosítók(l.fegyverért ?? [], ids);
  return ids.map(id => {
    const h = harcos(v, id);
    if (h.halott) throw new SimHiba(`${id} halott`);
    const k = h.karakter;
    const hc = harcFejlécÉrtékek(data, k).hc;
    const { kéHatások, automatikusKudarc } = collectKéDobásInfo(k.session, k, data, hc.feltételTeljesül);
    // md/081 Automatikus kudarc (KÉ dobás): no roll, acts last in the round.
    if (automatikusKudarc.length) return { id, ké: -Infinity, automatikusKudarc };
    if (Math.abs(l.eh?.[id] ?? 0) > EH_SZINT_MAX) throw new SimHiba(`eh.${id}: -2..+2`);
    const eh = clampEHSzint((l.eh?.[id] ?? netElőnySzint(kéHatások)) + (fegyverért.eh[id] ?? 0));
    const kézi = (l.kézi?.[id] ?? 0) + (fegyverért.kézi[id] ?? 0);
    const dobás = kéDobás(eh, kocka);
    return { id, alap: hc.ké, kézi, eh, dobás, ké: hc.ké + kézi + dobás.eredmény };
  });
}

/** Highest KÉ first; a tie stays in the given order and is marked simultaneous. `vár`: gave up the KÉ, after the rest. */
function kéSorrend(dobások: KéEredmény[], vár: Set<string>): HarcÁllapot['sorrend'] {
  const rendezett = [...dobások].sort((a, b) => Number(vár.has(a.id)) - Number(vár.has(b.id)) || b.ké - a.ké);
  return rendezett.map((d, i) => {
    const előző = rendezett[i - 1];
    const egyidejű = !!előző && d.ké === előző.ké && vár.has(d.id) === vár.has(előző.id);
    return { id: d.id, ké: Number.isFinite(d.ké) ? d.ké : 0, ...kitöltött({ egyidejű }) };
  });
}

/** Everyone's 1st attack in KÉ order, then the 2nd ones, ... (md/063_01). */
function támadásiSor(sorrend: HarcÁllapot['sorrend'], támadások: Record<string, number>, távharcolók: Set<string>): HarcÁllapot['sor'] {
  const sor: HarcÁllapot['sor'] = [];
  for (let index = 1; index <= Math.max(0, ...Object.values(támadások)); index++) {
    for (const { id } of sorrend) {
      if (index <= támadások[id]) sor.push({ ki: id, index, ...kitöltött({ táv: távharcolók.has(id) }) });
    }
  }
  return sor;
}

export function kezdeményezés(v: Világ, l: KezdeményezésLépés, data: GameData, kocka: Kocka) {
  const ids = l.résztvevők ?? v.harcosok.filter(h => !h.halott).map(h => h.id);
  const küzdelem = taktikaKorlát(v, ids, data);
  const dobások = kéDobások(v, ids, l, data, kocka);
  // Kiváró (md/065_02) gives up the KÉ; its TÉ +3 needs no wound since now (csapás → érvénytelenTaktikákNélkül).
  const vár = new Set(ids.filter(id => taktikáiKözt(harcos(v, id).karakter, data, t => !!t.átengedi_ké)));
  const kiváróSeb = Object.fromEntries([...vár].map(id => [id, JSON.stringify(harcos(v, id).karakter.session.sebzések)]));
  const sorrend = kéSorrend(dobások, vár);

  const távharcolók = new Set(l.távharc ?? []);
  for (const id of távharcolók) if (!ids.includes(id)) throw new SimHiba(`távharc: "${id}" nem résztvevő`);
  // md/075: after a reloading nyílpuska shot the whole next round is the reload (no attack at all).
  const újratölt = ids.filter(id => v.harc?.újratöltés?.[id] === v.kör - 1);
  const támadásszám = (id: string): number => {
    if (újratölt.includes(id)) return 0;
    const k = harcos(v, id).karakter;
    return távharcolók.has(id) ? távTámadások(k, data).szám : harcFejlécÉrtékek(data, k).ctx?.result.támadások ?? 0;
  };
  const támadások = Object.fromEntries(ids.map(id => [id, támadásszám(id)]));
  // 1 támadás (md/065_02): a single melee attack this round, whatever the weapon would allow.
  for (const id of ids) {
    if (!távharcolók.has(id) && taktikáiKözt(harcos(v, id).karakter, data, t => t.id === '1_támadás')) támadások[id] = Math.min(1, támadások[id]);
  }
  // Plusz támadás (md/065_02): +1 melee attack this round, paid with an immediate VÉ csökkenés.
  const plusz = ids.filter(id => !távharcolók.has(id) && támadások[id] > 0 && taktikáiKözt(harcos(v, id).karakter, data, t => t.id === 'plusz_támadás'));
  for (const id of plusz) támadások[id]++;

  const sor = támadásiSor(sorrend, támadások, távharcolók);
  let világ: Világ = { ...v, harc: { ...(v.harc ?? ÜRES_HARC), sorrend, sor, ...kitöltött({ kiváróSeb, ...küzdelem }) } };
  const pluszTámadásVéCsökkenés: Record<string, number> = {};
  for (const id of plusz) {
    const r = fixVéCsökkentésCélon(világ, id, data.konstansok.harc_feloldás.plusz_támadás_vé_csökkenés, data);
    világ = r.világ;
    pluszTámadásVéCsökkenés[id] = r.tényleges;
  }
  return {
    világ,
    eredmény: {
      dobások: dobások.map(d => ({ ...d, ké: Number.isFinite(d.ké) ? d.ké : null })), sorrend, sor,
      ...kitöltött({ pluszTámadásVéCsökkenés, újratölt, fegyverért: l.fegyverért }),
    },
  };
}
