// The reel's music: a part of the chosen song, from the reel's start.
//
// sound = {
//   music: { src },
//   sections: [{ id, src, len, at }],   // seconds: where in the song, how long, where in the reel
//   mvol: 0..100, fadeIn, fadeOut: booleans
// }
import { Sequence, useVideoConfig } from 'remotion';
import { Audio } from '@remotion/media';

const FADE = 60; // two seconds of fade in and out
const EDGE = 3; // a tiny fade at each end so it doesn't click

export const ReelSound = ({ sound, durationInFrames }) => {
    const { fps } = useVideoConfig();
    const sections = (sound.music && sound.sections) || [];
    if (!sections.length) return null;
    const musicStart = Math.round(Math.min(...sections.map((s) => s.at)) * fps);
    const musicEnd = Math.min(durationInFrames, Math.round(Math.max(...sections.map((s) => s.at + s.len)) * fps));
    const mvol = (sound.mvol ?? 80) / 100;

    return sections.map((s) => {
        const from = Math.round(s.at * fps);
        const n = Math.min(Math.round(s.len * fps), durationInFrames - from);
        if (n <= 0) return null;
        const volume = (f) => {
            const abs = from + f;
            let v = mvol * Math.min(1, f / EDGE, (n - f) / EDGE);
            if (sound.fadeIn) v *= Math.min(1, (abs - musicStart) / FADE);
            if (sound.fadeOut) v *= Math.min(1, (musicEnd - abs) / FADE);
            return Math.max(0, v);
        };
        return (
            <Sequence key={s.id} from={from} durationInFrames={n} layout="none">
                <Audio src={sound.music.src} trimBefore={Math.round(s.src * fps)} volume={volume} />
            </Sequence>
        );
    });
};
