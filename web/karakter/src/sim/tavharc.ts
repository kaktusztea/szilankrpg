import { aktívTávfegyver } from '../engine/fegyver-id';
import type { GameData } from '../engine/data-loader';
import type { Karakter } from '../engine/types';
import { SP_NINCS, type TavharcSzorzok } from '../engine/data-types';
import { clampEHSzint, type Kocka } from '../engine/dice';
import { céDobás as céKocka, lövéskitérésDobás, sebzésDobás } from '../engine/harc/dobasok';
import { harcFejlécÉrtékek } from './harc-cache';
import { collectCéDobásInfo, collectDobásInfo, netElőnySzint, sebzésElőnyK20ból, távjellegMátrixKulcs } from '../engine/harc/combat-roll-info';
import { aktuálisSFÉ, sebTípus } from '../engine/harc/talalat';
import { aktívHatásokCélra, alkalmazEffektek } from '../engine/extrak-effekt';
import { karakterPáncélosztály, páncélSpDelta } from '../engine/harc/tamadas-allapot';
import { calcAkrobatikaÉrték } from '../engine/tavharc/loveskiteres-calc';
import { calcCÉBontás, calcExtraCÉ, calcSzorzóÖsszeg, calcTávSP, calcVÉ, calcÚjratöltésEnyhítés, getAktívTfDef, getAlkalmatlanInfo, getFortélyCÉ, távharcSession, távTámadásokSzáma, type SzorzóState } from '../engine/tavharc/tavharc-calc';
import { SimHiba } from './kocka';
import { harcos, type HarcÁllapot, type Világ } from './vilag';
import { lookupTávfegyver } from '../engine/lookup';
import { cserél, pajzsotHasznál, párEllenőrzés, sebAlkalmaz, sessionCsere, sorbólKövetkező } from './harc';
import { pajzsBénítás } from '../engine/harc/pancel-calc';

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
  /** Páros, kétkezes hajítás (md/073): two throws, each Hátrány-1, one attack (hajítófegyver). */
  páros?: boolean;
  /** Pajzsbénító extra (md/068_01_03): aimed at the target's shield; a hit sticks in it (Pajzs-VÉ levonás + Blokkolt) instead of wounding. */
  pajzsba?: boolean;
  eh?: number;
  kézi?: number;
  sebzésEh?: number;
  sebzésKézi?: number;
  elpusztíthatatlan?: boolean;
  dobások?: number[];
}

/**
 * Területlövés (md/077): only bows, several archers on an area. Each target rolls k20 vs
 * 10 + ⌊távolság / 20⌋ - ⌊K / 3⌋ - lövészek száma + pajzs (K: the archers' average Íjászat level ↓);
 * reaching it = 1 hit, every further +3 = +1 hit. Damage per hit (KM rule 2026-12-04): the team's one chosen bow - its SP
 * + the archers' average Erőbónusz ↓ + average Mesterfegyver SP ↓ (for that bow) + k20 Sebzésdobás, páncél mátrix, SFÉ - Átütés.
 */
export interface TerületlövésLépés {
  lépés: 'területlövés';
  lövészek: string[];
  célpontok: string[];
  /** The team's bow (tavfegyverek name, Íjászat): its damage counts for every hit. */
  íj: string;
  távolság: number;
  /** Shield held toward the archers, per target. */
  pajzs?: Record<string, 'kicsi' | 'közepes' | 'nagy'>;
  elpusztíthatatlan?: boolean;
  dobások?: number[];
}

const PAJZS_BÓNUSZ = { kicsi: 3, közepes: 6, nagy: 9 } as const;
const TERÜLET = { alap: 10, táv_osztó: 20, k_osztó: 3, túldobás_lépcső: 3 } as const;

export const TÁVHARC_KULCSOK = {
  területlövés: ['lépés', 'lövészek', 'célpontok', 'íj', 'távolság', 'pajzs', 'elpusztíthatatlan', 'dobások'],
  lövés: ['lépés', 'ki', 'cél', 'távolság', 'szorzók', 'kitérés', 'páros', 'pajzsba', 'eh', 'kézi', 'sebzésEh', 'sebzésKézi', 'elpusztíthatatlan', 'dobások'],
};

/** Group → SzorzóState field. */
const SZORZÓ_MEZŐ: Record<SzorzóKulcs, keyof SzorzóState> = {
  célpont_mozgás: 'célMozgásId', lövész_mozgás: 'lövészMozgásId', célpont_méret: 'méretId', észlelhetőség: 'észlelhetőségId', szél: 'szélId',
};
/** md/073: a failed Lövéskitérés makes the target a "Sikertelenül szándékosan kitérő cél" (célpont mozgás). */
const KITÉRŐ_CÉL = 'Sikertelenül szándékosan kitérő cél';
/** md/073 Páros, kétkezes hajítás: Hátrány-1 on both Célzó dobás. */
const PÁROS_CÉ_HÁTRÁNY = -1;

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
  // Ranged attacks come from the kezdeményezés `távharc` declaration (md/078 Harckeret / Sebesség).
  const { tétel, maradék, kimaradt } = sorbólKövetkező(v, l.ki, data);
  if (tétel && !tétel.táv) throw new SimHiba(`${l.ki} ebben a körben közelharcol: a kezdeményezésben \`távharc\` kell a lövéshez`);
  if (!tétel && v.harc?.újratöltés?.[l.ki] === v.kör - 1) throw new SimHiba(`${l.ki} újratölt (nyílpuska, md/075): ebben a körben nem lő`);
  let világ: Világ = v.harc ? { ...v, harc: { ...v.harc, sor: maradék } } : v;
  const k = harcos(v, l.ki).karakter;
  const c = harcos(v, l.cél).karakter;
  const alkalmatlan = getAlkalmatlanInfo(k, data);
  const def = getAktívTfDef(k, k.session, data, alkalmatlan);
  if (!def) throw new SimHiba(`${l.ki}: nincs aktív távfegyver (session.aktív_távfegyver)`);
  // Alkalmatlan weapon / Alkalmi tárgy: its hajítás helyzet applies automatically (md/074).
  const ts = távharcSession(k, k.session, data, alkalmatlan);
  const példány = aktívTávfegyver(k, k.session);
  const bontás = calcCÉBontás(k, data, k.session, def, (példány?.idea ?? 0) - (def.idea_default ?? 0), getFortélyCÉ(k, data, k.session, példány?.alap));
  const cella = Math.ceil(l.távolság / bontás.osztó);
  const extraKontextus = { ...harcFejlécÉrtékek(data, k).hc.extraKontextus, cella };
  const cé = bontás.cé + calcExtraCÉ(def, data, extraKontextus);
  const bénítóExtra = l.pajzsba ? def.extrák?.find(id => pajzsBénítás(data, id)) : undefined;
  if (l.pajzsba && !bénítóExtra) throw new SimHiba(`pajzsba: ${def.név} nem Pajzsbénító (md/068_01_03)`);
  if (l.pajzsba && !pajzsotHasznál(c)) throw new SimHiba(`pajzsba: ${l.cél} nem használ pajzsot`);
  // Nyílpuska without the reload fortély, or the last bolt of a magazine: the next round is the reload (md/075).
  const lőtt = def.tár ? (v.harc?.tárLövés?.[l.ki] ?? 0) + 1 : 0;
  if (def.tár) világ = { ...világ, harc: { ...(világ.harc ?? ÜRES()), tárLövés: { ...világ.harc?.tárLövés, [l.ki]: lőtt % def.tár } } };
  if (def.tár ? lőtt === def.tár : távTámadások(k, data).újratöltés) világ = { ...világ, harc: { ...(világ.harc ?? ÜRES()), újratöltés: { ...világ.harc?.újratöltés, [l.ki]: v.kör } } };

  // Multipliers: defaults, then the step's choices.
  const sz = data.tavharcSzorzok;
  const állapot = alapSzorzók(sz);
  for (const [csoport, id] of Object.entries(l.szorzók ?? {}) as [SzorzóKulcs, number][]) {
    const lista = sz[csoport];
    if (!lista) throw new SimHiba(`szorzók: ismeretlen csoport "${csoport}" (${Object.keys(SZORZÓ_MEZŐ).join(', ')})`);
    if (!lista.some(e => e.id === id)) throw new SimHiba(`szorzók.${csoport}: id ${lista.map(e => `${e.id} (${e.leírás})`).join(', ')}`);
    állapot[SZORZÓ_MEZŐ[csoport]] = id;
  }
  const alap = { lövész: l.ki, cél: l.cél, sorTétel: tétel ?? null, kimaradt, fegyver: def.név, távolság: l.távolság, osztó: bontás.osztó, cella, cé };

  // Lövéskitérés (md/073): before the Célzó dobás.
  let kitérés: Record<string, unknown> | null = null;
  if (l.kitérés !== undefined) {
    const sávok = data.konstansok.lövéskitérés[l.kitérés];
    if (!sávok) throw new SimHiba(`kitérés: ${Object.keys(data.konstansok.lövéskitérés).join(' / ')}`);
    // Beyond the last band the farthest band's target number applies.
    const sáv = sávok.find(s => l.távolság <= s.max_táv) ?? sávok[sávok.length - 1];
    const bázis = calcAkrobatikaÉrték(c, data);
    const dobás = lövéskitérésDobás(kocka);
    const siker = bázis + dobás >= sáv.célszám;
    kitérés = { kategória: l.kitérés, bázis, dobás, összeg: bázis + dobás, célszám: sáv.célszám, siker };
    if (siker) return { világ, eredmény: { ...alap, kitérés, kimenet: 'kitért' } };
    const kitérő = sz.célpont_mozgás.find(e => e.leírás === KITÉRŐ_CÉL);
    if (kitérő) állapot.célMozgásId = kitérő.id;
  }

  const szorzóÖsszeg = calcSzorzóÖsszeg(sz, állapot);
  const vé = calcVÉ(szorzóÖsszeg, cella);
  const céInfo = collectCéDobásInfo(ts, k, data);
  const fej = { ...alap, szorzók: állapot, szorzóÖsszeg, vé, ...(kitérés ? { kitérés } : {}) };

  /** One Célzó dobás + (hit) Sebzés. `páros`: Hátrány-1 on the CÉ roll (md/073 Páros, kétkezes hajítás). */
  const egyLövés = (vil: Világ) => {
    const eh = l.eh ?? clampEHSzint(netElőnySzint(céInfo.céHatások) + (l.páros ? PÁROS_CÉ_HÁTRÁNY : 0));
    const céDobás = céKocka(eh, kocka);
    const célzóÉrték = cé + (l.kézi ?? 0) + céDobás.eredmény;
    const dobásRész = { céEh: eh, céHatások: céInfo.céHatások.map(h => `${h.forrás.replace('\n', ' ')}: ${h.operátor} ${h.érték}`), céDobás, célzóÉrték };
    if (célzóÉrték < vé) return { világ: vil, eredmény: { ...dobásRész, kimenet: 'nem_talált' } as Record<string, unknown> };
    if (bénítóExtra) {
      // Stuck in the shield (md/068_01_03): no wound, Pajzs-VÉ levonás + Blokkolt until kihúzás.
      const b = pajzsBénítás(data, bénítóExtra)!;
      const vil2 = cserél(vil, l.cél, h => sessionCsere(h, {
        ...h.karakter.session, pajzs_bénítás: bénítóExtra,
        aktív_helyzetek: h.karakter.session.aktív_helyzetek.includes(b.helyzet) ? h.karakter.session.aktív_helyzetek : [...h.karakter.session.aktív_helyzetek, b.helyzet],
      }));
      return { világ: vil2, eredmény: { ...dobásRész, kimenet: 'pajzsba', pajzsBénítás: { extra: bénítóExtra, ...b } } as Record<string, unknown> };
    }
    // Sebzés (CelzoDobasPopup → SebzesPopup): Előny from the CÉ k20, táv-SP, páncél mátrix + extrák, SFÉ - Átütés.
    const sp = calcTávSP(k, data, def, példány?.alap ?? '');
    if (def.SP === SP_NINCS) return { világ: vil, eredmény: { ...dobásRész, kimenet: 'talált', nemSebez: 'a fegyver nem sebez' } };
    const c = harcos(vil, l.cél).karakter;
    const jelleg = távjellegMátrixKulcs(def.sebzésjelleg);
    const dobásInfo = collectDobásInfo(ts, k, data);
    const sebEh = l.sebzésEh ?? clampEHSzint(sebzésElőnyK20ból(céDobás.eredmény) + netElőnySzint(dobásInfo.sebzésHatások));
    const páncél = karakterPáncélosztály(c, c.session, data.sebzésjellegPáncélMátrix);
    const extrák = def.extrák?.map(id => ({ id }));
    const pd = jelleg ? páncélSpDelta(data.sebzésjellegPáncélMátrix, jelleg, páncél, extrák, data.fegyverExtrák, extraKontextus) : { delta: 0 };
    const sebDobás = sebzésDobás(sebEh, kocka);
    const spÖssz = sebDobás.eredmény + sp.sp + pd.delta + (l.sebzésKézi ?? 0);
    const páncélSFÉ = alkalmazEffektek(harcFejlécÉrtékek(data, c).hc.sfé_fizikai, aktívHatásokCélra(extrák, data.fegyverExtrák, extraKontextus, 'SFÉ'));
    const sfé = aktuálisSFÉ(páncélSFÉ, def.Átütés ?? 0);
    const végsőSP = Math.max(0, spÖssz - sfé);
    const seb = sebAlkalmaz(vil, l.cél, végsőSP, sebTípus(jelleg), data, kocka, { véTalálat: true, elpusztíthatatlan: l.elpusztíthatatlan, bunyó: false });
    return {
      világ: seb.világ,
      eredmény: {
        ...dobásRész, kimenet: 'talált', sebzésEh: sebEh, sebzésDobás: sebDobás, alapSP: sp.sp, spBónuszok: sp.bónuszok, páncélosztály: páncél,
        páncélDelta: pd.delta, sp: spÖssz, sfé, átütés: def.Átütés ?? 0, végsőSP, ...seb.eredmény, események: seb.események,
      } as Record<string, unknown>,
    };
  };

  if (!l.páros) {
    const r = egyLövés(világ);
    return { világ: r.világ, eredmény: { ...fej, ...r.eredmény } };
  }
  // Páros, kétkezes hajítás (md/073): 2 Célzó dobás (both Hátrány-1), each hit wounds separately - 1 attack.
  if (def.kategória !== 'hajító') throw new SimHiba(`páros: csak hajítófegyverrel (${def.név}: ${def.kategória})`);
  const első = egyLövés(világ);
  const második = egyLövés(első.világ);
  const kimenet = [első, második].filter(x => x.eredmény.kimenet === 'talált').length;
  return { világ: második.világ, eredmény: { ...fej, páros: true, lövések: [első.eredmény, második.eredmény], kimenet: `${kimenet} találat` } };
}

const ÜRES = (): HarcÁllapot => ({ sorrend: [], sor: [], bónuszHasznált: {}, körVeszteség: {}, előzőKörVeszteség: {}, csere: {} });

/** The active ranged weapon's attacks per round (as the Távharc fül shows them: TavharcScreen → calcTámadásLabel). */
export function távTámadások(k: Karakter, data: GameData): { szám: number; újratöltés: boolean } {
  const def = getAktívTfDef(k, k.session, data, getAlkalmatlanInfo(k, data));
  if (!def) throw new SimHiba('nincs aktív távfegyver (session.aktív_távfegyver)');
  const bontás = calcCÉBontás(k, data, k.session, def, 0, 0);
  if (bontás.isMágikus) return { szám: 1, újratöltés: false };
  return távTámadásokSzáma({
    harcmodorSzint: bontás.harcmodorSzint, gyorsaság: k.tulajdonságok.gyorsaság ?? 0, sebesség: def.Sebesség ?? -1,
    újratöltésEnyhítés: calcÚjratöltésEnyhítés(k.session, k), tár: def.tár,
  });
}

export function területlövés(v: Világ, l: TerületlövésLépés, data: GameData, kocka: Kocka) {
  if (!l.lövészek?.length || !l.célpontok?.length) throw new SimHiba('lövészek és célpontok: nem üres lista');
  if (!(l.távolság > 0)) throw new SimHiba('távolság: pozitív (méter)');
  const mindkettő = l.lövészek.filter(id => l.célpontok.includes(id));
  if (mindkettő.length) throw new SimHiba(`lövész nem lehet célpont is: ${mindkettő.join(', ')}`);
  const íj = lookupTávfegyver(data.tavfegyverek, l.íj);
  if (!íj || íj.harcmodor !== 'Íjászat') {
    throw new SimHiba(`íj: Íjászat harcmodorú távfegyver (${data.tavfegyverek.filter(f => f.harcmodor === 'Íjászat').map(f => f.név).join(', ')})`);
  }
  let világ = v;
  const lövészek = l.lövészek.map(id => {
    const h = harcos(v, id);
    if (h.halott) throw new SimHiba(`${id} halott`);
    const k = h.karakter;
    // Each archer's next ranged attack slot is used up (when there is an attack queue).
    const sor = világ.harc?.sor ?? [];
    if (sor.length) {
      const i = sor.findIndex(t => t.ki === id && t.táv);
      if (i < 0) throw new SimHiba(`${id}: nincs távharci támadása ebben a körben (kezdeményezés \`távharc\`)`);
      világ = { ...világ, harc: { ...világ.harc!, sor: sor.filter((_, j) => j !== i) } };
    }
    // The team bow's SP bonuses for this archer (calcTávSP: Erőbónusz up to the bow's limit, Mesterfegyver for that bow).
    const b = calcTávSP(k, data, íj, íj.név).bónuszok;
    const érték = (f: (forrás: string) => boolean) => b.filter(x => f(x.forrás)).reduce((s, x) => s + x.érték, 0);
    return {
      szint: calcCÉBontás(k, data, k.session, íj, 0, 0).harcmodorSzint,
      erő: érték(f => f === 'Erőbónusz'), mf: érték(f => f.startsWith('Mesterfegyver')),
    };
  });
  const átlag = (f: (x: typeof lövészek[number]) => number) => lövészek.reduce((s, x) => s + f(x), 0) / lövészek.length;
  const K = átlag(x => x.szint);
  const erőBónusz = Math.floor(átlag(x => x.erő));
  const mfBónusz = Math.floor(átlag(x => x.mf));
  const alapCélszám = TERÜLET.alap + Math.floor(l.távolság / TERÜLET.táv_osztó) - Math.floor(K / TERÜLET.k_osztó) - l.lövészek.length;
  const sp = íj.SP + erőBónusz + mfBónusz;
  const jelleg = távjellegMátrixKulcs(íj.sebzésjelleg);
  const célpontok = l.célpontok.map(id => {
    if (harcos(v, id).halott) throw new SimHiba(`${id} halott`);
    const pajzs = l.pajzs?.[id];
    if (pajzs !== undefined && !(pajzs in PAJZS_BÓNUSZ)) throw new SimHiba(`pajzs.${id}: kicsi / közepes / nagy`);
    const célszám = alapCélszám + (pajzs ? PAJZS_BÓNUSZ[pajzs] : 0);
    const dobás = céKocka(0, kocka).eredmény;
    const találat = dobás >= célszám ? 1 + Math.floor((dobás - célszám) / TERÜLET.túldobás_lépcső) : 0;
    // Every hit wounds separately: k20 + team SP + páncél mátrix - SFÉ (Átütés), VÉ -3.
    const sebek = Array.from({ length: találat }, () => {
      if (harcos(világ, id).halott) return { kimaradt: 'halott' };
      const c = harcos(világ, id).karakter;
      const páncél = karakterPáncélosztály(c, c.session, data.sebzésjellegPáncélMátrix);
      const pd = jelleg ? páncélSpDelta(data.sebzésjellegPáncélMátrix, jelleg, páncél, íj.extrák?.map(x => ({ id: x })), data.fegyverExtrák, harcFejlécÉrtékek(data, c).hc.extraKontextus) : { delta: 0 };
      const sebDobás = sebzésDobás(0, kocka).eredmény;
      const sfé = aktuálisSFÉ(harcFejlécÉrtékek(data, c).hc.sfé_fizikai, íj.Átütés ?? 0);
      const végsőSP = Math.max(0, sebDobás + sp + pd.delta - sfé);
      const seb = sebAlkalmaz(világ, id, végsőSP, sebTípus(jelleg), data, kocka, { véTalálat: true, elpusztíthatatlan: l.elpusztíthatatlan, bunyó: false });
      világ = seb.világ;
      return { sebzésDobás: sebDobás, páncélDelta: pd.delta, sfé, végsőSP, ...seb.eredmény, események: seb.események };
    });
    return { id, ...(pajzs ? { pajzs } : {}), célszám, dobás, találat, sebek };
  });
  return { világ, eredmény: { lövészek: l.lövészek, íj: íj.név, K, távolság: l.távolság, alapCélszám, sp: { íj: íj.SP, erőBónusz, mfBónusz, összesen: sp }, célpontok } };
}
