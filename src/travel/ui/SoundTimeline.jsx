// The sound timeline on the Design page: the reel's scenes, the music pieces and the
// voice-over takes on one time scale, with a playhead tied to the preview.
// Split cuts the piece under the playhead; Delete removes the selected piece and
// closes the gap; pieces and takes can be dragged to another time.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Music, Pause, Play, Scissors, Sparkles, Trash2, Undo2 } from 'lucide-react';
import { MODES } from '../geo';
import { bestStart, deleteSection, deleteTake, fmtTime, moveSection, moveTake, shiftSong, songSpan, splitAt } from '../soundModel';

// Peaks drawn as bars into a canvas
function Wave({ peaks, total, from, len, width, height, color, keepA = -Infinity, keepB = Infinity }) {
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
            const t = from + ((i + 0.5) / bars) * len;
            const p = peaks[Math.min(peaks.length - 1, Math.floor((t / total) * peaks.length))] || 0;
            const h = Math.max(2, p * (height - 6));
            g.fillStyle = t < keepA || t > keepB ? '#d0d5dd' : color;
            g.fillRect(i * 3, (height - h) / 2, 2, h);
        }
    }, [peaks, total, from, len, width, height, color, keepA, keepB]);
    return <canvas ref={ref} aria-hidden="true" style={{ width, height, display: 'block' }} />;
}

const useWidth = () => {
    const ref = useRef(null);
    const [w, setW] = useState(0);
    useLayoutEffect(() => {
        const el = ref.current;
        if (!el) return undefined;
        const ro = new ResizeObserver(() => setW(el.clientWidth));
        ro.observe(el);
        setW(el.clientWidth);
        return () => ro.disconnect();
    }, []);
    return [ref, w];
};

const Tool = ({ icon: Icon, label, onClick, disabled, iconOnly }) => (
    <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={iconOnly ? label : undefined}
        title={label}
        className={`flex min-h-[36px] items-center gap-1.5 rounded-[9px] border px-3 text-[13px] font-bold ${disabled ? 'border-line bg-[#f9fafb] text-[#98a2b3]' : 'border-line-2 bg-white text-ink hover:bg-[#f6fafb]'}`}
    >
        <Icon size={16} aria-hidden="true" />{!iconOnly && label}
    </button>
);

export default function SoundTimeline({ sound, commit, update, reelSec, segments, stops, fps, frame, playing, onSeek, onToggle, onAddMusic, compact }) {
    const [trackRef, W] = useWidth();
    const [picked, setSel] = useState(null); // { kind: 'section' | 'take', id }
    // A selection that no longer exists (deleted, or undone) counts as none
    const sel = picked && (picked.kind === 'section' ? sound.sections : sound.takes).some((x) => x.id === picked.id) ? picked : null;
    const drag = useRef(null);
    const pps = W > 0 ? W / reelSec : 0;
    const t = frame / fps;
    const LBL = compact ? 0 : 92;


    const xToT = (e, el) => {
        const r = el.getBoundingClientRect();
        return Math.max(0, Math.min(reelSec, ((e.clientX - r.left) / r.width) * reelSec));
    };

    const startDrag = (e, kind, item) => {
        e.stopPropagation();
        e.currentTarget.setPointerCapture?.(e.pointerId);
        drag.current = { kind, id: item.id, x: e.clientX, at: item.at, moved: false, before: sound };
        setSel({ kind, id: item.id });
    };
    const onDragMove = (e) => {
        const d = drag.current;
        if (!d || !pps) return;
        const dx = e.clientX - d.x;
        if (Math.abs(dx) > 3) d.moved = true;
        if (!d.moved) return;
        const at = d.at + dx / pps;
        update((s) => (d.kind === 'section' ? moveSection(s, d.id, at, reelSec) : moveTake(s, d.id, at, reelSec)));
    };
    const endDrag = () => {
        const d = drag.current;
        drag.current = null;
        if (d?.moved) commit(null, d.before); // record the move for Undo
    };

    // The song strip: drag to choose which part of the song plays
    const songDrag = useRef(null);
    const songDown = (e) => {
        if (!sound.music) return;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        const r = e.currentTarget.getBoundingClientRect();
        const songT = ((e.clientX - r.left) / r.width) * sound.music.dur;
        const [a, b] = songSpan(sound);
        songDrag.current = { before: sound };
        update((s) => shiftSong(s, songT - (a + b) / 2));
    };
    const songMove = (e) => {
        if (!songDrag.current || !sound.music) return;
        const r = e.currentTarget.getBoundingClientRect();
        const songT = ((e.clientX - r.left) / r.width) * sound.music.dur;
        const [a, b] = songSpan(sound);
        update((s) => shiftSong(s, songT - (a + b) / 2));
    };
    const songUp = () => {
        if (songDrag.current) commit(null, songDrag.current.before);
        songDrag.current = null;
    };

    const canSplit = sound.sections.some((s) => t > s.at + 0.3 && t < s.at + s.len - 0.3);
    const doDelete = () => {
        if (!sel) return;
        commit(sel.kind === 'section' ? deleteSection(sound, sel.id) : deleteTake(sound, sel.id));
        setSel(null);
    };
    const best = () => {
        const [a, b] = songSpan(sound);
        commit(shiftSong(sound, bestStart(sound.music.peaks, sound.music.dur, b - a) - a));
    };

    const [spanA, spanB] = songSpan(sound);
    const selected = (kind, id) => sel?.kind === kind && sel.id === id;
    const label = (text) => (compact
        ? <span className="mt-1 text-[10px] font-extrabold tracking-[0.06em] text-muted">{text.toUpperCase()}</span>
        : null);
    const rowLabel = (text) => (!compact && <span className="shrink-0 text-xs font-bold text-ink-3" style={{ width: LBL }}>{text}</span>);
    const ticks = [];
    const every = reelSec > 90 ? 15 : reelSec > 40 ? 10 : 5;
    for (let s = 0; s <= reelSec; s += every) ticks.push(s);

    return (
        <div className="flex w-full flex-col gap-2.5 rounded-2xl border border-line bg-white p-3.5 shadow-[0_10px_24px_rgba(16,24,40,0.06)] sm:p-4">
            <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={onToggle} aria-label={playing ? 'Pause' : 'Play'} className="flex h-9 w-9 items-center justify-center rounded-full bg-ink text-white">
                    {playing ? <Pause size={15} fill="currentColor" aria-hidden="true" /> : <Play size={15} fill="currentColor" aria-hidden="true" />}
                </button>
                <span className="mr-auto text-[13px] font-bold tabular-nums">{fmtTime(t)} / {fmtTime(reelSec)}</span>
                <Tool icon={Scissors} label="Split" onClick={() => commit(splitAt(sound, t))} disabled={!canSplit} />
                <Tool icon={Trash2} label="Delete" onClick={doDelete} disabled={!sel} />
                <Tool icon={Undo2} label="Undo" iconOnly onClick={() => commit('undo')} disabled={!commit.canUndo} />
            </div>

            <div className="relative flex flex-col gap-1.5">
                {/* time ruler: click to move the playhead */}
                <div className="flex items-center">
                    {rowLabel('')}
                    <div ref={trackRef} className="relative h-4 flex-1 cursor-pointer" onClick={(e) => onSeek(xToT(e, e.currentTarget))}>
                        {ticks.map((s) => (
                            <span key={s} className="absolute top-0 bottom-0 border-l border-line-2 pl-1 text-[10px] font-semibold text-muted" style={{ left: s * pps }}>{fmtTime(s)}</span>
                        ))}
                    </div>
                </div>

                {label('Reel')}
                <div className="flex items-center">
                    {rowLabel('Reel')}
                    <div className="relative h-[34px] flex-1">
                        {segments.map((sg, i) => {
                            const a = sg.start / fps, len = sg.dur / fps;
                            const cover = sg.type === 'stop' ? stops[sg.index]?.media?.[0]?.thumb : null;
                            const bg = sg.type === 'leg' ? MODES[sg.mode].color : '#101828';
                            const text = sg.type === 'intro' ? 'Intro' : sg.type === 'outro' ? 'End' : sg.type === 'leg' ? MODES[sg.mode].label : stops[sg.index]?.name;
                            return (
                                <span key={i} className="absolute top-0 bottom-0 flex items-end overflow-hidden rounded-md" style={{ left: a * pps, width: Math.max(2, len * pps - 2), background: bg }}>
                                    {cover && <img src={cover} alt="" className="absolute inset-0 h-full w-full object-cover" />}
                                    <span className="relative truncate px-1.5 pb-0.5 text-[10px] font-extrabold text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.6)]">{text}</span>
                                </span>
                            );
                        })}
                    </div>
                </div>

                {label('Music')}
                <div className="flex items-center">
                    {rowLabel('Music')}
                    <div className="relative h-[52px] flex-1 rounded-[10px] bg-[#f6fafb]" onPointerMove={onDragMove} onPointerUp={endDrag} onPointerCancel={endDrag} onClick={() => setSel(null)}>
                        {!sound.music ? (
                            <button type="button" onClick={onAddMusic} className="absolute inset-0 flex items-center justify-center gap-2 rounded-[10px] border-[1.5px] border-dashed border-[#b2ccd6] text-[13px] font-bold text-sea-deep">
                                <Music size={18} aria-hidden="true" /> Add a song (MP3, M4A or WAV)
                            </button>
                        ) : sound.sections.map((s) => (
                            <div
                                key={s.id}
                                role="button"
                                tabIndex={0}
                                aria-label={`Music piece at ${fmtTime(s.at)}, ${s.len.toFixed(1)} seconds. Drag to move.`}
                                aria-pressed={selected('section', s.id)}
                                onPointerDown={(e) => startDrag(e, 'section', s)}
                                onClick={(e) => e.stopPropagation()}
                                onKeyDown={(e) => { if (e.key === 'Delete' || e.key === 'Backspace') { setSel({ kind: 'section', id: s.id }); commit(deleteSection(sound, s.id)); } }}
                                className={`absolute top-0 bottom-0 cursor-grab touch-none overflow-hidden rounded-lg bg-[#e6f4f8] active:cursor-grabbing ${selected('section', s.id) ? 'outline outline-2 outline-offset-1 outline-ink' : ''}`}
                                style={{ left: s.at * pps, width: Math.max(4, s.len * pps - 2) }}
                            >
                                <Wave peaks={sound.music.peaks} total={sound.music.dur} from={s.src} len={s.len} width={Math.max(4, s.len * pps - 2)} height={52} color="#1f7a99" />
                            </div>
                        ))}
                    </div>
                </div>

                {label('Voice-over')}
                <div className="flex items-center">
                    {rowLabel('Voice-over')}
                    <div className="relative h-[34px] flex-1 rounded-[10px] bg-warn-soft" onPointerMove={onDragMove} onPointerUp={endDrag} onPointerCancel={endDrag}>
                        {!sound.takes.length && <span className="absolute inset-0 flex items-center pl-2.5 text-xs font-semibold text-[#b54708]">Record or add a voice-over at the playhead</span>}
                        {sound.takes.map((tk) => (
                            <div
                                key={tk.id}
                                role="button"
                                tabIndex={0}
                                aria-label={`${tk.name} at ${fmtTime(tk.at)}. Drag to move.`}
                                aria-pressed={selected('take', tk.id)}
                                onPointerDown={(e) => startDrag(e, 'take', tk)}
                                onKeyDown={(e) => { if (e.key === 'Delete' || e.key === 'Backspace') commit(deleteTake(sound, tk.id)); }}
                                className={`absolute top-1 bottom-1 cursor-grab touch-none overflow-hidden rounded-[7px] bg-warn ${selected('take', tk.id) ? 'outline outline-2 outline-offset-1 outline-ink' : ''}`}
                                style={{ left: tk.at * pps, width: Math.max(6, tk.dur * pps - 2) }}
                            >
                                <div className="absolute inset-0 opacity-50"><Wave peaks={tk.peaks} total={tk.dur} from={0} len={tk.dur} width={Math.max(6, tk.dur * pps - 2)} height={26} color="#ffffff" /></div>
                                <span className="relative block truncate px-1.5 text-[10.5px] font-extrabold leading-[26px] text-white">{tk.name}</span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* playhead */}
                {pps > 0 && (
                    <span aria-hidden="true" className="pointer-events-none absolute top-0 bottom-0 w-0.5 -translate-x-1/2 bg-danger" style={{ left: LBL + t * pps }}>
                        <span className="absolute -left-1 -top-1 h-2.5 w-2.5 rounded-full bg-danger" />
                    </span>
                )}
            </div>

            <span className="text-xs text-muted">
                {sel ? 'Selected. Delete removes it and closes the gap, or drag it to another time.' : sound.sections.length > 1 ? 'Tap a piece to select it. Drag pieces to move them.' : 'Move the playhead and Split to cut the music. Tap a piece to select it.'}
            </span>

            {sound.music && (
                <div className="flex flex-col gap-1.5 border-t border-[#f2f4f7] pt-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs text-ink-3"><b className="text-ink">Plays {fmtTime(spanA)} – {fmtTime(spanB)}</b> of {fmtTime(sound.music.dur)}. Drag the box to choose the part of the song.</span>
                        <button type="button" onClick={best} className="flex min-h-[30px] items-center gap-1.5 rounded-full bg-sea-soft px-3 text-xs font-bold text-sea-deep">
                            <Sparkles size={14} aria-hidden="true" /> Best part
                        </button>
                    </div>
                    {label('Whole song')}
                    <div className="flex items-center">
                        {rowLabel('Song part')}
                        <div className="relative h-[30px] flex-1 cursor-ew-resize touch-none" onPointerDown={songDown} onPointerMove={songMove} onPointerUp={songUp} onPointerCancel={songUp}>
                            <SongStrip music={sound.music} a={spanA} b={spanB} />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

function SongStrip({ music, a, b }) {
    const [ref, w] = useWidth();
    return (
        <div ref={ref} className="absolute inset-0">
            {w > 0 && <Wave peaks={music.peaks} total={music.dur} from={0} len={music.dur} width={w} height={30} color="#1f7a99" keepA={a} keepB={b} />}
            <span className="pointer-events-none absolute -top-[3px] -bottom-[3px] rounded-md border-2 border-ink bg-[rgba(31,122,153,0.08)]" style={{ left: (a / music.dur) * w, width: Math.max(4, ((b - a) / music.dur) * w) }} />
        </div>
    );
}
