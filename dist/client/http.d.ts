import type { Transcribe } from "../core/index.ts";
export interface HttpOptions {
    /** Headers for each request (a bearer token); a function is called per request. */
    headers?: HeadersInit | (() => HeadersInit | Promise<HeadersInit>);
    fetch?: typeof fetch;
}
/** A transcriber that posts the WAV to `url` (the server's `voiceHandler`) and reads `{ text }` back. */
export declare function httpTranscriber(url: string, options?: HttpOptions): Transcribe;
