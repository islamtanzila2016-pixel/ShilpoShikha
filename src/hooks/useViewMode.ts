import { useCallback, useEffect, useState } from 'react';

const VIEW_KEY = 'shilposhikha-view';

/** True inside the Android preview frame (the app loaded in an iframe with ?frame=1). */
export const isEmbedded = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('frame');

function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const list = window.matchMedia(query);
    const update = () => setMatches(list.matches);
    update();
    list.addEventListener('change', update);
    return () => list.removeEventListener('change', update);
  }, [query]);
  return matches;
}

/**
 * Android preview vs. full-width view, remembered in this browser.
 * The phone frame is only drawn on screens wide enough to hold it; a real phone always gets the plain mobile layout.
 */
export function useViewMode() {
  const [isAndroidView, setAndroidView] = useState<boolean>(() => {
    try {
      return localStorage.getItem(VIEW_KEY) !== 'desktop';
    } catch {
      return true;
    }
  });
  const setIsAndroidView = useCallback((value: boolean) => {
    setAndroidView(value);
    try {
      localStorage.setItem(VIEW_KEY, value ? 'android' : 'desktop');
    } catch {
      /* private mode: the choice just isn't remembered */
    }
  }, []);
  const canShowFrame = useMediaQuery('(min-width: 640px)');
  return { isAndroidView, setIsAndroidView, showFrame: isAndroidView && canShowFrame && !isEmbedded };
}
