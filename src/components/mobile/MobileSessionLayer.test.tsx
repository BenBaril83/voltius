import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { useSessionStore } from "@/stores/sessionStore";
import { useMobileNavStore } from "@/stores/mobileNavStore";
import type { TerminalSession } from "@/types";
import { stubMatchMedia } from "@/test/matchMedia";
import { EXPANDED_LAYOUT_QUERY } from "./useWideLayout";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn(async () => undefined) }));
vi.mock("@tauri-apps/api/event", () => ({ listen: vi.fn(async () => () => {}) }));
const mounts = vi.fn();
vi.mock("./MobileSessionView", async () => {
  const { useEffect } = await import("react");
  return {
    default: ({ session, active }: { session: TerminalSession; active: boolean }) => {
      useEffect(() => mounts(session.id), [session.id]);
      return <div data-view={session.id} data-view-active={active || undefined} />;
    },
  };
});

import MobileSessionLayer from "./MobileSessionLayer";

let expanded = true;
let media: { change: () => void };

const session = (id: string): TerminalSession => ({ id, connectionId: id, connectionName: id, status: "connected", type: "local" });

beforeEach(() => {
  expanded = true;
  media = stubMatchMedia((query) => query === EXPANDED_LAYOUT_QUERY && expanded);
  useSessionStore.setState({ sessions: ["a", "b", "c"].map(session), activeSessionId: "a" });
  useMobileNavStore.setState({ sideBySide: ["a", "c"] });
  mounts.mockClear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const pane = (id: string) => document.querySelector<HTMLElement>(`[data-mobile-session="${id}"]`)!;
const shown = (id: string) => !pane(id).className.includes("invisible");

test("the_pair_shows_in_two_halves_with_a_divider", () => {
  render(<MobileSessionLayer visible />);
  expect(pane("a").dataset.mobileSplitPane).toBe("left");
  expect(pane("c").dataset.mobileSplitPane).toBe("right");
  expect(shown("a") && shown("c")).toBe(true);
  expect(shown("b")).toBe(false);
  expect(document.querySelector("[data-mobile-split-divider]")).not.toBeNull();
});

test("tapping_the_other_pane_focuses_it_without_remounting", () => {
  render(<MobileSessionLayer visible />);
  expect(document.querySelector('[data-view="a"]')!.hasAttribute("data-view-active")).toBe(true);
  fireEvent.pointerDown(document.querySelector('[data-view="c"]')!);
  expect(useSessionStore.getState().activeSessionId).toBe("c");
  expect(document.querySelector('[data-view="c"]')!.hasAttribute("data-view-active")).toBe(true);
  expect(shown("a")).toBe(true);
  expect(mounts).toHaveBeenCalledTimes(3);
});

test("a_narrowed_window_falls_back_to_one_pane_and_restores_the_pair", () => {
  render(<MobileSessionLayer visible />);
  act(() => { expanded = false; media.change(); });
  expect(shown("a")).toBe(true);
  expect(shown("c")).toBe(false);
  expect(pane("a").dataset.mobileSplitPane).toBeUndefined();
  expect(document.querySelector("[data-mobile-split-divider]")).toBeNull();
  act(() => { expanded = true; media.change(); });
  expect(shown("a") && shown("c")).toBe(true);
  expect(mounts).toHaveBeenCalledTimes(3);
});
