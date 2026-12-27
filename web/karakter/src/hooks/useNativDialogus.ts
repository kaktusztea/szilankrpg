import { useEffect, useRef } from 'react';
import { FEEDBACK_TIMEOUT_MS } from '../ui-constants';

/**
 * WORKAROUND: double-rAF-paint - runs `fn` only after the next paint, so a spinner is on screen
 * before the native file dialog blocks the page.
 */
export function kirajzolásUtán(fn: () => void): void {
  requestAnimationFrame(() => requestAnimationFrame(fn));
}

/**
 * While `aktív`: calls `onVége` at the next window event ('blur' = a native dialog took the focus,
 * 'focus' = the user came back from it), or after a fallback timeout when the event never fires.
 */
export function useNativDialogus(aktív: boolean, esemény: 'blur' | 'focus', onVége: () => void): void {
  const onVégeRef = useRef(onVége);
  onVégeRef.current = onVége;

  useEffect(() => {
    if (!aktív) return;
    const vége = () => onVégeRef.current();
    window.addEventListener(esemény, vége, { once: true });
    const időzítő = setTimeout(vége, FEEDBACK_TIMEOUT_MS);
    return () => {
      window.removeEventListener(esemény, vége);
      clearTimeout(időzítő);
    };
  }, [aktív, esemény]);
}
