import type { Transcribe } from "../core/index.ts";

export interface HttpOptions {
  /** Headers for each request (a bearer token); a function is called per request. */
  headers?: HeadersInit | (() => HeadersInit | Promise<HeadersInit>);
  fetch?: typeof fetch;
  /** A request that takes longer fails (ms), so a stuck server never holds dictation. Default 15000. */
  timeoutMs?: number;
}

/** A transcriber that posts the WAV to `url` (the server's `voiceHandler`) and reads `{ text }` back. */
export function httpTranscriber(url: string, options: HttpOptions = {}): Transcribe {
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
    if (!res.ok) throw new Error((await res.text().catch(() => "")) || `voice ${res.status}`);
    return ((await res.json()) as { text?: string }).text ?? "";
  };
}
