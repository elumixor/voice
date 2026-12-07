/**
 * `POST` with a WAV body (and `?prompt=` words to expect) -> `{ text }`; 413 when too large, 503 with the reason when
 * the model fails. A Fetch-API handler: Bun.serve, Hono, Nitro, Next route handlers, workers.
 */
export function voiceHandler(engine, options = {}) {
    const max = options.maxBytes ?? 4 * 1024 * 1024;
    return async (req) => {
        if (req.method !== "POST")
            return new Response("POST a WAV", { status: 405 });
        const wav = new Uint8Array(await req.arrayBuffer());
        if (wav.length > max)
            return new Response("recording too long", { status: 413 });
        if (!wav.length)
            return Response.json({ text: "" });
        try {
            const prompt = new URL(req.url, "http://x").searchParams.get("prompt") ?? undefined;
            return Response.json({ text: await engine.transcribe(wav, { prompt }) });
        }
        catch (err) {
            return new Response(err.message, { status: 503 });
        }
    };
}
/** The same for Node's http and Connect-style middleware (Vite's dev server: `server.middlewares.use(path, it)`). */
export function voiceMiddleware(engine, options = {}) {
    const handle = voiceHandler(engine, options);
    return async (req, res) => {
        const chunks = [];
        for await (const c of req)
            chunks.push(new Uint8Array(c));
        const out = await handle(new Request(new URL(req.url ?? "/", "http://localhost").href, {
            method: req.method,
            body: req.method === "POST" ? new Blob(chunks) : undefined,
        }));
        res.statusCode = out.status;
        for (const [k, v] of out.headers)
            res.setHeader(k, v);
        res.end(Buffer.from(await out.arrayBuffer()));
    };
}
