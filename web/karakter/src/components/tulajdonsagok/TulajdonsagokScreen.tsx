import { useEffect, useMemo, useState } from 'react';
import { SzinKor } from '../common/SzinKor';
import { Ikon } from '../common/Ikon';
import type { Tulajdonsagok } from '../../engine/types';
import { képzettségLimitek } from '../../engine/keret/kepzettseg-limit';
import { buildFortélyFokok, negálásKulcs } from '../../engine/proba/kepzettseg-proba-calc';
import { clamp } from '../../engine/utils';
import type { Props } from './types';
import { buildDefsByGroup, bontOpció } from './helpers';
import { ElotortenetOverlay } from './ElotortenetOverlay';
import { KepzettsegCsoport } from './KepzettsegCsoport';
import { PrimerKpBox } from './PrimerKpBox';
import { TulajdonsagokHeader } from './TulajdonsagokHeader';
import { TulajdonsagokPopups, type TulajdonságPopup } from './TulajdonsagokPopups';
import './TulajdonsagokScreen.css';

/** `lista` without `elem` if it is in it, with it otherwise. */
const átváltva = (lista: string[], elem: string) => (lista.includes(elem) ? lista.filter(x => x !== elem) : [...lista, elem]);

export function TulajdonsagokScreen({
  data, gameMode, karakter, setKarakter, setTulajdonságok, setKépzettségek, setNév, setBecenév, setJátékos,
  setTsz, setKor, setFaj, setAnyanyelv, setJk, onTestReset, pendingNevek, onPendingNevekConsumed, onNevekEditorClosed,
}: Props) {
  const { képzettségek, tsz } = karakter;
  const [popup, setPopup] = useState<TulajdonságPopup | null>(null);
  /** The name editor was opened by a duplication: closing it leads back to the character store. */
  const [visszaATárba, setVisszaATárba] = useState(false);
  const [infoTarget, setInfoTarget] = useState<number | null>(null);
  const [összecsukva, setÖsszecsukva] = useState<string[]>([]);
  const [showElotortenet, setShowElotortenet] = useState(false);

  const defsByGroup = useMemo(() => buildDefsByGroup(data.kepzettsegDefs), [data.kepzettsegDefs]);
  const szintLimitek = useMemo(() => képzettségLimitek(data, tsz), [data, tsz]);

  useEffect(() => {
    if (!pendingNevek || gameMode) return;
    setVisszaATárba(true);
    setPopup({ fajta: 'nevek' });
    onPendingNevekConsumed?.();
  }, [pendingNevek, gameMode, onPendingNevekConsumed]);

  function popupZár() {
    setPopup(null);
    if (visszaATárba) onNevekEditorClosed?.();
    setVisszaATárba(false);
  }

  function setTul(key: keyof Tulajdonsagok, val: number) {
    const { min, max } = data.konstansok.tulajdonság_érték;
    setTulajdonságok(prev => ({ ...prev, [key]: clamp(val, min, max) }));
  }

  function setNegált(képzettségKulcs: string, fortélyId: string) {
    const kulcs = negálásKulcs(képzettségKulcs, fortélyId);
    setKarakter(prev => prev && { ...prev, kiterjesztés_negálva: átváltva(prev.kiterjesztés_negálva, kulcs) });
  }

  /** The képzettség is only added once its level is chosen (cancel = no insert, no undo entry). */
  function képzettségFelvétele(opció: string) {
    const { id, alnévKell } = bontOpció(opció);
    setPopup(alnévKell ? { fajta: 'alnév', alapId: id } : { fajta: 'szint', kulcs: opció });
  }

  function képzettségTörlése(idx: number) {
    // Level 0 has nothing to lose: no confirmation.
    if (képzettségek[idx].szint === 0) setKépzettségek(prev => prev.filter((_, i) => i !== idx));
    else setPopup({ fajta: 'törlés', idx });
  }

  return (
    <div className="screen tul-screen">
      <h2>
        <SzinKor szín="kék" /> Tulajdonságok / Képzettségek
        {karakter.uid === data.testKarakter.uid && onTestReset && (
          <button type="button" className="tul-test-reset-btn" title="Teszt karakter alapállapotba állítása" onClick={onTestReset}><Ikon név="frissít" /></button>
        )}
      </h2>

      <TulajdonsagokHeader
        data={data} gameMode={gameMode} karakter={karakter} setTul={setTul} setJk={setJk} setFaj={setFaj} setAnyanyelv={setAnyanyelv}
        onPopup={fajta => setPopup({ fajta })}
        onOpenElotortenet={() => setShowElotortenet(true)}
      />

      <div className="kep-section">
        {data.konstansok.képzettség_csoport_sorrend.map(({ id, label }) => (
          <KepzettsegCsoport
            key={id}
            data={data}
            karakter={karakter}
            csoport={id}
            csoportLabel={label}
            gameMode={gameMode}
            defsByGroup={defsByGroup}
            szintLimitek={szintLimitek}
            fortélyFokok={buildFortélyFokok(karakter.fortélyok)}
            collapsed={összecsukva.includes(id)}
            onToggleCollapse={() => setÖsszecsukva(prev => átváltva(prev, id))}
            infoTarget={infoTarget}
            setInfoTarget={setInfoTarget}
            onToggleNegál={setNegált}
            onAddKepzettseg={képzettségFelvétele}
            onSzintChange={(idx, szint) => setKépzettségek(prev => prev.map((k, i) => (i === idx ? { ...k, szint } : k)))}
            onRemove={képzettségTörlése}
          />
        ))}
      </div>

      <TulajdonsagokPopups
        data={data} karakter={karakter} popup={popup} setPopup={setPopup} onClose={popupZár}
        setKépzettségek={setKépzettségek} setNév={setNév} setBecenév={setBecenév} setTsz={setTsz} setKor={setKor} setJátékos={setJátékos}
      />

      {!gameMode && <PrimerKpBox data={data} karakter={karakter} />}

      {showElotortenet && (
        <ElotortenetOverlay karakter={karakter} setKarakter={setKarakter} data={data} onClose={() => setShowElotortenet(false)} />
      )}
    </div>
  );
}
