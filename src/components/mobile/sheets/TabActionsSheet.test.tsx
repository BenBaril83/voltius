import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import type { TerminalSession } from "@/types";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (k: string) => k }),
  initReactI18next: { type: "3rdParty", init: () => {} },
}));
vi.mock("@iconify/react", () => ({ Icon: ({ icon }: { icon: string }) => <i data-icon={icon} /> }));

import TabActionsSheet from "./TabActionsSheet";
import { useSessionStore } from "@/stores/sessionStore";
import { useLayoutStore } from "@/stores/layoutStore";
import { useMobileNavStore } from "@/stores/mobileNavStore";
import { stubMatchMedia } from "@/test/matchMedia";

const locked: TerminalSession = { id: "a", connectionId: "c", connectionName: "prod", status: "connected", type: "ssh", locked: true };
const row = (slug: string) => document.querySelector(`[data-tab-action='${slug}']`) as HTMLButtonElement;

describe("TabActionsSheet", () => {
  afterEach(cleanup);

  test("a locked tab offers unlock and greys out close with the reason", () => {
    useSessionStore.setState({ sessions: [locked], activeSessionId: "a" });
    useLayoutStore.setState({ splitTabs: [], pinnedKeys: [] });
    render(<TabActionsSheet session={locked} onClose={() => {}} />);
    expect(row("pin")).toBeTruthy();
    expect(row("unlock")).toBeTruthy();
    expect(row("close").disabled).toBe(true);
    expect(document.body.textContent).toContain("layout.titleBar.lock.closeBlocked");
    fireEvent.click(row("unlock"));
    expect(useSessionStore.getState().sessions[0].locked).toBe(false);
  });
});

describe("TabActionsSheet side by side", () => {
  const session = (id: string): TerminalSession => ({ id, connectionId: id, connectionName: id, status: "connected", type: "local" });
  let expanded = true;

  beforeEach(() => {
    expanded = true;
    stubMatchMedia(() => expanded);
    useSessionStore.setState({ sessions: [session("a"), session("b")], activeSessionId: "b" });
    useLayoutStore.setState({ splitTabs: [], pinnedKeys: [] });
    useMobileNavStore.setState({ sideBySide: null });
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  test("picking_a_partner_pairs_the_two_and_focuses_the_long_pressed_one", () => {
    const onClose = vi.fn();
    render(<TabActionsSheet session={session("a")} onClose={onClose} />);
    fireEvent.click(row("side-by-side"));
    fireEvent.click(document.querySelector("[data-side-by-side-pick='b']")!);
    expect(useMobileNavStore.getState().sideBySide).toEqual(["a", "b"]);
    expect(useSessionStore.getState().activeSessionId).toBe("a");
    expect(onClose).toHaveBeenCalled();
  });

  test("a_shown_pair_offers_to_close_it", () => {
    useMobileNavStore.setState({ sideBySide: ["a", "b"] });
    render(<TabActionsSheet session={session("a")} onClose={() => {}} />);
    expect(row("side-by-side")).toBeNull();
    fireEvent.click(row("side-by-side-close"));
    expect(useMobileNavStore.getState().sideBySide).toBeNull();
  });

  test("a_narrow_window_offers_no_side_by_side", () => {
    expanded = false;
    render(<TabActionsSheet session={session("a")} onClose={() => {}} />);
    expect(row("side-by-side")).toBeNull();
  });
});
