// The reel's sound: pieces of a song placed on the reel's timeline, voice-over takes,
// and the sound of the clips themselves (set on each clip in reelParts.jsx).
//
// sound = {
//   music: { src } | null,
//   sections: [{ id, src, len, at }],   // seconds: where in the song, how long, where in the reel
//   takes: [{ id, src, dur, at }],      // voice-over takes, seconds
//   mvol, vvol: 0..100, clip: 0..1, duck, fadeIn, fadeOut: booleans
// }
import { Sequence } from 'remotion';
import { Audio } from '@remotion/media';
import { useVideoConfig } from 'remotion';

const DUCK = 0.35; // music level under a voice-over
const RAMP = 8; // frames to dip and recover
const FADE = 60; // two seconds of fade in and out
const EDGE = 3; // a tiny fade at each cut so it doesn't click

function duckLevel(frame, ranges) {
    let level = 1;
    ranges.forEach(([a, b]) => {
        let v = 1;
        if (frame >= a && frame <= b) v = DUCK;
        else if (frame > a - RAMP && frame < a) v = 1 - (1 - DUCK) * ((frame - (a - RAMP)) / RAMP);
        else if (frame > b && frame < b + RAMP) v = DUCK + (1 - DUCK) * ((frame - b) / RAMP);
        level = Math.min(level, v);
    });
    return level;
}

export const ReelSound = ({ sound, durationInFrames }) => {
    const { fps } = useVideoConfig();
    const sections = (sound.music && sound.sections) || [];
    const takes = sound.takes || [];
    const voice = sound.duck ? takes.map((t) => [Math.round(t.at * fps), Math.round((t.at + t.dur) * fps)]) : [];
    const musicStart = sections.length ? Math.round(Math.min(...sections.map((s) => s.at)) * fps) : 0;
    const musicEnd = sections.length ? Math.min(durationInFrames, Math.round(Math.max(...sections.map((s) => s.at + s.len)) * fps)) : 0;
    const mvol = (sound.mvol ?? 80) / 100;
    const vvol = (sound.vvol ?? 100) / 100;

    return (
        <>
            {sections.map((s) => {
                const from = Math.round(s.at * fps);
                const n = Math.min(Math.round(s.len * fps), durationInFrames - from);
                if (n <= 0 || from >= durationInFrames) return null;
                const volume = (f) => {
                    const abs = from + f;
                    let v = mvol * Math.min(1, f / EDGE, (n - f) / EDGE);
                    if (sound.fadeIn) v *= Math.min(1, (abs - musicStart) / FADE);
                    if (sound.fadeOut) v *= Math.min(1, (musicEnd - abs) / FADE);
                    return Math.max(0, v * duckLevel(abs, voice));
                };
                return (
                    <Sequence key={s.id} from={from} durationInFrames={n} layout="none">
                        <Audio src={sound.music.src} trimBefore={Math.round(s.src * fps)} volume={volume} />
                    </Sequence>
                );
            })}
            {takes.map((t) => {
                const from = Math.round(t.at * fps);
                const n = Math.min(Math.round(t.dur * fps), durationInFrames - from);
                if (n <= 0) return null;
                return (
                    <Sequence key={t.id} from={from} durationInFrames={n} layout="none">
                        <Audio src={t.src} volume={vvol} />
                    </Sequence>
                );
            })}
        </>
    );
};
