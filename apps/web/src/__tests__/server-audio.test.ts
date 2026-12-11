// @vitest-environment node

import { spawnSync } from "node:child_process";
import { fetchArchiveAudio } from "@crypt/source-adapters";
import { expect, it, vi } from "vitest";
import { renderAudioHighlight } from "../lib/server-audio";

vi.mock("@crypt/source-adapters", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@crypt/source-adapters")>()),
  fetchArchiveAudio: vi.fn(),
}));

const ffmpeg = process.env.CRYPT_FFMPEG ?? "ffmpeg";
const available = spawnSync(ffmpeg, ["-version"], { timeout: 2_000 }).status === 0;

it.skipIf(!available)(
  "preserves audible samples when the 15-second highlight starts deep into a recording",
  async () => {
    const recording = spawnSync(
      ffmpeg,
      [
        "-v",
        "error",
        "-f",
        "lavfi",
        "-i",
        "sine=frequency=440:sample_rate=11025:duration=45",
        "-af",
        "volume=0:enable='lt(t,23)'",
        "-f",
        "wav",
        "pipe:1",
      ],
      { timeout: 3_000, maxBuffer: 2 * 1024 * 1024 }
    );
    expect(recording.status).toBe(0);
    vi.mocked(fetchArchiveAudio).mockResolvedValue(new Response(Uint8Array.from(recording.stdout)));

    const result = await renderAudioHighlight(
      {
        archiveId: "test-fixture",
        file: "fixture.wav",
        title: "Late tone",
        release: "Fixture",
        creator: "Test",
        bytes: recording.stdout.length,
        mime: "audio/wav",
        sourceUrl: "https://archive.org/details/test-fixture",
        licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
      },
      AbortSignal.timeout(8_000)
    );

    expect(result.start).toBeGreaterThan(15);
    expect(result.duration).toBe(15);
    const decoded = spawnSync(ffmpeg, ["-v", "error", "-i", "pipe:0", "-f", "f32le", "pipe:1"], {
      input: result.audio,
      timeout: 3_000,
    });
    expect(decoded.status).toBe(0);
    const count = decoded.stdout.length / 4;
    expect(count / 11025).toBeCloseTo(15, 0);
    let sum = 0;
    for (let index = 0; index < count; index++) sum += decoded.stdout.readFloatLE(index * 4) ** 2;
    expect(Math.sqrt(sum / count)).toBeGreaterThan(0.06);
  },
  12_000
);
