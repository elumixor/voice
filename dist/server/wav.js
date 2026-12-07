/** A 16-bit PCM WAV (as the client sends it) -> float samples and their rate. Throws on anything else. */
export function decodeWav(wav) {
    const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
    const tag = (at) => String.fromCharCode(...wav.subarray(at, at + 4));
    if (wav.length < 12 || tag(0) !== "RIFF" || tag(8) !== "WAVE")
        throw new Error("not a WAV file");
    let at = 12;
    let rate = 0;
    let channels = 1;
    let bits = 0;
    while (at + 8 <= wav.length) {
        const id = tag(at);
        const size = view.getUint32(at + 4, true);
        const body = at + 8;
        if (id === "fmt ") {
            if (view.getUint16(body, true) !== 1)
                throw new Error("WAV is not PCM");
            channels = view.getUint16(body + 2, true);
            rate = view.getUint32(body + 4, true);
            bits = view.getUint16(body + 14, true);
        }
        else if (id === "data") {
            if (bits !== 16 || !rate)
                throw new Error("WAV must be 16-bit PCM");
            const frames = Math.floor(Math.min(size, wav.length - body) / 2 / channels);
            const samples = new Float32Array(frames);
            for (let i = 0; i < frames; i++)
                samples[i] = view.getInt16(body + i * 2 * channels, true) / 0x8000;
            return { samples, rate };
        }
        at = body + size + (size % 2);
    }
    throw new Error("WAV has no data");
}
