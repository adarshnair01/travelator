// The finished reel: play it, pick a map style, and save the video file.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Player } from '@remotion/player';
import { ArrowLeft, Download, Film, Loader2 } from 'lucide-react';
import { TravelReel } from './TravelReel';
import { REEL, buildTimeline } from './geo';
import { loadWorld } from './world';
import { THEMES } from './themes';
import { reelItem } from './media';
import Logo from './ui/Logo';
import Stepper from './ui/Stepper';

async function pickFormat(renderer) {
    try {
        const mp4 = await renderer.getEncodableVideoCodecs('mp4');
        if (mp4.includes('h264')) return { container: 'mp4', videoCodec: 'h264', ext: 'mp4' };
    } catch {
        // fall through
    }
    const webm = await renderer.getEncodableVideoCodecs('webm');
    const codec = ['vp9', 'vp8', 'av1'].find((c) => webm.includes(c));
    if (!codec) throw new Error('This browser cannot encode video. Try a recent Chrome, Edge or Safari.');
    return { container: 'webm', videoCodec: codec, ext: 'webm' };
}

// A small preview of each map style: its sea, land and route colours
const ThemeSwatch = ({ t }) => (
    <svg viewBox="0 0 64 40" className="h-10 w-16 rounded-lg" aria-hidden="true">
        <rect width="64" height="40" fill={t.sea} />
        <path d="M0 26 C14 18 22 30 34 20 S54 10 64 14 V40 H0 Z" fill={t.land} stroke={t.landStroke || 'none'} strokeWidth={t.landStroke ? 1.5 : 0} />
        <path d="M8 32 C20 24 34 30 52 12" fill="none" stroke="#ef5b6f" strokeWidth="3" strokeLinecap="round" />
        <circle cx="52" cy="12" r="4" fill="#f0c34e" stroke={t.landStrokeWidth >= 3 ? '#000' : '#fff'} strokeWidth="1.5" />
    </svg>
);

const ThemePicker = ({ value, onChange }) => (
    <div className="flex flex-col gap-2">
        <p className="m-0 text-xs font-bold tracking-[0.08em] text-muted">MAP STYLE</p>
        <div role="radiogroup" aria-label="Map style" className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {Object.entries(THEMES).map(([key, t]) => (
                <button
                    key={key}
                    type="button"
                    role="radio"
                    aria-checked={value === key}
                    onClick={() => onChange(key)}
                    className={`flex flex-col items-center gap-1 rounded-xl border bg-white p-2 text-xs font-bold transition-colors ${value === key ? 'border-2 border-sea text-ink' : 'border-line text-ink-3 hover:border-line-2'}`}
                >
                    <ThemeSwatch t={t} />
                    {t.label}
                </button>
            ))}
        </div>
    </div>
);

export default function ReelView({ title, stops, routes, keys, fromPhotos, onBack, onHome, theme, onTheme }) {
    const [ready, setReady] = useState(false);
    const [exporting, setExporting] = useState(null); // { progress } while rendering
    const [download, setDownload] = useState(null);
    const [error, setError] = useState('');
    const abortRef = useRef(null);

    const inputProps = useMemo(() => ({
        title,
        theme,
        stops: stops.map((s, i) => ({
            name: s.name, lat: s.lat, lng: s.lng, mode: s.mode,
            route: keys[i] ? routes[keys[i]] || null : null,
            photos: s.media.map(reelItem),
            wayPhotos: i > 0 ? s.wayPhotos.map((p) => p.url) : [],
        })),
    }), [title, stops, theme, routes, keys]);
    const duration = useMemo(() => buildTimeline(inputProps.stops).durationInFrames, [inputProps]);

    useEffect(() => {
        loadWorld().then(() => setReady(true)).catch(() => setError('Could not load the world map.'));
    }, []);

    useEffect(() => () => {
        abortRef.current?.abort();
        if (download) URL.revokeObjectURL(download.url);
    }, [download]);

    const startExport = async () => {
        setError('');
        setDownload(null);
        const controller = new AbortController();
        abortRef.current = controller;
        setExporting({ progress: 0 });
        try {
            // Make sure the comic and manga lettering is loaded before any frame is drawn
            await document.fonts?.load('40px "Bangers"').catch(() => {});
            const renderer = await import('@remotion/web-renderer');
            const format = await pickFormat(renderer);
            const result = await renderer.renderMediaOnWeb({
                composition: { id: 'travel-reel', component: TravelReel, width: REEL.width, height: REEL.height, fps: REEL.fps, durationInFrames: duration },
                inputProps,
                container: format.container,
                videoCodec: format.videoCodec,
                muted: true,
                videoBitrate: 'high',
                signal: controller.signal,
                licenseKey: 'free-license',
                onProgress: (p) => setExporting({ progress: p.progress }),
            });
            const blob = await result.getBlob();
            const safe = title.trim().replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'trip';
            setDownload({ url: URL.createObjectURL(blob), name: `${safe}-reel.${format.ext}`, size: blob.size });
        } catch (e) {
            if (e?.name !== 'AbortError' && !controller.signal.aborted) setError(e?.message || 'Export failed.');
        } finally {
            setExporting(null);
            abortRef.current = null;
        }
    };

    return (
        <div className="min-h-screen bg-canvas">
            <header className="flex items-center justify-between gap-3 border-b border-line bg-white px-4 py-3 sm:px-6">
                <Logo small onClick={onHome} />
                <Stepper steps={fromPhotos ? ['Add files', 'Review trip', 'Reel'] : ['Plan trip', 'Reel']} current={fromPhotos ? 2 : 1} />
                <button type="button" onClick={onBack} className="flex min-h-[40px] items-center gap-1.5 text-sm font-semibold text-ink-2 hover:text-ink">
                    <ArrowLeft size={16} aria-hidden="true" /> Back to editing
                </button>
            </header>
            <div className="mx-auto flex max-w-5xl flex-col items-center gap-8 px-4 py-6 lg:flex-row lg:items-start lg:py-10">
                <div className="w-full max-w-[380px] shrink-0 overflow-hidden rounded-[28px] bg-ink p-2 shadow-[0_30px_60px_rgba(16,24,40,0.22)]">
                    <div className="overflow-hidden rounded-[22px]">
                        {ready ? (
                            <Player
                                component={TravelReel}
                                inputProps={inputProps}
                                durationInFrames={duration}
                                fps={REEL.fps}
                                compositionWidth={REEL.width}
                                compositionHeight={REEL.height}
                                style={{ width: '100%', aspectRatio: '9 / 16' }}
                                controls
                                autoPlay
                                loop
                                acknowledgeRemotionLicense
                            />
                        ) : (
                            <div className="flex aspect-[9/16] items-center justify-center bg-white text-muted">
                                <Loader2 className="animate-spin" aria-hidden="true" /> <span className="ml-2">Loading map…</span>
                            </div>
                        )}
                    </div>
                </div>

                <div className="flex w-full flex-1 flex-col gap-5">
                    <div className="flex flex-col gap-1.5">
                        <h1 className="m-0 text-3xl font-extrabold tracking-[-0.02em]">{title}</h1>
                        <p className="m-0 text-ink-3">
                            {stops.length} stops · {(duration / REEL.fps).toFixed(0)} second reel · 1080 × 1920, ready for Reels, Shorts and Stories.
                        </p>
                    </div>

                    {!exporting && <ThemePicker value={theme} onChange={(k) => { setDownload(null); onTheme(k); }} />}

                    {!exporting && !download && (
                        <button
                            type="button"
                            onClick={startExport}
                            disabled={!ready}
                            className="group flex items-center justify-between gap-3 self-start rounded-full bg-sea py-1.5 pl-5 pr-1.5 font-bold text-white shadow-cta disabled:opacity-50"
                        >
                            <span className="flex items-center gap-2"><Film size={18} aria-hidden="true" /> Create video file</span>
                            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-sea"><Download size={18} aria-hidden="true" /></span>
                        </button>
                    )}

                    {exporting && (
                        <div className="flex flex-col gap-2 rounded-2xl bg-white p-4 shadow-card" aria-live="polite">
                            <div className="flex items-center justify-between text-sm font-semibold">
                                <span className="flex items-center gap-2"><Loader2 size={16} className="animate-spin text-sea" aria-hidden="true" /> Rendering your reel…</span>
                                <span className="tabular-nums">{Math.round(exporting.progress * 100)}%</span>
                            </div>
                            <div className="h-2 overflow-hidden rounded-full bg-[#f2f4f7]">
                                <div className="h-full rounded-full bg-sea transition-[width]" style={{ width: `${exporting.progress * 100}%` }} />
                            </div>
                            <p className="m-0 text-xs text-muted">Keep this tab open until it finishes.</p>
                            <button type="button" onClick={() => abortRef.current?.abort()} className="self-start text-xs font-bold text-danger hover:underline">Cancel</button>
                        </div>
                    )}

                    {download && (
                        <div className="flex flex-wrap items-center gap-3">
                            <a href={download.url} download={download.name} className="inline-flex items-center gap-2 rounded-full bg-sea px-6 py-3 font-bold text-white shadow-cta hover:bg-sea-deep">
                                <Download size={18} aria-hidden="true" /> Download {download.name} ({(download.size / 1e6).toFixed(1)} MB)
                            </a>
                            <button type="button" onClick={startExport} className="text-sm font-semibold text-ink-3 hover:text-ink">Make it again</button>
                        </div>
                    )}

                    {error && <p role="alert" className="m-0 rounded-xl bg-[#fef3f2] p-3 text-sm text-danger">{error}</p>}
                </div>
            </div>
        </div>
    );
}
