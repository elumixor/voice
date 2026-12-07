import type { Target } from "./target.js";
/**
 * Dictation into a textarea: the live piece is always the end of its value, replaced as more is heard. A textarea
 * cannot style words, so a copy of its text is laid over it (the textarea's own text turns transparent while dictating,
 * its caret stays) with the new words fading in. Its parent must be positioned (`position: relative`). Typing lets go
 * of the piece; the next one goes after the text.
 */
export declare function textareaTarget(ta: HTMLTextAreaElement, options?: {
    onWrite?: () => void;
}): Target;
