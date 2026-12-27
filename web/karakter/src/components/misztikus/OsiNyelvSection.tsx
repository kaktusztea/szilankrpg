import type { Kepzettseg } from '../../engine/types';
import { képzKulcs } from '../../engine/azonosito';
import type { SectionContext } from './types';
import { Ikon } from '../common/Ikon';
import { SectionRow } from './SectionRow';
import { MAX_AZONOS_KÉPZETTSÉG } from '../../ui-constants';

interface Props {
  ctx: SectionContext;
  ősiNyelvek: Kepzettseg[];
  onAdd: () => void;
  onHint: (msg: string) => void;
}

export function ŐsiNyelvSection({ ctx, ősiNyelvek, onAdd, onHint }: Props) {
  if (ctx.gameMode && ősiNyelvek.length === 0) return null;
  const maxed = ősiNyelvek.length >= MAX_AZONOS_KÉPZETTSÉG;

  return (
    <section className="miszt-section">
      <h3 className="miszt-section-title">
        Ősi nyelv ismerete
        {!ctx.gameMode && (
          <button type="button" className={`csoport-uj-btn miszt-uj${maxed ? ' he-add-disabled' : ''}`} title="Ősi nyelv ismerete" aria-label="Ősi nyelv ismerete"
            onClick={() => maxed ? onHint(`Ebből a képzettségből max ${MAX_AZONOS_KÉPZETTSÉG} darab vehető fel!`) : onAdd()}><Ikon név="új" /></button>
        )}
      </h3>
      {ősiNyelvek.map(k => (
        <SectionRow key={képzKulcs(k)} ctx={ctx} kulcs={képzKulcs(k)} szint={k.szint} />
      ))}
    </section>
  );
}
