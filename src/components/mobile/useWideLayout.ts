import { useSyncExternalStore } from "react";

/**
 * M3 "medium" window class and up (600 dp and wider): iPad in any orientation or
 * in Split View at half the screen or more, Android tablets, and phones in landscape.
 * The mobile shell then puts its navigation in a side rail instead of a bottom bar
 * and keeps lists and forms at a readable width.
 */
export const WIDE_LAYOUT_QUERY = "(min-width: 600px)";

const hasMatchMedia = () => typeof matchMedia === "function";

function subscribe(onChange: () => void): () => void {
  if (!hasMatchMedia()) return () => undefined;
  const mql = matchMedia(WIDE_LAYOUT_QUERY);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}

const isWide = () => hasMatchMedia() && matchMedia(WIDE_LAYOUT_QUERY).matches;

/** True while the window is wide enough for the rail layout; follows Split View and rotation. */
export function useWideLayout(): boolean {
  return useSyncExternalStore(subscribe, isWide, () => false);
}
