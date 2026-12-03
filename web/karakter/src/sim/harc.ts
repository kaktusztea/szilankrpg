import type { GameData } from '../engine/data-loader';
import type { Karakter, Session } from '../engine/types';
import { SP_NINCS } from '../engine/data-types';
import { clampEHSzint, rollElőnyHátrányDie, type Kocka } from '../engine/dice';
import { lookupFegyver } from '../engine/lookup';
import { gyűjtFortélyEffektek, értékCélra } from '../engine/effekt';
import { parseStátusz } from '../engine/statusz';
import { harcFejlécÉrtékek } from '../engine/harc/harc-fejlec-calc';
import { collectDobásInfo, collectKéDobásInfo, harcképtelenForrások, netElőnySzint } from '../engine/harc/combat-roll-info';
import { calcVéCsökkentés, taktikaVéCsökkentésÁllapot } from '../engine/harc/ve-csokkentes-calc';
import { applySeb, buildRubrikák, toSebzések } from '../engine/harc/ep-logic';
import { aktuálisSFÉ, fegyverviszony, sebTípus, túldobásSP, véRegeneráció, véVáltozás } from '../engine/harc/talalat';
import { karakterPáncélosztály, páncélSpDelta, sebzésAlapElőny, támadóMód } from '../engine/harc/tamadas-allapot';
import { képzettségPróbaKontextus, képzettségPróbaÁllapot, próbaDobás } from '../engine/proba/proba-allapot';
import { képzKulcs } from '../engine/azonosito';
import { SimHiba } from './kocka';
import { autoStátuszCélok, autoStátuszok, harcos, type HarcÁllapot, type Harcos, type Világ } from './vilag';

/**
 * Közelharci kör a sim-ben (md/063_01, md/064_02_*): kör eleje (VÉ regeneráció), kezdeményezés + támadási sor,
 * támadás (találat / VÉ csökkentés / sebzés / SFÉ / ÉP / S4 próba / Kaszabolás), haldoklás, Győzelmi szabály.
 * Az egy-karakteres számítás mind az engine-ből (ugyanaz, amit a Harc fül mutat); itt a két fél csatolása.
 */

export interface KörElejeLépés { lépés: 'kör_eleje' }
export interface KezdeményezésLépés {
  lépés: 'kezdeményezés';
  /** Participants (default: every living harcos). */
  résztvevők?: string[];
  /** Hand-set Előny/Hátrány per harcos. */
  eh?: Record<string, number>;
  /** Static bonus per harcos (the popup's „Statikus bónuszok"). */
  kézi?: Record<string, number>;
  dobások?: number[];
}
export interface TámadásLépés {
  lépés: 'támadás';
  ki: string;
  cél: string;
  /** Weapon mode index (the result's `módok`); default: the first. */
  mód?: number;
  /** Hand-set Előny/Hátrány on the Támadó dobás / on the Sebzésdobás. */
  eh?: number;
  sebzésEh?: number;
  /** Static bonus on the Támadó dobás / on the damage. */
  kézi?: number;
  sebzésKézi?: number;
  dobások?: number[];
}
export interface PasszLépés { lépés: 'passz'; ki: string }
export interface GyőzelmiLépés { lépés: 'győzelmi_szabály'; ki: string }
export interface HaldoklásPróbaLépés { lépés: 'haldoklás_próba'; ki: string; dobások?: number[] }
export interface StabilizálLépés { lépés: 'stabilizál'; ki: string }

export type HarcLépés = KörElejeLépés | KezdeményezésLépés | TámadásLépés | PasszLépés | GyőzelmiLépés | HaldoklásPróbaLépés | StabilizálLépés;

export const HARC_KULCSOK: Record<HarcLépés['lépés'], string[]> = {
  kör_eleje: ['lépés'],
  kezdeményezés: ['lépés', 'résztvevők', 'eh', 'kézi', 'dobások'],
  támadás: ['lépés', 'ki', 'cél', 'mód', 'eh', 'sebzésEh', 'kézi', 'sebzésKézi', 'dobások'],
  passz: ['lépés', 'ki'],
  győzelmi_szabály: ['lépés', 'ki'],
  haldoklás_próba: ['lépés', 'ki', 'dobások'],
  stabilizál: ['lépés', 'ki'],
};

const ÜRES_HARC: HarcÁllapot = { sorrend: [], sor: [], bónuszHasznált: {}, körVeszteség: {}, előzőKörVeszteség: {} };

function cserél(v: Világ, id: string, f: (h: Harcos) => Harcos): Világ {
  return { ...v, harcosok: v.harcosok.map(h => (h.id === id ? f(h) : h)) };
}
const sessionCsere = (h: Harcos, session: Session): Harcos => ({ ...h, karakter: { ...h.karakter, session } });

/** Every ÉP box filled = ÉP 0 → dying (md/061_03). */
function haldoklik(k: Karakter, data: GameData): boolean {
  const ép = harcFejlécÉrtékek(data, k).hc.épValue;
  return buildRubrikák(k.session.sebzések ?? [], ép).every(r => r.típus !== '');
}

/** Out of the fight: dead, or a `letilt harci_képesség` source (Ájulás, Haldoklás, ...). */
function harcképtelen(h: Harcos, data: GameData): boolean {
  if (h.halott) return true;
  const hc = harcFejlécÉrtékek(data, h.karakter).hc;
  return harcképtelenForrások(h.karakter.session, h.karakter, data, hc.feltételTeljesül).length > 0;
}

function fortélyÉrték(k: Karakter, data: GameData, cél: string): number {
  const hc = harcFejlécÉrtékek(data, k).hc;
  return értékCélra(gyűjtFortélyEffektek(k, k.session, data, hc.extraKontextus.aktívFeltételek, hc.feltételTeljesül), cél);
}

// ---------------------------------------------------------------- kör eleje, kezdeményezés

export function körEleje(v: Világ, data: GameData) {
  const előző = v.harc?.körVeszteség ?? {};
  const regeneráció: Record<string, number> = {};
  let új: Világ = { ...v, harc: { ...ÜRES_HARC, előzőKörVeszteség: előző } };
  for (const h of v.harcosok) {
    if (h.halott) continue;
    // Harcos elme (md/fortelyok.harci/harcos_elme): fix + (3. fok) the previous round's lost VÉ.
    const r = fortélyÉrték(h.karakter, data, 'vé_regeneráció') + fortélyÉrték(h.karakter, data, 'vé_regeneráció_előző_kör') * (előző[h.id] ?? 0);
    if (r <= 0) continue;
    const { session, visszanyert } = véRegeneráció(h.karakter.session, r);
    if (visszanyert) { regeneráció[h.id] = visszanyert; új = cserél(új, h.id, x => sessionCsere(x, session)); }
  }
  return { világ: új, eredmény: { regeneráció } };
}

export function kezdeményezés(v: Világ, l: KezdeményezésLépés, data: GameData, kocka: Kocka) {
  const ids = l.résztvevők ?? v.harcosok.filter(h => !h.halott).map(h => h.id);
  const dobások = ids.map(id => {
    const h = harcos(v, id);
    if (h.halott) throw new SimHiba(`${id} halott`);
    const k = h.karakter;
    const hc = harcFejlécÉrtékek(data, k).hc;
    const { kéHatások, automatikusKudarc } = collectKéDobásInfo(k.session, k, data, hc.feltételTeljesül);
    // md/081 Automatikus kudarc (KÉ dobás): no roll, acts last in the round.
    if (automatikusKudarc.length) return { id, ké: -Infinity, automatikusKudarc };
    const eh = l.eh?.[id] ?? netElőnySzint(kéHatások);
    if (Math.abs(eh) > 2) throw new SimHiba(`eh.${id}: -2..+2`);
    const dobás = rollElőnyHátrányDie(eh, 20, kocka);
    return { id, alap: hc.ké, kézi: l.kézi?.[id] ?? 0, eh, dobás, ké: hc.ké + (l.kézi?.[id] ?? 0) + dobás.eredmény };
  });
  // Highest first; a tie stays in the given order and is marked simultaneous.
  const rendezett = [...dobások].sort((a, b) => b.ké - a.ké);
  const sorrend = rendezett.map((d, i) => ({ id: d.id, ké: d.ké, ...(i > 0 && d.ké === rendezett[i - 1].ké ? { egyidejű: true } : {}) }));
  const támadások = Object.fromEntries(ids.map(id => [id, harcFejlécÉrtékek(data, harcos(v, id).karakter).ctx?.result.támadások ?? 0]));
  const sor: HarcÁllapot['sor'] = [];
  for (let i = 1; i <= Math.max(0, ...Object.values(támadások)); i++) {
    for (const s of sorrend) if (i <= támadások[s.id]) sor.push({ ki: s.id, index: i });
  }
  const harc = { ...(v.harc ?? ÜRES_HARC), sorrend: sorrend.map(s => (Number.isFinite(s.ké) ? s : { ...s, ké: 0 })), sor };
  return { világ: { ...v, harc }, eredmény: { dobások: dobások.map(d => ({ ...d, ké: Number.isFinite(d.ké) ? d.ké : null })), sorrend: harc.sorrend, sor } };
}

/** The attack queue with dead / out-of-fight heads dropped (they lose their turn). */
function aktuálisSor(v: Világ, data: GameData) {
  const sor = [...(v.harc?.sor ?? [])];
  const kimaradt: string[] = [];
  while (sor.length && harcképtelen(harcos(v, sor[0].ki), data)) kimaradt.push(sor.shift()!.ki);
  return { sor, kimaradt };
}

function sorbólKövetkező(v: Világ, ki: string, data: GameData) {
  const { sor, kimaradt } = aktuálisSor(v, data);
  if (v.harc?.sor.length && !sor.length) throw new SimHiba('a kör támadásai elfogytak: kör_vége / kör_eleje');
  if (sor.length && sor[0].ki !== ki) throw new SimHiba(`most "${sor[0].ki}" következik (${sor[0].bónusz ? 'Kaszabolás bónusz' : `${sor[0].index}.`} támadás)`);
  return { tétel: sor[0] as HarcÁllapot['sor'][number] | undefined, maradék: sor.slice(1), kimaradt };
}

export function passz(v: Világ, l: PasszLépés, data: GameData) {
  const { tétel, maradék, kimaradt } = sorbólKövetkező(v, l.ki, data);
  if (!tétel) throw new SimHiba('passz: nincs támadási sor (előbb kezdeményezés)');
  return { világ: { ...v, harc: { ...v.harc!, sor: maradék } }, eredmény: { passz: tétel, kimaradt } };
}

// ---------------------------------------------------------------- támadás

export function támadás(v: Világ, l: TámadásLépés, data: GameData, kocka: Kocka) {
  const t = harcos(v, l.ki);
  const c = harcos(v, l.cél);
  if (l.ki === l.cél) throw new SimHiba('támadás: a cél nem lehet önmaga');
  if (c.halott) throw new SimHiba(`${l.cél} halott`);
  if (harcképtelen(t, data)) throw new SimHiba(`${l.ki} harcképtelen (passz)`);
  const { tétel, maradék, kimaradt } = sorbólKövetkező(v, l.ki, data);
  let világ: Világ = v.harc ? { ...v, harc: { ...v.harc, sor: maradék } } : v;

  const tk = t.karakter;
  const th = harcFejlécÉrtékek(data, tk);
  if (th.aktívTÉ == null || !th.ctx) throw new SimHiba(`${l.ki}: nincs aktív fegyver`);
  const ch = harcFejlécÉrtékek(data, c.karakter);
  if (ch.aktívVÉ == null || !ch.ctx) throw new SimHiba(`${l.cél}: a VÉ nem számolható (nincs aktív fegyver)`);
  const taktika = taktikaVéCsökkentésÁllapot(data, tk, tk.session, th.hc.feltételTeljesül, th.hc.helyzetVéCsökkentés);
  if (taktika.teljesVédekezésDef) throw new SimHiba(`${l.ki}: Teljes Védekezés taktika - nem támad (passz)`);
  const kf = data.konstansok.harc_feloldás;
  const fh = th.ctx.result.fegyverhossz;
  const fv = fegyverviszony(fh, ch.ctx.result.fegyverhossz, kf.fegyverviszony_küszöb);
  const alap = { támadó: l.ki, cél: l.cél, sorTétel: tétel ?? null, kimaradt, fegyver: th.ctx.result.fegyver_név, fegyverviszony: fv };

  // Fárasztás (md/065_02): no Támadó dobás - a fixed VÉ csökkentés on the target.
  if (taktika.fárasztásEredmény) {
    const r = véVáltozás(c.karakter.session, taktika.fárasztásEredmény.végső, ch.hc.véVeszSzorzó, ch.hc.maxVéCsökk);
    világ = cserél(világ, l.cél, x => sessionCsere(x, r.session));
    világ = veszteség(világ, l.cél, r.diff);
    return { világ, eredmény: { ...alap, kimenet: 'fárasztás', véCsökkentés: r.diff } };
  }

  // Támadó dobás (TamadoDobasPopup)
  const mód = támadóMód(th.ctx.result.módok, l.mód ?? 0, th.aktívTÉ, th.aktívSP ?? 0, th.ctx.result.Átütés);
  if ((l.mód ?? 0) > 0 && !mód.mód) throw new SimHiba(`mód: 0..${(th.ctx.result.módok?.length ?? 1) - 1}`);
  const fegyverDef = lookupFegyver(data.fegyverek, th.ctx.result.fegyver_név);
  const info = collectDobásInfo(tk.session, tk, data, fegyverDef, th.hc.feltételTeljesül);
  const eh = l.eh ?? netElőnySzint(info.téHatások);
  if (Math.abs(eh) > 2 || Math.abs(l.sebzésEh ?? 0) > 2) throw new SimHiba('eh / sebzésEh: -2..+2');
  // Kaszabolás bonus attack: the usual -3 always applies (already in the TÉ when there are 2+ attacks).
  const bónuszLevonás = tétel?.bónusz && th.ctx.result.támadások < 2 ? data.konstansok.több_támadás_TÉ_levonás : 0;
  const téDobás = rollElőnyHátrányDie(eh, 20, kocka);
  const támadóÉrték = mód.té + bónuszLevonás + (l.kézi ?? 0) + téDobás.eredmény;
  const vé = ch.aktívVÉ;
  const dobásRész = {
    ...alap, mód: { index: l.mód ?? 0, jelleg: mód.mód?.jelleg, sebzéstípus: mód.sebzéstípus },
    módok: th.ctx.result.módok.map(m => ({ jelleg: m.jelleg, sebzéstípus: m.sebzéstípus, TÉ: m.TÉ, SP: m.SP })),
    té: mód.té + bónuszLevonás, téEh: eh, téHatások: info.téHatások.map(h => `${h.forrás.replace('\n', ' ')}: ${h.operátor} ${h.érték}`),
    téDobás, támadóÉrték, védőVÉ: vé,
  };

  if (támadóÉrték < vé) {
    // Sikertelen támadás → VÉ csökkentés (md/064_02_03): fegyverviszony + k20P (+ helyzet bónusz) × taktika szorzó.
    const flat = th.hc.helyzetVéCsökkentés.reduce((s, h) => s + h.érték, 0);
    const vc = calcVéCsökkentés(fv, téDobás.eredmény, data.konstansok.vé_csökkentés_alap, taktika.véCsökkentésSzorzó, flat);
    const r = véVáltozás(c.karakter.session, vc.végső, ch.hc.véVeszSzorzó, ch.hc.maxVéCsökk);
    világ = cserél(világ, l.cél, x => sessionCsere(x, r.session));
    világ = veszteség(világ, l.cél, r.diff);
    return { világ, eredmény: { ...dobásRész, kimenet: 'nem_talált', véCsökkentés: { ...vc, tényleges: r.diff } } };
  }

  // Találat (md/064_02_04, _07): túldobás, Sebzésdobás, páncél mátrix + extrák, SFÉ - Átütés → ÉP, VÉ -3.
  const nemSebez = mód.sp === SP_NINCS || info.sebzésTiltók.length > 0;
  let sebzés: Record<string, unknown> = { nemSebez: nemSebez ? info.sebzésTiltók.join(', ') || 'a fegyver nem sebez' : null };
  let végsőSP = 0;
  if (!nemSebez) {
    const túl = túldobásSP(támadóÉrték, vé, kf);
    const sebEh = l.sebzésEh ?? clampEHSzint(sebzésAlapElőny(téDobás.eredmény, mód.sebzéstípus) + netElőnySzint(info.sebzésHatások));
    const páncél = karakterPáncélosztály(c.karakter, c.karakter.session, data.sebzésjellegPáncélMátrix);
    const pd = páncélSpDelta(data.sebzésjellegPáncélMátrix, mód.mód?.jelleg, páncél, fegyverDef?.extrák, data.fegyverExtrák,
      { ...th.hc.extraKontextus, aktorNév: mód.mód?.aktor ?? th.hc.extraKontextus.aktorNév });
    const sebDobás = rollElőnyHátrányDie(sebEh, 20, kocka);
    const sp = sebDobás.eredmény + mód.sp + pd.delta + túl + (l.sebzésKézi ?? 0);
    const sfé = aktuálisSFÉ(ch.hc.sfé_fizikai, mód.átütés ?? 0);
    végsőSP = Math.max(0, sp - sfé);
    sebzés = { sebzésEh: sebEh, sebzésDobás: sebDobás, alapSP: mód.sp, túldobásSP: túl, páncélosztály: páncél, páncélDelta: pd.delta, sp, sfé, átütés: mód.átütés ?? 0, végsőSP };
  }

  // Apply on the target: wounds (rubrikák), VÉ -3 from the hit, death of a dying / stabilised one.
  const cK = c.karakter;
  const voltHaldokló = haldoklik(cK, data);
  const voltHarcképtelen = harcképtelen(c, data);
  const rubrikák = buildRubrikák(cK.session.sebzések ?? [], ch.hc.épValue);
  const sebzések = végsőSP > 0 ? toSebzések(applySeb(rubrikák, sebTípus(mód.mód?.jelleg), végsőSP)) : cK.session.sebzések;
  const r = véVáltozás({ ...cK.session, sebzések }, data.konstansok.vé_csökkenés_találatnál, ch.hc.véVeszSzorzó, ch.hc.maxVéCsökk);
  let célH: Harcos = { ...c, karakter: { ...cK, session: r.session } };
  // md/061_03: further damage on a dying (or stabilised) character kills.
  if (végsőSP > 0 && (voltHaldokló || c.stabilizált)) célH = { ...célH, halott: true };
  // The Sérült státusz now (before the S4 próba, which is rolled in the new state) - idempotent with the step's auto pass.
  célH = { ...célH, karakter: autoStátuszok(célH.karakter, data, autoStátuszCélok(cK, data)).karakter };

  // md/061_04 S4: entering S4 (and every further wound there) → Fájdalomtűrés + Edzettség vs 12; failure → Ájulás.
  let s4: unknown = null;
  const ch2 = harcFejlécÉrtékek(data, célH.karakter).hc;
  const seb = buildRubrikák(célH.karakter.session.sebzések ?? [], ch2.épValue).filter(x => x.típus !== '').length;
  if (végsőSP > 0 && !célH.halott && !haldoklik(célH.karakter, data) && seb > (data.konstansok.sebesülés_kategóriák_száma - 1) * ch2.oszlopMéret) {
    const p = S4Próba(célH.karakter, data, kocka);
    s4 = p.eredmény;
    if (p.kudarc) célH = { ...célH, karakter: státuszBe(célH.karakter, kf.s4_próba.kudarc_státusz) };
  }
  világ = cserél(világ, l.cél, () => célH);

  // Became out of the fight: Kaszabolás bonus attack, Győzelmi szabály hint (the tester decides: md/064_02_09).
  const események: string[] = [];
  let bónuszTámadás = false;
  if (!voltHarcképtelen && harcképtelen(célH, data)) {
    események.push(célH.halott ? `${l.cél} meghalt` : `${l.cél} harcképtelen`);
    if (világ.harc) {
      const max = fortélyÉrték(tk, data, 'bónusz_támadás');
      const használt = világ.harc.bónuszHasznált[l.ki] ?? 0;
      if (használt < max) {
        bónuszTámadás = true;
        világ = { ...világ, harc: { ...világ.harc, sor: [{ ki: l.ki, index: 0, bónusz: true }, ...világ.harc.sor], bónuszHasznált: { ...világ.harc.bónuszHasznált, [l.ki]: használt + 1 } } };
      }
    }
    események.push('győzelmi_szabály alkalmazható (hasonló tudású / erősebb ellenfél esetén)');
  } else if (célH.halott && !c.halott) események.push(`${l.cél} meghalt`);
  else if (!voltHaldokló && haldoklik(célH.karakter, data)) események.push(`${l.cél} haldoklik`);

  return { világ, eredmény: { ...dobásRész, kimenet: 'talált', ...sebzés, véCsökkenés: r.diff, s4Próba: s4, bónuszTámadás, események } };
}

function veszteség(v: Világ, id: string, diff: number): Világ {
  if (!v.harc || diff <= 0) return v;
  return { ...v, harc: { ...v.harc, körVeszteség: { ...v.harc.körVeszteség, [id]: (v.harc.körVeszteség[id] ?? 0) + diff } } };
}

/** Replace (or add) a státusz with the same id (e.g. "eszmélet (3)"). */
function státuszBe(k: Karakter, státusz: string): Karakter {
  const id = parseStátusz(státusz)?.id;
  const többi = k.session.aktív_státuszok.filter(s => parseStátusz(s)?.id !== id);
  return { ...k, session: { ...k.session, aktív_státuszok: [...többi, státusz] } };
}

/** md/061_04 S4 próba with the F1 próba resolver (the character's own skill level, or untrained). */
function S4Próba(k: Karakter, data: GameData, kocka: Kocka) {
  const p = data.konstansok.harc_feloldás.s4_próba;
  const felvett = k.képzettségek.find(kp => képzKulcs(kp) === p.képzettség);
  const c = képzettségPróbaKontextus(k, data, p.képzettség, felvett?.szint ?? 0, !felvett)!;
  const á = képzettségPróbaÁllapot(c, {
    tulajdonság: p.tulajdonság as keyof Karakter['tulajdonságok'], nehézség: p.nehézség, ellenpróba: false, kiterjesztések: [],
    szitMods: {}, multiMods: {}, helyettesítés: null, vállalás: 0, összetettDb: 0, ehKézi: null, érzék: null, szitBe: new Set(), fizikaiKépzetlen: false,
  });
  const pk = data.konstansok.próba;
  const d = á.tiltásOk || á.lehetetlen || á.biztosSiker ? null : próbaDobás({
    bázis: á.bázis, ehSzint: á.ehSzint, kocka: pk.képzettség.kocka, célszám: á.effNehézség, csakÖsszeg: false, összetettDb: 0,
    másodlagosLevonás: pk.képzettség.másodlagos_levonás, kiemeltKülönbség: pk.képzettség.kiemelt_különbség, vállalás: 0, vállalásKocka: 0,
  }, kocka);
  const siker = d ? !!d.siker : á.biztosSiker;
  return {
    kudarc: !siker,
    eredmény: { képzettség: p.képzettség, tulajdonság: p.tulajdonság, bázis: á.bázis, célszám: á.effNehézség, ehSzint: á.ehSzint,
      kimenet: á.tiltásOk ? 'tiltott' : á.lehetetlen ? 'lehetetlen' : á.biztosSiker ? 'biztos_siker' : 'dobás', dobás: d?.dobás ?? null, összeg: d?.összeg ?? null, siker },
  };
}

// ---------------------------------------------------------------- haldoklás, Győzelmi szabály

/** md/061_03 Haldoklás: Edzettség Tulajdonságpróba vs 5, kudarc → halál. Rolled although Haldoklás bans próbák - it IS the dying roll. */
export function haldoklásPróba(v: Világ, l: HaldoklásPróbaLépés, data: GameData, kocka: Kocka) {
  const h = harcos(v, l.ki);
  if (h.halott || h.stabilizált || !haldoklik(h.karakter, data)) throw new SimHiba(`${l.ki} nem haldoklik (vagy stabilizált / halott)`);
  const p = data.konstansok.harc_feloldás.haldoklás_próba;
  const pk = data.konstansok.próba.tulajdonság;
  const bázis = h.karakter.tulajdonságok[p.tulajdonság as keyof Karakter['tulajdonságok']];
  const d = próbaDobás({ bázis, ehSzint: 0, kocka: pk.kocka, célszám: p.nehézség, csakÖsszeg: false, összetettDb: 0,
    másodlagosLevonás: 0, kiemeltKülönbség: pk.kiemelt_különbség, vállalás: 0, vállalásKocka: 0 }, kocka);
  const világ = d.siker ? v : cserél(v, l.ki, x => ({ ...x, halott: true }));
  return { világ, eredmény: { tulajdonság: p.tulajdonság, bázis, célszám: p.nehézség, ...d, halott: !d.siker } };
}

export function stabilizál(v: Világ, l: StabilizálLépés, data: GameData) {
  const h = harcos(v, l.ki);
  if (h.halott || !haldoklik(h.karakter, data)) throw new SimHiba(`${l.ki} nem haldoklik`);
  return { világ: cserél(v, l.ki, x => ({ ...x, stabilizált: true })), eredmény: { stabilizált: l.ki } };
}

/** md/064_02_09 Győzelmi szabály: +3 VÉ back. The tester judges „hasonló tudású / erősebb". */
export function győzelmi(v: Világ, l: GyőzelmiLépés, data: GameData) {
  const h = harcos(v, l.ki);
  if (h.halott) throw new SimHiba(`${l.ki} halott`);
  const { session, visszanyert } = véRegeneráció(h.karakter.session, data.konstansok.harc_feloldás.győzelmi_vé);
  return { világ: cserél(v, l.ki, x => sessionCsere(x, session)), eredmény: { visszanyert } };
}
