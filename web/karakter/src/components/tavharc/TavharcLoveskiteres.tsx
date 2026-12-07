import { useState } from 'react';
import type { Karakter } from '../../engine/types';
import type { GameData } from '../../engine/data-loader';
import { PopupOverlay } from '../PopupOverlay';
import { lövéskitérésDobás } from '../../engine/harc/dobasok';
import { probaSiker } from '../../engine/proba/proba-common';
import { calcAkrobatikaÉrték, lövéskitérésEsély as esély } from '../../engine/tavharc/loveskiteres-calc';

interface Props {
  karakter: Karakter;
  data: GameData;
}

// Incoming-weapon categories (konstansok.lövéskitérés keys, md/078: decided by the Osztó).
const KATEGÓRIÁK: { kulcs: string; rövid: string; teljes: string }[] = [
  { kulcs: 'nem_alkalmas_tárgyak', rövid: 'Tárgy', teljes: 'Dobásra nem alkalmas tárgy' },
  { kulcs: 'korlátosan_alkalmas', rövid: 'Korl.', teljes: 'Korlátosan alkalmas fegyver' },
  { kulcs: 'dobófegyverek', rövid: 'Dobó', teljes: 'Dobófegyver' },
  { kulcs: 'íjak', rövid: 'Íj', teljes: 'Íj' },
  { kulcs: 'nyílpuskák', rövid: 'Nyílp.', teljes: 'Nyílpuska' },
];

// Chance tint class, shared by the band rows and the dodge button.
const színOsztály = (e: number) => (e < 0.3 ? 'rossz' : e > 0.7 ? 'jo' : 'kozepes');

// Band label "a-b m": lower bound is the previous band's max (0 for the first).
const sávCímke = (sávok: { max_táv: number }[], i: number) => `${i === 0 ? 0 : sávok[i - 1].max_táv}-${sávok[i].max_táv} m`;

/**
 * Önálló, védekező Lövéskitérés eszköz (md/073, kategóriák md/078). A karakter a
 * CÉLPONT: saját Akrobatikájával tér ki egy BEJÖVŐ lövés elől. Kategória-chip + távsáv-skála
 * (a célszámot csak a kategória és a táv-sáv dönti el); minden sáv mutatja a célszámot és az esélyt.
 */
export function TavharcLoveskiteres({ karakter, data }: Props) {
  const [kat, setKat] = useState<string | null>(null);
  const [sávIdx, setSávIdx] = useState<number | null>(null);
  const [dobás, setDobás] = useState<{ k10: number; siker: boolean } | null>(null);

  const akrobatika = calcAkrobatikaÉrték(karakter, data);
  const sávok = kat ? (data.konstansok.lövéskitérés[kat] ?? []) : [];
  const sáv = sávIdx !== null ? sávok[sávIdx] : undefined;
  const célszám = sáv?.célszám ?? null;
  const p = célszám !== null ? esély(akrobatika, célszám) : null;

  const választKat = (k: string) => { setKat(k); setSávIdx(null); };
  const kitérés = () => {
    if (célszám === null) return;
    const k10 = lövéskitérésDobás();
    setDobás({ k10, siker: probaSiker(akrobatika, k10, célszám) });
  };

  return (
    <div className="th-picker th-lk-box">
      <div className="th-lk-fejlec">
        <span className="th-picker-label">Lövéskitérés</span>
        <span className="th-lk-akrobatika">Akrobatika + Gyorsaság: <strong>{akrobatika}</strong></span>
      </div>

      <div className="th-lk-chipek" role="group" aria-label="Bejövő fegyver">
        {KATEGÓRIÁK.map(k => (
          <button key={k.kulcs} type="button" title={k.teljes} aria-pressed={kat === k.kulcs}
            className={`th-lk-chip${kat === k.kulcs ? ' active' : ''}`} onClick={() => választKat(k.kulcs)}>
            {k.rövid}
          </button>
        ))}
      </div>

      {kat === null ? (
        <div className="th-lk-hint">Válassz bejövő fegyvert</div>
      ) : (
        <div className="th-lk-sav" role="group" aria-label="Távolság">
          <div className="th-lk-sav-fejlec" aria-hidden="true"><span>Táv</span><span>Célszám</span><span>Esély</span></div>
          {sávok.map((s, i) => {
            const e = esély(akrobatika, s.célszám);
            const szín = színOsztály(e);
            return (
              <button key={s.max_táv} type="button" aria-pressed={sávIdx === i}
                className={`th-lk-sav-cella ${szín}${sávIdx === i ? ' active' : ''}`} onClick={() => setSávIdx(i)}>
                <span>{sávCímke(sávok, i)}</span>
                <span className="th-lk-sav-celszam">{s.célszám}</span>
                <strong>{e <= 0 ? 'lehetetlen' : e >= 1 ? 'biztos' : `${Math.round(e * 100)}%`}</strong>
              </button>
            );
          })}
        </div>
      )}

      {p === 0 ? (
        <button className="th-lk-kiteres-btn lehetetlen" disabled>Lehetetlen</button>
      ) : p !== null && p >= 1 ? (
        <button className="th-lk-kiteres-btn biztos" disabled>Biztos kitérés</button>
      ) : (
        <button className="th-lk-kiteres-btn" onClick={kitérés} disabled={célszám === null}>
          {célszám === null ? (kat ? 'Válassz távot' : 'Kitérés') : <>Kitérés <span className={`th-lk-kiteres-esely ${színOsztály(p ?? 0)}`}>· {Math.round((p ?? 0) * 100)}%</span></>}
        </button>
      )}

      {dobás !== null && célszám !== null && (
        <PopupOverlay onClose={() => setDobás(null)}>
          <div className="ke-dobas-popup">
            <div className="ke-dobas-header">Lövéskitérés</div>
            <div className="ke-dobas-result">
              {akrobatika + dobás.k10}<span className="th-lk-vs"> vs </span><span className="th-lk-celszam-num">{célszám}</span>
            </div>
            <div className="ke-dobas-detail">Akrobatika+Gyorsaság ({akrobatika}) + k10 ({dobás.k10})</div>
            <div className={dobás.siker ? 'th-lk-siker' : 'th-lk-sikertelen'}>
              {dobás.siker ? 'Siker - kitértél!' : 'Sikertelen - a lövész jöhet'}
            </div>
          </div>
        </PopupOverlay>
      )}
    </div>
  );
}
