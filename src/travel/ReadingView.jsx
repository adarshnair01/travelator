// While a dropped trip is being read: a small map where stops appear as they're
// found, counters, and the list of stops so far.
import { useEffect, useMemo, useState } from 'react';
import { geoMercator, geoPath } from 'd3-geo';
import { loadWorld } from './world';
import Logo from './ui/Logo';
import Stepper from './ui/Stepper';

const W = 480, H = 340;

function MiniMap({ places }) {
    const [world, setWorld] = useState(null);
    useEffect(() => { loadWorld().then(setWorld).catch(() => {}); }, []);
    const { land, pts } = useMemo(() => {
        const coords = places.map((p) => [p.lng, p.lat]);
        if (!coords.length) coords.push([78, 20]);
        const box = { type: 'MultiPoint', coordinates: coords };
        let proj = geoMercator().fitExtent([[70, 60], [W - 120, H - 50]], box);
        // Don't zoom in past a regional view for one stop or a few close ones
        if (coords.length === 1 || proj.scale() > 6000) {
            const mid = [coords.reduce((n, c) => n + c[0], 0) / coords.length, coords.reduce((n, c) => n + c[1], 0) / coords.length];
            proj = geoMercator().scale(Math.min(6000, coords.length === 1 ? 6000 : proj.scale())).center(mid).translate([W / 2 - 25, H / 2 + 10]);
        }
        return {
            land: world ? geoPath(proj)(world.land) : null,
            pts: places.map((p) => proj([p.lng, p.lat])),
        };
    }, [places, world]);
    const routeD = pts.length > 1 ? `M${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L')}` : null;
    return (
        <svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" className="absolute inset-0">
            <rect width={W} height={H} fill="#dbe7f3" />
            {land && <path d={land} fill="#fbfaf7" stroke="#d0d5dd" strokeWidth="1" />}
            {routeD && <path d={routeD} fill="none" stroke="#1f7a99" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="2 8" />}
            <g fontFamily="DM Sans, sans-serif" fontWeight="700" fontSize="12">
                {pts.map(([x, y], i) => (
                    <g key={`${places[i].lat},${places[i].lng}`} className="rd-pin">
                        <path d={`M${x} ${y} c -12 -14, -14 -26, 0 -32 c 14 6, 12 18, 0 32 Z`} fill="#101828" />
                        <text x={x} y={y - 15} textAnchor="middle" fill="#fff">{i + 1}</text>
                        {places[i].name && (
                            <>
                                <rect x={x + 12} y={y - 30} width={Math.min(150, places[i].name.length * 7 + 16)} height="22" rx="6" fill="#fff" stroke="#e4e7ec" />
                                <text x={x + 20} y={y - 15} fill="#101828">{places[i].name.length > 20 ? `${places[i].name.slice(0, 19)}…` : places[i].name}</text>
                            </>
                        )}
                    </g>
                ))}
            </g>
        </svg>
    );
}

const Counter = ({ n, label, accent }) => (
    <div className={`flex flex-col gap-0.5 rounded-[14px] p-3.5 ${accent ? 'bg-sea-soft' : 'bg-[#f2f4f7]'}`}>
        <span className={`text-[32px] font-extrabold leading-none ${accent ? 'text-sea' : ''}`}>{n}</span>
        <span className={`text-[13px] font-semibold ${accent ? 'text-sea-deep' : 'text-ink-3'}`}>{label}</span>
    </div>
);

export default function ReadingView({ progress, onCancel, onHome }) {
    const { stage, done, total, photos, videos, places, noPlace } = progress;
    const naming = stage === 'naming';
    const pct = naming ? 100 : Math.round((done / Math.max(1, total)) * 100);
    const left = total - done;
    return (
        <div className="flex min-h-screen flex-col bg-canvas">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-white px-4 py-3 sm:px-6">
                <Logo small onClick={onHome} />
                <Stepper steps={['Add files', 'Review trip', 'Design', 'Reel']} current={0} />
                <button type="button" onClick={onCancel} className="px-2 py-2 text-sm font-semibold text-ink-2 hover:text-ink">Cancel</button>
            </header>

            <main className="mx-auto flex w-full max-w-[1040px] flex-col gap-5 px-4 py-6 sm:px-6 sm:py-9" aria-live="polite">
                <section className="flex flex-wrap overflow-hidden rounded-[20px] bg-white shadow-lift">
                    <div aria-hidden="true" className="relative min-h-[220px] flex-[1_1_380px] sm:min-h-[300px] md:order-2">
                        <MiniMap places={places} />
                    </div>
                    <div className="flex flex-[1_1_340px] flex-col justify-center gap-5 p-5 sm:p-7 md:order-1">
                        <div className="flex flex-col gap-1.5">
                            <h1 className="m-0 text-2xl font-extrabold leading-tight tracking-[-0.02em] sm:text-3xl">Mapping your trip…</h1>
                            <p className="m-0 text-[15px] text-ink-3">
                                {naming ? `Naming the places: ${Math.min(done + 1, total)} of ${total}` : 'Reading where and when each photo and video was taken.'}
                            </p>
                        </div>
                        <div className="grid grid-cols-3 gap-2.5">
                            <Counter n={places.length} label={places.length === 1 ? 'place' : 'places'} accent />
                            <Counter n={photos} label={photos === 1 ? 'photo' : 'photos'} />
                            <Counter n={videos} label={videos === 1 ? 'video' : 'videos'} />
                        </div>
                        <div className="flex flex-col gap-2">
                            <div className="h-2.5 overflow-hidden rounded-full bg-[#f2f4f7]"><div className="rd-bar h-full rounded-full bg-sea transition-[width] duration-300" style={{ width: `${pct}%` }} /></div>
                            <span className="text-[13px] text-muted">{naming ? 'All files read' : `${done} of ${total} files read`}</span>
                        </div>
                    </div>
                </section>

                <div className="flex flex-wrap items-stretch gap-5">
                    <section className="flex flex-[1_1_260px] flex-col gap-3.5 rounded-[20px] bg-white p-5 shadow-card">
                        <h2 className="m-0 text-[15px] font-bold">Your files</h2>
                        <div aria-hidden="true" className="relative h-[150px]">
                            {progress.recent.slice(0, 3).map((src, k) => (
                                <img key={src} src={src} alt="" className="absolute h-24 w-24 rounded-[10px] border-4 border-white object-cover shadow-[0_6px_16px_rgba(16,24,40,0.15)]" style={{ left: 30 + k * 8, top: 30 - k * 3, transform: `rotate(${[-10, 4, 0][k]}deg)` }} />
                            ))}
                            {!progress.recent.length && <div className="absolute left-9 top-6 h-24 w-24 rounded-[10px] border-4 border-white bg-[#c9d8e6] shadow-[0_6px_16px_rgba(16,24,40,0.15)]" />}
                            {!naming && left > 0 && <div className="rd-fly absolute left-10 top-8 h-[70px] w-[70px] rounded-[9px] border-[3px] border-white bg-[#c4b5d9] shadow-[0_10px_22px_rgba(16,24,40,0.2)]" />}
                        </div>
                        <span className="text-sm text-ink-3">{naming || !left ? 'All files read' : <><strong className="text-ink">{left} file{left === 1 ? '' : 's'}</strong> still to read</>}</span>
                    </section>

                    <section className="min-w-0 flex-[999_1_460px] rounded-[20px] bg-white py-2 shadow-card">
                        <h2 className="m-0 px-5 pb-2 pt-3.5 text-[15px] font-bold">Stops found</h2>
                        <ol className="m-0 list-none p-0">
                            {places.map((p, i) => (
                                <li key={`${p.lat},${p.lng}`} className="flex items-center gap-3.5 border-t border-[#f2f4f7] px-5 py-3">
                                    <span className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full bg-ink text-[13px] font-bold text-white">{i + 1}</span>
                                    <div className="flex min-w-0 flex-1 flex-col">
                                        <span className="truncate text-[15px] font-bold">{p.name || 'Finding the name…'}</span>
                                        <span className="text-[13px] text-muted">{p.summary}</span>
                                    </div>
                                    <div className="flex">
                                        {p.thumbs.slice(0, 3).map((t) => <img key={t} src={t} alt="" className="-ml-2.5 h-10 w-10 rounded-lg border-2 border-white object-cover shadow-[0_2px_6px_rgba(16,24,40,0.12)]" />)}
                                    </div>
                                </li>
                            ))}
                            {!naming && (
                                <li className="flex items-center gap-3.5 border-t border-[#f2f4f7] px-5 py-3 text-sm text-muted">
                                    <span className="h-[30px] w-[30px] shrink-0 rounded-full border-2 border-dashed border-sea" />{places.length ? 'Looking for more stops…' : 'Looking for places…'}
                                </li>
                            )}
                        </ol>
                    </section>
                </div>

                {noPlace > 0 && (
                    <section className="flex flex-wrap items-center gap-4 rounded-[20px] bg-white px-5 py-4 shadow-card">
                        <svg width="30" height="36" viewBox="0 0 30 36" aria-hidden="true"><path d="M15 34 C 4 22, 2 14, 2 12 A 13 13 0 0 1 28 12 C 28 14, 26 22, 15 34 Z" fill="#f79009" /><text x="15" y="18" textAnchor="middle" fontFamily="DM Sans, sans-serif" fontWeight="800" fontSize="14" fill="#fff">?</text></svg>
                        <div className="flex min-w-[200px] flex-1 flex-col gap-0.5">
                            <span className="text-base font-bold">{noPlace} {noPlace === 1 ? 'file needs' : 'files need'} a place</span>
                            <span className="text-sm text-muted">{noPlace === 1 ? 'It had' : 'They had'} no saved location. You can drop {noPlace === 1 ? 'it' : 'them'} on a stop in the next step.</span>
                        </div>
                    </section>
                )}
            </main>
        </div>
    );
}
