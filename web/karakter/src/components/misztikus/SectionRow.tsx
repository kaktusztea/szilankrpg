import type { SectionContext } from './types';
import { MisztikusRow } from './MisztikusRow';

/** Row of a képzettség with everything it needs taken from the shared context. */
export function SectionRow({ ctx, kulcs, szint, canDelete = true, warning = false }: {
  ctx: SectionContext;
  kulcs: string;
  szint: number;
  canDelete?: boolean;
  warning?: boolean;
}) {
  const infoKey = `kep-${kulcs}`;
  return (
    <MisztikusRow
      név={ctx.név(kulcs)}
      szint={szint}
      maxSzint={ctx.maxSzint}
      warning={warning}
      gameMode={ctx.gameMode}
      infoOpen={ctx.infoTarget === infoKey}
      def={ctx.findDef(kulcs)}
      kit={ctx.kiterjesztesek[kulcs] ?? []}
      fortélyFokok={ctx.fortélyFokok}
      onInfoToggle={() => ctx.onInfoToggle(infoKey)}
      onEdit={() => ctx.onEdit(kulcs)}
      onDelete={canDelete ? () => ctx.onDelete(kulcs) : undefined}
    />
  );
}
