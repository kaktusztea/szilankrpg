import { findDef, képzettségNév as képzettségNévId } from '../../engine/azonosito';
import type { PróbaEnyhítés } from '../../engine/data-types';
import { tulLabel } from '../../engine/proba/proba-common';
import type { Tulajdonsagok } from '../../engine/types';
import { előjeles } from '../../engine/utils';
import { Ikon } from '../common/Ikon';
import { szitSzín } from '../dobas/SzitPicker';
import { PopupOverlay } from '../PopupOverlay';
import { KepzettsegProbaPickers, KitPottyok } from './KepzettsegProbaPickers';
import { CelszamGomb, CelszamOszlop, ErzekSor, OsszetettChip, ProbaDobasSzekcio, ProbaEhBlokk, ProbaFejlec, SzitKapszula } from './ProbaReszek';
import { useKépzettségPróba, type KépzettségPróba, type KépzettségPróbaProps } from './useKepzettsegProba';
import './proba.css';

/** Vállalás icon chip next to the name (rarely used) → picker; shows "V2" once chosen. Not combinable with Összetett próba. */
function VallalasChip({ k: { vállalás, á, d, v, setPicker } }: { k: KépzettségPróba }) {
  const összetett = v.választás.összetettDb > 0;
  const nullaSzint = á.maxVállalás === 0;
  let title = 'Vállalás';
  if (összetett) title += ' (Összetett próbánál nem választható)';
  else if (nullaSzint) title += ' (0. szinten nem választható)';
  return (
    <button type="button" className={`kep-proba-hely-btn${vállalás > 0 ? ' aktiv kep-proba-osszetett-chip' : ''}`}
      disabled={összetett || nullaSzint || d.vanEredmény} title={title}
      aria-label={`Vállalás: ${vállalás > 0 ? `V${vállalás}` : 'nincs'}`} onClick={() => setPicker('vállalás')}>
      {vállalás > 0 ? `V${vállalás}` : <Ikon név="vállalás" />}
    </button>
  );
}

/** Skill name with its level, and the chips of the rare options: Vállalás, Összetett próba, Helyettesítés, magyarázat. */
function Alcím({ k }: { k: KépzettségPróba }) {
  const { props: { képzettségNév, szint, kepzettsegDefs, képzettségek, dobásKomment }, á, d, v, helyettesítés, setPicker } = k;
  const { ellenpróba, összetettDb } = v.választás;
  const helyettesítő = helyettesítés && képzettségNévId(helyettesítés, { kepzettsegDefs });
  return (
    <div className="kep-proba-subtitle">
      {helyettesítő
        ? <><span className="kep-proba-strike">{képzettségNév} ({szint})</span><br />{helyettesítő} ({á.effSzint - k.vállalás})</>
        : <>{képzettségNév} ({szint})</>}
      <VallalasChip k={k} />
      <OsszetettChip db={összetettDb} ellenpróba={ellenpróba} vanEredmény={d.vanEredmény} onClick={() => setPicker('összetett')} />
      {!d.vanEredmény && képzettségek.length > 1 && (
        <button type="button" className={`kep-proba-hely-btn${helyettesítő ? ' aktiv' : ''}`}
          title={helyettesítő ? `Helyettesítés: ${helyettesítő}` : 'Helyettesítés másik képzettséggel'}
          aria-label="Helyettesítés" onClick={() => setPicker('hely')}><Ikon név="helyettesít" /></button>
      )}
      {dobásKomment.length > 0 && (
        <button type="button" className="kep-proba-info-btn" title="Próbadobás magyarázat" onClick={() => setPicker('info')}><Ikon név="infó" /></button>
      )}
    </div>
  );
}

/** Tulajdonság column; the skill's dominant attributes (data: domináns_tulajdonságok, capitalized names) are highlighted. */
function TulajdonsagOszlop({ k }: { k: KépzettségPróba }) {
  const { props: { képzettségKulcs, kepzettsegDefs, tulajdonságok, tulajdonságSorrend }, d, tulajdonság, setTulajdonság } = k;
  const domináns = new Set(findDef(képzettségKulcs, kepzettsegDefs)?.domináns_tulajdonságok ?? []);
  return (
    <div className="kep-proba-dual-col">
      <div className="kep-proba-oszlop-cim">Tulajdonság</div>
      {(tulajdonságSorrend as (keyof Tulajdonsagok)[]).map(t => (
        <CelszamGomb key={t} aktív={tulajdonság === t} onClick={d.váltás(() => setTulajdonság(t))}
          className={domináns.has(tulLabel(t)) ? 'kep-proba-dominans' : ''}>
          <span>{tulLabel(t)}</span><b>{tulajdonságok[t]}</b>
        </CelszamGomb>
      ))}
    </div>
  );
}

/** Caption + value; a long fortély name wraps at word boundaries, the dots stay glued to the last word (nbsp). */
function KitKapszula({ k }: { k: KépzettségPróba }) {
  const { választottKitek: kitek, á: { kit } } = k;
  return (
    <button type="button" className="he-field-btn kep-proba-kit-btn" onClick={() => k.setPicker('kit')}>
      <span className="kep-proba-kap-cim">Kiterjesztő fortély</span>
      <span className="kep-proba-kap-ertek">
        {kitek.length === 0 && <span className="kep-proba-kap-ures">nincs</span>}
        {kitek.length === 1 && <>{kitek[0].név}{'\u00a0'}<KitPottyok kit={kitek[0]} fok={k.kitFok(kitek[0])} className="kep-proba-kap-jel" /></>}
        {kitek.length > 1 && <>{kitek.length} fortély</>}
        {kit.mod !== 0 && <span className={szitSzín(kit.mod)}>{'\u00a0'}{előjeles(kit.mod)}</span>}
      </span>
    </button>
  );
}

/** Easing fortély: small green dot (names in the tooltip; per-row old → new values are in the picker). */
function EnyhítésJel({ enyhítések, fokok }: { enyhítések: PróbaEnyhítés[]; fokok: Record<string, number> }) {
  const fortélyok = [...new Set(enyhítések.map(e => e.fortély).filter(f => !!f))] as string[];
  if (fortélyok.length === 0) return null;
  return (
    <span className="kep-proba-szit-enyhitve" aria-label="enyhítve"
      title={`Enyhíti: ${fortélyok.map(f => `${f} (${fokok[f] ?? 0})`).join(', ')}`}>●</span>
  );
}

/** k6 vs vállalás: Kritikus hiba, ha ≤. */
function VallalasEredmeny({ k6, vállalás }: { k6: number; vállalás: number }) {
  const kritikusHiba = k6 <= vállalás;
  return (
    <div className={`kep-proba-vallalás-result${kritikusHiba ? ' kep-proba-vallalás-krit' : ''}`}>
      Vállalás (k6): {k6} vs {vállalás}{kritikusHiba ? ' - 🔆 Kritikus hiba!' : ' - OK'}
    </div>
  );
}

/**
 * Képzettségpróba dobás popup (Játék mód): Tulajdonság + Képzettség szint + k10 vs célszám,
 * kiterjesztő fortélyokkal, helyzetfüggő módosítókkal, Vállalással, Összetett próbával, Helyettesítéssel.
 */
export function KepzettsegProbaPopup(props: KépzettségPróbaProps) {
  const { kiterjesztesek, módosítóTáblák, próbaEnyhítések, fortélyFokok, próba, onClose } = props;
  const p = próba.képzettség;
  const k = useKépzettségPróba(props);
  const { v, á, d, picker, setPicker } = k;

  // Escape / mellékattintás: belső picker nyitva → azt zárjuk. DE ha már megtörtént a dobás
  // (vanEredmény), a flow véget ért → mindig a teljes popup záruljon (ne térjen vissza pickerbe).
  const bezár = () => (picker !== null && !d.vanEredmény ? setPicker(null) : onClose());

  return (
    <PopupOverlay onClose={bezár}>
      <div className="kep-proba-popup kep-proba-popup-kepz">
        <ProbaFejlec cím="Képzettségpróba" vanEredmény={d.vanEredmény} onReset={d.reset} onClose={onClose} />
        <Alcím k={k} />

        {props.képzetlenFizikaiToggle && (
          <button type="button" className="kep-proba-fizikai-toggle" onClick={d.váltás(() => k.setFizikaiKépzetlen(f => !f))}
            title={`Szellemi képzettségnél +${p.képzetlen_büntetés} célszám-büntetés jár képzetlenül (fizikainál nem)`}>
            Típus: {k.fizikaiKépzetlen ? 'fizikai' : `szellemi (+${p.képzetlen_büntetés})`}
          </button>
        )}

        <div className="kep-proba-dual-list">
          <TulajdonsagOszlop k={k} />
          <CelszamOszlop v={v} d={d} nehézségek={p.nehézségek} extrák={p.nehézségek_extra} />
        </div>

        {á.érzékek.érintett.length > 0 && !d.vanEredmény && (
          <ErzekSor érzékek={á.érzékek} érzék={á.érzék} onVálaszt={é => d.váltás(() => v.setÉrzék(é))()} />
        )}

        <div className="kep-proba-kapszulak">
          {kiterjesztesek.length > 0 && <div className="kep-proba-row"><KitKapszula k={k} /></div>}
          {módosítóTáblák.length > 0 && (
            <div className="kep-proba-row">
              <SzitKapszula egysoros={kiterjesztesek.length === 0} összeg={á.szitModÖsszeg} onClick={() => setPicker('szit')}>
                <EnyhítésJel enyhítések={próbaEnyhítések} fokok={fortélyFokok} />
              </SzitKapszula>
            </div>
          )}
        </div>

        {!d.vanEredmény && á.tiltásOk === null && <ProbaEhBlokk v={v} d={d} á={á} />}

        <ProbaDobasSzekcio d={d} á={á} választás={v.választás} nehézség={á.effNehézség} kocka={p.kocka}
          kiemeltKülönbség={p.kiemelt_különbség} alapLabel="Alap"
          célszámMegjegyzés={á.képzetlenBüntetés > 0 && <span className="kep-proba-kepzetlen-jel"> (képzetlen +{á.képzetlenBüntetés})</span>}>
          {k.vállalásK6 !== null && <VallalasEredmeny k6={k.vállalásK6} vállalás={k.vállalás} />}
        </ProbaDobasSzekcio>
      </div>

      <KepzettsegProbaPickers k={k} />
    </PopupOverlay>
  );
}
