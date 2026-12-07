import { joinPiece, layout } from "../core/index.js";
/**
 * Dictation into a contenteditable: the piece being spoken is a real span in the text, at the caret where it began (else
 * the end), its new and corrected words fading in. The words are text like any other: click one and fix it while you
 * go on speaking. A hand edit lets go of the piece where it stands; the next piece starts at the caret.
 *
 * The span only ever holds text and word spans, so a host that walks its editor's nodes for the message reads it as
 * text. `onWrite` is called after each change the dictation makes (the host saves its draft, updates its send button).
 */
export function editableTarget(el, options = {}) {
    let span;
    let shown = [];
    let writing = false;
    const selectionIn = () => {
        const sel = getSelection();
        return sel?.rangeCount && el.contains(sel.anchorNode) ? sel.getRangeAt(0) : undefined;
    };
    /** The live piece's span: made at the caret (or the end) when a piece starts. */
    function ensure() {
        if (span?.isConnected)
            return span;
        span = document.createElement("span");
        span.className = "voice-live";
        const at = selectionIn();
        if (at) {
            at.deleteContents();
            at.insertNode(span);
        }
        else
            el.append(span);
        shown = [];
        return span;
    }
    /** The text before the span, for the space between it and the piece. */
    function before(s) {
        const r = document.createRange();
        r.setStart(el, 0);
        r.setEndBefore(s);
        return r.toString();
    }
    /** The caret goes after the piece when it was in it or right after it (or nowhere in the box). */
    function follow(s, hadCaret) {
        if (!hadCaret || document.activeElement !== el)
            return;
        const r = document.createRange();
        r.setStartAfter(s);
        r.collapse(true);
        const sel = getSelection();
        sel?.removeAllRanges();
        sel?.addRange(r);
    }
    function render(text) {
        const s = ensure();
        const at = selectionIn();
        const hadCaret = !at || s.contains(at.startContainer) || (at.startContainer === el && el.childNodes[at.startOffset - 1] === s);
        const { tokens, words } = layout(joinPiece(before(s), text), shown);
        shown = words;
        s.replaceChildren(...tokens.map((t) => {
            if ("gap" in t || !t.fresh)
                return document.createTextNode("gap" in t ? t.gap : t.text);
            const w = document.createElement("span");
            w.className = "voice-in";
            w.style.setProperty("--i", String(t.index));
            w.textContent = t.text;
            return w;
        }));
        follow(s, hadCaret);
        writing = true;
        try {
            options.onWrite?.();
        }
        finally {
            writing = false;
        }
    }
    /** Lets go of the piece where it stands: its nodes stay, it is no longer replaced. */
    function release() {
        span?.classList.remove("voice-live");
        span = undefined;
        shown = [];
    }
    return {
        live: render,
        settle(text) {
            if (text)
                render(text);
            release();
        },
        onEdit(fn) {
            const handler = () => !writing && fn();
            el.addEventListener("beforeinput", handler);
            return () => el.removeEventListener("beforeinput", handler);
        },
        listening(on) {
            el.classList.toggle("voice-listening", on);
            if (!on)
                release();
        },
        dispose() {
            release();
            el.classList.remove("voice-listening");
        },
    };
}
