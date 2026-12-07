import { joinPiece, layout } from "../core/index.js";
/**
 * Dictation into a contenteditable: the piece being spoken is a real span in the text, at the caret where it began (else
 * the end), its new and corrected words fading in. The words are text like any other: click into the piece and it is
 * yours to fix (it stops changing), while the next words start a new piece. A piece something else changed (the host
 * dropped a chip into it) is let go too, never overwritten.
 *
 * The span only ever holds text and word spans, so a host that walks its editor's nodes for the message reads it as
 * text. `onWrite` is called after each change the dictation makes (the host saves its draft, updates its send button).
 */
/** `s` holds only what the dictation wrote: the same text, no element but its word spans (a chip dropped in = edited). */
const intact = (s, wrote) => s.isConnected && s.textContent === wrote && !s.querySelector(":scope > :not(.voice-in), .voice-in *");
export function editableTarget(el, options = {}) {
    let span;
    /** The live span's words shown last (only new ones animate) and its text as written (anything else = edited). */
    let shown = [];
    let wrote = "";
    /** Bumped when the user takes over: finals for pieces cut before it are dropped. */
    let generation = 0;
    let writing = false;
    const selectionIn = () => {
        const sel = getSelection();
        return sel?.rangeCount && el.contains(sel.anchorNode) ? sel.getRangeAt(0) : undefined;
    };
    /** The live piece's span: made at the caret (or the end) when a piece starts; a selection is kept, not replaced. */
    function ensure() {
        if (span && intact(span, wrote))
            return span;
        span?.classList.remove("voice-live");
        span = document.createElement("span");
        span.className = "voice-live";
        const sel = selectionIn();
        const at = sel?.cloneRange();
        if (at) {
            at.collapse(false);
            at.insertNode(span);
        }
        else
            el.append(span);
        // the caret was where the piece began: it goes after it, so the piece grows before it
        if (sel?.collapsed && document.activeElement === el) {
            const r = document.createRange();
            r.setStartAfter(span);
            r.collapse(true);
            getSelection()?.removeAllRanges();
            getSelection()?.addRange(r);
        }
        shown = [];
        wrote = "";
        return span;
    }
    /** The text before `s` (a `<br>` as a line break), for the space between it and the piece. */
    function before(s) {
        const r = document.createRange();
        r.setStart(el, 0);
        r.setEndBefore(s);
        let text = "";
        const walk = (n) => {
            if (n.nodeType === Node.TEXT_NODE)
                text += n.textContent ?? "";
            else if (n.nodeName === "BR")
                text += "\n";
            else
                n.childNodes.forEach(walk);
        };
        walk(r.cloneContents());
        return text;
    }
    /** Writes `text` into `s`, the words new since `seen` fading in; returns the words now shown. */
    function paint(s, text, seen) {
        const at = selectionIn();
        const hadCaret = document.activeElement === el &&
            (!at || (at.startContainer === el && el.childNodes[at.startOffset - 1] === s) || s.contains(at.startContainer));
        const { tokens, words } = layout(joinPiece(before(s), text), seen);
        s.replaceChildren(...tokens.map((t) => {
            if ("gap" in t || !t.fresh)
                return document.createTextNode("gap" in t ? t.gap : t.text);
            const w = document.createElement("span");
            w.className = "voice-in";
            w.style.setProperty("--i", String(t.index));
            w.textContent = t.text;
            return w;
        }));
        if (hadCaret) {
            const r = document.createRange();
            r.setStartAfter(s);
            r.collapse(true);
            const sel = getSelection();
            sel?.removeAllRanges();
            sel?.addRange(r);
        }
        writing = true;
        try {
            options.onWrite?.();
        }
        finally {
            writing = false;
        }
        return words;
    }
    function letGo() {
        span?.classList.remove("voice-live");
        span = undefined;
        shown = [];
        wrote = "";
    }
    return {
        live(text) {
            const s = ensure();
            shown = paint(s, text, shown);
            wrote = s.textContent ?? "";
        },
        detach() {
            const s = span;
            if (!s || !intact(s, wrote))
                return void letGo();
            const gen = generation;
            let seen = shown;
            let mine = wrote;
            letGo();
            return (text) => {
                if (!text || gen !== generation || !intact(s, mine))
                    return;
                seen = paint(s, text, seen);
                mine = s.textContent ?? "";
            };
        },
        release() {
            generation++;
            letGo();
        },
        onEdit(fn) {
            const typed = () => !writing && fn();
            // a click (or the arrows) into the live piece: he is fixing a word, it must stop changing under him
            const moved = () => {
                const a = getSelection()?.anchorNode;
                if (span && a && span.contains(a) && !writing)
                    fn();
            };
            el.addEventListener("beforeinput", typed);
            document.addEventListener("selectionchange", moved);
            return () => {
                el.removeEventListener("beforeinput", typed);
                document.removeEventListener("selectionchange", moved);
            };
        },
        listening(on) {
            el.classList.toggle("voice-listening", on);
            if (!on)
                letGo();
        },
        dispose() {
            letGo();
            el.classList.remove("voice-listening");
        },
    };
}
