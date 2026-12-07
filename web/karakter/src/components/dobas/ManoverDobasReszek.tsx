import { Ikon } from '../common/Ikon';
import { useState, type Dispatch, type SetStateAction, type ReactNode } from 'react';
import type { Karakter, Session } from '../../engine/types';
import type { GameData } from '../../engine/data-loader';
import type { ModositoTabla } from '../../engine/data-types';
import { PopupOverlay } from '../PopupOverlay';
import { ManualDicePicker } from './ManualDicePicker';
import { kockaBontás, type ProbaDobás } from '../../engine/dice';
import { manőverDobás } from '../../engine/harc/dobasok';
import { BontasNyil, kéziDobás } from './K20Reszek';
import {
  type Mód, type ManőverDef, type KövetelményDöntés, type KövetelményÁllapot,
  követelményJelölés, követelményCimke, getFázisFelirat, fázisCselekvő, eredményHatás,
  extraHordozóNév,
} from '../../engine/harc/manover-dobas-calc';
import './dobas.css';

export type Végeredmény = 'folyamatban' | 'sikeres' | 'sikertelen';

/** Előjeles szám-felirat ("+2", "-1", "0"). */
const előjeles = (n: number) => `${n > 0 ? '+' : ''}${n}`;

/** Dobó-sor (Dobás gomb + kézi 🎲), vagy az eredmény „alap + kocka = összeg" alakban (katt = újradobás). */
export function ManoverDobasSor({ alap, alapLabel, kocka, szint, dobás, setDobás, cél }: {
  alap: number; alapLabel: string; kocka: number; szint: number;
  dobás: ProbaDobás | null; setDobás: (d: ProbaDobás | null) => void;
  /** Optional target shown under the rolled value ("vs <cél>"). */
  cél?: ReactNode;
}) {
  const [bontásNyitva, setBontásNyitva] = useState(false); // alap + kocka breakdown, collapsed by default
  if (!dobás) {
    return (
      <div className="dobas-btn-row">
        <button type="button" className="tamado-dobas-btn dobas-btn-ikon" onClick={() => setDobás(manőverDobás(szint, kocka))}><Ikon név="kocka" méret={22} />Dobás</button>
        <ManualDicePicker sides={kocka} szint={szint} onSelect={v => setDobás(kéziDobás(v))} alapÉrték={alap} alapLabel={alapLabel} />
      </div>
    );
  }
  return (
    <div className="manover-dobas-eredmeny">
      <div className="ke-dobas-result">
        <button type="button" className="manover-dobas-szam" onClick={() => { setBontásNyitva(false); setDobás(null); }} aria-label="Dobás törlése, újradobás">{alap + dobás.eredmény}</button>
        <BontasNyil nyitva={bontásNyitva} onVált={() => setBontásNyitva(v => !v)} label="Dobás bontása" />
      </div>
      {cél && <div className="manover-dobas-cel"><span className="manover-ep-vs">vs</span> {cél}</div>}
      {bontásNyitva && <span className="ke-dobas-detail">
        {alapLabel} ({alap}) + k{kocka}{kockaBontás(dobás)}
      </span>}
    </div>
  );
}

/** 0. lépés: követelmények listája + KM döntés (Teljesül mind / Normál hiány / Erős hiány); döntés után accordion. */
export function ManoverKovetelmenyLepes({ követelmények, állapot, döntés, setDöntés, kész, data }: {
  követelmények: NonNullable<ManőverDef['követelmények']>;
  data: GameData;
  /** Evaluated once by the popup (`követelményÁllapot`): per-item results, missing flags, button visibility. */
  állapot: KövetelményÁllapot;
  döntés: KövetelményDöntés; setDöntés: (d: KövetelményDöntés) => void; kész: boolean;
}) {
  const { teljesülések, erősHiány, normálHiány, vanNormál, vanErős } = állapot;
  // Once decided, the step collapses into an accordion (header: label + chevron + outcome mark).
  // Automatic failure (a strong requirement is missing): open, so the reason is visible at once.
  const [nyitva, setNyitva] = useState(erősHiány);
  const lista = (
    <div className="manover-kov-lista">
      {követelmények.map((köv, i) => {
        // Gépileg eldöntetlen (null) sor a KM döntése UTÁN tükrözze a döntést.
        const jelölés = követelményJelölés(teljesülések[i], köv.erősség, döntés);
        return (
          <div key={i} className="manover-kov-sor">
            <span className={`manover-kov-erosseg manover-kov-${köv.erősség}`}>{köv.erősség === 'erős' ? '🟥' : '🟨'}</span>
            <span className="manover-kov-cimke">{követelményCimke(köv, data)}</span>
            {jelölés === '✓' && <span className="manover-fazis-ok"><Ikon név="pipa" /></span>}
            {jelölés === '✗' && <span className="manover-fazis-fail"><Ikon név="kudarc" /></span>}
            {jelölés === '?' && <span className="manover-kov-info">?</span>}
          </div>
        );
      })}
    </div>
  );
  const autoFail = erősHiány && <div className="manover-kov-auto-fail">Erős követelmény hiányzik - a manőver nem kísérelhető meg.</div>;

  if (kész) {
    return (
      <div className="manover-kov-lepes manover-fazis-done">
        <button type="button" className="manover-kov-fejlec" aria-expanded={nyitva} onClick={() => setNyitva(v => !v)}>
          <span className="manover-fazis-label">Követelmények</span>
          <span className={`sebzes-bontas-nyil manover-kov-nyil${nyitva ? ' nyitva' : ''}`}><Ikon név="lenyit" /></span>
          <span className="manover-kov-eredmeny">
            {döntés === 'mind' && <span className="manover-fazis-ok"><Ikon név="pipa" /></span>}
            {döntés === 'normál' && <span className="manover-kov-normal"><Ikon név="pipa" /></span>}
            {döntés === 'erős' && <span className="manover-fazis-fail"><Ikon név="kudarc" /></span>}
          </span>
        </button>
        {nyitva && <>{lista}{autoFail}</>}
      </div>
    );
  }

  return (
    <div className="manover-kov-lepes manover-fazis-aktiv">
      <div className="manover-fazis-label">Követelmények</div>
      {lista}
      {autoFail || (
        <div className="manover-fazis-chips">
          <button type="button" className="manover-chip manover-chip-igen" disabled={normálHiány} onClick={() => setDöntés('mind')}>Teljesül mind</button>
          {vanNormál && <button type="button" className="manover-chip manover-chip-normal" onClick={() => setDöntés('normál')}>Normál hiány</button>}
          {vanErős && <button type="button" className="manover-chip manover-chip-nem" onClick={() => setDöntés('erős')}>Erős hiány</button>}
        </div>
      )}
    </div>
  );
}

/**
 * Az aktív fázis siker / kudarc gombjai. Szín az ALKALMAZÓ szempontjából: aktívban a manőver-siker jó (zöld),
 * passzívban ÉN védekezem, így a manőver-siker nekem ROSSZ (piros).
 */
export function ManoverFazisChipek({ fázis, mód, manőver, biztosRontás, letiltva, onSiker }: {
  fázis: 'M' | 'V' | 'E'; mód: Mód; manőver: ManőverDef;
  /** 99 sentinel (aktív E fázis): a siker gomb eltűnik, a Manőver ezekkel a körülményekkel nem sikerülhet. */
  biztosRontás: boolean;
  /** A siker/kudarc gombok rejtve (aktív V/E fázisnál a Dobás megtörténtéig nincs mit elkönyvelni). */
  letiltva?: boolean;
  onSiker: (siker: boolean) => void;
}) {
  // ellenpróba_bünteti + E: a rontott dobás is sikeres manőver (csak büntetés) - saját feliratok.
  const felirat = manőver.ellenpróba_bünteti && fázis === 'E'
    ? (mód === 'passzív'
      ? { siker: 'Átjutott', kudarc: 'Megcsapkodod (1x)' }
      : { siker: 'Sikeres', kudarc: 'Rontott (megcsapkodnak)' })
    : getFázisFelirat(fázis, mód, fázisCselekvő(fázis, manőver.fázis_cselekvő));
  // Hidden (not just disabled) until there is a roll to book.
  if (letiltva) return null;
  const sikerZöld = mód !== 'passzív';
  return (
    <div className="manover-fazis-chips">
      {!biztosRontás && <button type="button" className={`manover-chip ${sikerZöld ? 'manover-chip-igen' : 'manover-chip-nem'}`} onClick={() => onSiker(true)}>{felirat.siker}</button>}
      <button type="button" className={`manover-chip ${sikerZöld ? 'manover-chip-nem' : 'manover-chip-igen'}`} onClick={() => onSiker(false)}>{felirat.kudarc}</button>
    </div>
  );
}

/** Végeredmény-sáv (sikeres / sikertelen / büntetve) + a hatás-mondatok. */
export function ManoverVegeredmeny({ végeredmény, mód, manőver, büntetve, immunisLeírás, alsóAkció, lekerülGomb }: {
  végeredmény: Exclude<Végeredmény, 'folyamatban'>; mód: Mód; manőver: ManőverDef;
  /** Bünteti-manőver sikeres, de rontott ellenpróbával (SÁRGA átmeneti állapot). */
  büntetve: boolean;
  immunisLeírás: string | null;
  /** Opcionális akció a sáv alján (pl. rontott V → Ellenfél VÉ csökkentés gomb) - a sávon belül. */
  alsóAkció?: ReactNode;
  /** Lekerül gomb (yaml `lekerül`, pl. Orvtámadás) - sikernél és kudarcnál is. */
  lekerülGomb?: ReactNode;
}) {
  const passzív = mód === 'passzív';
  const sikeres = végeredmény === 'sikeres';
  const osztály = büntetve ? 'manover-veg-buntetve' : sikeres !== passzív ? 'manover-veg-sikeres' : 'manover-veg-sikertelen';
  const felirat = büntetve
    ? (passzív ? '⚠ Átjutott, de megcsaptad (1x)' : '⚠ Sikeres, de megcsaptak (1x)')
    : sikeres
      ? (passzív ? 'Manőver sikeres ellened' : 'Manőver sikeres')
      : (passzív ? 'Manőver sikertelen ellened' : 'Manőver sikertelen');
  return (
    <div className={`manover-dobas-veg ${osztály}`} role="status">
      {!büntetve && <><Ikon név={sikeres ? 'pipa' : 'kudarc'} /> </>}{felirat}
      {immunisLeírás && (
        <div className="manover-dobas-hatas"><div className="manover-dobas-hatas-mondat">{immunisLeírás}</div></div>
      )}
      {sikeres && (
        <div className="manover-dobas-hatas">
          {eredményHatás(passzív ? manőver.hatás.passzív : manőver.hatás.aktív).map((mondat, i) => (
            <div key={i} className="manover-dobas-hatas-mondat">{mondat}</div>
          ))}
        </div>
      )}
      {alsóAkció}
      {lekerülGomb}
    </div>
  );
}

/** Helyzetfüggő módosítók picker (single: kategóriánként egy sor; multi: soronként kapcsoló). */
export function ManoverSzitPicker({ táblák, szitMods, setSzitMods, multiMods, setMultiMods, összeg, karakter, session, data, onClose }: {
  táblák: ModositoTabla[];
  szitMods: Record<string, number>; setSzitMods: Dispatch<SetStateAction<Record<string, number>>>;
  multiMods: Record<string, boolean[]>; setMultiMods: Dispatch<SetStateAction<Record<string, boolean[]>>>;
  összeg: number; karakter: Karakter; session: Session; data: GameData; onClose: () => void;
}) {
  const sentinel = data.konstansok.manőver.sentinel_nem_kísérelhető;
  return (
    <PopupOverlay className="kep-prompt kep-proba-szit-popup" onClose={onClose}>
      <label className="kep-prompt-label-bold-mb">Helyzetfüggő módosítók</label>
      <div className="kep-proba-szit-body">
        {táblák.map(t => (
          <div key={t.kategória} className="kep-proba-szit-cat">
            <span className="kep-proba-szit-label">{t.kategória}</span>
            <div className="kep-proba-szit-items">
              {t.sorok.map((s, i) => {
                const isMulti = t.mód === 'multi';
                const aktív = isMulti ? !!multiMods[t.kategória]?.[i] : szitMods[t.kategória] === i;
                const kattintás = isMulti
                  ? () => setMultiMods(m => ({ ...m, [t.kategória]: m[t.kategória].map((v, j) => j === i ? !v : v) }))
                  : () => setSzitMods(m => ({ ...m, [t.kategória]: m[t.kategória] === i ? -1 : i }));
                // Fegyver-extrából feloldott sor: a hordozó neve (aktív fegyver VAGY használt pajzs) CSAK akkor
                // jelenik meg zárójelben, ha ténylegesen hordozza az extrát - "Fegyver extra: … (Tőrkard)".
                const fegyverNév = s.feltétel?.startsWith('fegyver_extra:')
                  ? extraHordozóNév(s.feltétel.slice('fegyver_extra:'.length), karakter, session, data) : null;
                // A sentinel (99) NEM dobásmódosító, hanem „nem kísérelhető meg" jelző → tiltó (piros) ✖.
                const isSentinel = s.érték === sentinel;
                const színClass = isSentinel || s.érték < 0 ? ' kep-proba-szit-neg' : s.érték > 0 ? ' kep-proba-szit-pos' : '';
                return (
                  <button type="button" key={i} aria-pressed={aktív}
                    className={`kep-proba-szit-item${aktív ? ' kep-proba-szit-item-active' : ''}${színClass}`} onClick={kattintás}>
                    <span className="kep-proba-szit-val">{isSentinel ? <Ikon név="kudarc" /> : előjeles(s.érték)}</span>
                    <span className="kep-proba-szit-desc">{fegyverNév ? `${s.leírás} (${fegyverNév})` : s.leírás}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      {összeg !== 0 && (
        <div className={`kep-proba-szit-sum-footer${összeg > 0 ? ' kep-proba-szit-pos' : ' kep-proba-szit-neg'}`}>Összesen: {előjeles(összeg)}</div>
      )}
    </PopupOverlay>
  );
}

/** MP-választó (0 … max), kiválasztás = bezárás. */
/**
 * Manőver Pont step (right after picking aktív / passzív, md/066_02): max 4 (applier) / 2 (defender), at most the
 * remaining pool. Decided → a one-line summary; it can be changed until the first phase result (`zárolt`).
 */
export function ManoverMpLepes({ mód, max, költött, kész, zárolt, onSelect, onSzerkeszt }: {
  mód: 'aktív' | 'passzív'; max: number; költött: number; kész: boolean; zárolt: boolean;
  onSelect: (n: number) => void; onSzerkeszt: () => void;
}) {
  if (kész) {
    return (
      <div className="manover-kov-lepes manover-fazis-done">
        <button type="button" className="manover-kov-fejlec" disabled={zárolt} onClick={onSzerkeszt}
          title={zárolt ? 'A dobások után nem változtatható' : 'Módosítás'}>
          <span className="manover-fazis-label">Manőver Pont</span>
          <span className="manover-kov-eredmeny">{költött === 0 ? '0' : `+${költött}`}</span>
        </button>
      </div>
    );
  }
  return (
    <div className="manover-kov-lepes">
      <div className="manover-fazis-label">Manőver Pont</div>
      <div className="manover-fazis-desc">
        {mód === 'aktív' ? 'Az Ellenpróba dobásodhoz' : 'Az ellenfél Célszámához'} (max {max}). A manőver végén vonódik le, megszakításnál megmarad.
      </div>
      <div className="kep-prompt-flex-fok">
        {Array.from({ length: max + 1 }, (_, n) => (
          <button type="button" key={n} className={`fort-fok-btn szin-taktika${költött === n ? ' active' : ''}`} aria-pressed={költött === n}
            onClick={() => onSelect(n)}>{n === 0 ? '0' : `+${n}`}</button>
        ))}
      </div>
    </div>
  );
}

/** Manőver TÉ módosító infó (Végrehajtás fázis). */
export function ManoverTePopup({ módosító, standard, aktívTÉ, onClose }: { módosító: number; standard: number; aktívTÉ: number | null; onClose: () => void }) {
  return (
    <PopupOverlay className="kep-prompt manover-te-popup" onClose={onClose}>
      <label className="kep-prompt-label-bold-mb">Manőver TÉ módosító</label>
      <div className="manover-te-body">
        {módosító > 0 ? (
          <div className="manover-te-row">
            <span className="manover-te-src">Végrehajtás fázis (standard)</span>
            <span className="manover-te-val manover-szit-pos">+{módosító}</span>
          </div>
        ) : (
          <div className="manover-te-none">
            Ennél a manővernél <strong>nincs</strong> a szokásos <strong>+{standard} TÉ</strong> a Végrehajtásra - sima támadást dobsz.
          </div>
        )}
      </div>
      <div className="manover-te-sum">TÉ összesen: <strong>{(aktívTÉ ?? 0) + módosító}</strong></div>
    </PopupOverlay>
  );
}
