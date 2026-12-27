import { useState } from 'react';
import type { KepzettsegDef, KiterjesztesEntry } from '../engine/data-loader';
import { kattinthatóProps } from './a11y';
import { kiterjesztésCsoportok } from './kiterjesztes-csoport';
import { PopupOverlay } from './PopupOverlay';
import { RészletSor, SzituációLinkek } from './ReszletSorok';

interface Props {
  /** A karakter képzettség-eleme (többszörösnél): az elemhez kötött szituációk is megjelennek. */
  elem?: string;
  def: KepzettsegDef;
  kit: KiterjesztesEntry[];
  /** Felvett fortélyok fok-mapje szín-jelzéshez; ha undefined → nincs szín */
  fortélyFokok?: Record<string, number>;
}

export function KepzettsegDetails({ def, kit, fortélyFokok, elem }: Props) {
  const [popup, setPopup] = useState<KiterjesztesEntry | null>(null);
  const elemSzituációk = (elem && def.kapcsolódó_szituációk_elem?.[elem]) || [];

  return (
    <div className="info-panel">
      {def.primer && <div className="info-panel-row"><span className="info-panel-label">Primer</span></div>}
      <RészletSor felirat="Próba">{def.próba}</RészletSor>
      {def.domináns_tulajdonságok.length > 0 && (
        <RészletSor felirat="Domináns">{def.domináns_tulajdonságok.join(', ')}</RészletSor>
      )}
      <KiterjesztőFortélyok szint="normál" entries={kit.filter(k => k.típus !== 'erős')} fortélyFokok={fortélyFokok} onInfo={setPopup} />
      <KiterjesztőFortélyok szint="erős" entries={kit.filter(k => k.típus === 'erős')} fortélyFokok={fortélyFokok} onInfo={setPopup} />
      <SzituációLinkek szituációk={[...(def.kapcsolódó_szituációk ?? []), ...elemSzituációk]} />
      {popup && (
        <PopupOverlay className="kep-prompt kit-info-popup" onClose={() => setPopup(null)}>
          <div className="kit-info-cim">{popup.név}</div>
          <div className="kit-info-leiras">{popup.leírás}</div>
        </PopupOverlay>
      )}
    </div>
  );
}

/** `ikon`: suffix of the CSS classes (kit-szint-…, kit-dot-…). */
const SZINTEK = {
  normál: { felirat: 'Kiterjeszti Normál', ikon: 'normal' },
  erős: { felirat: 'Kiterjeszti Erős', ikon: 'eros' },
};

interface KiterjesztőProps {
  szint: keyof typeof SZINTEK;
  entries: KiterjesztesEntry[];
  fortélyFokok?: Record<string, number>;
  onInfo: (e: KiterjesztesEntry) => void;
}

/** The fortélyok that extend this képzettség. Names sharing a prefix are drawn together: "X: Y1, Y2, ...". */
function KiterjesztőFortélyok({ szint, entries, fortélyFokok, onInfo }: KiterjesztőProps) {
  if (entries.length === 0) return null;
  const { felirat, ikon } = SZINTEK[szint];

  return (
    <div className="info-panel-row kit-row">
      <span className="info-panel-label">
        <svg className={`kit-szint-ikon kit-szint-${ikon}`} viewBox="0 0 10 10" aria-hidden="true">
          <rect width="10" height="10" rx="2" />
        </svg>
        {felirat}
      </span>
      <span className="kit-lista">
        {kiterjesztésCsoportok(entries).map(({ előtag, tételek }) => {
          const nevek = tételek.map(({ kiterjesztés, név }) => (
            <KiterjesztőFortély key={kiterjesztés.fortély + név} kiterjesztés={kiterjesztés} név={név} szint={szint} fortélyFokok={fortélyFokok} onInfo={onInfo} />
          ));
          if (előtag === null) return nevek;
          return (
            <span key={előtag} className="kit-csoport">
              {' '}<span className="kit-csoport-cim">{előtag}:</span>
              <span className="kit-csoport-tetelek">{nevek}</span>
            </span>
          );
        })}
      </span>
    </div>
  );
}

/** One fortély. Coloured dot: taken = green, missing = yellow (normál) / red (erős), and the name of a missing one is dim. */
function KiterjesztőFortély({ kiterjesztés, név, szint, fortélyFokok, onInfo }: Omit<KiterjesztőProps, 'entries'> & { kiterjesztés: KiterjesztesEntry; név: string }) {
  const felvett = (fortélyFokok?.[kiterjesztés.fortély] ?? 0) > 0;
  const osztályok = [];
  if (fortélyFokok && !felvett) osztályok.push('kit-hiany');
  if (kiterjesztés.leírás) osztályok.push('kit-nev-info');

  return (
    <>{' '}<span className="kit-tetel">
      {fortélyFokok && (
        <span className={`kit-dot kit-dot-${felvett ? 'felvett' : SZINTEK[szint].ikon}`} role="img" aria-label={felvett ? 'felvett' : `hiányzó (${szint})`} />
      )}
      <span
        className={osztályok.join(' ') || undefined}
        title={kiterjesztés.leírás || undefined}
        {...(kiterjesztés.leírás ? kattinthatóProps(() => onInfo(kiterjesztés)) : {})}
      >
        {név}
      </span>
    </span></>
  );
}
