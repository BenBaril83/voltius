/** Pure decisions for showing two terminal sessions side by side on a large iPad (no DOM). */

export type SessionPair = readonly [string, string];

/**
 * The pair to show, left to right in chip order, or null for a single pane: the window is too
 * narrow, one of the two has closed, or the active session is outside the pair. The pair itself
 * stays chosen, so it comes back when the window grows again or one of its sessions is picked.
 */
export function shownPair(
  pair: SessionPair | null,
  ids: readonly string[],
  activeId: string | null,
  expanded: boolean,
): SessionPair | null {
  if (!expanded || !pair || !activeId || !pair.includes(activeId)) return null;
  const [a, b] = pair.map((id) => ids.indexOf(id));
  if (a < 0 || b < 0) return null;
  return a < b ? pair : [pair[1], pair[0]];
}
