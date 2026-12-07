import { joinPiece, layout } from "../core/index.js";
/**
 * Dictation into a textarea: the live piece is always the end of its value, replaced as more is heard. A textarea
 * cannot style words, so a copy of its text is laid over it (the textarea's own text turns transparent while dictating,
 * its caret stays) with the new words fading in. Its parent must be positioned (`position: relative`). Typing lets go
 * of the piece; the next one goes after the text.
 */
export function textareaTarget(ta, options = {}) {
    /** The live piece: the tail of the value, as written. */
    let live = "";
    let shown = [];
    let on = false;
    let generation = 0;
    let writing = false;
    const overlay = document.createElement("div");
    overlay.className = "voice-overlay";
    overlay.setAttribute("aria-hidden", "true");
    ta.insertAdjacentElement("afterend", overlay);
    const COPIED = [
        "font",
        "letterSpacing",
        "lineHeight",
        "padding",
        "border",
        "boxSizing",
        "textAlign",
        "tabSize",
    ];
    /** The overlay: the text, the tail's new words fading in (`fresh` = the words of `tail` shown before). */
    function draw(tail = "", seen = []) {
        const text = ta.value;
        const end = tail && text.endsWith(tail) ? tail : "";
        const head = text.slice(0, text.length - end.length);
        const { tokens } = layout(end, seen);
        overlay.replaceChildren(document.createTextNode(head), ...tokens.map((t) => {
            if ("gap" in t || !t.fresh)
                return document.createTextNode("gap" in t ? t.gap : t.text);
            const w = document.createElement("span");
            w.className = "voice-in";
            w.style.setProperty("--i", String(t.index));
            w.textContent = t.text;
            return w;
        }));
        if (on)
            overlay.append(Object.assign(document.createElement("span"), { className: "voice-dot" }));
        const css = getComputedStyle(ta);
        for (const k of COPIED)
            overlay.style[k] = css[k];
        overlay.style.borderColor = "transparent";
        Object.assign(overlay.style, {
            left: `${ta.offsetLeft}px`,
            top: `${ta.offsetTop}px`,
            width: `${ta.offsetWidth}px`,
            height: `${ta.offsetHeight}px`,
        });
        overlay.scrollTop = ta.scrollTop;
    }
    const onScroll = () => {
        overlay.scrollTop = ta.scrollTop;
    };
    ta.addEventListener("scroll", onScroll);
    /** Replaces the tail `old` with `t` (a space before it when needed); the caret stays where it was unless at the end. */
    function write(old, t, seen) {
        const head = old ? ta.value.slice(0, -old.length) : ta.value;
        const next = joinPiece(head, t);
        const [start, end, atEnd] = [ta.selectionStart, ta.selectionEnd, ta.selectionEnd === ta.value.length];
        writing = true;
        try {
            ta.value = head + next;
            if (atEnd)
                ta.setSelectionRange(ta.value.length, ta.value.length);
            else
                ta.setSelectionRange(start, end);
            options.onWrite?.();
        }
        finally {
            writing = false;
        }
        const words = layout(next, seen).words;
        draw(next, seen);
        return { next, words };
    }
    return {
        live(t) {
            if (live && !ta.value.endsWith(live)) {
                live = ""; // typed over: it stays, this goes after it
                shown = [];
            }
            const out = write(live, t, shown);
            live = out.next;
            shown = out.words;
        },
        detach() {
            if (!live || !ta.value.endsWith(live)) {
                live = "";
                shown = [];
                return undefined;
            }
            const gen = generation;
            let mine = live;
            let seen = shown;
            live = "";
            shown = [];
            return (t) => {
                if (!t || gen !== generation || !ta.value.endsWith(mine))
                    return;
                const out = write(mine, t, seen);
                mine = out.next;
                seen = out.words;
            };
        },
        release() {
            generation++;
            live = "";
            shown = [];
        },
        onEdit(fn) {
            const handler = () => {
                if (writing)
                    return;
                fn();
                draw();
            };
            ta.addEventListener("input", handler);
            return () => ta.removeEventListener("input", handler);
        },
        listening(next) {
            on = next;
            ta.classList.toggle("voice-listening", next);
            overlay.classList.toggle("on", next);
            live = "";
            shown = [];
            if (next)
                draw();
        },
        dispose() {
            ta.removeEventListener("scroll", onScroll);
            ta.classList.remove("voice-listening");
            overlay.remove();
        },
    };
}
