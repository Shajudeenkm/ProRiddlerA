// useLenis.js — Smooth scroll with Lenis library.
// Mounted once at app root via Layout component.
// Modals can opt out by adding data-lenis-prevent attribute.

import { useEffect } from 'react';
import Lenis from 'lenis';

export function useLenis() {
  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      // Lenis automatically respects elements with [data-lenis-prevent]
      // and stops smooth scroll inside them (modals, dropdowns, etc.)
    });

    function raf(time) {
      lenis.raf(time);
      requestAnimationFrame(raf);
    }
    requestAnimationFrame(raf);

    return () => lenis.destroy();
  }, []);
}