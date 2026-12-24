// Eases and timing helpers for the reel's motion graphics (motionFx.jsx).
import { clamp01, segmentAt } from './geo';

// ---- Eases ----------------------------------------------------------------------
export const easeOut = (t) => 1 - (1 - clamp01(t)) ** 3;
export const backOut = (t, s = 1.9) => {
    const x = clamp01(t) - 1;
    return 1 + (s + 1) * x ** 3 + s * x ** 2;
};

// Small deterministic random numbers, so every frame draws the same lines.
export const rand = (i, k = 0) => {
    const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
    return x - Math.floor(x);
};

// ---- Arrival -----------------------------------------------------------------------
export const HIT = 18; // frames the arrival effects last

/** Frames since the vehicle arrived at the current stop (null when not just arrived). */
export function arrivalLocal(segments, frame) {
    const seg = segments[segmentAt(segments, frame)];
    if (seg.type !== 'stop' || seg.index === 0) return null;
    const local = frame - seg.start;
    return local < HIT ? { local, seg } : null;
}

/** Shake and zoom punch for the map layers, as a CSS transform. */
export function hitTransform(segments, frame, on) {
    const hit = on ? arrivalLocal(segments, frame) : null;
    if (!hit) return 'none';
    const k = Math.exp(-hit.local / 3.2);
    const dx = 16 * k * Math.sin(hit.local * 2.9);
    const dy = 12 * k * Math.cos(hit.local * 3.7);
    const s = 1 + 0.06 * Math.exp(-hit.local / 4);
    return `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${s.toFixed(4)})`;
}

