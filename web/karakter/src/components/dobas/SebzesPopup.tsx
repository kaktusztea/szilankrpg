import { useState } from 'react';
import { kockaBontás, clampEHSzint } from '../../engine/dice';
import type { ExtraKontextus, KapcsoltExtrák } from '../../engine/extrak-info-calc';
import { SP_NINCS, type GameData, type Páncélosztály } from '../../engine/data-types';
import type { DobásHatás, DobásMegjegyzés, StatikusBónusz } from '../../engine/harc/combat-roll-info';
import { bónuszÖsszeg, netElőnySzint, sebzésElőnyK20ból } from '../../engine/harc/combat-roll-info';
import { sebzésDobás } from '../../engine/harc/dobasok';
import { páncélSpDelta } from '../../engine/harc/tamadas-allapot';
import { előjeles } from '../../engine/utils';
import { PopupOverlay } from '../PopupOverlay';
import { DobasFejlec, DobasGombok, EhBlokk } from './DobasReszek';
import { EllenfelPancelSav } from './EllenfelPancelSav';
import { ExtrakInfo } from './ExtrakInfo';
import { MegjegyzesLista, BontasNyil, k20Eredmény, type K20Eredmény } from './K20Reszek';
import { SpBonuszBtn } from './SpBonuszBtn';
import './dobas.css';

interface Props {
  data: GameData;
  /** Weapon SP from reactive engine */
  sp: number;
  /** Default Előny level (from TÉ/CÉ k20 roll: 16-19→1, 20→2, else 0) */
  defaultElőny: number;
  /** The actual TÉ/CÉ k20 roll value (for display) */
  téK20: number;
  /** The roll that hit (source label of its Előny) */
  dobásNév: 'Támadó dobás' | 'Célzó dobás';
  /** Az aktív fegyvermód sebzéstípusa. `másodlagos` → passzív info-label + a hívó már −1 E/H-t adott. */
  sebzéstípus?: 'elsődleges' | 'másodlagos';
  /** Az aktív fegyvermód sebzésjellege: a páncélmátrix kulcsa. Hiányában nincs „Ellenfél páncélja" választó. */
  jelleg?: string;
  /** Az aktív fegyver extráinak listája (`cél_páncél` SP-hatás kiértékeléséhez). */
  fegyverExtrák?: { id: string }[];
  /** Harci kontextus az „Extrák" gomb auto-státuszához (a választott páncélosztály itt egészül ki). */
  extraKontextus?: ExtraKontextus;
  /** Extrák switched by hand; the state is the caller's, so it lasts for the whole attack. */
  onExtraKapcsol?: (kapcsolt: KapcsoltExtrák) => void;
  /** Active Előny/Hátrány effects on Sebzésdobás (informational) */
  sebzésHatások: DobásHatás[];
  /** Active static SP bonuses from taktikák (informational) */
  spBónuszok: StatikusBónusz[];
  /** Taktika notes relevant to sebzés (e.g. "Sebzés: 0") */
  megjegyzések: DobásMegjegyzés[];
  /** Fegyver Átütés értéke (informatív kijelzés, ha > 0) */
  átütés?: number;
  /** `találat`: true only if the damage step was actually resolved (rolled, or a non-damaging weapon) - closing before the roll is not a recorded hit. */
  onClose: (spEredmény?: number, találat?: boolean) => void;
  /** Sebzésdobást tiltó források (pl. Érintő taktika): nem üres → „Nem sebez" (mint a nem sebző fegyver), a VÉ csökkentés marad. */
  nemSebez?: string[];
  /** ESC sebzésdobás ELŐTT: csak ez a popup zárul (vissza a hívó dobáshoz). Eredmény után (és nélküle) az ESC = onClose. */
  onEscape?: () => void;
}

/** md/064_02_07: any hit (melee and ranged) lowers the target's VÉ by this much. */
const VeCsokkenesSor = ({ data }: { data: GameData }) =>
  <div className="sebzes-ve-talalat">−{data.konstansok.vé_csökkenés_találatnál} VÉ csökkentés</div>;

/**
 * A hit that rolls no damage: the weapon has no SP (SP_NINCS, -99: Bola, Dobóháló, Lasszó, Fúvócső) or a source
 * forbids the roll (e.g. Érintő taktika). The VÉ csökkentés stays.
 */
function NemSebezPopup({ data, sp, megjegyzések, onClose, onEscape }: Pick<Props, 'data' | 'sp' | 'megjegyzések' | 'onClose' | 'onEscape'>) {
  const sebzésNélküliFegyver = sp === SP_NINCS;
  return (
    <PopupOverlay onClose={() => onClose(undefined, true)} onEscape={onEscape}>
      <div className="tamado-dobas-popup">
        <div className="ke-dobas-header">Sebzés</div>
        <div className="sebzes-nincs">{sebzésNélküliFegyver ? 'Ez a fegyver nem sebez' : 'Nem sebez'}</div>
        {!sebzésNélküliFegyver && <MegjegyzesLista lista={megjegyzések} />}
        <VeCsokkenesSor data={data} />
      </div>
    </PopupOverlay>
  );
}

/** Formula subtitle: damage type · Átütés · the static bonus already contained in the number. */
function képletAlcím(jelleg: string | undefined, átütés: number, bónusz: number): string {
  const részek: string[] = [];
  if (jelleg) részek.push(jelleg);
  if (átütés > 0) részek.push(`Átütés ${átütés}`);
  if (bónusz !== 0) részek.push(`benne bónusz ${előjeles(bónusz)}`);
  return részek.join(' · ');
}

/**
 * E/H sources for the list under the stepper: the attack roll's k20 bonus, the secondary damage type
 * (both already part of defaultElőny, set by the caller) and the active Sebzés effects.
 */
function ehForrások({ data: { konstansok }, téK20, dobásNév, sebzéstípus, sebzésHatások }: Props): DobásHatás[] {
  const források: DobásHatás[] = [];
  const k20Előny = sebzésElőnyK20ból(téK20, konstansok);
  if (k20Előny > 0) források.push({ forrás: `${dobásNév} (${téK20})`, cél: 'sebzésdobás', operátor: 'előny', érték: k20Előny });
  if (sebzéstípus === 'másodlagos') {
    források.push({ forrás: 'Másodlagos sebzéstípus', cél: 'sebzésdobás', operátor: 'hátrány', érték: -konstansok.harc_feloldás.másodlagos_sebzés_eh });
  }
  return [...források, ...sebzésHatások];
}

/** Sebzés popup of a hit: the damage roll, or the "does not hurt" note. */
export function SebzesPopup(props: Props) {
  if (props.sp === SP_NINCS || (props.nemSebez ?? []).length > 0) return <NemSebezPopup {...props} />;
  return <SebzesDobas {...props} />;
}

/** Sebzés roll: Előny/Hátrány + SP bónusz + ellenfél páncél + k20, then the result. */
function SebzesDobas(props: Props) {
  const { data, sp, defaultElőny, jelleg, fegyverExtrák, extraKontextus, onExtraKapcsol, sebzésHatások, spBónuszok, megjegyzések, átütés = 0, onClose, onEscape } = props;
  const páncélMátrix = jelleg ? data.sebzésjellegPáncélMátrix : undefined;
  // A másodlagos sebzéstípus −1 E/H-ját a hívó (TamadoDobasPopup) már beépítette a defaultElőny-be.
  const alapSzint = clampEHSzint(defaultElőny + netElőnySzint(sebzésHatások));
  const [szint, setSzint] = useState(alapSzint);
  const [bónusz, setBónusz] = useState(0);
  const [páncél, setPáncél] = useState<Páncélosztály | null>(null);
  const [eredmény, setEredmény] = useState<K20Eredmény | null>(null);
  const [bontásNyitva, setBontásNyitva] = useState(false); // k20 + SP breakdown under the result, collapsed by default

  // Ellenfél-páncéltól függő SP-delta: (1) sebzésjelleg×páncél mátrix + (2) az aktív SP-célú extrák
  // (§42.3 additív rész); a kontextus a választott páncéllal kiegészítve (cél_páncél feltételes extrák).
  // Shared with the headless sim: engine/harc/tamadas-allapot.ts.
  const { kontextus, mátrixDelta, extrák, delta: páncélDelta } = páncélSpDelta(páncélMátrix, jelleg, páncél, fegyverExtrák, data.fegyverExtrák, extraKontextus);
  const effektívSp = sp + páncélDelta;
  // A páncélválasztó kötelező (STUDY 3g): amíg jelen van a mátrix, de nincs választva
  // páncélosztály, a dobás blokkolva (rossz SP-eredményt adna a mátrix-lookup nélkül).
  const páncélKell = !!páncélMátrix && páncél === null;
  // The extrák stand in the Bónusz list, the armour bar shows only the sebzésjelleg × páncél change.
  const autoBónuszok = [...spBónuszok, ...extrák];
  const alcím = képletAlcím(jelleg, átütés, bónuszÖsszeg(autoBónuszok) + bónusz);

  return (
    <PopupOverlay onClose={() => onClose(eredmény?.eredmény, eredmény != null)} onEscape={eredmény ? undefined : onEscape}>
      <div className="tamado-dobas-popup sebzes-popup-fix">
        <DobasFejlec cím="Sebzés" onReset={eredmény ? () => setEredmény(null) : undefined}>
          {!eredmény && kontextus && (
            <ExtrakInfo fegyverExtrák={fegyverExtrák} extraDefs={data.fegyverExtrák} kontextus={kontextus} onKapcsol={onExtraKapcsol} cél="SP" ikon />
          )}
        </DobasFejlec>

        {!eredmény ? (
          <>
            <MegjegyzesLista lista={megjegyzések} />

            {/* Formula: SP (+ all static bonuses) + k20; under it what the number already contains */}
            <div>
              <div className="dobas-keplet">
                {effektívSp + bónusz}<span className="dobas-keplet-op"> + </span>k20
              </div>
              {alcím && <div className="dobas-keplet-al">{alcím}</div>}
            </div>

            {páncélMátrix && <EllenfelPancelSav mátrix={páncélMátrix} páncél={páncél} delta={mátrixDelta} onSelect={setPáncél} />}

            {/* E/H: no outer frame, a small label like the páncél bar (two wide blocks built the same way);
                fixed full popup width, does not follow the label / source text width */}
            <EhBlokk className="elony-blokk-nyitott" felirat="Előny / Hátrány"
              hatások={ehForrások(props)} szint={szint} alapSzint={alapSzint} setSzint={setSzint} />

            <SpBonuszBtn bónusz={bónusz} spBónuszok={autoBónuszok} onSelect={v => setBónusz(v === bónusz ? 0 : v)} />

            <DobasGombok gombClassName="tamado-sebzes-btn dobas-btn-ikon sebzes-dobas-btn" dob={() => sebzésDobás(szint)}
              onDobás={dobás => setEredmény(k20Eredmény(effektívSp, bónusz, dobás))}
              szint={szint} alap={effektívSp + bónusz} alapLabel="SP" disabled={páncélKell} />
          </>
        ) : (
          <>
            <div className="ke-dobas-result">{eredmény.eredmény}<span className="sebzes-eredmeny-egyseg"> SP</span>
              <BontasNyil nyitva={bontásNyitva} onVált={() => setBontásNyitva(v => !v)} label="Sebzés bontása" />
            </div>
            {bontásNyitva && <div className="ke-dobas-detail">
              k20{kockaBontás(eredmény.dobás)} + SP ({eredmény.alap}){eredmény.bónusz !== 0 && ` ${előjeles(eredmény.bónusz)}`}
            </div>}
            {átütés > 0 && <div className="sebzes-atutes-result">Átütés: {átütés}</div>}
            <VeCsokkenesSor data={data} />
          </>
        )}
      </div>
    </PopupOverlay>
  );
}
