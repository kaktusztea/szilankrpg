import type { GameData } from '../../engine/data-loader';
import type { Karakter } from '../../engine/types';
import { újFegyverId } from '../../engine/fegyver-id';
import type { TavharcPopup, TavharcProps } from './types';
import { getAlkalmatlanInfo } from '../../engine/tavharc/tavharc-calc';
import { TavharcFegyverCard } from './TavharcFegyverCard';
import { lookupTávfegyver } from '../../engine/lookup';
import { useState } from 'react';
import { Ikon } from '../common/Ikon';
import { SpecPicker, type PickerSource, type PickerItem } from '../SpecPicker';
import { FokPottyok } from '../common/FokPottyok';
import { MAX_FEGYVER_DARAB, MAX_FORTÉLY_FOK } from '../../ui-constants';
import { távfegyverStatok } from '../../engine/tavharc/tavfegyver-ertekek';

interface Props extends TavharcProps {
  onPopup: (popup: TavharcPopup) => void;
}

function HajíthatóKártya({ név, osztó, megjegyzés }: { név: string; osztó: number; megjegyzés?: string }) {
  return (
    <div className="th-card th-card-dim">
      <div className="th-card-header"><strong>🔆 {név}</strong></div>
      <div className="th-card-fields">
        <span className="th-badge">CÉ: 0, Osztó: {osztó}</span>
        {megjegyzés && <span className="th-badge">{megjegyzés}</span>}
      </div>
    </div>
  );
}

/** Melee weapons and the Alkalmi tárgy that can be thrown (alkalmatlan, md/074). */
function HajíthatóFegyverek({ karakter, data }: { karakter: Karakter; data: GameData }) {
  const { nevek, alkalmiTárgyNév, alkalmiTárgyDef } = getAlkalmatlanInfo(karakter, data);
  const { fortélyok } = karakter;
  if (nevek.length === 0 && !alkalmiTárgyNév) return null;
  const tárgyFortély = fortélyok.some(f => f.id === 'alkalmatlan_tárgyak_hajítása');
  return (
    <>
      <h3 className="th-hajithato-title">Hajítható fegyverek (alkalmatlan)</h3>
      {nevek.map(név => {
        const fok = fortélyok.find(f => f.id === 'alkalmatlan_fegyver_hajítása' && f.elem === név)?.fok ?? 0;
        return <HajíthatóKártya key={név} név={név} osztó={1} megjegyzés={fok ? `Fortély ${fok}. fok` : 'Fortély nélkül: Hátrány-2'} />;
      })}
      {alkalmiTárgyNév && (
        <HajíthatóKártya név={alkalmiTárgyNév} osztó={alkalmiTárgyDef?.Osztó ?? 1} megjegyzés={tárgyFortély ? undefined : 'Fortély nélkül: Hátrány-1'} />
      )}
    </>
  );
}

export function TavharcFegyverLista({ data, karakter, session, setSession, setKarakter, onPopup }: Props) {
  const k = karakter;
  const felvett = new Set(k.távfegyverek.map(tf => tf.alap.toLowerCase()));
  // Mágiatáv I–IV kölcsönösen kizáró: a felvett (aktív) verzió a `felvett` szűrő
  // miatt nem jelenik meg, de a másik 3 igen - így lehet fokozatot váltani.
  const felvehető = data.tavfegyverek.filter(d => !felvett.has(d.név.toLowerCase()) && !d.név.startsWith('🔆'));

  const isMágikusDef = (alap: string) =>
    lookupTávfegyver(data.tavfegyverek, alap)?.kategória === 'mágikus';

  const [pickerOpen, setPickerOpen] = useState(false);

  // Add-weapon picker (like the Harcértékek one): grouped by harcmodor; each row shows the stats the weapon
  // WOULD have once taken (CÉ / Támadás / SP incl. MF bonuses, same calc as the card) + the MF fok dots.
  function pickerSource(): PickerSource {
    const csoportok = new Map<string, PickerItem[]>();
    for (const f of felvehető) {
      const próba = { ...k, távfegyverek: [...k.távfegyverek, { id: '', alap: f.név, idea: f.idea_default ?? 0 }] };
      const st = távfegyverStatok(próba, session, data, próba.távfegyverek.length - 1);
      const arr = csoportok.get(f.harcmodor) ?? [];
      arr.push({
        value: f.név, label: f.név,
        info: `CÉ: ${st.cé}, Támadás: ${st.támadás}, SP: ${st.sp}`,
        nevUtán: <FokPottyok név="MF fok" fok={st.mfFok} max={MAX_FORTÉLY_FOK} hiba={!!st.mfHiány} />,
      });
      csoportok.set(f.harcmodor, arr);
    }
    return { type: 'grouped', label: 'Új távfegyver', groups: [...csoportok].map(([label, items]) => ({ label, items })) };
  }

  function addTávfegyver(alap: string) {
    const ideaDefault = lookupTávfegyver(data.tavfegyverek, alap)?.idea_default ?? 0;
    setKarakter(prev => {
      if (!prev) return prev;
      const új = { id: újFegyverId(alap, prev.távfegyverek), alap, idea: ideaDefault };
      // Mágiatáv: mindig csak 1 a 4-ből - ha már van mágikus, cseréljük (nem új példány).
      const csere = isMágikusDef(alap) ? prev.távfegyverek.findIndex(tf => isMágikusDef(tf.alap)) : -1;
      const távfegyverek = csere >= 0 ? prev.távfegyverek.map((tf, i) => (i === csere ? új : tf)) : [...prev.távfegyverek, új];
      return { ...prev, távfegyverek, session: { ...prev.session, aktív_távfegyver: új.id } };
    });
  }

  return (
    <section className="th-section">
      <h3 className="he-section-cim">
        Távfegyverek
        {k.távfegyverek.length < MAX_FEGYVER_DARAB && (
          <span className="csoport-uj">
            <button type="button" className="csoport-uj-btn" title="Új távfegyver" aria-label="Új távfegyver" onClick={() => setPickerOpen(true)}><Ikon név="új" /></button>
          </span>
        )}
      </h3>
      {k.távfegyverek.map((tf, i) => (
        <TavharcFegyverCard
          key={tf.id}
          index={i}
          isActive={tf.id === session.aktív_távfegyver}
          karakter={k}
          session={session}
          data={data}
          onSelect={() => setSession(s => ({ ...s, aktív_távfegyver: tf.id }))}
          onPopup={típus => onPopup({ típus, idx: i })}
        />
      ))}


      <HajíthatóFegyverek karakter={k} data={data} />
      {pickerOpen && (
        <SpecPicker
          source={pickerSource()}
          onSelect={alap => { addTávfegyver(alap); setPickerOpen(false); }}
          onCancel={() => setPickerOpen(false)}
        />
      )}
    </section>
  );
}
