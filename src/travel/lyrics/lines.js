// Ported from Lyrics Studio (src/transcribe, src/lib); keep the two in step.

const MAX_WINDOW = 29.5;
const MIN_WINDOW = 20;
const MAX_CHARS = 48;

const loudness = (samples, from, to) => {
    let sum = 0;
    for (let i = from; i < to; i++)
        sum += samples[i] * samples[i];
    return Math.sqrt(sum / Math.max(1, to - from));
};

export const isSilent = (samples) => loudness(samples, 0, samples.length) < 0.003;

/**
 * Cut off silence at the end (a section longer than the song is padded with it), which
 * would otherwise stretch the last line's timing into the silence.
 */
export function trimTail(samples, rate = 16000) {
    const step = Math.round(rate * 0.1);
    let end = samples.length;
    while (end > step && loudness(samples, end - step, end) < 0.003)
        end -= step;
    return samples.subarray(0, Math.min(samples.length, end + 2 * step));
}

/** The model hears 30 s at a time; cut longer sections at quiet moments. */
export function splitWindows(samples, rate = 16000) {
    const windows = [];
    const step = Math.round(rate * 0.1);
    let from = 0;
    while (samples.length - from > MAX_WINDOW * rate) {
        let best = from + Math.round(MAX_WINDOW * rate);
        let quietest = Infinity;
        for (let at = from + MIN_WINDOW * rate; at + step <= from + MAX_WINDOW * rate; at += step) {
            const level = loudness(samples, at, at + step);
            if (level <= quietest) {
                quietest = level;
                best = at + (step >> 1);
            }
        }
        windows.push([from, best]);
        from = best;
    }
    windows.push([from, samples.length]);
    return windows;
}

const HALLUCINATIONS = /(thanks? (you )?for watching|see you in the next video|subscribe|subtitles? by|amara\.org|like and share|सब्सक्राइब|देखने के लिए धन्यवाद)/i;

/** Speech models sometimes invent credits or get stuck repeating one phrase. */
export function looksInvented(text, seconds) {
    const clean = text.trim();
    if (!/[\p{L}\p{N}]/u.test(clean))
        return true;
    if (HALLUCINATIONS.test(clean))
        return true;
    if (clean.length > 60 && clean.length / Math.max(0.5, seconds) > 35)
        return true;
    return /(.{2,30}?)\1{7,}/u.test(clean.replace(/[\s,.!?-]+/g, ""));
}

const letters = (text) => text.replace(/\s+/g, "").length;

/** Keep the model's segments, but break very long ones at word boundaries. */
function splitLong(line) {
    const { text, words } = line;
    if (text.length <= MAX_CHARS || words.length < 4)
        return [line];
    const parts = Math.ceil(text.length / MAX_CHARS);
    const target = text.length / parts;
    const chunks = [[]];
    let length = 0;
    for (const word of words) {
        chunks[chunks.length - 1].push(word);
        length += word.text.length;
        if (length >= target && chunks.length < parts) {
            chunks.push([]);
            length = 0;
        }
    }
    return chunks.filter((c) => c.length).map((c) => ({
        start: c[0].start, end: c[c.length - 1].end, words: c,
        text: c.map((w) => w.text).join("").trim(),
    }));
}

/**
 * Combine segment text and word timings (decoded from the same tokens) into lines.
 * `offset` is where this window starts and `length` how long the window is, in seconds.
 */
export function buildLines(segments, words, offset, length) {
    const within = (t) => Math.min(length, Math.max(0, Number.isFinite(t) ? t : length));
    const lines = [];
    let next = 0;
    for (const segment of segments) {
        const own = [];
        const wanted = letters(segment.text);
        for (let have = 0; next < words.length && have < wanted; next++) {
            own.push(words[next]);
            have += letters(words[next].text);
        }
        const text = segment.text.trim();
        if (!text)
            continue;
        const timed = own.map((w) => ({ text: w.text, start: within(w.start), end: within(w.end) }));
        const start = timed.length ? timed[0].start : within(segment.start);
        let end = timed.length ? timed[timed.length - 1].end : within(segment.end);
        if (end <= start)
            end = within(segment.end) > start ? within(segment.end) : Math.min(length, start + 1);
        if (end <= start || looksInvented(text, end - start))
            continue;
        for (const line of splitLong({ start, end, text, words: timed })) {
            if (line.end <= line.start)
                continue;
            const shift = (v) => +(v + offset).toFixed(2);
            lines.push({
                text: line.text, start: shift(line.start), end: shift(line.end),
                words: line.words.map((w) => ({ text: w.text.trim(), start: shift(w.start), end: shift(Math.max(w.start, w.end)) })),
            });
        }
    }
    return lines;
}
