// The trip being made: stops (with their photos and clips), photos without a
// place, the title and the traced routes. Stops and title are saved in this
// browser; photos and clips are not.
import { useCallback, useEffect, useRef, useState } from 'react';
import { describePlace, tripTitle } from './geocode';
import { getRoute, routeKey, ROUTED_MODES } from './routes';
import { groupIntoStops, placeByTime, guessMode } from './photoTrip';
import { TIMING, distanceKm } from './geo';
import { CLIP_SECONDS, newId, prepareMedia, releaseMedia, screenFiles, withSection } from './media';

export const MAX_STOPS = 30;
export const MAX_MEDIA = TIMING.maxPhotos;
const DRAFT_KEY = 'travel-reel-draft-v1';

function loadDraft() {
    try {
        const d = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
        if (d && Array.isArray(d.stops)) {
            // Stand-in routes (a route service didn't answer) are traced again
            const kept = { routes: {}, source: {} };
            const src = d.routeSource && typeof d.routeSource === 'object' ? d.routeSource : {};
            Object.entries(d.routes && typeof d.routes === 'object' ? d.routes : {}).forEach(([k, pts]) => {
                if (src[k] === 'retry') return;
                kept.routes[k] = pts;
                if (src[k]) kept.source[k] = src[k];
            });
            return {
                title: d.title || 'My trip',
                fromPhotos: Boolean(d.fromPhotos),
                stops: d.stops.map((s) => ({ ...s, id: newId(), media: [], spare: [], wayPhotos: [] })),
                routes: kept.routes,
                routeSource: kept.source,
            };
        }
    } catch {
        // ignore a broken or blocked draft
    }
    return { title: 'My trip', fromPhotos: false, stops: [], routes: {}, routeSource: {} };
}

// The route key of each leg with a stored route (all but flights), indexed by the stop it arrives at.
export const legKeys = (stops) => stops.map((s, i) => (i > 0 && ROUTED_MODES.has(s.mode) ? routeKey(stops[i - 1], s, s.mode) : null));

const blankStop = (place, mode) => ({ id: newId(), name: place.name, lat: place.lat, lng: place.lng, mode, media: [], spare: [], wayPhotos: [] });

// Where an item is: { stop: index or -1 for "no place yet", list: 'media' | 'spare' | 'wayPhotos' | 'unplaced', at }
function locate(stops, unplaced, id) {
    for (let i = 0; i < stops.length; i += 1) {
        for (const list of ['media', 'spare', 'wayPhotos']) {
            const at = stops[i][list].findIndex((m) => m.id === id);
            if (at >= 0) return { stop: i, list, at, item: stops[i][list][at] };
        }
    }
    const at = unplaced.findIndex((m) => m.id === id);
    return at >= 0 ? { stop: -1, list: 'unplaced', at, item: unplaced[at] } : null;
}

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export default function useTrip() {
    const [initial] = useState(loadDraft);
    const [title, setTitle] = useState(initial.title);
    const [stops, setStops] = useState(initial.stops);
    const [routes, setRoutes] = useState(initial.routes);
    const [routeSource, setRouteSource] = useState(initial.routeSource); // key -> getRoute's source, or 'retry' for a stand-in
    const [fromPhotos, setFromPhotos] = useState(initial.fromPhotos);
    const [unplaced, setUnplaced] = useState([]);
    const [message, setMessage] = useState('');
    const [progress, setProgress] = useState(null); // while building from files
    const [sectionQueue, setSectionQueue] = useState([]); // clips longer than 5 s waiting for their section
    const cancelled = useRef(false);

    useEffect(() => {
        const keep = {};
        const keepSource = {};
        legKeys(stops).forEach((k) => {
            if (k && routes[k]) keep[k] = routes[k];
            if (k && routeSource[k]) keepSource[k] = routeSource[k];
        });
        try {
            localStorage.setItem(DRAFT_KEY, JSON.stringify({
                title, fromPhotos,
                stops: stops.map(({ name, lat, lng, mode }) => ({ name, lat, lng, mode })),
                routes: keep,
                routeSource: keepSource,
            }));
        } catch {
            // storage full or blocked: the editor still works
        }
    }, [title, stops, routes, routeSource, fromPhotos]);

    // Trace a land-following (or sea-following) route for every leg that needs one
    const keys = legKeys(stops);
    const missing = keys.filter((k) => k && !routes[k]);
    const missingSig = missing.join('|');
    const store = (k, r) => {
        setRoutes((prev) => ({ ...prev, [k]: r.pts }));
        setRouteSource((prev) => ({ ...prev, [k]: r.retry ? 'retry' : r.source }));
    };
    useEffect(() => {
        keys.forEach((k, i) => {
            if (!k || routes[k]) return;
            getRoute(stops[i - 1], stops[i], stops[i].mode)
                .then((r) => { if (r) store(k, r); })
                .catch(() => { /* getRoute falls back to a drawn curve */ });
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [missingSig]);

    // Legs waiting for a route service, and train legs that follow the road for want of a rail line
    const drawnLegs = keys.filter((k) => k && routes[k] && routeSource[k] === 'retry');
    const roadTrains = keys.filter((k) => k && routes[k] && routeSource[k] === 'road-corridor');
    const [retrying, setRetrying] = useState(false);
    /** Ask the route services again for the legs that have a stand-in route. */
    const retryRoutes = async () => {
        setRetrying(true);
        try {
            await Promise.all(keys.map((k, i) => (k && routeSource[k] === 'retry'
                ? getRoute(stops[i - 1], stops[i], stops[i].mode).then((r) => { if (r) store(k, r); }).catch(() => {})
                : null)));
        } finally {
            setRetrying(false);
        }
    };

    // ---- Stops -----------------------------------------------------------------

    /** Add a stop at the end, or before index `at` (a place in between). */
    const addStop = useCallback((place, mode, at = null) => {
        setStops((prev) => {
            if (prev.length >= MAX_STOPS) return prev;
            const i = at == null ? prev.length : Math.max(0, Math.min(at, prev.length));
            const next = [...prev];
            next.splice(i, 0, blankStop(place, i === 0 ? null : mode));
            if (i === 0 && next[1]) next[1] = { ...next[1], mode: next[1].mode || mode };
            return next;
        });
        setMessage(`Added ${place.name}.`);
    }, []);

    const updateStop = useCallback((id, patch) => setStops((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s))), []);

    const removeStop = useCallback((id) => setStops((prev) => {
        const gone = prev.find((s) => s.id === id);
        [...(gone?.media || []), ...(gone?.spare || []), ...(gone?.wayPhotos || [])].forEach(releaseMedia);
        const next = prev.filter((s) => s.id !== id);
        if (next[0]) next[0] = { ...next[0], mode: null, wayPhotos: [] };
        return next;
    }), []);

    const moveStop = useCallback((index, dir) => setStops((prev) => {
        const j = index + dir;
        if (j < 0 || j >= prev.length) return prev;
        const next = [...prev];
        [next[index], next[j]] = [next[j], next[index]];
        // The first stop has no way of arriving; a moved-down first stop goes by car unless set
        return next.map((s, k) => ({ ...s, mode: k === 0 ? null : s.mode || 'car' }));
    }), []);

    const clearTrip = useCallback(() => {
        stops.forEach((s) => [...s.media, ...s.spare, ...s.wayPhotos].forEach(releaseMedia));
        unplaced.forEach(releaseMedia);
        setStops([]);
        setUnplaced([]);
        setSectionQueue([]);
        setTitle('My trip');
        setFromPhotos(false);
        setMessage('');
    }, [stops, unplaced]);

    // ---- Photos and clips --------------------------------------------------------

    const videoCount = () => [...stops.flatMap((s) => [...s.media, ...s.spare, ...s.wayPhotos]), ...unplaced].filter((m) => m.kind === 'video').length;

    // Ask for a section of every new clip longer than the reel plays
    const askSections = (items) => {
        const ids = items.filter((m) => m.kind === 'video' && m.dur > CLIP_SECONDS + 0.05).map((m) => m.id);
        if (ids.length) setSectionQueue((q) => [...q, ...ids]);
    };

    const readFiles = async (files) => {
        const { ok, note } = screenFiles(files, videoCount());
        const out = [];
        let failed = 0;
        for (const f of ok) {
            try { out.push(await prepareMedia(f)); } catch { failed += 1; }
        }
        setMessage([note, failed ? `${plural(failed, 'file')} couldn't be opened in this browser.` : ''].filter(Boolean).join(' '));
        askSections(out);
        return out;
    };

    /** Replace a photo or clip wherever it is. */
    const replaceItem = (item) => {
        const swap = (list) => list.map((m) => (m.id === item.id ? item : m));
        setStops((prev) => prev.map((s) => ({ ...s, media: swap(s.media), spare: swap(s.spare), wayPhotos: swap(s.wayPhotos) })));
        setUnplaced((prev) => swap(prev));
    };

    /** Play the clip from `start` seconds (5 seconds of it). */
    const setClipSection = async (id, start) => {
        const where = locate(stops, unplaced, id);
        setSectionQueue((q) => q.filter((x) => x !== id));
        if (!where || where.item.kind !== 'video') return;
        replaceItem(await withSection(where.item, start));
    };
    const askSection = (id) => setSectionQueue((q) => [id, ...q.filter((x) => x !== id)]);

    /** Add files to a stop: the first ones fill its four, the rest wait as spare. */
    const addMedia = async (stopId, files) => {
        const items = await readFiles(files);
        setStops((prev) => prev.map((s) => {
            if (s.id !== stopId) return s;
            const all = [...s.media, ...items];
            return { ...s, media: all.slice(0, MAX_MEDIA), spare: [...s.spare, ...all.slice(MAX_MEDIA)] };
        }));
    };

    const addWayPhotos = async (stopId, files) => {
        const items = (await readFiles(files.filter((f) => f.type.startsWith('image/') || /\.(heic|heif|jpe?g|png|webp)$/i.test(f.name))));
        setStops((prev) => prev.map((s) => {
            if (s.id !== stopId) return s;
            const all = [...s.wayPhotos, ...items];
            all.slice(TIMING.maxWayPhotos).forEach(releaseMedia);
            return { ...s, wayPhotos: all.slice(0, TIMING.maxWayPhotos) };
        }));
    };

    // Apply a change to copies of stops and unplaced, then commit both together.
    const edit = (fn) => {
        const nextStops = stops.map((s) => ({ ...s, media: [...s.media], spare: [...s.spare], wayPhotos: [...s.wayPhotos] }));
        const nextUnplaced = [...unplaced];
        const list = (where) => (where.stop < 0 ? nextUnplaced : nextStops[where.stop][where.list]);
        fn({ stops: nextStops, unplaced: nextUnplaced, list });
        setStops(nextStops);
        setUnplaced(nextUnplaced);
    };

    /** Move an item to a stop. A full stop trades its last item into the item's old place. */
    const moveItem = (id, toStopId) => edit(({ stops: ss, list }) => {
        const from = locate(ss, unplaced, id);
        const to = ss.findIndex((s) => s.id === toStopId);
        if (!from || to < 0 || (from.stop === to && from.list === 'media')) return;
        const src = list(from);
        src.splice(from.at, 1);
        const target = ss[to];
        if (target.media.length < MAX_MEDIA) {
            target.media.push(from.item);
        } else {
            const out = target.media.pop();
            target.media.push(from.item);
            if (from.list === 'unplaced' || from.list === 'wayPhotos') target.spare.push(out);
            else src.splice(from.at, 0, out);
        }
    });

    /** Show a photo on the leg after its stop (or on the way to a given stop). */
    const toWay = (id, stopId) => edit(({ stops: ss, list }) => {
        const from = locate(ss, unplaced, id);
        const to = ss.findIndex((s) => s.id === stopId);
        if (!from || to <= 0 || ss[to].wayPhotos.length >= TIMING.maxWayPhotos) return;
        list(from).splice(from.at, 1);
        ss[to].wayPhotos.push(from.item);
    });

    const makeCover = (id) => edit(({ stops: ss, list }) => {
        const from = locate(ss, unplaced, id);
        if (!from || from.stop < 0 || from.list === 'wayPhotos') return;
        const s = ss[from.stop];
        list(from).splice(from.at, 1);
        s.media.unshift(from.item);
        if (s.media.length > MAX_MEDIA) s.spare.unshift(s.media.pop());
    });

    const deleteItem = (id) => edit(({ stops: ss, list }) => {
        const from = locate(ss, unplaced, id);
        if (!from) return;
        setSectionQueue((q) => q.filter((x) => x !== id));
        list(from).splice(from.at, 1);
        releaseMedia(from.item);
        // A freed place at a stop is filled from its spares
        if (from.list === 'media' && ss[from.stop].spare.length) ss[from.stop].media.push(ss[from.stop].spare.shift());
    });

    const chooseFour = (stopId, ids) => setStops((prev) => prev.map((s) => {
        if (s.id !== stopId) return s;
        const all = [...s.media, ...s.spare];
        return { ...s, media: ids.map((id) => all.find((m) => m.id === id)).filter(Boolean), spare: all.filter((m) => !ids.includes(m.id)) };
    }));

    const dropUnplaced = () => {
        unplaced.forEach(releaseMedia);
        setUnplaced([]);
    };

    // ---- Building a trip from files -------------------------------------------------

    /** Read a batch of photos and clips into a new trip. Resolves true when stops were made. */
    const buildFromFiles = async (allFiles) => {
        cancelled.current = false;
        clearTrip();
        setSectionQueue([]);
        const { ok: files, note } = screenFiles(allFiles, 0);
        if (!files.length) { setMessage(note); return false; }
        const items = [];
        let failed = 0;
        const state = { stage: 'reading', done: 0, total: files.length, photos: 0, videos: 0, places: [], noPlace: 0, recent: [] };
        const summary = (g) => {
            const all = [...g.photos, ...g.spare];
            const v = all.filter((m) => m.kind === 'video').length;
            return [plural(all.length - v, 'photo'), v ? plural(v, 'video') : ''].filter(Boolean).join(', ');
        };
        const show = (groups, names = []) => setProgress({
            ...state,
            places: groups.map((g, i) => ({ lat: g.lat, lng: g.lng, name: names[i], summary: summary(g), thumbs: g.photos.map((m) => m.thumb) })),
        });
        show([]);
        for (const f of files) {
            if (cancelled.current) break;
            try {
                const m = await prepareMedia(f);
                items.push(m);
                state[m.kind === 'video' ? 'videos' : 'photos'] += 1;
                state.recent = [m.thumb, ...state.recent].slice(0, 3);
            } catch {
                failed += 1;
            }
            state.done += 1;
            state.noPlace = items.filter((m) => m.lat == null).length;
            show(groupIntoStops(items.filter((m) => m.lat != null)));
        }
        if (cancelled.current) { items.forEach(releaseMedia); setProgress(null); return false; }

        const located = items.filter((m) => m.lat != null);
        if (!located.length) {
            items.forEach(releaseMedia);
            setProgress(null);
            setMessage([note, failed === files.length
                ? 'These files could not be opened in this browser. Try JPEG photos or MP4 videos, or plan the trip yourself.'
                : 'None of these photos or videos has a location saved in it. Plan the trip yourself, then add them to each stop.'].filter(Boolean).join(' '));
            return false;
        }
        let groups = groupIntoStops(located).slice(0, MAX_STOPS);
        const left = placeByTime(groups, items.filter((m) => m.lat == null));

        state.stage = 'naming';
        state.done = 0;
        state.total = groups.length;
        const names = [];
        const places = [];
        for (const g of groups) {
            if (cancelled.current) break;
            show(groups, names);
            const place = await describePlace(g.anchor.lat, g.anchor.lng, undefined, { nearby: true });
            places.push(place);
            names.push(place.name);
            state.done += 1;
        }
        if (cancelled.current) { items.forEach(releaseMedia); setProgress(null); return false; }
        show(groups, names);

        const used = new Set([...groups.flatMap((g) => [...g.photos, ...g.spare, ...g.wayPhotos]), ...left].map((m) => m.id));
        items.forEach((m) => { if (!used.has(m.id)) releaseMedia(m); });
        groups = groups.map((g, i) => ({ ...g, name: names[i] }));
        const made = groups.map((g, i) => ({
            id: newId(),
            name: g.name,
            lat: g.anchor.lat,
            lng: g.anchor.lng,
            mode: i ? guessMode(distanceKm(groups[i - 1].anchor, g.anchor)) : null,
            media: g.photos,
            spare: g.spare,
            wayPhotos: i ? g.wayPhotos : [],
            when: g.photos.find((m) => m.time)?.time || null,
        }));
        setStops(made);
        setUnplaced(left);
        setFromPhotos(true);
        const first = made[0]?.when ? new Date(made[0].when) : null;
        setTitle(tripTitle(places, first));
        setMessage([note, failed ? `${plural(failed, 'file')} couldn't be opened in this browser.` : ''].filter(Boolean).join(' '));
        askSections(items.filter((m) => used.has(m.id)));
        setProgress(null);
        return true;
    };

    const cancelBuild = () => { cancelled.current = true; };

    const startPlanning = () => { setFromPhotos(false); };

    return {
        title, setTitle, stops, routes, keys, missing, drawnLegs, roadTrains, retryRoutes, retrying, unplaced, fromPhotos, message, setMessage, progress,
        addStop, updateStop, removeStop, moveStop, clearTrip,
        addMedia, addWayPhotos, moveItem, toWay, makeCover, deleteItem, chooseFour, dropUnplaced,
        buildFromFiles, cancelBuild, startPlanning, locate: (id) => locate(stops, unplaced, id),
        sectionQueue, setClipSection, askSection, videoCount,
    };
}
