import { SzinKor } from './common/SzinKor';
import { Ikon } from './common/Ikon';
import type { PushUndo, SetSession } from '../engine/types';
import type { GameData } from '../engine/data-loader';
import type { Karakter, Fortely } from '../engine/types';
import type { TabDef } from './TabBar';
import type { HarciDobás } from './proba/ProbaHub';
import { useUndoWrappedSetters } from '../hooks/useUndoWrappedSetters';
import { makeFieldSetter, makeAnyanyelvSetter, makeJkSetter, buildFortelyokProps, makeFajSetter } from './karakter-setters';
import { AktivScreen } from './aktiv';
import { HarcScreen } from './harc';
import { TavharcScreen } from './tavharc';
import { TulajdonsagokScreen } from './tulajdonsagok';
import { FortelyokScreen } from './fortelyok';
import { HarcertekekScreen } from './harcertekek';
import { MisztikusScreen } from './misztikus';
import { HatterekScreen } from './hatterek';

export const ALL_TABS: TabDef[] = [
  { id: 'aktiv', label: <Ikon név="aktív" /> },
  { id: 'harc', label: <Ikon név="harc" /> },
  { id: 'tavharc', label: <Ikon név="távharc" /> },
  { id: 'harcertekek', label: <Ikon név="pajzs" /> },
  { id: 'misztikus', label: <Ikon név="misztikus" /> },
  { id: 'tulajdonsagok', label: <SzinKor szín="kék" /> },
  { id: 'fortelyok', label: <SzinKor szín="lila" /> },
  { id: 'hatterek', label: <SzinKor szín="sárga" /> },
];

interface Props {
  tab: string;
  data: GameData;
  gameMode: boolean;
  setActiveTab: (i: number) => void;
  setFortélyok: React.Dispatch<React.SetStateAction<Fortely[]>>;
  setSession: SetSession;
  karakter: Karakter;
  setKarakter: React.Dispatch<React.SetStateAction<Karakter | null>>;
  pushUndo: PushUndo;
  onToast: (msg: string, type: 'success' | 'error') => void;
  onTestReset?: () => void;
  /** ProbaHub 🗡️/🏹 → a Harc/Távharc screen mountkor megnyitja a kért dobás-popupot. */
  pendingDobás?: HarciDobás | null;
  onPendingDobásConsumed?: () => void;
  /** Duplikálás után: a Tulajdonságok screen mountkor megnyitja a Becenév + Név szerkesztőt. */
  pendingNevek?: boolean;
  onPendingNevekConsumed?: () => void;
  /** A duplikálás után megnyitott szerkesztő bezárult: vissza a Karaktertárba. */
  onNevekEditorClosed?: () => void;
}

export function TabContent({ tab, data, gameMode, setActiveTab, karakter, setKarakter, setFortélyok, setSession, pushUndo, onToast, onTestReset,
  pendingDobás, onPendingDobásConsumed, pendingNevek, onPendingNevekConsumed, onNevekEditorClosed }: Props) {
  const { képzettségek, fortélyok, session } = karakter;
  const { setTulajdonságokUndo, setKépzettségekUndo, setFortélyokUndo } = useUndoWrappedSetters({ karakter, setKarakter, pushUndo, data });

  const navigál = (id: string) => {
    const idx = ALL_TABS.findIndex(t => t.id === id);
    if (idx >= 0) setActiveTab(idx);
  };

  switch (tab) {
    case 'aktiv': return <AktivScreen data={data} karakter={karakter} session={session} setSession={setSession} pushUndo={pushUndo} />;
    case 'harc': return <HarcScreen data={data} karakter={karakter} session={session} setSession={setSession} setKarakter={setKarakter} pushUndo={pushUndo} gameMode={gameMode}
      pendingDobás={pendingDobás === 'célzó' ? null : pendingDobás} onPendingDobásConsumed={onPendingDobásConsumed}
      onNavigate={navigál} />;
    case 'tavharc': return <TavharcScreen data={data} karakter={karakter} session={session} setSession={setSession} setKarakter={setKarakter} pushUndo={pushUndo} képzettségek={képzettségek} setKépzettségek={setKépzettségekUndo} gameMode={gameMode}
      pendingDobás={pendingDobás === 'célzó' ? 'célzó' : null} onPendingDobásConsumed={onPendingDobásConsumed} />;
    case 'tulajdonsagok': {
      const sf = makeFieldSetter(karakter, pushUndo, setKarakter);
      const setAnyanyelv = makeAnyanyelvSetter(setKarakter, data);
      return <TulajdonsagokScreen data={data} gameMode={gameMode} karakter={karakter} setKarakter={setKarakter}
        setTulajdonságok={setTulajdonságokUndo}
        setKépzettségek={setKépzettségekUndo}
        setNév={sf('név', (p, n) => `Név: ${p} → ${n}`)}
        setBecenév={sf('becenév', (_, n) => `Becenév: ${n}`)}
        setJk={makeJkSetter(karakter, sf, onToast)}
        setJátékos={sf('játékos', (_, n) => `Játékos: ${n}`)}
        setTsz={sf('tsz', (p, n) => `TSz: ${p} → ${n}`)}
        setKor={sf('kor', (p, n) => `Kor: ${p} → ${n}`)}
        setFaj={makeFajSetter(karakter, pushUndo, setKarakter)}
        setAnyanyelv={setAnyanyelv}
        onTestReset={onTestReset}
        pendingNevek={pendingNevek} onPendingNevekConsumed={onPendingNevekConsumed} onNevekEditorClosed={onNevekEditorClosed}
      />;
    }
    case 'fortelyok': {
      const { fegyverNevek, nyelvtanulásSzint } = buildFortelyokProps(karakter, data);
      return <FortelyokScreen data={data} gameMode={gameMode}
        fortélyok={fortélyok} setFortélyok={setFortélyokUndo}
        karakter={karakter} setKarakter={setKarakter}
        tsz={karakter.tsz} fegyverNevek={fegyverNevek} nyelvtanulásSzint={nyelvtanulásSzint}
        képzettségek={képzettségek}
      />;
    }
    case 'misztikus': return <MisztikusScreen data={data} karakter={karakter} képzettségek={képzettségek} setKépzettségek={setKépzettségekUndo}
      fortélyok={fortélyok} setFortélyok={setFortélyok} gameMode={gameMode} />;
    case 'harcertekek': return <HarcertekekScreen data={data} karakter={karakter}
        setKarakter={setKarakter} pushUndo={pushUndo}
        képzettségek={képzettségek} gameMode={gameMode} setKépzettségek={setKépzettségekUndo} />;
    case 'hatterek': return <HatterekScreen data={data} karakter={karakter}
        setKarakter={setKarakter} pushUndo={pushUndo} gameMode={gameMode}
        onNavigate={navigál} />;
    default: return null;
  }
}
