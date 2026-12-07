import type { Engine } from "./engine.js";
export declare const PARAKEET_V3 = "sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8";
export interface SherpaOptions {
    /** Where models are kept; the model is downloaded here when missing. */
    modelsDir: string;
    /** A sherpa-onnx release model (a NeMo transducer). Default Parakeet TDT 0.6B v3, int8: 25 European languages. */
    model?: string;
    /** CPU threads per request. Default 4. */
    threads?: number;
    /** The model is unloaded after this long with no request (ms). Default 10 minutes; 0 = never. */
    idleMs?: number;
    /** The runtime that runs the worker (Bun, or Node >= 22.18). Default the current one. */
    runtime?: string;
}
/**
 * Parakeet on the CPU through sherpa-onnx (`sherpa-onnx-node`, an optional peer dependency): Linux and macOS, x64 and
 * arm64, no GPU. The model runs in its own process, so its memory goes back when it is idle. On an 8-core x86 server
 * 4 s of speech takes ~0.6 s.
 */
export declare function sherpaParakeet(options: SherpaOptions): Engine;
