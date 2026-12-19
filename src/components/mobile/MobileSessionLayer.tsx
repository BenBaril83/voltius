import { useLayoutEffect, useRef } from "react";
import { useSessionStore } from "@/stores/sessionStore";
import { animate, SESSION_MOTION } from "@/lib/motion";
import MobileSessionView from "./MobileSessionView";
import { switchDirection } from "./sessionSwipeCore";
import { useMobileSessions } from "./useMobileSessions";
import { useSideBySide } from "./useSideBySide";

// Each half stops half the divider short of the middle.
const HALF = "calc(50% + 0.5px)";

/** Always mounted in MobileShell; `visible` only toggles visibility so xterm state survives. */
export default function MobileSessionLayer({ visible }: { visible: boolean }) {
  const activeSessionId = useSessionStore((s) => s.activeSessionId);
  const setActive = useSessionStore((s) => s.setActive);
  const pair = useSideBySide();
  const sessions = useMobileSessions();
  const wrappers = useRef(new Map<string, HTMLDivElement>());
  const prevActive = useRef(activeSessionId);
  const running = useRef<(() => void) | null>(null);

  // Shared axis X between sibling sessions (chip tap, swipe, new session): the leaving one stays
  // visible just long enough to slide/fade out, the arriving one slides in from its side.
  useLayoutEffect(() => {
    const from = prevActive.current;
    prevActive.current = activeSessionId;
    // Focus moving between two panes side by side: both stay where they are.
    if (!visible || from === activeSessionId || (from && pair?.includes(from))) return;
    const dir = switchDirection(sessions.map((s) => s.id), from, activeSessionId);
    const inEl = activeSessionId ? wrappers.current.get(activeSessionId) : undefined;
    const outEl = from ? wrappers.current.get(from) : undefined;
    if (!dir || !inEl || !outEl || typeof inEl.animate !== "function") return;
    running.current?.();
    const shift = SESSION_MOTION.shiftPx * dir;
    outEl.style.visibility = "visible";
    outEl.dataset.mobileSessionLeaving = "";
    const out = animate(outEl, [
      { opacity: 1, transform: "none" },
      { opacity: 0, transform: `translateX(${-shift}px)` },
    ], SESSION_MOTION.exit.duration, SESSION_MOTION.exit.easing, { fill: "forwards" });
    const enter = animate(inEl, [
      { opacity: 0, transform: `translateX(${shift}px)` },
      { opacity: 1, transform: "none" },
    ], SESSION_MOTION.enter.duration, SESSION_MOTION.enter.easing);
    // Idempotent: hide the leaving session again and drop its held end frame.
    const settleOut = () => {
      outEl.style.visibility = "";
      delete outEl.dataset.mobileSessionLeaving;
      out.cancel();
    };
    out.finished.then(settleOut, () => {});
    running.current = () => { settleOut(); enter.cancel(); };
    // `sessions` is derived from the store each render; the switch itself is keyed on the ids.
  }, [activeSessionId, visible]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div
      data-mobile-session-layer
      className={`absolute inset-0 ${visible ? "" : "invisible pointer-events-none"}`}
      style={{ overflow: "clip", overscrollBehavior: "contain" }}
    >
      {sessions.map((session) => {
        const focused = session.id === activeSessionId;
        const side = pair?.indexOf(session.id) ?? -1;
        const shown = pair ? side >= 0 : focused;
        return (
          <div
            key={session.id}
            data-mobile-session={session.id}
            data-active={focused ? "" : undefined}
            data-mobile-split-pane={side >= 0 ? (side === 0 ? "left" : "right") : undefined}
            ref={(el) => { if (el) wrappers.current.set(session.id, el); else wrappers.current.delete(session.id); }}
            className={`absolute inset-0 ${shown ? "z-10" : "z-0 invisible pointer-events-none"}`}
            style={side < 0 ? undefined : side === 0 ? { right: HALF } : { left: HALF }}
            // Tapping the other pane focuses it before its terminal sees the touch.
            onPointerDownCapture={side >= 0 && !focused ? () => setActive(session.id) : undefined}
          >
            <MobileSessionView
              session={session}
              active={visible && focused && session.status === "connected"}
              visible={visible && shown}
            />
            {pair && focused && (
              <div className="absolute inset-x-0 top-0 h-0.5 z-20 pointer-events-none" style={{ background: "var(--t-accent)" }} />
            )}
          </div>
        );
      })}
      {pair && (
        <div data-mobile-split-divider className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 z-10" style={{ background: "var(--t-border)" }} />
      )}
    </div>
  );
}
