import { expect, test } from "bun:test";
import { createRecorder, type Source } from "../src/client/recorder.ts";

const RATE = 16000;
const loud = () => new Float32Array(1600).fill(0.2); // 100 ms of speech
const quiet = () => new Float32Array(1600); // 100 ms of silence

function fake() {
  let push: ((s: Float32Array, r: number) => void) | undefined;
  const source: Source = async (p) => ((push = p), () => (push = undefined));
  return { source, feed: (s: Float32Array) => push?.(s, RATE) };
}

const tick = () => new Promise((r) => setTimeout(r, 0));

test("a pause ends the piece with its final text; silence alone is never sent", async () => {
  const { source, feed } = fake();
  const sent: number[] = [];
  const done: string[] = [];
  const rec = createRecorder({
    source,
    every: 10_000,
    transcribe: async (wav) => (sent.push(wav.size), `piece ${sent.length}`),
    onText: () => {},
    onDone: (t) => done.push(t),
  });
  await rec.start();
  for (let i = 0; i < 20; i++) feed(quiet());
  expect(sent).toEqual([]);
  for (let i = 0; i < 5; i++) feed(loud());
  for (let i = 0; i < 8; i++) feed(quiet()); // 800 ms > 700 ms pause
  await tick();
  await tick();
  expect(done).toEqual(["piece 1"]);
  // the lead silence was trimmed to ~400 ms: 0.4 + 0.5 + 0.8 s of 16 kHz 16-bit audio, plus the header
  expect(sent[0]!).toBeLessThan(44 + 2 * RATE * 1.9);
  expect(await rec.stop()).toBe("");
});

test("a cut without apply skips the final pass once text was shown; unshown words still come", async () => {
  const { source, feed } = fake();
  const done: string[] = [];
  let calls = 0;
  const rec = createRecorder({
    source,
    every: 5,
    transcribe: async () => (calls++, "words"),
    onText: () => {},
    onDone: (t) => done.push(t),
  });
  await rec.start();
  feed(loud());
  expect(await rec.cut(false)).toBe("words"); // nothing shown yet: kept
  feed(loud());
  await new Promise((r) => setTimeout(r, 20)); // a tick shows it
  const before = calls;
  expect(await rec.cut(false)).toBe("");
  expect(calls).toBe(before);
  expect(await rec.stop()).toBe("");
  expect(done).toEqual(["words", ""]);
  expect(rec.active).toBe(false);
});

test("the live text grows on each tick; a final text comes before the next piece's", async () => {
  const { source, feed } = fake();
  const events: string[] = [];
  let n = 0;
  const rec = createRecorder({
    source,
    every: 5,
    transcribe: async () => `t${++n}`,
    onText: (t) => events.push(`text ${t}`),
    onDone: (t) => events.push(`done ${t}`),
  });
  await rec.start();
  feed(loud());
  await new Promise((r) => setTimeout(r, 20));
  await rec.stop();
  expect(events[0]).toBe("text t1");
  expect(events.at(-1)?.startsWith("done")).toBe(true);
});

test("errors go to onError", async () => {
  const { source, feed } = fake();
  const errors: string[] = [];
  const rec = createRecorder({
    source,
    every: 10_000,
    transcribe: async () => {
      throw new Error("down");
    },
    onText: () => {},
    onDone: () => {},
    onError: (e) => errors.push(e.message),
  });
  await rec.start();
  feed(loud());
  await rec.stop();
  expect(errors).toEqual(["down"]);
});
