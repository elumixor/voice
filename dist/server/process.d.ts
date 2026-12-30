import { type ChildProcess } from "node:child_process";
/**
 * A helper process started on first use, its model kept loaded, and stopped after `idleMs` with no request (a speech
 * model holds ~1 GB). Requests run one at a time; a helper that died is started again on the next request.
 */
export declare function helper(start: () => ChildProcess, idleMs: number, timeoutMs?: number): {
    ask(line: string): Promise<string>;
    warm(): Promise<void>;
    stop: () => void;
};
/** Runs `cmd` to its end; rejects with its stderr's tail on a non-zero exit. */
export declare function run(cmd: string, args: string[]): Promise<void>;
