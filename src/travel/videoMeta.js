// Where and when a video was recorded, read from its MP4/MOV boxes in the browser.
// Phones save it in one of two places: Apple's metadata keys
// (com.apple.quicktime.location.ISO6709 and .creationdate) or the older ©xyz box
// that Android uses. The recording time otherwise comes from the movie header.
const MAX_MOOV = 64 * 1024 * 1024; // don't read huge headers into memory
const MAC_EPOCH = 2082844800; // seconds from 1904-01-01 to 1970-01-01

const text = (bytes, from, to) => String.fromCharCode(...bytes.subarray(from, to));
const u32 = (v, at) => v.getUint32(at);

async function readBytes(file, start, length) {
    return new Uint8Array(await file.slice(start, start + length).arrayBuffer());
}

// The 'moov' box, wherever it sits in the file (phones often put it at the end).
async function findMoov(file) {
    let at = 0;
    while (at + 8 <= file.size) {
        const head = await readBytes(file, at, 16);
        const v = new DataView(head.buffer);
        let size = u32(v, 0);
        const type = text(head, 4, 8);
        let headLen = 8;
        if (size === 1) {
            size = Number(v.getBigUint64(8));
            headLen = 16;
        } else if (size === 0) {
            size = file.size - at;
        }
        if (size < headLen) return null;
        if (type === 'moov') return size > MAX_MOOV ? null : readBytes(file, at + headLen, size - headLen);
        at += size;
    }
    return null;
}

// Child boxes of a container: [{ type, start, end }] (start is after the header).
function children(bytes, from, to) {
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const out = [];
    let at = from;
    while (at + 8 <= to) {
        let size = u32(v, at);
        let headLen = 8;
        if (size === 1) { size = Number(v.getBigUint64(at + 8)); headLen = 16; }
        if (size === 0) size = to - at;
        if (size < headLen || at + size > to) break;
        out.push({ type: text(bytes, at + 4, at + 8), start: at + headLen, end: at + size });
        at += size;
    }
    return out;
}

// 'meta' is a full box (4 bytes of version and flags) in MP4 but not in QuickTime.
function metaChildren(bytes, box) {
    const plain = children(bytes, box.start, box.end);
    if (plain.some((c) => c.type === 'hdlr' || c.type === 'keys' || c.type === 'ilst')) return plain;
    return children(bytes, box.start + 4, box.end);
}

const parseIso6709 = (s) => {
    const m = /([+-]\d+(?:\.\d+)?)([+-]\d+(?:\.\d+)?)/.exec(s || '');
    if (!m) return null;
    const lat = Number(m[1]), lng = Number(m[2]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0)) return null;
    return { lat, lng };
};

// Apple keys + ilst: values for the keys we care about.
function appleValues(bytes, meta) {
    const kids = metaChildren(bytes, meta);
    const keysBox = kids.find((c) => c.type === 'keys');
    const ilst = kids.find((c) => c.type === 'ilst');
    if (!keysBox || !ilst) return {};
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const count = u32(v, keysBox.start + 4);
    const names = [];
    let at = keysBox.start + 8;
    for (let k = 0; k < count && at + 8 <= keysBox.end; k += 1) {
        const size = u32(v, at);
        if (size < 8) break;
        names.push(text(bytes, at + 8, at + size));
        at += size;
    }
    const values = {};
    children(bytes, ilst.start, ilst.end).forEach((item) => {
        const index = u32(v, item.start - 4); // the item's type is its 1-based key index
        const name = names[index - 1];
        const data = children(bytes, item.start, item.end).find((c) => c.type === 'data');
        if (name && data) values[name] = new TextDecoder().decode(bytes.subarray(data.start + 8, data.end));
    });
    return values;
}

/** { lat, lng, time } for a video file; any may be null. */
export async function readVideoInfo(file) {
    const result = { lat: null, lng: null, time: null };
    try {
        const moov = await findMoov(file);
        if (!moov) return result;
        const v = new DataView(moov.buffer, moov.byteOffset, moov.byteLength);
        const top = children(moov, 0, moov.length);

        const mvhd = top.find((c) => c.type === 'mvhd');
        if (mvhd) {
            const version = moov[mvhd.start];
            const secs = version === 1 ? Number(v.getBigUint64(mvhd.start + 4)) : u32(v, mvhd.start + 4);
            if (secs > MAC_EPOCH) result.time = (secs - MAC_EPOCH) * 1000;
        }

        const metas = top.filter((c) => c.type === 'meta');
        const udta = top.find((c) => c.type === 'udta');
        if (udta) {
            const kids = children(moov, udta.start, udta.end);
            const xyz = kids.find((c) => c.type === '©xyz');
            if (xyz) Object.assign(result, parseIso6709(text(moov, xyz.start + 4, xyz.end)) || {});
            metas.push(...kids.filter((c) => c.type === 'meta'));
        }
        metas.forEach((meta) => {
            const values = appleValues(moov, meta);
            const place = parseIso6709(values['com.apple.quicktime.location.ISO6709']);
            if (place) Object.assign(result, place);
            const made = Date.parse(values['com.apple.quicktime.creationdate'] || '');
            if (Number.isFinite(made)) result.time = made;
        });
    } catch {
        // an unusual or damaged file: treat as no location
    }
    return result;
}
