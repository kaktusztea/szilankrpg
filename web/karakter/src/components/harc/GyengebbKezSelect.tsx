import { jobbFegyver } from '../../engine/fegyver-id';
import { useEffect } from 'react';
import type { HarcBaseProps } from './types';
import type { Karakter, Session } from '../../engine/types';
import type { GameData } from '../../engine/data-loader';
import { buildPajzsFegyverNév } from '../../engine/utils';
import { getFegyverhossz, isHárító, isPusztaKéz, type FegyverOpció } from '../../engine/harc/fegyver-helpers';
import { EGYFEGYVERES } from '../../engine/taktika/helyzet-helpers';
import { FegyverSelectField } from './FegyverSelectField';
import { lookupFegyver } from '../../engine/lookup';

function getKétkezesBalOpciók(
  fegyverOpciók: FegyverOpció[],
  karakter: Karakter,
  data: GameData,
  session: Session,
): FegyverOpció[] {
  const jobb = jobbFegyver(karakter, session);
  return fegyverOpciók.filter(f => {
    const alap = karakter.fegyverek.find(x => x.id === f.id)?.alap;
    if (!alap || isPusztaKéz(alap)) return false;
    const fDef = lookupFegyver(data.fegyverek, alap);
    if (isHárító(fDef)) return false;
    return !jobb || (fDef?.fegyverhossz ?? 0) <= getFegyverhossz(data, jobb.alap);
  });
}

type Props = Pick<HarcBaseProps, 'data' | 'karakter' | 'session' | 'setSession'> & { fegyverOpciók: FegyverOpció[] };

export function GyengebbKezSelect({ data, karakter, session, setSession, fegyverOpciók }: Props) {
  if (session.fegyverfogás === 'fegyver_pajzs') {
    const pajzsNév = buildPajzsFegyverNév(karakter) ?? 'Pajzs';
    return (
      <div className="aktiv-field-btn">
        <span className="aktiv-field-label">Gyengébb kéz</span>
        <strong className="aktiv-field-select">{pajzsNév}</strong>
      </div>
    );
  }

  if (session.fegyverfogás === 'fegyver_hárító') {
    return <HáritóSelect data={data} karakter={karakter} session={session} setSession={setSession} />;
  }

  return <KétkezesBalSelect data={data} karakter={karakter} session={session} setSession={setSession} fegyverOpciók={fegyverOpciók} />;
}

function HáritóSelect({ data, karakter, session, setSession }: Pick<HarcBaseProps, 'data' | 'karakter' | 'session' | 'setSession'>) {
  const háritók = karakter.fegyverek.filter(fp => !fp.hely && isHárító(lookupFegyver(data.fegyverek, fp.alap)));

  const validId = (háritók.find(h => h.id === session.aktív_fegyver_bal) ?? háritók[0])?.id ?? '';

  useEffect(() => {
    if (validId !== session.aktív_fegyver_bal) {
      setSession(s => ({ ...s, aktív_fegyver_bal: validId }));
    }
  }, [validId, session.aktív_fegyver_bal, setSession]);

  if (háritók.length > 1) {
    return (
      <FegyverSelectField label="Gyengébb kéz" selectedId={validId}
        options={háritók.map(h => ({ név: h.alap, id: h.id }))}
        onChange={id => setSession(s => ({ ...s, aktív_fegyver_bal: id }))} />
    );
  }
  // Single (or no) parrying weapon: nothing to choose, plain value
  return (
    <div className="aktiv-field-btn">
      <span className="aktiv-field-label">Gyengébb kéz</span>
      <strong className="aktiv-field-select">{háritók[0]?.alap ?? 'Hárítófegyver'}</strong>
    </div>
  );
}

function KétkezesBalSelect({ data, karakter, session, setSession, fegyverOpciók }: Props) {
  const filteredBal = getKétkezesBalOpciók(fegyverOpciók, karakter, data, session);

  const validId = (filteredBal.find(f => f.id === session.aktív_fegyver_bal) ?? filteredBal.find(f => !f.disabled))?.id ?? '';

  useEffect(() => {
    if (validId === session.aktív_fegyver_bal) return;
    setSession(s => validId === ''
      ? { ...s, ...EGYFEGYVERES }
      : { ...s, aktív_fegyver_bal: validId });
  }, [validId, session.aktív_fegyver_bal, setSession]);

  if (filteredBal.length === 0) return null;

  return (
    <FegyverSelectField
      label="Gyengébb kéz"
      selectedId={validId}
      options={filteredBal}
      onChange={id => setSession(s => ({ ...s, aktív_fegyver_bal: id }))}
    />
  );
}
