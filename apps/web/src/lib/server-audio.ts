import { execFile } from "node:child_process";
import { analyzeAudio, type AudioFeatures } from "@crypt/ranking";
import { fetchArchiveAudio, MAX_AUDIO_SECONDS, type ArchiveTrack } from "@crypt/source-adapters";

const sampleRate = 11025;
const cache = new Map<string, AudioFeatures>();

function decode(bytes: ArrayBuffer, signal: AbortSignal): Promise<Float32Array> {
  return new Promise((resolve, reject) => {
    const subprocess = execFile(
      process.env.CRYPT_FFMPEG ?? "ffmpeg",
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
        "-t",
        String(MAX_AUDIO_SECONDS),
        "-ac",
        "1",
        "-ar",
        String(sampleRate),
        "-f",
        "f32le",
        "pipe:1",
      ],
      {
        signal,
        encoding: "buffer",
        timeout: 10_000,
        maxBuffer: MAX_AUDIO_SECONDS * sampleRate * 4 + 65536,
      },
      (error, stdout) => {
        if (error) {
          reject(
            new Error(
              error.code === "ENOENT"
                ? "FFmpeg is required for automatic audio comparison."
                : "Unable to decode this recording."
            )
          );
          return;
        }
        const buffer = Buffer.from(stdout);
        const samples = new Float32Array(Math.floor(buffer.length / 4));
        for (let i = 0; i < samples.length; i++) samples[i] = buffer.readFloatLE(i * 4);
        resolve(samples);
      }
    );
    subprocess.stdin?.on("error", () => {});
    subprocess.stdin?.end(Buffer.from(bytes));
  });
}

export async function catalogAudioFeatures(
  track: ArchiveTrack,
  signal: AbortSignal
): Promise<AudioFeatures> {
  const key = JSON.stringify([track.archiveId, track.file, track.bytes]);
  const saved = cache.get(key);
  if (saved) return saved;
  const bytes = await (await fetchArchiveAudio(track, signal)).arrayBuffer();
  const result = analyzeAudio(await decode(bytes, signal), sampleRate);
  if (cache.size >= 60) cache.clear();
  cache.set(key, result);
  return result;
}
