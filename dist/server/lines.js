import { createInterface } from "node:readline";
/**
 * A helper process that answers one JSON line per request line, in order: one request at a time, the next waiting
 * for the answer before it. `ready` resolves on the helper's `{"ready":true}` line. Once the process is gone (it
 * exited, or never started) every request still waiting, and every later one, fails at once: `dead` tells the owner
 * to start another. A stalled startup or response retires the helper, so later requests can recover.
 */
export function lineChannel(proc, timeoutMs = 60_000) {
    let deadline;
    let booting = true;
    const waiting = [];
    let gone;
    let started;
    let failed;
    const ready = new Promise((res, rej) => {
        started = res;
        failed = rej;
    });
    ready.catch(() => undefined);
    const die = (err) => {
        if (gone)
            return;
        gone = err;
        clearTimeout(deadline);
        failed(err);
        for (const w of waiting.splice(0))
            w(JSON.stringify({ error: err.message }));
    };
    const arm = () => {
        deadline = setTimeout(() => {
            die(new Error("speech helper timed out"));
            proc.kill("SIGKILL");
        }, timeoutMs);
    };
    arm();
    if (proc.stdout) {
        createInterface({ input: proc.stdout }).on("line", (line) => {
            if (gone)
                return;
            if (booting) {
                try {
                    if (JSON.parse(line)?.ready !== true)
                        return;
                }
                catch {
                    return;
                }
                booting = false;
                clearTimeout(deadline);
                return started();
            }
            clearTimeout(deadline);
            waiting.shift()?.(line);
        });
    }
    proc.stdin?.on("error", (err) => die(err));
    proc.on("error", (err) => die(err));
    // `close`, not `exit`: the last answers on stdout can still come after the exit
    proc.on("close", (code, signal) => die(new Error(`speech helper exited (${signal ?? code})`)));
    let queue = Promise.resolve();
    const ask = (line) => {
        const run = async () => {
            await ready;
            if (gone)
                throw gone;
            const answer = await new Promise((res) => {
                waiting.push(res);
                arm();
                proc.stdin?.write(`${line}\n`);
            });
            const out = JSON.parse(answer);
            if (out.error)
                throw new Error(out.error);
            return out.text ?? "";
        };
        const next = queue.then(run, run);
        queue = next.catch(() => undefined);
        return next;
    };
    return {
        ready,
        ask,
        get dead() {
            return !!gone;
        },
    };
}
