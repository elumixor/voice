/**
 * The logic every part shares, with no browser or server in it: how a piece of speech is cut into words, which of its
 * words are new since it was last shown (those animate in), and how a piece joins the text before it.
 */
/** A transcriber: a WAV recording (16 kHz mono) -> its text. `prompt` = words it should expect (names, jargon). */
export type Transcribe = (wav: Blob, prompt?: string) => Promise<string>;
/** The words of a text and the gaps between them, in order: `"a  b"` -> `["a", "  ", "b"]`. */
export declare function tokens(text: string): string[];
/** How many leading words `next` shares with `shown`: the words after them are new (or corrected) and animate in. */
export declare function sharedWords(shown: readonly string[], next: readonly string[]): number;
export type Word = {
    text: string;
    fresh: boolean;
    index: number;
};
export type Token = Word | {
    gap: string;
};
/**
 * A piece as it should show after `shown` (its words shown last): each word marked fresh when it is new or changed,
 * with its position among the fresh ones (for a staggered animation).
 */
export declare function layout(text: string, shown: readonly string[]): {
    tokens: Token[];
    words: string[];
};
/** A piece written after `before`: a space between them unless `before` is empty or ends in whitespace. */
export declare function joinPiece(before: string, piece: string): string;
/** The marks some models write for silence and noise, not words; and whitespace collapsed. */
export declare function clean(text: string): string;
