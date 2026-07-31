import { describe, expect, it } from "vitest";
import { createBoard, hasBingo, makePool } from "../src/features/bingo/logic";
import { LETTERS, audioManifest } from "../src/data/audioManifest";
import { t, type TranslationKey } from "../src/i18n/translations";
import { canMark, nextDraw, remainingDraws } from "../src/features/bingo/game";
import {
  EASTER_EGGS,
  pickEasterEgg,
} from "../src/features/bingo/easterEggLogic";
describe("Bingo rules", () => {
  it("creates unique boards in each letter mode", () => {
    for (const mode of ["upper", "lower", "mixed"] as const) {
      const board = createBoard(5, mode);
      expect(board).toHaveLength(25);
      expect(new Set(board).size).toBe(25);
    }
  });
  it("uses the requested case mode", () => {
    expect(
      makePool("upper").every((letter) => letter === letter.toUpperCase()),
    ).toBe(true);
    expect(
      makePool("lower").every((letter) => letter === letter.toLowerCase()),
    ).toBe(true);
    expect(makePool("mixed")).toEqual(expect.arrayContaining(["A", "a"]));
  });
  it("detects rows, columns and diagonals only", () => {
    expect(hasBingo(new Set([0, 1, 2]), 3)).toBe(true);
    expect(hasBingo(new Set([0, 3, 6]), 3)).toBe(true);
    expect(hasBingo(new Set([0, 4, 8]), 3)).toBe(true);
    expect(hasBingo(new Set([0, 1, 3]), 3)).toBe(false);
  });
  it("marks the same letter regardless of case and rejects paused input", () => {
    expect(canMark("a", "A", false)).toBe(true);
    expect(canMark("A", "a", false)).toBe(true);
    expect(canMark("a", "b", false)).toBe(false);
    expect(canMark("a", "A", true)).toBe(false);
  });
  it("draws only undrawn letters and resets with a fresh board", () => {
    expect(nextDraw(["A", "B"], ["A"])).toBe("B");
    expect(nextDraw(["A", "B"], ["A", "B"])).toBeUndefined();
    expect(nextDraw(["A"], ["A"])).toBeUndefined();
    expect(createBoard(3, "upper")).not.toEqual(createBoard(3, "upper"));
  });
  it("keeps the current letter out of history while counting it as called", () => {
    expect(remainingDraws(["A", "B", "C"], [], "A")).toBe(2);
    expect(remainingDraws(["A", "B", "C"], ["A"], "B")).toBe(1);
    expect(remainingDraws(["A", "B", "C"], ["A", "B"], "C")).toBe(0);
  });
});
describe("data integrity", () => {
  it("maps all letters to both voices", () => {
    expect(LETTERS).toHaveLength(26);
    LETTERS.forEach((letter) => {
      expect(audioManifest[letter].female).toContain(
        `letter_${letter.toLowerCase()}_female`,
      );
      expect(audioManifest[letter].male).toContain(
        `letter_${letter.toLowerCase()}_male`,
      );
    });
  });
  it("contains every UI translation", () => {
    const keys: TranslationKey[] = [
      "start",
      "pause",
      "resume",
      "replay",
      "draw",
      "history",
      "remaining",
      "bingo",
      "fullscreen",
    ];
    for (const locale of ["en", "zh", "ja"] as const)
      keys.forEach((key) => expect(t(locale, key)).toBeTruthy());
  });
  it("keeps Chinese and Japanese UI text UTF-8 encoded", () => {
    expect(t("zh", "title")).toBe(
      "\u8BA9\u6BCF\u4E2A\u5B57\u6BCD\u90FD\u6709\u821E\u53F0\u3002",
    );
    expect(t("ja", "title")).toBe(
      "\u97F3\u3068\u6587\u5B57\u304C\u51FA\u4F1A\u3046\u3001\u5C0F\u3055\u306A\u821E\u53F0\u3002",
    );
  });
  it("localizes newly added controls in all languages", () => {
    for (const locale of ["en", "zh", "ja"] as const)
      [
        "animation",
        "backgroundMusic",
        "musicUnavailable",
        "continueGame",
        "boardLabel",
        "perfectReward",
        "splendid",
      ].forEach((key) => expect(t(locale, key as TranslationKey)).toBeTruthy());
  });
});
describe("perfect round rewards", () => {
  it("chooses a deterministic egg without repeating the previous one", () => {
    expect(pickEasterEgg(undefined, () => 0)).toBe("rocket");
    expect(pickEasterEgg("rocket", () => 0)).toBe("balloons");
    expect(pickEasterEgg("rocket", () => 0.999)).toBe("mole");
    expect(EASTER_EGGS).toHaveLength(3);
  });
});
