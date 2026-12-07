import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, rename, rm } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { clean } from "../core/index.js";
import { helper, run } from "./process.js";
export const PARAKEET_V3 = "sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8";
/**
 * Parakeet on the CPU through sherpa-onnx (`sherpa-onnx-node`, an optional peer dependency): Linux and macOS, x64 and
 * arm64, no GPU. The model runs in its own process, so its memory goes back when it is idle. On an 8-core x86 server
 * 4 s of speech takes ~0.6 s.
 */
export function sherpaParakeet(options) {
    const name = options.model ?? PARAKEET_V3;
    const dir = join(options.modelsDir, name);
    let fetching;
    /** The model's files, downloaded (~650 MB) once. */
    const ensure = () => (fetching ??= (async () => {
        if (existsSync(join(dir, "tokens.txt")))
            return;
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
    const worker = helper(() => spawn(options.runtime ?? process.execPath, [
        fileURLToPath(new URL(`./sherpa-worker${import.meta.url.endsWith(".ts") ? ".ts" : ".js"}`, import.meta.url)),
        dir,
        String(options.threads ?? 4),
    ], {
        stdio: ["pipe", "pipe", "inherit"],
    }), options.idleMs ?? 10 * 60_000);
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
