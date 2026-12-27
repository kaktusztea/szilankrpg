import { fegyverFelvéve } from '../../engine/fegyver-id';
import { Ikon } from '../common/Ikon';
import { useState } from 'react';
import type { Karakter, FegyverPeldany } from '../../engine/types';
import type { GameData } from '../../engine/data-loader';
import { elsődlegesMód, helyOk } from '../../engine/harc/fegyver-helpers';
import { FegyverChip } from './HarcertekekFegyverChip';
import { fegyverKártyaÉrtékek, isFémFegyver, típusNév } from './fegyver-ar-calc';
import type { FegyverMező, HarcértékPopup } from './hooks';
import { fegyverMódosítva } from './karakter-modositok';
import { getMfFok, közelMfKövetelményHiány } from '../../engine/harc/harcertekek-helpers';
import { SpecPicker, type PickerSource } from '../SpecPicker';
import { buildFegyverGroups } from '../fegyver-groups';
import { MAX_FEGYVER_DARAB } from '../../ui-constants';
import { lookupFegyver } from '../../engine/lookup';
import { ListaPicker } from '../picker/ListaPicker';
import { FokPottyok } from '../common/FokPottyok';
import { SP_NINCS } from '../../engine/data-types';

interface Props {
  data: GameData;
  karakter: Karakter;
  setKarakter: React.Dispatch<React.SetStateAction<Karakter | null>>;
  gameMode: boolean;
  /** Opens a field's popup; `vissza`: reopens the card's edit menu when it closes. */
  onPopup: (popup: HarcértékPopup, vissza?: () => void) => void;
}

export function FegyverekSection({ data, karakter: k, setKarakter, gameMode, onPopup }: Props) {
  const { konstansok } = data;
  const [pickerOpen, setPickerOpen] = useState(false);

  function addFegyver(alap: string) {
    setKarakter(prev => {
      if (!prev) return prev;
      const fd = lookupFegyver(data.fegyverek, alap);
      // Felvételkor a gyári anyagról indulunk (bot→fa, kard→acél). A fém-rész anyag a fém-osztályú
      // fegyvereknél hangolható; a fa/kő nem-fém anyag fix.
      const defaultAnyag = fd?.alapanyag ?? konstansok.fegyver_anyagok[0] ?? '';
      const ideaDefault = fd?.idea_default ?? 0;
      return fegyverFelvéve(prev, { alap, név: '', anyag: defaultAnyag, idea: ideaDefault });
    });
  }

  function toggleFelszerelésben(idx: number) {
    setKarakter(prev => prev && fegyverMódosítva(prev, idx, { hely: prev.fegyverek[idx].hely ? undefined : 'nincs' }));
  }

  const felvettFegyverek = new Set(k.fegyverek.map(fp => fp.alap.toLowerCase()));
  const pickerSource: PickerSource = {
    type: 'grouped',
    label: '+ Új fegyver:',
    // Base stats of the primary mode next to each name (table values, not character-calculated)
    groups: buildFegyverGroups(data, f => f.név, felvettFegyverek).map(g => ({
      ...g,
      items: g.items.map(it => {
        const fd = lookupFegyver(data.fegyverek, it.value);
        if (!fd) return it;
        const m = elsődlegesMód(fd);
        return { ...it, info: `TÉ: ${m.TÉ}, VÉ: ${m.VÉ}, SP: ${m.SP === SP_NINCS ? '-' : m.SP}, Sebesség: ${m.Sebesség ?? '-'}` };
      }),
    })),
  };

  return (
    <section className="he-section">
      <h3 className="he-section-cim">
        Fegyverek
        {!gameMode && k.fegyverek.length < MAX_FEGYVER_DARAB && (
          <span className="csoport-uj">
            <button type="button" className="csoport-uj-btn" title="Új fegyver" aria-label="Új fegyver" onClick={() => setPickerOpen(true)}><Ikon név="új" /></button>
          </span>
        )}
      </h3>
      {k.fegyverek.map((f, i) => (
        <FegyverCard
          key={i}
          fegyver={f}
          data={data}
          karakter={k}
          onMező={(mező, vissza) => onPopup({ tárgy: 'fegyver', idx: i, mező }, vissza)}
          onToggleFelszerelésben={() => toggleFelszerelésben(i)}
        />
      ))}
      {pickerOpen && (
        <SpecPicker
          source={pickerSource}
          onSelect={alap => { addFegyver(alap); setPickerOpen(false); }}
          onCancel={() => setPickerOpen(false)}
        />
      )}
    </section>
  );
}

// --- FegyverCard ---

function FegyverCard({ fegyver, data, karakter, onMező, onToggleFelszerelésben }: {
  fegyver: FegyverPeldany;
  data: GameData;
  karakter: Karakter;
  onMező: (mező: FegyverMező, vissza?: () => void) => void;
  onToggleFelszerelésben: () => void;
}) {
  const { konstansok } = data;
  const fd = lookupFegyver(data.fegyverek, fegyver.alap);
  const mfFok = getMfFok(data, karakter, fegyver.alap);
  const mfHiány = közelMfKövetelményHiány(data, karakter, fegyver.alap);
  // Non-metal (wood / stone): the anyag is fixed.
  const fém = fd ? isFémFegyver(fd.alapanyag, konstansok) : true;

  const [szerkNyitva, setSzerkNyitva] = useState(false);
  const mfMax = Math.max(...konstansok.mesterfegyver_bónuszok.map(b => b.fok));
  const cím = fegyver.név || típusNév(fegyver);
  const felszerelésben = !fegyver.hely;
  // Subtitle: weapon type (only if a nickname is the title) · material · Idea
  const alcím = [fegyver.név && típusNév(fegyver), fém && fegyver.anyag, `Idea ${fegyver.idea}`].filter(Boolean).join(' · ');

  return (
    <div className={`he-fegyver-card${felszerelésben ? '' : ' he-fegyver-card-ki'}`}>
      {/* Compact card: title (nickname or type) + MF badge, subtitle, icon actions; all edits in one menu (pencil) */}
      <div className="he-fegyver-header">
        <div className="he-fegyver-cim">
          <div className="he-fegyver-nev">
            {cím}
            {/* MF fok as purple dots (filled / empty), like the fortély fok dots; red when the MF requirement fails */}
            <FokPottyok név="MF fok" fok={mfFok} max={mfMax} hiba={!!mfHiány} onClick={() => onMező('mf')} />
          </div>
          <div className="he-fegyver-alcim">{alcím}</div>
          {mfHiány && <span className="he-mf-error">{mfHiány}</span>}
        </div>
        <div className="he-fegyver-ikonok">
          <button type="button" className={`he-ikon-btn he-felsz-btn${felszerelésben ? ' on' : ''}`} aria-pressed={felszerelésben}
            title={felszerelésben ? 'Felszerelésben: igen' : `Felszerelésben: nem (${helyOk(fegyver.hely)})`} aria-label="Felszerelésben"
            onClick={() => onToggleFelszerelésben()}><Ikon név="csomag" /></button>
          <button type="button" className="he-ikon-btn" title="Szerkesztés" aria-label="Szerkesztés" onClick={() => setSzerkNyitva(true)}><Ikon név="szerkeszt" /></button>
          <button type="button" className="he-ikon-btn" title="Törlés" aria-label="Törlés" onClick={() => onMező('törlés')}><Ikon név="bezár" /></button>
        </div>
      </div>
      {fd && <FegyverChip értékek={fegyverKártyaÉrtékek(karakter, fegyver, fd, data)} />}
      {szerkNyitva && (
        <ListaPicker title={cím} onClose={() => setSzerkNyitva(false)}
          opciók={[
            { érték: 'mf', név: 'MF fok', infó: String(mfFok) },
            { érték: 'idea', név: 'Idea', infó: String(fegyver.idea) },
            { érték: 'anyag', név: 'Anyag', infó: fém ? fegyver.anyag : fd?.alapanyag, disabled: !fém, megjegyzés: fém ? undefined : 'nem fém fegyver: nem hangolható' },
            { érték: 'becenév', név: 'Becenév', infó: fegyver.név || '-' },
          ]}
          onVálaszt={mező => onMező(mező as FegyverMező, () => setSzerkNyitva(true))} />
      )}
    </div>
  );
}
