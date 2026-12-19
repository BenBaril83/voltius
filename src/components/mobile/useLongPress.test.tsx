import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { LONG_PRESS_FALLBACK_MS, useLongPress } from "./useLongPress";

vi.mock("@/lib/haptics", () => ({ haptic: vi.fn(() => true) }));
import { haptic } from "@/lib/haptics";

function Row({ onLong, onTap }: { onLong: () => void; onTap: () => void }) {
  return <div data-row role="button" {...useLongPress(onLong, onTap)}>row <input data-field /></div>;
}

const setup = () => {
  const onLong = vi.fn(), onTap = vi.fn();
  const { container } = render(<Row onLong={onLong} onTap={onTap} />);
  return { onLong, onTap, el: container.querySelector("[data-row]")!, field: container.querySelector("[data-field]")! };
};

beforeEach(() => { vi.useFakeTimers(); vi.mocked(haptic).mockClear(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("useLongPress", () => {
  test("a tap runs onTap only", () => {
    const { onLong, onTap, el } = setup();
    fireEvent.touchStart(el, { touches: [{ clientX: 10, clientY: 10 }] });
    fireEvent.touchEnd(el);
    fireEvent.click(el);
    vi.advanceTimersByTime(LONG_PRESS_FALLBACK_MS * 2);
    expect(onTap).toHaveBeenCalledTimes(1);
    expect(onLong).not.toHaveBeenCalled();
  });

  test("the WebView contextmenu fires onLong once, without a second haptic, and eats the click", () => {
    const { onLong, onTap, el } = setup();
    fireEvent.touchStart(el, { touches: [{ clientX: 10, clientY: 10 }] });
    fireEvent.contextMenu(el);
    vi.advanceTimersByTime(LONG_PRESS_FALLBACK_MS * 2);
    fireEvent.touchEnd(el);
    fireEvent.click(el);
    expect(onLong).toHaveBeenCalledTimes(1);
    expect(onTap).not.toHaveBeenCalled();
    expect(haptic).not.toHaveBeenCalled();
  });

  test("without a contextmenu the fallback timer fires with haptic('press')", () => {
    const { onLong, el } = setup();
    fireEvent.touchStart(el, { touches: [{ clientX: 10, clientY: 10 }] });
    vi.advanceTimersByTime(LONG_PRESS_FALLBACK_MS);
    expect(onLong).toHaveBeenCalledTimes(1);
    expect(haptic).toHaveBeenCalledWith("press");
  });

  test("moving past the touch slop (a scroll) cancels it", () => {
    const { onLong, el } = setup();
    fireEvent.touchStart(el, { touches: [{ clientX: 10, clientY: 10 }] });
    fireEvent.touchMove(el, { touches: [{ clientX: 10, clientY: 40 }] });
    vi.advanceTimersByTime(LONG_PRESS_FALLBACK_MS * 2);
    expect(onLong).not.toHaveBeenCalled();
  });

  test("a secondary click opens the actions and leaves the next left click alone", () => {
    const { onLong, onTap, el } = setup();
    fireEvent.pointerDown(el, { pointerType: "mouse", button: 2 });
    expect(fireEvent.contextMenu(el)).toBe(false);
    fireEvent.pointerDown(el, { pointerType: "mouse", button: 0 });
    fireEvent.click(el);
    expect(onLong).toHaveBeenCalledTimes(1);
    expect(onTap).toHaveBeenCalledTimes(1);
  });

  test("a secondary click on a text field in the row keeps the field's own menu", () => {
    const { onLong, field } = setup();
    expect(fireEvent.contextMenu(field)).toBe(true);
    expect(onLong).not.toHaveBeenCalled();
  });
});
