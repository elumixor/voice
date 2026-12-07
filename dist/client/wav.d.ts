/** Audio as the server takes it: 16 kHz mono 16-bit PCM in a WAV file, which every engine reads without a converter. */
export declare const RATE = 16000;
/** `samples` at `from` Hz -> 16 kHz, each output sample the mean of the input samples it covers. */
export declare function downsample(samples: Float32Array, from: number, to?: number): Float32Array;
/** Mono float samples (-1..1) -> a 16-bit PCM WAV file. */
export declare function encodeWav(samples: Float32Array, rate?: number): Uint8Array;
/** The root mean square of `samples`: the level that tells speech from silence. */
export declare function rms(samples: Float32Array): number;
