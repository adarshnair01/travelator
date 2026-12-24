// The song's lyrics on the reel, timed to the music. Two looks:
//   karaoke: one line in a panel, each word lights up in the accent colour as it is sung
//   word:    only the word being sung, big, punching in
// lyrics = { style, lines: [{ start, end, text, words: [{ text, start, end }] }] } in reel seconds.
// Everything is worked out from the frame, so the preview and the saved video match.
import { useVideoConfig } from 'remotion';
import { useReelTheme } from './themes';
import { fontStyle } from './reelStyle';
import { backOut, easeOut } from './motionMath';
import { clamp01 } from './geo';

const LEAD = 0.25; // a line shows this long before its first word
const HOLD = 0.45; // and stays this long after its last

/** Where the lyrics sit, clear of the photos, place tags and the distance band. */
function anchor(V) {
    const vertical = V.size !== 'w';
    if (V.layout === 'photo') {
        // Vertical: on the map strip under the photo. Wide: the lower right of the photo zone
        return vertical
            ? { left: 40, right: 40, top: V.h * 0.8 + 34, align: 'center' }
            : { left: V.w * 0.8 - 980, right: V.w * 0.2 + 40, bottom: 44, align: 'flex-end' };
    }
    return vertical ? { left: 50, right: 50, bottom: 330, align: 'center' } : { left: 200, right: 200, bottom: 200, align: 'center' };
}

function activeLine(lines, t) {
    for (let i = 0; i < lines.length; i += 1) {
        const l = lines[i];
        const next = lines[i + 1];
        // Hand over to the next line as soon as it is due
        const until = next ? Math.min(l.end + HOLD, next.start - LEAD) : l.end + HOLD;
        if (t >= l.start - LEAD && t < Math.max(until, l.end)) return l;
    }
    return null;
}

const Karaoke = ({ line, t, d, T, V }) => {
    const vertical = V.size !== 'w';
    const size = vertical ? 50 : 44;
    const since = t - (line.start - LEAD);
    const left = Math.max(line.end, line.start) + HOLD - t;
    const inT = d.motion ? backOut(since / 0.35) : easeOut(since / 0.25);
    const outT = clamp01(left / 0.2);
    const pos = anchor(V);
    const transform = d.motion
        ? `translateY(${((1 - inT) * 60 + (1 - outT) * 30).toFixed(1)}px) scale(${(0.85 + 0.15 * inT).toFixed(3)})`
        : `translateY(${((1 - inT) * 16).toFixed(1)}px)`;
    return (
        <div style={{ position: 'absolute', left: pos.left, right: pos.right, top: pos.top, bottom: pos.bottom, display: 'flex', justifyContent: pos.align }}>
            <div style={{
                background: T.panel, border: T.panelBorder, boxShadow: T.panelShadow, borderRadius: 26, padding: vertical ? '18px 30px' : '16px 28px',
                maxWidth: '100%', textAlign: 'center', opacity: clamp01(since / 0.12) * outT, transform, transformOrigin: 'center bottom',
                ...fontStyle(d.font, size), lineHeight: 1.22,
            }}>
                {line.words.map((w, i) => {
                    const p = clamp01((t - w.start) / Math.max(0.08, w.end - w.start));
                    const sung = t >= w.start;
                    const pop = d.motion && sung && p < 1 ? 1 + 0.08 * Math.sin(Math.PI * p) : 1;
                    return (
                        <span key={i} style={{ display: 'inline-block', margin: '0 0.2em', color: sung ? T.accent : T.text, opacity: sung ? 1 : 0.55, transform: `scale(${pop.toFixed(3)})` }}>
                            {w.text}
                        </span>
                    );
                })}
            </div>
        </div>
    );
};

const BigWord = ({ lines, t, d, T, V }) => {
    let word = null;
    for (const l of lines) {
        for (let i = 0; i < l.words.length; i += 1) {
            const w = l.words[i];
            const next = l.words[i + 1];
            // A word stays up until the next one, but not across a long gap
            const until = Math.min(next ? next.start : w.end + 0.6, w.end + 0.6);
            if (t >= w.start - 0.04 && t < Math.max(until, w.end)) word = w;
        }
    }
    if (!word) return null;
    const vertical = V.size !== 'w';
    const size = vertical ? 112 : 92;
    const since = t - word.start + 0.04;
    const pos = anchor(V);
    const hit = d.motion ? backOut(since / 0.18, 2.6) : 1;
    const scale = d.motion ? 1.45 - 0.45 * hit : 1;
    const tilt = d.motion ? (word.text.length % 2 ? -1 : 1) * 3 * (1 - clamp01(since / 0.25)) : 0;
    return (
        <div style={{ position: 'absolute', left: pos.left, right: pos.right, top: pos.top, bottom: pos.bottom, display: 'flex', justifyContent: pos.align }}>
            <div style={{
                background: T.panel, border: T.panelBorder, boxShadow: T.panelShadow, borderRadius: 24, padding: vertical ? '10px 34px' : '8px 30px',
                ...fontStyle(d.font, size), lineHeight: 1.1, color: T.text, whiteSpace: 'nowrap',
                opacity: d.motion ? 1 : clamp01(since / 0.1), transform: `scale(${scale.toFixed(3)}) rotate(${tilt.toFixed(2)}deg)`,
            }}>
                <span style={{ color: T.accent }}>{word.text}</span>
            </div>
        </div>
    );
};

export const ReelLyrics = ({ lyrics, frame, seg, d, V }) => {
    const T = useReelTheme();
    const { fps } = useVideoConfig();
    // The title card and the ending card have their own text
    if (!lyrics?.lines?.length || (seg.type === 'intro' && seg.titleCard) || seg.type === 'outro') return null;
    const t = frame / fps;
    if (lyrics.style === 'word') return <BigWord lines={lyrics.lines} t={t} d={d} T={T} V={V} />;
    const line = activeLine(lyrics.lines, t);
    return line ? <Karaoke key={line.start} line={line} t={t} d={d} T={T} V={V} /> : null;
};
