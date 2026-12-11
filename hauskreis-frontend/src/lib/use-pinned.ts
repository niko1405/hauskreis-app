'use client';

/**
 * Ob eine `sticky`-Zeile gerade oben klebt.
 *
 * Archiv und Hilfe behalten ihre Kategorien beim Scrollen oben. In Ruhe liegt
 * die Zeile durchsichtig über dem Ende des Kopfs; erst wenn sie klebt, braucht
 * sie eine Fläche und einen Haarstrich. Gefragt wird die Zeile selbst: `sticky`
 * hält sie bei 0, sobald sie dort ankommt — gedrosselt auf ein Bild wie in
 * `use-header-scroll.ts`.
 */
import { useEffect, useState, type RefObject } from 'react';

export function usePinned(ref: RefObject<HTMLElement | null>): boolean {
  const [pinned, setPinned] = useState(false);

  useEffect(() => {
    let frame = 0;

    const read = () => {
      frame = 0;
      const element = ref.current;
      if (!element) return;
      setPinned(Math.abs(element.getBoundingClientRect().top) < 1);
    };

    const onScroll = () => {
      if (frame !== 0) return;
      frame = requestAnimationFrame(read);
    };

    read();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame !== 0) cancelAnimationFrame(frame);
    };
  }, [ref]);

  return pinned;
}
