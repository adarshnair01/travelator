// Photos and clips added to a trip. Each item:
// { id, kind: 'photo' | 'video', url, thumb, last, frames, lat, lng, time }
// url plays or shows the item; thumb is a small still for the editor; last is
// the frame a clip ends on in the reel (held while its card leaves);
// frames is a clip's length at the reel's frame rate.
import { REEL, TIMING } from './geo';
import { readPhotoInfo } from './photoTrip';
import { readVideoInfo } from './videoMeta';

let nextId = 1;
export const newId = () => `${Date.now().toString(36)}-${nextId++}`;

export const isVideoFile = (file) => file.type.startsWith('video/') || /\.(mp4|mov|m4v|webm)$/i.test(file.name);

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
                // The reel plays at most TIMING.maxClip frames of a clip: hold the frame it stops on
                const end = Math.max(0, Math.min(video.duration, TIMING.maxClip / REEL.fps) - 0.05);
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
                frames: Math.round(probe.duration * REEL.fps), ...info,
            };
        } catch (e) {
            URL.revokeObjectURL(url);
            throw e;
        }
    }
    const [info, url] = await Promise.all([readPhotoInfo(file), shrinkPhoto(file)]);
    return { id: newId(), kind: 'photo', url, thumb: url, frames: 0, ...info };
}

export function releaseMedia(item) {
    if (!item) return;
    URL.revokeObjectURL(item.url);
    if (item.thumb && item.thumb !== item.url) URL.revokeObjectURL(item.thumb);
    if (item.last) URL.revokeObjectURL(item.last);
}

/** What the reel needs for one item at a stop. */
export const reelItem = (m) => (m.kind === 'video' ? { src: m.url, video: true, frames: m.frames, last: m.last, thumb: m.thumb } : m.url);
