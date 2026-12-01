// Design your reel: a live preview and tabs for the style presets, size and layout,
// map style, photo look and entrance, font and place tags, frames, extras and sound.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Player } from '@remotion/player';
import {
    ArrowLeft, ArrowRight, Film, Image as ImageIcon, Loader2, Map as MapIcon, Mic, Music, SlidersHorizontal,
    Square, Star, Type, Upload,
} from 'lucide-react';
import { TravelReel } from './TravelReel';
import { REEL, buildTimeline, makeView, SIZES } from './geo';
import { loadWorld } from './world';
import { THEMES } from './themes';
import { ENTRANCES, FONTS, LOOKS, PHOTO_FRAMES, PRESETS, STORY_FRAMES, TAGS, presetOf, summaryOf } from './design';
import { LookFilters } from './reelParts';
import { lookFilter } from './reelStyle';
import { reelStops, samplePhoto } from './reelInput';
import { addTake, decodeAudio, fmtTime, reelSound, withMusic, withoutMusic } from './soundModel';
import Logo from './ui/Logo';
import Stepper from './ui/Stepper';
import SoundTimeline from './ui/SoundTimeline';

const TABS = [
    { key: 'styles', label: 'Styles', icon: Star },
    { key: 'format', label: 'Size & layout', icon: Square },
    { key: 'map', label: 'Map', icon: MapIcon },
    { key: 'photos', label: 'Photos', icon: ImageIcon },
    { key: 'text', label: 'Text', icon: Type },
    { key: 'frame', label: 'Frame', icon: Film },
    { key: 'extras', label: 'Extras', icon: SlidersHorizontal },
    { key: 'sound', label: 'Sound', icon: Music },
];

const ring = (on) => (on ? 'border-2 border-sea shadow-[0_0_0_4px_#e6f4f8]' : 'border border-line hover:border-line-2');
const H = ({ children, note }) => (
    <p className="m-0 flex items-baseline justify-between gap-2 text-xs font-bold tracking-[0.08em] text-muted">
        {children}{note && <span className="text-xs font-medium tracking-normal">{note}</span>}
    </p>
);

// A small sample photo with a look applied (the -s filters are tuned for thumbnails)
const Thumb = ({ src, look, className = '' }) => (
    <span className={`relative block overflow-hidden bg-[linear-gradient(135deg,#7fb3c8,#e9d8a6)] ${className}`}>
        {src && <img src={src} alt="" className="h-full w-full object-cover" style={{ filter: look === 'film' ? lookFilter('film') : look && look !== 'natural' ? `url(#lk-${look}-s)` : undefined }} />}
        {look === 'film' && <span className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_55%,rgba(40,20,0,0.42))]" />}
        {look === 'comic' && <span className="absolute inset-0 bg-[radial-gradient(circle,rgba(0,0,0,0.28)_1.1px,transparent_1.5px)] bg-[length:5px_5px] mix-blend-multiply" />}
    </span>
);

const MapSwatch = ({ t, className = '' }) => (
    <svg viewBox="0 0 120 64" className={className} aria-hidden="true">
        <rect width="120" height="64" fill={t.sea} />
        <path d="M0 40 C24 28 40 46 62 32 S100 16 120 22 V64 H0 Z" fill={t.land} stroke={t.landStroke || 'none'} strokeWidth={t.landStroke ? 2 : 0} />
        <path d="M14 52 C34 38 58 46 92 20" fill="none" stroke="#ef5b6f" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="92" cy="20" r="6" fill={t.accent} stroke="#fff" strokeWidth="2" />
    </svg>
);

const Toggle = ({ on, onClick, label, note }) => (
    <button type="button" role="switch" aria-checked={on} onClick={onClick} className="flex w-full items-center gap-3 rounded-xl border border-line bg-white px-3 py-2.5 text-left">
        <span className="flex flex-1 flex-col"><span className="text-sm font-bold">{label}</span>{note && <span className="text-xs text-muted">{note}</span>}</span>
        <span className={`relative h-[22px] w-10 shrink-0 rounded-full transition-colors ${on ? 'bg-sea' : 'bg-line-2'}`}>
            <span className={`absolute left-0.5 top-0.5 h-[18px] w-[18px] rounded-full bg-white shadow transition-transform ${on ? 'translate-x-[18px]' : ''}`} />
        </span>
    </button>
);

const Slider = ({ label, value, onChange, text, note }) => (
    <label className="flex flex-col gap-1">
        <span className="flex justify-between text-[13px] font-bold">{label}<span className="font-semibold text-muted">{text ?? `${value}%`}</span></span>
        <input type="range" min="0" max="100" value={value} onChange={(e) => onChange(+e.target.value)} className="w-full accent-[#1f7a99]" />
        {note && <span className="text-[11.5px] text-muted">{note}</span>}
    </label>
);

// Mini pictures of each frame style
const FrameArt = ({ kind, photo }) => {
    const img = <Thumb src={photo} className="h-[52px] w-[44px]" />;
    const wrap = {
        polaroid: 'bg-[#fbf4e4] p-1 pb-3 rotate-3 shadow-md rounded-[3px]',
        postcard: 'bg-[#fffdf7] p-1 -rotate-2 shadow-md',
        film: 'bg-[#121212] px-1 py-2.5 shadow-md',
        rounded: 'rounded-[10px] border-[3px] border-white shadow-md overflow-hidden',
        taped: 'bg-white p-1 -rotate-3 shadow-md',
        bleed: 'shadow-md',
        border: 'bg-[#fbf7ef] p-1.5 shadow-md',
        inset: 'bg-[#e4ebf2] p-1.5 shadow-md [&>span]:rounded-lg',
    }[kind];
    return (
        <span className={`relative block ${wrap}`}>
            {img}
            {kind === 'postcard' && <span className="absolute -right-1.5 -top-1.5 h-4 w-3.5 rotate-6 border-[1.5px] border-dashed border-white bg-[#ef5b6f]" />}
            {kind === 'taped' && <span className="absolute -left-2 top-0.5 h-2 w-6 -rotate-[38deg] bg-[rgba(240,195,78,0.8)]" />}
            {kind === 'film' && <span className="absolute inset-x-1 top-1 h-[3px] bg-[repeating-linear-gradient(90deg,#f4f1ea_0_4px,transparent_4px_8px)]" />}
            {kind === 'film' && <span className="absolute inset-x-1 bottom-1 h-[3px] bg-[repeating-linear-gradient(90deg,#f4f1ea_0_4px,transparent_4px_8px)]" />}
        </span>
    );
};

const TAG_SAMPLE = {
    glass: 'rounded-lg bg-[rgba(16,24,40,0.58)] px-2 py-1 text-white',
    stamp: 'rounded-[3px] border-2 border-white px-1.5 py-0.5 uppercase tracking-wide text-white -rotate-3',
    plain: 'text-white [text-shadow:0_2px_8px_rgba(0,0,0,0.8)]',
    label: 'rounded-[2px] bg-[#f0c34e] px-2 py-1 text-ink -rotate-2 shadow',
};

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

export default function DesignView({ trip, design, setDesign, sound, setSound, onBack, onNext, onHome }) {
    const { title, setTitle, stops, routes, keys, fromPhotos } = trip;
    const [tab, setTab] = useState('styles');
    const wideScreen = useWide();
    const [ready, setReady] = useState(false);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(''); // reading a song or a take
    const [frame, setFrame] = useState(0);
    const [playing, setPlaying] = useState(false);
    const [recording, setRecording] = useState(false);
    const playerRef = useRef(null);
    const recRef = useRef(null);
    const musicInput = useRef(null);
    const takeInput = useRef(null);
    const fps = REEL.fps;
    const d = design;
    const set = (patch) => setDesign({ ...d, ...patch });
    const story = d.layout === 'story';
    const photo = useMemo(() => samplePhoto(stops), [stops]);
    const preset = presetOf(d);

    useEffect(() => {
        loadWorld().then(() => setReady(true)).catch(() => setError('Could not load the world map.'));
    }, []);

    // ---- The preview ----
    const view = useMemo(() => makeView(d.size, d.layout), [d.size, d.layout]);
    const rStops = useMemo(() => reelStops(stops, routes, keys), [stops, routes, keys]);
    const timeline = useMemo(() => buildTimeline(rStops, { view, intro: d.intro }), [rStops, view, d.intro]);
    const duration = timeline.durationInFrames;
    const reelSec = duration / fps;
    const rSound = useMemo(() => reelSound(sound), [sound]);
    const inputProps = useMemo(() => ({ title, stops: rStops, design: d, sound: rSound }), [title, rStops, d, rSound]);
    // Outside the Sound tab, loop the arrival at the first stop with photos
    const loop = useMemo(() => {
        if (tab === 'sound') return null;
        const seg = timeline.segments.find((s) => s.type === 'stop' && s.photos.length) || timeline.segments.find((s) => s.type === 'stop');
        if (!seg) return null;
        return { in: Math.max(0, seg.start - 24), out: Math.min(duration - 1, seg.start + seg.dur - 1) };
    }, [tab, timeline, duration]);

    useEffect(() => {
        const p = playerRef.current;
        if (!p) return undefined;
        const onFrame = (e) => setFrame(e.detail.frame);
        const onPlay = () => setPlaying(true);
        const onPause = () => setPlaying(false);
        p.addEventListener('frameupdate', onFrame);
        p.addEventListener('play', onPlay);
        p.addEventListener('pause', onPause);
        return () => {
            p.removeEventListener('frameupdate', onFrame);
            p.removeEventListener('play', onPlay);
            p.removeEventListener('pause', onPause);
        };
    }, [ready, tab, d.size]);
    useEffect(() => { if (loop && playerRef.current) playerRef.current.seekTo(loop.in); }, [loop]);

    // ---- Sound edits, with Undo ----
    const soundRef = useRef(sound);
    useLayoutEffect(() => { soundRef.current = sound; }, [sound]);
    const hist = useRef([]);
    const [, bump] = useState(0);
    const commit = useCallback((next, before) => {
        if (next === 'undo') {
            const prev = hist.current.pop();
            if (prev) setSound(prev);
            bump((n) => n + 1);
            return;
        }
        if (next === null) { hist.current.push(before); bump((n) => n + 1); return; }
        const cur = soundRef.current;
        const val = typeof next === 'function' ? next(cur) : next;
        if (val === cur) return;
        hist.current = [...hist.current, cur].slice(-40);
        setSound(val);
    }, [setSound]);
    commit.canUndo = hist.current.length > 0;
    const update = useCallback((fn) => setSound((cur) => fn(cur)), [setSound]);
    const setS = (patch) => setSound({ ...sound, ...patch });

    const addMusicFile = async (file) => {
        if (!file) return;
        setBusy('Reading the song…');
        setError('');
        try {
            const { dur, peaks } = await decodeAudio(file);
            const music = { url: URL.createObjectURL(file), name: file.name, dur, peaks };
            if (soundRef.current.music) URL.revokeObjectURL(soundRef.current.music.url);
            commit(withMusic(soundRef.current, music, reelSec));
        } catch {
            setError('That file could not be read as audio. Try an MP3, M4A or WAV.');
        } finally {
            setBusy('');
        }
    };
    const addTakeBlob = async (blob, name, at) => {
        setBusy('Reading the voice-over…');
        try {
            const { dur, peaks } = await decodeAudio(blob);
            const start = Math.max(0, Math.min(at, reelSec - Math.min(dur, reelSec)));
            commit(addTake(soundRef.current, { url: URL.createObjectURL(blob), name, dur: Math.min(dur, reelSec), at: start, peaks }));
        } catch {
            setError('That voice-over could not be read as audio.');
        } finally {
            setBusy('');
        }
    };
    const toggleRecord = async () => {
        if (recording) {
            recRef.current?.stop();
            return;
        }
        setError('');
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const mr = new MediaRecorder(stream);
            const chunks = [];
            const at = frame / fps;
            mr.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
            mr.onstop = () => {
                stream.getTracks().forEach((tr) => tr.stop());
                setRecording(false);
                const p = playerRef.current;
                p?.pause();
                p?.unmute();
                if (chunks.length) addTakeBlob(new Blob(chunks, { type: mr.mimeType || 'audio/webm' }), `Take ${soundRef.current.takes.length + 1}`, at);
            };
            recRef.current = mr;
            mr.start();
            setRecording(true);
            // Play the reel without sound so you can talk over it
            const p = playerRef.current;
            p?.mute();
            p?.play();
        } catch {
            setError('Allow the microphone to record a voice-over, or add a recording as a file.');
        }
    };

    // ---- Layout of the preview ----
    const soundTab = tab === 'sound';
    const vertical = d.size === 'v';
    const previewStyle = vertical
        ? { height: soundTab ? 'min(40vh, 340px)' : 'min(70vh, 640px)', aspectRatio: '9 / 16' }
        : { width: soundTab ? 'min(100%, 560px)' : 'min(100%, 720px)', aspectRatio: '16 / 9' };

    const player = ready ? (
        <Player
            ref={playerRef}
            component={TravelReel}
            inputProps={inputProps}
            durationInFrames={duration}
            fps={fps}
            compositionWidth={SIZES[d.size].w}
            compositionHeight={SIZES[d.size].h}
            style={{ width: '100%', height: '100%' }}
            controls={!soundTab}
            loop
            autoPlay={!soundTab}
            inFrame={loop?.in ?? null}
            outFrame={loop?.out ?? null}
            acknowledgeRemotionLicense
        />
    ) : (
        <div className="flex h-full w-full items-center justify-center bg-white text-muted">
            <Loader2 className="animate-spin" aria-hidden="true" /> <span className="ml-2">Loading map…</span>
        </div>
    );

    // ---- Panels ----
    const panels = {
        styles: (
            <div className="flex flex-col gap-3">
                <H note="One tap sets everything">STYLES</H>
                {PRESETS.map((p) => (
                    <button key={p.key} type="button" onClick={() => set(p.v)} className={`flex items-center gap-3 rounded-[14px] bg-white p-2 text-left ${ring(preset?.key === p.key)}`}>
                        <Thumb src={photo} look={p.v.look} className="h-14 w-14 shrink-0 rounded-[10px]" />
                        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                            <span className="leading-none text-ink" style={{ fontFamily: FONTS[p.v.font].css, fontWeight: FONTS[p.v.font].weight, fontSize: 20 * FONTS[p.v.font].scale, textTransform: FONTS[p.v.font].upper ? 'uppercase' : 'none' }}>{p.name}</span>
                            <span className="text-xs text-muted">{p.desc}</span>
                        </span>
                        <MapSwatch t={THEMES[p.v.theme]} className="h-7 w-10 shrink-0 rounded-md" />
                    </button>
                ))}
                <p className="m-0 text-xs text-muted">A style is a starting point. Change any part in the other tabs and it shows as Custom.</p>
            </div>
        ),
        format: (
            <div className="flex flex-col gap-3">
                <H>SIZE</H>
                <div className="flex gap-2.5">
                    {[['v', 'Vertical 9:16', 'Reels, Shorts, Stories', 'h-[60px] w-[34px]'], ['w', 'Wide 16:9', 'YouTube, TV, laptop', 'h-[54px] w-24 my-[3px]']].map(([k, label, note, shape]) => (
                        <button key={k} type="button" aria-pressed={d.size === k} onClick={() => set({ size: k })} className={`flex flex-1 flex-col items-center gap-2 rounded-[14px] bg-white px-2 py-3.5 ${ring(d.size === k)}`}>
                            <span className={`rounded-[5px] border-2 border-ink-2 bg-[#dbe7f3] ${shape}`} />
                            <span className="text-sm font-extrabold">{label}</span>
                            <span className="text-[11px] text-muted">{note}</span>
                        </button>
                    ))}
                </div>
                <H>LAYOUT</H>
                <div className="flex gap-2.5">
                    {[['story', 'Map story', 'The map leads, photos pop up on it'], ['photo', 'Photo + map', vertical ? 'Photo on top, map in the bottom 20%' : 'Photo on the left, map in a column']].map(([k, label, note]) => (
                        <button key={k} type="button" aria-pressed={d.layout === k} onClick={() => set({ layout: k })} className={`flex flex-1 flex-col gap-2 rounded-[14px] bg-white p-2.5 text-left ${ring(d.layout === k)}`}>
                            <span className="flex h-24 items-center justify-center rounded-[10px] bg-[#f2f6f9]">
                                {k === 'story' ? (
                                    <span className="relative h-[84px] w-12 overflow-hidden rounded-md bg-[#dbe7f3] shadow">
                                        <span className="absolute inset-x-1.5 top-1.5 h-[3px] rounded bg-[#d99a00]" />
                                        <span className="absolute left-2.5 top-6 rotate-3 bg-[#fbf4e4] p-0.5 pb-1.5 shadow"><Thumb src={photo} className="h-[26px] w-6" /></span>
                                    </span>
                                ) : (
                                    <span className="relative h-[84px] w-12 overflow-hidden rounded-md bg-[#e4ebf2] shadow">
                                        <Thumb src={photo} className="absolute inset-x-0 top-0 h-[67px]" />
                                        <span className="absolute inset-x-0 top-[67px] h-0.5 bg-[#ef5b6f]" />
                                        <span className="absolute left-[21px] top-[74px] h-1.5 w-1.5 rounded-full bg-[#d99a00]" />
                                    </span>
                                )}
                            </span>
                            <span className="text-sm font-extrabold">{label}</span>
                            <span className="-mt-1.5 text-[11px] text-muted">{note}</span>
                        </button>
                    ))}
                </div>
                <p className="m-0 text-xs leading-relaxed text-muted">In Photo + map, the map takes the whole frame while you travel between stops, then makes room for the photos.</p>
            </div>
        ),
        map: (
            <div className="flex flex-col gap-3">
                <H>MAP STYLE</H>
                <div className="grid grid-cols-2 gap-2.5 md:grid-cols-2">
                    {Object.entries(THEMES).map(([k, t]) => (
                        <button key={k} type="button" aria-pressed={d.theme === k} onClick={() => set({ theme: k })} className={`flex flex-col gap-1.5 rounded-[14px] bg-white p-1.5 pb-2.5 text-left text-[13px] font-bold ${ring(d.theme === k)}`}>
                            <MapSwatch t={t} className="w-full rounded-[9px]" />
                            <span className="px-1">{t.label}</span>
                        </button>
                    ))}
                </div>
                <p className="m-0 text-xs text-muted">Route colours stay the same in every style, so car, train, ferry and flight are always easy to tell apart.</p>
            </div>
        ),
        photos: (
            <div className="flex flex-col gap-3">
                <H note="Clips too">PHOTO &amp; VIDEO LOOK</H>
                <div className="grid grid-cols-3 gap-x-2.5 gap-y-3 sm:grid-cols-5 md:grid-cols-3">
                    {Object.entries(LOOKS).map(([k, l]) => (
                        <button key={k} type="button" aria-pressed={d.look === k} onClick={() => set({ look: k })} className={`flex flex-col items-center gap-1.5 text-xs font-bold ${d.look === k ? 'text-ink' : 'text-ink-3'}`}>
                            <span className={`relative block aspect-square w-full overflow-hidden rounded-xl ${d.look === k ? 'outline outline-[3px] outline-offset-2 outline-sea' : 'outline outline-1 outline-[rgba(16,24,40,0.08)]'}`}>
                                <Thumb src={photo} look={k} className="h-full w-full" />
                                {k === 'film' && <span className="absolute left-1 top-1 rounded-full bg-sea px-1.5 text-[9px] font-extrabold text-white">BEST</span>}
                            </span>
                            {l.label}
                        </button>
                    ))}
                </div>
                <H>HOW PHOTOS ARRIVE</H>
                <div className="flex gap-1 rounded-xl bg-[#eef1f4] p-1">
                    {Object.entries(ENTRANCES).map(([k, e]) => (
                        <button key={k} type="button" aria-pressed={d.entrance === k} onClick={() => set({ entrance: k })} className={`min-h-[42px] flex-1 rounded-[9px] text-[13px] font-bold ${d.entrance === k ? 'bg-white text-ink shadow-sm' : 'text-ink-3'}`}>{e.label}</button>
                    ))}
                </div>
                <p className="m-0 text-xs leading-relaxed text-muted">{ENTRANCES[d.entrance].note}. Watercolour, Sketch and Comic are drawn on every frame of a clip, so saving takes longer with them.</p>
            </div>
        ),
        text: (
            <div className="flex flex-col gap-3">
                <H>TRIP NAME</H>
                <input value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Trip name" maxLength={60} className="rounded-[10px] border border-line-2 bg-white px-3 py-2.5 text-[15px] font-bold text-ink outline-none focus:border-sea" />
                <H>FONT</H>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-2">
                    {Object.entries(FONTS).map(([k, f]) => (
                        <button key={k} type="button" aria-pressed={d.font === k} onClick={() => set({ font: k })} className={`flex flex-col items-start gap-1 rounded-xl bg-white px-3 py-2.5 text-left ${ring(d.font === k)}`}>
                            <span className="truncate leading-tight" style={{ fontFamily: f.css, fontWeight: f.weight, fontSize: 22 * f.scale, textTransform: f.upper ? 'uppercase' : 'none' }}>{stops[0]?.name?.split(',')[0] || 'Kyoto'}</span>
                            <span className="text-[11px] font-semibold text-muted">{f.label} · {f.note}</span>
                        </button>
                    ))}
                </div>
                <H>PLACE TAG</H>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-2">
                    {Object.entries(TAGS).map(([k, t]) => (
                        <button key={k} type="button" aria-pressed={d.tag === k} onClick={() => set({ tag: k })} className={`flex flex-col gap-1.5 rounded-xl bg-white p-1.5 pb-2 text-left text-xs font-bold ${ring(d.tag === k)}`}>
                            <span className="relative block h-16 overflow-hidden rounded-lg bg-ink">
                                <Thumb src={photo} className="h-full w-full opacity-90" />
                                <span className={`absolute bottom-2 left-2 whitespace-nowrap text-[11px] font-extrabold ${TAG_SAMPLE[k]}`}>{stops[1]?.name?.split(',')[0] || 'Place'}</span>
                            </span>
                            <span className="px-0.5">{t.label}</span>
                        </button>
                    ))}
                </div>
            </div>
        ),
        frame: (
            <div className="flex flex-col gap-3">
                <H note={story ? 'How each photo sits on the map' : 'How the photo fills its area'}>FRAME STYLE</H>
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5 md:grid-cols-3">
                    {Object.entries(story ? STORY_FRAMES : PHOTO_FRAMES).map(([k, f]) => {
                        const on = story ? d.frame === k : d.pframe === k;
                        return (
                            <button key={k} type="button" aria-pressed={on} onClick={() => set(story ? { frame: k } : { pframe: k })} className={`flex flex-col items-center gap-2 rounded-xl bg-white px-1.5 pb-2.5 pt-3 text-xs font-bold ${ring(on)}`}>
                                <span className="flex h-[76px] items-center justify-center"><FrameArt kind={story ? k : (k === 'film' ? 'film' : k)} photo={photo} /></span>
                                {f.label}
                            </button>
                        );
                    })}
                </div>
                <p className="m-0 text-xs leading-relaxed text-muted">The choices follow the layout: framed prints for Map story, edges for Photo + map.</p>
            </div>
        ),
        extras: (
            <div className="flex flex-col gap-2">
                <H>WHAT THE REEL SHOWS</H>
                <Toggle on={d.intro} onClick={() => set({ intro: !d.intro })} label="Title card at the start" note="The trip name over the whole route" />
                {story && <Toggle on={d.bars} onClick={() => set({ bars: !d.bars })} label="Stop progress" note="The bar of stops under the title" />}
                <Toggle on={d.stats} onClick={() => set({ stats: !d.stats })} label="Distance counter" note="Kilometres travelled, counting up" />
                <Toggle on={d.dates} onClick={() => set({ dates: !d.dates })} label="Dates on place tags" note="From your photos, when they have one" />
                <Toggle on={d.outro} onClick={() => set({ outro: !d.outro })} label="Ending with best shots" note="The first photo of each stop on the last screen" />
            </div>
        ),
        sound: (
            <div className="flex flex-col gap-3.5">
                <input ref={musicInput} type="file" accept="audio/*,.mp3,.m4a,.wav,.aac,.ogg" className="hidden" onChange={(e) => { addMusicFile(e.target.files?.[0]); e.target.value = ''; }} />
                <input ref={takeInput} type="file" accept="audio/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) addTakeBlob(f, f.name, frame / fps); e.target.value = ''; }} />
                <H>MUSIC</H>
                {!sound.music ? (
                    <button
                        type="button"
                        onClick={() => musicInput.current?.click()}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => { e.preventDefault(); addMusicFile(e.dataTransfer.files?.[0]); }}
                        className="flex flex-col items-center gap-1.5 rounded-[14px] border-[1.5px] border-dashed border-[#b2ccd6] bg-[#f6fafb] px-3 py-5 text-sea-deep"
                    >
                        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-sea text-white"><Music size={20} aria-hidden="true" /></span>
                        <span className="text-[15px] font-extrabold text-ink">Add a song</span>
                        <span className="text-xs text-muted">Drop an MP3, M4A or WAV here, or choose one</span>
                    </button>
                ) : (
                    <>
                        <div className="flex items-center gap-3 rounded-[14px] border border-line px-3 py-2.5">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-sea-soft text-sea"><Music size={20} aria-hidden="true" /></span>
                            <span className="flex min-w-0 flex-1 flex-col"><span className="truncate text-sm font-extrabold">{sound.music.name}</span><span className="text-xs text-muted">{fmtTime(sound.music.dur)} · {sound.sections.length} {sound.sections.length === 1 ? 'piece' : 'pieces'} in the reel</span></span>
                            <button type="button" onClick={() => musicInput.current?.click()} className="text-xs font-bold text-sea">Replace</button>
                            <button type="button" onClick={() => { URL.revokeObjectURL(sound.music.url); commit(withoutMusic(sound)); }} className="text-xs font-bold text-danger">Remove</button>
                        </div>
                        <Slider label="Music volume" value={sound.mvol} onChange={(v) => setS({ mvol: v })} />
                        <Toggle on={sound.fadeIn} onClick={() => setS({ fadeIn: !sound.fadeIn })} label="Fade in" note="Over the first 2 seconds" />
                        <Toggle on={sound.fadeOut} onClick={() => setS({ fadeOut: !sound.fadeOut })} label="Fade out" note="Over the last 2 seconds" />
                    </>
                )}
                <H>VOICE-OVER</H>
                <div className="flex gap-2">
                    <button type="button" onClick={toggleRecord} className={`flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-[10px] text-[13px] font-bold ${recording ? 'bg-danger text-white' : 'border border-[#fecdca] bg-[#fff1f0] text-danger'}`}>
                        <Mic size={16} aria-hidden="true" />{recording ? 'Stop recording' : 'Record'}
                    </button>
                    <button type="button" onClick={() => takeInput.current?.click()} className="flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-[10px] border border-line-2 bg-white text-[13px] font-bold">
                        <Upload size={16} aria-hidden="true" />Add a file
                    </button>
                </div>
                <span className="text-[11.5px] leading-snug text-muted">Move the playhead to where you want to talk, then record. The reel plays without sound while you talk.</span>
                <Slider label="Voice volume" value={sound.vvol} onChange={(v) => setS({ vvol: v })} />
                <Toggle on={sound.duck} onClick={() => setS({ duck: !sound.duck })} label="Lower the music while you talk" note="The music dips under each take" />
                <H>SOUND FROM YOUR CLIPS</H>
                <Slider label="Clip sound" value={sound.cvol} onChange={(v) => setS({ cvol: v })} text={sound.cvol ? `${sound.cvol}%` : 'Off'} note="The sound recorded with your videos. 0 turns it off." />
            </div>
        ),
    };

    const timelineEl = soundTab && (
        <SoundTimeline
            sound={sound} commit={commit} update={update} reelSec={reelSec} segments={timeline.segments} stops={stops} fps={fps}
            frame={frame} playing={playing}
            onSeek={(s) => playerRef.current?.seekTo(Math.round(s * fps))}
            onToggle={() => playerRef.current?.toggle()}
            onAddMusic={() => musicInput.current?.click()}
        />
    );

    const notes = (
        <>
            {busy && <p className="m-0 flex items-center gap-2 text-sm text-ink-3" aria-live="polite"><Loader2 size={16} className="animate-spin" aria-hidden="true" />{busy}</p>}
            {error && <p role="alert" className="m-0 rounded-xl bg-[#fef3f2] p-3 text-sm text-danger">{error}</p>}
        </>
    );

    const cta = (wideBtn) => (
        <button type="button" onClick={onNext} className={`group flex items-center justify-between gap-3 rounded-full bg-sea py-1.5 pl-5 pr-1.5 font-bold text-white shadow-cta ${wideBtn ? 'w-full py-2' : ''}`}>
            Make my reel
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-sea"><ArrowRight size={18} aria-hidden="true" /></span>
        </button>
    );

    return (
        <div className="flex min-h-screen flex-col bg-canvas md:h-screen">
            <LookFilters k={0.12} suffix="-s" />
            <header className="flex shrink-0 items-center justify-between gap-3 border-b border-line bg-white px-4 py-2.5 md:px-6">
                <div className="flex items-center gap-2">
                    <button type="button" onClick={onBack} aria-label="Back to the trip" className="flex h-10 w-10 items-center justify-center rounded-full bg-[#f2f4f7] text-ink md:hidden"><ArrowLeft size={18} /></button>
                    <span className="hidden md:block"><Logo small onClick={onHome} /></span>
                    <span className="flex flex-col md:hidden"><span className="text-[15px] font-extrabold">Design your reel</span><span className="text-[11px] text-muted">{preset ? `${preset.name} style` : 'Custom style'}</span></span>
                </div>
                <Stepper steps={fromPhotos ? ['Add files', 'Review trip', 'Design', 'Reel'] : ['Plan trip', 'Design', 'Reel']} current={fromPhotos ? 2 : 1} />
                <div className="hidden items-center gap-4 md:flex">
                    <button type="button" onClick={onBack} className="flex items-center gap-1.5 text-sm font-semibold text-ink-2 hover:text-ink"><ArrowLeft size={16} aria-hidden="true" /> Back to the trip</button>
                    {cta(false)}
                </div>
            </header>

            <div className="flex min-h-0 flex-1 flex-col md:flex-row">
                {/* Tabs: a rail on wide screens, a row of chips on phones */}
                <nav aria-label="Design sections" className="hidden w-[92px] shrink-0 flex-col items-center gap-1 overflow-y-auto border-r border-line bg-white py-3.5 md:flex">
                    {TABS.map(({ key, label, icon: Icon }) => (
                        <button key={key} type="button" aria-current={tab === key ? 'page' : undefined} onClick={() => setTab(key)} className={`flex w-[76px] flex-col items-center gap-1 rounded-xl py-2.5 text-[11px] font-bold ${tab === key ? 'bg-sea-soft text-sea-deep' : 'text-ink-3 hover:bg-[#f6fafb]'}`}>
                            <Icon size={21} aria-hidden="true" />{label}
                        </button>
                    ))}
                </nav>

                <main className="order-first flex min-w-0 flex-col items-center justify-center gap-4 bg-[radial-gradient(circle_at_50%_40%,#ffffff,#eef1f4_70%)] px-4 py-4 md:order-last md:flex-1 md:overflow-y-auto md:py-6">
                    <div className={`shrink-0 overflow-hidden bg-ink p-1.5 shadow-[0_30px_60px_rgba(16,24,40,0.22)] ${vertical ? 'rounded-[26px]' : 'w-full max-w-[740px] rounded-2xl'}`}>
                        <div className={`overflow-hidden ${vertical ? 'rounded-[20px]' : 'rounded-[10px]'}`} style={vertical ? { ...previewStyle, maxHeight: soundTab ? 340 : undefined } : { ...previewStyle, width: '100%' }}>
                            {player}
                        </div>
                    </div>
                    {wideScreen && timelineEl && <div className="w-full max-w-[860px]">{timelineEl}</div>}
                    {!soundTab && (
                        <div className="hidden flex-col items-center gap-1 text-center md:flex">
                            <span className="text-[13px] font-bold text-ink-2">{summaryOf(d).slice(1).join(' · ')}</span>
                            <span className="text-xs text-muted">Showing the arrival at your first stop. The whole reel plays on the next step.</span>
                        </div>
                    )}
                </main>

                <section className="flex min-h-0 w-full flex-col border-line bg-white md:w-[392px] md:shrink-0 md:border-r">
                    <div className="flex gap-1.5 overflow-x-auto border-b border-[#f2f4f7] px-3.5 py-2.5 md:hidden">
                        {TABS.map(({ key, label }) => (
                            <button key={key} type="button" aria-current={tab === key ? 'page' : undefined} onClick={() => setTab(key)} className={`min-h-[36px] shrink-0 rounded-full px-3.5 text-[13px] font-bold ${tab === key ? 'bg-sea-soft text-sea-deep' : 'bg-[#f2f4f7] text-ink-3'}`}>{label}</button>
                        ))}
                    </div>
                    <div className="flex flex-col gap-4 px-4 pb-28 pt-4 md:overflow-y-auto md:px-[22px] md:pb-7 md:pt-5">
                        <div className="hidden md:block">
                            <h1 className="m-0 text-2xl font-extrabold tracking-[-0.02em]">Design your reel</h1>
                            <p className="m-0 mt-1 text-sm text-ink-3">Style: <b className="text-ink">{preset ? preset.name : 'Custom'}</b>. Every change shows in the preview.</p>
                        </div>
                        {!wideScreen && timelineEl}
                        {notes}
                        {panels[tab]}
                    </div>
                </section>
            </div>

            <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white px-4 pb-5 pt-3 md:hidden">{cta(true)}</div>
        </div>
    );
}
