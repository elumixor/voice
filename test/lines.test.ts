import { expect, test } from "bun:test";
import { spawn } from "node:child_process";
import { lineChannel } from "../src/server/lines.ts";
import { helper } from "../src/server/process.ts";

test("a helper that dies fails the request in flight and every queued one", async () => {
  const proc = spawn("sh", ["-c", `echo '{"ready":true}'; read l; exit 1`], { stdio: ["pipe", "pipe", "ignore"] });
  const ch = lineChannel(proc);
  const a = ch.ask("a").catch((e: Error) => e.message);
  const b = ch.ask("b").catch((e: Error) => e.message);
  expect(await a).toContain("exited");
  expect(await b).toContain("exited");
  expect(ch.dead).toBe(true);
});

test("a helper that cannot start fails its requests, and the process lives on", async () => {
  const h = helper(() => spawn("/nonexistent/speech-helper", [], { stdio: ["pipe", "pipe", "ignore"] }), 0);
  expect(await h.ask("x").catch((e: Error) => e.message)).toContain("ENOENT");
});

test("a dead helper is started again", async () => {
  let starts = 0;
  const h = helper(() => {
    starts++;
    return spawn("sh", ["-c", `echo '{"ready":true}'; read l; echo '{"text":"ok"}'; exit 0`], {
      stdio: ["pipe", "pipe", "ignore"],
    });
  }, 0);
  expect(await h.ask("1")).toBe("ok");
  await new Promise((r) => setTimeout(r, 50));
  expect(await h.ask("2")).toBe("ok");
  expect(starts).toBe(2);
});

test('the utterance "ready" is a transcript, and the next request still resolves', async () => {
  const proc = spawn(
    "sh",
    [
      "-c",
      `echo '{"ready": false}'; echo '{"ready": true}'
    read l; echo '{"text":"ready"}'
    read l; echo '{"text":"again"}'`,
    ],
    { stdio: ["pipe", "pipe", "ignore"] },
  );
  const ch = lineChannel(proc, 1500);
  expect(await Promise.all([ch.ask("first"), ch.ask("second")])).toEqual(["ready", "again"]);
});

for (const stage of ["startup", "response"]) {
  test(`stalled ${stage} releases the queue and a later request starts a new helper`, async () => {
    let count = 0;
    const h = helper(
      () => {
        const boot = `echo '{"ready": true}'`;
        const script = count++
          ? `${boot}; read l; echo '{"text":"ok"}'`
          : stage === "startup"
            ? "read l"
            : `${boot}; read l; read next`;
        return spawn("sh", ["-c", script], { stdio: ["pipe", "pipe", "ignore"] });
      },
      0,
      400,
    );
    try {
      const a = h.ask("first").catch((err: Error) => err.message);
      const b = h.ask("second").catch((err: Error) => err.message);
      expect(await a).toContain("timed out");
      expect(await b).toContain("timed out");
      expect(await h.ask("third")).toBe("ok");
      expect(count).toBe(2);
    } finally {
      h.stop();
    }
  });
}
