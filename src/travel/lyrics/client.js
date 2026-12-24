// Ported from Lyrics Studio (src/transcribe, src/lib); keep the two in step.
/** Start a transcription worker, relay its progress and romanize what it hears. */
import { romanize } from "./romanizer.js";

export function toTranscript(result) {
    return {
        language: result.language,
        warnings: result.warnings,
        lines: result.lines.map((line) => ({
            start: line.start, end: line.end,
            text: romanize(line.text),
            words: line.words.map((w) => ({ ...w, text: romanize(w.text) })).filter((w) => w.text),
        })),
    };
}

export function transcribe(request, onProgress, signal) {
    signal.throwIfAborted();
    // A fresh worker per run: ending it returns all model memory to the computer.
    const worker = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
    const state = { progress: 0, message: "Starting…", logs: [] };
    return new Promise((resolve, reject) => {
        const cancel = () => reject(signal.reason);
        signal.addEventListener("abort", cancel, { once: true });
        worker.onmessage = ({ data }) => {
            if (data.type === "done")
                return resolve(toTranscript(data.result));
            if (data.type === "error")
                return reject(new Error(data.message));
            if (data.type === "log")
                state.logs = [...state.logs, data.message].slice(-200);
            else
                Object.assign(state, { message: data.message, progress: data.progress });
            onProgress({ ...state });
        };
        worker.onerror = (e) => reject(new Error(`The speech engine stopped${e.message ? `: ${e.message}` : " (the computer may be out of memory)"}. ` +
            "Try the Draft model."));
        worker.postMessage(request, [request.samples.buffer]);
    }).finally(() => worker.terminate());
}
