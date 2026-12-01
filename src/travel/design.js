// How the reel looks: size, layout, map style, photo look and entrance, font, frames,
// place tags and what it shows. Saved in this browser; used by the Design page and the reel.
import { THEMES, DEFAULT_THEME } from './themes';

export const FONTS = {
    clean: { label: 'Clean', note: 'DM Sans', css: '"DM Sans", system-ui, sans-serif', weight: 800, scale: 1, spacing: -0.5, upper: false },
    poster: { label: 'Poster', note: 'Bebas Neue', css: '"Bebas Neue", "DM Sans", sans-serif', weight: 400, scale: 1.3, spacing: 1, upper: true },
    classic: { label: 'Classic', note: 'Playfair Display', css: '"Playfair Display", Georgia, serif', weight: 800, scale: 1.02, spacing: 0, upper: false },
    hand: { label: 'Handwritten', note: 'Caveat', css: '"Caveat", cursive', weight: 700, scale: 1.35, spacing: 0, upper: false },
    comic: { label: 'Comic', note: 'Bangers', css: '"Bangers", Impact, sans-serif', weight: 400, scale: 1.2, spacing: 2, upper: false },
    log: { label: 'Logbook', note: 'Space Mono', css: '"Space Mono", monospace', weight: 700, scale: 0.86, spacing: -1, upper: false },
};

export const LOOKS = {
    natural: { label: 'Natural' },
    film: { label: 'Film' },
    water: { label: 'Watercolour' },
    sketch: { label: 'Sketch' },
    comic: { label: 'Comic' },
};

export const ENTRANCES = {
    zoom: { label: 'Gentle zoom', note: 'A slow push in on each photo' },
    drop: { label: 'Paint drop', note: 'Each photo splashes in from drops of paint' },
    living: { label: 'Living photo', note: 'A slow drift and a light sweep' },
};

// Frames for photos on the map (Map story) and for the photo area (Photo + map)
export const STORY_FRAMES = {
    polaroid: { label: 'Polaroid' },
    postcard: { label: 'Postcard' },
    film: { label: 'Film strip' },
    rounded: { label: 'Rounded' },
    taped: { label: 'Scrapbook' },
};
export const PHOTO_FRAMES = {
    bleed: { label: 'Full bleed' },
    border: { label: 'White border' },
    inset: { label: 'Rounded inset' },
    film: { label: 'Film strip' },
};

export const TAGS = {
    glass: { label: 'Glass pill' },
    stamp: { label: 'Stamp' },
    plain: { label: 'Plain text' },
    label: { label: 'Label tape' },
};

export const PRESETS = [
    { key: 'clean', name: 'Clean', desc: 'Light map, film colour, polaroids', v: { theme: 'minimal', look: 'film', entrance: 'zoom', font: 'clean', frame: 'polaroid', pframe: 'bleed', tag: 'glass' } },
    { key: 'postcard', name: 'Postcard', desc: 'Old atlas, watercolour, serif type', v: { theme: 'vintage', look: 'water', entrance: 'drop', font: 'classic', frame: 'postcard', pframe: 'border', tag: 'stamp' } },
    { key: 'sketchbook', name: 'Sketchbook', desc: 'Pencil photos, handwriting, tape', v: { theme: 'mono', look: 'sketch', entrance: 'zoom', font: 'hand', frame: 'taped', pframe: 'border', tag: 'label' } },
    { key: 'comic', name: 'Comic', desc: 'Bold ink, halftone, comic lettering', v: { theme: 'comic', look: 'comic', entrance: 'drop', font: 'comic', frame: 'polaroid', pframe: 'inset', tag: 'label' } },
    { key: 'night', name: 'Night', desc: 'Dark map, poster type, film strip', v: { theme: 'midnight', look: 'film', entrance: 'living', font: 'poster', frame: 'film', pframe: 'film', tag: 'plain' } },
];

export const DEFAULT_DESIGN = {
    size: 'v', layout: 'photo', ...PRESETS[0].v,
    intro: true, bars: true, stats: true, dates: true, outro: true,
};

const pick = (v, table, fallback) => (Object.prototype.hasOwnProperty.call(table, v) ? v : fallback);

/** A complete, valid design from anything saved or passed in. */
export function normalizeDesign(d = {}) {
    const x = { ...DEFAULT_DESIGN, ...(d || {}) };
    return {
        size: x.size === 'w' ? 'w' : 'v',
        layout: x.layout === 'story' ? 'story' : 'photo',
        theme: pick(x.theme, THEMES, DEFAULT_THEME),
        look: pick(x.look, LOOKS, 'natural'),
        entrance: pick(x.entrance, ENTRANCES, 'zoom'),
        font: pick(x.font, FONTS, 'clean'),
        frame: pick(x.frame, STORY_FRAMES, 'polaroid'),
        pframe: pick(x.pframe, PHOTO_FRAMES, 'bleed'),
        tag: pick(x.tag, TAGS, 'glass'),
        intro: x.intro !== false, bars: x.bars !== false, stats: x.stats !== false, dates: x.dates !== false, outro: x.outro !== false,
    };
}

export const presetOf = (d) => PRESETS.find((p) => Object.entries(p.v).every(([k, v]) => d[k] === v)) || null;

const DESIGN_KEY = 'travel-reel-design-v1';
export function loadDesign() {
    try {
        const saved = JSON.parse(localStorage.getItem(DESIGN_KEY) || 'null');
        // Older drafts kept only the map style
        const theme = localStorage.getItem('travel-reel-theme');
        return normalizeDesign(saved || (theme ? { theme } : {}));
    } catch {
        return normalizeDesign();
    }
}
export function saveDesign(d) {
    try { localStorage.setItem(DESIGN_KEY, JSON.stringify(d)); } catch { /* storage blocked */ }
}

/** Load the fonts a design uses before frames are drawn (the exporter can't wait for them). */
export async function loadDesignFonts(d) {
    const f = FONTS[d.font] || FONTS.clean;
    const fam = f.css.split(',')[0];
    await Promise.all([
        document.fonts?.load(`${f.weight} 60px ${fam}`),
        document.fonts?.load('800 40px "DM Sans"'),
        document.fonts?.load('700 40px "DM Sans"'),
    ].map((p) => Promise.resolve(p).catch(() => {})));
}

export const summaryOf = (d) => [
    presetOf(d)?.name ? `${presetOf(d).name} style` : 'Custom style',
    d.size === 'v' ? 'Vertical 9:16' : 'Wide 16:9',
    d.layout === 'story' ? 'Map story' : 'Photo + map',
    `${THEMES[d.theme].label} map`,
    `${LOOKS[d.look].label} look`,
    ENTRANCES[d.entrance].label,
    `${FONTS[d.font].label} type`,
];

