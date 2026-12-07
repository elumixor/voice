import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { clean } from "../core/index.js";
/**
 * whisper.cpp's `whisper-server`, started on first use and kept running. Slower than Parakeet, but it takes a prompt:
 * the words it should expect (names, jargon) come out spelled right.
 */
export function whisperCpp(options = {}) {
    const model = options.model ?? join(homedir(), ".cache/whisper/ggml-large-v3-turbo-q5_0.bin");
    const port = options.port ?? 8771;
    const base = `http://127.0.0.1:${port}`;
    let proc;
    let ready;
    let hooked = false;
    const up = () => fetch(base).then(() => true, () => false);
    function server() {
        if (ready)
            return ready;
        if (!existsSync(model))
            return Promise.reject(new Error(`no Whisper model at ${model}`));
        const p = spawn(options.binary ?? "whisper-server", ["-m", model, "--port", String(port), "-l", options.language ?? "auto", "-nlp"], {
            stdio: "ignore",
        });
        proc = p;
        let failed;
        p.on("error", (err) => {
            failed = err;
        });
        p.on("exit", () => {
            if (proc !== p)
                return;
            proc = undefined;
            ready = undefined;
        });
        if (!hooked) {
            hooked = true;
            process.on("exit", () => proc?.kill());
        }
        ready = (async () => {
            for (let i = 0; i < 120; i++) {
                if (failed)
                    throw failed;
                if (proc !== p)
                    throw new Error("whisper-server exited");
                if (await up())
                    return;
                await new Promise((r) => setTimeout(r, 250));
            }
            throw new Error("whisper-server did not start");
        })();
        ready.catch(() => (p.kill(), (ready = undefined)));
        return ready;
    }
    return {
        async transcribe(wav, { prompt } = {}) {
            await server();
            const form = new FormData();
            form.append("file", new Blob([wav.slice()], { type: "audio/wav" }), "a.wav");
            form.append("response_format", "json");
            form.append("temperature", "0");
            if (prompt)
                form.append("prompt", prompt);
            const res = await fetch(`${base}/inference`, { method: "POST", body: form });
            if (!res.ok)
                throw new Error(`whisper ${res.status}`);
            return clean((await res.json()).text ?? "");
        },
        warm: () => server(),
        close: () => proc?.kill(),
    };
}
