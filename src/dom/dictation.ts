import { createRecorder, type RecorderOptions } from "../client/recorder.ts";
import type { Target } from "./target.ts";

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
export function attachDictation(target: Target, options: DictationOptions): Dictation {
  let state: DictationState = "idle";
  /** The state now (read after an await, where TypeScript would keep the narrowed one). */
  const current = () => state;
  let stopping: Promise<void> | undefined;
  const set = (next: DictationState) => {
    state = next;
    options.onState?.(next);
  };
  /** Where each cut piece's final text goes. */
  const settlers = new Map<number, (text: string) => void>();

  const recorder = createRecorder({
    ...options,
    onText: (text) => target.live(text),
    onCut: (piece) => {
      const settle = target.detach();
      if (settle) settlers.set(piece, settle);
    },
    onDone: (text, piece) => {
      const settle = settlers.get(piece);
      settlers.delete(piece);
      if (settle) return settle(text);
      // never shown (cut before its first pass): its words go in now, final at once
      if (text) {
        target.live(text);
        target.detach();
      }
    },
  });

  const unedit = target.onEdit(() => {
    if (state !== "listening") return;
    target.release(); // the finals on their way find their pieces taken over and drop
    void recorder.cut(false);
  });

  const dictation: Dictation = {
    get state() {
      return state;
    },
    async start() {
      if (state !== "idle") return;
      set("starting");
      try {
        await recorder.start();
      } catch (err) {
        if (current() === "starting") set("idle");
        throw err;
      }
      if (current() !== "starting") return; // stopped while the microphone opened
      target.listening(true);
      set("listening");
    },
    stop() {
      if (state === "stopping" && stopping) return stopping;
      if (state === "idle") return Promise.resolve();
      set("stopping");
      stopping = recorder
        .stop()
        .then(() => undefined)
        .finally(() => {
          target.listening(false);
          stopping = undefined;
          set("idle");
        });
      return stopping;
    },
    toggle: () => (state === "idle" ? dictation.start() : dictation.stop()),
    async flush() {
      if (state === "stopping") return stopping;
      if (state === "listening") await recorder.cut(true);
    },
    dispose() {
      unedit();
      void dictation.stop();
      target.dispose();
    },
  };
  return dictation;
}
