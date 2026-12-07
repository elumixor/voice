import type { Transcribe } from "../core/index.js";
export interface HttpOptions {
    /** Headers for each request (a bearer token); a function is called per request. */
    headers?: HeadersInit | (() => HeadersInit | Promise<HeadersInit>);
    fetch?: typeof fetch;
    /** A request that takes longer fails (ms), so a stuck server never holds dictation. Default 15000. */
    timeoutMs?: number;
}
/** A transcriber that posts the WAV to `url` (the server's `voiceHandler`) and reads `{ text }` back. */
export declare function httpTranscriber(url: string, options?: HttpOptions): Transcribe;
