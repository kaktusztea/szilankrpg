import { useState } from 'react';
import { tulajdonságPróbaÁllapot, type TulajdonságPróbaKontextus } from '../../engine/proba/proba-allapot';
import { tulLabel } from '../../engine/proba/proba-common';
import { előjeles } from '../../engine/utils';
import { SzitPickerKeret, SzitSor, szitSzín } from '../dobas/SzitPicker';
import { PopupOverlay } from '../PopupOverlay';
import { CelszamOszlop, ErzekSor, OsszetettChip, OsszetettPicker, ProbaDobasSzekcio, ProbaEhBlokk, ProbaFejlec, SzitKapszula } from './ProbaReszek';
import { useProbaDobas } from './useProbaDobas';
import { usePróbaVálasztás } from './useProbaValasztas';
import './proba.css';

interface Props extends TulajdonságPróbaKontextus {
  onClose: () => void;
}

/** Tulajdonságpróba dobás popup (Játék mód): Tulajdonság + k6 vs célszám (§37.1). */
export function TulajdonsagProbaPopup({ onClose, ...kontextus }: Props) {
  const { próba, fortélyBónuszok, érték } = kontextus;
  const p = próba.tulajdonság;
  const v = usePróbaVálasztás();
  const { összetettDb, nehézség, ellenpróba } = v.választás;
  // Bekapcsolt fortély-bónuszok (a helyzetet a játékos/KM dönti el): a dobás alapértékéhez adódnak.
  const [bónuszBe, setBónuszBe] = useState<boolean[]>(() => fortélyBónuszok.map(() => false));
  const [nyitott, setNyitott] = useState<'szit' | 'összetett' | null>(null);

  // The rules part - shared with the headless sim (engine/proba/proba-allapot.ts).
  const á = tulajdonságPróbaÁllapot(kontextus, { ...v.választás, bónuszBe });
  const { bónusz } = á;
  const d = useProbaDobas({ bázis: á.bázis, ehSzint: á.ehSzint, kocka: p.kocka, nehézség, összetettDb, másodlagosLevonás: p.másodlagos_levonás });
  const label = tulLabel(kontextus.tulajdonságNév);

  return (
    <PopupOverlay onClose={onClose}>
      <div className="kep-proba-popup">
        <ProbaFejlec cím="Tulajdonságpróba" vanEredmény={d.vanEredmény} onReset={d.reset} onClose={onClose} />
        <div className="kep-proba-subtitle">
          {label} ({érték}){bónusz !== 0 && ` + ${bónusz} (fortély)`}
          <OsszetettChip db={összetettDb} ellenpróba={ellenpróba} vanEredmény={d.vanEredmény} onClick={() => setNyitott('összetett')} />
        </div>

        <CelszamOszlop v={v} d={d} nehézségek={p.nehézségek} className="kep-proba-celszam-nagy" />

        {!d.vanEredmény && <>
          {fortélyBónuszok.length > 0 && (
            <div className="kep-proba-kapszulak">
              <SzitKapszula egysoros összeg={bónusz} onClick={() => setNyitott('szit')} />
            </div>
          )}
          {á.érzékek.érintett.length > 0 && (
            <ErzekSor érzékek={á.érzékek} érzék={á.érzék} onVálaszt={é => d.váltás(() => v.setÉrzék(é))()} />
          )}
          <ProbaEhBlokk v={v} d={d} á={á} />
        </>}

        <ProbaDobasSzekcio d={d} á={á} választás={v.választás} nehézség={nehézség} kocka={p.kocka}
          kiemeltKülönbség={p.kiemelt_különbség} alapLabel={label} />
      </div>

      {nyitott === 'összetett' && (
        <OsszetettPicker max={próba.összetett_max_másodlagos} érték={összetettDb}
          onValaszt={n => { v.setÖsszetettDb(n); d.reset(); }} onClose={() => setNyitott(null)} />
      )}

      {nyitott === 'szit' && (
        <SzitPickerKeret összeg={bónusz} onClose={() => setNyitott(null)}>
          <div className="kep-proba-szit-items">
            {fortélyBónuszok.map((b, i) => (
              <SzitSor key={i} érték={előjeles(b.érték)} leírás={b.leírás} aktív={bónuszBe[i]} className={szitSzín(b.érték)}
                onClick={d.váltás(() => setBónuszBe(be => be.map((x, j) => (j === i ? !x : x))))} />
            ))}
          </div>
        </SzitPickerKeret>
      )}
    </PopupOverlay>
  );
}
