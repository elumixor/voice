import { createRecorder, type RecorderOptions } from "../client/recorder.ts";
import type { Target } from "./target.ts";

export type DictationState = "idle" | "starting" | "listening" | "stopping";

export interface DictationOptions extends Omit<RecorderOptions, "onText" | "onDone"> {
  /** The state changed (for the mic button). */
  onState?: (state: DictationState) => void;
}

export interface Dictation {
  start(): Promise<void>;
  /** Stops; resolves once the last piece's final text is in. */
  stop(): Promise<void>;
  toggle(): Promise<void>;
  /** Ends the current piece and waits for its final text, listening on (before a send). */
  flush(): Promise<void>;
  readonly state: DictationState;
  dispose(): void;
}

/**
 * The recorder wired to a target: each piece's text goes live into it, its final text settles there, and a hand edit
 * keeps the piece as it stands (its final pass is dropped) and starts the next one.
 */
export function attachDictation(target: Target, options: DictationOptions): Dictation {
  let state: DictationState = "idle";
  const set = (next: DictationState) => {
    state = next;
    options.onState?.(next);
  };
  const recorder = createRecorder({
    ...options,
    onText: (t) => target.live(t),
    onDone: (t) => target.settle(t),
  });
  const unedit = target.onEdit(() => {
    if (state !== "listening") return;
    void recorder.cut(false);
    target.settle();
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
        set("idle");
        throw err;
      }
      target.listening(true);
      set("listening");
    },
    async stop() {
      if (state !== "listening") return;
      set("stopping");
      try {
        await recorder.stop();
      } finally {
        target.listening(false);
        set("idle");
      }
    },
    toggle: () => (state === "idle" ? dictation.start() : dictation.stop()),
    async flush() {
      if (state === "listening") await recorder.cut(true);
    },
    dispose() {
      unedit();
      void recorder.stop();
      target.dispose();
    },
  };
  return dictation;
}
