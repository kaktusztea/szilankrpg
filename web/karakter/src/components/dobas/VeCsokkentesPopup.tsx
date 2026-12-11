import { useState } from 'react';
import { PopupOverlay } from '../PopupOverlay';
import { calcVéCsökkentés, type Fegyverviszony, type VéCsökkentésEredmény, type TaktikaVéCsökkentésEredmény } from '../../engine/harc/ve-csokkentes-calc';
import type { FegyverExtraDef } from '../../engine/data-types';
import type { ExtraKontextus } from '../../engine/extrak-info-calc';
import { hiányzóInfósExtrák } from '../../engine/extrak-effekt';
import './dobas.css';

interface Props {
  /** A Támadó dobás k20 eredménye (a sikertelen támadás VÉ csökkentésének kockatagja). Fárasztás-ágnál irreleváns. */
  k20: number;
  /** `konstansok.yaml` → `vé_csökkentés_alap`. */
  alapTáblázat: Record<Fegyverviszony, number>;
  /** Az aktív fegyver extrái - a VÉ-t érintő, ellenfél-infó nélküli extrák warning-jához. */
  fegyverExtrák?: { id: string }[];
  /** Az összes fegyver-extra definíció (id → def). */
  extraDefs?: Record<string, FegyverExtraDef>;
  /** Harci kontextus (a VÉ-warning feltétel-kiértékeléséhez). */
  extraKontextus?: ExtraKontextus;
  /** Taktika-eredetű szorzó a Fegyverviszony-alapú VÉ csökkentésre (pl. Roham/Öngyilkos roham: 2). */
  véCsökkentésSzorzó?: number;
  /** A szorzót adó taktika(k) neve (pl. "Roham") - a bontásban a szorzó mellett jelenik meg. */
  véCsökkentésSzorzóForrás?: string;
  /** Harci helyzet-eredetű flat bővítések (pl. Meglepetés +2) - (bázis + k20P + flat) × szorzó. */
  helyzetVéCsökkentés?: { forrás: string; érték: number }[];
  /**
   * Ha megvan (pl. Fárasztás taktika aktív, md/065_02): nincs Fegyverviszony-választó/k20P,
   * az eredmény azonnal, bontással jelenik meg (taktika override+flat + fortély flat bővítések).
   */
  taktikaVéCsökkentés?: TaktikaVéCsökkentésEredmény;
  /** The session's Fegyverviszony (Harc fül / Harci helyzet választó): highlighted, any of the three can be picked. */
  kijelölt?: Fegyverviszony;
  /** A `taktikaVéCsökkentés` esetén megjelenítendő cím (pl. "Fárasztás taktika"). */
  taktikaCím?: string;
  /** Eredmény átadása a hívónak (pl. `session.vé_csökkenés` növelése + TÉ history), vagy `null` ha bezárás nélkül. */
  onClose: (eredmény: VéCsökkentésEredmény | null) => void;
}

// Key order = button order (Fegyverelőny first).
const FEGYVERVISZONY_LABEL: Record<Fegyverviszony, string> = {
  fegyverelőny: 'Fegyverelőny',
  fegyverazonosság: 'Fegyverazonosság',
  fegyverhátrány: 'Fegyverhátrány',
};

/**
 * VÉ csökkentés popup: Fegyverviszony választó (3 gomb) → eredmény megjelenítése
 * (bázis + k20P bontással), harcszimulacio.spec.md §5.3. A választás UTÁN a felhasználó
 * látja a bontást, a bezárás (mellékatt/Escape) commitolja az eredményt a hívónál
 * (session.vé_csökkenés + TÉ history) - nincs újradobás, mert a k20P a már eldobott
 * Támadó dobásból jön.
 *
 * `taktikaVéCsökkentés` esetén (pl. Fárasztás, md/065_02): nincs Fegyverviszony-választó/k20P,
 * az eredmény AZONNAL látható, a Fegyverviszony-mezők dummy értékkel töltve (a hívó csak a
 * `.végső`-t használja, l. HarcScreen.tsx `changeVé`).
 */
export function VeCsokkentesPopup({
  k20, alapTáblázat, fegyverExtrák, extraDefs, extraKontextus, véCsökkentésSzorzó, véCsökkentésSzorzóForrás, helyzetVéCsökkentés = [], taktikaVéCsökkentés, taktikaCím, kijelölt, onClose,
}: Props) {
  const [eredmény, setEredmény] = useState<VéCsökkentésEredmény | null>(null);

  function handleVálasztás(fv: Fegyverviszony) {
    const flat = helyzetVéCsökkentés.reduce((s, h) => s + h.érték, 0);
    setEredmény(calcVéCsökkentés(fv, k20, alapTáblázat, véCsökkentésSzorzó ?? 1, flat));
  }

  // VÉ-t érintő, ellenfél-infó nélküli extrák (pl. Béltépő „Pocsék védekező" páncélos ellen): nem
  // számoljuk (hiányos korreláció - a VÉ-csökkentésnél nincs ellenfél-páncél infó), csak WARNING.
  const véWarningok = extraKontextus
    ? hiányzóInfósExtrák(fegyverExtrák, extraDefs, extraKontextus, 'VÉ')
    : [];

  if (taktikaVéCsökkentés) {
    const t = taktikaVéCsökkentés;
    return (
      <PopupOverlay onClose={() => onClose({ fegyverviszony: 'fegyverazonosság', bázis: t.taktikaBázis, k20: 0, k20p: 0, szorzó: 1, flat: 0, végső: t.végső })}>
        <div className="tamado-dobas-popup ve-csokkentes-popup">
          <div className="ke-dobas-header">{taktikaCím ?? 'VÉ csökkentés'}</div>
          <div className="ke-dobas-result">{t.végső}</div>
          <div className="ke-dobas-detail">
            {taktikaCím ?? 'Taktika'} ({t.taktikaBázis})
            {[...t.fortélyBővítések, ...t.helyzetBővítések].map((f, i) => <span key={i}>{' + '}{f.forrás} (+{f.érték})</span>)}
          </div>
        </div>
      </PopupOverlay>
    );
  }

  return (
    <PopupOverlay onClose={() => onClose(eredmény)}>
      <div className="tamado-dobas-popup ve-csokkentes-popup">
        <div className="ke-dobas-header">VÉ csökkentés</div>

        {véWarningok.length > 0 && (
          <div className="ve-csokkentes-warning">
            ⚠ Ellenfél-páncéltól függő VÉ-extra: {véWarningok.join(', ')} - ellenőrizd az „Extrák" ablakban.
          </div>
        )}

        {!eredmény ? (
          <>
            {véCsökkentésSzorzó && véCsökkentésSzorzó !== 1 && (
              <div className="ve-csokkentes-szorzo-info">
                × {véCsökkentésSzorzó} VÉ csökkentés{véCsökkentésSzorzóForrás ? ` (${véCsökkentésSzorzóForrás})` : ''}
              </div>
            )}
            <div className="ve-csokkentes-btn-row">
              {(Object.keys(FEGYVERVISZONY_LABEL) as Fegyverviszony[]).map(fv => (
                <button key={fv} className={`ve-csokkentes-fv-btn${fv === kijelölt ? ' kijelolt' : ''}`} aria-pressed={fv === kijelölt} onClick={() => handleVálasztás(fv)}>
                  {FEGYVERVISZONY_LABEL[fv]}
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="ke-dobas-result">{eredmény.végső}</div>
            <div className="ke-dobas-detail ve-csokkentes-detail-col">
              <span>{FEGYVERVISZONY_LABEL[eredmény.fegyverviszony]} ({eredmény.bázis})</span>
              <span>+ k20P ({eredmény.k20} → {eredmény.k20p})</span>
              {helyzetVéCsökkentés.map((h, i) => <span key={i}>+ {h.forrás} ({h.érték > 0 ? '+' : ''}{h.érték})</span>)}
              {eredmény.szorzó !== 1 && (
                <span>× {eredmény.szorzó}{véCsökkentésSzorzóForrás ? ` (${véCsökkentésSzorzóForrás})` : ''}</span>
              )}
            </div>
          </>
        )}
      </div>
    </PopupOverlay>
  );
}
