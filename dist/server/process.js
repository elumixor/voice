import { spawn } from "node:child_process";
import { lineChannel } from "./lines.js";
/**
 * A helper process started on first use, its model kept loaded, and stopped after `idleMs` with no request (a speech
 * model holds ~1 GB). Requests run one at a time.
 */
export function helper(start, idleMs) {
    let current;
    let idle;
    let busy = 0;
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
        if (current)
            return current;
        const proc = start();
        const channel = lineChannel(proc);
        const mine = { proc, channel };
        proc.on("exit", () => current === mine && (current = undefined));
        current = mine;
        return mine;
    };
    process.on("exit", stop);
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
        p.stderr.on("data", (d) => (err = (err + d).slice(-500)));
        p.on("error", rej);
        p.on("exit", (code) => (code ? rej(new Error(`${cmd} ${code}: ${err.trim()}`)) : res()));
    });
}
