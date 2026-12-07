import type { ChildProcess } from "node:child_process";
import { createInterface } from "node:readline";

/**
 * A helper process that answers one JSON line per request line, in order: one request at a time, the next waiting
 * for the answer before it. `ready` resolves on the helper's `{"ready":true}` line.
 */
export function lineChannel(proc: ChildProcess) {
  const waiting: ((line: string) => void)[] = [];
  let started!: () => void;
  let failed!: (err: Error) => void;
  const ready = new Promise<void>((res, rej) => ((started = res), (failed = rej)));
  ready.catch(() => undefined);
  createInterface({ input: proc.stdout! }).on("line", (line) => {
    if (line.includes('"ready"')) return started();
    waiting.shift()?.(line);
  });
  proc.on("exit", (code) => {
    const err = new Error(`speech helper exited (${code})`);
    failed(err);
    for (const w of waiting.splice(0)) w(JSON.stringify({ error: err.message }));
  });
  let queue: Promise<unknown> = Promise.resolve();
  const ask = (line: string) => {
    const run = async () => {
      await ready;
      const answer = await new Promise<string>((res) => {
        waiting.push(res);
        proc.stdin!.write(`${line}\n`);
      });
      const out = JSON.parse(answer) as { text?: string; error?: string };
      if (out.error) throw new Error(out.error);
      return out.text ?? "";
    };
    const next = queue.then(run, run);
    queue = next.catch(() => undefined);
    return next;
  };
  return { ready, ask };
}
