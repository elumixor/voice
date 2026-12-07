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
    /** Bumped by every start and stop: a start that resolves after a stop gives its source straight back. */
    let session = 0;
    let piece;
    let ids = 0;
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
        for (const c of p.chunks) {
            all.set(c, at);
            at += c.length;
        }
        const rate = Math.min(p.rate, RATE);
        return new Blob([encodeWav(downsample(all, p.rate, rate), rate)], { type: "audio/wav" });
    };
    const transcribe = (p) => options.transcribe(wav(p), options.prompt?.());
    const fresh = (rate) => ({
        id: ++ids,
        chunks: [],
        length: 0,
        rate,
        spoke: false,
        shown: false,
        quietMs: 0,
    });
    /** The final text of `p`, after anything queued before it; `onDone` always hears of it. */
    const finish = (p, apply) => run(async () => {
        if (!p.spoke || !apply)
            return "";
        return transcribe(p);
    })
        .catch((err) => {
        fail(err);
        return "";
    })
        .then((text) => {
        options.onDone(text, p.id);
        return text;
    });
    function push(samples, rate) {
        piece ??= fresh(rate);
        const p = piece;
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
            while (p.chunks.length > 1 && p.length - (p.chunks[0]?.length ?? 0) > keep) {
                p.length -= p.chunks.shift()?.length ?? 0;
            }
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
            if (piece !== p)
                return;
            p.shown = true;
            options.onText(text, p.id);
        }).catch(fail);
    }
    /** Ends `p` (the current piece, or the last one on stop). */
    function end(p, apply) {
        if (!p.spoke)
            return Promise.resolve(""); // silence: nothing to report
        options.onCut?.(p.id);
        return finish(p, apply || (p.spoke && !p.shown));
    }
    function cut(apply = true) {
        const p = piece;
        if (!p)
            return Promise.resolve("");
        piece = fresh(p.rate);
        return end(p, apply);
    }
    return {
        get active() {
            return !!stopSource;
        },
        async start() {
            if (stopSource)
                return;
            const mine = ++session;
            piece = undefined;
            const stopIt = await source(push);
            if (mine !== session)
                return stopIt(); // stopped while the microphone was being opened
            stopSource = stopIt;
            timer = setInterval(tick, every);
        },
        async stop() {
            session++;
            clearInterval(timer);
            timer = undefined;
            stopSource?.();
            stopSource = undefined;
            const p = piece;
            piece = undefined;
            return p ? end(p, true) : "";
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
    let ctx;
    const release = () => {
        for (const t of stream.getTracks())
            t.stop();
        void ctx?.close();
    };
    try {
        // the context at the microphone's own rate: Firefox refuses a source from a stream at another rate
        const rate = stream.getAudioTracks()[0]?.getSettings().sampleRate;
        ctx = new AudioContext(rate ? { sampleRate: rate } : undefined);
        const audio = ctx;
        // a context made after an await may start suspended (autoplay rules): the mic press allows it to run
        if (audio.state === "suspended")
            await audio.resume().catch(() => undefined);
        const url = URL.createObjectURL(new Blob([WORKLET], { type: "text/javascript" }));
        await audio.audioWorklet.addModule(url);
        URL.revokeObjectURL(url);
        const tap = new AudioWorkletNode(audio, "voice-tap");
        tap.port.onmessage = (e) => push(e.data, audio.sampleRate);
        audio.createMediaStreamSource(stream).connect(tap);
        // a worklet only runs while connected towards the destination; a muted gain keeps it silent
        const mute = audio.createGain();
        mute.gain.value = 0;
        tap.connect(mute).connect(audio.destination);
    }
    catch (err) {
        release();
        throw err;
    }
    return release;
};
