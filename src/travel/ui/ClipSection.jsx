// Choose the 5 seconds of a clip the reel plays: a filmstrip of the whole clip with a
// box to drag along it, and the chosen part playing on a loop above.
import { useEffect, useRef, useState } from 'react';
import { Check, Loader2, Scissors } from 'lucide-react';
import { CLIP_SECONDS, stillsAt } from '../media';

const fmt = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
const STILLS = 10;

export default function ClipSection({ item, more, onSave }) {
    const len = Math.min(item.dur, CLIP_SECONDS);
    const [start, setStart] = useState(item.trimStart || 0);
    const [stills, setStills] = useState([]);
    const [saving, setSaving] = useState(false);
    const video = useRef(null);
    const strip = useRef(null);
    const drag = useRef(null);
    const startRef = useRef(start);
    useEffect(() => { startRef.current = start; }, [start]);

    // A filmstrip of the whole clip
    useEffect(() => {
        let alive = true;
        const times = Array.from({ length: STILLS }, (_, i) => ((i + 0.5) / STILLS) * item.dur);
        stillsAt(item.url, times, 240).then((urls) => {
            if (alive) setStills(urls); else urls.forEach((u) => u && URL.revokeObjectURL(u));
        });
        return () => { alive = false; };
    }, [item.url, item.dur]);
    useEffect(() => () => stills.forEach((u) => u && URL.revokeObjectURL(u)), [stills]);

    // Play the chosen part on a loop
    useEffect(() => {
        const v = video.current;
        if (!v) return undefined;
        v.currentTime = start;
        v.play().catch(() => {});
        const tick = () => { if (v.currentTime >= startRef.current + len || v.currentTime < startRef.current - 0.2) v.currentTime = startRef.current; };
        v.addEventListener('timeupdate', tick);
        return () => v.removeEventListener('timeupdate', tick);
    }, [start, len]);

    const toStart = (clientX, grabOffset) => {
        const r = strip.current.getBoundingClientRect();
        const t = ((clientX - r.left) / r.width) * item.dur - grabOffset;
        return Math.max(0, Math.min(item.dur - len, t));
    };
    const onDown = (e) => {
        e.currentTarget.setPointerCapture?.(e.pointerId);
        const r = strip.current.getBoundingClientRect();
        const t = ((e.clientX - r.left) / r.width) * item.dur;
        // Grabbing the box keeps its offset; tapping elsewhere centres the box there
        const inside = t >= start && t <= start + len;
        drag.current = inside ? t - start : len / 2;
        setStart(toStart(e.clientX, drag.current));
    };
    const onMove = (e) => { if (drag.current != null) setStart(toStart(e.clientX, drag.current)); };
    const onUp = () => { drag.current = null; };
    const onKey = (e) => {
        if (e.key === 'ArrowLeft') { e.preventDefault(); setStart((s) => Math.max(0, s - 0.5)); }
        if (e.key === 'ArrowRight') { e.preventDefault(); setStart((s) => Math.min(item.dur - len, s + 0.5)); }
    };

    const save = async () => {
        setSaving(true);
        await onSave(start);
        setSaving(false);
    };

    return (
        <div className="fixed inset-0 z-[2100] flex items-end justify-center bg-ink/60 md:items-center">
            <div role="dialog" aria-modal="true" aria-label="Choose 5 seconds of this video" className="flex max-h-[95vh] w-full max-w-xl flex-col gap-4 overflow-y-auto rounded-t-[22px] bg-white p-5 md:rounded-[22px]">
                <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sea-soft text-sea"><Scissors size={20} aria-hidden="true" /></span>
                    <div className="flex-1">
                        <h2 className="m-0 text-lg font-extrabold">Choose 5 seconds of this video</h2>
                        <p className="m-0 text-sm text-muted">The reel plays up to 5 seconds of each video.{more ? ` ${more} more ${more === 1 ? 'video' : 'videos'} after this one.` : ''}</p>
                    </div>
                </div>
                <div className="flex justify-center overflow-hidden rounded-2xl bg-ink">
                    <video ref={video} src={item.url} muted playsInline className="max-h-[42vh] w-full object-contain" />
                </div>
                <div className="flex flex-col gap-2">
                    <div
                        ref={strip}
                        role="slider"
                        tabIndex={0}
                        aria-label="Part of the video to use"
                        aria-valuemin={0}
                        aria-valuemax={Math.round(item.dur - len)}
                        aria-valuenow={Math.round(start * 10) / 10}
                        aria-valuetext={`${fmt(start)} to ${fmt(start + len)}`}
                        onPointerDown={onDown}
                        onPointerMove={onMove}
                        onPointerUp={onUp}
                        onPointerCancel={onUp}
                        onKeyDown={onKey}
                        className="relative h-16 cursor-pointer touch-none overflow-hidden rounded-xl bg-line focus:outline-none focus-visible:ring-4 focus-visible:ring-sea-soft"
                    >
                        <div className="absolute inset-0 flex">
                            {Array.from({ length: STILLS }, (_, i) => (
                                <span key={i} className="h-full flex-1 bg-[#d0d5dd]">
                                    {stills[i] && <img src={stills[i]} alt="" className="h-full w-full object-cover" />}
                                </span>
                            ))}
                        </div>
                        {/* dim the parts left out */}
                        <span className="pointer-events-none absolute inset-y-0 left-0 bg-ink/55" style={{ width: `${(start / item.dur) * 100}%` }} />
                        <span className="pointer-events-none absolute inset-y-0 right-0 bg-ink/55" style={{ width: `${((item.dur - start - len) / item.dur) * 100}%` }} />
                        <span className="pointer-events-none absolute inset-y-0 rounded-lg border-[3px] border-[#f0c34e] shadow-[0_0_0_1px_rgba(0,0,0,0.3)]" style={{ left: `${(start / item.dur) * 100}%`, width: `${(len / item.dur) * 100}%` }} />
                        {!stills.length && <span className="absolute inset-0 flex items-center justify-center"><Loader2 size={18} className="animate-spin text-ink-3" aria-hidden="true" /></span>}
                    </div>
                    <div className="flex justify-between text-xs font-semibold text-muted">
                        <span>0:00.0</span>
                        <span className="font-bold text-ink">Plays {fmt(start)} – {fmt(start + len)}</span>
                        <span>{fmt(item.dur)}</span>
                    </div>
                    <p className="m-0 text-xs text-muted">Drag the yellow box along the video, or tap where the part should be.</p>
                </div>
                <button type="button" onClick={save} disabled={saving} className="flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-sea font-bold text-white disabled:opacity-60">
                    {saving ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <Check size={18} aria-hidden="true" />} Use these 5 seconds
                </button>
            </div>
        </div>
    );
}
