import type { Karakter, PushUndo } from '../../engine/types';
import type { CÉBontás } from '../../engine/tavharc/tavharc-calc';

interface Props {
  bontás: CÉBontás;
  /** Fegyver-extra CÉ at the chosen distance (calcExtraCÉ). */
  extraCÉ: number;
  gameMode: boolean;
  karakter: Karakter;
  setKarakter: React.Dispatch<React.SetStateAction<Karakter | null>>;
  pushUndo: PushUndo;
  /** Max CM (rules.json `max_CM`, `calcMaxCM`). */
  maxCM: number;
}

export function TavharcReszletek({ bontás, extraCÉ, gameMode, karakter, setKarakter, pushUndo, maxCM }: Props) {
  const { fegyverCÉ, osztó, mfCÉ, idea, fortélyCÉ, harcmodorCÉ, harcmodorNév, harcmodorSzint, önuralom, cé, céAlap, isMágikus, mágikusTulajdonságCÉ } = bontás;
  const CM = karakter.CM;

  return (
    <div className="th-reszletek">
      {/* Collapsed by default (native <details>): the summary row stays visible, tap to expand */}
      <details className="debug-box th-reszletek-box">
        <summary className="debug-box-title">Részletes értékek</summary>
        <div>Fegyver alap CÉ: {fegyverCÉ}</div>
        <div>Fegyver Osztó: {osztó}</div>
        <div>MF CÉ bónusz: {mfCÉ}</div>
        <div>Idea CÉ bónusz: {idea}</div>
        {fortélyCÉ !== 0 && <div>Helyzet/Fortély CÉ: {fortélyCÉ > 0 ? '+' : ''}{fortélyCÉ}</div>}
        {extraCÉ !== 0 && <div>Fegyver-extra CÉ: {extraCÉ > 0 ? '+' : ''}{extraCÉ}</div>}
        <div>Harcmodor CÉ bónusz: {harcmodorCÉ} ({harcmodorNév} szint:{harcmodorSzint})</div>
        {isMágikus
          ? <div>TSz + Gyo + Int: {mágikusTulajdonságCÉ}</div>
          : <><div>Tulajdonság (Önuralom): {önuralom}</div><div>CM: {CM}</div></>
        }
        <div>CÉ alap: {céAlap}</div>
        <div><strong>Összesen: {cé + extraCÉ}</strong></div>
      </details>
      {!gameMode && (
        <div className="th-cm-box">
          <span className="th-cm-label">CM</span>
          <div className="th-cm-controls">
            <button className="fort-fok-btn th-cm-btn-size" onClick={() => { pushUndo(`CM: ${CM} → ${CM - 1}`, [{ field: 'CM', prev: CM }], Math.max(0, CM - 1)); setKarakter(prev => prev ? { ...prev, CM: Math.max(0, prev.CM - 1) } : prev); }}>−</button>
            <strong className="th-cm-value">{CM}</strong>
            <button className="fort-fok-btn th-cm-btn-size" onClick={() => { pushUndo(`CM: ${CM} → ${CM + 1}`, [{ field: 'CM', prev: CM }], CM + 1); setKarakter(prev => prev ? { ...prev, CM: Math.min(prev.CM + 1, maxCM) } : prev); }}>+</button>
          </div>
          <span className="th-cm-max">max: {maxCM}</span>
        </div>
      )}
    </div>
  );
}
