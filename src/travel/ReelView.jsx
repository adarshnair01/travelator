// The finished reel: play it, then save it as a video file (in one or both sizes).
import { useEffect, useMemo, useRef, useState } from 'react';
import { Player } from '@remotion/player';
import { ArrowLeft, Download, Film, Loader2, Pencil } from 'lucide-react';
import { TravelReel } from './TravelReel';
import { REEL, SIZES, buildTimeline, makeView } from './geo';
import { loadWorld } from './world';
import { loadDesignFonts, summaryOf } from './design';
import { reelStops } from './reelInput';
import { reelSound } from './soundModel';
import Logo from './ui/Logo';
import Stepper from './ui/Stepper';

async function pickFormat(renderer, withAudio) {
    try {
        const mp4 = await renderer.getEncodableVideoCodecs('mp4');
        const audioOk = !withAudio || (await renderer.getEncodableAudioCodecs('mp4')).includes('aac');
        if (mp4.includes('h264') && audioOk) return { container: 'mp4', videoCodec: 'h264', audioCodec: withAudio ? 'aac' : null, ext: 'mp4' };
    } catch {
        // fall through
    }
    const webm = await renderer.getEncodableVideoCodecs('webm');
    const codec = ['vp9', 'vp8', 'av1'].find((c) => webm.includes(c));
    if (!codec) throw new Error('This browser cannot encode video. Try a recent Chrome, Edge or Safari.');
    return { container: 'webm', videoCodec: codec, audioCodec: withAudio ? 'opus' : null, ext: 'webm' };
}

const SIZE_INFO = {
    v: { label: 'Vertical 9:16', note: '1080 × 1920 · Reels, Shorts, Stories' },
    w: { label: 'Wide 16:9', note: '1920 × 1080 · YouTube, TV, laptop' },
};

export default function ReelView({ title, stops, routes, keys, fromPhotos, onBack, onHome, design, sound }) {
    const [ready, setReady] = useState(false);
    const [both, setBoth] = useState(false);
    const [exporting, setExporting] = useState(null); // { progress, label } while rendering
    const [downloads, setDownloads] = useState([]);
    const [error, setError] = useState('');
    const abortRef = useRef(null);
    const other = design.size === 'v' ? 'w' : 'v';

    const rStops = useMemo(() => reelStops(stops, routes, keys), [stops, routes, keys]);
    const inputFor = (size) => ({ title, stops: rStops, design: { ...design, size }, sound: reelSound(sound, durationFor(size) / REEL.fps) });
    const durationFor = (size) => buildTimeline(rStops, { view: makeView(size, design.layout), intro: design.intro }).durationInFrames;
    const duration = useMemo(() => buildTimeline(rStops, { view: makeView(design.size, design.layout), intro: design.intro }).durationInFrames, [rStops, design]);
    const rSound = useMemo(() => reelSound(sound, duration / REEL.fps), [sound, duration]);
    const inputProps = useMemo(() => ({ title, stops: rStops, design, sound: rSound }), [title, rStops, design, rSound]);
    const photos = stops.reduce((n, s) => n + s.media.filter((m) => m.kind === 'photo').length, 0);
    const clips = stops.reduce((n, s) => n + s.media.filter((m) => m.kind === 'video').length, 0);

    useEffect(() => {
        loadWorld().then(() => setReady(true)).catch(() => setError('Could not load the world map.'));
    }, []);

    // Leaving the page cancels an export in progress and frees the finished files
    const madeUrls = useRef([]);
    useEffect(() => () => {
        abortRef.current?.abort();
        madeUrls.current.forEach((u) => URL.revokeObjectURL(u));
    }, []);

    const startExport = async () => {
        setError('');
        madeUrls.current.forEach((u) => URL.revokeObjectURL(u));
        madeUrls.current = [];
        setDownloads([]);
        const controller = new AbortController();
        abortRef.current = controller;
        const sizes = both ? [design.size, other] : [design.size];
        const made = [];
        try {
            await loadDesignFonts(design);
            const renderer = await import('@remotion/web-renderer');
            const format = await pickFormat(renderer, Boolean(rSound));
            const safe = title.trim().replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'trip';
            for (const [i, size] of sizes.entries()) {
                const label = sizes.length > 1 ? `${SIZE_INFO[size].label} (${i + 1} of ${sizes.length})` : '';
                setExporting({ progress: 0, label });
                const result = await renderer.renderMediaOnWeb({
                    composition: { id: 'travel-reel', component: TravelReel, width: SIZES[size].w, height: SIZES[size].h, fps: REEL.fps, durationInFrames: durationFor(size) },
                    inputProps: inputFor(size),
                    container: format.container,
                    videoCodec: format.videoCodec,
                    ...(rSound ? { audioCodec: format.audioCodec } : { muted: true }),
                    videoBitrate: 'high',
                    signal: controller.signal,
                    licenseKey: 'free-license',
                    onProgress: (p) => setExporting({ progress: p.progress, label }),
                });
                const blob = await result.getBlob();
                const url = URL.createObjectURL(blob);
                madeUrls.current.push(url);
                made.push({ url, name: `${safe}-reel-${size === 'v' ? '9x16' : '16x9'}.${format.ext}`, size: blob.size, label: SIZE_INFO[size].label });
                setDownloads([...made]);
            }
        } catch (e) {
            if (e?.name !== 'AbortError' && !controller.signal.aborted) setError(e?.message || 'Export failed.');
        } finally {
            setExporting(null);
            abortRef.current = null;
        }
    };

    const vertical = design.size === 'v';

    return (
        <div className="min-h-screen bg-canvas">
            <header className="flex items-center justify-between gap-3 border-b border-line bg-white px-4 py-3 sm:px-6">
                <Logo small onClick={onHome} />
                <Stepper steps={fromPhotos ? ['Add files', 'Review trip', 'Design', 'Reel'] : ['Plan trip', 'Design', 'Reel']} current={fromPhotos ? 3 : 2} />
                <button type="button" onClick={onBack} className="flex min-h-[40px] items-center gap-1.5 text-sm font-semibold text-ink-2 hover:text-ink">
                    <ArrowLeft size={16} aria-hidden="true" /> Back to design
                </button>
            </header>
            <div className={`mx-auto flex max-w-6xl flex-col items-center gap-8 px-4 py-6 lg:flex-row lg:items-start lg:justify-center lg:py-10 ${vertical ? '' : 'lg:flex-col lg:items-center'}`}>
                <div className={`w-full shrink-0 overflow-hidden bg-ink p-2 shadow-[0_30px_60px_rgba(16,24,40,0.22)] ${vertical ? 'max-w-[380px] rounded-[28px]' : 'max-w-[860px] rounded-2xl'}`}>
                    <div className={`overflow-hidden ${vertical ? 'rounded-[22px]' : 'rounded-[10px]'}`}>
                        {ready ? (
                            <Player
                                component={TravelReel}
                                inputProps={inputProps}
                                durationInFrames={duration}
                                fps={REEL.fps}
                                compositionWidth={SIZES[design.size].w}
                                compositionHeight={SIZES[design.size].h}
                                style={{ width: '100%', aspectRatio: vertical ? '9 / 16' : '16 / 9' }}
                                controls
                                autoPlay
                                loop
                                acknowledgeRemotionLicense
                            />
                        ) : (
                            <div className={`flex items-center justify-center bg-white text-muted ${vertical ? 'aspect-[9/16]' : 'aspect-video'}`}>
                                <Loader2 className="animate-spin" aria-hidden="true" /> <span className="ml-2">Loading map…</span>
                            </div>
                        )}
                    </div>
                </div>

                <div className={`flex w-full flex-col gap-5 ${vertical ? 'lg:max-w-[460px]' : 'max-w-[860px]'}`}>
                    <div className="flex flex-col gap-1.5">
                        <h1 className="m-0 text-3xl font-extrabold tracking-[-0.02em]">{title}</h1>
                        <p className="m-0 text-ink-3">
                            {stops.length} stops · {photos} photos{clips ? ` · ${clips} clips` : ''} · a {(duration / REEL.fps).toFixed(0)} second reel{rSound ? ' with music' : ''}
                        </p>
                    </div>

                    <div className="flex flex-col gap-2.5 rounded-2xl border border-line bg-white p-4">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-bold tracking-[0.08em] text-muted">YOUR DESIGN</span>
                            <button type="button" onClick={onBack} className="flex items-center gap-1 text-[13px] font-bold text-sea"><Pencil size={14} aria-hidden="true" /> Change</button>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                            {[...summaryOf(design), ...(sound.music ? [`Music: ${sound.music.name}`] : []), ...(rSound?.lyrics ? [`Lyrics: ${rSound.lyrics.style === 'word' ? 'word by word' : 'karaoke line'}`] : [])].map((x) => (
                                <span key={x} className="max-w-full truncate rounded-full bg-[#f2f4f7] px-2.5 py-1 text-xs font-bold text-ink-2">{x}</span>
                            ))}
                        </div>
                    </div>

                    {!exporting && (
                        <div className="flex flex-col gap-2.5">
                            <span className="text-xs font-bold tracking-[0.08em] text-muted">SAVE AS</span>
                            <div className="flex items-center gap-3 rounded-[14px] border-2 border-sea bg-white px-3.5 py-3 shadow-[0_0_0_4px_#e6f4f8]">
                                <span className="flex-1"><b className="text-sm">{SIZE_INFO[design.size].label}</b><br /><span className="text-xs text-muted">{SIZE_INFO[design.size].note}</span></span>
                            </div>
                            <label className="flex cursor-pointer items-center gap-3 rounded-[14px] border border-line bg-white px-3.5 py-3">
                                <input type="checkbox" checked={both} onChange={(e) => setBoth(e.target.checked)} className="h-5 w-5 accent-[#1f7a99]" />
                                <span className="flex-1"><b className="text-sm">Also make the {SIZE_INFO[other].label.toLowerCase()} version</b><br /><span className="text-xs text-muted">{SIZE_INFO[other].note} · the same design</span></span>
                            </label>
                        </div>
                    )}

                    {!exporting && (
                        <button
                            type="button"
                            onClick={startExport}
                            disabled={!ready}
                            className="group flex items-center justify-between gap-3 self-start rounded-full bg-sea py-1.5 pl-5 pr-1.5 font-bold text-white shadow-cta disabled:opacity-50"
                        >
                            <span className="flex items-center gap-2"><Film size={18} aria-hidden="true" /> {downloads.length ? 'Make it again' : both ? 'Create both video files' : 'Create video file'}</span>
                            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-sea"><Download size={18} aria-hidden="true" /></span>
                        </button>
                    )}

                    {exporting && (
                        <div className="flex flex-col gap-2 rounded-2xl bg-white p-4 shadow-card" aria-live="polite">
                            <div className="flex items-center justify-between text-sm font-semibold">
                                <span className="flex items-center gap-2"><Loader2 size={16} className="animate-spin text-sea" aria-hidden="true" /> Rendering your reel{exporting.label ? `: ${exporting.label}` : ''}…</span>
                                <span className="tabular-nums">{Math.round(exporting.progress * 100)}%</span>
                            </div>
                            <div className="h-2 overflow-hidden rounded-full bg-[#f2f4f7]">
                                <div className="h-full rounded-full bg-sea transition-[width]" style={{ width: `${exporting.progress * 100}%` }} />
                            </div>
                            <p className="m-0 text-xs text-muted">Keep this tab open until it finishes.</p>
                            <button type="button" onClick={() => abortRef.current?.abort()} className="self-start text-xs font-bold text-danger hover:underline">Cancel</button>
                        </div>
                    )}

                    {downloads.length > 0 && (
                        <div className="flex flex-col gap-2">
                            {downloads.map((d) => (
                                <a key={d.url} href={d.url} download={d.name} className="inline-flex items-center gap-2 self-start rounded-full bg-sea px-6 py-3 font-bold text-white shadow-cta hover:bg-sea-deep">
                                    <Download size={18} aria-hidden="true" /> {d.label}: {d.name} ({(d.size / 1e6).toFixed(1)} MB)
                                </a>
                            ))}
                        </div>
                    )}

                    {error && <p role="alert" className="m-0 rounded-xl bg-[#fef3f2] p-3 text-sm text-danger">{error}</p>}
                </div>
            </div>
        </div>
    );
}
