import { useCallback, useSyncExternalStore } from "react";

/**
 * M3 "medium" window class and up (600 dp and wider): iPad in any orientation or
 * in Split View at half the screen or more, Android tablets, and phones in landscape.
 * The mobile shell then puts its navigation in a side rail instead of a bottom bar
 * and keeps lists and forms at a readable width.
 */
export const WIDE_LAYOUT_QUERY = "(min-width: 600px)";

/**
 * M3 "large" window class (1024 dp and wider): a full-screen 11" or 13" iPad in landscape,
 * or the 13" one in portrait. Wide enough for two terminals side by side.
 */
export const EXPANDED_LAYOUT_QUERY = "(min-width: 1024px)";

const hasMatchMedia = () => typeof matchMedia === "function";

/** Follows one media query; false where matchMedia doesn't exist (tests, SSR). */
function useMediaQuery(query: string): boolean {
  const subscribe = useCallback((onChange: () => void) => {
    if (!hasMatchMedia()) return () => undefined;
    const mql = matchMedia(query);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, [query]);
  return useSyncExternalStore(subscribe, () => hasMatchMedia() && matchMedia(query).matches, () => false);
}

/** True while the window is wide enough for the rail layout; follows Split View and rotation. */
export function useWideLayout(): boolean {
  return useMediaQuery(WIDE_LAYOUT_QUERY);
}

/** True while the window is wide enough for two terminals side by side. */
export function useExpandedLayout(): boolean {
  return useMediaQuery(EXPANDED_LAYOUT_QUERY);
}
