import type { GameData } from '../../engine/data-loader';
import type { Karakter, Session } from '../../engine/types';
import type { Kocka } from '../../engine/dice';
import { harcFejlécÉrtékek, fortélyCélérték } from '../harc-cache';
import { applySeb, applySebFpCserével, buildRubrikák, toSebzések, type SebTípus } from '../../engine/harc/ep-logic';
import { véRegeneráció, véVáltozás } from '../../engine/harc/talalat';
import { képzettségPróbaKontextus, képzettségPróbaÁllapot, próbaDobás, próbaKimenet } from '../../engine/proba/proba-allapot';
import { képzKulcs } from '../../engine/azonosito';
import { SimHiba } from '../kocka';
import { autoStátuszCélok, autoStátuszok, harcos, kitöltött, type Harcos, type Világ } from '../vilag';
import type { SebLépés, GyőzelmiLépés, HaldoklásPróbaLépés, StabilizálLépés } from './lepesek';
import { cserél, sessionCsere, haldoklik, harcképtelen, státuszBe } from './allapot';

/**
 * Wounds and what follows from them: ÉP boxes, S4 próba, Haldoklás, Győzelmi szabály.
 */

/** Kézi seb (vérzés, zuhanás, égés, mágia - md/064_02_08): ugyanaz a feldolgozás, mint a találaté, VÉ -3 nélkül. */
export function sebLépés(v: Világ, l: SebLépés, data: GameData, kocka: Kocka) {
  const h = harcos(v, l.ki);
  if (h.halott) throw new SimHiba(`${l.ki} halott`);
  if (!Number.isInteger(l.érték) || l.érték < 0) throw new SimHiba('érték: nem negatív egész');
  if (!['S', 'V', 'Z', 'FP'].includes(l.típus)) throw new SimHiba('típus: S / V / Z / FP');
  const sfé = l.sfé ? harcFejlécÉrtékek(data, h.karakter).hc.sfé_fizikai : 0;
  const végsőSP = Math.max(0, l.érték - sfé);
  const r = sebAlkalmaz(v, l.ki, végsőSP, l.típus, data, kocka, { véTalálat: false, elpusztíthatatlan: l.elpusztíthatatlan, bunyó: false });
  return { világ: r.világ, eredmény: { érték: l.érték, sfé, végsőSP, ...r.eredmény, események: r.események } };
}

interface SebOpció { véTalálat: boolean; elpusztíthatatlan?: boolean; bunyó: boolean }

/** The wound in the ÉP boxes. `valós`: the real (non-FP) part, `fpCsere`: ÉP → FP by Elpusztíthatatlan, `bunyóÉP`: every nth FP of a brawl. */
function sebRubrikákba(k: Karakter, végsőSP: number, típus: SebTípus, data: GameData, o: SebOpció) {
  const kf = data.konstansok.harc_feloldás;
  const rubrikák = buildRubrikák(k.session.sebzések ?? [], harcFejlécÉrtékek(data, k).hc.épValue);
  if (végsőSP <= 0) return { rubrikák, valós: 0, fpCsere: 0, bunyóÉP: 0 };
  if (o.bunyó) {
    const bunyóÉP = Math.floor(végsőSP / kf.bunyó.fp_ép_arány);
    return { rubrikák: applySeb(applySeb(rubrikák, 'Z', bunyóÉP), 'FP', végsőSP - bunyóÉP), valós: bunyóÉP, fpCsere: 0, bunyóÉP };
  }
  const maxCsere = o.elpusztíthatatlan === false ? 0 : fortélyCélérték(data, k, 'seb_fp_csere');
  const r = applySebFpCserével(rubrikák, típus, végsőSP, maxCsere, kf.elpusztíthatatlan_min_seb);
  return { rubrikák: r.rubrikák, valós: típus === 'FP' ? 0 : végsőSP - r.csere, fpCsere: r.csere, bunyóÉP: 0 };
}

/** md/061_04: a wound in the last ÉP category (S4) needs an S4 próba, unless the character is already dying. */
function s4PróbaKell(k: Karakter, data: GameData): boolean {
  const { épValue, oszlopMéret } = harcFejlécÉrtékek(data, k).hc;
  const sebDb = buildRubrikák(k.session.sebzések ?? [], épValue).filter(x => x.típus !== '').length;
  return !haldoklik(k, data) && sebDb > (data.konstansok.sebesülés_kategóriák_száma - 1) * oszlopMéret;
}

/**
 * Seb a célon: ÉP rubrikák (Elpusztíthatatlan: ÉP → FP; bunyó: FP + minden 5. FP 1 ÉP), találatnál VÉ -3, haldokló /
 * stabilizált halála, automatikus Sérült, S4 próba (md/061_04: S4-be lépéskor és minden további sebnél S4-ben).
 */
export function sebAlkalmaz(v: Világ, id: string, végsőSP: number, típus: SebTípus, data: GameData, kocka: Kocka, o: SebOpció) {
  const előtte = harcos(v, id);
  const k = előtte.karakter;
  const hc = harcFejlécÉrtékek(data, k).hc;
  const voltHaldokló = haldoklik(k, data);
  const voltHarcképtelen = harcképtelen(előtte, data);

  const seb = sebRubrikákba(k, végsőSP, típus, data, o);
  let session: Session = { ...k.session, sebzések: toSebzések(seb.rubrikák) };
  let véCsökkenés = 0;
  if (o.véTalálat) {
    const r = véVáltozás(session, data.konstansok.vé_csökkenés_találatnál, hc.véVeszSzorzó, hc.maxVéCsökk);
    session = r.session;
    véCsökkenés = r.diff;
  }
  // Real (non-FP) damage kills a dying / stabilised character (md/061_03).
  const meghal = seb.valós > 0 && (voltHaldokló || !!előtte.stabilizált);
  // The Sérült státusz now (before the S4 próba, which is rolled in the new state) - idempotent with the step's auto pass.
  const karakter = autoStátuszok({ ...k, session }, data, autoStátuszCélok(k, data)).karakter;
  let utána: Harcos = { ...előtte, karakter, ...kitöltött({ halott: előtte.halott || meghal }) };

  // shortcut: Harci láz 2. fokozattól nincs S4 próba (md) - a Harci láz fokozat nincs modellezve; a teszter `beállít`-tal kezeli.
  let s4Próba: unknown = null;
  if (végsőSP > 0 && !utána.halott && s4PróbaKell(karakter, data)) {
    const p = S4Próba(karakter, data, kocka);
    s4Próba = p.eredmény;
    if (p.kudarc) utána = { ...utána, karakter: státuszBe(karakter, data.konstansok.harc_feloldás.s4_próba.kudarc_státusz) };
  }

  const harcképtelenné = !voltHarcképtelen && harcképtelen(utána, data);
  const események: string[] = [];
  if (utána.halott && !előtte.halott) események.push(`${id} meghalt`);
  else if (harcképtelenné) események.push(`${id} harcképtelen`);
  else if (!voltHaldokló && haldoklik(utána.karakter, data)) események.push(`${id} haldoklik`);
  const bunyó = o.bunyó && végsőSP > 0 ? { fp: végsőSP - seb.bunyóÉP, ép: seb.bunyóÉP } : null;
  return {
    világ: cserél(v, id, () => utána), harcképtelenné, események,
    eredmény: { véCsökkenés, s4Próba, ...kitöltött({ elpusztíthatatlanFP: seb.fpCsere, bunyó }) },
  };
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
  const d = próbaKimenet(á) !== 'dobás' ? null : próbaDobás({
    bázis: á.bázis, ehSzint: á.ehSzint, kocka: pk.képzettség.kocka, célszám: á.effNehézség, csakÖsszeg: false, összetettDb: 0,
    másodlagosLevonás: pk.képzettség.másodlagos_levonás, kiemeltKülönbség: pk.képzettség.kiemelt_különbség, vállalás: 0, vállalásKocka: 0,
  }, kocka);
  const siker = d ? !!d.siker : á.biztosSiker;
  return {
    kudarc: !siker,
    eredmény: { képzettség: p.képzettség, tulajdonság: p.tulajdonság, bázis: á.bázis, célszám: á.effNehézség, ehSzint: á.ehSzint,
      kimenet: próbaKimenet(á), dobás: d?.dobás ?? null, összeg: d?.összeg ?? null, siker },
  };
}

/** md/061_03 Haldoklás: Edzettség Tulajdonságpróba vs 4 (Átlagos), kudarc → halál. Rolled although Haldoklás bans próbák - it IS the dying roll. */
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
  const { session, visszanyert } = véRegeneráció(h.karakter.session, data.konstansok.harc_feloldás.győzelmi_vé_visszanyerés);
  return { világ: cserél(v, l.ki, x => sessionCsere(x, session)), eredmény: { visszanyert } };
}
