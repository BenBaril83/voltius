import { afterEach, expect, test, vi } from "vitest";
import { act, cleanup, render, renderHook } from "@testing-library/react";
import { createRef } from "react";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (k: string) => k }),
  initReactI18next: { type: "3rdParty", init: () => {} },
}));
vi.mock("@iconify/react", () => ({ Icon: () => null }));

import MobileNavigation from "./MobileNavigation";
import { WIDE_LAYOUT_QUERY, useWideLayout } from "./useWideLayout";
import type { SlidePhase } from "@/hooks/pageTransition";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const renderNav = (phase: SlidePhase, rail: boolean) =>
  render(<MobileNavigation slide={{ phase, ref: createRef<HTMLElement>() }} rail={rail} />);

test("phone_bar_docks_at_the_bottom", () => {
  renderNav("shown", false);
  const bar = document.querySelector<HTMLElement>("[data-mobile-tab-bar]")!;
  expect(bar).not.toBeNull();
  expect(document.querySelector("[data-mobile-nav-rail]")).toBeNull();
  expect(bar.style.position).toBe("");
  expect(bar.querySelectorAll("[data-mobile-tab]").length).toBe(5);
});

test("wide_rail_floats_on_the_left_and_is_not_a_bottom_dock", () => {
  renderNav("shown", true);
  const rail = document.querySelector<HTMLElement>("[data-mobile-nav-rail]")!;
  expect(rail).not.toBeNull();
  // Not a [data-mobile-tab-bar]: the snackbar would otherwise read the full-height rail as bottom chrome.
  expect(document.querySelector("[data-mobile-tab-bar]")).toBeNull();
  expect(rail.style.position).toBe("absolute");
  expect(rail.style.width).toBe("80px");
  expect(rail.querySelectorAll("[data-mobile-tab]").length).toBe(5);
});

test("hidden_renders_nothing", () => {
  renderNav("hidden", true);
  expect(document.querySelector("[data-mobile-nav-rail]")).toBeNull();
});

test("wide_layout_follows_the_media_query", () => {
  let matches = false;
  const listeners = new Set<() => void>();
  const matchMedia = vi.fn((query: string) => ({
    get matches() { return query === WIDE_LAYOUT_QUERY && matches; },
    addEventListener: (_: string, cb: () => void) => listeners.add(cb),
    removeEventListener: (_: string, cb: () => void) => listeners.delete(cb),
  }));
  vi.stubGlobal("matchMedia", matchMedia);
  const { result } = renderHook(() => useWideLayout());
  expect(result.current).toBe(false);
  act(() => {
    matches = true; // iPad rotated, or Split View widened
    listeners.forEach((cb) => cb());
  });
  expect(result.current).toBe(true);
});

test("wide_layout_is_off_without_matchMedia", () => {
  vi.stubGlobal("matchMedia", undefined);
  expect(renderHook(() => useWideLayout()).result.current).toBe(false);
});
