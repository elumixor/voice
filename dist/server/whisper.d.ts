import type { Engine } from "./engine.js";
export interface WhisperOptions {
    /** A ggml model. Default large-v3-turbo q5_0 in ~/.cache/whisper. */
    model?: string;
    port?: number;
    /** The `whisper-server` binary (whisper.cpp). */
    binary?: string;
    /** Language code, or "auto". */
    language?: string;
}
/**
 * whisper.cpp's `whisper-server`, started on first use and kept running. Slower than Parakeet, but it takes a prompt:
 * the words it should expect (names, jargon) come out spelled right.
 */
export declare function whisperCpp(options?: WhisperOptions): Engine;
