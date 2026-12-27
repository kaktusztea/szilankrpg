import type { GameData } from '../data-loader';
import { EGYEDI_FORTÉLY_ID, HARCMODOR_ID, TÁVOLSÁGI_HARCMODOR_ID } from '../azonosito';
import type { Karakter } from '../types';
import { evaluate, buildContext, type ArrayContext } from '../reactive';

export interface KpDetails {
  maradékKp: number;
  primerMaradt: number;
  összesKp: number;
  szekunderKp: number;
  specKp: number;
  kpKépzettségek: number;
  kpFortélyok: number;
  kpHm: number;
  kpCm: number;
  elköltöttKp: number;
  primerKöltés: number;
  primerKeret: number;
}

type KpSor = Record<string, number>;

/** Fortély id → KP per fok: 0 = free (own quota, KM adja), negative = the fortély GIVES KP. */
function fortélyKpPerFok(data: GameData): Map<string, number> {
  const árak = new Map(data.fortelySummaries.map(d => [d.id, d.ingyenes_perszint > 0 ? 0 : d.kp_perfok]));
  árak.set(EGYEDI_FORTÉLY_ID, data.konstansok.kp.egyedi_fortély_perfok);
  return árak;
}

/** The array inputs of the KP rules (rules.json `kp_*`, `primer_*`). Kiérdemelt (KM-given) fortélyok never count. */
function kpTömbök(data: GameData, k: Karakter): ArrayContext {
  const perFok = fortélyKpPerFok(data);
  const árazott = k.fortélyok.filter(f => !f.kiérdemelt).map(f => ({ id: f.id, kp: f.fok * (perFok.get(f.id) ?? 0) }));

  // Szabad fortélyok (the custom one too): the first TSz pieces are free.
  const szabad = new Set([...data.fortelySummaries.filter(d => d.csoport === 'szabad').map(d => d.id), EGYEDI_FORTÉLY_ID]);
  let ingyenesMaradt = k.tsz;
  const fizetett: KpSor[] = [];
  for (const f of árazott) {
    if (f.kp <= 0) continue;
    if (szabad.has(f.id) && ingyenesMaradt > 0) { ingyenesMaradt--; continue; }
    fizetett.push({ kp: f.kp });
  }

  // The harcmodorok (közel + táv) are always primer.
  const primerKépzettségek = new Set([...data.kepzettsegDefs.filter(d => d.primer).map(d => d.id), HARCMODOR_ID, TÁVOLSÁGI_HARCMODOR_ID]);
  const primerFortélyok = new Set(data.primerFortelyok);

  return new Map<string, KpSor[]>([
    ['kp_tábla', data.kepzettsegKp],
    ['képzettségek', k.képzettségek.map(({ szint }) => ({ szint }))],
    ['primer_képzettségek', k.képzettségek.filter(kp => primerKépzettségek.has(kp.id)).map(({ szint }) => ({ szint }))],
    ['fortélyok', fizetett],
    ['primer_fortélyok', árazott.filter(f => primerFortélyok.has(f.id) && f.kp > 0).map(({ kp }) => ({ kp }))],
    ['kp_bónusz_fortélyok', árazott.filter(f => f.kp < 0).map(({ kp }) => ({ bónusz_kp: -kp }))],
  ]);
}

/** Compute all KP breakdown values from karakter + gameData. */
export function calcKpDetails(data: GameData, karakter: Karakter): KpDetails {
  const ctx = buildContext(karakter.tulajdonságok, karakter.tsz, data.konstansok, {
    HM_TÉ: karakter.HM_TÉ, HM_VÉ: karakter.HM_VÉ, CM: karakter.CM,
  });
  const computed = evaluate(data.rules, ctx, kpTömbök(data, karakter));

  return {
    maradékKp: computed.get('maradék_kp') ?? 0,
    primerMaradt: computed.get('primer_maradék') ?? 0,
    összesKp: computed.get('összes_kp') ?? 0,
    szekunderKp: computed.get('összes_szekunder_kp') ?? 0,
    specKp: computed.get('fortély_bónusz_kp') ?? 0,
    kpKépzettségek: computed.get('kp_képzettségek') ?? 0,
    kpFortélyok: computed.get('kp_fortélyok') ?? 0,
    kpHm: computed.get('kp_hm') ?? 0,
    kpCm: computed.get('kp_cm') ?? 0,
    elköltöttKp: computed.get('elköltött_kp') ?? 0,
    primerKöltés: computed.get('primer_költés') ?? 0,
    primerKeret: (computed.get('összes_kp') ?? 0) + (computed.get('fortély_bónusz_kp') ?? 0),
  };
}
