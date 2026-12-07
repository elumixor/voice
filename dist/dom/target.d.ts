/** Where dictated words go: a contenteditable (`editableTarget`) or a textarea (`textareaTarget`). */
export interface Target {
    /** The live piece's text so far; it replaces what the piece showed last (its place is made on its first text). */
    live(text: string): void;
    /**
     * The live piece is no longer live (it was cut; its final text is on the way). Returns what writes that final text
     * in its place: a no-op once the user edited it or it left the editor, and for "" (the shown text stays). Undefined
     * when no piece was live.
     */
    detach(): ((text: string) => void) | undefined;
    /** The user took over: the live piece and every piece still waiting for its final text stay as they are. */
    release(): void;
    /** Calls `fn` when the user edits by hand (or moves the caret into the live piece); returns the unsubscribe. */
    onEdit(fn: () => void): () => void;
    /** Dictation started or stopped. */
    listening(on: boolean): void;
    dispose(): void;
}
