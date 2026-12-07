import { expect, test } from "bun:test";
import type { Source } from "../src/client/recorder.ts";
import { attachDictation } from "../src/dom/dictation.ts";
import { editableTarget } from "../src/dom/editable.ts";

const loud = () => new Float32Array(1600).fill(0.2);
const quiet = () => new Float32Array(1600);

function rig(first: () => Promise<string>) {
  let push: ((s: Float32Array, r: number) => void) | undefined;
  const source: Source = async (p) => {
    push = p;
    return () => {
      push = undefined;
    };
  };
  const el = document.createElement("div");
  el.contentEditable = "true";
  document.body.append(el);
  const r = { answer: first };
  const d = attachDictation(editableTarget(el), { source, every: 10, transcribe: () => r.answer() });
  return { el, d, r, feed: (s: Float32Array) => push?.(s, 16000) };
}

const wait = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const deferred = () => {
  let resolve!: (t: string) => void;
  const promise = new Promise<string>((r) => {
    resolve = r;
  });
  return { promise, resolve };
};

test("an edit while a piece's final pass runs: no duplicate, the edit stands", async () => {
  const final = deferred();
  const { el, d, r, feed } = rig(async () => "hello world");
  await d.start();
  feed(loud());
  await wait();
  expect(el.textContent).toBe("hello world");
  r.answer = () => final.promise;
  for (let i = 0; i < 8; i++) feed(quiet()); // a pause: the piece is cut, its final pass starts
  el.dispatchEvent(new Event("beforeinput")); // he types meanwhile
  final.resolve("hello world!");
  await wait();
  expect(el.textContent).toBe("hello world");
  await d.stop();
});

test("a failed final keeps the piece; the next piece goes after it", async () => {
  const { el, d, r, feed } = rig(async () => "first piece");
  await d.start();
  feed(loud());
  await wait();
  r.answer = async () => Promise.reject(new Error("503"));
  for (let i = 0; i < 8; i++) feed(quiet());
  await wait();
  r.answer = async () => "second";
  feed(loud());
  await wait();
  expect(el.textContent).toBe("first piece second");
  await d.stop();
});

test("flush while stopping waits for the stop's final text", async () => {
  const final = deferred();
  const { el, d, r, feed } = rig(async () => "almost");
  await d.start();
  feed(loud());
  await wait();
  r.answer = () => final.promise;
  const stopping = d.stop();
  let flushed = false;
  const flush = d.flush().then(() => {
    flushed = true;
  });
  await wait(5);
  expect(flushed).toBe(false);
  final.resolve("almost done");
  await Promise.all([stopping, flush]);
  expect(el.textContent).toBe("almost done");
});

test("stop while the microphone is opening gives it back", async () => {
  let release = 0;
  let open!: () => void;
  const source: Source = () =>
    new Promise((res) => {
      open = () => res(() => release++);
    });
  const el = document.createElement("div");
  const d = attachDictation(editableTarget(el), { source, transcribe: async () => "" });
  const starting = d.start();
  await d.stop();
  open();
  await starting;
  expect(release).toBe(1);
  expect(d.state).toBe("idle");
});
