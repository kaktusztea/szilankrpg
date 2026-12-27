import { képzettségNév, képzKulcs } from '../../engine/azonosito';
import type { KiterjesztesEntry, ModositoSor } from '../../engine/data-types';
import { enyhítettSorRészletes } from '../../engine/proba/kepzettseg-proba-calc';
import { helyettesítésSzint } from '../../engine/proba/proba-common';
import { előjeles } from '../../engine/utils';
import { useLongPress } from '../../hooks/useLongPress';
import { Ikon } from '../common/Ikon';
import { SzitPicker, szitSzín } from '../dobas/SzitPicker';
import { PopupOverlay } from '../PopupOverlay';
import { OsszetettPicker, ProbaSzamPicker } from './ProbaReszek';
import type { KépzettségPróba } from './useKepzettsegProba';

interface Props { k: KépzettségPróba }

/**
 * Dots of an extension fortély by its EFFECTIVE fok (the negation included, so it shows a colour change both ways): as
 * many green dots as the fok; one dot when missing - red for an Erős, yellow for a Normál extension.
 */
export function KitPottyok({ kit, fok, className = '' }: { kit: KiterjesztesEntry; fok: number; className?: string }) {
  const hiányzóSzín = kit.típus === 'erős' ? 'kep-proba-dot-red' : 'kep-proba-dot-yellow';
  return <span className={`${className} ${fok > 0 ? 'kep-proba-dot-green' : hiányzóSzín}`}>{'●'.repeat(Math.max(1, fok))}</span>;
}

/**
 * Kiterjesztő fortélyok: rövid tap = kijelölés a próbához; long-press = teljesül/nem negálás
 * (csak többszörösen felvehető fortélynél - a KM dönti el a kapcsolódó spec_elem-et).
 */
function KitPicker({ k: { props, kitek, setKitek, kitFok, d, setPicker } }: Props) {
  const { kiterjesztesek, többszörösNevek, onToggleNegál } = props;
  const kijelöl = (i: number) => {
    setKitek(prev => { const next = new Set(prev); if (!next.delete(i)) next.add(i); return next; });
    d.reset();
  };
  const negál = (i: number) => {
    const { fortély } = kiterjesztesek[i];
    if (!többszörösNevek.has(fortély)) { kijelöl(i); return; } // nem billenthető → sima tap
    onToggleNegál(fortély);
    d.reset();
  };
  const { pressProps } = useLongPress<number>(negál, kijelöl);

  return (
    <PopupOverlay className="kep-prompt vallas-picker" onClose={() => setPicker(null)}>
      <label className="kep-prompt-label-bold-mb">Kiterjesztő fortélyok</label>
      <div className="kep-prompt-flex-col-list">
        <button type="button" className={`he-field-btn${kitek.size === 0 ? ' vallas-active' : ''}`} onClick={d.váltás(() => setKitek(new Set()))}>
          Törzstudás része <Ikon név="pipa" className="kep-proba-torzs-pipa" />
        </button>
        {kiterjesztesek.map((kit, i) => (
          <button key={i} type="button" className={`he-field-btn${kitek.has(i) ? ' vallas-active' : ''}`} {...pressProps(i)}>
            {kit.név} <KitPottyok kit={kit} fok={kitFok(kit)} />
            {többszörösNevek.has(kit.fortély) && <span className="kep-proba-kit-longpress" title="Hosszú nyomás: teljesül/nem teljesül">⤺</span>}
          </button>
        ))}
      </div>
    </PopupOverlay>
  );
}

/** Helyzetfüggő módosítók; a row eased by a fortély shows the old → new value. */
function KepzettsegSzitPicker({ k: { props: { próbaEnyhítések }, szit, á, d, setPicker } }: Props) {
  function sor(s: ModositoSor, kategória: string) {
    const { érték: enyhített, immunis } = enyhítettSorRészletes(próbaEnyhítések, kategória, s);
    const új = immunis ? 0 : enyhített;
    if (!immunis && enyhített === s.érték) return { érték: előjeles(s.érték), leírás: s.leírás, className: szitSzín(s.érték) };
    return {
      érték: <><span className="kep-proba-szit-old">{s.érték}</span><span className="kep-proba-szit-arrow">→</span><span className="kep-proba-szit-new">{új}</span></>,
      leírás: s.leírás,
      className: 'kep-proba-szit-enyhitett',
    };
  }
  return <SzitPicker {...szit} összeg={á.szitModÖsszeg} sor={sor} onClose={() => { setPicker(null); d.reset(); }} />;
}

/** Helyettesítés: another skill at a reduced level. */
function HelyettesitesPicker({ k: { props, helyettesítés, setHelyettesítés, d, setPicker } }: Props) {
  const { képzettségek, képzettségKulcs, kepzettsegDefs, próba: { helyettesítés: szabály } } = props;
  const választ = (kulcs: string | null) => { setHelyettesítés(kulcs); d.reset(); setPicker(null); };
  const jelöltek = képzettségek.filter(kp => képzKulcs(kp) !== képzettségKulcs && kp.szint >= szabály.min_szint);
  return (
    <PopupOverlay className="kep-prompt vallas-picker kep-proba-valaszto kep-proba-hely-popup" onClose={() => setPicker(null)}>
      <label className="kep-prompt-label-bold-mb">Helyettesítés</label>
      <div className="kep-prompt-flex-col-list">
        <button type="button" className={`he-field-btn${!helyettesítés ? ' vallas-active' : ''}`} onClick={() => választ(null)}>Nincs helyettesítés</button>
        {jelöltek.map(kp => {
          const kulcs = képzKulcs(kp);
          return (
            <button key={kulcs} type="button" className={`he-field-btn${helyettesítés === kulcs ? ' vallas-active' : ''}`} onClick={() => választ(kulcs)}>
              {képzettségNév(kp, { kepzettsegDefs })} <span className="kep-proba-hely-szint">({kp.szint} → {helyettesítésSzint(kp.szint, szabály)})</span>
            </button>
          );
        })}
      </div>
    </PopupOverlay>
  );
}

function VallalasPicker({ k: { props: { próba: { vállalás: szabály } }, á, d, vállalás, setVállalás, setPicker } }: Props) {
  return (
    <ProbaSzamPicker cím="Vállalás" max={szabály.max} érték={vállalás} tiltott={n => n > á.maxVállalás}
      felirat={n => (n === 0 ? 'Nincs vállalás' : `V${n} (+${n} szint, k${szabály.kocka} ≤ ${n}: Kritikus hiba)`)}
      onValaszt={n => { setVállalás(n); d.reset(); }} onClose={() => setPicker(null)} />
  );
}

/** A Képzettségpróba popup nyitott alpickere. */
export function KepzettsegProbaPickers({ k }: Props) {
  const { props: { képzettségNév: cím, dobásKomment, próba }, picker, setPicker, v, d, setVállalás } = k;
  switch (picker) {
    case 'kit': return <KitPicker k={k} />;
    case 'szit': return <KepzettsegSzitPicker k={k} />;
    case 'hely': return <HelyettesitesPicker k={k} />;
    case 'vállalás': return <VallalasPicker k={k} />;
    case 'összetett':
      return (
        <OsszetettPicker max={próba.összetett_max_másodlagos} érték={v.választás.összetettDb}
          onValaszt={n => { v.setÖsszetettDb(n); setVállalás(0); d.reset(); }} onClose={() => setPicker(null)} />
      );
    case 'info':
      return (
        <PopupOverlay className="kep-prompt kep-proba-info-popup" onClose={() => setPicker(null)}>
          <label className="kep-prompt-label-bold-mb">{cím} - próbadobás</label>
          <div className="kep-proba-info-body">
            {dobásKomment.map((komment, i) => <p key={i} className="kep-proba-info-line">{komment.line}</p>)}
          </div>
        </PopupOverlay>
      );
    case null: return null;
  }
}
