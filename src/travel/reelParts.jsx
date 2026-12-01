// Pieces of the reel that the Design page controls: photo looks (filters), how a
// photo arrives, frames around photos, place tags, and the photo area of the
// "Photo + map" layout. Everything here draws with plain CSS and inline SVG so the
// in-browser exporter can paint it frame by frame.
import { Img, Sequence, interpolate } from 'remotion';
import { Video } from '@remotion/media';
import { Camera, MapPin } from 'lucide-react';
import { FONTS } from './design';
import { mediaFrames } from './geo';
import { DROP_FRAMES, fontStyle, lookFilter } from './reelStyle';

// ---- Looks ---------------------------------------------------------------------
// SVG filters, tuned for photos about 800 to 1500 px across.
export const LookFilters = ({ k = 1, suffix = '' }) => (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <defs>
            <filter id={`lk-water${suffix}`} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
                <feGaussianBlur stdDeviation={4 * k} result="b0" />
                <feTurbulence type="fractalNoise" baseFrequency={0.014 / k} numOctaves="3" seed="3" result="n" />
                <feDisplacementMap in="b0" in2="n" scale={34 * k} xChannelSelector="R" yChannelSelector="G" result="d" />
                <feComponentTransfer in="d" result="p">
                    <feFuncR type="discrete" tableValues="0.3 0.45 0.6 0.72 0.84 0.94 1" />
                    <feFuncG type="discrete" tableValues="0.3 0.45 0.6 0.72 0.84 0.94 1" />
                    <feFuncB type="discrete" tableValues="0.32 0.47 0.62 0.74 0.86 0.95 1" />
                </feComponentTransfer>
                <feColorMatrix in="p" type="saturate" values="1.15" result="p2" />
                <feColorMatrix in="d" type="saturate" values="0" result="g" />
                <feConvolveMatrix in="g" order="3" kernelMatrix="-1 -1 -1 -1 8 -1 -1 -1 -1" preserveAlpha="true" result="e" />
                <feGaussianBlur in="e" stdDeviation={1.4 * k} result="eb" />
                <feComponentTransfer in="eb" result="ei">
                    <feFuncR type="linear" slope="-2.2" intercept="1" />
                    <feFuncG type="linear" slope="-2.2" intercept="1" />
                    <feFuncB type="linear" slope="-2.2" intercept="1" />
                </feComponentTransfer>
                <feBlend in="p2" in2="ei" mode="multiply" result="w" />
                <feTurbulence type="fractalNoise" baseFrequency={0.005 / k} numOctaves="2" seed="11" result="blot" />
                <feColorMatrix in="blot" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  1.4 0 0 0 -0.55" result="wash" />
                <feComposite in="wash" in2="w" operator="over" result="w2" />
                <feTurbulence type="fractalNoise" baseFrequency={0.35 / k} numOctaves="3" seed="8" result="g2" />
                <feColorMatrix in="g2" type="matrix" values="0 0 0 0 0.97  0 0 0 0 0.95  0 0 0 0 0.9  0 0 0 -0.6 0.95" result="paper" />
                <feBlend in="w2" in2="paper" mode="multiply" />
            </filter>
            <filter id={`lk-sketch${suffix}`} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
                <feColorMatrix type="saturate" values="0" result="g" />
                <feComponentTransfer in="g" result="inv">
                    <feFuncR type="table" tableValues="1 0" />
                    <feFuncG type="table" tableValues="1 0" />
                    <feFuncB type="table" tableValues="1 0" />
                </feComponentTransfer>
                <feGaussianBlur in="inv" stdDeviation={5 * k} result="ib" />
                <feBlend in="ib" in2="g" mode="color-dodge" result="s" />
                <feComponentTransfer in="s" result="s2">
                    <feFuncR type="gamma" exponent="2.2" />
                    <feFuncG type="gamma" exponent="2.2" />
                    <feFuncB type="gamma" exponent="2.2" />
                </feComponentTransfer>
                <feTurbulence type="fractalNoise" baseFrequency={`${0.01 / k} ${0.3 / k}`} numOctaves="2" seed="2" result="h" />
                <feColorMatrix in="h" type="matrix" values="0 0 0 0 0.97  0 0 0 0 0.95  0 0 0 0 0.9  0 0 0 0.5 0.6" result="paper" />
                <feBlend in="s2" in2="paper" mode="multiply" />
            </filter>
            <filter id={`lk-comic${suffix}`} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
                <feGaussianBlur stdDeviation={3 * k} result="b" />
                <feColorMatrix in="b" type="saturate" values="1.3" result="sat" />
                <feComponentTransfer in="sat" result="p">
                    <feFuncR type="discrete" tableValues="0.1 0.4 0.7 0.95" />
                    <feFuncG type="discrete" tableValues="0.1 0.4 0.7 0.95" />
                    <feFuncB type="discrete" tableValues="0.15 0.45 0.72 0.95" />
                </feComponentTransfer>
                <feColorMatrix in="SourceGraphic" type="saturate" values="0" result="g" />
                <feGaussianBlur in="g" stdDeviation={4 * k} result="gb" />
                <feConvolveMatrix in="gb" order="3" kernelMatrix="-1 -1 -1 -1 8 -1 -1 -1 -1" preserveAlpha="true" result="e" />
                <feComponentTransfer in="e" result="ek">
                    <feFuncR type="discrete" tableValues="1 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0" />
                    <feFuncG type="discrete" tableValues="1 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0" />
                    <feFuncB type="discrete" tableValues="1 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0" />
                </feComponentTransfer>
                <feBlend in="p" in2="ek" mode="multiply" />
            </filter>
            <pattern id={`lk-dots${suffix}`} width={14 * k} height={14 * k} patternUnits="userSpaceOnUse">
                <circle cx={7 * k} cy={7 * k} r={2.6 * k} fill="#000" opacity="0.28" />
            </pattern>
        </defs>
    </svg>
);

// Extra layers over a photo for some looks: a vignette for film, halftone dots for comic
const LookOverlay = ({ look }) => {
    if (look === 'film') {
        return <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at center, rgba(40,20,0,0) 55%, rgba(40,20,0,0.42) 100%)' }} />;
    }
    if (look === 'comic') {
        return (
            <svg width="100%" height="100%" style={{ position: 'absolute', inset: 0, mixBlendMode: 'multiply' }} aria-hidden="true">
                <rect width="100%" height="100%" fill="url(#lk-dots)" />
            </svg>
        );
    }
    return null;
};

// ---- One photo or clip, with its look and entrance -------------------------------
const DROPS = [
    { x: 0.24, y: 0.3, at: 0, r: 0.42, shape: '48% 52% 45% 55% / 55% 45% 55% 45%' },
    { x: 0.76, y: 0.38, at: 4, r: 0.4, shape: '55% 45% 52% 48% / 45% 55% 48% 52%' },
    { x: 0.34, y: 0.76, at: 8, r: 0.44, shape: '45% 55% 50% 50% / 52% 48% 55% 45%' },
    { x: 0.74, y: 0.82, at: 11, r: 0.4, shape: '52% 48% 46% 54% / 50% 50% 46% 54%' },
];
const SPLATS = [[0.12, 0.1, 0.02], [0.9, 0.18, 0.025], [0.55, 0.06, 0.015], [0.08, 0.6, 0.02], [0.93, 0.62, 0.018], [0.48, 0.95, 0.022]];

/**
 * A photo (url string) or clip ({ src, video, frames, last, thumb }) filling its box.
 * local: frames since it appeared. start: absolute frame it appeared (for clips).
 * fit: cover or contain (contain draws a blurred copy behind).
 */
export function MediaView({ item, local, start, look = 'natural', entrance = 'zoom', fit = 'cover', box, clipVolume = 0, accent = '#f0c34e' }) {
    const video = typeof item === 'object' && item?.video;
    const src = typeof item === 'object' ? item.src : item;
    const still = video ? (item.thumb || item.last) : src;
    const filter = lookFilter(look);
    const slot = video ? Math.min(item.frames || Infinity, mediaFrames(item)) : Infinity;
    const dropping = entrance === 'drop' && local < DROP_FRAMES;

    // Motion of the picture itself
    let transform = 'none';
    if (entrance === 'living') {
        const t = interpolate(local, [0, 150], [0, 1], { extrapolateRight: 'clamp' });
        transform = `scale(${1.04 + 0.12 * t}) translate(${2 - 5 * t}%, ${1 - 3 * t}%)`;
    } else if (!video || entrance === 'zoom') {
        transform = `scale(${interpolate(local, [0, 96], [1, video ? 1.03 : 1.12], { extrapolateRight: 'clamp' })})`;
    }

    const picture = (s) => <Img src={s} style={{ width: '100%', height: '100%', objectFit: fit, transform, filter }} />;
    let main;
    if (video && !dropping) {
        // With paint drop the clip starts once the paint has spread, and ends with its slot
        const lead = entrance === 'drop' ? DROP_FRAMES : 0;
        main = local < slot || !item.last ? (
            <Sequence from={start + lead} durationInFrames={Math.max(1, slot - lead)} layout="none">
                <Video src={src} trimBefore={item.trimBefore || 0} muted={!clipVolume} volume={clipVolume || undefined} objectFit={fit} style={{ width: '100%', height: '100%', transform, filter }} />
            </Sequence>
        ) : picture(item.last);
    } else {
        main = picture(video ? still : src);
    }

    const blurred = fit === 'contain' && (
        <Img src={still} style={{ position: 'absolute', left: '-8%', top: '-8%', width: '116%', height: '116%', objectFit: 'cover', filter: `blur(${Math.round(box.w / 24)}px) brightness(0.72)` }} />
    );

    // Paint drop: the picture shows through blobs of paint that spread until they cover it
    if (dropping) {
        return (
            <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: '#f4efe4' }}>
                {SPLATS.map(([x, y, r], k) => {
                    const p = interpolate(local, [k * 2, k * 2 + 8, DROP_FRAMES - 2, DROP_FRAMES], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
                    const d = r * box.w * 2 * p;
                    return <div key={`s${k}`} style={{ position: 'absolute', left: x * box.w - d / 2, top: y * box.h - d / 2, width: d, height: d, borderRadius: '50%', background: accent, opacity: 0.85 }} />;
                })}
                {DROPS.map((b, k) => {
                    const grow = interpolate(local, [b.at, b.at + 10, DROP_FRAMES], [0, 0.6, 1.9], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
                    const d = Math.max(box.w, box.h) * b.r * 2 * grow;
                    const left = b.x * box.w - d / 2;
                    const top = b.y * box.h - d / 2;
                    return (
                        <div key={k} style={{ position: 'absolute', left, top, width: d, height: d, borderRadius: b.shape, overflow: 'hidden' }}>
                            <div style={{ position: 'absolute', left: -left, top: -top, width: box.w, height: box.h, overflow: 'hidden' }}>
                                {blurred}
                                {picture(still)}
                            </div>
                        </div>
                    );
                })}
                <LookOverlay look={look} />
            </div>
        );
    }

    return (
        <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: '#101828' }}>
            {blurred}
            <div style={{ position: 'absolute', inset: 0 }}>{main}</div>
            <LookOverlay look={look} />
            {entrance === 'living' && (() => {
                const t = ((local % 150) / 150);
                const x = interpolate(t, [0.3, 0.75], [-60, 220], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
                return <div style={{ position: 'absolute', top: '-10%', bottom: '-10%', width: '40%', left: `${x}%`, transform: 'skewX(-18deg)', background: 'linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.28), rgba(255,255,255,0))' }} />;
            })()}
        </div>
    );
}

// ---- Frames around a photo on the map (Map story) --------------------------------
// Sprocket holes along the top and bottom of a film frame
export const Sprockets = ({ width, k = 1, inset = 0 }) => {
    const n = Math.floor((width - 2 * inset) / (34 * k));
    const holes = Array.from({ length: n }, (_, i) => i);
    const row = (top) => holes.map((i) => (
        <div key={`${top}-${i}`} style={{ position: 'absolute', [top ? 'top' : 'bottom']: 14 * k, left: inset + 10 * k + i * 34 * k, width: 18 * k, height: 16 * k, borderRadius: 3 * k, background: '#f4f1ea' }} />
    ));
    return <>{row(true)}{row(false)}</>;
};

export const FrameDecor = ({ kind, width, k = 1, place = '' }) => {
    if (kind === 'postcard') {
        return (
            <>
                <div style={{ position: 'absolute', right: -24 * k, top: -30 * k, width: 110 * k, height: 132 * k, background: '#ef5b6f', border: `${8 * k}px solid #fffdf7`, transform: 'rotate(6deg)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fffdf7', fontFamily: FONTS.clean.css, fontWeight: 800, fontSize: 22 * k, letterSpacing: 2 * k, textAlign: 'center', boxShadow: '0 4px 10px rgba(0,0,0,0.2)' }}>{place.slice(0, 10).toUpperCase()}</div>
                <div style={{ position: 'absolute', right: 70 * k, top: 40 * k, width: 150 * k, height: 150 * k, borderRadius: '50%', border: `${5 * k}px solid rgba(43,29,20,0.45)`, transform: 'rotate(-12deg)' }} />
            </>
        );
    }
    if (kind === 'taped') {
        return (
            <>
                <div style={{ position: 'absolute', left: -40 * k, top: 18 * k, width: 170 * k, height: 50 * k, background: 'rgba(240,195,78,0.75)', transform: 'rotate(-38deg)' }} />
                <div style={{ position: 'absolute', right: -40 * k, bottom: 24 * k, width: 170 * k, height: 50 * k, background: 'rgba(240,195,78,0.75)', transform: 'rotate(-38deg)' }} />
            </>
        );
    }
    if (kind === 'film') return <Sprockets width={width} k={k} />;
    return null;
};

// ---- Photo area frames (Photo + map) ---------------------------------------------
// ---- Place tags -------------------------------------------------------------------
const TAG_BOX = {
    glass: { background: 'rgba(16,24,40,0.58)', color: '#ffffff', borderRadius: 30, padding: '20px 32px 20px 24px' },
    stamp: { color: '#ffffff', border: '5px solid #ffffff', borderRadius: 10, padding: '14px 26px', transform: 'rotate(-4deg)', background: 'rgba(0,0,0,0.14)' },
    plain: { color: '#ffffff', padding: 0, textShadow: '0 4px 24px rgba(0,0,0,0.8)' },
    label: { background: '#f0c34e', color: '#101828', padding: '16px 30px', transform: 'rotate(-2deg)', borderRadius: 4, boxShadow: '0 10px 24px rgba(0,0,0,0.3)' },
};

/** The place name burned into a photo. k scales it (1 = for a 1080-wide frame). */
export function PhotoTag({ kind = 'glass', font, name, sub, k = 1, way, color }) {
    const box = TAG_BOX[kind] || TAG_BOX.glass;
    const nameSize = 54 * k * (kind === 'plain' ? 1.2 : kind === 'stamp' ? 0.85 : 1);
    const scaled = Object.fromEntries(Object.entries(box).map(([key, v]) => [key, typeof v === 'number' && key !== 'opacity' ? v * k : v]));
    const Icon = way ? Camera : MapPin;
    return (
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 18 * k, ...scaled, padding: typeof box.padding === 'string' ? box.padding.replace(/\d+/g, (n) => Math.round(n * k)) : box.padding, border: box.border ? box.border.replace(/\d+px/, (n) => `${Math.round(parseInt(n, 10) * k)}px`) : undefined }}>
            {kind !== 'stamp' && <Icon size={Math.round(56 * k)} color={way ? color : kind === 'label' ? '#101828' : '#f0c34e'} strokeWidth={2.4} />}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 * k }}>
                <div style={{ ...fontStyle(font, nameSize), ...(kind === 'stamp' ? { textTransform: 'uppercase', letterSpacing: 4 * k } : {}) }}>{name}</div>
                {sub && <div style={{ fontFamily: FONTS.clean.css, fontWeight: 600, fontSize: 26 * k, opacity: 0.9 }}>{sub}</div>}
            </div>
        </div>
    );
}
