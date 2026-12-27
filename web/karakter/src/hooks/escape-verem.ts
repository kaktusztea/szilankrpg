/**
 * The popups open now that close on Escape, the top-most last. One key press closes only the top-most.
 * An entry is a stable token, not the `onClose` callback: that is a new function at every render.
 */
const verem: object[] = [];

/** Puts the popup on top; the returned function takes it off, wherever it is by then. */
export function escapeVeremre(token: object): () => void {
  verem.push(token);
  return () => {
    const index = verem.lastIndexOf(token);
    if (index !== -1) verem.splice(index, 1);
  };
}

/** Does this popup get the Escape? */
export function legfelsőPopup(token: object): boolean {
  return verem.at(-1) === token;
}

/**
 * Are popups nested (e.g. Felszerelés overlay → size picker)? Then the top-most one handles the Escape and the global
 * overlay handler (`useOverlays.closeTopmost`) must stand aside: it would close the whole chain.
 * shortcut: looks at the depth only, not at whose handler it is; give the entries an owner once an App overlay has more
 * than one Escape handler of its own and closing the top-most is not enough.
 */
export function nestedEscapeActive(): boolean {
  return verem.length >= 2;
}
