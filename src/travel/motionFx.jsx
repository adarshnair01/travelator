// Motion graphics for the reel: speed lines while travelling, an arrival hit (flash,
// shake, zoom punch and a ring burst), letters that assemble, rolling counters and wipes.
// Everything is a pure function of the frame, so the preview and the exported video match.
import { MODES, clamp01, legPath, legProgress, project, segmentAt } from './geo';
import { arrivalLocal, backOut, easeOut, rand, HIT } from './motionMath';

/** A white flash for the first frames after arriving. */
export const Flash = ({ segments, frame }) => {
    const hit = arrivalLocal(segments, frame);
    if (!hit || hit.local > 4) return null;
    return <div style={{ position: 'absolute', inset: 0, background: '#ffffff', opacity: 0.55 * (1 - hit.local / 5), pointerEvents: 'none' }} />;
};

/** Rings and sparks bursting out of the stop marker on arrival. */
export const ArrivalBurst = ({ timeline, frame, cam, color }) => {
    const hit = arrivalLocal(timeline.segments, frame);
    if (!hit) return null;
    const stop = timeline.stops[hit.seg.index];
    const [x, y] = project(cam, stop.lng, stop.lat);
    const t = hit.local / HIT;
    const ring = (delay, max, w) => {
        const p = clamp01((hit.local - delay) / (HIT - delay));
        if (p <= 0) return null;
        return <circle r={30 + easeOut(p) * max} fill="none" stroke={color} strokeWidth={w * (1 - p)} opacity={1 - p} />;
    };
    return (
        <svg width={cam.w} height={cam.h} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
            <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
                {ring(0, 230, 16)}
                {ring(3, 150, 10)}
                {Array.from({ length: 12 }, (_, i) => {
                    const a = (i / 12) * Math.PI * 2 + rand(i, 3) * 0.3;
                    const r0 = 40 + easeOut(t) * 120;
                    const r1 = r0 + 40 * (1 - t);
                    return (
                        <line key={i} x1={Math.cos(a) * r0} y1={Math.sin(a) * r0} x2={Math.cos(a) * r1} y2={Math.sin(a) * r1}
                            stroke={i % 2 ? color : '#ffffff'} strokeWidth={7 * (1 - t)} strokeLinecap="round" opacity={1 - t} />
                    );
                })}
            </g>
        </svg>
    );
};

// ---- Travel ------------------------------------------------------------------------

/** Where the vehicle is and how fast it goes (pixels per frame) at a frame of a leg. */
function legMotion(seg, frame, cam) {
    const p = legProgress(seg, frame);
    const prev = legProgress(seg, frame - 1);
    const a = legPath(cam, seg, Math.max(prev, 0.001)).at(-1);
    const b = legPath(cam, seg, Math.max(p, 0.001)).at(-1);
    return { p, x: b[0], y: b[1], vx: b[0] - a[0], vy: b[1] - a[1] };
}

/**
 * Streaks across the frame along the direction of travel, strongest while the vehicle
 * moves fastest. color: the line colour (the map's text colour reads on every style).
 */
export const SpeedLines = ({ timeline, frame, cam, color }) => {
    const seg = timeline.segments[segmentAt(timeline.segments, frame)];
    if (seg.type !== 'leg') return null;
    const m = legMotion(seg, frame, cam);
    const speed = Math.hypot(m.vx, m.vy);
    const k = clamp01(speed / 60);
    if (k < 0.04) return null;
    const angle = (Math.atan2(m.vy, m.vx) * 180) / Math.PI;
    const D = Math.hypot(cam.w, cam.h);
    const local = frame - seg.start;
    return (
        <svg width={cam.w} height={cam.h} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
            <g transform={`translate(${cam.w / 2} ${cam.h / 2}) rotate(${angle.toFixed(1)})`}>
                {Array.from({ length: 34 }, (_, i) => {
                    const y = (rand(i, 1) - 0.5) * D;
                    const len = 160 + rand(i, 2) * 420;
                    const run = 2 * D;
                    // Lines rush backwards, against the direction of travel
                    const x = D - ((rand(i, 4) * run + local * (90 + rand(i, 5) * 80)) % run);
                    return <line key={i} x1={x} y1={y} x2={x + len * k} y2={y} stroke={color} strokeWidth={2 + rand(i, 6) * 4} strokeLinecap="round" opacity={(0.1 + rand(i, 7) * 0.18) * k} />;
                })}
            </g>
        </svg>
    );
};

/** Fading copies of the vehicle badge behind it: a motion-blur smear. */
export const GhostTrail = ({ timeline, frame, cam }) => {
    const seg = timeline.segments[segmentAt(timeline.segments, frame)];
    if (seg.type !== 'leg' || seg.mode === 'train') return null;
    const color = MODES[seg.mode].color;
    const ghosts = [1, 2, 3, 4].map((g) => {
        const p = legProgress(seg, frame - g * 0.7);
        const [x, y] = legPath(cam, seg, Math.max(p, 0.001)).at(-1);
        return { g, x, y };
    });
    const now = legPath(cam, seg, Math.max(legProgress(seg, frame), 0.001)).at(-1);
    const spread = Math.hypot(ghosts[3].x - now[0], ghosts[3].y - now[1]);
    if (spread < 12) return null;
    return (
        <svg width={cam.w} height={cam.h} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
            {ghosts.reverse().map(({ g, x, y }) => (
                <circle key={g} cx={x} cy={y} r={60 - g * 5} fill={color} opacity={0.32 - g * 0.06} />
            ))}
        </svg>
    );
};

/** A band in the accent colour that sweeps across as the reel leaves a stop. */
export const WipeBand = ({ timeline, frame, color, w, h }) => {
    const seg = timeline.segments[segmentAt(timeline.segments, frame)];
    if (seg.type !== 'leg') return null;
    const local = frame - seg.start;
    if (local > 9) return null;
    const t = easeOut(local / 9);
    const band = w * 0.5;
    const x = -band * 2 + t * (w + band * 3);
    return (
        <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}>
            <div style={{ position: 'absolute', top: -h * 0.1, height: h * 1.2, left: x, width: band, background: color, opacity: 0.85, transform: 'skewX(-18deg)' }} />
            <div style={{ position: 'absolute', top: -h * 0.1, height: h * 1.2, left: x - band * 0.45, width: band * 0.25, background: '#ffffff', opacity: 0.7, transform: 'skewX(-18deg)' }} />
        </div>
    );
};

/** A soft light sweep across a photo as it arrives. */
export const LightLeak = ({ local, len = 12 }) => {
    if (local < 0 || local > len) return null;
    const t = local / len;
    return (
        <div style={{
            position: 'absolute', top: '-20%', bottom: '-20%', width: '60%', left: `${-60 + t * 180}%`, pointerEvents: 'none',
            transform: 'skewX(-20deg)', opacity: Math.sin(Math.PI * t),
            background: 'linear-gradient(90deg, rgba(255,214,140,0), rgba(255,236,200,0.55), rgba(255,170,120,0.35), rgba(255,214,140,0))',
        }} />
    );
};

// ---- Type --------------------------------------------------------------------------

/**
 * Text whose letters rise into place one after another with a little overshoot.
 * local: frames since it started. With on false it simply shows the text.
 */
export const KineticText = ({ text, local, on = true, stagger = 1.1, dur = 9 }) => {
    if (!on) return text;
    const chars = Array.from(String(text));
    return (
        <span style={{ display: 'inline-block', whiteSpace: 'pre-wrap' }}>
            {chars.map((ch, i) => {
                const t = (local - i * stagger) / dur;
                const e = backOut(t);
                return (
                    <span key={i} style={{
                        display: 'inline-block', whiteSpace: 'pre', opacity: clamp01(t * 2.2),
                        transform: `translateY(${((1 - e) * 0.7).toFixed(3)}em) rotate(${((1 - e) * 8).toFixed(2)}deg) scale(${(0.6 + 0.4 * Math.min(e, 1.2)).toFixed(3)})`,
                    }}>{ch}</span>
                );
            })}
        </span>
    );
};

/**
 * A number whose digits roll like an odometer. Commas and the like stay put;
 * each digit turns over smoothly when the one to its right wraps.
 */
export const RollingNumber = ({ value, suffix = '', on = true }) => {
    const v = Math.max(0, value);
    const whole = Math.floor(v);
    const text = whole.toLocaleString('en-IN');
    if (!on) return `${text}${suffix}`;
    const chars = Array.from(text).reverse();
    // The place of each digit (0 = ones), counting only digits from the right
    const places = chars.map((ch, i) => chars.slice(0, i).filter((c) => /\d/.test(c)).length);
    const cells = chars.map((ch, i) => {
        if (!/\d/.test(ch)) return <span key={`c${i}`}>{ch}</span>;
        const place = places[i];
        const unit = 10 ** place;
        const lower = v % unit;
        // How far into the turn to the next digit this column is: a digit only turns over
        // in the last quarter of its step, so a resting value never shows half a digit
        const f = clamp01((lower - (unit - 0.25)) / 0.25);
        const digit = Math.floor(v / unit) % 10;
        return (
            <span key={`d${i}`} style={{ display: 'inline-block', height: '1em', lineHeight: '1em', overflow: 'hidden', verticalAlign: 'top' }}>
                <span style={{ display: 'block', transform: `translateY(${(-(digit + f)).toFixed(3)}em)` }}>
                    {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((n, k) => <span key={k} style={{ display: 'block', height: '1em' }}>{n}</span>)}
                </span>
            </span>
        );
    }).reverse();
    return <span style={{ display: 'inline-flex', alignItems: 'flex-start', lineHeight: '1em' }}>{cells}{suffix}</span>;
};
