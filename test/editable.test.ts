import { expect, test } from "bun:test";
import { editableTarget } from "../src/dom/editable.ts";
import { textareaTarget } from "../src/dom/textarea.ts";

test("live text replaces itself, new words fade in, settle keeps it as text", () => {
  const el = document.createElement("div");
  el.contentEditable = "true";
  el.textContent = "Hi";
  document.body.append(el);
  let writes = 0;
  const t = editableTarget(el, { onWrite: () => writes++ });
  t.listening(true);
  t.live("hello");
  expect(el.textContent).toBe("Hi hello");
  expect(el.querySelectorAll(".voice-in").length).toBe(1);
  t.live("hello world");
  expect(el.textContent).toBe("Hi hello world");
  // "hello" was shown already: only "world" animates
  expect([...el.querySelectorAll(".voice-in")].map((w) => w.textContent)).toEqual(["world"]);
  t.settle("hello world.");
  expect(el.textContent).toBe("Hi hello world.");
  expect(el.querySelector(".voice-live")).toBeNull();
  t.live("next");
  expect(el.textContent).toBe("Hi hello world. next");
  expect(writes).toBe(4);
  t.dispose();
});

test("a hand edit is reported; the target's own writes are not", () => {
  const el = document.createElement("div");
  document.body.append(el);
  const t = editableTarget(el);
  let edits = 0;
  t.onEdit(() => edits++);
  t.live("a");
  el.dispatchEvent(new Event("beforeinput"));
  expect(edits).toBe(1);
});

test("textarea: the live piece is the end of its value", () => {
  const ta = document.createElement("textarea");
  document.body.append(ta);
  ta.value = "note:";
  const t = textareaTarget(ta);
  t.listening(true);
  t.live("one");
  t.live("one two");
  expect(ta.value).toBe("note: one two");
  t.settle();
  ta.value += " typed";
  t.live("three");
  expect(ta.value).toBe("note: one two typed three");
  t.dispose();
});
