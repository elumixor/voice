/**
 * The sherpa-onnx process (`sherpa.ts`): argv = model dir, threads. One JSON line in (`{ wav: base64 }`), one out
 * (`{ text }` or `{ error }`); `{"ready":true}` once the model is loaded.
 */
import { createInterface } from "node:readline";
import { decodeWav } from "./wav.ts";

const [dir, threads = "4"] = process.argv.slice(2);
// biome-ignore lint/suspicious/noExplicitAny: sherpa-onnx-node ships no types
const sherpa: any = (await import("sherpa-onnx-node" as string)).default;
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
  let out: { text?: string; error?: string };
  try {
    const { samples, rate } = decodeWav(Buffer.from((JSON.parse(line) as { wav: string }).wav, "base64"));
    const stream = recognizer.createStream();
    stream.acceptWaveform({ sampleRate: rate, samples });
    recognizer.decode(stream);
    out = { text: recognizer.getResult(stream).text ?? "" };
  } catch (err) {
    out = { error: (err as Error).message };
  }
  process.stdout.write(`${JSON.stringify(out)}\n`);
}
