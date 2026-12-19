import { vi } from "vitest";

/** Stubs matchMedia: a query matches while `matches(query)` says so. `change()` tells every
 *  listener to read again, the way a rotation or a Split View resize would. Undo with
 *  vi.unstubAllGlobals. */
export function stubMatchMedia(matches: (query: string) => boolean): { change: () => void } {
  const listeners = new Set<() => void>();
  vi.stubGlobal("matchMedia", (query: string) => ({
    get matches() { return matches(query); },
    addEventListener: (_: string, cb: () => void) => listeners.add(cb),
    removeEventListener: (_: string, cb: () => void) => listeners.delete(cb),
  }));
  return { change: () => listeners.forEach((cb) => cb()) };
}
