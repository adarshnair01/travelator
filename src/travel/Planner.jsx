// The trip planner: used to review a trip built from photos, and to plan one
// place by place. Stops on the left (below the map on phones), the map beside.
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { MapContainer, TileLayer, Marker, Polyline, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ArrowDown, ArrowRight, ArrowUp, ChevronDown, Loader2, MapPin, MoreHorizontal, Plus, Trash2, Upload, X, Images } from 'lucide-react';
import { searchPlaces, reverseLookup } from './geocode';
import { routeKey } from './routes';
import { MODES, TIMING, REEL, buildTimeline, distanceKm, curvePoints, legSeed } from './geo';
import { reelItem } from './media';
import { MAX_STOPS, MAX_MEDIA } from './useTrip';
import Logo from './ui/Logo';
import Stepper from './ui/Stepper';
import PlaceSearch from './ui/PlaceSearch';
import VehicleIcon from './ui/VehicleIcon';
import { MediaMenu, SwapDialog, SwapIcon, VideoBadge } from './ui/MediaMenu';
import ClipSection from './ui/ClipSection';

const ITEM_TYPE = 'application/x-travelator-item';
const fmtKm = (km) => `${Math.round(km).toLocaleString('en-IN')} km`;
const MODE_ORDER = ['flight', 'train', 'car', 'bike', 'bus', 'ferry'];
const TINT = { flight: '#fff8e1', train: '#eaf6ff', car: '#fff1f3', bike: '#fff3e8', bus: '#f4efff', ferry: '#e7faf6' };
const DARK = { flight: '#8a6100', train: '#1f6f9f', car: '#b42335', bike: '#b54708', bus: '#5b34b8', ferry: '#0e7a6e' };

// ---- Map -------------------------------------------------------------------

const markerIcon = (n, pending) => L.divIcon({
    className: '',
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    html: `<div style="width:30px;height:30px;border-radius:15px;background:${pending ? '#e6f4f8' : '#101828'};color:${pending ? '#1f7a99' : '#fff'};border:3px solid ${pending ? '#1f7a99' : '#fff'};display:flex;align-items:center;justify-content:center;font:700 13px 'DM Sans',system-ui;box-shadow:0 3px 10px rgba(16,24,40,.3)">${n}</div>`,
});

const ClickToAdd = ({ onPick, disabled }) => {
    useMapEvents({ click(e) { if (!disabled) onPick(e.latlng.lat, e.latlng.lng); } });
    return null;
};

const FitToStops = ({ stops }) => {
    const map = useMap();
    const sig = stops.map((s) => `${s.lat.toFixed(3)},${s.lng.toFixed(3)}`).join('|');
    useEffect(() => {
        if (stops.length > 1) map.flyToBounds(stops.map((s) => [s.lat, s.lng]), { padding: [50, 50], maxZoom: 10, duration: 0.8 });
        else if (stops.length === 1) map.flyTo([stops[0].lat, stops[0].lng], Math.max(map.getZoom(), 7), { duration: 0.8 });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [sig]);
    return null;
};

function TripMap({ stops, routes, onPick, disabled }) {
    return (
        <MapContainer center={[20, 78]} zoom={4} worldCopyJump className="h-full w-full" style={{ background: '#dbe7f3' }}>
            <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
                maxZoom={18}
            />
            <ClickToAdd onPick={onPick} disabled={disabled} />
            <FitToStops stops={stops} />
            {stops.slice(1).map((s, i) => {
                const prev = stops[i];
                const route = s.mode !== 'flight' && routes[routeKey(prev, s, s.mode)];
                const positions = (route || curvePoints([prev.lng, prev.lat], [s.lng, s.lat], s.mode, legSeed(prev, s), { samples: 80, upIsNegativeY: false }))
                    .map(([lng, lat]) => [lat, lng]);
                const color = MODES[s.mode]?.color || '#101828';
                return (
                    <Fragment key={s.id}>
                        <Polyline positions={positions} pathOptions={{ color, weight: s.mode === 'train' ? 6 : 5, opacity: 0.95 }} />
                        {s.mode === 'train' && <Polyline positions={positions} pathOptions={{ color: '#ffffff', weight: 2 }} />}
                        {s.mode === 'bus' && <Polyline positions={positions} pathOptions={{ color: '#ffffff', weight: 3, dashArray: '1 14', lineCap: 'round' }} />}
                        {s.mode === 'ferry' && <Polyline positions={positions} pathOptions={{ color: '#ffffff', weight: 2, dashArray: '10 10' }} />}
                        {s.mode === 'bike' && <Polyline positions={positions} pathOptions={{ color: '#ffffff', weight: 1.5, dashArray: '6 8' }} />}
                    </Fragment>
                );
            })}
            {stops.map((s, i) => (
                <Marker key={s.id} position={[s.lat, s.lng]} icon={markerIcon(i + 1)} title={s.name}>
                    <Tooltip permanent direction="right" offset={[16, 0]} className="stop-label">{s.name}</Tooltip>
                </Marker>
            ))}
        </MapContainer>
    );
}

// ---- Small pieces ----------------------------------------------------------------

function ModeTiles({ value, onChange, label }) {
    return (
        <div role="radiogroup" aria-label={label} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 md:grid md:grid-cols-6 md:overflow-visible">
            {MODE_ORDER.map((key) => {
                const on = value === key;
                return (
                    <button
                        key={key}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => onChange(key)}
                        className="flex h-20 w-[76px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-[14px] border text-xs transition-transform hover:-translate-y-0.5 md:h-auto md:w-auto md:py-2"
                        style={on ? { borderWidth: 2, borderColor: MODES[key].color, background: TINT[key], color: DARK[key], fontWeight: 800 } : { borderWidth: 1.5, borderColor: '#e4e7ec', background: '#fff', color: '#344054', fontWeight: 700 }}
                    >
                        <VehicleIcon mode={key} size={40} />
                        {MODES[key].label}
                    </button>
                );
            })}
        </div>
    );
}

// The chip between two stops: how you travelled, with a menu to change it.
function ModeChip({ mode, onChange, stopName }) {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);
    useEffect(() => {
        if (!open) return undefined;
        const away = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
        const key = (e) => { if (e.key === 'Escape') setOpen(false); };
        document.addEventListener('mousedown', away);
        document.addEventListener('keydown', key);
        return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', key); };
    }, [open]);
    return (
        <div ref={ref} className="relative">
            <button
                type="button"
                onClick={() => setOpen((o) => !o)}
                aria-expanded={open}
                aria-label={`How you travelled to ${stopName}: ${MODES[mode].label}. Change`}
                className="flex min-h-[36px] items-center gap-1.5 rounded-full py-0.5 pl-0.5 pr-3 text-[13px] font-bold text-white"
                style={{ background: MODES[mode].color }}
            >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white"><VehicleIcon mode={mode} size={28} /></span>
                {MODES[mode].label}
                <ChevronDown size={14} strokeWidth={2.8} aria-hidden="true" />
            </button>
            {open && (
                <div className="absolute left-0 top-full z-[1100] mt-2 w-[300px] rounded-[14px] border border-line bg-white p-2 shadow-[0_18px_40px_rgba(16,24,40,0.2)]">
                    <div className="grid grid-cols-3 gap-1.5">
                        {MODE_ORDER.map((k) => (
                            <button
                                key={k}
                                type="button"
                                onClick={() => { onChange(k); setOpen(false); }}
                                aria-pressed={k === mode}
                                className="flex flex-col items-center gap-0.5 rounded-xl border py-2 text-xs font-bold"
                                style={k === mode ? { borderColor: MODES[k].color, background: TINT[k], color: DARK[k] } : { borderColor: '#e4e7ec', color: '#344054' }}
                            >
                                <VehicleIcon mode={k} size={34} />
                                {MODES[k].label}
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

const CTA = ({ ready, busy, onClick, wide }) => (
    <button
        type="button"
        onClick={onClick}
        disabled={!ready}
        className={`group flex items-center justify-between gap-3 rounded-full bg-sea font-bold text-white shadow-cta disabled:cursor-not-allowed disabled:bg-line disabled:text-muted disabled:shadow-none ${wide ? 'w-full py-1.5 pl-5 pr-1.5 text-base' : 'py-1.5 pl-[18px] pr-1.5 text-[15px]'}`}
    >
        {busy ? 'Tracing routes…' : 'Design my reel'}
        <span className={`flex items-center justify-center rounded-full bg-white text-sea transition-transform group-enabled:group-hover:translate-x-0.5 ${wide ? 'h-10 w-10' : 'h-[34px] w-[34px]'} group-disabled:text-line-2`}>
            {busy ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <ArrowRight size={17} strokeWidth={2.6} aria-hidden="true" />}
        </span>
    </button>
);

// Accept dropped files (from the computer) or items dragged from another stop.
const dropProps = (onFiles, onItem) => ({
    onDragOver: (e) => { e.preventDefault(); e.currentTarget.dataset.over = '1'; },
    onDragLeave: (e) => { delete e.currentTarget.dataset.over; },
    onDrop: (e) => {
        e.preventDefault();
        delete e.currentTarget.dataset.over;
        const id = e.dataTransfer.getData(ITEM_TYPE);
        if (id) { onItem(id); return; }
        const files = [...e.dataTransfer.files].filter((f) => /^(image|video)\//.test(f.type) || /\.(heic|heif|mov|mp4|m4v)$/i.test(f.name));
        if (files.length) onFiles(files);
    },
});

function Thumb({ item, onOpen, label }) {
    return (
        <button
            type="button"
            draggable
            onDragStart={(e) => { e.dataTransfer.setData(ITEM_TYPE, item.id); e.dataTransfer.effectAllowed = 'move'; }}
            onClick={(e) => onOpen(item, e.currentTarget.getBoundingClientRect())}
            aria-label={label}
            className="relative aspect-square w-full overflow-hidden rounded-[10px] bg-line outline-offset-2 hover:opacity-90"
        >
            <img src={item.thumb} alt="" className="h-full w-full object-cover" draggable={false} />
            {item.kind === 'video' && <VideoBadge frames={item.frames} />}
        </button>
    );
}

function Cover({ stop, index, onRename }) {
    const cover = stop.media[0];
    return (
        <div className="relative h-[110px] overflow-hidden rounded-t-2xl bg-[#d7e6ef]">
            {cover ? (
                <img src={cover.thumb} alt="" className="absolute inset-0 h-full w-full object-cover" />
            ) : (
                <svg aria-hidden="true" className="absolute inset-0 h-full w-full" viewBox="0 0 400 110" preserveAspectRatio="xMidYMid slice">
                    <rect width="400" height="110" fill="#dbe9f1" />
                    <path d="M0 110 L0 70 L60 40 L110 66 L170 26 L240 70 L300 44 L400 80 L400 110 Z" fill="#c3d9e6" />
                    <path d="M0 110 L0 90 L90 70 L160 88 L250 64 L330 86 L400 76 L400 110 Z" fill="#aecbdc" />
                </svg>
            )}
            <div className="absolute inset-0" style={{ background: 'linear-gradient(to top, rgba(16,24,40,0.72), rgba(16,24,40,0) 65%)' }} />
            <span className="absolute left-3 top-3 flex h-[30px] w-[30px] items-center justify-center rounded-full bg-white text-sm font-extrabold">{index + 1}</span>
            <label className="sr-only" htmlFor={`name-${stop.id}`}>Name of stop {index + 1}</label>
            <input
                id={`name-${stop.id}`}
                value={stop.name}
                onChange={(e) => onRename(e.target.value)}
                className="absolute bottom-2 left-2.5 right-12 rounded-md bg-transparent px-1 text-[19px] font-extrabold text-white outline-none focus:bg-ink/40"
            />
        </div>
    );
}

function StopMenu({ index, total, onMove, onRemove, name }) {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);
    useEffect(() => {
        if (!open) return undefined;
        const away = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
        document.addEventListener('mousedown', away);
        return () => document.removeEventListener('mousedown', away);
    }, [open]);
    const item = 'flex min-h-[40px] w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-sm font-semibold hover:bg-[#f6fafb] disabled:opacity-40';
    return (
        <div ref={ref} className="absolute right-2.5 top-2.5 z-10">
            <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={`More options for ${name}`} className="flex h-[34px] w-[34px] items-center justify-center rounded-full bg-white/90 text-ink-2">
                <MoreHorizontal size={18} aria-hidden="true" />
            </button>
            {open && (
                <div role="menu" className="absolute right-0 top-full mt-1.5 w-48 rounded-xl border border-line bg-white p-1.5 shadow-[0_12px_28px_rgba(16,24,40,0.18)]">
                    <button type="button" role="menuitem" className={item} disabled={index === 0} onClick={() => { onMove(-1); setOpen(false); }}><ArrowUp size={16} aria-hidden="true" />Move up</button>
                    <button type="button" role="menuitem" className={item} disabled={index === total - 1} onClick={() => { onMove(1); setOpen(false); }}><ArrowDown size={16} aria-hidden="true" />Move down</button>
                    <button type="button" role="menuitem" className={`${item} text-danger`} onClick={() => { onRemove(); setOpen(false); }}><Trash2 size={16} aria-hidden="true" />Remove stop</button>
                </div>
            )}
        </div>
    );
}

function StopCard({ stop, index, total, trip, onOpenItem, onSwap, fromPhotos }) {
    const fileRef = useRef(null);
    const all = stop.media.length + stop.spare.length;
    const clips = [...stop.media, ...stop.spare].filter((m) => m.kind === 'video').length;
    const kinds = [all - clips ? `${all - clips} photo${all - clips === 1 ? '' : 's'}` : '', clips ? `${clips} clip${clips === 1 ? '' : 's'}` : ''].filter(Boolean).join(', ');
    const pick = () => fileRef.current?.click();
    const sub = stop.when ? new Date(stop.when).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) : null;
    return (
        <li
            className="relative rounded-2xl bg-white shadow-card data-[over]:outline data-[over]:outline-2 data-[over]:outline-sea"
            {...dropProps((files) => trip.addMedia(stop.id, files), (id) => trip.moveItem(id, stop.id))}
        >
            <Cover stop={stop} index={index} onRename={(name) => trip.updateStop(stop.id, { name })} />
            <StopMenu index={index} total={total} name={stop.name} onMove={(d) => trip.moveStop(index, d)} onRemove={() => trip.removeStop(stop.id)} />
            {(fromPhotos || all > MAX_MEDIA) && all > 0 && (
                <p className="m-0 px-3 pt-2.5 text-xs text-muted">{[sub, all > stop.media.length ? `${stop.media.length} picked from ${all}` : kinds].filter(Boolean).join(' · ')}</p>
            )}
            {stop.media.length ? (
                <div className="grid grid-cols-5 gap-2 p-3">
                    {stop.media.map((m, k) => <Thumb key={m.id} item={m} onOpen={(it, r) => onOpenItem(it, r, stop)} label={`${m.kind === 'video' ? 'Clip' : 'Photo'} ${k + 1} at ${stop.name}. Move, use as cover or delete`} />)}
                    {stop.media.length >= MAX_MEDIA && stop.spare.length > 0 ? (
                        <button type="button" onClick={() => onSwap(stop)} aria-label={`Change which photos and clips ${stop.name} uses`} className="flex aspect-square flex-col items-center justify-center gap-0.5 rounded-[10px] border-[1.5px] border-line bg-[#f9fafb] text-[11px] font-bold text-sea">
                            <SwapIcon size={18} aria-hidden="true" />4/4 · Swap
                        </button>
                    ) : stop.media.length < MAX_MEDIA ? (
                        <button type="button" onClick={pick} aria-label={`Add photos or videos to ${stop.name}, ${stop.media.length} of 4 used`} className="flex aspect-square flex-col items-center justify-center gap-0.5 rounded-[10px] border-[1.5px] border-dashed border-[#98a2b3] bg-[#f9fafb] text-[11px] font-bold text-ink-3 hover:border-sea hover:text-sea">
                            <Plus size={18} strokeWidth={2.4} aria-hidden="true" />{stop.media.length}/4
                        </button>
                    ) : null}
                </div>
            ) : (
                <div className="p-3">
                    <button
                        type="button"
                        onClick={pick}
                        className="relative flex w-full items-center gap-4 rounded-xl border-[1.5px] border-dashed border-[#c9b48a] bg-[#fffdf7] p-[18px] text-left shadow-[inset_0_0_0_6px_#fffdf7,inset_0_0_0_7px_#efe4cc] hover:border-sea"
                    >
                        <span aria-hidden="true" className="absolute right-3.5 top-3 flex h-12 w-10 rotate-6 items-center justify-center rounded border-2 border-dashed border-[#ef5b6f] bg-white"><MapPin size={22} className="text-[#ef5b6f]" /></span>
                        <span aria-hidden="true" className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full bg-sea-soft text-sea"><Upload size={24} /></span>
                        <span className="flex flex-col gap-0.5 pr-12">
                            <span className="text-base font-extrabold">Drop photos or clips</span>
                            <span className="text-[13px] text-muted">or <span className="font-bold text-sea">browse</span> · up to 4 for this stop</span>
                        </span>
                    </button>
                </div>
            )}
            <input
                ref={fileRef}
                type="file"
                accept="image/*,video/*"
                multiple
                hidden
                aria-label={`Photos and videos for ${stop.name}`}
                onChange={(e) => { const files = [...e.target.files]; e.target.value = ''; trip.addMedia(stop.id, files); }}
            />
        </li>
    );
}

function LegRow({ stop, prev, trip, onInsert, onOpenItem }) {
    const wayRef = useRef(null);
    return (
        <li className="ml-[26px] flex flex-wrap items-center gap-2.5 border-l-2 border-dashed border-line-2 py-2.5 pl-[22px]">
            <ModeChip mode={stop.mode || 'car'} stopName={stop.name} onChange={(mode) => trip.updateStop(stop.id, { mode })} />
            <span className="text-[13px] text-muted">{fmtKm(distanceKm(prev, stop))}</span>
            {stop.wayPhotos.map((m) => (
                <span key={m.id} className="w-8"><Thumb item={m} onOpen={(it, r) => onOpenItem(it, r, stop)} label={`Photo on the way to ${stop.name}. Move or delete`} /></span>
            ))}
            {stop.wayPhotos.length < TIMING.maxWayPhotos && (
                <button type="button" onClick={() => wayRef.current?.click()} className="min-h-[36px] px-1 text-[13px] font-semibold text-sea hover:underline">
                    + Photo on the way
                </button>
            )}
            <input
                ref={wayRef}
                type="file"
                accept="image/*"
                multiple
                hidden
                aria-label={`Photos taken on the way to ${stop.name}`}
                onChange={(e) => { const files = [...e.target.files]; e.target.value = ''; trip.addWayPhotos(stop.id, files); }}
            />
            <button
                type="button"
                onClick={onInsert}
                aria-label={`Add a place in between ${prev.name} and ${stop.name}`}
                className="ml-auto flex min-h-[36px] items-center gap-1.5 rounded-full border-[1.5px] border-dashed border-sea bg-white py-1 pl-1.5 pr-3 text-[13px] font-bold text-sea hover:bg-sea-soft"
            >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-sea text-white"><Plus size={12} strokeWidth={3} aria-hidden="true" /></span>
                <span className="hidden sm:inline">Add a place in between</span><span className="sm:hidden">Stop in between</span>
            </button>
        </li>
    );
}

// The reel this trip will make: a tiny phone with the route, and its numbers.
function ReelSummary({ stops, km, seconds }) {
    const pts = useMemo(() => {
        if (stops.length < 2) return [];
        const lngs = stops.map((s) => s.lng), lats = stops.map((s) => s.lat);
        const [x0, x1, y0, y1] = [Math.min(...lngs), Math.max(...lngs), Math.min(...lats), Math.max(...lats)];
        const span = Math.max(x1 - x0, (y1 - y0) / 1.8, 1e-6);
        return stops.map((s) => [25 + ((s.lng - (x0 + x1) / 2) / span) * 34, 52 - ((s.lat - (y0 + y1) / 2) / span) * 34]);
    }, [stops]);
    const all = stops.reduce((n, s) => n + s.media.length, 0);
    return (
        <section aria-label="Your reel" className="flex items-center gap-4 rounded-2xl bg-sea-soft px-4 py-3.5">
            <div aria-hidden="true" className="h-[104px] w-[58px] shrink-0 rounded-xl bg-ink p-1">
                <svg width="50" height="96" viewBox="0 0 50 96" className="block rounded-lg">
                    <rect width="50" height="96" fill="#dbe7f3" />
                    {pts.length > 1 && <path d={`M${pts.map((p) => p.join(' ')).join(' L')}`} fill="none" stroke="#ef5b6f" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />}
                    {pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3" fill="#101828" />)}
                    <rect x="4" y="6" width="22" height="3" rx="1.5" fill="#101828" opacity="0.5" />
                </svg>
            </div>
            <div className="flex min-w-0 flex-col gap-1">
                <span className="text-xs font-bold tracking-[0.08em] text-sea-deep">YOUR REEL</span>
                <span className="text-xl font-extrabold leading-tight">{stops.length} stops · {fmtKm(km)} · ~{seconds} s</span>
                <span className="text-sm text-ink-3">{all} photo{all === 1 ? '' : 's'} and clips, up to 4 per stop</span>
            </div>
        </section>
    );
}

function UnplacedTray({ items, onOpen, onDrop }) {
    if (!items.length) return null;
    return (
        <section aria-label="Photos without a location" className="flex flex-wrap items-center gap-3 rounded-2xl border-2 border-dashed border-[#f7b955] bg-warn-soft px-4 py-3">
            <div className="flex">
                {items.slice(0, 5).map((m, k) => (
                    <span key={m.id} className="-ml-2.5 w-12 first:ml-0" style={{ transform: `rotate(${[-8, 3, 10, -4, 6][k]}deg)` }}>
                        <Thumb item={m} onOpen={onOpen} label={`${m.kind === 'video' ? 'Clip' : 'Photo'} without a place. Choose a stop for it`} />
                    </span>
                ))}
            </div>
            <div className="flex min-w-[150px] flex-1 flex-col">
                <span className="text-[15px] font-bold">{items.length} {items.length === 1 ? 'file needs' : 'files need'} a place</span>
                <span className="text-[13px] text-ink-3">Drag onto a stop, or tap one to choose</span>
            </div>
            <button type="button" onClick={onDrop} className="min-h-[36px] rounded-lg border border-line bg-white px-3 text-[13px] font-semibold text-ink-2">Leave out</button>
        </section>
    );
}

function EmptyStart({ search, onPhotos }) {
    return (
        <div className="flex flex-col items-center gap-4 px-2 py-2 text-center md:gap-6 md:py-10">
            <svg aria-hidden="true" viewBox="0 0 260 190" className="h-[110px] w-[150px] md:h-[176px] md:w-[240px]">
                <ellipse cx="130" cy="150" rx="120" ry="34" fill="#e6f4f8" />
                <path d="M40 150 C 70 120, 110 160, 150 132 S 210 128, 226 146" fill="none" stroke="#1f7a99" strokeWidth="3" strokeDasharray="2 9" strokeLinecap="round" opacity="0.6" />
                <circle cx="40" cy="150" r="6" fill="#98a2b3" /><circle cx="226" cy="146" r="6" fill="#98a2b3" />
                <g className="rd-pin"><path d="M130 146 C 108 118, 104 98, 104 90 A 26 26 0 0 1 156 90 C 156 98, 152 118, 130 146 Z" fill="#1f7a99" /><circle cx="130" cy="90" r="10" fill="#fff" /></g>
                <g fill="#fff"><ellipse cx="60" cy="40" rx="30" ry="9" /><ellipse cx="50" cy="34" rx="14" ry="10" /><ellipse cx="68" cy="32" rx="16" ry="12" /></g>
            </svg>
            <div className="flex max-w-[380px] flex-col gap-2">
                <h2 className="m-0 text-2xl font-extrabold md:text-[28px] leading-tight tracking-[-0.02em]">Where did your trip start?</h2>
                <p className="m-0 text-[15px] leading-normal text-ink-3">Search a city or landmark, or tap the map. Then add each next stop in the order you went.</p>
            </div>
            <div className="w-full max-w-[420px] text-left">{search}</div>
            <div className="flex w-full max-w-[420px] items-center gap-2.5 text-[13px] text-muted"><span className="h-px flex-1 bg-line" />or<span className="h-px flex-1 bg-line" /></div>
            <button type="button" onClick={onPhotos} className="flex min-h-[44px] items-center gap-2.5 text-sm font-bold text-sea"><Images size={18} aria-hidden="true" />Build it from your photos instead</button>
        </div>
    );
}

// ---- The planner -------------------------------------------------------------------

export default function Planner({ trip, onReel, onHome, onPhotos }) {
    const sectionItem = trip.sectionQueue[0] ? trip.locate(trip.sectionQueue[0])?.item : null;
    const { stops, fromPhotos } = trip;
    const [query, setQuery] = useState('');
    const [results, setResults] = useState([]);
    const [searching, setSearching] = useState(false);
    const [adding, setAdding] = useState(false);
    const [nextMode, setNextMode] = useState('car');
    const [insertAt, setInsertAt] = useState(null); // add the next place before this stop
    const [showAdd, setShowAdd] = useState(!fromPhotos);
    const [menu, setMenu] = useState(null); // { item, anchor }
    const [swapping, setSwapping] = useState(null);
    const addRef = useRef(null);

    const km = stops.slice(1).reduce((n, s, i) => n + distanceKm(stops[i], s), 0);
    const seconds = useMemo(() => Math.round(buildTimeline(stops.map((s) => ({ ...s, photos: s.media.map(reelItem), wayPhotos: s.wayPhotos }))).durationInFrames / REEL.fps), [stops]);
    const ready = stops.length >= 2 && !trip.missing.length;
    const busy = stops.length >= 2 && trip.missing.length > 0;

    const addingOpen = showAdd || insertAt != null || !fromPhotos;
    const before = insertAt != null ? stops[insertAt - 1] : stops[stops.length - 1];
    const after = insertAt != null ? stops[insertAt] : null;

    const place = (p) => {
        trip.addStop(p, nextMode, insertAt);
        setInsertAt(null);
        setResults([]);
        setQuery('');
        if (fromPhotos) setShowAdd(false);
    };
    const onMapPick = async (lat, lng) => {
        setAdding(true);
        try { place({ name: await reverseLookup(lat, lng), lat, lng }); } finally { setAdding(false); }
    };
    const onSearch = async () => {
        if (!query.trim()) return;
        setSearching(true);
        trip.setMessage('');
        try {
            const found = await searchPlaces(query.trim());
            setResults(found);
            if (!found.length) trip.setMessage('No places found. Try another name, or tap the map.');
        } catch {
            trip.setMessage('Place search is unavailable right now. You can still tap the map to add places.');
        } finally {
            setSearching(false);
        }
    };
    const insert = (i) => {
        setInsertAt(i);
        setShowAdd(true);
        setTimeout(() => { addRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); addRef.current?.querySelector('input')?.focus(); }, 50);
    };

    const search = (
        <PlaceSearch
            query={query}
            setQuery={setQuery}
            near={before}
            onPick={place}
            onSubmit={onSearch}
            searching={searching}
            disabled={stops.length >= MAX_STOPS}
            big={!stops.length}
            label={stops.length ? (insertAt != null ? `Add a stop between ${before?.name} and ${after?.name}` : `Add stop ${stops.length + 1}`) : 'First stop'}
        />
    );

    // The photo or clip menu: where it can go from here
    const menuFor = menu && trip.locate(menu.item.id);
    const menuStopIndex = menuFor ? menuFor.stop : -1;
    const targets = menu ? stops
        .map((s, i) => ({ id: s.id, n: i + 1, name: s.name, cover: s.media[0]?.thumb, full: s.media.length >= MAX_MEDIA, count: s.media.length, i }))
        .filter((t) => !(t.i === menuStopIndex && menuFor.list === 'media')) : [];
    const nextStop = menuStopIndex >= 0 ? stops[menuStopIndex + (menuFor.list === 'wayPhotos' ? 0 : 1)] : null;
    const canWay = menu && menu.item.kind === 'photo' && nextStop && menuFor.list !== 'wayPhotos' && nextStop.wayPhotos.length < TIMING.maxWayPhotos;
    const close = () => setMenu(null);

    return (
        <div className="flex min-h-screen flex-col bg-canvas md:h-screen">
            <header className="z-[600] flex items-center justify-between gap-3 border-b border-line bg-white px-3 py-2.5 sm:px-6">
                <div className="flex min-w-0 items-center gap-2">
                    <Logo small hideName onClick={onHome} />
                    <label htmlFor="trip-title" className="sr-only">Trip name</label>
                    <input
                        id="trip-title"
                        value={trip.title}
                        maxLength={40}
                        onChange={(e) => trip.setTitle(e.target.value)}
                        style={{ width: `${Math.max(8, trip.title.length + 2)}ch` }}
                        className="min-w-0 max-w-[60vw] rounded-lg md:max-w-[340px] border border-transparent bg-transparent px-2 py-1.5 text-[17px] font-bold outline-none hover:border-line focus:border-sea"
                    />
                </div>
                <Stepper steps={fromPhotos ? ['Add files', 'Review trip', 'Design', 'Reel'] : ['Plan trip', 'Design', 'Reel']} current={fromPhotos ? 1 : 0} />
                <div className="hidden md:block"><CTA ready={ready} busy={busy} onClick={onReel} /></div>
            </header>

            <div className="flex min-h-0 flex-1 flex-col md:flex-row">
                <section aria-label="Map" className={`relative shrink-0 ${stops.length ? 'h-[40vh]' : 'h-[28vh]'} md:order-2 md:h-auto md:flex-1`}>
                    <TripMap stops={stops} routes={trip.routes} onPick={onMapPick} disabled={adding || stops.length >= MAX_STOPS} />
                    <span className="pointer-events-none absolute left-1/2 top-3 z-[500] flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full border border-line bg-white px-3.5 py-2 text-[13px] font-medium text-ink-2 shadow-[0_4px_12px_rgba(16,24,40,0.08)]">
                        {adding ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <MapPin size={14} aria-hidden="true" />}
                        {adding ? 'Looking up the place…' : insertAt != null ? 'Tap the map to place the stop in between' : stops.length ? 'Or tap the map to add a stop' : 'Tap anywhere to add your first stop'}
                    </span>
                </section>

                <aside className="relative z-[550] -mt-5 flex flex-col gap-4 overflow-y-auto rounded-t-3xl bg-white px-4 pb-28 pt-5 shadow-[0_-8px_24px_rgba(16,24,40,0.12)] md:order-1 md:mt-0 md:w-[480px] md:shrink-0 md:rounded-none md:border-r md:border-line md:px-5 md:pb-6 md:shadow-none [&>*]:shrink-0">
                    <span aria-hidden="true" className="mx-auto -mt-2 h-[5px] w-10 rounded-full bg-line-2 md:hidden" />
                    {!stops.length ? (
                        <EmptyStart search={search} onPhotos={onPhotos} />
                    ) : (
                        <>
                            {fromPhotos && <ReelSummary stops={stops} km={km} seconds={seconds} />}
                            <UnplacedTray items={trip.unplaced} onOpen={(item, anchor) => setMenu({ item, anchor })} onDrop={trip.dropUnplaced} />

                            {addingOpen && (
                                <section ref={addRef} className="flex flex-col gap-3.5 rounded-[18px] bg-white p-4 shadow-lift ring-1 ring-line">
                                    {search}
                                    {results.length > 0 && (
                                        <ul aria-label="Search results" className="m-0 flex list-none flex-col p-0">
                                            {results.map((r, i) => (
                                                <li key={`${r.lat},${r.lng},${i}`}>
                                                    <button type="button" onClick={() => place(r)} className="w-full rounded-lg px-2 py-2 text-left hover:bg-[#f6fafb]">
                                                        <span className="block font-bold">{r.name}</span>
                                                        <span className="block truncate text-xs text-muted">{r.detail}</span>
                                                    </button>
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                    <div className="flex flex-col gap-2">
                                        <span className="text-[13px] text-ink-3">How you got there{before ? ` from ${before.name}` : ''}</span>
                                        <ModeTiles value={nextMode} onChange={setNextMode} label="How you got to the new stop" />
                                    </div>
                                    {(insertAt != null || fromPhotos) && (
                                        <button type="button" onClick={() => { setInsertAt(null); setShowAdd(false); setQuery(''); setResults([]); }} className="flex min-h-[36px] items-center gap-1.5 self-start text-[13px] font-semibold text-ink-3 hover:text-ink">
                                            <X size={14} aria-hidden="true" /> Cancel
                                        </button>
                                    )}
                                </section>
                            )}

                            <div className="flex items-baseline justify-between">
                                <h2 className="m-0 text-[15px] font-bold">Your stops</h2>
                                <span className="text-[13px] text-muted">{stops.length} · {fmtKm(km)}</span>
                            </div>
                            <ol className="m-0 flex list-none flex-col p-0">
                                {stops.map((s, i) => (
                                    <Fragment key={s.id}>
                                        {i > 0 && <LegRow stop={s} prev={stops[i - 1]} trip={trip} onInsert={() => insert(i)} onOpenItem={(item, anchor) => setMenu({ item, anchor })} />}
                                        <StopCard stop={s} index={i} total={stops.length} trip={trip} fromPhotos={fromPhotos} onOpenItem={(item, anchor) => setMenu({ item, anchor })} onSwap={setSwapping} />
                                    </Fragment>
                                ))}
                            </ol>
                            {fromPhotos && !addingOpen && (
                                <button type="button" onClick={() => { setInsertAt(null); setShowAdd(true); }} className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border-[1.5px] border-dashed border-line-2 bg-white text-sm font-semibold text-ink-2 hover:border-sea">
                                    <Plus size={16} aria-hidden="true" /> Add a place we missed
                                </button>
                            )}
                            {trip.drawnLegs.length > 0 && (
                                <p className="m-0 rounded-xl bg-[#fffaeb] px-3 py-2 text-xs text-[#93370d]">
                                    {trip.drawnLegs.length === 1 ? '1 leg' : `${trip.drawnLegs.length} legs`} couldn&apos;t be traced yet: a route service didn&apos;t answer, so {trip.drawnLegs.length === 1 ? 'it is' : 'they are'} drawn roughly for now.{' '}
                                    <button type="button" onClick={trip.retryRoutes} disabled={trip.retrying} className="font-bold text-sea underline disabled:opacity-60">
                                        {trip.retrying ? 'Trying…' : 'Try again'}
                                    </button>
                                </p>
                            )}
                            {trip.roadTrains.length > 0 && (
                                <p className="m-0 text-xs text-muted">
                                    No rail line found for {trip.roadTrains.length === 1 ? '1 train leg' : `${trip.roadTrains.length} train legs`}, so {trip.roadTrains.length === 1 ? 'it follows' : 'they follow'} the road.
                                </p>
                            )}
                            <div className="flex items-center justify-between">
                                <p aria-live="polite" className="m-0 min-h-[1rem] text-xs text-sea-deep">{trip.message}</p>
                                <button type="button" onClick={trip.clearTrip} className="text-xs font-semibold text-muted hover:text-danger">Clear trip</button>
                            </div>
                        </>
                    )}
                </aside>
            </div>

            <div className="fixed inset-x-0 bottom-0 z-[700] border-t border-line bg-white px-4 pb-6 pt-3 md:hidden">
                <CTA wide ready={ready} busy={busy} onClick={onReel} />
            </div>

            {sectionItem && (
                <ClipSection key={sectionItem.id} item={sectionItem} more={trip.sectionQueue.length - 1} onSave={(start) => trip.setClipSection(sectionItem.id, start)} />
            )}

            {menu && menuFor && (
                <MediaMenu
                    item={menu.item}
                    anchor={menu.anchor}
                    heading={menuStopIndex >= 0 ? `${menu.item.kind === 'video' ? 'Clip' : 'Photo'} at ${stops[menuStopIndex].name}` : `${menu.item.kind === 'video' ? 'Clip' : 'Photo'} without a place`}
                    targets={targets}
                    onMove={(id) => { trip.moveItem(menu.item.id, id); close(); }}
                    wayTo={canWay ? nextStop.name : null}
                    onWay={() => { trip.toWay(menu.item.id, nextStop.id); close(); }}
                    onCover={menuStopIndex >= 0 && menuFor.list !== 'wayPhotos' && !(menuFor.list === 'media' && menuFor.at === 0) ? () => { trip.makeCover(menu.item.id); close(); } : null}
                    onSection={menu.item.kind === 'video' && menu.item.dur > 5.05 ? () => { trip.askSection(menu.item.id); close(); } : null}
                    onDelete={() => { trip.deleteItem(menu.item.id); close(); }}
                    onClose={close}
                />
            )}
            {swapping && (
                <SwapDialog
                    stop={stops.find((s) => s.id === swapping.id) || swapping}
                    onSave={(ids) => { trip.chooseFour(swapping.id, ids); setSwapping(null); }}
                    onClose={() => setSwapping(null)}
                />
            )}
        </div>
    );
}
