# @elumixor/voice

Live dictation for web apps. Words show up while you speak, later passes fix them as more is heard, and they stay
editable: click a word and fix it while you go on talking. Speech is turned into text by a local model on your own
server (Parakeet or Whisper), so no audio goes to a third party.

How it works: the browser reads the microphone as raw samples. About once a second it sends the current piece of speech
(16 kHz WAV) to the server and shows the whole piece again. When you pause, the piece is transcribed one last time
and kept, and the next words start a new piece, so every request stays short. Silence is never sent.

```sh
bun add @elumixor/voice
```

The package ships TypeScript sources (ESM), for Bun and bundlers (Vite, esbuild).

## Modules

| Import | Runs in | What it does |
| --- | --- | --- |
| `@elumixor/voice` | anywhere | Word diffing (which words are new and should animate in), joining pieces, cleaning model output |
| `@elumixor/voice/client` | browser | `createRecorder`: microphone -> pieces -> transcriber; `httpTranscriber` |
| `@elumixor/voice/dom` | browser | `attachDictation` + `editableTarget` (contenteditable) or `textareaTarget` |
| `@elumixor/voice/style.css` | browser | The fade-in of new words and the listening dot |
| `@elumixor/voice/server` | Bun / Node | Engines (`sherpaParakeet`, `parakeetCoreML`, `whisperCpp`) and `voiceHandler` |

## Browser

```ts
import { httpTranscriber } from "@elumixor/voice/client";
import { attachDictation, editableTarget } from "@elumixor/voice/dom";
import "@elumixor/voice/style.css";

const editor = document.querySelector<HTMLElement>("[contenteditable]")!;
const dictation = attachDictation(editableTarget(editor, { onWrite: saveDraft }), {
  transcribe: httpTranscriber("/api/voice", { headers: { authorization: `Bearer ${token}` } }),
  onState: (state) => (micButton.dataset.state = state), // idle | starting | listening | stopping
});

micButton.onclick = () => dictation.toggle();
// before sending: wait for the last words' final text
await dictation.flush();
```

`editableTarget` writes the piece being spoken as a span at the caret, so it works inside an editor that has its own
chips and formatting. `textareaTarget` keeps the piece at the end of a textarea and lays a copy over it for the
animation (the textarea's parent needs `position: relative`). For something else, implement `Target`
(`live`, `settle`, `onEdit`, `listening`, `dispose`).

The recorder alone (no DOM binding):

```ts
const recorder = createRecorder({
  transcribe,
  onText: (piece) => {}, // the current piece so far, the whole piece each time
  onDone: (piece) => {}, // the piece's final text
  every: 1000, // ms between passes while you speak
  pauseMs: 700, // silence that ends a piece
  speechRms: 0.015, // the level that counts as speech
  maxPieceMs: 20000,
});
```

Theme the animation with `--voice-accent` (the colour a new word arrives in) and `--voice-rec` (the dot).

## Server

```ts
import { sherpaParakeet, voiceHandler } from "@elumixor/voice/server";

const engine = sherpaParakeet({ modelsDir: "./data/voice" });
const handle = voiceHandler(engine); // (Request) => Promise<Response>: POST a WAV, get { text }

Bun.serve({ routes: { "/api/voice": handle } });
```

`voiceMiddleware(engine)` is the same for Node's http and Connect (Vite: `server.middlewares.use("/voice", it)`).

| Engine | Where | Notes |
| --- | --- | --- |
| `sherpaParakeet` | Linux, macOS; CPU | Parakeet TDT 0.6B v3 int8 over [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx), 25 European languages. `bun add sherpa-onnx-node`. Downloads the model (~650 MB) on first use. Runs in its own process, unloaded after 10 idle minutes (~1 GB RAM while loaded). 4 s of speech ~0.6 s on 8 x86 cores. |
| `parakeetCoreML` | macOS, Apple silicon | The same model on the Neural Engine through a [FluidAudio](https://github.com/FluidInference/FluidAudio) helper (below). The fastest on a Mac. |
| `whisperCpp` | anywhere whisper.cpp builds | `whisper-server` with large-v3-turbo. Slower, but takes a prompt: the client's `prompt` words (names, jargon) come out spelled right. |

An engine is `{ transcribe(wav, { prompt }) }`, so another model takes a few lines.

### parakeet-serve (Core ML)

A FluidAudio helper reading one audio path per stdin line and answering one JSON line:

```swift
// Sources/parakeet-serve/main.swift
import FluidAudio
import Foundation

let models = try await AsrModels.downloadAndLoad(version: .v3)
let asr = AsrManager(config: .default)
try await asr.loadModels(models)
print("{\"ready\":true}"); fflush(stdout)
while let line = readLine() {
    var out: [String: String] = [:]
    do {
        var state = TdtDecoderState.make(decoderLayers: await asr.decoderLayerCount)
        out["text"] = try await asr.transcribe(URL(fileURLWithPath: line), decoderState: &state).text
    } catch { out["error"] = "\(error)" }
    print(String(data: try JSONSerialization.data(withJSONObject: out), encoding: .utf8)!); fflush(stdout)
}
```

Build it with `swift build -c release` in `~/.cache/fluidaudio/parakeet-serve` (the default path), or pass `binary`.

## License

MIT
