import type { TéDobás } from '../../engine/types';

/**
 * Attack roll history as a mini table: one column per roll (oldest → newest, newest on the right), rows TÉ / SP / VÉ.
 * The SP and VÉ rows appear only if at least one roll has that value.
 */
export function TeHistory({ dobások }: { /** Newest first (as stored in the session). */ dobások: TéDobás[] }) {
  if (dobások.length === 0) return null;
  const oszlopok = [...dobások].reverse();
  const sorok = [
    { fej: 'TÉ', className: 'te-history-te ', érték: (d: TéDobás) => d.té },
    { fej: 'SP', className: '', érték: (d: TéDobás) => d.sp },
    { fej: 'VÉ', className: 'te-history-ve ', érték: (d: TéDobás) => (d.vé_csökkentés != null ? `−${d.vé_csökkentés}` : undefined) },
  ].filter(({ fej, érték }) => fej === 'TÉ' || oszlopok.some(d => érték(d) != null));

  // Cells are placed explicitly so the column separators (spanning every row) don't disturb auto-placement.
  const hely = (oszlop: number, sor: number) => ({ '--oszlop': oszlop, '--sor': sor });
  // `kor` = age of the roll (0 = newest) drives the fading.
  const kor = (i: number) => oszlopok.length - 1 - i;
  return (
    <div className="te-history" style={{ '--oszlopok': oszlopok.length, '--sorok': sorok.length }}>
      {sorok.flatMap(({ fej, className, érték }, s) => [
        <span key={fej} className={fej === 'VÉ' ? 'te-history-fej te-history-ve' : 'te-history-fej'} style={hely(1, s + 1)}>{fej}</span>,
        ...oszlopok.map((d, i) => (
          <span key={fej + i} className={`${className}te-history-oszlop-${kor(i)}`} style={hely(i + 2, s + 1)}>{érték(d) ?? '-'}</span>
        )),
      ])}
      {/* Vertical separators between roll columns (outside the fading column classes: constant color) */}
      {oszlopok.slice(1).map((_, i) => (
        <span key={i} className="te-history-vonal" aria-hidden="true" style={{ '--oszlop': i + 3 }} />
      ))}
    </div>
  );
}
