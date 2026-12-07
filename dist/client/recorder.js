import { downsample, encodeWav, RATE, rms } from "./wav.js";
/** Silence kept before the first word of a piece (ms): enough for the onset, not a long quiet lead. */
const LEAD_MS = 400;
export function createRecorder(options) {
    const every = options.every ?? 1000;
    const pauseMs = options.pauseMs ?? 700;
    const speech = options.speechRms ?? 0.015;
    const maxPieceMs = options.maxPieceMs ?? 20000;
    const source = options.source ?? microphone;
    let stopSource;
    let piece;
    let timer;
    let queue = Promise.resolve();
    let pending = 0;
    const run = (job) => {
        pending++;
        const next = queue.then(job, job).finally(() => pending--);
        queue = next.catch(() => undefined);
        return next;
    };
    const fail = (err) => options.onError?.(err instanceof Error ? err : new Error(String(err)));
    const wav = (p) => {
        const all = new Float32Array(p.length);
        let at = 0;
        for (const c of p.chunks)
            all.set(c, (at += c.length) - c.length);
        return new Blob([encodeWav(downsample(all, p.rate, RATE))], { type: "audio/wav" });
    };
    const transcribe = (p) => options.transcribe(wav(p), options.prompt?.());
    const fresh = (rate) => ({ chunks: [], length: 0, rate, spoke: false, quietMs: 0 });
    /** The final text of `p`, after anything queued before it. */
    const finish = (p, apply) => run(async () => {
        if (!p.spoke)
            return "";
        const text = await transcribe(p);
        if (apply && text)
            options.onDone(text);
        return text;
    }).catch((err) => (fail(err), ""));
    function push(samples, rate) {
        const p = (piece ??= fresh(rate));
        p.chunks.push(samples);
        p.length += samples.length;
        const level = rms(samples);
        options.onLevel?.(level);
        const ms = (samples.length / rate) * 1000;
        if (level > speech) {
            p.spoke = true;
            p.quietMs = 0;
        }
        else if (p.spoke) {
            p.quietMs += ms;
            if (p.quietMs > pauseMs)
                return void cut();
        }
        else {
            // nothing said yet: keep only a short lead, so silence never grows a request
            const keep = (LEAD_MS / 1000) * rate;
            while (p.chunks.length > 1 && p.length - p.chunks[0].length > keep)
                p.length -= p.chunks.shift().length;
        }
        if (p.spoke && (p.length / rate) * 1000 > maxPieceMs)
            void cut();
    }
    /** The current piece so far; skipped while anything is still being transcribed. */
    function tick() {
        const p = piece;
        if (!p?.spoke || pending)
            return;
        void run(async () => {
            const text = await transcribe(p);
            if (piece === p)
                options.onText(text);
        }).catch(fail);
    }
    function cut(apply = true) {
        const p = piece;
        if (!p)
            return Promise.resolve("");
        piece = fresh(p.rate);
        return finish(p, apply);
    }
    return {
        get active() {
            return !!stopSource;
        },
        async start() {
            if (stopSource)
                return;
            piece = undefined;
            stopSource = await source(push);
            timer = setInterval(tick, every);
        },
        async stop() {
            clearInterval(timer);
            timer = undefined;
            stopSource?.();
            stopSource = undefined;
            const p = piece;
            piece = undefined;
            return p ? finish(p, true) : "";
        },
        cut,
    };
}
/** The worklet that hands the page the microphone's samples, ~2048 at a time. */
const WORKLET = `registerProcessor("voice-tap", class extends AudioWorkletProcessor {
  constructor() { super(); this.buf = new Float32Array(2048); this.n = 0; }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (!ch) return true;
    for (let i = 0; i < ch.length; i++) {
      this.buf[this.n++] = ch[i];
      if (this.n === this.buf.length) { this.port.postMessage(this.buf); this.buf = new Float32Array(2048); this.n = 0; }
    }
    return true;
  }
});`;
/** The microphone, echo-cancelled and denoised, as mono samples at the device's own rate. */
export const microphone = async (push) => {
    const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 },
    });
    const ctx = new AudioContext();
    try {
        const url = URL.createObjectURL(new Blob([WORKLET], { type: "text/javascript" }));
        await ctx.audioWorklet.addModule(url);
        URL.revokeObjectURL(url);
        const tap = new AudioWorkletNode(ctx, "voice-tap");
        tap.port.onmessage = (e) => push(e.data, ctx.sampleRate);
        ctx.createMediaStreamSource(stream).connect(tap);
        // a worklet only runs while connected towards the destination; a muted gain keeps it silent
        const mute = ctx.createGain();
        mute.gain.value = 0;
        tap.connect(mute).connect(ctx.destination);
    }
    catch (err) {
        for (const t of stream.getTracks())
            t.stop();
        void ctx.close();
        throw err;
    }
    return () => {
        for (const t of stream.getTracks())
            t.stop();
        void ctx.close();
    };
};
