// The first screen: two ways to start, over a slowly moving map background.
import { useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import Logo from './ui/Logo';

const Tiled = ({ className, children }) => (
    <div className={className} style={{ display: 'flex', width: '200%', height: '100%' }}>
        {[0, 1].map((k) => (
            <svg key={k} width="50%" height="100%" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" style={{ flexShrink: 0 }}>{children}</svg>
        ))}
    </div>
);

// Three layers drifting at different speeds; moving the pointer shifts the nearer ones more.
function Background({ mx, my }) {
    const shift = (f) => ({ transform: `translate3d(${(-mx * f).toFixed(1)}px, ${(-my * f).toFixed(1)}px, 0)`, transition: 'transform .5s ease-out' });
    return (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="absolute -inset-10" style={shift(12)}>
                <Tiled className="tv-far">
                    <g fill="none" stroke="#dfe3ea" strokeWidth="1.5">
                        <path d="M-20 140 C 200 80, 380 200, 620 150 S 1100 60, 1460 140" />
                        <path d="M-20 190 C 220 130, 400 250, 640 200 S 1120 110, 1460 190" />
                        <path d="M-20 240 C 240 180, 420 300, 660 250 S 1140 160, 1460 240" />
                        <path d="M-20 620 C 260 560, 520 700, 820 640 S 1240 560, 1460 620" />
                        <path d="M-20 670 C 280 610, 540 750, 840 690 S 1260 610, 1460 670" />
                        <path d="M-20 720 C 300 660, 560 800, 860 740 S 1280 660, 1460 720" />
                        <ellipse cx="1080" cy="420" rx="150" ry="80" /><ellipse cx="1080" cy="420" rx="100" ry="50" /><ellipse cx="1080" cy="420" rx="50" ry="22" />
                        <ellipse cx="300" cy="420" rx="120" ry="60" /><ellipse cx="300" cy="420" rx="70" ry="32" />
                    </g>
                </Tiled>
            </div>
            <div className="absolute -inset-16" style={shift(28)}>
                <Tiled className="tv-mid">
                    <g fill="none" strokeWidth="3" strokeLinecap="round">
                        <path className="tv-route" d="M120 760 C 260 560, 420 520, 560 600" stroke="#ef5b6f" opacity="0.45" />
                        <path className="tv-route" d="M560 600 C 720 420, 980 380, 1180 460" stroke="#1f7a99" opacity="0.4" />
                        <path className="tv-route" d="M900 120 C 1060 220, 1180 200, 1340 110" stroke="#14b8a6" opacity="0.45" />
                        <path className="tv-route" d="M60 220 C 180 140, 300 160, 420 90" stroke="#9d6cf7" opacity="0.4" />
                    </g>
                    <circle className="tv-ping" cx="560" cy="600" r="10" fill="#1f7a99" opacity="0.5" /><circle cx="560" cy="600" r="6" fill="#1f7a99" opacity="0.6" />
                    <circle className="tv-ping" cx="1180" cy="460" r="10" fill="#ef5b6f" opacity="0.5" /><circle cx="1180" cy="460" r="6" fill="#ef5b6f" opacity="0.6" />
                    <circle className="tv-ping" cx="420" cy="90" r="9" fill="#9d6cf7" opacity="0.5" /><circle cx="420" cy="90" r="5" fill="#9d6cf7" opacity="0.6" />
                    <circle cx="120" cy="760" r="5" fill="#101828" opacity="0.25" /><circle cx="1340" cy="110" r="5" fill="#101828" opacity="0.25" />
                </Tiled>
            </div>
            <div className="absolute -inset-24" style={shift(56)}>
                <Tiled className="tv-near">
                    <g fill="#fff">
                        <g opacity="0.95"><ellipse cx="240" cy="330" rx="90" ry="26" /><ellipse cx="205" cy="312" rx="44" ry="30" /><ellipse cx="262" cy="304" rx="52" ry="38" /></g>
                        <g opacity="0.9"><ellipse cx="980" cy="700" rx="120" ry="30" /><ellipse cx="940" cy="678" rx="56" ry="38" /><ellipse cx="1010" cy="668" rx="66" ry="46" /></g>
                        <g opacity="0.85"><ellipse cx="1260" cy="250" rx="80" ry="22" /><ellipse cx="1236" cy="234" rx="40" ry="28" /><ellipse cx="1282" cy="228" rx="46" ry="32" /></g>
                    </g>
                </Tiled>
                <div className="tv-plane absolute left-0 top-0 h-9 w-9 opacity-50">
                    <svg width="36" height="36" viewBox="0 0 24 24" fill="#101828"><path d="M21 12c0-.8-.7-1.2-1.4-1.2H14.5L10 4H8l2.2 6.8H5.6L4 8.8H2.5l1 3.2-1 3.2H4l1.6-2h4.6L8 20h2l4.5-6.8h5.1c.7 0 1.4-.4 1.4-1.2z" /></svg>
                </div>
            </div>
            <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at 30% 40%, rgba(246,247,249,0.92) 0%, rgba(246,247,249,0.6) 45%, rgba(246,247,249,0) 75%)' }} />
        </div>
    );
}

// A small picture of each way of starting, filling the top of its card.
const PhotosArt = () => (
    <svg className="tv-art absolute left-0 top-0 h-[72%] w-full" viewBox="0 0 400 200" preserveAspectRatio="xMidYMin meet" aria-hidden="true">
        <circle cx="330" cy="40" r="70" fill="#fff" opacity="0.06" />
        <circle cx="60" cy="170" r="50" fill="#fff" opacity="0.05" />
        <g transform="translate(150 105) rotate(-14)"><rect x="-58" y="-48" width="116" height="96" rx="8" fill="#fff" /><rect x="-50" y="-40" width="100" height="66" rx="4" fill="#c9d8e6" /><path d="M-50 26 L-20 -4 L0 14 L22 -10 L50 18 L50 26 Z" fill="#7fa7c9" /><circle cx="28" cy="-24" r="8" fill="#ffd59e" /></g>
        <g transform="translate(258 100) rotate(12)"><rect x="-58" y="-48" width="116" height="96" rx="8" fill="#fff" /><rect x="-50" y="-40" width="100" height="66" rx="4" fill="#f3e2c2" /><rect x="-50" y="6" width="100" height="20" fill="#8fd0dc" /><path d="M-30 6 C -30 -18, -10 -26, -6 -30 M-6 -30 C -20 -32, -30 -26, -36 -20 M-6 -30 C 6 -34, 16 -30, 20 -22" fill="none" stroke="#3f7a62" strokeWidth="4" strokeLinecap="round" /></g>
        <g transform="translate(204 92) rotate(-2)"><rect x="-62" y="-52" width="124" height="104" rx="8" fill="#fff" /><rect x="-54" y="-44" width="108" height="72" rx="4" fill="#e6d2b5" /><path d="M-54 28 L-54 -6 L-36 -22 L-18 -6 L-18 28 Z M-12 28 L-12 -16 L6 -36 L24 -16 L24 28 Z M30 28 L30 0 L42 -12 L54 0 L54 28 Z" fill="#b08d63" /><circle cx="40" cy="20" r="11" fill="#101828" opacity="0.75" /><path d="M37 14 L46 20 L37 26 Z" fill="#fff" /></g>
        <g transform="translate(300 40)"><path d="M0 22 C -12 8, -12 -2, 0 -8 C 12 -2, 12 8, 0 22 Z" fill="#ffd59e" /><circle cx="0" cy="2" r="4" fill="#1f7a99" /></g>
        <g transform="translate(96 46)"><path d="M0 18 C -10 6, -10 -2, 0 -7 C 10 -2, 10 6, 0 18 Z" fill="#fff" opacity="0.9" /><circle cx="0" cy="1" r="3.5" fill="#1f7a99" /></g>
    </svg>
);

const PlanArt = () => (
    <svg className="tv-art absolute left-0 top-0 h-[72%] w-full" viewBox="0 0 400 200" preserveAspectRatio="xMidYMin meet" aria-hidden="true">
        <rect width="400" height="200" fill="#eef3f9" />
        <path d="M140 0 L400 0 L400 200 L250 200 C 236 170, 222 150, 214 128 C 200 96, 168 82, 164 52 C 160 30, 146 14, 140 0 Z" fill="#fbfaf7" stroke="#d0d5dd" strokeWidth="1.5" />
        <path d="M300 34 C 270 60, 250 70, 236 92" fill="none" stroke="#ef5b6f" strokeWidth="5" strokeLinecap="round" />
        <path d="M236 92 C 214 110, 206 130, 196 150" fill="none" stroke="#14b8a6" strokeWidth="5" strokeLinecap="round" strokeDasharray="2 10" />
        <g fontFamily="DM Sans, sans-serif" fontWeight="700" fontSize="13">
            <circle cx="300" cy="34" r="12" fill="#101828" /><text x="300" y="39" textAnchor="middle" fill="#fff">1</text>
            <circle cx="236" cy="92" r="12" fill="#101828" /><text x="236" y="97" textAnchor="middle" fill="#fff">2</text>
            <circle cx="196" cy="150" r="12" fill="#e6f4f8" stroke="#1f7a99" strokeWidth="2.5" /><text x="196" y="155" textAnchor="middle" fill="#1f7a99">3</text>
        </g>
        <g transform="translate(28 30)">
            <rect width="150" height="34" rx="17" fill="#fff" stroke="#e4e7ec" />
            <circle cx="20" cy="17" r="6" fill="none" stroke="#667085" strokeWidth="2" /><path d="M25 22 L29 26" stroke="#667085" strokeWidth="2" strokeLinecap="round" />
            <text x="38" y="22" fontFamily="DM Sans, sans-serif" fontSize="13" fill="#101828">Coorg</text>
        </g>
        <g transform="translate(28 74)" fontFamily="DM Sans, sans-serif" fontSize="11" fontWeight="700">
            <rect width="44" height="22" rx="11" fill="#101828" /><text x="22" y="15" textAnchor="middle" fill="#fff">Car</text>
            <rect x="50" width="50" height="22" rx="11" fill="#fff" stroke="#e4e7ec" /><text x="75" y="15" textAnchor="middle" fill="#344054">Ferry</text>
        </g>
    </svg>
);

const Card = ({ primary, art, title, line, ...props }) => (
    <button
        type="button"
        {...props}
        className={`tv-card relative flex aspect-[3/2] w-full flex-col justify-end overflow-hidden rounded-2xl p-5 text-left ${primary ? 'bg-sea text-white shadow-[0_16px_36px_rgba(31,122,153,0.32)]' : 'bg-white text-ink shadow-[0_8px_24px_rgba(16,24,40,0.10)]'}`}
    >
        {art}
        <span className="relative flex items-end justify-between gap-3">
            <span className="flex flex-col gap-1">
                <span className="text-[22px] font-extrabold leading-tight tracking-[0.01em] lg:text-[26px]">{title}</span>
                <span className={`text-sm ${primary ? 'text-[#d3ecf3]' : 'text-muted'}`}>{line}</span>
            </span>
            <span className={`tv-go flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${primary ? 'bg-white text-sea' : 'bg-ink text-white'}`}>
                <ArrowRight size={20} strokeWidth={2.6} aria-hidden="true" />
            </span>
        </span>
    </button>
);

// The sample reel on a phone, beside the choices on wide screens.
const SamplePhone = () => (
    <figure aria-label="Example reel" className="m-0 hidden flex-1 justify-center lg:flex">
        <div className="h-[600px] w-[300px] rounded-[44px] bg-ink p-3 shadow-[0_30px_60px_rgba(16,24,40,0.22)]">
            <div className="relative h-full w-full overflow-hidden rounded-[34px] bg-[#dbe7f3]">
                <svg width="100%" height="100%" viewBox="0 0 276 576" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className="absolute inset-0">
                    <path d="M90 0 L276 0 L276 576 L200 576 C180 520 160 470 150 420 C135 350 100 320 95 260 C90 190 70 140 80 80 C84 50 90 25 90 0 Z" fill="#fbfaf7" stroke="#d0d5dd" strokeWidth="1.5" />
                    <path d="M210 110 C195 170 180 200 165 240 C150 270 130 290 125 320" fill="none" stroke="#ef5b6f" strokeWidth="6" strokeLinecap="round" />
                    <path d="M125 320 C130 380 150 420 160 470" fill="none" stroke="#9d6cf7" strokeWidth="6" strokeLinecap="round" />
                    <circle cx="210" cy="110" r="10" fill="#101828" /><circle cx="165" cy="240" r="10" fill="#101828" /><circle cx="125" cy="320" r="10" fill="#101828" />
                    <circle cx="160" cy="470" r="9" fill="#fff" stroke="#101828" strokeWidth="3" />
                    <circle cx="140" cy="380" r="20" fill="#fff" stroke="#9d6cf7" strokeWidth="4" /><rect x="128" y="372" width="24" height="14" rx="4" fill="#9d6cf7" />
                </svg>
                <div className="absolute left-4 right-4 top-5 flex flex-col gap-2">
                    <span className="text-[10px] font-bold tracking-[0.12em] text-ink-2">SOUTH INDIA · OCT</span>
                    <div className="flex gap-1"><span className="h-[3px] flex-1 rounded bg-ink" /><span className="h-[3px] flex-1 rounded bg-ink" /><span className="h-[3px] flex-1 rounded bg-line-2" /></div>
                </div>
                <div className="absolute left-[22px] top-[150px] w-[120px] -rotate-[4deg] rounded-md bg-white p-1.5 pb-2.5 shadow-[0_10px_24px_rgba(16,24,40,0.2)]">
                    <div className="h-[92px] rounded-sm bg-[#b9c9a8]" />
                    <div className="mt-1.5 text-center text-[10px] font-bold">Mysore Palace</div>
                </div>
                <div className="absolute bottom-[18px] left-4 rounded-[10px] bg-white px-2.5 py-2 shadow-[0_6px_16px_rgba(16,24,40,0.12)]">
                    <div className="text-[8px] font-bold tracking-[0.1em] text-muted">TRAVELLED</div>
                    <div className="text-lg font-extrabold">263 km</div>
                </div>
            </div>
        </div>
    </figure>
);

export default function StartPage({ onPhotos, onPlan, draft, onContinue, message }) {
    const [pointer, setPointer] = useState({ mx: 0, my: 0 });
    const [dragging, setDragging] = useState(false);
    const fileRef = useRef(null);

    const onMove = (e) => {
        const r = e.currentTarget.getBoundingClientRect();
        setPointer({ mx: (e.clientX - r.left) / r.width - 0.5, my: (e.clientY - r.top) / r.height - 0.5 });
    };
    // Dropping a whole trip anywhere on the page starts the photo build
    const onDrop = (e) => {
        e.preventDefault();
        setDragging(false);
        const files = [...e.dataTransfer.files].filter((f) => /^(image|video)\//.test(f.type) || /\.(heic|heif|mov|mp4|m4v)$/i.test(f.name));
        if (files.length) onPhotos(files);
    };

    return (
        <div
            className="relative flex min-h-screen flex-col overflow-hidden bg-canvas"
            onMouseMove={onMove}
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={(e) => { if (e.currentTarget === e.target) setDragging(false); }}
            onDrop={onDrop}
        >
            <Background {...pointer} />
            <header className="relative z-10 border-b border-line bg-white/85 backdrop-blur">
                <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-4 px-4 py-3 sm:px-6">
                    <Logo />
                    <a href="#how" className="text-sm font-medium text-ink-2 hover:text-ink">How it works</a>
                </div>
            </header>

            <main className="relative z-[1] mx-auto flex w-full max-w-[1200px] flex-wrap items-center gap-14 px-4 pb-16 pt-8 sm:px-6 sm:pt-14">
                <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-8">
                    <div className="flex flex-col gap-4">
                        <span className="self-start rounded-full bg-sea-soft px-3 py-1.5 text-[13px] font-semibold text-sea">Free · no sign-up</span>
                        <h1 className="m-0 text-[34px] font-extrabold leading-[1.05] tracking-[-0.01em] sm:text-[52px]">TURN YOUR TRIP INTO A REEL</h1>
                        <p className="m-0 max-w-[560px] text-[15px] leading-relaxed text-ink-3 sm:text-lg">
                            Your route drawn on a map, a vehicle travelling between stops, and your photos and clips at every place. A vertical video ready for Reels, Shorts and Stories.
                        </p>
                    </div>

                    {message && <p role="status" className="m-0 rounded-xl border border-[#fedf89] bg-warn-soft px-4 py-3 text-sm text-ink-2">{message}</p>}

                    {draft && (
                        <button type="button" onClick={onContinue} className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-white px-4 py-3 text-left shadow-card hover:border-sea">
                            <span className="flex flex-col">
                                <span className="text-sm font-bold">Continue “{draft.title}”</span>
                                <span className="text-xs text-muted">{draft.count} stop{draft.count === 1 ? '' : 's'} saved in this browser</span>
                            </span>
                            <ArrowRight size={18} className="text-sea" aria-hidden="true" />
                        </button>
                    )}

                    <div className="flex flex-col gap-3.5">
                        <h2 className="m-0 text-sm font-semibold text-muted">How do you want to start?</h2>
                        <div className="grid w-full gap-4 sm:grid-cols-2">
                            <Card primary art={<PhotosArt />} title="FROM YOUR PHOTOS" line="Drop them in, we map the trip" onClick={() => fileRef.current?.click()} />
                            <Card art={<PlanArt />} title="PLAN IT YOURSELF" line="Pick each stop on the map" onClick={onPlan} />
                        </div>
                        <input
                            ref={fileRef}
                            type="file"
                            accept="image/*,video/*"
                            multiple
                            hidden
                            aria-label="Trip photos and videos"
                            onChange={(e) => { const files = [...e.target.files]; e.target.value = ''; if (files.length) onPhotos(files); }}
                        />
                    </div>

                    <ol id="how" className="m-0 grid list-none grid-cols-1 gap-5 border-t border-line p-0 pt-6 sm:grid-cols-3">
                        {[
                            ['01', 'Add your trip', 'From your photos and videos, or place by place.'],
                            ['02', 'Check the stops', 'Rename places, change travel modes, move photos.'],
                            ['03', 'Style and download', 'Pick a map style and save the video.'],
                        ].map(([n, t, d]) => (
                            <li key={n} className="flex flex-col gap-1">
                                <span className="text-[13px] font-bold text-sea">{n}</span>
                                <span className="text-[15px] font-semibold">{t}</span>
                                <span className="text-sm leading-normal text-muted">{d}</span>
                            </li>
                        ))}
                    </ol>
                </div>
                <SamplePhone />
            </main>

            {dragging && (
                <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center bg-sea/15 backdrop-blur-[2px]">
                    <div className="rounded-2xl border-2 border-dashed border-sea bg-white px-8 py-6 text-lg font-bold text-sea shadow-lift">Drop your trip's photos and videos</div>
                </div>
            )}
        </div>
    );
}
