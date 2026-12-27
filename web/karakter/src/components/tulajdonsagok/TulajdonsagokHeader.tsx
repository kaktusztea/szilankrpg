import { useState, type ReactNode } from 'react';
import { Ikon } from '../common/Ikon';
import { ListaPicker } from '../picker/ListaPicker';
import type { GameData } from '../../engine/data-loader';
import type { Karakter, Tulajdonsagok } from '../../engine/types';
import { tulajdonságPontok } from '../../engine/keret/szabalyhuseg';
import { TulajdonsagCell } from './TulajdonsagCell';

interface Props {
  data: GameData;
  gameMode: boolean;
  karakter: Karakter;
  setTul: (key: keyof Tulajdonsagok, val: number) => void;
  setJk: (v: boolean) => void;
  setFaj: (v: string) => void;
  setAnyanyelv: (v: string) => void;
  /** Editors of the simple fields (see TulajdonsagokPopups). */
  onPopup: (fajta: 'nevek' | 'tsz' | 'kor' | 'játékos') => void;
  onOpenElotortenet: () => void;
}

export function TulajdonsagokHeader(props: Props) {
  const { data, gameMode, karakter, setTul } = props;
  return (
    <>
      {gameMode ? <JátékFejléc karakter={karakter} /> : <SzerkesztőFejléc {...props} />}
      <div className="tul-grid">
        {(data.konstansok.tulajdonság_sorrend as (keyof Tulajdonsagok)[]).map(key => (
          <TulajdonsagCell key={key} data={data} karakter={karakter} név={key} gameMode={gameMode} onChange={v => setTul(key, v)} />
        ))}
      </div>
    </>
  );
}

/** "Label: value" box; opens its editor on tap when it has one. */
function Adat({ felirat, className, onClick, children }: { felirat: string; className: string; onClick?: () => void; children: ReactNode }) {
  return (
    <div className={className} onClick={onClick}>
      <span className="tul-header-label">{felirat}:</span> <strong>{children}</strong>
    </div>
  );
}

function JátékFejléc({ karakter }: { karakter: Karakter }) {
  return (
    <div className="tul-header tul-header-col">
      <Adat felirat="Név" className="tul-header-box tul-header-full">{`${karakter.név} (${karakter.hátterek.faj}, ${karakter.kor})`}</Adat>
      <Adat felirat="Szint" className="tul-header-box">{karakter.tsz}</Adat>
    </div>
  );
}

function SzerkesztőFejléc({ data, karakter, setJk, setFaj, setAnyanyelv, onPopup, onOpenElotortenet }: Props) {
  const [picker, setPicker] = useState<'faj' | 'anyanyelv' | null>(null);
  const { név, becenév, játékos, tsz, kor, anyanyelv, jk, hátterek: { faj } } = karakter;
  const { elköltött, keret } = tulajdonságPontok(data, karakter.tulajdonságok, tsz);
  const opciók = (nevek: string[]) => nevek.map(n => ({ érték: n, név: n }));

  return (
    <>
      <div className="tul-header tul-header-col">
        <div className="tul-header-box tul-header-full tul-becenev-row" onClick={() => onPopup('nevek')}>
          <span><span className="tul-header-label">Becenév:</span> <strong>{becenév || '-'}</strong></span>
          {/* One two-part capsule: Előtörténet | JK/NJK toggle */}
          <span className="tul-becenev-kapszula">
            <button type="button" className="tul-kapszula-resz tul-kapszula-elotortenet" title="Előtörténet" aria-label="Előtörténet"
              onClick={e => { e.stopPropagation(); onOpenElotortenet(); }}><Ikon név="előtörténet" méret={16} /></button>
            <button type="button" className={`tul-kapszula-resz tul-kapszula-jk${jk ? ' jk' : ''}`} title="JK / NJK váltás"
              onClick={e => { e.stopPropagation(); setJk(!jk); }}>{jk ? 'JK' : 'NJK'}</button>
          </span>
        </div>
        <div className="tul-header-two-col">
          <Adat felirat="Név" className="tul-header-box tul-header-flex1" onClick={() => onPopup('nevek')}>{név}</Adat>
          <Adat felirat="Szint" className="tul-header-box" onClick={() => onPopup('tsz')}>{tsz}</Adat>
        </div>
      </div>

      <div className="tul-faj-kor-row">
        <Adat felirat="Faj" className="tul-faj-row" onClick={() => setPicker('faj')}>{faj}</Adat>
        <Adat felirat="Kor" className="tul-faj-row" onClick={() => onPopup('kor')}>{kor}</Adat>
      </div>
      <Adat felirat="Anyanyelv" className="tul-faj-row" onClick={() => setPicker('anyanyelv')}>{anyanyelv || '-'}</Adat>
      {picker === 'faj' && (
        <ListaPicker title="Faj" aktív={faj} opciók={opciók(data.fajNevek)} onVálaszt={setFaj} onClose={() => setPicker(null)} />
      )}
      {picker === 'anyanyelv' && (
        <ListaPicker title="Anyanyelv" aktív={anyanyelv} onVálaszt={setAnyanyelv} onClose={() => setPicker(null)}
          opciók={opciók(data.nyelvek.map(n => n.név).sort((a, b) => a.localeCompare(b, 'hu')))} />
      )}
      <Adat felirat="Játékos" className="tul-header-box" onClick={() => onPopup('játékos')}>{játékos || '-'}</Adat>

      <div className={`tul-pont-bar tul-pont-bar-styled${elköltött > keret ? ' he-error' : ''}`}>
        <span>Tulajdonság pontok: {elköltött}/{keret}</span>
      </div>
    </>
  );
}
