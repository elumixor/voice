import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, rename, rm } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { clean } from "../core/index.ts";
import type { Engine } from "./engine.ts";
import { helper, run } from "./process.ts";

export const PARAKEET_V3 = "sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8";

export interface SherpaOptions {
  /** Where models are kept; the model is downloaded here when missing. */
  modelsDir: string;
  /** A sherpa-onnx release model (a NeMo transducer). Default Parakeet TDT 0.6B v3, int8: 25 European languages. */
  model?: string;
  /** CPU threads per request. Default 4. */
  threads?: number;
  /** The model is unloaded after this long with no request (ms). Default 10 minutes; 0 = never. */
  idleMs?: number;
  /** The runtime that runs the worker (Bun, or Node >= 22.18). Default the current one. */
  runtime?: string;
}

/**
 * Parakeet on the CPU through sherpa-onnx (`sherpa-onnx-node`, an optional peer dependency): Linux and macOS, x64 and
 * arm64, no GPU. The model runs in its own process, so its memory goes back when it is idle. On an 8-core x86 server
 * 4 s of speech takes ~0.6 s.
 */
export function sherpaParakeet(options: SherpaOptions): Engine {
  const name = options.model ?? PARAKEET_V3;
  const dir = join(options.modelsDir, name);
  let fetching: Promise<void> | undefined;

  /** The model's files, downloaded (~650 MB) once. */
  const ensure = () =>
    (fetching ??= (async () => {
      if (existsSync(join(dir, "tokens.txt"))) return;
      await mkdir(options.modelsDir, { recursive: true });
      const tmp = join(options.modelsDir, `.${name}.part`);
      await rm(tmp, { recursive: true, force: true });
      await mkdir(tmp);
      const url = `https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/${name}.tar.bz2`;
      await run("sh", ["-c", `curl -fsSL "$0" | tar xj -C "$1"`, url, tmp]);
      await rename(join(tmp, name), dir);
      await rm(tmp, { recursive: true, force: true });
    })().catch((err) => {
      fetching = undefined;
      throw err;
    }));

  const worker = helper(
    () =>
      spawn(
        options.runtime ?? process.execPath,
        [
          fileURLToPath(new URL(`./sherpa-worker${import.meta.url.endsWith(".ts") ? ".ts" : ".js"}`, import.meta.url)),
          dir,
          String(options.threads ?? 4),
        ],
        {
          stdio: ["pipe", "pipe", "inherit"],
        },
      ),
    options.idleMs ?? 10 * 60_000,
  );

  return {
    async transcribe(wav) {
      await ensure();
      return clean(await worker.ask(JSON.stringify({ wav: Buffer.from(wav).toString("base64") })));
    },
    async warm() {
      await ensure();
      await worker.warm();
    },
    close: worker.stop,
  };
}
