import type { IncomingMessage, ServerResponse } from "node:http";
import type { Engine } from "./engine.ts";

export interface HandlerOptions {
  /** The largest recording taken (bytes). Default 4 MB (~2 minutes of 16 kHz speech). */
  maxBytes?: number;
}

/**
 * `POST` with a WAV body (and `?prompt=` words to expect) -> `{ text }`; 413 when too large, 503 with the reason when
 * the model fails. A Fetch-API handler: Bun.serve, Hono, Nitro, Next route handlers, workers.
 */
export function voiceHandler(engine: Engine, options: HandlerOptions = {}) {
  const max = options.maxBytes ?? 4 * 1024 * 1024;
  return async (req: Request): Promise<Response> => {
    if (req.method !== "POST") return new Response("POST a WAV", { status: 405 });
    const wav = new Uint8Array(await req.arrayBuffer());
    if (wav.length > max) return new Response("recording too long", { status: 413 });
    if (!wav.length) return Response.json({ text: "" });
    try {
      const prompt = new URL(req.url, "http://x").searchParams.get("prompt") ?? undefined;
      return Response.json({ text: await engine.transcribe(wav, { prompt }) });
    } catch (err) {
      return new Response((err as Error).message, { status: 503 });
    }
  };
}

/** The same for Node's http and Connect-style middleware (Vite's dev server: `server.middlewares.use(path, it)`). */
export function voiceMiddleware(engine: Engine, options: HandlerOptions = {}) {
  const handle = voiceHandler(engine, options);
  return async (req: IncomingMessage, res: ServerResponse) => {
    const chunks: Uint8Array<ArrayBuffer>[] = [];
    for await (const c of req) chunks.push(new Uint8Array(c as Buffer));
    const out = await handle(
      new Request(new URL(req.url ?? "/", "http://localhost").href, {
        method: req.method,
        body: req.method === "POST" ? new Blob(chunks) : undefined,
      }),
    );
    res.statusCode = out.status;
    for (const [k, v] of out.headers) res.setHeader(k, v);
    res.end(Buffer.from(await out.arrayBuffer()));
  };
}
