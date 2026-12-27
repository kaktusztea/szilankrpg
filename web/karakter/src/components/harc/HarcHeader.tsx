import type { harcFejlécÉrtékek } from '../../engine/harc/harc-fejlec-calc';
import { clamp } from '../../engine/utils';
import { Ikon } from '../common/Ikon';
import type { SessionProps } from '../session-props';
import { ManoverErtekek } from './ManoverErtekek';
import { TeHistory } from './TeHistory';
import './HarcHeader.css';

interface Props extends SessionProps {
  fejléc: ReturnType<typeof harcFejlécÉrtékek>;
  /** delta: nyers, nem szorzott csökkenés/(negatív) visszanyerés mennyisége. */
  onVéChange: (delta: number) => void;
  onVéLabelTap: () => void;
  onKéClick: () => void;
  onTéClick: () => void;
  onSféClick: () => void;
  onManőverClick: () => void;
  /** Harcképtelen (md/081): a VÉ box ⚠ jelzése - ellened minden támadás automatikus Sebzés. */
  harcképtelen?: boolean;
  gameMode?: boolean;
}

/** Dupla villanás a Szerk/Játék gombon - jelzi hogy csak Játék módban elérhető */
function flashModeToggle() {
  const btn = document.querySelector<HTMLElement>('.mode-toggle');
  if (!btn) return;
  btn.classList.remove('mode-toggle-hint');
  // Force reflow to restart animation
  void btn.offsetWidth;
  btn.classList.add('mode-toggle-hint');
}

function SfeBox({ fizikai, energia, lefedettség, onClick }: { fizikai: number; energia: number; lefedettség: number; onClick: () => void }) {
  return (
    <div className="sfe-box" onClick={onClick}>
      <span className="label">SFÉ</span>
      <div className="sfe-values">
        <span className="sfe-ertek" title="Fizikai SFÉ" aria-label={`Fizikai SFÉ: ${fizikai}`}>
          <Ikon név="pajzs" className="sfe-ikon" /><strong>{fizikai}</strong>
        </span>
        <span className="sfe-ertek" title="Energia SFÉ" aria-label={`Energia SFÉ: ${energia}`}>
          <Ikon név="energia" className="sfe-ikon sfe-ikon-energia" /><strong>{energia}</strong>
        </span>
      </div>
      {/* Armor coverage: bar + % */}
      <div className="sfe-lefedettseg" aria-label={`Páncél lefedettség: ${lefedettség}%`}>
        <div className="sfe-sav"><div className="sfe-sav-fill" style={{ '--lefedettség': `${clamp(Number(lefedettség) || 0, 0, 100)}%` }} /></div>
        <span className="harc-monospace">{lefedettség}%</span>
      </div>
    </div>
  );
}

function VeBox({ aktívVÉ, csökkenés, maxCsökkenés, gombok, harcképtelen, gameMode, onVéChange, onVéLabelTap }: {
  aktívVÉ: number | null; csökkenés: number; maxCsökkenés: number; gombok: number[];
} & Pick<Props, 'harcképtelen' | 'gameMode' | 'onVéChange' | 'onVéLabelTap'>) {
  const onHistory = gameMode ? onVéLabelTap : undefined;
  return (
    <div className={`ve-csokk-box${gameMode ? '' : ' ve-csokk-box-disabled'}`} onClick={gameMode ? undefined : flashModeToggle}>
      <span className="label" onClick={onHistory}>VÉ</span>
      <div className="ve-value-row" onClick={onHistory}>
        <span className="value">{aktívVÉ ?? '-'}</span>
        {/* Reduction badge: the tap bubbles to the row → VÉ history popup (reset lives there) */}
        {csökkenés > 0 && (
          <button type="button" className="ve-csokk-badge" aria-label={`VÉ csökkenés (${csökkenés}) - történet`}>-{csökkenés}</button>
        )}
      </div>
      {harcképtelen && (
        <div className="ve-harckeptelen" title="Harcképtelen: ellened minden támadás automatikus Sebzés">⚠ ellened auto Sebzés</div>
      )}
      <div className="ve-btns">
        {gombok.map(n => (
          <button type="button" key={n} disabled={!gameMode || csökkenés >= maxCsökkenés} onClick={() => onVéChange(n)}>-{n}</button>
        ))}
        <button type="button" disabled={!gameMode || csökkenés === 0} onClick={() => onVéChange(-1)}>+1</button>
      </div>
    </div>
  );
}

/** Mobile: KÉ + TÉ, SFÉ + VÉ, Manőver + MA/MP rows; desktop: the four boxes in one row, then the Manőver row. */
export function HarcHeader({
  fejléc: { hc, aktívTÉ, aktívVÉ }, data, karakter, session, setSession, pushUndo,
  onVéChange, onVéLabelTap, onKéClick, onTéClick, onSféClick, onManőverClick, harcképtelen, gameMode,
}: Props) {
  const { konstansok } = data;
  /** The boxes work in Játék mode only; elsewhere a tap points at the mode switch. */
  const játékban = (onClick: () => void) => (gameMode ? onClick : flashModeToggle);
  const téDobható = !!gameMode && aktívTÉ != null;

  return (
    <div className="harc-header">
      <div className={`ke-box${gameMode ? '' : ' harc-doboz-nem-dobhato'}`} onClick={játékban(onKéClick)}>
        <span className="label">KÉ</span>
        <span className="value">{hc.ké}</span>
        {session.ké_dobások.length > 0 && (
          <div className="ke-history">
            {[...session.ké_dobások].reverse().map((d, i) => <span key={i} className="ke-history-item">{d}</span>)}
          </div>
        )}
      </div>

      <div className={`te-box${téDobható ? '' : ' harc-doboz-nem-dobhato'}`} onClick={gameMode && aktívTÉ == null ? undefined : játékban(onTéClick)}>
        <span className="label">TÉ</span>
        <span className="value">{aktívTÉ ?? '-'}</span>
        <TeHistory dobások={session.té_dobások ?? []} />
      </div>

      <SfeBox fizikai={hc.sfé_fizikai} energia={hc.sfé_energia} lefedettség={hc.páncélLefedettség} onClick={játékban(onSféClick)} />

      <VeBox aktívVÉ={aktívVÉ} csökkenés={session.vé_csökkenés} maxCsökkenés={hc.maxVéCsökk} gombok={konstansok.vé_csökkentés_gombok}
        harcképtelen={harcképtelen} gameMode={gameMode} onVéChange={onVéChange} onVéLabelTap={onVéLabelTap} />

      <div className="harc-header-bottom">
        <button type="button" className={`harc-manover-btn${gameMode ? '' : ' harc-manover-btn-disabled'}`}
          onClick={játékban(onManőverClick)}><Ikon név="manőver" />Manőver</button>
        <ManoverErtekek manőverAlap={hc.manőverAlap} manőverPont={hc.manöverPont} hm={karakter.HM_TÉ + karakter.HM_VÉ}
          alapHmOsztó={konstansok.manőver.alap_hm_osztó} session={session} setSession={setSession} pushUndo={pushUndo}
          mpTiltva={gameMode ? undefined : flashModeToggle} />
      </div>
    </div>
  );
}
