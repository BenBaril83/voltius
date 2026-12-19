import { useMobileNavStore } from "@/stores/mobileNavStore";
import { useSessionStore } from "@/stores/sessionStore";
import { shownPair, type SessionPair } from "./sideBySideCore";
import { useMobileSessions } from "./useMobileSessions";
import { useExpandedLayout } from "./useWideLayout";

/** The two sessions on screen side by side, or null while the terminal shows a single pane. */
export function useSideBySide(): SessionPair | null {
  const pair = useMobileNavStore((s) => s.sideBySide);
  const activeSessionId = useSessionStore((s) => s.activeSessionId);
  const sessions = useMobileSessions();
  const expanded = useExpandedLayout();
  return shownPair(pair, sessions.map((s) => s.id), activeSessionId, expanded);
}
