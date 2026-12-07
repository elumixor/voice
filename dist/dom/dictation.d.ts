import { type RecorderOptions } from "../client/recorder.js";
import type { Target } from "./target.js";
export type DictationState = "idle" | "starting" | "listening" | "stopping";
export interface DictationOptions extends Omit<RecorderOptions, "onText" | "onCut" | "onDone"> {
    /** The state changed (for the mic button). */
    onState?: (state: DictationState) => void;
}
export interface Dictation {
    start(): Promise<void>;
    /** Stops; resolves once the last piece's final text is in. */
    stop(): Promise<void>;
    toggle(): Promise<void>;
    /** Ends the current piece and waits for its final text, listening on (before a send); while stopping, waits for the stop. */
    flush(): Promise<void>;
    readonly state: DictationState;
    dispose(): void;
}
/**
 * The recorder wired to a target: each piece's text goes live into it and its final text replaces it there. A hand
 * edit keeps every piece as it stands (finals still on their way are dropped) and the next words start a new piece.
 */
export declare function attachDictation(target: Target, options: DictationOptions): Dictation;
