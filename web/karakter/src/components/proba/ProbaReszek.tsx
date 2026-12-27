import { useState, type ReactNode } from 'react';
import { Ikon } from '../common/Ikon';
import { PopupOverlay } from '../PopupOverlay';
import { előnyHátrányLabel, type ProbaDobás } from '../../engine/dice';
import { eredményFelirat, type ÖsszetettEredmény } from '../../engine/proba/proba-common';
import { ManualDicePicker } from '../dobas/ManualDicePicker';
import type { DobásHatás } from '../../engine/harc/combat-roll-info';
import { próbaKimenet } from '../../engine/proba/proba-allapot';
import type { SzituációsEH } from '../../engine/statusz-proba';
import { előjeles, tartomány } from '../../engine/utils';
import { EhBlokk } from '../dobas/DobasReszek';
import { szitSzín } from '../dobas/SzitPicker';
import { SzituaciosEHLista } from '../dobas/SzituaciosEHLista';
import type { PróbaDobásÁllapot } from './useProbaDobas';
import type { PróbaVálasztásÁllapot } from './useProbaValasztas';

/** Popup fejléc: ✕ bezárás, cím, ⟲ újradobás (csak ha van eredmény). */
export function ProbaFejlec({ cím, vanEredmény, onReset, onClose }: { cím: string; vanEredmény: boolean; onReset: () => void; onClose: () => void }) {
  return (
    <div className="kep-proba-header">
      <button type="button" className="kep-proba-close-btn" onClick={onClose} title="Bezárás" aria-label="Bezárás"><Ikon név="bezár" /></button>
      {cím}
      <button type="button" className="kep-proba-reset-btn" disabled={!vanEredmény} onClick={onReset} title="Újradobás" aria-label="Újradobás"><Ikon név="reset" /></button>
    </div>
  );
}

/** Option list popup for a 0..max count (Összetett próba, Vállalás): picking closes it. */
export function ProbaSzamPicker({ cím, max, érték, felirat, tiltott, onValaszt, onClose }: {
  cím: string; max: number; érték: number; felirat: (n: number) => string;
  tiltott?: (n: number) => boolean; onValaszt: (n: number) => void; onClose: () => void;
}) {
  return (
    <PopupOverlay className="kep-prompt vallas-picker kep-proba-valaszto" onClose={onClose}>
      <label className="kep-prompt-label-bold-mb">{cím}</label>
      <div className="kep-prompt-flex-col-list">
        {tartomány(0, max).map(n => (
          <button key={n} type="button" className={`he-field-btn${érték === n ? ' vallas-active' : ''}`}
            disabled={tiltott?.(n)} onClick={() => { onValaszt(n); onClose(); }}>
            {felirat(n)}
          </button>
        ))}
      </div>
    </PopupOverlay>
  );
}

/** Kapcsoló gomb az Extrák sorban. */
function ExtraGomb({ aktív, disabled, title, onClick, children }: { aktív: boolean; disabled?: boolean; title?: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className={`kep-proba-extras-btn${aktív ? ' kep-proba-extras-btn-active' : ''}`}
      aria-pressed={aktív} disabled={disabled} title={title} onClick={onClick}>
      {children}
    </button>
  );
}

/** A dobott kockák sora (E/H címke + az összes kocka, a választott kiemelve). */
function DobasKockak({ dobás, kocka, ehSzint }: { dobás: ProbaDobás; kocka: number; ehSzint: number }) {
  const ehCímke = előnyHátrányLabel(ehSzint);
  return (
    <div className="kep-proba-rolls">
      {ehCímke && <span className={ehSzint > 0 ? 'kep-proba-eh-előny' : 'kep-proba-eh'}>{ehCímke} · </span>}
      k{kocka}: {dobás.rolls.map((r, i) => (
        <span key={i}>{i > 0 ? ' ' : ''}<span className={r === dobás.eredmény ? 'kep-proba-roll-sel' : ''}>{r}</span></span>
      ))}
    </div>
  );
}

/** Kis ▾ nyíl a siker-felirat végén: a dobás bontását (kockák) nyitja/csukja, az ablak magassága csukva nem nő. */
function BontasNyil({ nyitva, onToggle }: { nyitva: boolean; onToggle: () => void }) {
  return (
    <button type="button" className={`kep-proba-bontas-nyil${nyitva ? ' nyitva' : ''}`} aria-expanded={nyitva}
      aria-label="Dobás bontása" title="Dobás bontása" onClick={onToggle}><Ikon név="lenyit" /></button>
  );
}

interface EredményProps {
  bázis: number;
  nehézség: number | null;
  /** Ellenpróba vagy rejtett célszám: csak az összeg látszik, nincs siker/kudarc. */
  csakÖsszeg: boolean;
  dobás: ProbaDobás | null;
  összetett: ÖsszetettEredmény | null;
  kocka: number;
  kiemeltKülönbség: number;
  ehSzint: number;
  /** Az eredmény alá (pl. Vállalás eredmény). */
  children?: ReactNode;
}

/** Összetett próba: one row per roll, then the overall outcome. */
function OsszetettEredmeny({ eredmény: { sorok, összSiker }, csakÖsszeg, children }: { eredmény: ÖsszetettEredmény; csakÖsszeg: boolean; children?: ReactNode }) {
  return (
    <div className="kep-proba-result">
      <div className="kep-proba-osszetett-rows">
        {sorok.map((s, i) => (
          <div key={i} className={`kep-proba-osszetett-sor${!csakÖsszeg && !s.siker ? ' kep-proba-osszetett-fail' : ''}`}>
            <span className="kep-proba-osszetett-label">{s.label}{!csakÖsszeg && ` (${s.célszám})`}:</span>
            <span className="kep-proba-osszetett-sum">{s.összeg}</span>
            {!csakÖsszeg && <span className={s.siker ? 'kep-proba-osszetett-ok' : 'kep-proba-osszetett-x'}><Ikon név={s.siker ? 'pipa' : 'kudarc'} /></span>}
          </div>
        ))}
      </div>
      {!csakÖsszeg && (
        <div className={összSiker ? 'kep-proba-siker' : 'kep-proba-sikertelen'}>
          {összSiker ? 'Siker' : 'Sikertelen'} ({sorok.filter(s => s.siker).length}/{sorok.length})
        </div>
      )}
      {children}
    </div>
  );
}

/** A próba eredmény-blokkja: összetett sorok / csak összeg / sima (vs célszám, siker-felirat). */
function ProbaEredmeny({ bázis, nehézség, csakÖsszeg, dobás, összetett, kocka, kiemeltKülönbség, ehSzint, children }: EredményProps) {
  const [bontás, setBontás] = useState(false);
  const nyíl = <BontasNyil nyitva={bontás} onToggle={() => setBontás(v => !v)} />;
  if (összetett) return <OsszetettEredmeny eredmény={összetett} csakÖsszeg={csakÖsszeg}>{children}</OsszetettEredmeny>;
  if (!dobás) return null;
  const eredmény = bázis + dobás.eredmény;
  return (
    <div className="kep-proba-result">
      {csakÖsszeg || nehézség === null ? (
        <div className="kep-proba-result-num">{eredmény}{nyíl}</div>
      ) : (
        <>
          <div className="kep-proba-result-num">
            {eredmény}<span className="kep-proba-result-vs"> vs </span><span className="kep-proba-result-cel">{nehézség}</span>
          </div>
          <div className={eredmény >= nehézség ? 'kep-proba-siker' : 'kep-proba-sikertelen'}>
            {eredményFelirat(eredmény, nehézség, kiemeltKülönbség)}{nyíl}
          </div>
        </>
      )}
      {bontás && <DobasKockak dobás={dobás} kocka={kocka} ehSzint={ehSzint} />}
      {children}
    </div>
  );
}

/** Célszám-választó gomb (aktív kiemeléssel). */
export function CelszamGomb({ aktív, onClick, children, className = '' }: { aktív: boolean; onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <button type="button" className={`he-field-btn ${className}${aktív ? ' vallas-active' : ''}`} aria-pressed={aktív} onClick={onClick}>
      {children}
    </button>
  );
}

/**
 * Célszám column. On its top the próba mód: Ismert / Rejtett / Ellen(próba) - not target numbers but the kind of roll, so
 * they sit in a segmented bar, not in the number list.
 * Rejtett = nehézség -1 (the list stays tappable: picking a number switches back to Ismert);
 * Ellen = ellenpróba (no target list; not combinable with Összetett próba).
 */
export function CelszamOszlop({ v, d, nehézségek, extrák = [], className = '' }: {
  v: PróbaVálasztásÁllapot; d: PróbaDobásÁllapot;
  nehézségek: { érték: number; név: string }[];
  /** Rare, high target numbers behind the ▾ button. */
  extrák?: number[];
  className?: string;
}) {
  const [többi, setTöbbi] = useState(false);
  const { nehézség, ellenpróba, összetettDb } = v.választás;
  const rejtett = nehézség === -1;

  const módok = [
    { név: 'Ismert', aktív: !ellenpróba && !rejtett, onClick: () => { v.setEllenpróba(false); if (rejtett) v.setNehézség(null); } },
    { név: 'Rejtett', aktív: !ellenpróba && rejtett, title: 'Rejtett célszám (a KM tudja)', onClick: () => { v.setEllenpróba(false); v.setNehézség(-1); } },
    { név: 'Ellen', aktív: ellenpróba, title: 'Ellenpróba', disabled: összetettDb > 0, onClick: () => { v.setEllenpróba(true); v.setÖsszetettDb(0); } },
  ];
  const gomb = (érték: number, tartalom: ReactNode) => (
    <CelszamGomb key={érték} aktív={nehézség === érték} onClick={d.váltás(() => v.setNehézség(érték))}>{tartalom}</CelszamGomb>
  );
  return (
    <div className={`kep-proba-dual-col kep-proba-celszam-col ${className}`}>
      <div className="kep-proba-oszlop-cim">Célszám</div>
      <div className="proba-mod-sav" role="group" aria-label="Célszám módja">
        {módok.map(({ név, aktív, title, disabled, onClick }) => (
          <button key={név} type="button" aria-pressed={aktív} className={aktív ? 'active' : ''} title={title} disabled={disabled}
            onClick={d.váltás(onClick)}>{név}</button>
        ))}
      </div>
      {!ellenpróba && (
        <div className={`kep-proba-celszam-lista${rejtett ? ' halvany' : ''}`}>
          {nehézségek.map(n => gomb(n.érték, <><b>{n.érték}</b><span>{n.név}</span></>))}
          {többi && extrák.map(érték => gomb(érték, érték))}
          {!többi && extrák.length > 0 && (
            <button type="button" className="he-field-btn kep-proba-neh-tobbi" aria-label="További célszámok" onClick={() => setTöbbi(true)}><Ikon név="lenyit" /></button>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Előny/Hátrány of the próba: the Támadó dobás stepper + its source list (státuszok, Felszerelés), and the situational
 * státusz rows. The GM can override the computed level.
 */
export function ProbaEhBlokk({ v, d, á }: {
  v: PróbaVálasztásÁllapot; d: PróbaDobásÁllapot;
  á: { ehSzint: number; ehForrásSzint: number; ehForrások: DobásHatás[]; státuszEH: { szituációs: SzituációsEH[] } };
}) {
  return (
    <div className="kep-proba-extras-flat">
      <EhBlokk hatások={á.ehForrások} szint={á.ehSzint} alapSzint={á.ehForrásSzint}
        setSzint={szint => d.váltás(() => v.setEhKézi(szint))()} onVissza={d.váltás(() => v.setEhKézi(null))}>
        <SzituaciosEHLista lista={á.státuszEH.szituációs} be={v.választás.szitBe} onVált={k => d.váltás(() => v.szitVált(k))()} />
      </EhBlokk>
    </div>
  );
}

/** "Helyzetfüggő módosító" button: caption on the left, the value large on the right; opens the picker. */
export function SzitKapszula({ összeg, egysoros, onClick, children }: {
  összeg: number;
  /** One-line caption (when it is the only button in the row). */
  egysoros: boolean;
  onClick: () => void;
  children?: ReactNode;
}) {
  return (
    <button type="button" className="he-field-btn kep-proba-kit-btn kep-proba-kit-flash kep-proba-szit-btn" onClick={onClick}>
      <span className={`kep-proba-kap-cim kep-proba-szit-cim${egysoros ? ' kep-proba-szit-cim-egysor' : ''}`}>
        {egysoros ? 'Helyzetfüggő módosító' : <>Helyzetfüggő<br />módosító</>}
      </span>
      <span className={`kep-proba-szit-ertek ${szitSzín(összeg) || 'kep-proba-kap-ures'}`}>{előjeles(összeg)}{children}</span>
    </button>
  );
}

/** Összetett próba icon chip next to the name (rarely used) → picker; shows "2M" once chosen. */
export function OsszetettChip({ db, ellenpróba, vanEredmény, onClick }: { db: number; ellenpróba: boolean; vanEredmény: boolean; onClick: () => void }) {
  return (
    <button type="button" className={`kep-proba-hely-btn${db > 0 ? ' aktiv kep-proba-osszetett-chip' : ''}`}
      disabled={ellenpróba || vanEredmény} title={ellenpróba ? 'Összetett próba (Ellenpróbánál nem választható)' : 'Összetett próba'}
      aria-label={`Összetett próba: ${db > 0 ? `${db}M` : 'nincs'}`} onClick={onClick}>
      {db > 0 ? `${db}M` : <Ikon név="összetett" />}
    </button>
  );
}

/** The Összetett próba count picker (0 = none). */
export function OsszetettPicker({ max, érték, onValaszt, onClose }: { max: number; érték: number; onValaszt: (n: number) => void; onClose: () => void }) {
  return (
    <ProbaSzamPicker cím="Összetett próba" max={max} érték={érték}
      felirat={n => (n === 0 ? 'Nincs összetett próba' : `+${n}M (${n} másodlagos próba)`)}
      onValaszt={onValaszt} onClose={onClose} />
  );
}

/** Used-sense chips (an alkategóriás státusz - Érzékvesztés: Látás - hits only the chosen sense); tap again = none. */
export function ErzekSor({ érzékek, érzék, onVálaszt }: {
  érzékek: { opciók: string[]; érintett: string[] }; érzék: string | undefined; onVálaszt: (é: string | undefined) => void;
}) {
  return (
    <div className="kep-proba-osszetett-row kep-proba-erzek-row" role="group" aria-label="Használt érzék">
      {érzékek.opciók.map(é => (
        <ExtraGomb key={é} aktív={érzék === é} title={érzékek.érintett.includes(é) ? 'Érzékvesztés érinti' : undefined}
          onClick={() => onVálaszt(érzék === é ? undefined : é)}>
          {é}{érzékek.érintett.includes(é) ? ' ⚠' : ''}
        </ExtraGomb>
      ))}
    </div>
  );
}

/** Formula before the roll: `bázis+kN vs célszám` (`?` when hidden); `children` goes after the célszám (e.g. képzetlen +3). */
function ProbaOsszegzo({ bázis, kocka, célszám, children }: { bázis: number; kocka: number; célszám: number | '?' | null; children?: ReactNode }) {
  return (
    <div className="kep-proba-summary">
      <span className="kep-proba-sum-total">{bázis}+k{kocka}</span>
      {célszám !== null && <><span className="kep-proba-vs">vs</span><span className="kep-proba-celszam">{célszám}{célszám !== '?' && children}</span></>}
    </div>
  );
}

/** Why the próba cannot be rolled; the reason in parentheses goes to its own line. */
function ProbaTiltva({ ok }: { ok: string }) {
  const [cím, zárójeles] = ok.split(/(?<=^Automatikus kudarc) (?=\()/);
  return <div className="kep-proba-tiltott">{cím}{zárójeles && <><br />{zárójeles}</>}</div>;
}

/** The end of both próba popups: the formula with the roll buttons (or why there is no roll), then the result. */
export function ProbaDobasSzekcio({ d, á, választás, nehézség, kocka, kiemeltKülönbség, alapLabel, célszámMegjegyzés, children }: {
  d: PróbaDobásÁllapot;
  á: { bázis: number; ehSzint: number; kész: boolean; vanCélszám: boolean; ismeretlen: boolean; tiltásOk: string | null; lehetetlen: boolean; biztosSiker: boolean };
  választás: PróbaVálasztásÁllapot['választás'];
  /** Effective target number. */
  nehézség: number | null;
  kocka: number;
  kiemeltKülönbség: number;
  /** What the base value is, for the manual dice entry. */
  alapLabel: string;
  célszámMegjegyzés?: ReactNode;
  /** Under the result (e.g. Vállalás). */
  children?: ReactNode;
}) {
  const { bázis, ehSzint } = á;
  const { ellenpróba, összetettDb } = választás;
  if (d.vanEredmény) {
    return (
      <ProbaEredmeny bázis={bázis} nehézség={nehézség} csakÖsszeg={ellenpróba || á.ismeretlen} dobás={d.dobás}
        összetett={összetettDb > 0 ? d.összetett : null} kocka={kocka} kiemeltKülönbség={kiemeltKülönbség} ehSzint={ehSzint}>
        {children}
      </ProbaEredmeny>
    );
  }
  let célszám: number | '?' | null = null;
  if (á.vanCélszám) célszám = nehézség;
  else if (á.ismeretlen && !ellenpróba) célszám = '?';

  const kimenet = próbaKimenet(á);
  return (
    <>
      {á.kész && kimenet !== 'tiltott' && <ProbaOsszegzo bázis={bázis} kocka={kocka} célszám={célszám}>{célszámMegjegyzés}</ProbaOsszegzo>}
      {kimenet === 'tiltott' && <ProbaTiltva ok={á.tiltásOk!} />}
      {kimenet === 'lehetetlen' && <div className="kep-proba-tiltott">Lehetetlen</div>}
      {kimenet === 'biztos_siker' && <div className="kep-proba-biztos">Biztos siker</div>}
      {kimenet === 'dobás' && (
        <div className="dobas-btn-row">
          <button type="button" className="tamado-dobas-btn dobas-btn-ikon" disabled={!á.kész} onClick={d.dob}><Ikon név="kocka" méret={22} />Dobás</button>
          <ManualDicePicker sides={kocka} szint={ehSzint} onSelect={d.kéziDobás} disabled={!á.kész} alapÉrték={bázis}
            alapLabel={d.kéziFelirat ?? alapLabel} forceOpen={d.kéziFolyamatban} />
        </div>
      )}
    </>
  );
}
