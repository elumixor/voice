var __rewriteRelativeImportExtension = (this && this.__rewriteRelativeImportExtension) || function (path, preserveJsx) {
    if (typeof path === "string" && /^\.\.?\//.test(path)) {
        return path.replace(/\.(tsx)$|((?:\.d)?)((?:\.[^./]+?)?)\.([cm]?)ts$/i, function (m, tsx, d, ext, cm) {
            return tsx ? preserveJsx ? ".jsx" : ".js" : d && (!ext || !cm) ? m : (d + ext + "." + cm.toLowerCase() + "js");
        });
    }
    return path;
};
/**
 * The sherpa-onnx process (`sherpa.ts`): argv = model dir, threads. One JSON line in (`{ wav: base64 }`), one out
 * (`{ text }` or `{ error }`); `{"ready":true}` once the model is loaded.
 */
import { createInterface } from "node:readline";
import { decodeWav } from "./wav.js";
const [dir, threads = "4"] = process.argv.slice(2);
// biome-ignore lint/suspicious/noExplicitAny: sherpa-onnx-node ships no types
const sherpa = (await import(__rewriteRelativeImportExtension("sherpa-onnx-node"))).default;
const recognizer = new sherpa.OfflineRecognizer({
    featConfig: { sampleRate: 16000, featureDim: 80 },
    modelConfig: {
        transducer: {
            encoder: `${dir}/encoder.int8.onnx`,
            decoder: `${dir}/decoder.int8.onnx`,
            joiner: `${dir}/joiner.int8.onnx`,
        },
        tokens: `${dir}/tokens.txt`,
        numThreads: Number(threads),
        provider: "cpu",
        modelType: "nemo_transducer",
        debug: 0,
    },
});
process.stdout.write('{"ready":true}\n');
for await (const line of createInterface({ input: process.stdin })) {
    let out;
    try {
        const { samples, rate } = decodeWav(Buffer.from(JSON.parse(line).wav, "base64"));
        const stream = recognizer.createStream();
        stream.acceptWaveform({ sampleRate: rate, samples });
        recognizer.decode(stream);
        out = { text: recognizer.getResult(stream).text ?? "" };
    }
    catch (err) {
        out = { error: err.message };
    }
    process.stdout.write(`${JSON.stringify(out)}\n`);
}
