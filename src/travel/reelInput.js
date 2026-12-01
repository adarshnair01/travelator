// The trip as the reel component reads it.
import { reelItem } from './media';

export const reelStops = (stops, routes, keys) => stops.map((s, i) => ({
    name: s.name, lat: s.lat, lng: s.lng, mode: s.mode,
    route: keys[i] ? routes[keys[i]] || null : null,
    photos: s.media.map(reelItem),
    wayPhotos: i > 0 ? s.wayPhotos.map((p) => p.url) : [],
    when: s.when || s.media.find((m) => m.time)?.time || null,
}));

/** A sample photo from the trip for previews (a clip's still if there are only clips). */
export const samplePhoto = (stops) => {
    for (const s of stops) {
        const m = s.media.find((x) => x.kind === 'photo') || s.media[0];
        if (m) return m.thumb || m.url;
    }
    return null;
};
