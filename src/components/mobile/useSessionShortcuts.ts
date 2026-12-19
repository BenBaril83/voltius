import { useEffect, useRef } from "react";
import { useSessionStore } from "@/stores/sessionStore";
import { useAppLockStore } from "@/stores/appLockStore";
import { closeSessionTabs } from "@/services/closeSession";
import { useHardwareKeyboard } from "@/utils/platform";
import { adjacentSessionId } from "./sessionSwipeCore";
import { sessionChord, type SessionChord } from "./sessionShortcutsCore";
import { mobileSessionIds } from "./useMobileSessions";

/** Session chords (sessionShortcutsCore) while a hardware keyboard is attached. Captured on
 *  window ahead of xterm, so a chord never also reaches the session. */
export function useSessionShortcuts(openNew: () => void): void {
  const hwKeyboard = useHardwareKeyboard();
  const openRef = useRef(openNew);
  openRef.current = openNew;
  useEffect(() => {
    if (!hwKeyboard) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const chord = sessionChord(e);
      if (!chord || useAppLockStore.getState().kind) return;
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) runChord(chord, openRef.current);
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [hwKeyboard]);
}

function runChord(chord: SessionChord, openNew: () => void): void {
  if (chord.kind === "new") return openNew();
  const ids = mobileSessionIds();
  const { activeSessionId, setActive } = useSessionStore.getState();
  if (chord.kind === "close") {
    if (activeSessionId && ids.includes(activeSessionId)) closeSessionTabs([activeSessionId]);
    return;
  }
  const target = chord.kind === "nth" ? ids[chord.index] : adjacentSessionId(ids, activeSessionId, chord.step);
  if (target) setActive(target);
}
