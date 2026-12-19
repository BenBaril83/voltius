import { expect, test } from "vitest";
import { shownPair } from "./sideBySideCore";

const IDS = ["a", "b", "c"];

test("the_pair_shows_in_chip_order_whichever_side_was_picked_first", () => {
  expect(shownPair(["c", "a"], IDS, "c", true)).toEqual(["a", "c"]);
  expect(shownPair(["a", "c"], IDS, "a", true)).toEqual(["a", "c"]);
});

test("a_narrow_window_shows_a_single_pane", () => {
  expect(shownPair(["a", "b"], IDS, "a", false)).toBeNull();
});

test("an_active_session_outside_the_pair_shows_alone", () => {
  expect(shownPair(["a", "b"], IDS, "c", true)).toBeNull();
});

test("a_closed_session_ends_the_pair", () => {
  expect(shownPair(["a", "gone"], IDS, "a", true)).toBeNull();
});

test("no_pair_is_a_single_pane", () => {
  expect(shownPair(null, IDS, "a", true)).toBeNull();
});
