import type { AudioFeatures } from "@crypt/ranking";
import { MAX_AUDIO_BYTES, MAX_AUDIO_SECONDS, type ArchiveTrack } from "@crypt/source-adapters";

const sampleRate = 11025;

export type AudioInput = { type: "local"; file: File } | { type: "archive"; track: ArchiveTrack };

export function audioInputName(input: AudioInput) {
  return input.type === "local" ? input.file.name : input.track.title;
}

async function audioBytes(input: AudioInput, signal: AbortSignal) {
  if (input.type === "local") {
    if (!input.file.size || input.file.size > MAX_AUDIO_BYTES)
      throw new Error("Choose a local audio file up to 16 MB.");
    return input.file.arrayBuffer();
  }
  const query = new URLSearchParams({ item: input.track.archiveId, file: input.track.file });
  const response = await fetch(`/api/archive/audio?${query}`, { signal });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.message ?? "The Archive recording could not be fetched.");
  }
  return response.arrayBuffer();
}

export async function analyzeInBrowser(
  input: AudioInput,
  signal: AbortSignal
): Promise<AudioFeatures> {
  signal.throwIfAborted();
  const bytes = await audioBytes(input, signal);
  signal.throwIfAborted();
  if (!bytes.byteLength || bytes.byteLength > MAX_AUDIO_BYTES)
    throw new Error("Recording exceeds the 16 MB limit.");
  const context = new OfflineAudioContext(1, 1, sampleRate);
  const decoded = await context.decodeAudioData(bytes).catch(() => {
    throw new Error("This browser could not decode the recording. Try an MP3 or WAV file.");
  });
  signal.throwIfAborted();

  const length = Math.min(decoded.length, sampleRate * MAX_AUDIO_SECONDS);
  const samples = new Float32Array(length);
  const channels = Array.from({ length: decoded.numberOfChannels }, (_, channel) =>
    decoded.getChannelData(channel)
  );
  for (const channel of channels) {
    for (let i = 0; i < length; i++) samples[i] += channel[i] / channels.length;
  }

  return new Promise<AudioFeatures>((resolve, reject) => {
    const worker = new Worker(new URL("./audio-analysis.worker.ts", import.meta.url), {
      type: "module",
    });
    function finish() {
      worker.terminate();
      signal.removeEventListener("abort", abort);
    }
    function abort() {
      finish();
      reject(signal.reason);
    }
    signal.addEventListener("abort", abort, { once: true });
    worker.onmessage = (event: MessageEvent<{ features?: AudioFeatures; error?: string }>) => {
      finish();
      if (event.data.features) resolve(event.data.features);
      else reject(new Error(event.data.error ?? "The recording could not be analyzed."));
    };
    worker.onerror = () => {
      finish();
      reject(new Error("The browser audio worker could not start."));
    };
    worker.postMessage({ samples, sampleRate }, [samples.buffer]);
  });
}
