import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { useSessionStore } from "@/stores/sessionStore";
import { useLayoutStore } from "@/stores/layoutStore";
import { useAppLockStore } from "@/stores/appLockStore";
import type { TerminalSession } from "@/types";

const closeSessionTabs = vi.fn();
vi.mock("@/services/closeSession", () => ({ closeSessionTabs: (ids: string[]) => closeSessionTabs(ids) }));

const { useSessionShortcuts } = await import("./useSessionShortcuts");

const s = (id: string): TerminalSession => ({ id, connectionId: "c", connectionName: id, status: "connected", type: "ssh" });

/** Dispatched on a child, the way a key typed into xterm's textarea arrives. */
function press(key: string, mods: KeyboardEventInit = {}): KeyboardEvent {
  const e = new KeyboardEvent("keydown", { key, metaKey: true, bubbles: true, cancelable: true, ...mods });
  act(() => { document.body.dispatchEvent(e); });
  return e;
}

beforeEach(() => {
  document.documentElement.setAttribute("data-hw-keyboard", "");
  useSessionStore.setState({ sessions: [s("a"), s("b"), s("c")], activeSessionId: "b" });
  useLayoutStore.setState({ splitTabs: [], pinnedKeys: [] });
});

afterEach(() => {
  cleanup();
  closeSessionTabs.mockClear();
  document.documentElement.removeAttribute("data-hw-keyboard");
  useAppLockStore.setState({ kind: null });
});

test("cmd_digits_and_brackets_switch_sessions_in_tab_order", () => {
  renderHook(() => useSessionShortcuts(() => {}));
  press("3");
  expect(useSessionStore.getState().activeSessionId).toBe("c");
  press("{", { shiftKey: true });
  expect(useSessionStore.getState().activeSessionId).toBe("b");
  press("]", { shiftKey: true });
  press("]", { shiftKey: true });
  expect(useSessionStore.getState().activeSessionId).toBe("c");
});

test("cmd_t_opens_the_picker_and_cmd_w_closes_the_active_session", () => {
  const openNew = vi.fn();
  renderHook(() => useSessionShortcuts(openNew));
  press("t");
  expect(openNew).toHaveBeenCalledTimes(1);
  press("w");
  expect(closeSessionTabs).toHaveBeenCalledWith(["b"]);
});

test("a_chord_is_claimed_before_the_terminal_sees_it", () => {
  renderHook(() => useSessionShortcuts(() => {}));
  const reached = vi.fn();
  document.body.addEventListener("keydown", reached);
  const e = press("1");
  document.body.removeEventListener("keydown", reached);
  expect(e.defaultPrevented).toBe(true);
  expect(reached).not.toHaveBeenCalled();
});

test("ctrl_w_still_reaches_the_shell", () => {
  renderHook(() => useSessionShortcuts(() => {}));
  const e = press("w", { metaKey: false, ctrlKey: true });
  expect(e.defaultPrevented).toBe(false);
  expect(closeSessionTabs).not.toHaveBeenCalled();
});

test("nothing_is_claimed_without_a_hardware_keyboard_or_while_locked", async () => {
  renderHook(() => useSessionShortcuts(() => {}));
  await act(async () => { document.documentElement.removeAttribute("data-hw-keyboard"); });
  expect(press("1").defaultPrevented).toBe(false);
  await act(async () => { document.documentElement.setAttribute("data-hw-keyboard", ""); });
  useAppLockStore.setState({ kind: "screen" });
  expect(press("1").defaultPrevented).toBe(false);
  expect(useSessionStore.getState().activeSessionId).toBe("b");
});
