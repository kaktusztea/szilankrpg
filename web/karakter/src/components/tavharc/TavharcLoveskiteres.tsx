import { useState } from 'react';
import type { Karakter } from '../../engine/types';
import type { GameData } from '../../engine/data-loader';
import { PopupOverlay } from '../PopupOverlay';
import { lövéskitérésDobás } from '../../engine/harc/dobasok';
import { probaSiker } from '../../engine/proba/proba-common';
import { tiltók } from '../../engine/harc/combat-roll-info';
import { calcAkrobatikaÉrték, lövéskitérésEsély as esély } from '../../engine/tavharc/loveskiteres-calc';

interface Props {
  karakter: Karakter;
  data: GameData;
}

// Chance tint class, shared by the band rows and the dodge button.
function színOsztály(e: number): string {
  if (e < 0.3) return 'rossz';
  return e > 0.7 ? 'jo' : 'kozepes';
}

const százalék = (e: number) => `${Math.round(e * 100)}%`;

function esélyFelirat(e: number): string {
  if (e <= 0) return 'lehetetlen';
  return e >= 1 ? 'biztos' : százalék(e);
}

// Band label "a-b m": lower bound is the previous band's max (0 for the first).
const sávCímke = (sávok: { max_táv: number }[], i: number) => `${i === 0 ? 0 : sávok[i - 1].max_táv}-${sávok[i].max_táv} m`;

/** Roll button; `esély` null = no distance chosen yet. Nothing to roll when the dodge is impossible or sure. */
function KitérésGomb({ esély: e, tiltó, vanKategória, onClick }: { esély: number | null; tiltó?: string; vanKategória: boolean; onClick: () => void }) {
  if (tiltó) return <button type="button" className="th-lk-kiteres-btn lehetetlen" disabled>Nem tudsz kitérni: {tiltó}</button>;
  if (e === null) return <button type="button" className="th-lk-kiteres-btn" disabled>{vanKategória ? 'Válassz távot' : 'Kitérés'}</button>;
  if (e <= 0) return <button type="button" className="th-lk-kiteres-btn lehetetlen" disabled>Lehetetlen</button>;
  if (e >= 1) return <button type="button" className="th-lk-kiteres-btn biztos" disabled>Biztos kitérés</button>;
  return (
    <button type="button" className="th-lk-kiteres-btn" onClick={onClick}>
      Kitérés <span className={`th-lk-kiteres-esely ${színOsztály(e)}`}>· {százalék(e)}</span>
    </button>
  );
}

function EredményPopup({ akrobatika, k10, célszám, onClose }: { akrobatika: number; k10: number; célszám: number; onClose: () => void }) {
  const siker = probaSiker(akrobatika, k10, célszám);
  return (
    <PopupOverlay onClose={onClose}>
      <div className="ke-dobas-popup">
        <div className="ke-dobas-header">Lövéskitérés</div>
        <div className="ke-dobas-result">
          {akrobatika + k10}<span className="th-lk-vs"> vs </span><span className="th-lk-celszam-num">{célszám}</span>
        </div>
        <div className="ke-dobas-detail">Akrobatika+Gyorsaság ({akrobatika}) + k10 ({k10})</div>
        <div className={siker ? 'th-lk-siker' : 'th-lk-sikertelen'}>
          {siker ? 'Siker - kitértél!' : 'Sikertelen - a lövész jöhet'}
        </div>
      </div>
    </PopupOverlay>
  );
}

/**
 * Önálló, védekező Lövéskitérés eszköz (md/073, kategóriák md/078). A karakter a
 * CÉLPONT: saját Akrobatikájával tér ki egy BEJÖVŐ lövés elől. Kategória-chip + távsáv-skála
 * (a célszámot csak a kategória és a táv-sáv dönti el); minden sáv mutatja a célszámot és az esélyt.
 */
export function TavharcLoveskiteres({ karakter, data }: Props) {
  const [kat, setKat] = useState<string | null>(null);
  const [sávIdx, setSávIdx] = useState<number | null>(null);
  const [k10, setK10] = useState<number | null>(null);

  const kategóriák = data.konstansok.lövéskitérés;
  const akrobatika = calcAkrobatikaÉrték(karakter, data);
  const sávok = kat === null ? [] : kategóriák[kat].sávok;
  const célszám = sávIdx === null ? null : sávok[sávIdx].célszám;

  const választKat = (kulcs: string) => { setKat(kulcs); setSávIdx(null); };

  return (
    <div className="th-picker th-lk-box">
      <div className="th-lk-fejlec">
        <span className="th-picker-label">Lövéskitérés</span>
        <span className="th-lk-akrobatika">Akrobatika + Gyorsaság: <strong>{akrobatika}</strong></span>
      </div>

      <div className="th-lk-chipek" role="group" aria-label="Bejövő fegyver">
        {Object.entries(kategóriák).map(([kulcs, { név, rövid }]) => (
          <button key={kulcs} type="button" title={név} aria-pressed={kat === kulcs}
            className={`th-lk-chip${kat === kulcs ? ' active' : ''}`} onClick={() => választKat(kulcs)}>
            {rövid}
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
                <strong>{esélyFelirat(e)}</strong>
              </button>
            );
          })}
        </div>
      )}

      <KitérésGomb tiltó={tiltók('mozgás', karakter.session, karakter, data)[0]?.forrás} esély={célszám === null ? null : esély(akrobatika, célszám)} vanKategória={kat !== null} onClick={() => setK10(lövéskitérésDobás())} />

      {k10 !== null && célszám !== null && <EredményPopup akrobatika={akrobatika} k10={k10} célszám={célszám} onClose={() => setK10(null)} />}
    </div>
  );
}
