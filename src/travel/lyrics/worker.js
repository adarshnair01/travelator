// Ported from Lyrics Studio (src/transcribe, src/lib); keep the two in step.
/** Runs Whisper off the main thread so the preview stays smooth. */
import { AutoProcessor, AutoTokenizer, Tensor, WhisperForConditionalGeneration, env, } from "@huggingface/transformers";
import ortFactory from "onnxruntime-web/ort-wasm-simd-threaded.asyncify.mjs?url";
import ortBinary from "onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url";
import { buildLines, isSilent, splitWindows, trimTail } from "./lines.js";
import { MODELS, detectDevice, precision } from "./models.js";

const RATE = 16000;

env.allowLocalModels = false;
// Serve the inference runtime with the app instead of from a third-party CDN.
env.backends.onnx.wasm.wasmPaths = {
    mjs: new URL(ortFactory, self.location.href).href,
    wasm: new URL(ortBinary, self.location.href).href,
};
env.useWasmCache = false;

const send = (reply) => self.postMessage(reply);
const status = (message, progress) => send({ type: "status", message, progress });
const log = (message) => send({ type: "log", message });

async function load(id, from, to) {
    const info = MODELS[id];
    const { device } = await detectDevice();
    const build = async (target) => {
        if (!info.download[target]) {
            throw new Error("This model needs a graphics processor (WebGPU).");
        }
        log(`Loading ${info.label} on the ${target === "webgpu" ? "graphics processor" : "CPU (slower)"}. ` +
            `The first time downloads about ${info.download[target]}.`);
        const files = new Map();
        const progress_callback = (p) => {
            if (p.status !== "progress" || !p.total)
                return;
            files.set(p.file, [p.loaded, p.total]);
            let loaded = 0, total = 0;
            for (const [a, b] of files.values()) {
                loaded += a;
                total += b;
            }
            status(`Fetching speech model: ${Math.round(loaded / 1e6)} of ${Math.round(total / 1e6)} MB`, from + (to - from) * (loaded / total));
        };
        const [processor, tokenizer, model] = await Promise.all([
            AutoProcessor.from_pretrained(info.repo, { progress_callback }),
            AutoTokenizer.from_pretrained(info.repo, { progress_callback }),
            WhisperForConditionalGeneration.from_pretrained(info.repo, {
                device: target, dtype: precision(target), progress_callback,
            }),
        ]);
        return { processor, tokenizer, model };
    };
    status("Loading speech model", from);
    try {
        return await build(device);
    }
    catch (error) {
        if (device === "wasm" || !info.download.wasm || isNetwork(error))
            throw error;
        log(`The graphics processor failed (${error.message}); trying the CPU.`);
        return build("wasm");
    }
}

const isNetwork = (error) => /fetch|network|NetworkError|Could not locate file|Unauthorized/i.test(String(error));

function release(value) {
    for (const item of Object.values(value ?? {}))
        item?.dispose?.();
}

/** Whisper's first prediction after <start> is the language being sung. */
async function detectLanguage(engine, features) {
    const config = engine.model.generation_config;
    const start = BigInt(config.decoder_start_token_id);
    const output = await engine.model({
        input_features: features,
        decoder_input_ids: new Tensor("int64", BigInt64Array.of(start), [1, 1]),
    });
    const logits = output.logits.data;
    const scores = Object.entries(config.lang_to_id)
        .map(([token, id]) => ({ code: token.slice(2, -2), score: logits[id] }));
    release(output);
    const best = scores.reduce((a, b) => (b.score > a.score ? b : a));
    const total = scores.reduce((sum, s) => sum + Math.exp(s.score - best.score), 0);
    return { code: best.code, probability: 1 / total };
}

/** One window of at most 30 s: segment text and word timings from the same tokens. */
async function transcribeWindow(engine, samples, language) {
    const { input_features } = await engine.processor(samples);
    const output = await engine.model.generate({
        inputs: input_features,
        language,
        task: "transcribe",
        return_timestamps: true,
        return_token_timestamps: true,
        // Encoder frames (20 ms each) that hold real audio; the rest is padding.
        num_frames: Math.ceil(samples.length / 320),
        // Also keeps generation to one pass, which respects num_frames above.
        max_new_tokens: 440,
    });
    const sequence = output.sequences.tolist()[0].map(Number);
    const times = output.token_timestamps.tolist()[0];
    const begin = Math.max(sequence.findIndex((t) => t >= engine.tokenizer.timestamp_begin), 0);
    const chunk = {
        tokens: sequence.slice(begin),
        token_timestamps: times.slice(begin).map((t) => Math.round(t * 100) / 100),
        stride: [samples.length / RATE, 0, 0],
    };
    const decode = (return_timestamps) => {
        const [, decoded] = engine.tokenizer._decode_asr([chunk], {
            time_precision: 0.02, return_timestamps, force_full_sequences: false,
        });
        return decoded.chunks
            .map((c) => ({ text: c.text, start: c.timestamp[0] ?? 0, end: c.timestamp[1] ?? NaN }));
    };
    return { segments: decode(true), words: decode("word") };
}

async function run(request) {
    const { model, language } = request;
    const samples = trimTail(request.samples, RATE);
    const warnings = [];
    const engine = await load(model, 0.02, 0.6);
    const windows = splitWindows(samples, RATE);
    let code = language;
    if (language === "auto") {
        status("Detecting language", 0.62);
        // Judge by the first stretch that actually has sound.
        const [a, b] = windows.find(([a, b]) => !isSilent(samples.subarray(a, b))) ?? windows[0];
        const { input_features } = await engine.processor(samples.subarray(a, b));
        const found = await detectLanguage(engine, input_features);
        code = found.code;
        log(`Language: ${code} (confidence ${Math.round(found.probability * 100)}%)`);
        if (code === "ur") {
            // Hindi songs are often detected as Urdu; Devanagari romanizes far better.
            log("Detected Urdu; transcribing as Hindi for readable Hinglish (pick Urdu to override).");
            code = "hi";
        }
        else if (found.probability < 0.5) {
            warnings.push("Not sure which language this song is in. If the lyrics look wrong, fix them below.");
        }
    }

    const lines = [];
    for (const [i, [a, b]] of windows.entries()) {
        status(windows.length > 1 ? `Transcribing part ${i + 1} of ${windows.length}` : "Transcribing", 0.65 + 0.33 * (i / windows.length));
        const part = samples.subarray(a, b);
        if (isSilent(part))
            continue;
        const { segments, words } = await transcribeWindow(engine, part, code);
        for (const line of buildLines(segments, words, a / RATE, (b - a) / RATE)) {
            log(`  [${line.start.toFixed(2)} -> ${line.end.toFixed(2)}] ${line.text}`);
            lines.push(line);
        }
    }
    if (!lines.length) {
        warnings.push("No lyrics were heard in this part of the song. Try another part, or the Balanced model.");
    }

    return { language: code, warnings, lines };
}

self.onmessage = async ({ data }) => {
    try {
        send({ type: "done", result: await run(data) });
    }
    catch (error) {
        console.error(error);
        const detail = error instanceof Error ? error.message : String(error);
        send({
            type: "error",
            message: isNetwork(error)
                ? `Could not download the speech model. Check your internet connection and try again. (${detail})`
                : `Transcription failed: ${detail}`,
        });
    }
};
