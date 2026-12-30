import { spawn } from "node:child_process";
import { lineChannel } from "./lines.js";
/**
 * A helper process started on first use, its model kept loaded, and stopped after `idleMs` with no request (a speech
 * model holds ~1 GB). Requests run one at a time; a helper that died is started again on the next request.
 */
export function helper(start, idleMs, timeoutMs) {
    let current;
    let idle;
    let busy = 0;
    let hooked = false;
    const stop = () => {
        clearTimeout(idle);
        current?.proc.kill();
        current = undefined;
    };
    const arm = () => {
        clearTimeout(idle);
        if (idleMs > 0 && !busy)
            idle = setTimeout(stop, idleMs);
    };
    const get = () => {
        if (current && !current.channel.dead)
            return current;
        if (!hooked) {
            hooked = true;
            process.on("exit", stop);
        }
        const proc = start();
        current = { proc, channel: lineChannel(proc, timeoutMs) };
        return current;
    };
    return {
        async ask(line) {
            busy++;
            clearTimeout(idle);
            try {
                return await get().channel.ask(line);
            }
            finally {
                busy--;
                arm();
            }
        },
        async warm() {
            await get().channel.ready;
            arm();
        },
        stop,
    };
}
/** Runs `cmd` to its end; rejects with its stderr's tail on a non-zero exit. */
export function run(cmd, args) {
    return new Promise((res, rej) => {
        const p = spawn(cmd, args, { stdio: ["ignore", "ignore", "pipe"] });
        let err = "";
        p.stderr?.on("data", (d) => {
            err = (err + d).slice(-500);
        });
        p.on("error", rej);
        p.on("close", (code) => (code ? rej(new Error(`${cmd} ${code}: ${err.trim()}`)) : res()));
    });
}
