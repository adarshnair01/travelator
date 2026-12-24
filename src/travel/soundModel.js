// The reel's music: one song, and which part of it plays.
// sound = { music: { url, name, dur, peaks } | null, start (seconds into the song), mvol 0..100, fadeIn, fadeOut,
//           lyrics (see lyrics/lyricsModel.js) }
import { emptyLyrics, reelLyrics } from './lyrics/lyricsModel';

export const MAX_SONG_MB = 5;

export const emptySound = () => ({ music: null, start: 0, mvol: 80, fadeIn: true, fadeOut: true, lyrics: emptyLyrics() });

/** Decode an audio file: its length and a list of loudness peaks for drawing. */
export async function decodeAudio(blob, buckets = 1500) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctx();
    try {
        const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
        const data = buf.getChannelData(0);
        const n = Math.min(buckets, data.length);
        const step = data.length / n;
        const peaks = new Array(n);
        let max = 0;
        for (let i = 0; i < n; i += 1) {
            let m = 0;
            const end = Math.min(data.length, Math.floor((i + 1) * step));
            for (let j = Math.floor(i * step); j < end; j += 8) m = Math.max(m, Math.abs(data[j]));
            peaks[i] = m;
            max = Math.max(max, m);
        }
        return { dur: buf.duration, peaks: peaks.map((p) => (max ? p / max : 0)) };
    } finally {
        ctx.close?.();
    }
}

/** The start of the loudest stretch of the song that is `len` seconds long. */
export function bestStart(peaks, dur, len) {
    if (!peaks?.length || dur <= len) return 0;
    const per = peaks.length / dur;
    const w = Math.max(1, Math.round(len * per));
    let sum = 0;
    for (let i = 0; i < w; i += 1) sum += peaks[i];
    let best = 0, bestSum = sum;
    for (let i = w; i < peaks.length; i += 1) {
        sum += peaks[i] - peaks[i - w];
        if (sum > bestSum) { bestSum = sum; best = i - w + 1; }
    }
    return best / per;
}

/** How much of the song plays: the reel's length, or the whole song if it is shorter. */
export const partLength = (sound, reelSec) => (sound.music ? Math.min(sound.music.dur, reelSec) : 0);

/** Keep the chosen part inside the song (the reel's length can change). */
export const clampStart = (sound, start, reelSec) => (sound.music ? Math.max(0, Math.min(sound.music.dur - partLength(sound, reelSec), start)) : 0);

/** What the reel component needs, or null when there is no music. */
export function reelSound(sound, reelSec) {
    if (!sound?.music) return null;
    const len = partLength(sound, reelSec);
    const start = clampStart(sound, sound.start, reelSec);
    return {
        lyrics: reelLyrics(sound.lyrics, start, len),
        music: { src: sound.music.url },
        sections: [{ id: 'song', src: start, len, at: 0 }],
        takes: [],
        mvol: sound.mvol, fadeIn: sound.fadeIn, fadeOut: sound.fadeOut,
    };
}

export const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
