import { useEffect, useRef } from 'react';
import { escapeVeremre, legfelsőPopup } from './escape-verem';

/** Calls `onClose` on Escape while the popup is active and is the top-most one. */
export function useEscapeClose(active: boolean, onClose: () => void) {
  const token = useRef<object>({});
  // The latest callback, so that a new one at a render does not move the popup in the stack.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!active) return;
    const levesz = escapeVeremre(token.current);
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Escape' || !legfelsőPopup(token.current)) return;
      e.stopPropagation();
      onCloseRef.current();
    }
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      levesz();
    };
  }, [active]);
}
