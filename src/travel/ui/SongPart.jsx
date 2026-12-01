// Choose the part of a song the reel plays: the song's loudness as bars, with a box
// as long as the reel to drag along it.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { bestStart, fmtTime, partLength } from '../soundModel';

function Wave({ peaks, width, height, a, b }) {
    const ref = useRef(null);
    useEffect(() => {
        const c = ref.current;
        if (!c || !peaks?.length || width <= 0) return;
        const dpr = window.devicePixelRatio || 1;
        c.width = Math.round(width * dpr);
        c.height = Math.round(height * dpr);
        const g = c.getContext('2d');
        g.scale(dpr, dpr);
        g.clearRect(0, 0, width, height);
        const bars = Math.max(4, Math.floor(width / 3));
        for (let i = 0; i < bars; i += 1) {
            const u = (i + 0.5) / bars;
            const p = peaks[Math.min(peaks.length - 1, Math.floor(u * peaks.length))] || 0;
            const h = Math.max(2, p * (height - 6));
            g.fillStyle = u >= a && u <= b ? '#1f7a99' : '#d0d5dd';
            g.fillRect(i * 3, (height - h) / 2, 2, h);
        }
    }, [peaks, width, height, a, b]);
    return <canvas ref={ref} aria-hidden="true" style={{ width, height, display: 'block' }} />;
}

export default function SongPart({ sound, reelSec, onStart }) {
    const { music } = sound;
    const len = partLength(sound, reelSec);
    const start = Math.max(0, Math.min(music.dur - len, sound.start));
    const box = useRef(null);
    const [w, setW] = useState(0);
    const drag = useRef(null);
    useLayoutEffect(() => {
        const el = box.current;
        if (!el) return undefined;
        const ro = new ResizeObserver(() => setW(el.clientWidth));
        ro.observe(el);
        setW(el.clientWidth);
        return () => ro.disconnect();
    }, []);

    const at = (clientX) => {
        const r = box.current.getBoundingClientRect();
        return ((clientX - r.left) / r.width) * music.dur;
    };
    const place = (t, off) => onStart(Math.max(0, Math.min(music.dur - len, t - off)));
    const onDown = (e) => {
        e.currentTarget.setPointerCapture?.(e.pointerId);
        const t = at(e.clientX);
        drag.current = t >= start && t <= start + len ? t - start : len / 2;
        place(t, drag.current);
    };
    const onMove = (e) => { if (drag.current != null) place(at(e.clientX), drag.current); };
    const onUp = () => { drag.current = null; };
    const onKey = (e) => {
        if (e.key === 'ArrowLeft') { e.preventDefault(); onStart(Math.max(0, start - 1)); }
        if (e.key === 'ArrowRight') { e.preventDefault(); onStart(Math.min(music.dur - len, start + 1)); }
    };

    return (
        <div className="flex flex-col gap-2">
            <div
                ref={box}
                role="slider"
                tabIndex={0}
                aria-label="Part of the song the reel plays"
                aria-valuemin={0}
                aria-valuemax={Math.round(music.dur - len)}
                aria-valuenow={Math.round(start)}
                aria-valuetext={`${fmtTime(start)} to ${fmtTime(start + len)}`}
                onPointerDown={onDown}
                onPointerMove={onMove}
                onPointerUp={onUp}
                onPointerCancel={onUp}
                onKeyDown={onKey}
                className="relative h-14 cursor-ew-resize touch-none rounded-xl bg-[#f6fafb] focus:outline-none focus-visible:ring-4 focus-visible:ring-sea-soft"
            >
                {w > 0 && <Wave peaks={music.peaks} width={w} height={56} a={start / music.dur} b={(start + len) / music.dur} />}
                <span className="pointer-events-none absolute -top-[3px] -bottom-[3px] rounded-lg border-2 border-ink bg-[rgba(31,122,153,0.08)]" style={{ left: (start / music.dur) * w, width: Math.max(6, (len / music.dur) * w) }} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-ink-3"><b className="text-ink">Plays {fmtTime(start)} – {fmtTime(start + len)}</b> of {fmtTime(music.dur)}</span>
                <button type="button" onClick={() => onStart(bestStart(music.peaks, music.dur, len))} className="flex min-h-[30px] items-center gap-1.5 rounded-full bg-sea-soft px-3 text-xs font-bold text-sea-deep">
                    <Sparkles size={14} aria-hidden="true" /> Best part
                </button>
            </div>
            <p className="m-0 text-xs text-muted">Drag the box to choose the part of the song. It is as long as your reel.</p>
        </div>
    );
}
