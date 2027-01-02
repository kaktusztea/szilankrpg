import { useState, type ReactNode } from 'react';
import type { GameData } from '../../engine/data-loader';
import type { ManoverEntry, ManőverFázis } from '../../engine/data-types';
import { kockaBontás, type ProbaDobás } from '../../engine/dice';
import { manőverDobás } from '../../engine/harc/dobasok';
import {
  type Mód, type KövetelményDöntés, type KövetelményÁllapot,
  követelményJelölés, követelményCimke, getFázisFelirat, fázisCselekvő, eredményHatás,
} from '../../engine/harc/manover';
import { tartomány } from '../../engine/utils';
import { Ikon } from '../common/Ikon';
import { BontasNyil, kéziDobás } from './K20Reszek';
import { ManualDicePicker } from './ManualDicePicker';
import './dobas.css';
import './manover-dobas.css';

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
      {bontásNyitva && <span className="ke-dobas-detail">{alapLabel} ({alap}) + k{kocka}{kockaBontás(dobás)}</span>}
    </div>
  );
}

/** 0. lépés: követelmények listája + KM döntés (Teljesül mind / Normál hiány / Erős hiány); döntés után accordion. */
export function ManoverKovetelmenyLepes({ követelmények, állapot, döntés, setDöntés, kész, data }: {
  követelmények: NonNullable<ManoverEntry['követelmények']>;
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
          <span className={`sebzes-bontas-nyil${nyitva ? ' nyitva' : ''}`}><Ikon név="lenyit" /></span>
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

/** Button texts of a phase. ellenpróba_bünteti + E: a rontott dobás is sikeres manőver (csak büntetés) - saját feliratok. */
function fázisFelirat(fázis: ManőverFázis, mód: Mód, manőver: ManoverEntry): { siker: string; kudarc: string } {
  if (!manőver.ellenpróba_bünteti || fázis !== 'E') return getFázisFelirat(fázis, mód, fázisCselekvő(fázis, manőver.fázis_cselekvő));
  return mód === 'passzív'
    ? { siker: 'Átjutott', kudarc: 'Nem érte el' }
    : { siker: 'Sikeres', kudarc: 'Nem értem el' };
}

/**
 * Az aktív fázis siker / kudarc gombjai. Szín az ALKALMAZÓ szempontjából: aktívban a manőver-siker jó (zöld),
 * passzívban ÉN védekezem, így a manőver-siker nekem ROSSZ (piros).
 */
export function ManoverFazisChipek({ fázis, mód, manőver, biztosRontás, letiltva, onSiker }: {
  fázis: ManőverFázis; mód: Mód; manőver: ManoverEntry;
  /** 99 sentinel (aktív E fázis): a siker gomb eltűnik, a Manőver ezekkel a körülményekkel nem sikerülhet. */
  biztosRontás: boolean;
  /** A siker/kudarc gombok rejtve (aktív V/E fázisnál a Dobás megtörténtéig nincs mit elkönyvelni). */
  letiltva?: boolean;
  onSiker: (siker: boolean) => void;
}) {
  const felirat = fázisFelirat(fázis, mód, manőver);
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

/** Text and colour of the result bar; the colour is from the user's side (a manőver that succeeds against me is bad). */
function végeredményFelirat(sikeres: boolean, passzív: boolean, büntetve: boolean, nemTámadhat: boolean): { felirat: string; osztály: string } {
  if (büntetve) {
    const passzívFelirat = nemTámadhat ? '⚠ Átjutott, nem támadhatsz rá' : '⚠ Átjutott, de megakaszthatod (1x)';
    return { felirat: passzív ? passzívFelirat : '⚠ Sikeres, de megakaszthatnak (1x)', osztály: 'manover-veg-buntetve' };
  }
  return {
    felirat: `Manőver ${sikeres ? 'sikeres' : 'sikertelen'}${passzív ? ' ellened' : ''}`,
    osztály: sikeres !== passzív ? 'manover-veg-sikeres' : 'manover-veg-sikertelen',
  };
}

/** Végeredmény-sáv (sikeres / sikertelen / büntetve) + a hatás-mondatok. */
export function ManoverVegeredmeny({ végeredmény, mód, manőver, büntetve, nemTámadhat, immunisLeírás, alsóAkció, lekerülGomb }: {
  végeredmény: 'sikeres' | 'sikertelen'; mód: Mód; manőver: ManoverEntry;
  /** Bünteti-manőver sikeres, de rontott ellenpróbával (SÁRGA átmeneti állapot). */
  büntetve: boolean;
  /** Passzív: nem támadhat, tehát a büntetés (Megakasztás) sem jár (md/066_04). */
  nemTámadhat: boolean;
  immunisLeírás: string | null;
  /** Opcionális akció a sáv alján (pl. rontott V → Ellenfél VÉ csökkentés gomb) - a sávon belül. */
  alsóAkció?: ReactNode;
  /** Lekerül gomb (yaml `lekerül`, pl. Orvtámadás) - sikernél és kudarcnál is. */
  lekerülGomb?: ReactNode;
}) {
  const passzív = mód === 'passzív';
  const sikeres = végeredmény === 'sikeres';
  const { felirat, osztály } = végeredményFelirat(sikeres, passzív, büntetve, nemTámadhat);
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

/**
 * Manőver Pont step (right after picking aktív / passzív, md/066_02): max 4 (applier) / 2 (defender), at most the
 * remaining pool. Decided → a one-line summary; it can be changed until the first phase result (`zárolt`).
 */
export function ManoverMpLepes({ mód, max, költött, kész, zárolt, onSelect, onSzerkeszt }: {
  mód: Mód; max: number; költött: number; kész: boolean; zárolt: boolean;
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
        {tartomány(0, max).map(n => (
          <button type="button" key={n} className="fort-fok-btn" onClick={() => onSelect(n)}>{n === 0 ? '0' : `+${n}`}</button>
        ))}
      </div>
    </div>
  );
}
