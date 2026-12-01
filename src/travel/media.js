// Photos and clips added to a trip. Each item:
// { id, kind: 'photo' | 'video', url, thumb, last, frames, lat, lng, time }
// url plays or shows the item; thumb is a small still for the editor; last is
// the frame a clip ends on in the reel (held while its card leaves);
// frames is a clip's whole length at the reel's frame rate. A clip also has
// dur (seconds) and the section the reel plays: trimStart and trimLen (at most 5 s).
import { REEL, TIMING } from './geo';
import { readPhotoInfo } from './photoTrip';
import { readVideoInfo } from './videoMeta';

let nextId = 1;
export const newId = () => `${Date.now().toString(36)}-${nextId++}`;

export const isVideoFile = (file) => file.type.startsWith('video/') || /\.(mp4|mov|m4v|webm)$/i.test(file.name);

export const MAX_FILE_MB = 10; // each photo or video
export const MAX_VIDEOS = 3; // per trip
export const CLIP_SECONDS = TIMING.maxClip / REEL.fps; // the longest section of a clip the reel plays

/**
 * Sort files into the ones to read and the ones turned away: too big, or videos
 * over the trip's limit (videosAlready counts the clips the trip has now).
 */
export function screenFiles(files, videosAlready = 0) {
    const ok = [];
    let tooBig = 0, extraVideos = 0, videos = videosAlready;
    for (const f of files) {
        if (f.size > MAX_FILE_MB * 1024 * 1024) { tooBig += 1; continue; }
        if (isVideoFile(f)) {
            if (videos >= MAX_VIDEOS) { extraVideos += 1; continue; }
            videos += 1;
        }
        ok.push(f);
    }
    const notes = [];
    if (tooBig) notes.push(`${tooBig === 1 ? '1 file is' : `${tooBig} files are`} over ${MAX_FILE_MB} MB and ${tooBig === 1 ? 'was' : 'were'} left out.`);
    if (extraVideos) notes.push(`A trip can have ${MAX_VIDEOS} videos, so ${extraVideos === 1 ? '1 video was' : `${extraVideos} videos were`} left out.`);
    return { ok, note: notes.join(' ') };
}

// Shrink photos to at most 1600 px so previews and exports stay fast.
async function shrinkPhoto(file) {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88));
    return URL.createObjectURL(blob);
}

const grab = (video) => new Promise((resolve) => {
    if (!video.videoWidth) { resolve(null); return; }
    const scale = Math.min(1, 720 / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => resolve(blob ? URL.createObjectURL(blob) : null), 'image/jpeg', 0.82);
});

// Length of a clip, a still near its start, and the frame the reel stops it on,
// using the browser's own video player.
function probeVideo(url) {
    return new Promise((resolve, reject) => {
        const video = document.createElement('video');
        video.muted = true;
        video.playsInline = true;
        video.preload = 'auto';
        const timer = setTimeout(() => done(new Error('timeout')), 15000);
        const done = (err, value) => {
            clearTimeout(timer);
            video.removeAttribute('src');
            video.load();
            if (err) reject(err); else resolve(value);
        };
        video.onerror = () => done(new Error('This browser cannot play this video.'));
        video.onloadedmetadata = () => {
            if (!Number.isFinite(video.duration) || !video.videoWidth) { done(new Error('This browser cannot play this video.')); return; }
            video.currentTime = Math.min(0.5, video.duration / 2);
        };
        let thumb = null;
        video.onseeked = async () => {
            const still = await grab(video);
            if (thumb === null) {
                thumb = still || '';
                // The reel plays the first CLIP_SECONDS until a section is chosen: hold the frame it stops on
                const end = Math.max(0, Math.min(video.duration, CLIP_SECONDS) - 0.05);
                if (Math.abs(end - video.currentTime) > 0.02) { video.currentTime = end; return; }
                done(null, { duration: video.duration, thumb: thumb || null, last: still });
                return;
            }
            done(null, { duration: video.duration, thumb: thumb || null, last: still });
        };
        video.src = url;
    });
}

/** Read a photo or clip: where and when it was taken, plus what the editor and reel need. */
export async function prepareMedia(file) {
    if (isVideoFile(file)) {
        const url = URL.createObjectURL(file);
        try {
            const [info, probe] = await Promise.all([readVideoInfo(file), probeVideo(url)]);
            return {
                id: newId(), kind: 'video', url, thumb: probe.thumb || url, last: probe.last,
                frames: Math.round(probe.duration * REEL.fps), dur: probe.duration,
                trimStart: 0, trimLen: Math.min(probe.duration, CLIP_SECONDS), ...info,
            };
        } catch (e) {
            URL.revokeObjectURL(url);
            throw e;
        }
    }
    const [info, url] = await Promise.all([readPhotoInfo(file), shrinkPhoto(file)]);
    return { id: newId(), kind: 'photo', url, thumb: url, frames: 0, ...info };
}

/** Stills of a clip at the given times (seconds), as object URLs (null where it failed). */
export function stillsAt(url, times, maxSide = 720) {
    return new Promise((resolve) => {
        const video = document.createElement('video');
        video.muted = true;
        video.playsInline = true;
        video.preload = 'auto';
        const out = [];
        let i = 0;
        const timer = setTimeout(() => finish(), 20000);
        const finish = () => {
            clearTimeout(timer);
            video.removeAttribute('src');
            video.load();
            while (out.length < times.length) out.push(null);
            resolve(out);
        };
        const next = () => {
            if (i >= times.length) { finish(); return; }
            const t = Math.max(0, Math.min(times[i], video.duration - 0.05));
            if (Math.abs(video.currentTime - t) < 0.01 && i > 0) video.currentTime = t + 0.011; else video.currentTime = t;
        };
        video.onerror = () => finish();
        video.onloadedmetadata = () => next();
        video.onseeked = async () => {
            const scale = Math.min(1, maxSide / Math.max(video.videoWidth, video.videoHeight));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
            canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
            canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
            out.push(await new Promise((res) => canvas.toBlob((b) => res(b ? URL.createObjectURL(b) : null), 'image/jpeg', 0.8)));
            i += 1;
            next();
        };
        video.src = url;
    });
}

/** The clip with a new section: starts at `start` seconds, up to CLIP_SECONDS long. */
export async function withSection(item, start) {
    const len = Math.min(item.dur, CLIP_SECONDS);
    const s = Math.max(0, Math.min(item.dur - len, start));
    const [thumb, last] = await stillsAt(item.url, [s + 0.1, s + len - 0.05]);
    if (thumb && item.thumb !== item.url) URL.revokeObjectURL(item.thumb);
    if (last && item.last) URL.revokeObjectURL(item.last);
    return { ...item, trimStart: s, trimLen: len, thumb: thumb || item.thumb, last: last || item.last };
}

export function releaseMedia(item) {
    if (!item) return;
    URL.revokeObjectURL(item.url);
    if (item.thumb && item.thumb !== item.url) URL.revokeObjectURL(item.thumb);
    if (item.last) URL.revokeObjectURL(item.last);
}

/** What the reel needs for one item at a stop. */
export const reelItem = (m) => (m.kind === 'video'
    ? {
        src: m.url, video: true, last: m.last, thumb: m.thumb,
        frames: Math.round((m.trimLen ?? Math.min(m.frames / REEL.fps, CLIP_SECONDS)) * REEL.fps),
        trimBefore: Math.round((m.trimStart || 0) * REEL.fps),
    }
    : m.url);
