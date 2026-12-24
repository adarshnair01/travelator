// Lyrics for the reel's song: the settings, the audio the speech model hears, and the
// lines the reel shows.
//
// sound.lyrics = {
//   on, style: 'karaoke' | 'word', draft (use the smaller model),
//   from, to: the part of the song (seconds) that was transcribed,
//   lines: [{ start, end, text, words: [{ text, start, end }] }]  // times in the song, seconds
// }

export const SPEECH_RATE = 16000;

export const emptyLyrics = () => ({ on: false, style: 'karaoke', draft: false, from: 0, to: 0, lines: [] });

/** Mono 16 kHz samples of `len` seconds of the song from `start`, the input the speech model expects. */
export async function speechSamples(url, start, len) {
    const data = await (await fetch(url)).arrayBuffer();
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctx();
    let song;
    try {
        song = await ctx.decodeAudioData(data);
    } finally {
        ctx.close?.();
    }
    const off = new OfflineAudioContext(1, Math.max(1, Math.round(len * SPEECH_RATE)), SPEECH_RATE);
    const source = off.createBufferSource();
    source.buffer = song;
    source.connect(off.destination);
    source.start(0, Math.max(0, start));
    const out = await off.startRendering();
    return out.getChannelData(0).slice();
}

/**
 * A line after its text was edited. The heard word timings stay when the number of words
 * still matches; otherwise the line's time is shared out by word length.
 */
export function retext(line, text) {
    const tokens = text.trim().split(/\s+/).filter(Boolean);
    if (tokens.length === line.words.length) {
        return { ...line, text, words: line.words.map((w, i) => ({ ...w, text: tokens[i] })) };
    }
    const length = Math.max(0.05, line.end - line.start);
    const weights = tokens.map((t) => t.length + 2);
    const total = weights.reduce((a, b) => a + b, 0) || 1;
    let at = line.start;
    const words = tokens.map((t, i) => {
        const d = (length * 0.9 * weights[i]) / total;
        const w = { text: t, start: +at.toFixed(2), end: +(at + d).toFixed(2) };
        at += d;
        return w;
    });
    return { ...line, text, words };
}

/** Whether the part of the song that plays reaches outside what was transcribed. */
export const needsRun = (lyrics, start, len) => !lyrics.lines.length && !lyrics.to
    ? true
    : start < lyrics.from - 0.5 || start + len > lyrics.to + 0.5;

/**
 * What the reel draws: the lines inside the part that plays, in reel seconds
 * (0 = the reel's first frame), or null when lyrics are off or there are none.
 */
export function reelLyrics(lyrics, start, len) {
    if (!lyrics?.on || !lyrics.lines.length) return null;
    const shift = (t) => +(t - start).toFixed(3);
    const lines = lyrics.lines
        .filter((l) => l.end > start && l.start < start + len && l.text.trim())
        .map((l) => ({
            start: shift(l.start), end: shift(l.end), text: l.text,
            words: (l.words.length ? l.words : retext({ ...l, words: [] }, l.text).words).map((w) => ({ text: w.text, start: shift(w.start), end: shift(w.end) })),
        }));
    return lines.length ? { style: lyrics.style, lines } : null;
}
