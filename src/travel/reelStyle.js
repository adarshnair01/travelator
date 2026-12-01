// Style values for the reel's design options (no components, so they can be shared).
import { FONTS } from './design';

const LOOK_FILTER = {
    natural: undefined,
    film: 'sepia(0.18) saturate(1.12) contrast(1.06) brightness(1.04)',
    water: 'url(#lk-water)',
    sketch: 'url(#lk-sketch)',
    comic: 'url(#lk-comic)',
};
export const lookFilter = (look) => LOOK_FILTER[look];

export const DROP_FRAMES = 24;

// ---- Fonts ----------------------------------------------------------------------
export const fontStyle = (key, size) => {
    const f = FONTS[key] || FONTS.clean;
    return {
        fontFamily: f.css, fontWeight: f.weight, fontSize: Math.round(size * f.scale),
        letterSpacing: f.spacing * (size / 40), textTransform: f.upper ? 'uppercase' : 'none', lineHeight: 1.05,
    };
};

// ---- Frames around a photo on the map (Map story)
// Returns the card's outer style plus decorations drawn on top.
export function storyFrame(kind, k = 1) {
    switch (kind) {
        case 'postcard':
            return { tilt: -2, radius: 0, outer: { background: '#fffdf7', padding: 22 * k, borderRadius: 6 * k, boxShadow: '0 30px 60px rgba(0,0,0,0.45)' }, caption: false };
        case 'film':
            return { tilt: 0, radius: 4 * k, outer: { background: '#121212', padding: `${44 * k}px ${16 * k}px`, borderRadius: 8 * k, boxShadow: '0 30px 60px rgba(0,0,0,0.5)' }, caption: false };
        case 'rounded':
            return { tilt: 0, radius: 40 * k, outer: { padding: 0, borderRadius: 46 * k, border: `${8 * k}px solid #ffffff`, boxShadow: '0 30px 60px rgba(0,0,0,0.45)', overflow: 'hidden' }, caption: false };
        case 'taped':
            return { tilt: -3, radius: 0, outer: { background: '#ffffff', padding: 16 * k, boxShadow: '0 26px 50px rgba(0,0,0,0.4)' }, caption: false };
        default:
            return { tilt: 3, radius: 8 * k, outer: { background: '#fbf4e4', padding: 22 * k, paddingBottom: 26 * k, borderRadius: 18 * k, boxShadow: '0 30px 60px rgba(0,0,0,0.5)' }, caption: true };
    }
}

// ---- Photo area frames (Photo + map)
export function areaFrame(kind, sea) {
    switch (kind) {
        case 'border': return { outer: { padding: 28, background: '#fbf7ef' }, inner: { borderRadius: 8 } };
        case 'inset': return { outer: { padding: 34, background: sea }, inner: { borderRadius: 44, boxShadow: '0 20px 50px rgba(16,24,40,0.3)' } };
        case 'film': return { outer: { padding: '48px 22px', background: '#121212' }, inner: { borderRadius: 6 }, sprockets: true };
        default: return { outer: { padding: 0, background: '#101828' }, inner: { borderRadius: 0 } };
    }
}

