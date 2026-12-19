import { expect, test } from "vitest";
import { sessionChord } from "./sessionShortcutsCore";

const key = (k: string, mods: Partial<KeyboardEvent> = {}) =>
  ({ key: k, code: "", metaKey: true, ctrlKey: false, altKey: false, shiftKey: false, ...mods });

test("cmd_t_and_cmd_w_open_and_close_a_session", () => {
  expect(sessionChord(key("t"))).toEqual({ kind: "new" });
  expect(sessionChord(key("w"))).toEqual({ kind: "close" });
});

test("cmd_digits_jump_to_that_session_counting_from_one", () => {
  expect(sessionChord(key("1"))).toEqual({ kind: "nth", index: 0 });
  expect(sessionChord(key("9"))).toEqual({ kind: "nth", index: 8 });
  expect(sessionChord(key("0"))).toBeNull();
});

test("cmd_shift_brackets_step_whether_or_not_shift_turned_them_into_braces", () => {
  expect(sessionChord(key("[", { shiftKey: true }))).toEqual({ kind: "step", step: -1 });
  expect(sessionChord(key("{", { shiftKey: true }))).toEqual({ kind: "step", step: -1 });
  expect(sessionChord(key("]", { shiftKey: true }))).toEqual({ kind: "step", step: 1 });
  expect(sessionChord(key("}", { shiftKey: true }))).toEqual({ kind: "step", step: 1 });
  expect(sessionChord(key("["))).toBeNull();
});

test("ctrl_chords_stay_with_the_terminal", () => {
  expect(sessionChord(key("w", { metaKey: false, ctrlKey: true }))).toBeNull();
  expect(sessionChord(key("t", { metaKey: false, ctrlKey: true, shiftKey: true }))).toBeNull();
  expect(sessionChord(key("w", { ctrlKey: true }))).toBeNull();
  expect(sessionChord(key("1", { altKey: true }))).toBeNull();
});

test("a_keydown_with_no_key_is_not_a_chord", () => {
  expect(sessionChord(key(undefined as unknown as string))).toBeNull();
});
