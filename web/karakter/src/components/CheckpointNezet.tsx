import { useState } from 'react';
import type { useCheckpointNezet } from '../hooks/useCheckpointNezet';
import { CheckpointBanner } from './CheckpointBanner';
import { CheckpointRestoreOverlay } from './overlays/CheckpointRestoreOverlay';

interface Props {
  nézet: ReturnType<typeof useCheckpointNezet>;
  onSiker: (msg: string) => void;
}

/** While an old version is on screen: the banner with its actions, and the restore question. */
export function CheckpointNezet({ nézet, onSiker }: Props) {
  const [visszaállítás, setVisszaállítás] = useState(false);
  if (!nézet.checkpoint) return null;

  return (
    <>
      <CheckpointBanner
        checkpoint={nézet.checkpoint}
        onBack={nézet.vissza}
        onRestore={() => setVisszaállítás(true)}
        onDuplicate={() => { if (nézet.duplikál()) onSiker('Új karakter példányba duplikálva'); }}
      />
      {visszaállítás && (
        <CheckpointRestoreOverlay
          onRestore={mód => {
            if (!nézet.visszaállít(mód)) return;
            setVisszaállítás(false);
            onSiker('Verzió visszaállítva');
          }}
          onClose={() => setVisszaállítás(false)}
        />
      )}
    </>
  );
}
