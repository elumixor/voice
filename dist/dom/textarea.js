import { joinPiece, layout } from "../core/index.js";
/**
 * Dictation into a textarea: the live piece is always the end of its value, replaced as more is heard. A textarea
 * cannot style words, so a copy of its text is laid over it (the textarea's own text turns transparent while dictating,
 * its caret stays) with the new words fading in. Its parent must be positioned (`position: relative`). Typing lets go of the piece; the next one goes after the text.
 */
export function textareaTarget(ta, options = {}) {
    let live = "";
    let shown = [];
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
    function draw() {
        const text = ta.value;
        const tail = live && text.endsWith(live) ? live : "";
        const head = text.slice(0, text.length - tail.length);
        const { tokens, words } = layout(tail, shown);
        shown = words;
        overlay.replaceChildren(document.createTextNode(head), ...tokens.map((t) => {
            if ("gap" in t || !t.fresh)
                return document.createTextNode("gap" in t ? t.gap : t.text);
            const w = document.createElement("span");
            w.className = "voice-in";
            w.style.setProperty("--i", String(t.index));
            w.textContent = t.text;
            return w;
        }));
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
    const onScroll = () => (overlay.scrollTop = ta.scrollTop);
    ta.addEventListener("scroll", onScroll);
    function write(t) {
        if (live && !ta.value.endsWith(live))
            live = ""; // typed over: it stays, this goes after it
        const head = live ? ta.value.slice(0, -live.length) : ta.value;
        const next = joinPiece(head, t);
        writing = true;
        try {
            ta.value = head + next;
            live = next;
            options.onWrite?.();
        }
        finally {
            writing = false;
        }
        draw();
    }
    return {
        live: write,
        settle(text) {
            if (text)
                write(text);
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
        listening(on) {
            ta.classList.toggle("voice-listening", on);
            overlay.classList.toggle("on", on);
            live = "";
            shown = [];
            if (on)
                draw();
        },
        dispose() {
            ta.removeEventListener("scroll", onScroll);
            ta.classList.remove("voice-listening");
            overlay.remove();
        },
    };
}
