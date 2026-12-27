import type { GameData } from '../../engine/data-loader';
import { SP_NINCS, type TavharcSzorzok } from '../../engine/data-types';
import type { AktívTávfegyverÉrtékek } from '../../engine/tavharc/tavfegyver-ertekek';
import type { SzorzóState } from '../../engine/tavharc/tavharc-calc';
import type { Karakter } from '../../engine/types';
import { előjeles } from '../../engine/utils';
import { SzorzóPicker } from './SzorzoPicker';
import { TavharcLoveskiteres } from './TavharcLoveskiteres';

/** The VÉ multiplier tables in display order. */
const SZORZÓ_TÁBLÁK: { mező: keyof SzorzóState; tábla: keyof TavharcSzorzok; címke: string }[] = [
  { mező: 'célMozgásId', tábla: 'célpont_mozgás', címke: 'Cél mozgása' },
  { mező: 'lövészMozgásId', tábla: 'lövész_mozgás', címke: 'Lövész mozgás' },
  { mező: 'méretId', tábla: 'célpont_méret', címke: 'Méret' },
  { mező: 'észlelhetőségId', tábla: 'észlelhetőség', címke: 'Észlelhetőség' },
  { mező: 'szélId', tábla: 'szél', címke: 'Szél ereje' },
];

/** How likely a hit is with CÉ + k20: sure / possible / impossible. */
function véSzín(cé: number, vé: number): string {
  if (vé <= cé + 1) return 'th-ve-ok';
  return vé <= cé + 20 ? 'th-ve-warn' : 'th-ve-bad';
}

interface Props {
  értékek: AktívTávfegyverÉrtékek;
  vé: number;
  szorzóÖsszeg: number;
  távolság: number;
  szorzóState: SzorzóState;
  onSzorzóChange: (mező: keyof SzorzóState, id: number) => void;
  onTávolságPopup: () => void;
  onCéDobás: () => void;
  /** >0: flash the CÉ-SP-VÉ box (ProbaHub CÉ chip); a new value restarts the animation. */
  céFlash: number;
  karakter: Karakter;
  data: GameData;
}

export function TavharcKalkulator({ értékek, vé, szorzóÖsszeg, távolság, szorzóState, onSzorzóChange, onTávolságPopup, onCéDobás, céFlash, karakter, data }: Props) {
  const { cé, cella, támadás, távSP: { sp } } = értékek;
  return (
    <>
      <div className="th-main-row">
        <div key={céFlash} className={`th-value-main th-ce-ve-box th-ce-ve-clickable${céFlash ? ' th-ce-ve-flash' : ''}`} onClick={onCéDobás}>
          <span>CÉ: {cé}  ({támadás})</span>
          <span>SP: {sp === SP_NINCS ? '-' : előjeles(sp)}</span>
          <span className={véSzín(cé, vé)}>VÉ: {vé}</span>
        </div>
        <span className="th-value-main th-szc-box">Szorzó × Cella<br /><span className="th-szc-value">{szorzóÖsszeg} × {cella}</span></span>
        <button type="button" className="th-value-main th-tav-btn" onClick={onTávolságPopup}>Táv:<br /><span className="th-tav-value">{távolság}m</span></button>
      </div>

      <div className="th-szorzo-grid">
        {SZORZÓ_TÁBLÁK.map(({ mező, tábla, címke }) => (
          <SzorzóPicker key={mező} label={címke} list={data.tavharcSzorzok[tábla]} activeId={szorzóState[mező]} onSelect={id => onSzorzóChange(mező, id)} />
        ))}
        <TavharcLoveskiteres karakter={karakter} data={data} />
      </div>
    </>
  );
}
