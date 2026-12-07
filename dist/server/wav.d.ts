/** A 16-bit PCM WAV (as the client sends it) -> float samples and their rate. Throws on anything else. */
export declare function decodeWav(wav: Uint8Array): {
    samples: Float32Array;
    rate: number;
};
