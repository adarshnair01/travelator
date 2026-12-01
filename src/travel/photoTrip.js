// Build a trip from a batch of photos and clips, using the location and time phones save
// inside each photo (EXIF). Everything is read on the device; nothing is uploaded.
import { distanceKm, TIMING } from './geo';

const STOP_RADIUS_KM = 1; // a photo joins a stop when taken within this distance of the stop's first photo

/** Where and when a photo was taken: { lat, lng, time } (any may be null). */
export async function readPhotoInfo(file) {
    let lat = null, lng = null, time = null;
    try {
        const { default: exifr } = await import('exifr/dist/lite.esm.mjs');
        const tags = await exifr.parse(file, { gps: true, exif: true, ifd0: true, xmp: false, icc: false, iptc: false, jfif: false });
        if (tags) {
            if (Number.isFinite(tags.latitude) && Number.isFinite(tags.longitude) && !(tags.latitude === 0 && tags.longitude === 0)) {
                lat = tags.latitude;
                lng = tags.longitude;
            }
            const taken = tags.DateTimeOriginal || tags.CreateDate || tags.DateTime;
            if (taken instanceof Date && !Number.isNaN(taken.getTime())) time = taken.getTime();
        }
    } catch {
        // not a format with readable metadata: treat as no location
    }
    return { lat, lng, time };
}

/**
 * Group photos and clips into stops in the order they were taken.
 * photos: [{ kind, lat, lng, time, ... }] (all with a location).
 * Returns stops: [{ lat, lng, anchor, photos, spare, wayPhotos }]: up to four
 * picked items spread over the visit, the rest kept as spare so they can be
 * swapped in later.
 * Photos taken one after another within 1 km of a stop's first photo share that
 * stop; anything further starts a new stop (even a single photo). Measuring from
 * the first photo, not a moving centre, keeps a walk across a city from slowly
 * chaining into one stop. Photos on the way are added by hand in the editor.
 */
export function groupIntoStops(photos) {
    const sorted = [...photos].sort((a, b) => (a.time ?? Infinity) - (b.time ?? Infinity));
    const groups = [];
    sorted.forEach((p) => {
        const g = groups[groups.length - 1];
        if (g && distanceKm(g.seed, p) <= STOP_RADIUS_KM) {
            g.members.push(p);
            const n = g.members.length;
            g.lat += (p.lat - g.lat) / n;
            g.lng += (p.lng - g.lng) / n;
        } else {
            groups.push({ lat: p.lat, lng: p.lng, seed: { lat: p.lat, lng: p.lng }, members: [p] });
        }
    });

    const stops = groups.map((g) => ({ lat: g.lat, lng: g.lng, members: g.members, way: [] }));

    return stops.map((s) => {
        // Name the stop after the photo closest to its centre
        const anchor = s.members.reduce((best, p) => (distanceKm(s, p) < distanceKm(s, best) ? p : best), s.members[0]);
        const photos = pickEvenly(s.members, TIMING.maxPhotos);
        const wayPhotos = pickEvenly(s.way, TIMING.maxWayPhotos);
        return {
            lat: s.lat,
            lng: s.lng,
            anchor,
            photos,
            spare: [...s.members, ...s.way].filter((p) => !photos.includes(p) && !wayPhotos.includes(p)),
            wayPhotos,
        };
    });
}

// Keep at most n items, spread over the whole list (first and last included).
function pickEvenly(items, n) {
    if (items.length <= n) return items;
    if (n === 1) return [items[0]];
    return Array.from({ length: n }, (_, k) => items[Math.round((k * (items.length - 1)) / (n - 1))]);
}

/** A sensible default way of travelling for a leg of this length. */
export const guessMode = (km) => (km > 600 ? 'flight' : 'car');

/**
 * Place photos with a time but no location: each goes to the stop whose photos
 * were taken closest in time (as a spare if its four are picked). Returns the
 * photos left over.
 */
export function placeByTime(stops, unlocated) {
    const left = [];
    unlocated.forEach((p) => {
        if (p.time == null) { left.push(p); return; }
        let best = null, gap = Infinity;
        stops.forEach((s) => {
            s.photos.forEach((q) => {
                if (q.time != null && Math.abs(q.time - p.time) < gap) { gap = Math.abs(q.time - p.time); best = s; }
            });
        });
        // Only within a day of a located photo, and only if the stop has room
        if (!best || gap >= 24 * 3600 * 1000) left.push(p);
        else if (best.photos.length < TIMING.maxPhotos) best.photos.push(p);
        else best.spare.push(p);
    });
    stops.forEach((s) => s.photos.sort((a, b) => (a.time ?? 0) - (b.time ?? 0)));
    return left;
}
