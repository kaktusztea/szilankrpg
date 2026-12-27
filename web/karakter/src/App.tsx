import { useState, useEffect } from 'react';
import { useKarakterState } from './hooks/useKarakterState';
import { useOverlays } from './hooks/useOverlays';
import { useSwipe } from './hooks/useSwipe';
import { useUrlImport } from './hooks/useUrlImport';
import { useKarakterActions } from './hooks/useKarakterActions';
import { useTaktikaInvalidation } from './hooks/useTaktikaInvalidation';
import { useFegyverInvalidation } from './hooks/useFegyverInvalidation';
import { useFegyverviszonyAuto } from './hooks/useFegyverviszonyAuto';
import { useCheckpointNezet } from './hooks/useCheckpointNezet';
import { useAkadalyStatusz } from './components/aktiv/useAkadalyStatusz';
import { Header } from './components/Header';
import { NjkSwitcher } from './components/NjkSwitcher';
import { TabBar } from './components/TabBar';
import { KpBar } from './components/KpBar';
import { TabContent, ALL_TABS } from './components/TabContent';
import { ScreenErrorBoundary } from './components/ScreenErrorBoundary';
import { AppOverlays } from './components/AppOverlays';
import { ismeretlenFortélyFigyelmeztetés, validateKarakterData } from './engine/validate';
import { felszerelésVagyAkadályJelző } from './engine/felszereles';
import { CheckpointNezet } from './components/CheckpointNezet';
import { KarakterTarOverlays } from './components/KarakterTarOverlays';
import { ProbaHub, type HarciDobás } from './components/proba/ProbaHub';
import './App.css';

function App() {
  const {
    data, error, karakter, setKarakter,
    testMode, setTestMode, isDirty, setIsDirty,
    setViewingMode,
    undoStack, setUndoStack, pushUndo, undoTo,
    setFortélyok, setSession,
    saveErrors,
    initialWarning,
  } = useKarakterState();

  const { overlays, setOverlay } = useOverlays();
  // Elavult aktív karakter induláskor: üzenet (a betöltés üres karakterrel folytatódott).
  useEffect(() => { if (initialWarning) setOverlay('loadError', initialWarning); }, [initialWarning, setOverlay]);
  // By uid: every way of opening a character (start, list, NJK bar, backup, link, clipboard) warns once.
  const ismeretlenFortély = data && karakter ? ismeretlenFortélyFigyelmeztetés(karakter, data) : '';
  useEffect(() => { if (ismeretlenFortély) setOverlay('figyelmeztetés', ismeretlenFortély); }, [karakter?.uid, ismeretlenFortély, setOverlay]);
  const [activeTab, setActiveTab] = useState(5);
  const [gameMode, setGameMode] = useState(false);
  // ProbaHub 🗡️/🏹: a cél-fülre váltás után a Harc/Távharc screen mountkor megnyitja a kért dobás-popupot.
  const [pendingDobás, setPendingDobás] = useState<HarciDobás | null>(null);
  // Duplikálás után: a Tulajdonságok screen mountkor megnyitja a Becenév + Név szerkesztőt.
  const [pendingNevek, setPendingNevek] = useState(false);
  const checkpointNézet = useCheckpointNezet({ karakter, setKarakter, setViewingMode, onCsere: () => { setUndoStack([]); setIsDirty(true); } });

  // When viewing a checkpoint, everything is read-only
  const effectiveGameMode = gameMode || checkpointNézet.aktív;

  const { handleTouchStart, handleTouchEnd } = useSwipe(activeTab, ALL_TABS.length, setActiveTab);

  function megnyit(tabId: string) {
    const idx = ALL_TABS.findIndex(t => t.id === tabId);
    if (idx >= 0) setActiveTab(idx);
  }
  const siker = (msg: string) => setOverlay('toast', { msg, type: 'success' });

  useTaktikaInvalidation(karakter, data, setKarakter);
  useFegyverInvalidation(karakter, setKarakter);
  useAkadalyStatusz(karakter, data, setSession);
  useFegyverviszonyAuto(karakter, data, setSession);

  // Autosave kvótahiba → figyelmeztetés (ne maradjon néma adatvesztés)
  useEffect(() => {
    if (saveErrors > 0) setOverlay('toast', { msg: 'A mentés nem sikerült: megtelt a böngésző tárhelye. Törölj egy karaktert vagy verziót!', type: 'error' });
  }, [saveErrors, setOverlay]);

  const actions = useKarakterActions({
    data, karakter, setKarakter, setUndoStack, setTestMode, setIsDirty, setOverlay,
    onDuplicated: () => {
      if (effectiveGameMode) return; // a szerkesztő csak szerkesztő módban van
      megnyit('tulajdonsagok');
      setPendingNevek(true);
    },
  });

  useUrlImport(data, setOverlay, actions.importKarakter);

  function handleTestReset() {
    if (!data) return;
    if (validateKarakterData(data.testKarakter, data)) return;
    setKarakter(data.testKarakter);
    setUndoStack([]);
    setIsDirty(true);
    siker('Teszt karakter alapállapotba állítva');
  }

  if (error) return <div className="error">Hiba: {error}</div>;
  if (!data || !karakter) return <div className="loading">Betöltés...</div>;

  return (
    <div className="app" onContextMenu={e => e.preventDefault()}>
      <Header
        testMode={testMode} gameMode={gameMode} setGameMode={setGameMode}
        viewingCheckpoint={checkpointNézet.aktív}
        session={karakter.session} undoCount={undoStack.length} setOverlay={setOverlay}
        felszerelésJelző={felszerelésVagyAkadályJelző(karakter, data)}
        szilánkMax={data.konstansok.szilánk_max}
      />

      {karakter.jk === false && !checkpointNézet.aktív && (
        <NjkSwitcher aktív={karakter} data={data} onLoad={actions.activateKarakter} onLoadError={msg => setOverlay('loadError', msg)} />
      )}

      <CheckpointNezet nézet={checkpointNézet} onSiker={siker} />

      <main className="content" onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
        <div className="screen-slider" style={{ '--active-offset': ALL_TABS.length - 1 - activeTab }}>
          {[...ALL_TABS].reverse().map((tab, vi) => {
            const i = ALL_TABS.length - 1 - vi;
            return (
              <div key={tab.id} className="screen-slide">
                {Math.abs(i - activeTab) <= 1 && (
                  <ScreenErrorBoundary>
                    <TabContent
                      tab={tab.id} data={data} gameMode={effectiveGameMode} setActiveTab={setActiveTab}
                      setFortélyok={setFortélyok} setSession={setSession}
                      karakter={karakter} setKarakter={setKarakter}
                      pushUndo={pushUndo}
                      onToast={(msg, type) => setOverlay('toast', { msg, type })}
                      onTestReset={handleTestReset}
                      pendingDobás={pendingDobás}
                      onPendingDobásConsumed={() => setPendingDobás(null)}
                      pendingNevek={pendingNevek}
                      onPendingNevekConsumed={() => setPendingNevek(false)}
                      onNevekEditorClosed={() => setOverlay('showSlotList', true)}
                    />
                  </ScreenErrorBoundary>
                )}
              </div>
            );
          })}
        </div>
      </main>

      {!effectiveGameMode && <KpBar data={data} karakter={karakter} />}

      <TabBar tabs={ALL_TABS} activeTab={activeTab} setActiveTab={setActiveTab} />

      <ProbaHub data={data} karakter={karakter} aktív={gameMode && !checkpointNézet.aktív}
        onHarciDobás={cél => {
          megnyit(cél === 'célzó' ? 'tavharc' : 'harc');
          setPendingDobás(cél);
        }} />

      <KarakterTarOverlays
        state={overlays} setState={setOverlay} data={data} karakter={karakter}
        actions={actions} gameMode={effectiveGameMode} isDirty={isDirty}
      />
      <AppOverlays
        state={overlays} setState={setOverlay} data={data} karakter={karakter} setKarakter={setKarakter} setSession={setSession}
        pushUndo={pushUndo} undoStack={undoStack} setUndoStack={setUndoStack} undoTo={undoTo}
        onViewCheckpoint={checkpointNézet.megnyit}
      />
    </div>
  );
}

export default App;
