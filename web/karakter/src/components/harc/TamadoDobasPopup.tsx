import { sessionFegyverviszony } from '../../engine/taktika/helyzet-helpers';
import { useState } from 'react';
import { PopupOverlay } from '../PopupOverlay';
import { DobasFejlec, DobasGombok, EhBlokk } from '../dobas/DobasReszek';
import { SebzesPopup } from '../dobas/SebzesPopup';
import { VeCsokkentesPopup } from '../dobas/VeCsokkentesPopup';
import { TaktikaHelyzetPicker } from '../picker/TaktikaHelyzetPicker';
import { MegjegyzesLista, DobasKeplet, BontasNyil, k20Eredmény, k20BontásSzöveg, useEHSzint, type K20Eredmény } from '../dobas/K20Reszek';
import { aktívTerületen } from '../../engine/taktika/taktika-helpers';
import type { ProbaDobás } from '../../engine/dice';
import { támadóDobás } from '../../engine/harc/dobasok';
import type { DobásInfo, DobásMegjegyzés } from '../../engine/harc/combat-roll-info';
import { támadódobásTaktika } from '../../engine/harc/ve-csokkentes-calc';
import { netElőnySzint, fegyverSpBónuszok, tiltók } from '../../engine/harc/combat-roll-info';
import { támadóMód, sebzésAlapElőny } from '../../engine/harc/tamadas-allapot';
import { ExtrakInfo } from '../dobas/ExtrakInfo';
import { useCélPajzs } from '../dobas/CelPajzsSav';
import { KeziBonuszBtn } from '../dobas/KeziBonuszBtn';
import type { ExtraKontextus, KapcsoltExtrák } from '../../engine/extrak-info-calc';
import type { FegyverResultMód } from '../../engine/harc/types';
import { TaktikaHelyzetChipek } from '../dobas/TaktikaHelyzetChipek';
import type { SessionProps } from '../session-props';

interface Props extends SessionProps {
  /** Active weapon TÉ value (fallback: elsődleges mód, ha nincs módok lista) */
  té: number;
  /** Active weapon SP value (from reactive engine; fallback az elsődleges mód) */
  sp: number;
  /** Fegyver Átütés értéke (informatív, ha > 0) */
  átütés?: number;
  /** A fegyver összes kiszámított módja. >1 elem esetén mód-választó gomb jelenik meg.
   * Üres/1 elem → egymódú fegyver, a té/sp/átütés propok érvényesek. */
  módok?: FegyverResultMód[];
  /** Az aktív fegyver neve (a Mesterfegyver bontás-feliratához). */
  fegyverNév?: string;
  /** A sebző fegyver extrái: az Extrák gomb listája, a TÉ- és SP-hatások. */
  fegyverExtrák?: { id: string }[];
  /** Harci kontextus az „Extrák" gomb auto-státuszához (aktív/inaktív/KM). */
  extraKontextus?: ExtraKontextus;
  /** Collected active effects on TÉ/Sebzés rolls */
  dobásInfo: DobásInfo;
  /** Taktika-eredetű szorzó a Fegyverviszony-alapú VÉ csökkentésre (pl. Roham/Öngyilkos roham: 2). */
  véCsökkentésSzorzó?: number;
  /** A szorzót adó taktika(k) neve (pl. "Roham") - a VÉ-csökkentés bontásban jelenik meg. */
  véCsökkentésSzorzóForrás?: string;
  /** Harci helyzetek vé_csökkentés flat bővítései (pl. Meglepetés +2) - a VÉ-csökkentés popupnak továbbadva. */
  helyzetVéCsökkentés?: { forrás: string; érték: number }[];
  onClose: (eredmény: { té: number; sp?: number; vé_csökkentés?: number } | null) => void;
}

/** Weapon mode chooser (a weapon with more than one mode). */
function ModValaszto({ módok, módIndex, onSelect, onClose }: { módok: FegyverResultMód[]; módIndex: number; onSelect: (i: number) => void; onClose: () => void }) {
  return (
    <PopupOverlay onClose={onClose}>
      <div className="tamado-dobas-popup">
        <div className="ke-dobas-header">Fegyver mód</div>
        <div className="mod-valaszto-list">
          {módok.map((m, i) => (
            <button key={i} type="button" className={`mod-valaszto-item${i === módIndex ? ' active' : ''}`} onClick={() => onSelect(i)}>
              <span className="mod-valaszto-jelleg">{m.jelleg}</span>
              <span className="mod-valaszto-tipus">{m.sebzéstípus} · {m.Forgatás}</span>
              <span className="mod-valaszto-ertekek">TÉ {m.TÉ} · VÉ {m.VÉ} · SP {m.SP}</span>
            </button>
          ))}
        </div>
      </div>
    </PopupOverlay>
  );
}

/** " · ×2 (Roham)": the VÉ csökkentés multiplier of the active taktikák on the "Nem talált" button. */
function szorzóFelirat(szorzó = 1, forrás?: string): string {
  if (szorzó === 1) return '';
  return ` · ×${szorzó}${forrás ? ` (${forrás})` : ''}`;
}

/** Phase 2: the result with its breakdown, and the two outcomes: hit → Sebzés dobás, miss → VÉ csökkentés. */
function TamadoEredmeny({ eredmény, szint, bontásNyitva, onBontás, sebzésElőny, véSzorzóFelirat, onTalált, onNemTalált }: {
  bontásNyitva: boolean; onBontás: () => void;
  eredmény: K20Eredmény; szint: number; sebzésElőny: number; véSzorzóFelirat: string; onTalált: () => void; onNemTalált: () => void;
}) {
  return (
    <>
      <div className="ke-dobas-result">{eredmény.eredmény}
        <BontasNyil nyitva={bontásNyitva} onVált={onBontás} label="Támadó dobás bontása" />
      </div>
      {bontásNyitva && <div className="ke-dobas-detail">{k20BontásSzöveg('TÉ', eredmény, szint)}</div>}
      {eredmény.dobás.eredmény === 1 && (
        <MegjegyzesLista lista={[{ forrás: 'Dobás', szöveg: '1 (k20) - ha a támadás sikertelen, narratív hátrány érhet.' }]} />
      )}
      <div className="talalat-par">
        <button type="button" className="talalat-gomb talalt" onClick={onTalált}>
          <b>Talált</b>
          <span>Sebzés dobás{sebzésElőny > 0 ? ` · Előny+${sebzésElőny}` : ''}</span>
        </button>
        <button type="button" className="talalat-gomb" onClick={onNemTalált}>
          <b>Nem talált</b>
          <span>VÉ csökkentés{véSzorzóFelirat}</span>
        </button>
      </div>
    </>
  );
}

/** Opens the mode chooser; same pill look as the Taktika / Harci helyzet / Bónusz pills. */
function ModGomb({ mód, sebzéstípus, onClick }: { mód: FegyverResultMód | undefined; sebzéstípus?: string; onClick: () => void }) {
  return (
    <button type="button" className="dobas-kapszula" onClick={onClick}>
      Mód <span className="dobas-kapszula-db">{mód?.jelleg}{sebzéstípus === 'másodlagos' && ' (másodlagos)'}</span>
    </button>
  );
}

/** A taktika / helyzet switched on in this popup forbids the roll: its reason stands in the place of the buttons. */
function TiltottDobas({ tiltó, onBezár }: { tiltó: DobásMegjegyzés; onBezár: () => void }) {
  return (
    <>
      <MegjegyzesLista lista={[tiltó]} />
      <div className="dobas-btn-row">
        <button type="button" className="tamado-ve-csokkentes-btn" onClick={onBezár}>Bezár</button>
      </div>
    </>
  );
}

/**
 * Támadó dobás popup - two-phase:
 *  Phase 1: Előny/Hátrány picker + active effects info + Dobás button
 *  Phase 2: Result display + Sebzés button → opens SebzesPopup
 */
export function TamadoDobasPopup({ té, sp, átütés, módok, fegyverNév, fegyverExtrák, extraKontextus, dobásInfo, véCsökkentésSzorzó, véCsökkentésSzorzóForrás, helyzetVéCsökkentés, data, karakter, session, setSession, pushUndo, onClose }: Props) {
  const többMódú = (módok?.length ?? 0) > 1;
  // Egyszerre legfeljebb egy al-popup (a popup korai return-nel vált rájuk).
  const [alPopup, setAlPopup] = useState<'mód' | 'sebzés' | 'véCsökkentés' | 'taktika' | 'helyzet' | null>(null);
  const [módIndex, setMódIndex] = useState(0);
  const [téResult, setTéResult] = useState<K20Eredmény | null>(null);
  const [kéziBónusz, setKéziBónusz] = useState(0);
  const [bontásNyitva, setBontásNyitva] = useState(false);
  const [kapcsoltExtrák, setKapcsoltExtrák] = useState<KapcsoltExtrák>({});

  const téHatásSzint = netElőnySzint(dobásInfo.téHatások);
  const [szint, setSzint] = useEHSzint(téHatásSzint, !!téResult);

  // Aktív mód: a kiválasztott mód a listából (ha van), különben a prop-értékek.
  // A `té`/`sp` propok az ELSŐDLEGES mód már-korrigált (taktika mods, levonás) értékei;
  // más módra váltáskor a mód nyers-értékei közti DELTÁ-t adjuk hozzá, hogy a korrekciók
  // (taktika/levonás) megmaradjanak.
  // Shared with the headless sim: engine/harc/tamadas-allapot.ts.
  const { mód: aktívMód, elsődleges, té: módTé, sp: aktívSp, átütés: aktívÁtütés, sebzéstípus: aktívSebzéstípus } =
    támadóMód(módok, módIndex, té, sp, átütés);

  // Az aktuálisan választott mód aktorára igazított extra-kontextus (az `aktor`-feltételes extrák -
  // pl. `pontos` - mód-váltásra reagáljanak). A forgatás a base kontextusból (elsődleges mód) jön,
  // a cél_páncél-t a Sebzés popup adja.
  const { kontextus: aktívExtraKontextus, bónusz: pajzsBónusz, bónuszok: extraBónuszok, sáv: pajzsSáv } = useCélPajzs(session, data, fegyverExtrák,
    extraKontextus && { ...extraKontextus, aktorNév: aktívMód?.aktor ?? extraKontextus.aktorNév, kapcsoltExtrák });
  const aktívTé = módTé + pajzsBónusz;

  const k20Érték = téResult?.dobás.eredmény ?? 0;
  // Másodlagos sebzéstípus → Hátrány−1 (a Sebzés popupba beépítve adjuk át).
  const sebzésElőny = sebzésAlapElőny(k20Érték, aktívSebzéstípus, data.konstansok);

  // Ha a popupon BELÜL olyan taktikát / helyzetet kapcsolnak be, ami kizárja a rendes Támadó dobást (Fárasztás / `letilt té_dobás`),
  // a dobás-fázisban nem engedünk dobni (csak Bezár). Ami már nyitáskor tiltott, azt a KM felülbírálta (useHarcPopup.nyitTámadó).
  // A chipek száma: csak a közelharci aktívak (a picker is csak ezeket mutatja).
  const aktívDb = aktívTerületen(session, data, 'közelharc');
  const támadásTiltók = tiltók('té_dobás', session, karakter, data);
  const [felülbírált] = useState(() => támadásTiltók.map(t => t.forrás));
  const csere = támadódobásTaktika(session, data);
  const tiltó = csere ? { forrás: csere.név, szöveg: csere.megjegyzés ?? '' } : támadásTiltók.find(t => !felülbírált.includes(t.forrás));

  function rögzít(dobás: ProbaDobás) {
    setBontásNyitva(false);
    setTéResult(k20Eredmény(módTé, pajzsBónusz + kéziBónusz, dobás));
  }

  if (alPopup === 'sebzés') {
    return (
      <SebzesPopup
        data={data}
        sp={aktívSp}
        sebzéstípus={aktívSebzéstípus}
        defaultElőny={sebzésElőny}
        téK20={k20Érték}
        dobásNév="Támadó dobás"
        sebzésHatások={dobásInfo.sebzésHatások}
        spBónuszok={[...fegyverSpBónuszok(aktívMód ?? elsődleges, fegyverNév), ...dobásInfo.spBónuszok]}
        megjegyzések={dobásInfo.sebzésMegjegyzések}
        nemSebez={dobásInfo.sebzésTiltók}
        átütés={aktívÁtütés}
        jelleg={aktívMód?.jelleg}
        fegyverExtrák={fegyverExtrák}
        extraKontextus={aktívExtraKontextus}
        onExtraKapcsol={setKapcsoltExtrák}
        // Only a resolved damage step is recorded; closing before the roll abandons the flow (no history entry).
        onClose={(spEredmény, találat) => onClose(téResult && találat ? { té: téResult.eredmény, sp: spEredmény, vé_csökkentés: data.konstansok.vé_csökkenés_találatnál } : null)}
        onEscape={() => setAlPopup(null)}
      />
    );
  }

  if (alPopup === 'véCsökkentés') {
    return (
      <VeCsokkentesPopup
        k20={k20Érték}
        kijelölt={sessionFegyverviszony(session, data)}
        alapTáblázat={data.konstansok.vé_csökkentés_alap}
        véCsökkentésSzorzó={véCsökkentésSzorzó}
        véCsökkentésSzorzóForrás={véCsökkentésSzorzóForrás}
        helyzetVéCsökkentés={helyzetVéCsökkentés}
        onClose={(eredmény) => {
          if (eredmény) {
            onClose(téResult ? { té: téResult.eredmény, vé_csökkentés: eredmény.végső } : null);
          } else {
            setAlPopup(null);
          }
        }}
      />
    );
  }

  if (alPopup === 'taktika' || alPopup === 'helyzet') {
    return (
      <TaktikaHelyzetPicker fajta={alPopup} terület="közelharc" data={data} karakter={karakter} session={session}
        setSession={setSession} pushUndo={pushUndo} onClose={() => setAlPopup(null)} />
    );
  }

  if (alPopup === 'mód' && módok) {
    return <ModValaszto módok={módok} módIndex={módIndex} onClose={() => setAlPopup(null)}
      onSelect={i => { setMódIndex(i); setTéResult(null); setAlPopup(null); }} />;
  }

  return (
    // Closing here (Escape / outside click) abandons the flow: a TÉ roll without Sebzés or VÉ csökkentés is not recorded.
    <PopupOverlay className="kep-prompt tamado-dobas-wrapper" onClose={() => onClose(null)}>
      <div className="tamado-dobas-popup">
        <DobasFejlec cím="Támadó dobás" onReset={téResult ? () => setTéResult(null) : undefined}>
          {!téResult && aktívExtraKontextus && (
            <ExtrakInfo fegyverExtrák={fegyverExtrák} data={data} kontextus={aktívExtraKontextus} onKapcsol={setKapcsoltExtrák} cél="TÉ" ikon />
          )}
        </DobasFejlec>

        {téResult ? (
          <TamadoEredmeny eredmény={téResult} szint={szint} bontásNyitva={bontásNyitva} onBontás={() => setBontásNyitva(v => !v)} sebzésElőny={sebzésElőny}
            véSzorzóFelirat={szorzóFelirat(véCsökkentésSzorzó, véCsökkentésSzorzóForrás)}
            onTalált={() => setAlPopup('sebzés')} onNemTalált={() => setAlPopup('véCsökkentés')} />
        ) : (
          <>
            {!tiltó && <MegjegyzesLista lista={dobásInfo.téMegjegyzések} />}
            <DobasKeplet alap={módTé} bónusz={pajzsBónusz + kéziBónusz} />
            {többMódú && <ModGomb mód={aktívMód} sebzéstípus={aktívSebzéstípus} onClick={() => setAlPopup('mód')} />}
            {!tiltó && pajzsSáv}
            {/* Modifier pills above the E/H box (stepper + its sources); both share one column */}
            <div className="dobas-oszlop">
              <TaktikaHelyzetChipek taktikaDb={aktívDb.taktika} helyzetDb={aktívDb.helyzet}
                onTaktika={() => setAlPopup('taktika')} onHelyzet={() => setAlPopup('helyzet')}>
                {!tiltó && <KeziBonuszBtn bónusz={kéziBónusz} extrák={extraBónuszok} onChange={setKéziBónusz} />}
              </TaktikaHelyzetChipek>
              <EhBlokk hatások={dobásInfo.téHatások} szint={szint} alapSzint={téHatásSzint} setSzint={setSzint} />
            </div>
            {tiltó
              ? <TiltottDobas tiltó={tiltó} onBezár={() => onClose(null)} />
              : <DobasGombok dob={() => támadóDobás(szint)} onDobás={rögzít} szint={szint} alap={aktívTé} alapLabel="TÉ" />}
          </>
        )}
      </div>
    </PopupOverlay>
  );
}
