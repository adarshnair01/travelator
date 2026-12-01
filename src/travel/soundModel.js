// Editing the reel's sound. Pure functions over a sound object:
// {
//   music: { url, name, dur, peaks } | null,
//   sections: [{ id, src, len, at }],  // a piece of the song: from src seconds, len long, at this second of the reel
//   takes: [{ id, url, name, dur, at, peaks }],  // voice-over takes
//   mvol, vvol, cvol: 0..100, duck, fadeIn, fadeOut
// }
import { newId } from './media';

export const emptySound = () => ({ music: null, sections: [], takes: [], mvol: 80, vvol: 100, cvol: 0, duck: true, fadeIn: true, fadeOut: true });

const MIN_PIECE = 0.3; // seconds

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

const sorted = (sections) => [...sections].sort((a, b) => a.at - b.at);

/** Add a song: one piece from its best part, as long as the reel (or the song). */
export function withMusic(sound, music, reelSec) {
    const len = Math.min(music.dur, reelSec);
    return { ...sound, music, sections: [{ id: newId(), src: bestStart(music.peaks, music.dur, len), len, at: 0 }] };
}

export const withoutMusic = (sound) => ({ ...sound, music: null, sections: [] });

/** Cut the piece under the playhead in two. */
export function splitAt(sound, t) {
    const s = sound.sections.find((x) => t > x.at + MIN_PIECE && t < x.at + x.len - MIN_PIECE);
    if (!s) return sound;
    const head = t - s.at;
    return {
        ...sound,
        sections: sorted([
            ...sound.sections.filter((x) => x !== s),
            { ...s, len: head },
            { id: newId(), src: s.src + head, len: s.len - head, at: t },
        ]),
    };
}

/** Delete a piece and close the gap: everything after it moves up. */
export function deleteSection(sound, id) {
    const s = sound.sections.find((x) => x.id === id);
    if (!s) return sound;
    return {
        ...sound,
        sections: sorted(sound.sections.filter((x) => x !== s).map((x) => (x.at > s.at ? { ...x, at: Math.max(0, x.at - s.len) } : x))),
    };
}

/** Move a piece to start at `at` seconds, without overlapping its neighbours. */
export function moveSection(sound, id, at, reelSec) {
    const list = sorted(sound.sections);
    const i = list.findIndex((x) => x.id === id);
    if (i < 0) return sound;
    const s = list[i];
    const lo = i > 0 ? list[i - 1].at + list[i - 1].len : 0;
    const hi = (i < list.length - 1 ? list[i + 1].at : Math.max(reelSec, s.at + s.len)) - s.len;
    const next = Math.max(lo, Math.min(hi, at));
    return { ...sound, sections: list.map((x) => (x === s ? { ...x, at: next } : x)) };
}

/** Slide which part of the song plays, keeping the cuts and gaps between pieces. */
export function shiftSong(sound, delta) {
    if (!sound.music || !sound.sections.length) return sound;
    const minSrc = Math.min(...sound.sections.map((s) => s.src));
    const maxEnd = Math.max(...sound.sections.map((s) => s.src + s.len));
    const d = Math.max(-minSrc, Math.min(sound.music.dur - maxEnd, delta));
    return { ...sound, sections: sound.sections.map((s) => ({ ...s, src: s.src + d })) };
}

/** The part of the song in use, in song seconds. */
export function songSpan(sound) {
    if (!sound.sections.length) return [0, 0];
    return [Math.min(...sound.sections.map((s) => s.src)), Math.max(...sound.sections.map((s) => s.src + s.len))];
}

export const addTake = (sound, take) => ({ ...sound, takes: [...sound.takes, { id: newId(), ...take }] });
export const deleteTake = (sound, id) => ({ ...sound, takes: sound.takes.filter((t) => t.id !== id) });
export function moveTake(sound, id, at, reelSec) {
    return { ...sound, takes: sound.takes.map((t) => (t.id === id ? { ...t, at: Math.max(0, Math.min(Math.max(0, reelSec - t.dur), at)) } : t)) };
}

/** What the reel component needs. */
export function reelSound(sound) {
    if (!sound) return null;
    const out = {
        music: sound.music ? { src: sound.music.url } : null,
        sections: sound.music ? sound.sections : [],
        takes: sound.takes.map((t) => ({ id: t.id, src: t.url, dur: t.dur, at: t.at })),
        mvol: sound.mvol, vvol: sound.vvol, clip: sound.cvol / 100,
        duck: sound.duck, fadeIn: sound.fadeIn, fadeOut: sound.fadeOut,
    };
    return out.sections.length || out.takes.length || out.clip > 0 ? out : null;
}

export const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
