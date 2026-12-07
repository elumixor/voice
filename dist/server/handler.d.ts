import type { IncomingMessage, ServerResponse } from "node:http";
import type { Engine } from "./engine.js";
export interface HandlerOptions {
    /** The largest recording taken (bytes). Default 4 MB (~2 minutes of 16 kHz speech). */
    maxBytes?: number;
}
/**
 * `POST` with a WAV body (and `?prompt=` words to expect) -> `{ text }`; 413 when too large, 503 with the reason when
 * the model fails. A Fetch-API handler: Bun.serve, Hono, Nitro, Next route handlers, workers.
 */
export declare function voiceHandler(engine: Engine, options?: HandlerOptions): (req: Request) => Promise<Response>;
/** The same for Node's http and Connect-style middleware (Vite's dev server: `server.middlewares.use(path, it)`). */
export declare function voiceMiddleware(engine: Engine, options?: HandlerOptions): (req: IncomingMessage, res: ServerResponse) => Promise<void>;
