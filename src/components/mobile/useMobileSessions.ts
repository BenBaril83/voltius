import { useMemo } from "react";
import { useLayoutStore } from "@/stores/layoutStore";
import { useSessionStore } from "@/stores/sessionStore";
import { sessionsPinnedFirst } from "@/services/tabLock";
import type { TerminalSession } from "@/types";
import { isTerminalSession } from "@/utils/sessionType";

export function mobileSessions(sessions: TerminalSession[]): TerminalSession[] {
  return sessionsPinnedFirst(sessions.filter(isTerminalSession));
}

/** Terminal session ids in chip order, read from the store now (for event handlers). */
export function mobileSessionIds(): string[] {
  return mobileSessions(useSessionStore.getState().sessions).map((s) => s.id);
}

export function useMobileSessionCount(): number {
  return useSessionStore((s) => s.sessions.filter(isTerminalSession).length);
}

export function useMobileSessions(): TerminalSession[] {
  const sessions = useSessionStore((s) => s.sessions);
  const pinnedKeys = useLayoutStore((s) => s.pinnedKeys);
  return useMemo(() => mobileSessions(sessions), [sessions, pinnedKeys]);
}
