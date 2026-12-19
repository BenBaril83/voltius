/** Pure decisions for the mobile shell's session chords on a hardware keyboard (no DOM). */
import { chordKey } from "@/utils/primaryModifier";

/** Open the new-session picker, close the active session, jump to the nth (0-based), or step. */
export type SessionChord =
  | { kind: "new" }
  | { kind: "close" }
  | { kind: "nth"; index: number }
  | { kind: "step"; step: -1 | 1 };

type ChordEvent = Pick<KeyboardEvent, "key" | "code" | "metaKey" | "ctrlKey" | "altKey" | "shiftKey">;

/**
 * ⌘T new, ⌘W close, ⌘1…⌘9 jump, ⌘⇧[ / ⌘⇧] previous / next. ⌘ only, which is Meta on an
 * Android keyboard: the terminal never gets Meta (TerminalKeyboard.kt drops it), so none of
 * these can shadow a chord a shell reads, the way Ctrl+W or Ctrl+Shift+2 (^@) would.
 */
export function sessionChord(e: ChordEvent): SessionChord | null {
  if (!e.metaKey || e.ctrlKey || e.altKey) return null;
  const key = chordKey(e).toLowerCase();
  if (e.shiftKey) {
    // Shift makes [ a { on most layouts.
    if (key === "[" || key === "{") return { kind: "step", step: -1 };
    if (key === "]" || key === "}") return { kind: "step", step: 1 };
    return null;
  }
  if (key === "t") return { kind: "new" };
  if (key === "w") return { kind: "close" };
  if (/^[1-9]$/.test(key)) return { kind: "nth", index: Number(key) - 1 };
  return null;
}
