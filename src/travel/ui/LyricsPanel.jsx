// Lyrics on the reel: hear the words of the part of the song that plays (Whisper, in the
// browser, as in Lyrics Studio), let the person fix them, and pick how they look.
import { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, Trash2, X } from 'lucide-react';
import { clampStart, fmtTime, partLength } from '../soundModel';
import { needsRun, retext, speechSamples } from '../lyrics/lyricsModel';
import { MODELS } from '../lyrics/models';
import { H, Toggle } from './Controls';

const STYLES = [
    { key: 'karaoke', label: 'Karaoke line', note: 'One line, words light up as they are sung' },
    { key: 'word', label: 'Word by word', note: 'Just the word being sung, big' },
];

export default function LyricsPanel({ sound, setSound, reelSec }) {
    const ly = sound.lyrics;
    const len = partLength(sound, reelSec);
    const start = clampStart(sound, sound.start, reelSec);
    const [job, setJob] = useState(null); // { progress, message } while hearing the song
    const [error, setError] = useState('');
    const [warnings, setWarnings] = useState([]);
    const abort = useRef(null);
    useEffect(() => () => abort.current?.abort(), []);

    const setL = (patch) => setSound((s) => ({ ...s, lyrics: { ...s.lyrics, ...patch } }));
    const model = ly.draft ? 'base' : 'small';
    const stale = needsRun(ly, start, len);

    const run = async () => {
        abort.current?.abort();
        const controller = new AbortController();
        abort.current = controller;
        setError('');
        setWarnings([]);
        setJob({ progress: 0, message: 'Reading the song…' });
        try {
            const samples = await speechSamples(sound.music.url, start, len);
            // Loaded on first use: the romanizer's tables are large
            const { transcribe } = await import('../lyrics/client');
            const result = await transcribe({ samples, model, language: 'auto' }, (p) => setJob({ progress: p.progress, message: p.message }), controller.signal);
            const shift = (t) => +(t + start).toFixed(2);
            const lines = result.lines.map((l) => ({
                start: shift(l.start), end: shift(l.end), text: l.text,
                words: l.words.map((w) => ({ text: w.text, start: shift(w.start), end: shift(w.end) })),
            }));
            // Keep lines already found outside this part (the person may have moved it back and forth)
            setSound((s) => {
                const keep = s.lyrics.lines.filter((l) => l.end <= start || l.start >= start + len);
                const from = s.lyrics.to ? Math.min(s.lyrics.from, start) : start;
                const to = s.lyrics.to ? Math.max(s.lyrics.to, start + len) : start + len;
                const joined = s.lyrics.to && (start > s.lyrics.to || start + len < s.lyrics.from);
                return { ...s, lyrics: { ...s.lyrics, lines: [...keep, ...lines].sort((a, b) => a.start - b.start), from: joined ? start : from, to: joined ? start + len : to } };
            });
            setWarnings(result.warnings);
        } catch (e) {
            if (!controller.signal.aborted) setError(e?.message || 'The lyrics could not be heard.');
        } finally {
            if (abort.current === controller) abort.current = null;
            setJob(null);
        }
    };
    const cancel = () => { abort.current?.abort(); setJob(null); };

    const toggle = () => {
        const on = !ly.on;
        setL({ on });
        if (on && stale && !job) run();
    };

    const edit = (i, text) => setL({ lines: ly.lines.map((l, k) => (k === i ? retext(l, text) : l)) });
    const remove = (i) => setL({ lines: ly.lines.filter((_, k) => k !== i) });
    const shown = ly.lines.map((l, i) => ({ l, i })).filter(({ l }) => l.end > start && l.start < start + len);
    const size = (m) => MODELS[m].download.wasm;

    return (
        <>
            <H note="Heard in your browser">LYRICS</H>
            <Toggle on={ly.on} onClick={toggle} label="Show lyrics on the reel" note="The words of the song, timed to the music" />
            {ly.on && (
                <>
                    <div className="grid grid-cols-2 gap-2">
                        {STYLES.map((s) => (
                            <button key={s.key} type="button" onClick={() => setL({ style: s.key })} aria-pressed={ly.style === s.key}
                                className={`flex flex-col gap-0.5 rounded-xl px-3 py-2.5 text-left ${ly.style === s.key ? 'border-2 border-sea shadow-[0_0_0_4px_#e6f4f8]' : 'border border-line hover:border-line-2'}`}>
                                <span className="text-sm font-bold">{s.label}</span>
                                <span className="text-xs text-muted">{s.note}</span>
                            </button>
                        ))}
                    </div>
                    <Toggle on={ly.draft} onClick={() => setL({ draft: !ly.draft })} label="Faster, rougher" note={`Uses the Draft model (about ${size('base')} the first time instead of ${size('small')})`} />
                    {job ? (
                        <div className="flex flex-col gap-2 rounded-xl border border-line px-3 py-2.5" aria-live="polite">
                            <span className="flex items-center gap-2 text-sm font-semibold text-ink-2">
                                <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                                <span className="flex-1">{job.message}</span>
                                <button type="button" onClick={cancel} className="flex items-center gap-1 text-xs font-bold text-danger"><X size={14} aria-hidden="true" />Cancel</button>
                            </span>
                            <span className="h-1.5 overflow-hidden rounded-full bg-line"><span className="block h-full bg-sea transition-[width]" style={{ width: `${Math.round(job.progress * 100)}%` }} /></span>
                        </div>
                    ) : (
                        (stale || !ly.lines.length) && (
                            <button type="button" onClick={run} className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-sea px-3 py-2.5 text-sm font-extrabold text-white">
                                <Mic size={16} aria-hidden="true" />
                                {ly.lines.length ? 'Find the lyrics for this part' : 'Find the lyrics'}
                            </button>
                        )
                    )}
                    <p className="m-0 text-xs text-muted">The first time downloads a speech model (about {size(model)}); after that it stays in your browser. Nothing is uploaded.</p>
                    {error && <p role="alert" className="m-0 rounded-xl bg-[#fef3f2] p-3 text-sm text-danger">{error}</p>}
                    {warnings.map((w) => <p key={w} className="m-0 rounded-xl bg-[#fffaeb] p-3 text-sm text-[#93370d]">{w}</p>)}
                    {shown.length > 0 && (
                        <>
                            <H note="Fix any word that was misheard">LINES</H>
                            <div className="flex max-h-[320px] flex-col gap-1.5 overflow-y-auto pr-1">
                                {shown.map(({ l, i }) => (
                                    <div key={`${l.start}-${i}`} className="flex items-center gap-2">
                                        <span className="w-9 shrink-0 text-[11px] font-semibold tabular-nums text-muted">{fmtTime(Math.max(0, l.start - start))}</span>
                                        <input
                                            value={l.text}
                                            onChange={(e) => edit(i, e.target.value)}
                                            aria-label={`Line at ${fmtTime(Math.max(0, l.start - start))}`}
                                            className="min-w-0 flex-1 rounded-lg border border-line px-2 py-1.5 text-sm"
                                        />
                                        <button type="button" onClick={() => remove(i)} aria-label="Delete this line" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted hover:text-danger">
                                            <Trash2 size={15} aria-hidden="true" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </>
                    )}
                </>
            )}
        </>
    );
}
