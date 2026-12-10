import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Which ends of a horizontal strip hide content, kept current on scroll and
 * whenever the strip or one of its items changes size: a count chip that
 * appears widens a tab, a longer language widens all of them.
 */
export function useScrollEdges<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [edges, setEdges] = useState({ start: false, end: false });

  useEffect(() => {
    const strip = ref.current;
    if (!strip) return;
    const update = () => {
      const start = strip.scrollLeft > 1;
      const end = strip.scrollLeft + strip.clientWidth < strip.scrollWidth - 1;
      setEdges((prev) => (prev.start === start && prev.end === end ? prev : { start, end }));
    };
    const resize = new ResizeObserver(update);
    const observe = () => {
      resize.disconnect();
      resize.observe(strip);
      for (const item of Array.from(strip.children)) resize.observe(item);
      update();
    };
    // Items added or removed (a tab behind a permission) are observed too.
    const mutations = new MutationObserver(observe);
    mutations.observe(strip, { childList: true });
    observe();
    strip.addEventListener('scroll', update, { passive: true });
    return () => {
      strip.removeEventListener('scroll', update);
      mutations.disconnect();
      resize.disconnect();
    };
  }, []);

  /** Scrolls most of a visible width towards one end. */
  const scrollPage = useCallback((direction: 1 | -1) => {
    const strip = ref.current;
    if (!strip) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    strip.scrollBy({
      left: direction * strip.clientWidth * 0.7,
      behavior: reduced ? 'auto' : 'smooth',
    });
  }, []);

  return { ref, ...edges, scrollPage };
}
