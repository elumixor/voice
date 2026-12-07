import { expect, test } from "bun:test";
import { clean, joinPiece, layout, sharedWords, tokens } from "../src/core/index.ts";

test("tokens keep gaps", () => expect(tokens("a  b c")).toEqual(["a", "  ", "b", " ", "c"]));

test("shared leading words", () => {
  expect(sharedWords(["hello", "world"], ["hello", "word", "again"])).toBe(1);
  expect(sharedWords([], ["a"])).toBe(0);
});

test("layout marks new and corrected words fresh, staggered from 0", () => {
  const { tokens: t, words } = layout("hello brave new world", ["hello", "grave"]);
  expect(words).toEqual(["hello", "brave", "new", "world"]);
  const fresh = t.filter((x) => "text" in x && x.fresh).map((x) => "text" in x && [x.text, x.index]);
  expect(fresh).toEqual([
    ["brave", 0],
    ["new", 1],
    ["world", 2],
  ]);
});

test("joinPiece spaces only when needed", () => {
  expect(joinPiece("", "a")).toBe("a");
  expect(joinPiece("x", "a")).toBe(" a");
  expect(joinPiece("x ", "a")).toBe("a");
  expect(joinPiece("x", "")).toBe("");
});

test("clean drops noise marks", () => expect(clean(" [BLANK_AUDIO] hi  (music) there ")).toBe("hi there"));
