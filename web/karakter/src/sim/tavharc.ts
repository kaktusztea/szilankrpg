import type { GameData } from '../engine/data-loader';
import { SP_NINCS, type TavharcSzorzok } from '../engine/data-types';
import { clampEHSzint, rollElőnyHátrányDie, type Kocka } from '../engine/dice';
import { harcFejlécÉrtékek } from '../engine/harc/harc-fejlec-calc';
import { collectCéDobásInfo, collectDobásInfo, netElőnySzint, sebzésElőnyK20ból, távjellegMátrixKulcs } from '../engine/harc/combat-roll-info';
import { aktuálisSFÉ, sebTípus } from '../engine/harc/talalat';
import { karakterPáncélosztály, páncélSpDelta } from '../engine/harc/tamadas-allapot';
import { calcAkrobatikaÉrték } from '../engine/tavharc/loveskiteres-calc';
import { calcCÉBontás, calcSzorzóÖsszeg, calcTávSP, calcVÉ, getAktívTfDef, getAlkalmatlanInfo, getFortélyCÉ, type SzorzóState } from '../engine/tavharc/tavharc-calc';
import { SimHiba } from './kocka';
import { harcos, type Világ } from './vilag';
import { párEllenőrzés, sebAlkalmaz, sorbólKövetkező } from './harc';

/**
 * Távharc (md/07x): Célzó dobás CÉ + k20 vs cél VÉ (szorzók összege × cella, md/072), találat → Sebzésdobás (k20, Előny a
 * CÉ k20-ból) + táv-SP + páncél mátrix - SFÉ → ÉP, VÉ -3. A cél Lövéskitérése (md/073): Akrobatika + Gyorsaság + k10 a
 * fegyver-kategória + táv célszáma ellen; siker → a lövés elveszett, kudarc → célpont mozgás „Sikertelenül kitérő".
 * The numbers come from engine/tavharc/ (the Távharc fül uses the same functions).
 */

type SzorzóKulcs = keyof TavharcSzorzok;

export interface LövésLépés {
  lépés: 'lövés';
  ki: string;
  cél: string;
  /** Distance in metres (md/072 cella = távolság / Osztó ↑). */
  távolság: number;
  /** Szorzó ids per group (tavharc_szorzok.json); missing = the Távharc fül default. */
  szorzók?: Partial<Record<SzorzóKulcs, number>>;
  /** The target tries a Lövéskitérés against this incoming category (konstansok.lövéskitérés key). */
  kitérés?: string;
  eh?: number;
  kézi?: number;
  sebzésEh?: number;
  sebzésKézi?: number;
  elpusztíthatatlan?: boolean;
  dobások?: number[];
}

export const TÁVHARC_KULCSOK = {
  lövés: ['lépés', 'ki', 'cél', 'távolság', 'szorzók', 'kitérés', 'eh', 'kézi', 'sebzésEh', 'sebzésKézi', 'elpusztíthatatlan', 'dobások'],
};

/** Group → SzorzóState field. */
const SZORZÓ_MEZŐ: Record<SzorzóKulcs, keyof SzorzóState> = {
  célpont_mozgás: 'célMozgásId', lövész_mozgás: 'lövészMozgásId', célpont_méret: 'méretId', észlelhetőség: 'észlelhetőségId', szél: 'szélId',
};
/** md/073: a failed Lövéskitérés makes the target a "Sikertelenül szándékosan kitérő cél" (célpont mozgás). */
const KITÉRŐ_CÉL = 'Sikertelenül szándékosan kitérő cél';

/** The Távharc fül's default multipliers (TavharcScreen). */
function alapSzorzók(sz: TavharcSzorzok): SzorzóState {
  return {
    célMozgásId: sz.célpont_mozgás[0]?.id ?? 1,
    lövészMozgásId: sz.lövész_mozgás[0]?.id ?? 1,
    méretId: sz.célpont_méret.find(m => m.szorzó === 0)?.id ?? 4,
    észlelhetőségId: sz.észlelhetőség[0]?.id ?? 0,
    szélId: sz.szél[0]?.id ?? 0,
  };
}

export function lövés(v: Világ, l: LövésLépés, data: GameData, kocka: Kocka) {
  párEllenőrzés(v, l.ki, l.cél, data);
  if (!(l.távolság > 0)) throw new SimHiba('távolság: pozitív (méter)');
  if (Math.abs(l.eh ?? 0) > 2 || Math.abs(l.sebzésEh ?? 0) > 2) throw new SimHiba('eh / sebzésEh: -2..+2');
  // shortcut: a lövés uses up the shooter's next melee attack slot (the kezdeményezés sor counts melee attacks, not the
  // weapon's ranged rate - calcTámadásLabel); upgrade when a ranged round needs its own attack count.
  const { tétel, maradék, kimaradt } = sorbólKövetkező(v, l.ki, data);
  let világ: Világ = v.harc ? { ...v, harc: { ...v.harc, sor: maradék } } : v;
  const k = harcos(v, l.ki).karakter;
  const c = harcos(v, l.cél).karakter;
  const def = getAktívTfDef(k, k.session, data, getAlkalmatlanInfo(k, data));
  if (!def) throw new SimHiba(`${l.ki}: nincs aktív távfegyver (session.aktív_távfegyver_index)`);
  const példány = k.távfegyverek[k.session.aktív_távfegyver_index];
  const bontás = calcCÉBontás(k, data, k.session, def, (példány?.idea ?? 0) - (def.idea_default ?? 0), getFortélyCÉ(k, data, k.session, példány?.alap));
  const cella = Math.ceil(l.távolság / bontás.osztó);

  // Multipliers: defaults, then the step's choices.
  const sz = data.tavharcSzorzok;
  const állapot = alapSzorzók(sz);
  for (const [csoport, id] of Object.entries(l.szorzók ?? {}) as [SzorzóKulcs, number][]) {
    const lista = sz[csoport];
    if (!lista) throw new SimHiba(`szorzók: ismeretlen csoport "${csoport}" (${Object.keys(SZORZÓ_MEZŐ).join(', ')})`);
    if (!lista.some(e => e.id === id)) throw new SimHiba(`szorzók.${csoport}: id ${lista.map(e => `${e.id} (${e.leírás})`).join(', ')}`);
    állapot[SZORZÓ_MEZŐ[csoport]] = id;
  }
  const alap = { lövész: l.ki, cél: l.cél, sorTétel: tétel ?? null, kimaradt, fegyver: def.név, távolság: l.távolság, osztó: bontás.osztó, cella, cé: bontás.cé };

  // Lövéskitérés (md/073): before the Célzó dobás.
  let kitérés: Record<string, unknown> | null = null;
  if (l.kitérés !== undefined) {
    const sávok = data.konstansok.lövéskitérés[l.kitérés];
    if (!sávok) throw new SimHiba(`kitérés: ${Object.keys(data.konstansok.lövéskitérés).join(' / ')}`);
    // Beyond the last band the farthest band's target number applies.
    const sáv = sávok.find(s => l.távolság <= s.max_táv) ?? sávok[sávok.length - 1];
    const bázis = calcAkrobatikaÉrték(c, data);
    const dobás = kocka(10);
    const siker = bázis + dobás >= sáv.célszám;
    kitérés = { kategória: l.kitérés, bázis, dobás, összeg: bázis + dobás, célszám: sáv.célszám, siker };
    if (siker) return { világ, eredmény: { ...alap, kitérés, kimenet: 'kitért' } };
    const kitérő = sz.célpont_mozgás.find(e => e.leírás === KITÉRŐ_CÉL);
    if (kitérő) állapot.célMozgásId = kitérő.id;
  }

  const szorzóÖsszeg = calcSzorzóÖsszeg(sz, állapot);
  const vé = calcVÉ(szorzóÖsszeg, cella);
  const céInfo = collectCéDobásInfo(k.session, k, data);
  const eh = l.eh ?? clampEHSzint(netElőnySzint(céInfo.céHatások));
  const céDobás = rollElőnyHátrányDie(eh, 20, kocka);
  const célzóÉrték = bontás.cé + (l.kézi ?? 0) + céDobás.eredmény;
  const dobásRész = {
    ...alap, szorzók: állapot, szorzóÖsszeg, vé, ...(kitérés ? { kitérés } : {}),
    céEh: eh, céHatások: céInfo.céHatások.map(h => `${h.forrás.replace('\n', ' ')}: ${h.operátor} ${h.érték}`), céDobás, célzóÉrték,
  };
  if (célzóÉrték < vé) return { világ, eredmény: { ...dobásRész, kimenet: 'nem_talált' } };

  // Sebzés (CelzoDobasPopup → SebzesPopup): Előny from the CÉ k20, táv-SP, páncél mátrix + extrák, SFÉ - Átütés.
  const sp = calcTávSP(k, data, def, példány?.alap ?? '');
  if (def.SP === SP_NINCS) return { világ, eredmény: { ...dobásRész, kimenet: 'talált', nemSebez: 'a fegyver nem sebez' } };
  const jelleg = távjellegMátrixKulcs(def.sebzésjelleg);
  const dobásInfo = collectDobásInfo(k.session, k, data);
  const sebEh = l.sebzésEh ?? clampEHSzint(sebzésElőnyK20ból(céDobás.eredmény) + netElőnySzint(dobásInfo.sebzésHatások));
  const páncél = karakterPáncélosztály(c, c.session, data.sebzésjellegPáncélMátrix);
  const th = harcFejlécÉrtékek(data, k);
  const pd = jelleg ? páncélSpDelta(data.sebzésjellegPáncélMátrix, jelleg, páncél, def.extrák?.map(id => ({ id })), data.fegyverExtrák, th.hc.extraKontextus) : { delta: 0 };
  const sebDobás = rollElőnyHátrányDie(sebEh, 20, kocka);
  const spÖssz = sebDobás.eredmény + sp.sp + pd.delta + (l.sebzésKézi ?? 0);
  const sfé = aktuálisSFÉ(harcFejlécÉrtékek(data, c).hc.sfé_fizikai, def.Átütés ?? 0);
  const végsőSP = Math.max(0, spÖssz - sfé);
  const seb = sebAlkalmaz(világ, l.cél, végsőSP, sebTípus(jelleg), data, kocka, { véTalálat: true, elpusztíthatatlan: l.elpusztíthatatlan, bunyó: false });
  világ = seb.világ;
  return {
    világ,
    eredmény: {
      ...dobásRész, kimenet: 'talált', sebzésEh: sebEh, sebzésDobás: sebDobás, alapSP: sp.sp, spBónuszok: sp.bónuszok, páncélosztály: páncél,
      páncélDelta: pd.delta, sp: spÖssz, sfé, átütés: def.Átütés ?? 0, végsőSP, ...seb.eredmény, események: seb.események,
    },
  };
}
