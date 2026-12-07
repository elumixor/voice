import type { Target } from "./target.js";
/**
 * Dictation into a contenteditable: the piece being spoken is a real span in the text, at the caret where it began (else
 * the end), its new and corrected words fading in. The words are text like any other: click one and fix it while you
 * go on speaking. A hand edit lets go of the piece where it stands; the next piece starts at the caret.
 *
 * The span only ever holds text and word spans, so a host that walks its editor's nodes for the message reads it as
 * text. `onWrite` is called after each change the dictation makes (the host saves its draft, updates its send button).
 */
export declare function editableTarget(el: HTMLElement, options?: {
    onWrite?: () => void;
}): Target;
