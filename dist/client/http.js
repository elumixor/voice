/** A transcriber that posts the WAV to `url` (the server's `voiceHandler`) and reads `{ text }` back. */
export function httpTranscriber(url, options = {}) {
    const send = options.fetch ?? fetch;
    return async (wav, prompt) => {
        const extra = typeof options.headers === "function" ? await options.headers() : options.headers;
        const headers = new Headers(extra);
        headers.set("content-type", "audio/wav");
        const target = prompt ? `${url}${url.includes("?") ? "&" : "?"}prompt=${encodeURIComponent(prompt)}` : url;
        const res = await send(target, {
            method: "POST",
            headers,
            body: wav,
            signal: AbortSignal.timeout(options.timeoutMs ?? 15000),
        });
        if (!res.ok)
            throw new Error((await res.text().catch(() => "")) || `voice ${res.status}`);
        return (await res.json()).text ?? "";
    };
}
