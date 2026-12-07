import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { clean } from "../core/index.ts";
import type { Engine } from "./engine.ts";
import { helper } from "./process.ts";

export interface CoreMLOptions {
  /** The `parakeet-serve` binary: a FluidAudio helper reading one audio path per stdin line. */
  binary?: string;
  /** Default 0 (kept loaded: Core ML loads slowly and the Neural Engine holds it cheaply). */
  idleMs?: number;
}

/**
 * Parakeet v3 on Core ML (Apple silicon, the Neural Engine) through a small FluidAudio helper, `parakeet-serve`
 * (README: build it). The fastest on a Mac.
 */
export function parakeetCoreML(options: CoreMLOptions = {}): Engine {
  const binary = options.binary ?? join(homedir(), ".cache/fluidaudio/parakeet-serve/.build/release/parakeet-serve");
  const worker = helper(() => spawn(binary, [], { stdio: ["pipe", "pipe", "ignore"] }), options.idleMs ?? 0);
  const check = () => {
    if (!existsSync(binary)) throw new Error(`no parakeet-serve at ${binary}`);
  };
  return {
    async transcribe(wav) {
      check();
      const dir = await mkdtemp(join(tmpdir(), "voice-"));
      try {
        const path = join(dir, "a.wav");
        await writeFile(path, wav);
        return clean(await worker.ask(path));
      } finally {
        void rm(dir, { recursive: true, force: true });
      }
    },
    async warm() {
      check();
      await worker.warm();
    },
    close: worker.stop,
  };
}
