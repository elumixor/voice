import type { ChildProcess } from "node:child_process";
/**
 * A helper process that answers one JSON line per request line, in order: one request at a time, the next waiting
 * for the answer before it. `ready` resolves on the helper's `{"ready":true}` line. Once the process is gone (it
 * exited, or never started) every request still waiting, and every later one, fails at once: `dead` tells the owner
 * to start another. A stalled startup or response retires the helper, so later requests can recover.
 */
export declare function lineChannel(proc: ChildProcess, timeoutMs?: number): {
    ready: Promise<void>;
    ask: (line: string) => Promise<string>;
    readonly dead: boolean;
};
