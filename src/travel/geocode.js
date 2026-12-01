// Place search and reverse lookup with OpenStreetMap's Nominatim service,
// plus suggestions while typing from Photon.
// Usage policy: at most one request per second, no autocomplete-per-keystroke,
// and attribution to OpenStreetMap. Searches run only when the user submits.
const BASE = 'https://nominatim.openstreetmap.org';

let last = 0;
async function politeFetch(url, signal) {
    const wait = Math.max(0, last + 1100 - Date.now());
    if (wait) await new Promise((r) => setTimeout(r, wait));
    last = Date.now();
    const res = await fetch(url, { signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`Place search failed (${res.status})`);
    return res.json();
}

const lang = () => (typeof navigator !== 'undefined' && navigator.language) || 'en';

const areaName = (a = {}) => a.city || a.town || a.village || a.suburb || a.county || a.state;

const shortName = (r) => r.name || areaName(r.address) || (r.display_name || '').split(',')[0] || 'Unnamed place';

// Kinds of places worth naming a stop after when someone clicks right on them.
const SIGHT_CATEGORIES = new Set(['tourism', 'historic', 'leisure', 'natural', 'waterway', 'boundary', 'aeroway', 'railway']);
const SIGHT_AMENITIES = new Set(['place_of_worship', 'university', 'theatre', 'arts_centre', 'marketplace', 'ferry_terminal', 'bus_station']);
// A boundary is a sight only when it's a park (a town or district boundary is not)
const SIGHT_BOUNDARIES = new Set(['national_park', 'protected_area']);
const isSight = (r) => Boolean(r.name) && (
    (SIGHT_CATEGORIES.has(r.category) && (r.category !== 'boundary' || SIGHT_BOUNDARIES.has(r.type)))
    || (r.category === 'amenity' && SIGHT_AMENITIES.has(r.type)));

export async function searchPlaces(query, signal) {
    const url = `${BASE}/search?format=jsonv2&addressdetails=1&limit=6&accept-language=${encodeURIComponent(lang())}&q=${encodeURIComponent(query)}`;
    const rows = await politeFetch(url, signal);
    return rows.map((r) => ({
        name: shortName(r),
        detail: r.display_name,
        lat: Number(r.lat),
        lng: Number(r.lon),
    }));
}

/**
 * A name for a spot. Asks at street level: a spot on a landmark (a fort, a temple,
 * a beach) gets the landmark's name; anywhere else the town or city.
 * With nearby: true (for photos), a spot that isn't on a landmark is named after the
 * best-known sight around it when there is one (see nearbySight), so a selfie taken
 * in a temple's courtyard is tagged with the temple rather than the town.
 */
export async function describePlace(lat, lng, signal, { nearby = false } = {}) {
    const url = `${BASE}/reverse?format=jsonv2&zoom=18&addressdetails=1&accept-language=${encodeURIComponent(lang())}&lat=${lat}&lon=${lng}`;
    let area = null;
    let city = null;
    let country = null;
    try {
        const r = await politeFetch(url, signal);
        if (r && !r.error) {
            city = areaName(r.address) || null;
            country = r.address?.country || null;
            if (isSight(r)) return { name: r.name, city, country };
            area = city || shortName(r);
        }
    } catch {
        // try the sights nearby, then coordinates
    }
    if (nearby) {
        const sight = await nearbySight(lat, lng, signal).catch(() => null);
        if (sight) return { name: sight, city, country };
    }
    return { name: area || `${lat.toFixed(3)}, ${lng.toFixed(3)}`, city, country };
}

/** Just the name for a spot (see describePlace). */
export const reverseLookup = async (lat, lng, signal, opts) => (await describePlace(lat, lng, signal, opts)).name;

const listOf = (items, max = 3) => {
    if (items.length <= 1) return items[0] || '';
    if (items.length <= max) return `${items.slice(0, -1).join(', ')} & ${items.at(-1)}`;
    return `${items.slice(0, max - 1).join(', ')} & ${items.length - (max - 1)} more`;
};
const uniq = (xs) => xs.filter((x, i) => x && xs.indexOf(x) === i);

/**
 * A title for a trip from its places ({ name, city, country }, in order): the
 * countries when it spans several, else the cities when there are several, else the
 * landmark (the first stop's name). `when` adds the month and year.
 */
export function tripTitle(places, when) {
    const countries = uniq(places.map((p) => p.country));
    const cities = uniq(places.map((p) => p.city || p.name));
    let head;
    if (countries.length > 1) head = listOf(countries);
    else if (cities.length > 1) head = listOf(cities);
    else head = places[0]?.name || 'My trip';
    if (!when) return head;
    const d = new Date(when);
    return Number.isNaN(d.getTime()) ? head : `${head}, ${d.toLocaleString(undefined, { month: 'short', year: 'numeric' })}`;
}

// ---- Famous places near a spot -------------------------------------------------------
// From OpenStreetMap through the Overpass API: sights whose grounds contain the spot,
// and well-known sights around it.
const OVERPASS = 'https://overpass-api.de/api/interpreter';
export const NEARBY_KM = 1.5;

const R_KM = 6371;
const distKm = (a, b) => {
    const rad = (d) => (d * Math.PI) / 180;
    const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
    return 2 * R_KM * Math.asin(Math.min(1, Math.sqrt(h)));
};

const TOURISM = new Set(['attraction', 'museum', 'viewpoint', 'zoo', 'theme_park', 'gallery', 'aquarium']);
const NATURAL = new Set(['peak', 'beach', 'waterfall', 'bay', 'cape', 'volcano', 'glacier', 'cave_entrance']);
const LEISURE = new Set(['park', 'garden', 'nature_reserve']);
const HISTORIC_SKIP = new Set(['milestone', 'boundary_stone', 'memorial', 'wayside_cross', 'wayside_shrine']);

/** How well known a place looks from its tags (0 = not a sight). */
function fame(t) {
    let s = 0;
    if (TOURISM.has(t.tourism)) s += t.tourism === 'attraction' ? 2 : 1.5;
    if (t.historic && !HISTORIC_SKIP.has(t.historic)) s += 1.5;
    if (t.amenity === 'place_of_worship') s += 1.2;
    if (NATURAL.has(t.natural)) s += 1.5;
    if (LEISURE.has(t.leisure) && (t.wikidata || t.wikipedia)) s += 1;
    if (!s) return 0;
    if (t.wikidata) s += 2.5;
    if (t.wikipedia) s += 1;
    if (t.heritage) s += 0.5;
    return s;
}

/**
 * Pick the place to name a spot after from Overpass elements (tags, and lat/lon or
 * center). Elements listed in `inside` contain the spot. Returns a name or null.
 */
export function pickNearbySight(elements, at, inside = new Set()) {
    let best = null;
    elements.forEach((el) => {
        const t = el.tags || {};
        const name = t['name:en'] || t.name;
        if (!name) return;
        const f = fame(t);
        if (!f) return;
        const p = el.center || (el.lat != null ? { lat: el.lat, lon: el.lon } : null);
        const isIn = inside.has(`${el.type}/${el.id}`);
        if (!p && !isIn) return;
        const d = isIn ? 0 : distKm(at, { lat: p.lat, lng: p.lon });
        if (d > NEARBY_KM) return;
        // Being inside a sight counts most; then fame, less a little for every 100 m away
        const score = f + (isIn ? 4 : 0) - d * 2.5;
        if (!best || score > best.score) best = { name, score, d };
    });
    // A plain, unknown place far from the spot isn't worth it: keep the town then
    return best && (best.score >= 1 || best.d <= 0.2) ? best.name : null;
}

export async function nearbySight(lat, lng, signal) {
    const r = Math.round(NEARBY_KM * 1000);
    const near = (sel) => `nwr(around:${r},${lat},${lng})[name]${sel};`;
    const query = `[out:json][timeout:20];
is_in(${lat},${lng})->.a;
(way(pivot.a)[name]; rel(pivot.a)[name];)->.inside;
.inside out tags;
(
  ${near('[tourism]')}
  ${near('[historic]')}
  ${near('[amenity=place_of_worship]')}
  ${near('[natural]')}
  ${near('[leisure][wikidata]')}
);
out tags center 200;`;
    const timeout = AbortSignal.timeout(12000);
    const res = await fetch(OVERPASS, { method: 'POST', body: new URLSearchParams({ data: query }), signal: signal ? AbortSignal.any([signal, timeout]) : timeout });
    if (!res.ok) throw new Error(`Nearby places failed (${res.status})`);
    const data = await res.json();
    const els = data.elements || [];
    // The first output block lists the areas that contain the spot
    const inside = new Set();
    for (const el of els) {
        if (el.center || el.lat != null) break;
        inside.add(`${el.type}/${el.id}`);
    }
    return pickNearbySight(els, { lat, lng }, inside);
}

// ---- Suggestions while typing ------------------------------------------------------
// Nominatim doesn't allow search-as-you-type, so suggestions come from Photon
// (komoot's open search built on OpenStreetMap, made for autocomplete). Results are
// nudged towards the latest stop, so famous places nearby come up first.
const PHOTON = 'https://photon.komoot.io/api/';
const PHOTON_LANGS = ['en', 'de', 'fr', 'it'];

const isLandmark = (key, value) => SIGHT_CATEGORIES.has(key) || (key === 'amenity' && SIGHT_AMENITIES.has(value));

export async function suggestPlaces(query, near, signal) {
    const want = lang().split('-')[0];
    const params = new URLSearchParams({ q: query, limit: '7', lang: PHOTON_LANGS.includes(want) ? want : 'en' });
    if (near) {
        params.set('lat', near.lat.toFixed(4));
        params.set('lon', near.lng.toFixed(4));
    }
    const res = await fetch(`${PHOTON}?${params}`, { signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`Suggestions failed (${res.status})`);
    const data = await res.json();
    const seen = new Set();
    return (data.features || [])
        .map((f) => {
            const p = f.properties || {};
            const [lng, lat] = f.geometry?.coordinates || [];
            const name = p.name || [p.street, p.housenumber].filter(Boolean).join(' ');
            const detail = [p.city, p.county, p.state, p.country].filter((x, i, arr) => x && x !== name && arr.indexOf(x) === i).slice(0, 3).join(', ');
            return { name, detail, lat, lng, landmark: isLandmark(p.osm_key, p.osm_value) };
        })
        .filter((r) => r.name && Number.isFinite(r.lat) && Number.isFinite(r.lng))
        .filter((r) => { const k = `${r.name}|${r.detail}`; if (seen.has(k)) return false; seen.add(k); return true; });
}
