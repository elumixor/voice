import type { Transcribe } from "../core/index.js";
/**
 * Dictation in the browser: the microphone is read as raw samples, and the current piece of speech is transcribed about
 * once a second, so its text grows while you speak (`onText`, the whole piece each time: a later pass may correct
 * earlier words). A pause ends the piece (`onCut`, at once): its whole recording is transcribed once more (`onDone`,
 * the final text) and the next words start a new one, so each request stays short. Silence alone is never sent.
 *
 * Every transcription runs in one queue: a piece's final text always arrives before the next piece's first. Each piece
 * has an id, passed to every callback, so a binding can tell which piece a text belongs to.
 */
export interface RecorderOptions {
    transcribe: Transcribe;
    /** Words the model should expect (names, jargon), read before each request. */
    prompt?: () => string;
    /** The current piece's text so far. */
    onText: (text: string, piece: number) => void;
    /** A piece with speech in it ended (a pause, `cut` or `stop`); its final text follows in `onDone`. Called at once. */
    onCut?: (piece: number) => void;
    /** A cut piece's final text, for every piece `onCut` reported: "" when the pass failed or `cut(false)` dropped it. */
    onDone: (text: string, piece: number) => void;
    onError?: (error: Error) => void;
    /** The microphone's level (RMS), about 20 times a second. */
    onLevel?: (level: number) => void;
    /** How often the current piece is transcribed while you speak (ms). Default 1000. */
    every?: number;
    /** Silence after speech that ends a piece (ms). Default 700. */
    pauseMs?: number;
    /** The level that counts as speech. Default 0.015. */
    speechRms?: number;
    /** A piece longer than this is ended even without a pause (ms). Default 20000. */
    maxPieceMs?: number;
    /** Where samples come from; default the microphone. Returns a function that stops it. */
    source?: Source;
}
/** Calls `push` with mono samples at `rate` Hz until the returned stop is called. */
export type Source = (push: (samples: Float32Array, rate: number) => void) => Promise<() => void>;
export interface Recorder {
    /** Starts listening. Throws when the microphone is refused. */
    start(): Promise<void>;
    /** Stops listening; resolves with the last piece's final text (also sent to `onDone`). */
    stop(): Promise<string>;
    /**
     * Ends the current piece now and starts the next. `apply` false = the user typed over it: its final pass is skipped,
     * unless none of its text was shown yet (then those words would be lost).
     */
    cut(apply?: boolean): Promise<string>;
    readonly active: boolean;
}
export declare function createRecorder(options: RecorderOptions): Recorder;
/** The microphone, echo-cancelled and denoised, as mono samples at the device's own rate. */
export declare const microphone: Source;
