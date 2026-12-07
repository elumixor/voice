import type { Engine } from "./engine.js";
export interface CoreMLOptions {
    /** The `parakeet-serve` binary: a FluidAudio helper reading one audio path per stdin line. */
    binary?: string;
    /** Default 0 (kept loaded: Core ML loads slowly and the Neural Engine holds it cheaply). */
    idleMs?: number;
}
/**
 * Parakeet v3 on Core ML (Apple silicon, the Neural Engine) through a small FluidAudio helper, `parakeet-serve`
 * (README: build it). The fastest on a Mac.
 */
export declare function parakeetCoreML(options?: CoreMLOptions): Engine;
