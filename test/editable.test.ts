import { expect, test } from "bun:test";
import { editableTarget } from "../src/dom/editable.ts";
import { textareaTarget } from "../src/dom/textarea.ts";

const box = (text = "") => {
  const el = document.createElement("div");
  el.contentEditable = "true";
  el.textContent = text;
  document.body.append(el);
  return el;
};

test("live text replaces itself, new words fade in, the final replaces it in place", () => {
  const el = box("Hi");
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
  const settle = t.detach();
  t.live("next"); // the next piece starts while the final is on its way
  settle?.("hello world.");
  expect(el.textContent).toBe("Hi hello world. next");
  expect(el.querySelectorAll(".voice-live").length).toBe(1);
  expect(writes).toBe(4);
  t.dispose();
});

test("a final for a piece the user took over is dropped", () => {
  const el = box();
  const t = editableTarget(el);
  t.live("hello world");
  const settle = t.detach();
  t.release();
  settle?.("hello world again");
  expect(el.textContent).toBe("hello world");
});

test("a final for a piece edited by something else (or removed) is dropped", () => {
  const el = box();
  const t = editableTarget(el);
  t.live("one");
  const settle = t.detach();
  el.querySelector("span")?.append("!");
  settle?.("two");
  expect(el.textContent).toBe("one!");
  t.live("next");
  const settleNext = t.detach();
  el.replaceChildren(); // the host sent the message
  settleNext?.("next.");
  expect(el.textContent).toBe("");
});

test("an empty final keeps the shown text", () => {
  const el = box();
  const t = editableTarget(el);
  t.live("kept");
  t.detach()?.("");
  expect(el.textContent).toBe("kept");
});

test("a new piece never deletes a selection", () => {
  const el = box("keep this text");
  el.focus();
  const node = el.firstChild as Text;
  const r = document.createRange();
  r.setStart(node, 5);
  r.setEnd(node, 9);
  getSelection()?.removeAllRanges();
  getSelection()?.addRange(r);
  const t = editableTarget(el);
  t.live("hi");
  expect(el.textContent).toBe("keep this hi text");
});

test("a piece on a new line gets no leading space", () => {
  const el = box("line");
  el.append(document.createElement("br"));
  const t = editableTarget(el);
  t.live("next");
  expect(el.textContent).toBe("linenext");
});

test("a hand edit is reported; the target's own writes are not", () => {
  const el = box();
  const t = editableTarget(el);
  let edits = 0;
  t.onEdit(() => edits++);
  t.live("a");
  el.dispatchEvent(new Event("beforeinput"));
  expect(edits).toBe(1);
});

test("textarea: the live piece is the end of its value; its final replaces it", () => {
  const ta = document.createElement("textarea");
  document.body.append(ta);
  ta.value = "note:";
  const t = textareaTarget(ta);
  t.listening(true);
  t.live("one");
  t.live("one two");
  expect(ta.value).toBe("note: one two");
  t.detach()?.("one, two.");
  expect(ta.value).toBe("note: one, two.");
  ta.value += " typed";
  t.live("three");
  expect(ta.value).toBe("note: one, two. typed three");
  t.dispose();
});

test("a chip dropped into the live piece is never wiped", () => {
  const el = box();
  const t = editableTarget(el);
  t.live("look");
  const chip = Object.assign(document.createElement("img"), { className: "chip" });
  el.querySelector(".voice-live")?.append(chip);
  t.live("look here");
  // the edited piece is let go as it stands (in a dictation the edit also cut it); the text goes on in a new one
  expect(el.contains(chip)).toBe(true);
  expect(el.firstElementChild?.textContent).toBe("look");
});
