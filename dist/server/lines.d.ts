import type { ChildProcess } from "node:child_process";
/**
 * A helper process that answers one JSON line per request line, in order: one request at a time, the next waiting
 * for the answer before it. `ready` resolves on the helper's `{"ready":true}` line.
 */
export declare function lineChannel(proc: ChildProcess): {
    ready: Promise<void>;
    ask: (line: string) => Promise<string>;
};
