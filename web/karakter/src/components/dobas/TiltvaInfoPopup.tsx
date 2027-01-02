import { PopupOverlay } from '../PopupOverlay';
import { tiltók, type DobásMegjegyzés } from '../../engine/harc/combat-roll-info';
import type { GameData } from '../../engine/data-loader';
import type { Karakter, Session } from '../../engine/types';

interface Props {
  cím: string;
  szöveg: string;
  /** A tiltó források feliratai (pl. „Bénultság (1): Harcképtelenség"), a szöveg alatt. */
  források?: string[];
  /** „Felülbírál" gomb: a KM mégis engedi - a hívó a tiltott dobást nyitja meg. Nélküle nincs gomb. */
  onFelülbírál?: () => void;
  onClose: () => void;
}

/**
 * A Harcképtelenség (md/081) szövege az info popupban (Harc fül TÉ / aktív Manőver, Távharc CÉ dobás). Az általános
 * mondatok nem mondhatnak ellent egy másik aktív státusznak: mozgást tiltó státusz / harci helyzet („Mozgás - képtelen / lecövekelt") mellett nincs „tudsz mozogni",
 * a KÉ dobást tiltó státusz (pl. Zavar (3), Eszmélet (3)) mellett a KÉ automatikus kudarc.
 */
export function harcképtelenSzöveg(session: Session, karakter: Karakter, data: GameData): string {
  const tilt = (cél: string) => tiltók(cél, session, karakter, data).length > 0;
  return [
    tilt('mozgás') ? 'Helyet változtatni és harcolni sem tudsz.' : 'Tudsz mozogni, menni, de harcolni nem.',
    'Ellened minden támadás automatikus Sebzés.',
    tilt('ké_dobás') ? 'KÉ dobás: automatikus kudarc.' : 'KÉ dobás engedélyezett.',
  ].join(' ');
}

/** Szöveg mondatokra bontása (". " határon), a záró pont normalizálásával minden mondat végén. */
export function mondatokraTörve(szöveg: string): string[] {
  return szöveg.split('. ').map(s => s.trim()).filter(Boolean).map(s => s.endsWith('.') ? s : `${s}.`);
}

/** What bans the roll (`tiltók`), as the text of the info popup: "Forrás: ok." per ban. */
export const tiltásSzöveg = (lista: DobásMegjegyzés[]): string => lista.flatMap(t => mondatokraTörve(`${t.forrás}: ${t.szöveg}`)).join(' ');

/**
 * Info popup: ha egy taktika / harci helyzet (pl. Teljes Védekezés, md/065_02; Leszorítva - harcol karddal) letiltja a Támadó / Célzó dobást,
 * a dobás-popup helyett ez nyílik a tiltó forrásokkal (`tiltásSzöveg`), mondatonként sortörve. Ugyanez a Harcképtelen tiltásnál (státusz `letilt harci_képesség`), a források listájával.
 * Mellékatt/Escape bezár; a „Felülbírál" gomb (ha van `onFelülbírál`) mégis a dobáshoz enged.
 */
export function TiltvaInfoPopup({ cím, szöveg, források = [], onFelülbírál, onClose }: Props) {
  const mondatok = mondatokraTörve(szöveg);
  return (
    <PopupOverlay onClose={onClose}>
      <div className="tamado-dobas-popup">
        <div className="ke-dobas-header">{cím}</div>
        <div className="ke-dobas-detail">
          {mondatok.map((m, i) => <div key={i}>{m}</div>)}
        </div>
        {források.length > 0 && (
          <div className="dobas-info-list dobas-notes">
            {források.map(f => <div key={f} className="dobas-info-item"><span className="dobas-info-source">{f}</span></div>)}
          </div>
        )}
        {onFelülbírál && (
          <div className="dobas-btn-row">
            <button type="button" className="tamado-dobas-btn tiltva-felulbiral-btn" onClick={onFelülbírál}>Felülbírál</button>
          </div>
        )}
      </div>
    </PopupOverlay>
  );
}
