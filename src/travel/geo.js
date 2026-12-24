// Geometry and timing for the travel reel. Pure functions, no React.

export const REEL = { width: 1080, height: 1920, fps: 30 };

// The frame the map is drawn in, for each size and layout. top/bottom (and left/right)
// keep routes clear of the title and stats; stop is where a stop sits on arrival
// when it has photos, stopBare when it has none.
export const SIZES = { v: { w: 1080, h: 1920 }, w: { w: 1920, h: 1080 } };
export function makeView(size = 'v', layout = 'story') {
    const { w, h } = SIZES[size] || SIZES.v;
    if (layout === 'photo') {
        const vertical = size !== 'w';
        return {
            w, h, size, layout, top: 110, bottom: 110, left: 60, right: 60,
            stop: vertical ? { x: w / 2, y: h * 0.9 } : { x: w * 0.9, y: h / 2 },
            stopBare: { x: w / 2, y: h * 0.55 },
            zone: vertical ? { x: 0, y: 0, w, h: h * 0.8 } : { x: 0, y: 0, w: w * 0.8, h },
            strip: vertical ? { x: 0, y: h * 0.8, w, h: h * 0.2 } : { x: w * 0.8, y: 0, w: w * 0.2, h },
        };
    }
    return size === 'w'
        ? { w, h, size, layout, top: 230, bottom: 180, left: 0, right: 0, stop: { x: 560, y: 640 }, stopBare: { x: 760, y: 600 } }
        : { w, h, size, layout, top: 260, bottom: 300, left: 0, right: 0, stop: { x: w / 2, y: 560 }, stopBare: { x: w / 2, y: 800 } };
}
const DEFAULT_VIEW = makeView();

export const MODES = {
    flight: { label: 'Flight', color: '#f0c34e' },
    train: { label: 'Train', color: '#7cc4f5' },
    car: { label: 'Car', color: '#ef5b6f' },
    bike: { label: 'Bike', color: '#ff7a1a' },
    bus: { label: 'Bus', color: '#9d6cf7' },
    ferry: { label: 'Ferry', color: '#14b8a6' },
};

const R_EARTH_KM = 6371;
const rad = (d) => (d * Math.PI) / 180;

export function distanceKm(a, b) {
    const dLat = rad(b.lat - a.lat);
    const dLng = rad(b.lng - a.lng);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * R_EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

// Web Mercator in radians: x = longitude, y grows northwards.
export const mercX = (lng) => rad(lng);
export const mercY = (lat) => {
    const clamped = Math.max(-85, Math.min(85, lat));
    return Math.log(Math.tan(Math.PI / 4 + rad(clamped) / 2));
};

// Camera = centre in Mercator units + scale in pixels per radian.
const MIN_SCALE = 170; // whole world
const MAX_SCALE = 60000; // roughly 110 km across the reel
export const MAX_ZOOM = MAX_SCALE;

export function fitCamera(points, { pad = 160, minSpanKm = 40, maxScale = MAX_SCALE, view = DEFAULT_VIEW } = {}) {
    const { w, h, top, bottom, left = 0, right = 0 } = view;
    const xs = points.map((p) => mercX(p.lng));
    const ys = points.map((p) => mercY(p.lat));
    let minX = Math.min(...xs), maxX = Math.max(...xs);
    let minY = Math.min(...ys), maxY = Math.max(...ys);
    // Never zoom in tighter than minSpanKm, so a short hop still shows some land around it
    const minSpan = minSpanKm / R_EARTH_KM;
    if (maxX - minX < minSpan) { const c = (minX + maxX) / 2; minX = c - minSpan / 2; maxX = c + minSpan / 2; }
    if (maxY - minY < minSpan) { const c = (minY + maxY) / 2; minY = c - minSpan / 2; maxY = c + minSpan / 2; }
    const availW = w - left - right - 2 * pad;
    const availH = h - top - bottom - 2 * pad;
    const scale = Math.max(MIN_SCALE, Math.min(maxScale, availW / (maxX - minX), availH / (maxY - minY)));
    // Centre the box in the space between the bands
    const cx = (minX + maxX) / 2 + ((right - left) / 2) / scale;
    // Shift so the box is centred in the space between the bands (screen y grows downwards)
    const cy = (minY + maxY) / 2 - ((bottom - top) / 2) / scale;
    return { cx, cy, scale, w, h };
}

export function project(cam, lng, lat) {
    return [
        (cam.w || REEL.width) / 2 + (mercX(lng) - cam.cx) * cam.scale,
        (cam.h || REEL.height) / 2 - (mercY(lat) - cam.cy) * cam.scale,
    ];
}

// Smooth camera blend: centre linear in Mercator, zoom linear in log space.
export function lerpCamera(a, b, t) {
    return {
        cx: a.cx + (b.cx - a.cx) * t,
        cy: a.cy + (b.cy - a.cy) * t,
        scale: Math.exp(Math.log(a.scale) + (Math.log(b.scale) - Math.log(a.scale)) * t),
        w: b.w, h: b.h,
    };
}

export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
// A sharper ease for travel and camera moves: a whip from one place to the next.
export const easeExpo = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 2 ** (20 * t - 10) / 2 : (2 - 2 ** (-20 * t + 10)) / 2);
export const clamp01 = (t) => Math.max(0, Math.min(1, t));

// When a leg crosses the date line, move the end point by 360 degrees so the
// line takes the short way round instead of crossing the whole map.
export function unwrapLeg(a, b) {
    let lng = b.lng;
    while (lng - a.lng > 180) lng -= 360;
    while (lng - a.lng < -180) lng += 360;
    return { ...b, lng };
}

// Shift a route's longitudes to match its (unwrapped) start, point by point,
// so a road that crosses the date line stays continuous.
function unwrapRoute(from, route) {
    const out = [];
    let prev = from.lng;
    route.forEach(([lng, lat]) => {
        let x = lng;
        while (x - prev > 180) x -= 360;
        while (x - prev < -180) x += 360;
        out.push([x, lat]);
        prev = x;
    });
    return out;
}

// ---- Timeline -------------------------------------------------------------

export const TIMING = {
    intro: 54,
    stopBase: 18,
    perPhoto: 48,
    maxPhotos: 4, // photos and clips together
    maxClip: 150, // a clip plays for at most 5 seconds (the section the user picks)
    wayPhoto: 36, // pause on a leg for each photo taken on the way
    maxWayPhotos: 3,
    outro: 120,
};

// How long one photo or clip shows at a stop. Items are photo URLs or
// { src, video, frames } for clips (frames: the clip's own length at REEL.fps).
export const mediaFrames = (item) => (item && typeof item === 'object' && item.video
    ? Math.max(TIMING.perPhoto, Math.min(TIMING.maxClip, Math.round(item.frames || TIMING.maxClip)))
    : TIMING.perPhoto);

// Travel between two places: a quarter of the original pacing (about 0.55 to 1.25 seconds).
export const legFrames = (km) => Math.round(Math.min(150, 66 + 32 * Math.log10(1 + km / 20)) / 4);

/**
 * Build the reel's timeline from the stops.
 * Returns { segments, durationInFrames, totals } where every segment has
 * { type, start, dur, cam, ... } and legs carry their distance.
 */
export function buildTimeline(rawStops, { view = DEFAULT_VIEW, intro = true } = {}) {
    // Unwrap longitudes along the route once, so every leg takes the short way round
    const stops = [];
    rawStops.forEach((s, i) => stops.push(i ? unwrapLeg(stops[i - 1], s) : s));
    const segments = [];
    let t = 0;
    const overview = fitCamera(stops, { pad: 170, view });
    const push = (seg) => { segments.push({ ...seg, start: t }); t += seg.dur; };

    push({ type: 'intro', dur: intro ? TIMING.intro : 24, cam: overview, titleCard: intro });

    let travelled = 0;
    const byMode = { flight: 0, train: 0, car: 0, bike: 0, bus: 0, ferry: 0 };
    stops.forEach((stop, i) => {
        if (i > 0) {
            const from = stops[i - 1];
            const to = stop;
            const km = distanceKm(from, stop);
            const mode = MODES[stop.mode] ? stop.mode : 'car';
            const legCam = fitCamera([from, to], { pad: 180, view });
            const route = mode !== 'flight' && Array.isArray(stop.route) && stop.route.length > 1 ? unwrapRoute(from, stop.route) : null;
            const wayPhotos = (stop.wayPhotos || []).slice(0, TIMING.maxWayPhotos);
            const moveDur = legFrames(km);
            push({
                type: 'leg', index: i, from, to, mode, km, kmBefore: travelled, cam: legCam, route,
                wayPhotos, moveDur, dur: moveDur + TIMING.wayPhoto * wayPhotos.length,
            });
            travelled += km;
            byMode[mode] += km;
        }
        const photos = (stop.photos || []).slice(0, TIMING.maxPhotos);
        const prevCam = segments[segments.length - 1].cam;
        // Zoom in a little on arrival (never past city level) and put the stop in the
        // upper part of the frame, leaving the lower part for photo cards.
        const scale = Math.min(MAX_SCALE, Math.max(prevCam.scale * 1.5, 2500));
        const at = photos.length ? view.stop : view.stopBare;
        const stopCam = {
            cx: mercX(stop.lng) - (at.x - view.w / 2) / scale,
            cy: mercY(stop.lat) + (at.y - view.h / 2) / scale,
            scale, w: view.w, h: view.h,
        };
        const mediaDur = photos.reduce((n, p) => n + mediaFrames(p), 0);
        push({ type: 'stop', index: i, photos, kmBefore: travelled, dur: TIMING.stopBase + mediaDur, cam: stopCam });
    });

    push({ type: 'outro', dur: TIMING.outro, cam: overview });

    return {
        stops,
        segments,
        durationInFrames: t,
        totals: { km: travelled, byMode, places: stops.length },
    };
}

export function segmentAt(segments, frame) {
    let lo = 0, hi = segments.length - 1;
    while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (segments[mid].start <= frame) lo = mid; else hi = mid - 1;
    }
    return lo;
}

// Camera at a frame: blend from the previous segment's camera during the first
// part of each segment.
export function cameraAt(segments, frame) {
    const i = segmentAt(segments, frame);
    const seg = segments[i];
    if (i === 0) return seg.cam;
    const blend = Math.min(12, seg.dur * 0.5);
    const t = easeExpo(clamp01((frame - seg.start) / blend));
    return lerpCamera(segments[i - 1].cam, seg.cam, t);
}

// Leg progress (0..1) at a frame: the vehicle waits for the camera, then moves.
// With photos taken on the way, it eases into a stop at evenly spaced points along
// the route, waits there while the photo shows, then carries on.
export const wayPoint = (seg, k) => (k + 1) / (seg.wayPhotos.length + 1);
// The vehicle sets off almost at once and arrives with a little time to spare.
const LEG_DELAY = 0.1;
const LEG_MOVE = 0.8;

// Camera zoom during a leg: it pulls back towards mid-leg and punches in on arrival
// (1 = no change). Applied on top of the leg's camera for the motion-graphics look.
export function legZoom(seg, frame) {
    if (seg.type !== 'leg') return 1;
    const t = clamp01((frame - seg.start) / seg.dur);
    return 1 - 0.2 * Math.sin(Math.PI * t) ** 2;
}

function legPlan(seg) {
    const n = seg.wayPhotos?.length || 0;
    const base = seg.moveDur ?? seg.dur;
    const delay = base * LEG_DELAY;
    const move = base * LEG_MOVE;
    const marks = [0, ...Array.from({ length: n }, (_, k) => (k + 1) / (n + 1)), 1];
    const pieces = [];
    let t = delay;
    for (let i = 0; i < marks.length - 1; i += 1) {
        const frames = move * (marks[i + 1] - marks[i]);
        pieces.push({ from: marks[i], to: marks[i + 1], start: t, frames });
        t += frames;
        if (i < n) t += TIMING.wayPhoto; // the pause for photo i
    }
    return pieces;
}

export function legProgress(seg, frame) {
    const local = frame - seg.start;
    if (!seg.wayPhotos?.length) {
        const t = local / seg.dur;
        return easeExpo(clamp01((t - LEG_DELAY) / LEG_MOVE));
    }
    const pieces = legPlan(seg);
    if (local <= pieces[0].start) return 0;
    for (const p of pieces) {
        if (local <= p.start + p.frames) return p.from + (p.to - p.from) * easeExpo(clamp01((local - p.start) / p.frames));
        if (local < p.start + p.frames + TIMING.wayPhoto && p.to < 1) return p.to;
    }
    return 1;
}

// The photo on the way showing at a frame, as { index, local frames into its pause }, or null.
export function wayPhotoAt(seg, frame) {
    if (seg.type !== 'leg' || !seg.wayPhotos?.length) return null;
    const local = frame - seg.start;
    const pieces = legPlan(seg);
    for (let k = 0; k < seg.wayPhotos.length; k += 1) {
        const pauseStart = pieces[k].start + pieces[k].frames;
        if (local >= pauseStart && local < pauseStart + TIMING.wayPhoto) return { index: k, local: local - pauseStart };
    }
    return null;
}

// ---- Leg shapes --------------------------------------------------------------
// Each leg's shape comes from a seed made from its end points, so the same trip
// always draws the same curves, in the editor, the preview and the exported video.

function seededRandom(seed) {
    let s = seed >>> 0 || 1;
    return () => {
        s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
        return s / 4294967296;
    };
}

export const legSeed = (a, b) =>
    Math.round(a.lat * 1e4) * 73856093 ^ Math.round(a.lng * 1e4) * 19349663 ^
    Math.round(b.lat * 1e4) * 83492791 ^ Math.round(b.lng * 1e4) * 2654435761;

/**
 * Points from p0 to p1 (any 2D space) shaped by travel mode:
 *  - flight: one shallow parabolic arc bulging "up"
 *  - car, bike and bus: a winding road, several bends of decreasing size
 *  - train and ferry: a gentle sweeping curve, like a rail line or a sea lane
 * Bends taper to zero at both ends so the line always meets its stops.
 * upIsNegativeY: true on screen (y grows down), false for latitude/longitude.
 * amp scales the bends of car and train curves (negative mirrors them).
 */
export function curvePoints(p0, p1, mode, seed, { samples = 120, upIsNegativeY = true, amp: ampScale = 1 } = {}) {
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1];
    const len = Math.hypot(dx, dy);
    if (len < 1e-9) return [p0, p1];
    let nx = -dy / len, ny = dx / len;
    const pts = [];
    if (mode === 'flight') {
        if (upIsNegativeY ? ny > 0 : ny < 0) { nx = -nx; ny = -ny; }
        const h = len * 0.12; // a shallow arc, like a flight path on an airline map
        for (let k = 0; k <= samples; k++) {
            const u = k / samples;
            const off = 4 * h * u * (1 - u); // parabola: 0 at both ends, h in the middle
            pts.push([p0[0] + dx * u + nx * off, p0[1] + dy * u + ny * off]);
        }
        return pts;
    }
    const rnd = seededRandom(seed);
    const waves = mode === 'train' || mode === 'ferry'
        ? [[1, 0.1], [2, 0.03]] // long, gentle sweeps
        : [[1.2, 0.08], [2.6, 0.035], [5, 0.008]]; // a road's big bends, smaller turns and a little texture
    const parts = waves.map(([f, amp]) => ({
        f: f * (0.8 + 0.4 * rnd()),
        amp: amp * ampScale * (rnd() < 0.5 ? -1 : 1),
        ph: rnd() * Math.PI * 2,
    }));
    for (let k = 0; k <= samples; k++) {
        const u = k / samples;
        const taper = Math.sin(Math.PI * u);
        const off = len * taper * parts.reduce((acc, w) => acc + w.amp * Math.sin(2 * Math.PI * w.f * u + w.ph), 0);
        pts.push([p0[0] + dx * u + nx * off, p0[1] + dy * u + ny * off]);
    }
    return pts;
}

// Cut a polyline at a fraction of its length (so vehicles move at an even pace).
export function trimByLength(pts, fraction) {
    if (fraction >= 1) return pts;
    const seglen = [];
    let total = 0;
    for (let i = 1; i < pts.length; i++) {
        const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        seglen.push(l);
        total += l;
    }
    let target = Math.max(0, fraction) * total;
    const out = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
        if (target <= seglen[i - 1]) {
            const t = seglen[i - 1] ? target / seglen[i - 1] : 0;
            out.push([pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t]);
            return out;
        }
        target -= seglen[i - 1];
        out.push(pts[i]);
    }
    return out;
}

// Position and heading at a distance (in the polyline's units) back from its end.
export function pointBack(pts, dist) {
    let remaining = dist;
    for (let i = pts.length - 1; i > 0; i--) {
        const [x2, y2] = pts[i];
        const [x1, y1] = pts[i - 1];
        const l = Math.hypot(x2 - x1, y2 - y1);
        const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
        if (remaining <= l) {
            const t = l ? remaining / l : 0;
            return { x: x2 - (x2 - x1) * t, y: y2 - (y2 - y1) * t, angle };
        }
        remaining -= l;
    }
    const [x1, y1] = pts[0];
    const [x2, y2] = pts[Math.min(1, pts.length - 1)];
    return { x: x1, y: y1, angle: (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI };
}

// Screen-space points of a leg, drawn up to `progress` of its length.
// Car and train legs use their land-following route when the editor has found one.
export function legPath(cam, seg, progress) {
    if (seg.route) return trimByLength(seg.route.map(([lng, lat]) => project(cam, lng, lat)), progress);
    const a = project(cam, seg.from.lng, seg.from.lat);
    const b = project(cam, seg.to.lng, seg.to.lat);
    const full = curvePoints(a, b, seg.mode, legSeed(seg.from, seg.to));
    return trimByLength(full, progress);
}

export const toPathD = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('');

export function headingDeg(pts) {
    if (pts.length < 2) return 0;
    // Look back far enough along the path that tiny final steps don't make the angle jitter
    const [x2, y2] = pts[pts.length - 1];
    let i = pts.length - 2;
    while (i > 0 && Math.hypot(x2 - pts[i][0], y2 - pts[i][1]) < 30) i -= 1;
    const [x1, y1] = pts[i];
    return (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
}
