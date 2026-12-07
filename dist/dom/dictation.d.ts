import { type RecorderOptions } from "../client/recorder.ts";
import type { Target } from "./target.ts";
export type DictationState = "idle" | "starting" | "listening" | "stopping";
export interface DictationOptions extends Omit<RecorderOptions, "onText" | "onDone"> {
    /** The state changed (for the mic button). */
    onState?: (state: DictationState) => void;
}
export interface Dictation {
    start(): Promise<void>;
    /** Stops; resolves once the last piece's final text is in. */
    stop(): Promise<void>;
    toggle(): Promise<void>;
    /** Ends the current piece and waits for its final text, listening on (before a send). */
    flush(): Promise<void>;
    readonly state: DictationState;
    dispose(): void;
}
/**
 * The recorder wired to a target: each piece's text goes live into it, its final text settles there, and a hand edit
 * keeps the piece as it stands (its final pass is dropped) and starts the next one.
 */
export declare function attachDictation(target: Target, options: DictationOptions): Dictation;
