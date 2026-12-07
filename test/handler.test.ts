import { expect, test } from "bun:test";
import { encodeWav } from "../src/client/wav.ts";
import { voiceHandler } from "../src/server/handler.ts";

const engine = {
  transcribe: async (wav: Uint8Array, o?: { prompt?: string }) => `${wav.length} ${o?.prompt ?? ""}`.trim(),
};

test("posts a wav, gets text, prompt passed", async () => {
  const h = voiceHandler(engine);
  const body = encodeWav(new Float32Array(10));
  const res = await h(new Request("http://x/voice?prompt=Keep", { method: "POST", body: body as BodyInit }));
  expect(await res.json()).toEqual({ text: "64 Keep" });
});

test("limits and failures", async () => {
  expect(
    (await voiceHandler(engine, { maxBytes: 4 })(new Request("http://x", { method: "POST", body: "12345" }))).status,
  ).toBe(413);
  expect((await voiceHandler(engine)(new Request("http://x"))).status).toBe(405);
  const broken = voiceHandler({ transcribe: async () => Promise.reject(new Error("no model")) });
  const res = await broken(new Request("http://x", { method: "POST", body: "1" }));
  expect([res.status, await res.text()]).toEqual([503, "no model"]);
});
