import { balFegyver, jobbFegyver } from '../../engine/fegyver-id';
import { useState } from 'react';
import type { HarcBaseProps } from './types';
import { kétkezesHosszMegfelel, kétkezesKövetelményHiány } from '../../engine/ketkezes';
import type { Karakter, Session } from '../../engine/types';
import type { GameData } from '../../engine/data-loader';
import { buildFegyverOpciók, getFegyverhossz, kétkezesLehetséges, isHárító, isPusztaKéz, type FegyverOpció } from '../../engine/harc/fegyver-helpers';
import { UgyesebbKezSelect } from './UgyesebbKezSelect';
import { GyengebbKezSelect } from './GyengebbKezSelect';
import { SessionToggles } from './SessionToggles';
import { lookupFegyver } from '../../engine/lookup';
import { Ikon } from '../common/Ikon';
import { buildPajzsFegyverNév, fortélyToggleAktív } from '../../engine/utils';
import { fegyverviszonyBeállít, sessionFegyverviszony } from '../../engine/taktika/helyzet-helpers';
import { PickerOverlay } from '../picker/PickerOverlay';
import { kattinthatóProps } from '../a11y';
import { fegyverhátrányosExtrák } from '../../engine/effekt';
import { FegyverviszonyInfo } from './FegyverviszonyInfo';
import { FV_CLS, FV_NÉV, FV_SORREND } from '../picker/HelyzetPickerPopup';

function hasMásikFegyverfogás(data: GameData, karakter: Karakter, session: Session): boolean {
  const opciók = data.konstansok.fegyverfogás_opciók as { id: string }[];
  const aktív = session.fegyverfogás || 'egyfegyveres';
  const jobbFp = jobbFegyver(karakter, session);
  if (!jobbFp || isPusztaKéz(jobbFp.alap)) return false;

  const jobbDef = lookupFegyver(data.fegyverek, jobbFp.alap);
  const kétkezes = jobbDef?.módok.some(m => m.Forgatás === 'kétkezes') ?? false;

  return opciók.some(opt => {
    if (opt.id === aktív) return false;
    if (kétkezes && opt.id !== 'egyfegyveres') return false;
    if (opt.id === 'fegyver_pajzs') return !!karakter.pajzs?.méret && !karakter.pajzs.hely;
    if (opt.id === 'fegyver_hárító') {
      return karakter.fegyverek.some(fp => !fp.hely && isHárító(lookupFegyver(data.fegyverek, fp.alap)))
        && karakter.fortélyok.some(f => f.id === 'hárítófegyver_használat' && f.fok > 0);
    }
    if (opt.id === 'kétkezes') {
      return kétkezesLehetséges(data, karakter, jobbFp.id);
    }
    return true;
  });
}

interface Props extends Pick<HarcBaseProps, 'data' | 'karakter' | 'session' | 'setSession' | 'pushUndo'> {
  onShowFegyverfogás: () => void;
  páncélMGT: number;
  showHint: (msg: string) => void;
  gameMode?: boolean;
}

/** One-line summary of the weapon setup: "Jobb + Bal" and "Fogás · Páncél: Igen · H. akrobatika: Nem". */
function összegzés(data: GameData, karakter: Karakter, session: Session, fegyverOpciók: FegyverOpció[]) {
  const név = (id: string) => fegyverOpciók.find(f => f.id === id)?.név ?? 'Puszta kéz';
  const fogás = session.fegyverfogás || 'egyfegyveres';
  const bal = fogás === 'egyfegyveres' ? null
    : fogás === 'fegyver_pajzs' ? (buildPajzsFegyverNév(karakter) ?? 'Pajzs')
    : session.aktív_fegyver_bal ? név(session.aktív_fegyver_bal) : null;
  const fegyverek = bal ? `${név(session.aktív_fegyver)} + ${bal}` : név(session.aktív_fegyver);

  const opciók = data.konstansok.fegyverfogás_opciók as { id: string; név: string }[];
  // Egyfegyveres is the default: not worth showing in the summary
  const részek = fogás === 'egyfegyveres' ? [] : [opciók.find(o => o.id === fogás)?.név ?? fogás];
  const fv = sessionFegyverviszony(session, data);
  if (fv !== 'fegyverazonosság') részek.push(FV_NÉV[fv]);
  if (karakter.páncél.alap) részek.push(`Páncél: ${session.aktív_páncél ? 'Igen' : 'Nem'}`);
  // Session toggles the character actually has (SessionToggles stays mounted, so a disabled toggle is already forced off)
  for (const tf of data.fortelySummaries.filter(d => d.session_toggle)) {
    if (!karakter.fortélyok.some(f => f.id === tf.id && f.fok > 0)) continue;
    const rövid = tf.név.length > 14 ? tf.név.replace('Harci ', 'H. ') : tf.név;
    részek.push(`${rövid}: ${fortélyToggleAktív(session, tf.id) ? 'Igen' : 'Nem'}`);
  }
  return { fegyverek, részlet: részek.join(' · ') };
}

export function HarcFegyverSection({ data, karakter, session, setSession, pushUndo, onShowFegyverfogás, páncélMGT, showHint, gameMode }: Props) {
  const fegyverOpciók = buildFegyverOpciók(karakter, data);
  // Game mode on mobile: the setup rows collapse into a tappable summary line (CSS hides it on desktop).
  const [kinyitva, setKinyitva] = useState(false);
  const összecsukva = !!gameMode && !kinyitva;
  const össz = gameMode ? összegzés(data, karakter, session, fegyverOpciók) : null;

  // Kétkezes harc fortély harcmodor-követelményei a kézben lévő fegyverpárra (figyelmeztetés, nem tilt).
  const kétkezesHiány = kétkezesKövetelményHiány(karakter, session, data);
  const balFp = balFegyver(karakter, session);
  const kétkezesTúlHosszú = session.fegyverfogás === 'kétkezes' && !!balFp
    && !kétkezesHosszMegfelel(getFegyverhossz(data, jobbFegyver(karakter, session)?.alap ?? ''), getFegyverhossz(data, balFp.alap), data.konstansok);

  return (
    <div className={`harc-fegyver-section${összecsukva ? ' osszecsukva' : ''}`}>
      {össz && (
        <button type="button" className="harc-fegyver-osszegzo" aria-expanded={kinyitva} onClick={() => setKinyitva(k => !k)}>
          <span className="harc-fegyver-osszegzo-szoveg">
            <span className="harc-fegyver-osszegzo-fegyver">{össz.fegyverek}</span>
            {össz.részlet && <span className="harc-fegyver-osszegzo-reszlet">{össz.részlet}</span>}
          </span>
          <span className={`harc-fegyver-osszegzo-nyil${kinyitva ? ' nyitva' : ''}`} aria-hidden="true"><Ikon név="lenyit" méret={22} /></span>
        </button>
      )}
      <div className="harc-fegyver-row">
        <UgyesebbKezSelect data={data} karakter={karakter} session={session} setSession={setSession} pushUndo={pushUndo} fegyverOpciók={fegyverOpciók} />
        {session.fegyverfogás !== 'egyfegyveres' && (
          <GyengebbKezSelect data={data} karakter={karakter} session={session} setSession={setSession} fegyverOpciók={fegyverOpciók} />
        )}
      </div>
      <div className="harc-fegyver-row">
        <SessionToggles data={data} karakter={karakter} session={session} setSession={setSession} páncélMGT={páncélMGT} showHint={showHint} />
        <FegyverfogásButton data={data} karakter={karakter} session={session} onShowFegyverfogás={onShowFegyverfogás} />
        <PáncélToggle session={session} setSession={setSession} pushUndo={pushUndo} tiltás={!karakter.páncél.alap ? 'Nincs páncél (Harcértékek fül: Struktúra)' : karakter.páncél.hely ? 'A páncél külső tárolóban van (Felszerelés)' : undefined} />
        <FegyverviszonyButton data={data} karakter={karakter} session={session} setSession={setSession} pushUndo={pushUndo} />
      </div>
      {kétkezesHiány.length > 0 && (
        <div className="harc-ketkezes-warning" role="status">
          ⚠ Kétkezes harc követelmény: {kétkezesHiány.join('; ')}
        </div>
      )}
      {kétkezesTúlHosszú && (
        <div className="harc-ketkezes-warning" role="status">
          ⚠ Túl hosszú fegyverpár (max {data.konstansok.kétkezes_harc_max_fegyverhossz} / össz {data.konstansok.kétkezes_harc_max_össz_fegyverhossz}): a fegyverek TÉ és VÉ értéke 0
        </div>
      )}
    </div>
  );
}

function FegyverfogásButton({ data, karakter, session, onShowFegyverfogás }: Pick<HarcBaseProps, 'data' | 'karakter' | 'session'> & { onShowFegyverfogás: () => void }) {
  const opciók = data.konstansok.fegyverfogás_opciók as { id: string; név: string }[];
  const aktívNév = opciók.find(o => o.id === session.fegyverfogás)?.név ?? 'Egyfegyveres';
  const disabled = !hasMásikFegyverfogás(data, karakter, session);

  return (
    <button type="button" className={`aktiv-field-btn${disabled ? ' disabled' : ''}`} disabled={disabled} onClick={onShowFegyverfogás}>
      <span className="aktiv-field-label">Fegyverfogás</span>
      <strong>{aktívNév}</strong>
    </button>
  );
}

/** Fegyverviszony (md/064_02_03): the same session state as the Harci helyzet választó's Fegyverviszony group. */
function FegyverviszonyButton({ data, karakter, session, setSession, pushUndo }: Pick<HarcBaseProps, 'data' | 'karakter' | 'session' | 'setSession' | 'pushUndo'>) {
  const [nyitva, setNyitva] = useState(false);
  const fv = sessionFegyverviszony(session, data);
  const extrák = fegyverhátrányosExtrák(karakter, session, data);
  // div, not <button>: the info lightbulb is a button of its own (button in button is invalid HTML)
  return (
    <>
      <div className={`aktiv-field-btn${FV_CLS[fv]}`} {...kattinthatóProps(() => setNyitva(true))}>
        <span className="fv-label-sor">
          <span className="aktiv-field-label">Fegyverviszony</span>
          {extrák.length > 0 && <FegyverviszonyInfo extrák={extrák} />}
        </span>
        <strong>{FV_NÉV[fv]}</strong>
      </div>
      {nyitva && (
        <PickerOverlay title="Fegyverviszony" onClose={() => setNyitva(false)}>
          {FV_SORREND.map(id => (
            <button type="button" key={id} aria-pressed={fv === id}
              className={`aktiv-picker-item${FV_CLS[id]}${fv === id ? ' aktiv-picker-item-active-accent' : ''}`}
              onClick={() => {
                if (id !== fv) { pushUndo(`Fegyverviszony: ${FV_NÉV[id]}`, [{ field: 'session', prev: session }]); setSession(s => fegyverviszonyBeállít(s, id, data)); }
                setNyitva(false);
              }}>
              <span className="aktiv-picker-item-name">{FV_NÉV[id]}</span>
            </button>
          ))}
        </PickerOverlay>
      )}
    </>
  );
}

function PáncélToggle({ session, setSession, pushUndo, tiltás }: Pick<HarcBaseProps, 'session' | 'setSession' | 'pushUndo'> & { tiltás?: string }) {
  // No armour structure ("- nincs -") or it is in an outer container (`tiltás` = why): the chip is off and disabled; useFegyverInvalidation keeps aktív_páncél false.
  const on = !tiltás && session.aktív_páncél;
  return (
    <button type="button" className={`aktiv-field-btn aktiv-field-toggle${on ? ' on' : ''}${tiltás ? ' disabled' : ''}`} aria-pressed={on}
      disabled={!!tiltás} title={tiltás}
      onClick={() => { const next = { ...session, aktív_páncél: !session.aktív_páncél }; pushUndo(`Páncél: ${next.aktív_páncél ? 'Igen' : 'Nem'}`, [{ field: 'session', prev: session, ckey: 'aktív_páncél' }], next); setSession(s => ({ ...s, aktív_páncél: !s.aktív_páncél })); }}>
      <span className="aktiv-field-label">Páncél viselve</span>
      <strong>{on ? 'Igen' : 'Nem'}</strong>
    </button>
  );
}
