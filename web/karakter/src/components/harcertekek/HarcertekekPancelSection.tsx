import type { Karakter, PancelPeldany } from '../../engine/types';
import type { GameData } from '../../engine/data-loader';
import type { HintType } from '../../hooks/useHint';
import { calcPancelValues } from '../../engine/harc/pancel-calc';
import { helyBeállítva } from '../../engine/felszereles';
import { árFormátum } from '../formatters';
import { useState } from 'react';
import { Ikon } from '../common/Ikon';
import { ListaPicker } from '../picker/ListaPicker';
import { FokPottyok } from '../common/FokPottyok';
import { MAX_FORTÉLY_FOK } from '../../ui-constants';
import { előjelSzerint } from '../../engine/utils';
import type { PáncélMező } from './hooks';

interface Props {
  data: GameData;
  karakter: Karakter;
  módosít: (változás: (k: Karakter) => Karakter) => void;
  merevvertFok: number;
  /** Opens a field's popup; `vissza`: reopens the edit menu when it closes. */
  onPopup: (mező: PáncélMező, vissza?: () => void) => void;
  showHint: (msg: string, type?: HintType, duration?: number) => void;
}

const MGT_BONTÁS_MS = 3000;

/** "MGT: 3 = 5(páncél) - 2 (Erő bónusz)" */
function mgtBontás(mgt: number, erő: number): string {
  const erőTag = előjelSzerint(erő, ` - ${erő} (Erő bónusz)`, ` + ${-erő} (Erő büntetés)`);
  return `MGT: ${mgt} = ${mgt + erő}(páncél)${erőTag}`;
}

/** Subtitle: metal (metal armour only) · craftsmanship · fit · Idea; a fit with an MGT penalty is highlighted like Rongálódás. */
function Alcím({ páncél, fémalapanyag, konstansok }: { páncél: PancelPeldany; fémalapanyag: string | null; konstansok: GameData['konstansok'] }) {
  const illeszkedés = konstansok.páncél_méret_illeszkedés.find(m => m.fokozat === páncél.méret_illeszkedés);
  const rosszMéret = (illeszkedés?.mgt ?? 0) > 0;
  return (
    <div className="he-fegyver-alcim">
      {fémalapanyag && `${fémalapanyag} · `}
      {páncél.kidolgozottság} · {rosszMéret ? <span className="he-stat-figyel">{páncél.méret_illeszkedés}</span> : páncél.méret_illeszkedés} · Idea {páncél.idea}
    </div>
  );
}

/** SFÉ / MGT, then Végtag, Sisak (tappable toggle, green = yes) and price; Rongálódás on its own line, only when damaged. */
function Statok({ karakter: { páncél, tulajdonságok }, értékek, onPopup, onSisak, showHint }: {
  karakter: Karakter; értékek: ReturnType<typeof calcPancelValues>; onSisak: () => void;
} & Pick<Props, 'onPopup' | 'showHint'>) {
  const { sfé_fizikai, sfé_energia, mgt, ár } = értékek;
  const elválasztó = <span className="he-stat-sep"> · </span>;
  return (
    <div className="he-stat-sor">
      <div className="he-stat-fo">
        SFÉ <b>{sfé_fizikai}F</b><span className="he-stat-sep"> / </span><b>{sfé_energia}E</b>
        {elválasztó}
        <button type="button" className="he-stat-bontas" onClick={() => showHint(mgtBontás(mgt, tulajdonságok.erő), 'info', MGT_BONTÁS_MS)}>MGT</button> <b>{mgt}</b>
      </div>
      <div>
        <button type="button" className="he-stat-gomb" onClick={() => onPopup('végtagvédettség')}>Végtag <b>{páncél.végtagvédettség}</b></button>
        {elválasztó}
        <button type="button" className={`he-stat-sisak${páncél.sisak ? ' on' : ''}`} aria-pressed={páncél.sisak}
          title={páncél.sisak ? 'Sisak: igen' : 'Sisak: nem'} aria-label="Sisak" onClick={onSisak}><Ikon név="sisak" /></button>
        {elválasztó}Ár <b>{árFormátum(ár)}x</b>
      </div>
      {páncél.rongálódás > 0 && (
        <div><button type="button" className="he-stat-bontas he-stat-figyel" onClick={() => onPopup('rongálódás')}>Rongálódás <b>{páncél.rongálódás}</b></button></div>
      )}
    </div>
  );
}

/** Compact card like the weapon cards: title + Merevvért dots, subtitle, worn toggle + edit menu, 2-line stats. */
function PáncélKártya({ data, karakter: k, módosít, merevvertFok, onPopup, showHint }: Props) {
  const { konstansok } = data;
  const { páncél } = k;
  const [szerkNyitva, setSzerkNyitva] = useState(false);

  const struktúra = konstansok.páncél_struktúrák.find(s => s.struktúra === páncél.alap);
  const fémalapanyag = struktúra?.fém ? páncél.fémalapanyag || konstansok.páncél_fémalapanyagok[0].anyag : null;
  const ideaSzerkeszthető = !!struktúra?.idea_plusz_minusz;
  // "Páncél viselve": the same session flag as the Harc fül toggle, so they stay in sync; putting it on also takes it out of an outer container
  const viselve = k.session.aktív_páncél;
  const sisakVált = () => módosít(prev => ({ ...prev, páncél: { ...prev.páncél, sisak: !prev.páncél.sisak } }));

  const mezők = [
    { érték: 'struktúra', név: 'Struktúra', infó: páncél.alap },
    ...(fémalapanyag ? [{ érték: 'fémalapanyag', név: 'Fémalapanyag', infó: fémalapanyag }] : []),
    { érték: 'kidolgozottság', név: 'Kidolgozottság', infó: páncél.kidolgozottság },
    { érték: 'méret', név: 'Méret', infó: páncél.méret_illeszkedés },
    { érték: 'idea', név: 'Idea', infó: String(páncél.idea), disabled: !ideaSzerkeszthető, megjegyzés: ideaSzerkeszthető ? undefined : 'ennél a struktúránál nem állítható' },
    { érték: 'végtagvédettség', név: 'Végtagvédettség', infó: String(páncél.végtagvédettség) },
    { érték: 'sisak', név: 'Sisak', infó: páncél.sisak ? 'igen' : 'nem', marad: true },
    { érték: 'rongálódás', név: 'Rongálódás', infó: String(páncél.rongálódás) },
  ];
  function mezőVálasztás(mező: string) {
    if (mező === 'sisak') sisakVált();   // plain toggle, no popup
    else onPopup(mező as PáncélMező, () => setSzerkNyitva(true));
  }

  return (
    <div className={`he-fegyver-card${viselve ? '' : ' he-fegyver-card-ki'}`}>
      <div className="he-fegyver-header">
        <div className="he-fegyver-cim">
          <div className="he-fegyver-nev">
            {páncél.alap}
            {/* Merevvértviselet only eases a rigid armour's TÉ penalty */}
            {struktúra?.merev && <FokPottyok név="Merevvért fok" fok={merevvertFok} max={MAX_FORTÉLY_FOK} onClick={() => onPopup('merevvért')} />}
          </div>
          <Alcím páncél={páncél} fémalapanyag={fémalapanyag} konstansok={konstansok} />
        </div>
        <div className="he-fegyver-ikonok">
          <button type="button" className={`he-ikon-btn he-felsz-btn${viselve ? ' on' : ''}`} aria-pressed={viselve}
            title={viselve ? 'Páncél viselve: igen' : 'Páncél viselve: nem'} aria-label="Páncél viselve"
            onClick={() => módosít(prev => helyBeállítva(prev, 'páncél', viselve ? 'nincs' : undefined))}><Ikon név="viselve" /></button>
          <button type="button" className="he-ikon-btn" title="Szerkesztés" aria-label="Szerkesztés" onClick={() => setSzerkNyitva(true)}><Ikon név="szerkeszt" /></button>
        </div>
      </div>
      <Statok karakter={k} értékek={calcPancelValues(k, data)} onPopup={onPopup} onSisak={sisakVált} showHint={showHint} />
      {szerkNyitva && <ListaPicker title={páncél.alap} opciók={mezők} onVálaszt={mezőVálasztás} onClose={() => setSzerkNyitva(false)} />}
    </div>
  );
}

export function PancelSection(props: Props) {
  const vanPáncél = !!props.karakter.páncél.alap;
  return (
    <section className="he-section">
      <h3 className="he-section-cim">
        Páncél
        {!vanPáncél && (
          <span className="csoport-uj">
            <button type="button" className="csoport-uj-btn" title="Páncél választása" aria-label="Páncél választása" onClick={() => props.onPopup('struktúra')}><Ikon név="új" /></button>
          </span>
        )}
      </h3>
      {/* The edit menu's state lives in the card: with the armour taken off the menu does not come back for the next one */}
      {vanPáncél
        ? <PáncélKártya {...props} />
        : <div className="he-fegyver-card"><div className="he-fegyver-header"><div className="he-fegyver-cim"><div className="he-fegyver-nev he-nincs">Nincs páncél</div></div></div></div>}
    </section>
  );
}
