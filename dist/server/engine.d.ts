/** A speech model on the server: a 16 kHz mono WAV -> its text. */
export interface Engine {
    transcribe(wav: Uint8Array, options?: {
        prompt?: string;
    }): Promise<string>;
    /** Loads the model now (before the first request), downloading it when missing. */
    warm?(): Promise<void>;
    /** Frees the model (stops its process). */
    close?(): void;
}
