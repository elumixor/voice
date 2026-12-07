/** Where dictated words go: a contenteditable (`editableTarget`) or a textarea (`textareaTarget`). */
export interface Target {
    /** The live piece's text so far; it replaces what the piece showed last. */
    live(text: string): void;
    /** The piece is final (with its last text, when given): it stays as typed text, the next piece starts anew. */
    settle(text?: string): void;
    /** Calls `fn` when the user edits by hand; returns the unsubscribe. */
    onEdit(fn: () => void): () => void;
    /** Dictation started or stopped. */
    listening(on: boolean): void;
    dispose(): void;
}
