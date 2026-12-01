// What you can do with one photo or clip: move it to another stop, show it on the
// way, make it the cover, or delete it. A menu under the photo on wide screens,
// a sheet from the bottom on phones. Also the picker for swapping a stop's four.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeftRight, Check, Image as ImageIcon, Play, Route, Scissors, Trash2, X } from 'lucide-react';

const useWide = () => {
    const [wide, setWide] = useState(() => window.matchMedia('(min-width: 768px)').matches);
    useEffect(() => {
        const mq = window.matchMedia('(min-width: 768px)');
        const on = () => setWide(mq.matches);
        mq.addEventListener('change', on);
        return () => mq.removeEventListener('change', on);
    }, []);
    return wide;
};

function useEscape(onClose) {
    useEffect(() => {
        const key = (e) => { if (e.key === 'Escape') onClose(); };
        document.addEventListener('keydown', key);
        return () => document.removeEventListener('keydown', key);
    }, [onClose]);
}

const fmtLen = (frames) => {
    const s = Math.max(1, Math.round(frames / 30));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export const VideoBadge = ({ frames, small }) => (
    <span className={`absolute bottom-1 left-1 flex items-center gap-0.5 rounded-md bg-ink/75 font-semibold text-white ${small ? 'px-1 py-px text-[9px]' : 'px-1.5 py-0.5 text-[11px]'}`}>
        <Play size={small ? 8 : 9} fill="currentColor" aria-hidden="true" />{fmtLen(frames)}
    </span>
);

const Row = ({ icon: Icon, children, danger, onClick, tint }) => (
    <button
        type="button"
        role="menuitem"
        onClick={onClick}
        className={`flex min-h-[44px] w-full items-center gap-3 rounded-lg px-2 text-left text-[15px] font-semibold hover:bg-[#f6fafb] ${danger ? 'text-danger' : 'text-ink'}`}
    >
        <Icon size={20} className={danger ? '' : tint || 'text-ink-2'} aria-hidden="true" />
        <span className="min-w-0 flex-1">{children}</span>
    </button>
);

export function MediaMenu({ item, anchor, heading, targets, onMove, wayTo, onWay, onCover, onSection, onDelete, onClose }) {
    const wide = useWide();
    const box = useRef(null);
    useEscape(onClose);
    useLayoutEffect(() => {
        if (!wide || !anchor || !box.current) return;
        const h = box.current.offsetHeight;
        const left = Math.max(8, Math.min(window.innerWidth - 268, anchor.left - 40));
        const below = anchor.bottom + 10;
        const top = below + h > window.innerHeight - 8 ? Math.max(8, anchor.top - h - 10) : below;
        // Place the menu under the photo (or above it near the bottom of the window)
        box.current.style.left = `${left}px`;
        box.current.style.top = `${top}px`;
    }, [wide, anchor]);
    useEffect(() => { box.current?.querySelector('button')?.focus(); }, []);

    const body = (
        <>
            {!wide && (
                <div className="flex items-center gap-3">
                    <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-line">
                        <img src={item.thumb} alt="" className="h-full w-full object-cover" />
                        {item.kind === 'video' && <VideoBadge frames={item.frames} small />}
                    </span>
                    <div className="flex min-w-0 flex-1 flex-col"><span className="truncate text-[17px] font-extrabold">{heading}</span>{item.time && <span className="text-[13px] text-muted">{new Date(item.time).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</span>}</div>
                    <button type="button" onClick={onClose} aria-label="Close" className="flex h-11 w-11 items-center justify-center rounded-full bg-[#f2f4f7] text-ink-2"><X size={18} /></button>
                </div>
            )}
            {targets.length > 0 && (
                <>
                    <span className="px-2 pb-1 pt-1.5 text-[11px] font-bold tracking-[0.08em] text-muted">MOVE TO</span>
                    <div className={wide ? 'flex flex-col' : 'grid grid-cols-3 gap-2'}>
                        {targets.map((t) => (wide ? (
                            <button key={t.id} type="button" role="menuitem" onClick={() => onMove(t.id)} className="flex min-h-[40px] items-center gap-2.5 rounded-lg px-2 text-left text-sm font-semibold hover:bg-[#f6fafb]">
                                <span className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-ink text-[11px] font-extrabold text-white">{t.n}</span>
                                <span className="min-w-0 flex-1 truncate">{t.name}</span>
                                {t.full && <span className="text-xs text-muted">swap</span>}
                            </button>
                        ) : (
                            <button key={t.id} type="button" onClick={() => onMove(t.id)} className="flex flex-col gap-1.5 overflow-hidden rounded-[14px] border-[1.5px] border-line bg-white pb-2 text-left">
                                <span className="relative block h-12 bg-sea-soft">
                                    {t.cover && <img src={t.cover} alt="" className="h-full w-full object-cover" />}
                                    <span className="absolute left-1.5 top-1.5 flex h-[22px] w-[22px] items-center justify-center rounded-full bg-white text-[11px] font-extrabold">{t.n}</span>
                                </span>
                                <span className="line-clamp-2 px-2 text-[13px] font-bold leading-tight">{t.name}</span>
                                <span className="px-2 text-[11px] text-muted">{t.full ? '4/4 · swap' : `${t.count}/4`}</span>
                            </button>
                        )))}
                    </div>
                </>
            )}
            <div className={`flex flex-col ${targets.length ? 'mt-1 border-t border-[#f2f4f7] pt-1' : ''}`}>
                {wayTo && <Row icon={Route} tint="text-sea" onClick={onWay}>Show it on the way to {wayTo}</Row>}
                {onCover && <Row icon={ImageIcon} onClick={onCover}>Use as cover</Row>}
                {onSection && <Row icon={Scissors} onClick={onSection}>Choose the 5 seconds</Row>}
                <Row icon={Trash2} danger onClick={onDelete}>Delete {item.kind === 'video' ? 'clip' : 'photo'}</Row>
            </div>
        </>
    );

    if (wide) {
        return (
            <div className="fixed inset-0 z-[2000]" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
                <div
                    ref={box}
                    role="menu"
                    aria-label={heading}
                    className="fixed flex w-64 flex-col gap-0.5 rounded-[14px] border border-line bg-white p-2 shadow-[0_18px_40px_rgba(16,24,40,0.2)]"
                    style={{ left: -9999, top: 0 }}
                >
                    {body}
                </div>
            </div>
        );
    }
    return (
        <div className="fixed inset-0 z-[2000] bg-ink/50" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
            <div ref={box} role="dialog" aria-label={heading} className="absolute inset-x-0 bottom-0 flex max-h-[85vh] flex-col gap-3 overflow-y-auto rounded-t-[22px] bg-white px-4 pb-7 pt-2 shadow-[0_-10px_30px_rgba(16,24,40,0.2)]">
                <span aria-hidden="true" className="mx-auto h-[5px] w-10 rounded-full bg-line-2" />
                {body}
            </div>
        </div>
    );
}

// Choose which four of a stop's photos and clips the reel uses.
export function SwapDialog({ stop, onSave, onClose }) {
    const all = [...stop.media, ...stop.spare];
    const [picked, setPicked] = useState(() => stop.media.map((m) => m.id));
    useEscape(onClose);
    const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= 4 ? p : [...p, id]));
    return (
        <div className="fixed inset-0 z-[2000] flex items-end justify-center bg-ink/50 md:items-center" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
            <div role="dialog" aria-label={`Choose photos and clips for ${stop.name}`} className="flex max-h-[85vh] w-full max-w-lg flex-col gap-4 overflow-hidden rounded-t-[22px] bg-white p-5 md:rounded-[22px]">
                <div className="flex items-start gap-3">
                    <div className="flex-1">
                        <h2 className="m-0 text-lg font-extrabold">Choose four for {stop.name}</h2>
                        <p className="m-0 text-sm text-muted">{picked.length} of 4 picked from {all.length}. They play in the order shown.</p>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Close" className="flex h-11 w-11 items-center justify-center rounded-full bg-[#f2f4f7] text-ink-2"><X size={18} /></button>
                </div>
                <div className="grid grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4">
                    {all.map((m) => {
                        const k = picked.indexOf(m.id);
                        return (
                            <button key={m.id} type="button" aria-pressed={k >= 0} onClick={() => toggle(m.id)} className={`relative aspect-square overflow-hidden rounded-[10px] ${k >= 0 ? 'outline outline-[3px] outline-offset-2 outline-sea' : 'opacity-80'}`}>
                                <img src={m.thumb} alt="" className="h-full w-full object-cover" />
                                {m.kind === 'video' && <VideoBadge frames={m.frames} />}
                                {k >= 0 && <span className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-sea text-xs font-bold text-white">{k + 1}</span>}
                            </button>
                        );
                    })}
                </div>
                <button
                    type="button"
                    onClick={() => onSave(picked)}
                    disabled={!picked.length}
                    className="flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-sea font-bold text-white disabled:opacity-40"
                >
                    <Check size={18} aria-hidden="true" /> Use these {picked.length}
                </button>
            </div>
        </div>
    );
}

export const SwapIcon = ArrowLeftRight;
