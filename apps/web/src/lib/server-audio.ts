import { execFile } from "node:child_process";
import bundledFfmpeg from "ffmpeg-static";
import { analyzeAudio, type AudioFeatures } from "@crypt/ranking";
import {
  CatalogError,
  fetchArchiveAudio,
  MAX_AUDIO_SECONDS,
  type ArchiveTrack,
} from "@crypt/source-adapters";
import { chooseHighlight, highlightScanSeconds } from "./highlight-selection";

const sampleRate = 11025;
const maxCachedFeatures = 60;
const cache = new Map<string, AudioFeatures>();

function transcode(
  bytes: ArrayBuffer,
  output: string[],
  signal: AbortSignal,
  maxBuffer: number
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const subprocess = execFile(
      process.env.CRYPT_FFMPEG ?? (process.env.VERCEL ? bundledFfmpeg : null) ?? "ffmpeg",
      [
        "-nostdin",
        "-hide_banner",
        "-loglevel",
        "error",
        "-protocol_whitelist",
        "pipe",
        "-format_whitelist",
        "mp3,flac,ogg,mov,wav",
        "-threads",
        "1",
        "-i",
        "pipe:0",
        "-map",
        "0:a:0",
        ...output,
        "pipe:1",
      ],
      {
        signal,
        encoding: "buffer",
        timeout: 12_000,
        maxBuffer,
      },
      (error, stdout) => {
        if (error) {
          reject(
            new CatalogError(
              502,
              error.code === "ENOENT"
                ? "FFmpeg is required for Crypt audio analysis and highlights."
                : "Crypt could not process this recording."
            )
          );
          return;
        }
        resolve(Buffer.from(stdout));
      }
    );
    subprocess.stdin?.on("error", () => {});
    subprocess.stdin?.end(Buffer.from(bytes));
  });
}

async function decode(bytes: ArrayBuffer, seconds: number, signal: AbortSignal) {
  const buffer = await transcode(
    bytes,
    ["-t", String(seconds), "-ac", "1", "-ar", String(sampleRate), "-f", "f32le"],
    signal,
    seconds * sampleRate * 4 + 65536
  );
  const samples = new Float32Array(Math.floor(buffer.length / 4));
  for (let i = 0; i < samples.length; i++) samples[i] = buffer.readFloatLE(i * 4);
  return samples;
}

export async function catalogAudioFeatures(
  track: ArchiveTrack,
  signal: AbortSignal
): Promise<AudioFeatures> {
  const key = JSON.stringify([track.archiveId, track.file, track.bytes]);
  const saved = cache.get(key);
  if (saved) {
    cache.delete(key);
    cache.set(key, saved);
    return saved;
  }
  const bytes = await (await fetchArchiveAudio(track, signal)).arrayBuffer();
  const result = analyzeAudio(await decode(bytes, MAX_AUDIO_SECONDS, signal), sampleRate);
  cache.delete(key);
  cache.set(key, result);
  if (cache.size > maxCachedFeatures) {
    const oldest = cache.keys().next();
    if (!oldest.done) cache.delete(oldest.value);
  }
  return result;
}

export async function renderAudioHighlight(track: ArchiveTrack, signal: AbortSignal) {
  const bytes = await (await fetchArchiveAudio(track, signal)).arrayBuffer();
  const samples = await decode(bytes, highlightScanSeconds, signal);
  const excerpt = chooseHighlight(samples, sampleRate);
  if (!excerpt)
    throw new CatalogError(422, "This recording has no audible passage of at least 10 seconds.");
  const { start, duration } = excerpt;
  const buffer = await transcode(
    bytes,
    [
      "-af",
      [
        "asetpts=PTS-STARTPTS",
        `atrim=start=${start}:duration=${duration}`,
        "asetpts=PTS-STARTPTS",
        "afade=t=in:st=0:d=0.07",
        `afade=t=out:st=${(duration - 0.12).toFixed(3)}:d=0.12`,
      ].join(","),
      "-c:a",
      "libmp3lame",
      "-b:a",
      "128k",
      "-map_metadata",
      "-1",
      "-f",
      "mp3",
    ],
    signal,
    512 * 1024
  );
  if (!buffer.length) throw new CatalogError(502, "Crypt could not produce this audio highlight.");
  return {
    ...excerpt,
    scanned: Math.floor(samples.length / sampleRate),
    audio: Uint8Array.from(buffer),
  };
}
