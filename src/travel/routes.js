// Route shapes for every leg but flights, as [lng, lat] points that stay on land (or, for ferries, on water).
//
// Car, bike (motorbike) and bus legs follow the fastest road route, from the public OSRM demo
// server and, when that is busy, from the FOSSGIS OSRM server (both OpenStreetMap data).
// Train legs follow the railway: each stop is joined to its nearest station (Overpass), and
// BRouter's rail profile finds the line between them. When there is no rail route (or the
// service is down) a train follows the road corridor, smoothed into long sweeps.
// If no route can be found (no road between the places, or every service is down) we fall
// back to a drawn curve, choosing the shape that keeps the most of it on land; such a route
// is marked 'drawn' so the editor tries again later instead of keeping it.
// Ferry legs are the opposite: a gentle curve that stays on water, or a path found
// over the sea on the world map when the coast is in the way.
// Flights keep their arc in the reel and have no stored route.
import { geoBounds, geoContains, geoMercator, geoPath } from 'd3-geo';
import { curvePoints, distanceKm, legSeed, mercX, mercY } from './geo';
import { loadWorld } from './world';

const ROAD_ROUTERS = [
    'https://router.project-osrm.org/route/v1/driving',
    'https://routing.openstreetmap.de/routed-car/route/v1/driving',
];
const BROUTER = 'https://brouter.de/brouter';
const OVERPASS = 'https://overpass-api.de/api/interpreter';
const TIMEOUT_MS = 20000;
const MAX_POINTS = 400;

// v2: routes found before real rail routes and the second road router are traced again once
export const routeKey = (from, to, mode) =>
    `v2:${mode}:${from.lat.toFixed(5)},${from.lng.toFixed(5)}>${to.lat.toFixed(5)},${to.lng.toFixed(5)}`;

// ---- Land test ------------------------------------------------------------------

let landIndex = null;
async function getLand() {
    if (landIndex) return landIndex;
    const world = await loadWorld();
    // Bounding boxes first, so each point is only tested against nearby countries
    landIndex = world.land.features.map((f) => ({ f, b: geoBounds(f) }));
    return landIndex;
}

const inBox = ([lng, lat], [[w, s], [e, n]]) =>
    lat >= s && lat <= n && (w <= e ? lng >= w && lng <= e : lng >= w || lng <= e);

const onLand = (land, p) => land.some(({ f, b }) => inBox(p, b) && geoContains(f, p));

// Share of the route (ignoring the first and last few points, where coastal
// stops can sit just off the simplified coastline) that is over water, or with
// water: true, over land (what a ferry should avoid).
function seaShare(land, pts, water = false) {
    const skip = Math.max(1, Math.floor(pts.length * 0.04));
    let wrong = 0, n = 0;
    for (let i = skip; i < pts.length - skip; i += 1) {
        n += 1;
        if (onLand(land, pts[i]) === water) wrong += 1;
    }
    return n ? wrong / n : 0;
}

// ---- Shapes ---------------------------------------------------------------------

const toLngLat = ([x, y]) => [(x * 180) / Math.PI, (Math.atan(Math.sinh(y)) * 180) / Math.PI];

// Drawn curve in Mercator space (so it matches the reel), tried with smaller and
// mirrored bends. Returns the shape with the least water, and how much water that is.
async function bestCurve(from, to, mode, water = false) {
    const land = await getLand();
    const a = [mercX(from.lng), mercY(from.lat)];
    const b = [mercX(to.lng), mercY(to.lat)];
    const seed = legSeed(from, to);
    let best = null;
    for (const amp of [1, 0.6, 0.3, 0]) {
        for (const flip of amp ? [false, true] : [false]) {
            const pts = curvePoints(a, b, mode, seed, { samples: 90, upIsNegativeY: false, amp: flip ? -amp : amp }).map(toLngLat);
            const share = seaShare(land, pts, water);
            if (!best || share < best.share) best = { pts, share };
            if (share === 0) return best;
        }
    }
    return best;
}

// Overland path for legs where a simple curve would cross the sea (a curving coast,
// a bay), or with water: true an over-sea path for ferries where a curve would cut
// across land. The area around the leg is drawn into a small grid, the cheapest path
// over the right kind of cell is found (A*), kept away from the coast so smoothing
// can't push it across, then simplified and rounded. Returns null when there is none.
async function gridPath(from, to, water = false) {
    const world = await loadWorld();
    const ax = mercX(from.lng), ay = mercY(from.lat), bx = mercX(to.lng), by = mercY(to.lat);
    const span = Math.max(Math.abs(bx - ax), Math.abs(by - ay), 1e-4);
    const margin = span * 0.6;
    const minX = Math.min(ax, bx) - margin, maxX = Math.max(ax, bx) + margin;
    const minY = Math.min(ay, by) - margin, maxY = Math.max(ay, by) + margin;
    const N = 180;
    const cell = Math.max(maxX - minX, maxY - minY) / N;
    const W = Math.ceil((maxX - minX) / cell), H = Math.ceil((maxY - minY) / cell);

    const canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(W, H) : Object.assign(document.createElement('canvas'), { width: W, height: H });
    const ctx = canvas.getContext('2d');
    const projection = geoMercator().scale(1 / cell).translate([-minX / cell, maxY / cell]);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    geoPath(projection, ctx)(world.land);
    ctx.fill();
    const px = ctx.getImageData(0, 0, W, H).data;
    // ok: cells the leg may cross (land, or sea for a ferry)
    const ok = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i += 1) ok[i] = (px[i * 4 + 3] > 127) !== water ? 1 : 0;

    // Distance (in cells) from the coast, by breadth-first search from every cell it may not cross
    const dist = new Int32Array(W * H).fill(-1);
    let queue = [];
    for (let i = 0; i < W * H; i += 1) if (!ok[i]) { dist[i] = 0; queue.push(i); }
    while (queue.length) {
        const next = [];
        for (const i of queue) {
            const x = i % W, y = (i / W) | 0;
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const nx = x + dx, ny = y + dy;
                if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
                const j = ny * W + nx;
                if (dist[j] < 0) { dist[j] = dist[i] + 1; next.push(j); }
            }
        }
        queue = next;
    }
    for (let i = 0; i < W * H; i += 1) if (dist[i] < 0) dist[i] = W + H; // nothing to avoid nearby

    const toCell = (x, y) => [Math.min(W - 1, Math.max(0, Math.floor((x - minX) / cell))), Math.min(H - 1, Math.max(0, Math.floor((maxY - y) / cell)))];
    // Coastal stops can sit on the wrong side of the simplified coastline: start from the nearest usable cell
    const nearestOk = ([cx, cy]) => {
        for (let r = 0; r <= (water ? 14 : 8); r += 1) {
            for (let dy = -r; dy <= r; dy += 1) for (let dx = -r; dx <= r; dx += 1) {
                const x = cx + dx, y = cy + dy;
                if (x >= 0 && y >= 0 && x < W && y < H && ok[y * W + x]) return y * W + x;
            }
        }
        return -1;
    };
    const start = nearestOk(toCell(ax, ay));
    const goal = nearestOk(toCell(bx, by));
    if (start < 0 || goal < 0) return null;

    // A* over usable cells; steps close to the coast cost more
    const gx = goal % W, gy = (goal / W) | 0;
    const g = new Float64Array(W * H).fill(Infinity);
    const came = new Int32Array(W * H).fill(-1);
    const heap = [];
    const push = (i, f) => {
        heap.push([f, i]);
        let k = heap.length - 1;
        while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; }
    };
    const pop = () => {
        const top = heap[0], last = heap.pop();
        if (heap.length) {
            heap[0] = last;
            let k = 0;
            for (;;) {
                const l = 2 * k + 1, r = l + 1;
                let m = k;
                if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
                if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
                if (m === k) break;
                [heap[m], heap[k]] = [heap[k], heap[m]];
                k = m;
            }
        }
        return top;
    };
    g[start] = 0;
    push(start, 0);
    const steps = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
    let found = false;
    while (heap.length) {
        const [, i] = pop();
        if (i === goal) { found = true; break; }
        const x = i % W, y = (i / W) | 0;
        for (const [dx, dy, len] of steps) {
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
            const j = ny * W + nx;
            if (!ok[j]) continue;
            const cost = g[i] + len * (1 + 3 / Math.min(dist[j], 6));
            if (cost < g[j]) {
                g[j] = cost;
                came[j] = i;
                push(j, cost + Math.hypot(nx - gx, ny - gy));
            }
        }
    }
    if (!found) return null;

    const cells = [];
    for (let i = goal; i >= 0; i = came[i]) cells.push(i);
    cells.reverse();
    const merc = cells.map((i) => [minX + ((i % W) + 0.5) * cell, maxY - (((i / W) | 0) + 0.5) * cell]);
    const rounded = smooth(simplify(merc, cell * 2.5));
    return [[from.lng, from.lat], ...rounded.slice(1, -1).map(toLngLat), [to.lng, to.lat]];
}

// The offline fallback: a drawn curve if it stays on land, else an overland path.
async function landSafeShape(from, to, mode) {
    const curve = await bestCurve(from, to, mode);
    if (curve.share === 0) return curve.pts;
    try {
        const path = await gridPath(from, to);
        if (path && seaShare(await getLand(), path) < curve.share) return path;
    } catch {
        // no canvas (very old browser): keep the curve
    }
    return curve.pts;
}

// Ferries: a gentle curve if it stays on water, else a path over the sea.
// A river or lake crossing too small for the world map keeps the curve.
async function seaSafeShape(from, to) {
    const curve = await bestCurve(from, to, 'ferry', true);
    if (curve.share === 0) return curve.pts;
    try {
        const path = await gridPath(from, to, true);
        if (path && seaShare(await getLand(), path, true) < curve.share) return path;
    } catch {
        // no canvas: keep the curve
    }
    return curve.pts;
}

// Ramer–Douglas–Peucker in degrees.
function simplify(pts, tol) {
    if (pts.length < 3) return pts;
    const keep = new Uint8Array(pts.length);
    keep[0] = keep[pts.length - 1] = 1;
    const stack = [[0, pts.length - 1]];
    while (stack.length) {
        const [i, j] = stack.pop();
        const [x1, y1] = pts[i], [x2, y2] = pts[j];
        const dx = x2 - x1, dy = y2 - y1;
        const len = Math.hypot(dx, dy) || 1e-12;
        let far = -1, idx = -1;
        for (let k = i + 1; k < j; k += 1) {
            const d = Math.abs(dy * pts[k][0] - dx * pts[k][1] + x2 * y1 - y2 * x1) / len;
            if (d > far) { far = d; idx = k; }
        }
        if (far > tol) { keep[idx] = 1; stack.push([i, idx], [idx, j]); }
    }
    return pts.filter((_, k) => keep[k]);
}

// Chaikin corner cutting: turns a road's corners into smooth rail-like sweeps.
function smooth(pts, rounds = 3) {
    let out = pts;
    for (let r = 0; r < rounds; r += 1) {
        const next = [out[0]];
        for (let i = 0; i < out.length - 1; i += 1) {
            const [x1, y1] = out[i], [x2, y2] = out[i + 1];
            next.push([0.75 * x1 + 0.25 * x2, 0.75 * y1 + 0.25 * y2], [0.25 * x1 + 0.75 * x2, 0.25 * y1 + 0.75 * y2]);
        }
        next.push(out[out.length - 1]);
        out = next;
    }
    return out;
}

function capPoints(pts, startTol) {
    let tol = startTol, out = simplify(pts, tol);
    while (out.length > MAX_POINTS) { tol *= 1.6; out = simplify(pts, tol); }
    return out;
}

// ---- Routing services -------------------------------------------------------------

// One request at a time to each service, a little apart: the free servers ask for at most one a second
const lines = new Map();
function queued(host, job) {
    const run = (lines.get(host) || Promise.resolve()).then(async () => {
        try {
            return await job();
        } finally {
            await new Promise((r) => setTimeout(r, 1100));
        }
    });
    lines.set(host, run.catch(() => {}));
    return run;
}
const hostOf = (url) => new URL(url).host;

class NoRoute extends Error {} // the service answered: there is no such route (don't ask another)

async function getJson(url, signal, ms = TIMEOUT_MS, init) {
    const timeout = AbortSignal.timeout(ms);
    const res = await fetch(url, { ...init, signal: signal ? AbortSignal.any([signal, timeout]) : timeout });
    if (res.status === 400 || res.status === 404) throw new NoRoute(await res.text().catch(() => 'No route'));
    if (!res.ok) throw new Error(`Routing failed (${res.status}): ${(await res.text().catch(() => '')).slice(0, 120)}`);
    return res.json();
}

/** Fastest road route: [lng, lat] points. Tries the next server when one is busy or down. */
async function roadRoute(from, to, signal) {
    let lastError = null;
    for (const [n, base] of ROAD_ROUTERS.entries()) {
        for (let attempt = 0; attempt < (n ? 2 : 1); attempt += 1) {
            if (signal?.aborted) throw signal.reason;
            try {
                const url = `${base}/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`;
                const data = await queued(hostOf(base), () => getJson(url, signal));
                const route = data.routes?.[0];
                if (data.code !== 'Ok' || !route) throw new NoRoute('No road between these places');
                // Snapped far from either place (an island, open sea) or a wild detour: not a real road trip
                const straight = distanceKm(from, to);
                if ((data.waypoints || []).some((w) => w.distance > 30000)) throw new NoRoute('No road nearby');
                if (route.distance / 1000 > Math.max(straight * 4, straight + 150)) throw new NoRoute('Road detour too long');
                return route.geometry.coordinates;
            } catch (e) {
                if (e instanceof NoRoute || signal?.aborted) throw e;
                lastError = e;
                if (attempt === 0 && n) await new Promise((r) => setTimeout(r, 2500));
            }
        }
    }
    throw lastError || new Error('Routing failed');
}

/** The railway station to start or end a train leg at: the closest named one, big stations preferred. */
export function pickStation(elements, at) {
    let best = null;
    for (const el of elements) {
        const t = el.tags || {};
        const p = el.center || (el.lat != null ? { lat: el.lat, lon: el.lon } : null);
        if (!p || !t.name) continue;
        if (t.station === 'subway' || t.station === 'light_rail' || t.station === 'monorail' || (t.railway === 'halt' && !t.wikidata)) continue;
        const d = distanceKm(at, { lat: p.lat, lng: p.lon });
        // A big station a few km further away beats a tiny halt next door
        const score = d - (t.wikidata ? 4 : 0) - (t.public_transport === 'station' ? 1 : 0) - (t.usage === 'main' ? 2 : 0);
        if (!best || score < best.score) best = { lat: p.lat, lng: p.lon, name: t['name:en'] || t.name, score, d };
    }
    return best;
}

async function nearestStation(at, signal) {
    // `out center`: nodes come with their position, ways and relations with their middle
    const query = `[out:json][timeout:15];nwr(around:15000,${at.lat},${at.lng})[railway~"^(station|halt)$"][name];out center 120;`;
    const data = await queued(hostOf(OVERPASS), () => getJson(OVERPASS, signal, 15000, { method: 'POST', body: new URLSearchParams({ data: query }) }));
    return pickStation(data.elements || [], at);
}

/** Railway route between two stops: [lng, lat] points, or a thrown error when there is none. */
async function railRoute(from, to, signal) {
    // Stations near each stop; if Overpass is down, try the stops themselves (fine when they sit on a line)
    let lookupFailed = false;
    const [a, b] = await Promise.all([from, to].map((p) => nearestStation(p, signal).catch((e) => {
        if (signal?.aborted) throw e;
        lookupFailed = true;
        return null;
    })));
    const s = a || from, e = b || to;
    if (a && b && distanceKm(a, b) < 2) throw new NoRoute('Same station');
    const url = `${BROUTER}?lonlats=${s.lng},${s.lat}|${e.lng},${e.lat}&profile=rail&alternativeidx=0&format=geojson`;
    // The public server turns requests away when busy ("retry later"), and always for very long
    // legs: try a short leg twice, a long one once
    const tries = distanceKm(s, e) > 900 ? 1 : 2;
    let data;
    for (let n = 1; !data; n += 1) {
        try {
            data = await queued(hostOf(BROUTER), () => getJson(url, signal, 20000));
        } catch (err) {
            // BRouter reports overload and its own time limit as plain errors: those are not "no railway"
            const busy = !signal?.aborted && /retry|watchdog|killed|busy|timeout|timed out|overload/i.test(err?.message || "");
            // A very long leg is turned away every time: that's final, the train follows the road
            const failure = busy && tries > 1 ? new Error(`Rail routing busy: ${err.message.slice(0, 80)}`) : busy ? new NoRoute('Too long for the rail router') : err;
            // Without the station lookup, "no track here" may just mean the stop is off the line: try again later
            if (lookupFailed && failure instanceof NoRoute) throw new Error('Station lookup failed');
            if ((failure instanceof NoRoute) || signal?.aborted || n >= tries) throw failure;
            await new Promise((r) => setTimeout(r, 4000));
        }
    }
    const f = data.features?.[0];
    const pts = f?.geometry?.coordinates?.map(([lng, lat]) => [lng, lat]);
    if (!pts || pts.length < 2) throw new NoRoute('No railway between these places');
    const km = Number(f.properties?.['track-length']) / 1000;
    const straight = distanceKm(s, e);
    if (km > Math.max(straight * 3, straight + 150)) throw new NoRoute('Railway detour too long');
    // From the stop to its station, along the line, then from the station to the next stop
    return [[from.lng, from.lat], ...pts, [to.lng, to.lat]];
}

const cache = new Map();

// Modes that get a stored route: over land, or over water for ferries (flights fly an arc instead)
const ROAD_MODES = new Set(['car', 'bike', 'bus', 'train']);
export const ROUTED_MODES = new Set([...ROAD_MODES, 'ferry']);

const LEG_DEADLINE_MS = 60000;

/**
 * Land-following (or, for ferries, sea-following) route from `from` to `to`, or null for flights:
 * { pts: [lng, lat][], source, retry }.
 * source: 'road' | 'rail' | 'road-corridor' (a train with no rail line) | 'sea' | 'curve' (no road
 * exists, e.g. to an island) | 'drawn'. retry: true when a service didn't answer, so the shape is a
 * stand-in: it is not cached, and the editor neither saves it nor calls it final.
 * Each leg gets at most a minute of asking services; then the stand-in is used.
 */
export function getRoute(from, to, mode, signal) {
    if (!ROUTED_MODES.has(mode)) return Promise.resolve(null);
    const key = routeKey(from, to, mode);
    if (!cache.has(key)) {
        const job = (async () => {
            const deadline = AbortSignal.timeout(LEG_DEADLINE_MS);
            const ask = signal ? AbortSignal.any([signal, deadline]) : deadline;
            const spanDeg = Math.hypot(to.lng - from.lng, to.lat - from.lat);
            let pts, source;
            let retry = false;
            const failed = (e) => {
                if (signal?.aborted) throw e;
                if (!(e instanceof NoRoute)) retry = true; // down, busy or out of time: ask again later
            };
            if (mode === 'ferry') {
                pts = await seaSafeShape(from, to);
                source = 'sea';
            } else {
                if (mode === 'train') {
                    try {
                        pts = capPoints(await railRoute(from, to, ask), spanDeg * 0.0012);
                        source = 'rail';
                    } catch (e) {
                        failed(e);
                    }
                }
                if (!pts) {
                    try {
                        const road = await roadRoute(from, to, ask);
                        if (mode !== 'train') {
                            pts = capPoints(road, spanDeg * 0.0015);
                            source = 'road';
                        } else {
                            // Rail-like: keep only the big shape of the corridor, then round it off.
                            // If rounding cuts across a bay, fall back to the road's own shape.
                            const land = await getLand();
                            const roadLite = capPoints(road, spanDeg * 0.004);
                            const rounded = smooth(simplify(road, spanDeg * 0.02));
                            pts = seaShare(land, rounded) <= seaShare(land, roadLite) ? rounded : roadLite;
                            source = 'road-corridor';
                        }
                    } catch (e) {
                        failed(e);
                        pts = await landSafeShape(from, to, mode);
                        source = retry ? 'drawn' : 'curve';
                    }
                }
            }
            // Always start and end exactly on the stops
            return { pts: [[from.lng, from.lat], ...pts.slice(1, -1), [to.lng, to.lat]], source, retry };
        })();
        cache.set(key, job);
        job.then((r) => { if (r?.retry) cache.delete(key); }, () => cache.delete(key));
    }
    return cache.get(key);
}
