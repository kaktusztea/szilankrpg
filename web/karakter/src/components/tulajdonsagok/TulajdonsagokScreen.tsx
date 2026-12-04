import { SzinKor } from '../common/SzinKor';
import { Ikon } from '../common/Ikon';
import { clamp } from '../../engine/utils';
import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { képzKulcs, bontKépzKulcs } from '../../engine/azonosito';
import type { Tulajdonsagok } from '../../engine/types';
import type { Props, KepzettsegSlot } from './types';
import { buildDefsByGroup, getDisplayName } from './helpers';
import { TulajdonsagokHeader } from './TulajdonsagokHeader';
import { KepzettsegCsoport } from './KepzettsegCsoport';
import { buildFortélyFokok, negálásKulcs } from '../../engine/proba/kepzettseg-proba-calc';
import { TulajdonsagokPopups, INITIAL_POPUP_STATE, type PopupState } from './TulajdonsagokPopups';
import { PrimerKpBox } from './PrimerKpBox';
import { ElotortenetOverlay } from './ElotortenetOverlay';
import { useEscapeClose } from '../../hooks/useEscapeClose';
import { képzettségLimitek } from '../../engine/keret/kepzettseg-limit';
import { felszerelésMax, felszerelésTerhelés, felszerelésHátrány } from '../../engine/felszereles';
import './TulajdonsagokScreen.css';
import { fortélyBónuszokTulajdonságonként, fortélyBónuszokKépzettségenként, próbaEnyhítésekKépzettségenként } from '../../engine/proba/proba-forrasok';

export function TulajdonsagokScreen({
  data, gameMode, karakter, setKarakter, tulajdonságok, setTulajdonságok,
  képzettségek, setKépzettségek, név, setNév, becenév, setBecenév,
  játékos, setJátékos, tsz, setTsz, kor, setKor, faj, setFaj, anyanyelv, setAnyanyelv,
  jk, setJk, onTestReset, pendingNevek, onPendingNevekConsumed, onNevekEditorClosed
}: Props) {
  const fortélyFokok = buildFortélyFokok(karakter.fortélyok);

  // Felszerelés túlterhelés → Fizikai próba Hátrány (karakter-szintű, l. engine_spec §15/§33.1).
  const felszHátrány = felszerelésHátrány(
    felszerelésTerhelés(karakter, data), felszerelésMax(karakter, data), data,
  );

  // Többszörösen felvehető fortélyok nevei (csak ezek kiterjesztés-teljesülése billenthető).
  const többszörösNevek = useMemo(
    () => new Set(data.fortelySummaries.filter(d => d.többszörös_típus !== '').map(d => d.id)),
    [data.fortelySummaries],
  );
  const negáltKulcsok = useMemo(
    () => new Set(karakter.kiterjesztés_negálva ?? []),
    [karakter.kiterjesztés_negálva],
  );
  const toggleNegál = useCallback((képzettségKulcs: string, fortélyId: string) => {
    const kulcs = negálásKulcs(képzettségKulcs, fortélyId);
    setKarakter(prev => {
      if (!prev) return prev;
      const lista = prev.kiterjesztés_negálva ?? [];
      const van = lista.includes(kulcs);
      return { ...prev, kiterjesztés_negálva: van ? lista.filter(x => x !== kulcs) : [...lista, kulcs] };
    });
  }, [setKarakter]);

  // Fortélyok szituációs próba-bónuszai képzettségenként (pl. Fakír: Fájdalomtűrés kínzáskor +2) - §42
  const fortélyBónuszByKép = useMemo(() => fortélyBónuszokKépzettségenként(karakter, data), [karakter, data]);

  // ...és tulajdonságonként (érzékenységnél az érzék-próbák is: Emberentúli látás/hallás/szaglás)
  const fortélyBónuszByTul = useMemo(() => fortélyBónuszokTulajdonságonként(karakter, data), [karakter, data]);

  // Fortélyok próba-enyhítő hatásainak összegyűjtése képzettségenként
  const próbaEnyhítésekByKép = useMemo(() => próbaEnyhítésekKépzettségenként(karakter.fortélyok, data), [karakter.fortélyok, data]);

  const [popup, setPopup] = useState<PopupState>(INITIAL_POPUP_STATE);
  const [infoTarget, setInfoTarget] = useState<string | null>(null);
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
  const [showElotortenet, setShowElotortenet] = useState(false);

  const csoportSorrend = data.konstansok.képzettség_csoport_sorrend;
  const CSOPORT_SORREND = csoportSorrend.map(c => c.id);
  const CSOPORT_LABEL: Record<string, string> = Object.fromEntries(csoportSorrend.map(c => [c.id, c.label]));

  const defsByGroup = useMemo(() => buildDefsByGroup(data.kepzettsegDefs), [data.kepzettsegDefs]);
  const szintLimitek = useMemo(() => képzettségLimitek(data, tsz), [data, tsz]);

  // Duplikálás után: Becenév + Név szerkesztő azonnal
  // Ref, mert az Escape-es resetPopups a popup state-et is nullázza: a "vissza a Karaktertárba" jelző így nem vész el.
  const vissza = useRef(false);
  useEffect(() => {
    if (!pendingNevek || gameMode) return;
    vissza.current = true;
    setPopup(p => ({ ...p, editingNevek: true, tempNév: név, tempBecenév: becenév }));
    onPendingNevekConsumed?.();
  }, [pendingNevek, gameMode, név, becenév, onPendingNevekConsumed]);

  // Csak a nyitott -> zárt átmenetre (a jelző a megnyitás előtt már be van állítva).
  const volt = useRef(false);
  useEffect(() => {
    const nyitva = popup.editingNevek;
    if (volt.current && !nyitva && vissza.current) { vissza.current = false; onNevekEditorClosed?.(); }
    volt.current = nyitva;
  }, [popup.editingNevek, onNevekEditorClosed]);

  // Escape bezárja az aktív popup-ot
  const hasAnyPopup = popup.editingNevek || popup.editingTsz
    || popup.editingKor || popup.editingJátékos || popup.deleteTarget !== null
    || popup.pendingNew !== null || popup.promptState !== null;
  const resetPopups = useCallback(() => setPopup(INITIAL_POPUP_STATE), []);
  useEscapeClose(hasAnyPopup, resetPopups);

  function setTul(key: keyof Tulajdonsagok, val: number) {
    setTulajdonságok(prev => ({ ...prev, [key]: clamp(val, data.konstansok.tulajdonság_érték.min, data.konstansok.tulajdonság_érték.max) }));
  }

  function handleSzintChange(globalIdx: number, szint: number) {
    setKépzettségek(prev => prev.map((k, i) => i === globalIdx ? { ...k, szint } : k));
  }

  function handleRemove(globalIdx: number, slot: KepzettsegSlot) {
    if (slot.szint === 0) {
      setKépzettségek(prev => prev.filter((_, i) => i !== globalIdx));
    } else {
      setPopup(p => ({ ...p, deleteTarget: { idx: globalIdx, név: getDisplayName(képzKulcs(slot), data.kepzettsegDefs), szint: slot.szint } }));
    }
  }

  function addKepzettseg(_csoport: string, kulcs: string) {
    if (kulcs.startsWith('__prompt:')) {
      const alapId = kulcs.slice('__prompt:'.length);
      setPopup(p => ({ ...p, promptState: { alapId }, promptValue: '' }));
      return;
    }
    // Insert position without mutating - the képzettség is only added once the user picks a szint
    // (cancel = no insert, no undo entry). Többszörös elem: a testvérek (azonos id) után.
    const { id } = bontKépzKulcs(kulcs);
    const lastIdx = képzettségek.reduce((acc, k, i) => k.id === id ? i : acc, -1);
    const insertAt = lastIdx >= 0 ? lastIdx + 1 : képzettségek.length;
    setPopup(p => ({ ...p, pendingNew: { kulcs, insertAt } }));
  }

  function confirmPrompt() {
    if (!popup.promptState || !popup.promptValue.trim()) return;
    const kulcs = `${popup.promptState.alapId}/${popup.promptValue.trim()}`;
    setPopup(p => ({ ...p, promptState: null, pendingNew: { kulcs, insertAt: képzettségek.length } }));
  }

  function toggleCollapse(csoport: string) {
    setCollapsedGroups(prev => {
      const n = new Set(prev);
      if (n.has(csoport)) n.delete(csoport); else n.add(csoport);
      return n;
    });
  }

  const isTestKarakter = karakter.uid === data.testKarakter.uid;

  return (
    <div className="screen tul-screen">
      <h2><SzinKor szín="kék" /> Tulajdonságok / Képzettségek{isTestKarakter && onTestReset && (
        <button
          type="button"
          className="tul-test-reset-btn"
          title="Teszt karakter alapállapotba állítása"
          onClick={onTestReset}
        ><Ikon név="frissít" /></button>
      )}</h2>

      <TulajdonsagokHeader
        data={data} gameMode={gameMode}
        tulajdonságok={tulajdonságok} setTul={setTul}
        felszHátrány={felszHátrány}
        fortélyBónuszByTul={fortélyBónuszByTul}
        aktívStátuszok={karakter.session.aktív_státuszok}
        név={név} becenév={becenév} játékos={játékos} tsz={tsz} kor={kor} faj={faj} anyanyelv={anyanyelv}
        jk={jk} setJk={setJk}
        onEditNevek={() => setPopup(p => ({ ...p, editingNevek: true, tempNév: név, tempBecenév: becenév }))}
        onEditTsz={() => setPopup(p => ({ ...p, editingTsz: true }))}
        onEditKor={() => setPopup(p => ({ ...p, editingKor: true }))}
        onEditJátékos={() => setPopup(p => ({ ...p, editingJátékos: true, tempJátékos: játékos }))}
        setFaj={setFaj} setAnyanyelv={setAnyanyelv}
        onOpenElotortenet={() => setShowElotortenet(true)}
      />

      <div className="kep-section">
        {CSOPORT_SORREND.map(csoport => (
          <KepzettsegCsoport
            key={csoport}
            próba={data.konstansok.próba}
            tulajdonságSorrend={data.konstansok.tulajdonság_sorrend}
            csoport={csoport}
            csoportLabel={CSOPORT_LABEL[csoport]}
            gameMode={gameMode}
            képzettségek={képzettségek}
            defsByGroup={defsByGroup}
            kepzettsegDefs={data.kepzettsegDefs}
            kiterjesztesek={data.kiterjesztesek}
            szintLimitek={szintLimitek}
            collapsed={collapsedGroups.has(csoport)}
            onToggleCollapse={() => toggleCollapse(csoport)}
            infoTarget={infoTarget}
            setInfoTarget={setInfoTarget}
            tulajdonságok={tulajdonságok}
            fortélyFokok={fortélyFokok}
            többszörösNevek={többszörösNevek}
            negáltKulcsok={negáltKulcsok}
            onToggleNegál={toggleNegál}
            onAddKepzettseg={addKepzettseg}
            onSzintChange={handleSzintChange}
            onRemove={handleRemove}
            aktívStátuszok={karakter.session.aktív_státuszok}
            statuszDefs={data.statuszok}
            esemenyek={data.esemenyek}
            felszHátrány={felszHátrány}
            próbaEnyhítésekByKép={próbaEnyhítésekByKép}
            fortélyBónuszByKép={fortélyBónuszByKép}
          />
        ))}
      </div>

      <TulajdonsagokPopups
        data={data} setKépzettségek={setKépzettségek}
        popup={popup} setPopup={setPopup} onConfirmPrompt={confirmPrompt}
        setNév={setNév} setBecenév={setBecenév}
        tsz={tsz} setTsz={setTsz} kor={kor} setKor={setKor} setJátékos={setJátékos}
      />

      {!gameMode && <PrimerKpBox data={data} karakter={karakter} képzettségek={képzettségek} />}

      {showElotortenet && (
        <ElotortenetOverlay
          karakter={karakter}
          setKarakter={setKarakter}
          data={data}
          onClose={() => setShowElotortenet(false)}
        />
      )}
    </div>
  );
}
