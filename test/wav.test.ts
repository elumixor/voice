import { expect, test } from "bun:test";
import { downsample, encodeWav, rms } from "../src/client/wav.ts";
import { decodeWav } from "../src/server/wav.ts";

test("encode -> decode round trip", () => {
  const s = new Float32Array([0, 0.5, -0.5, 1, -1]);
  const { samples, rate } = decodeWav(encodeWav(s));
  expect(rate).toBe(16000);
  expect([...samples].map((v) => Math.round(v * 100) / 100)).toEqual([0, 0.5, -0.5, 1, -1]);
});

test("downsample 48k -> 16k averages", () => {
  const out = downsample(new Float32Array([1, 1, 1, 0, 0, 0]), 48000);
  expect([...out]).toEqual([1, 0]);
});

test("decode refuses non-wav", () => expect(() => decodeWav(new Uint8Array(20))).toThrow("not a WAV"));

test("rms", () => expect(rms(new Float32Array([0.5, -0.5]))).toBe(0.5));
