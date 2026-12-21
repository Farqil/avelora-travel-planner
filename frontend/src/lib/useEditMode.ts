import { useCallback, useEffect, useRef, useState } from 'react';

// edit mode for one card: the pencil turns it on, a click anywhere outside turns it off
export function useEditMode<T extends HTMLElement = HTMLElement>(onExit?: () => void) {
  const ref = useRef<T>(null);
  const [on, setOn] = useState(false);
  // the latest onExit, so the listener never calls a stale one
  const exitRef = useRef(onExit);
  useEffect(() => {
    exitRef.current = onExit;
  });

  // leaves edit mode and lets the card reset its forms
  const exit = useCallback(() => {
    // blur the field being typed in first, so its own save-on-blur still runs
    const active = document.activeElement;
    if (active instanceof HTMLElement && ref.current?.contains(active)) active.blur();
    setOn(false);
    exitRef.current?.();
  }, []);

  // a click outside the card (but not on the confirm dialog or a toast) ends editing
  useEffect(() => {
    if (!on) return;
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Element;
      if (ref.current?.contains(target) || target.closest?.('dialog, .toasts')) return;
      exit();
    }
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [on, exit]);

  const toggle = useCallback(() => (on ? exit() : setOn(true)), [on, exit]);
  return { ref, on, toggle, exit };
}
