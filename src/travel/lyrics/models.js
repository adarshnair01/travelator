// Ported from Lyrics Studio (src/transcribe, src/lib); keep the two in step.

export const MODELS = {
    base: { label: "Draft", repo: "onnx-community/whisper-base_timestamped",
        download: { webgpu: "210 MB", wasm: "80 MB" } },
    small: { label: "Balanced", repo: "onnx-community/whisper-small_timestamped",
        download: { webgpu: "590 MB", wasm: "250 MB" } },
};

/** Which precision to download for each half of the model. */
export function precision(device) {
    if (device === "wasm")
        return { encoder_model: "q8", decoder_model_merged: "q8" };
    return { encoder_model: "fp32", decoder_model_merged: "q4" };
}

/** Whether speech recognition can use the graphics processor here. */
export async function detectDevice() {
    try {
        const adapter = await navigator.gpu?.requestAdapter();
        if (adapter)
            return { device: "webgpu", shaderF16: adapter.features.has("shader-f16") };
    }
    catch { /* fall through to the CPU */ }
    return { device: "wasm", shaderF16: false };
}
