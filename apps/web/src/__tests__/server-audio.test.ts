// @vitest-environment node

import { spawnSync } from "node:child_process";
import { archiveTracks, fetchArchiveAudio } from "@crypt/source-adapters";
import bundledFfmpeg from "ffmpeg-static";
import { afterEach, expect, it, vi } from "vitest";
import { GET } from "../app/api/investigations/[id]/highlight/route";
import { realNode } from "../lib/real-catalog";

vi.mock("@/lib/browser-owner", () => ({
  browserOwner: vi.fn().mockResolvedValue("audio-test-owner"),
}));
const { findInvestigation, findCatalogNode } = vi.hoisted(() => ({
  findInvestigation: vi.fn(),
  findCatalogNode: vi.fn(),
}));
vi.mock("@crypt/database", () => ({
  prisma: {
    investigation: { findFirst: findInvestigation },
    catalogNode: { findUnique: findCatalogNode },
  },
}));
vi.mock("@crypt/source-adapters", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@crypt/source-adapters")>()),
  archiveTracks: vi.fn(),
  fetchArchiveAudio: vi.fn(),
}));

afterEach(() => vi.unstubAllEnvs());

it("serves an audible 15-second MP3 highlight from late in a recording", async () => {
  const ffmpeg = process.env.CRYPT_FFMPEG ?? bundledFfmpeg ?? "ffmpeg";
  const version = spawnSync(ffmpeg, ["-version"], { timeout: 5_000, encoding: "utf8" });
  expect(version.status, version.error?.message ?? version.stderr).toBe(0);
  vi.stubEnv("CRYPT_FFMPEG", ffmpeg);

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
    { timeout: 5_000, maxBuffer: 2 * 1024 * 1024 }
  );
  expect(recording.status, recording.stderr?.toString()).toBe(0);

  const archiveId = "test-fixture";
  const file = "fixture.wav";
  const sourceUrl = "https://archive.org/details/test-fixture";
  const licenseUrl = "https://creativecommons.org/publicdomain/zero/1.0/";
  const node = realNode({ provider: "archive", item: archiveId, file }, "Late tone");
  findInvestigation.mockResolvedValue({ targetEntityId: node.id });
  findCatalogNode.mockResolvedValue(node);
  vi.mocked(archiveTracks).mockResolvedValue([
    {
      archiveId,
      file,
      title: "Late tone",
      release: "Fixture",
      creator: "Test",
      bytes: recording.stdout.length,
      mime: "audio/wav",
      sourceUrl,
      licenseUrl,
    },
  ]);
  vi.mocked(fetchArchiveAudio).mockResolvedValue(new Response(Uint8Array.from(recording.stdout)));

  const id = "5655a1da-9552-438f-bd7a-b8ce8fa65092";
  const response = await GET(new Request(`http://localhost/api/investigations/${id}/highlight`), {
    params: Promise.resolve({ id }),
  });
  expect(response.status).toBe(200);
  expect(response.headers.get("Content-Type")).toBe("audio/mpeg");
  const metadata = JSON.parse(decodeURIComponent(response.headers.get("X-Crypt-Highlight")!));
  expect(metadata).toMatchObject({ duration: 15, sourceUrl, licenseUrl });
  expect(metadata.start).toBeGreaterThan(15);

  const decoded = spawnSync(ffmpeg, ["-v", "error", "-i", "pipe:0", "-f", "f32le", "pipe:1"], {
    input: Buffer.from(await response.arrayBuffer()),
    timeout: 5_000,
  });
  expect(decoded.status, decoded.stderr?.toString()).toBe(0);
  const count = decoded.stdout.length / 4;
  expect(count / 11025).toBeCloseTo(15, 0);
  let sum = 0;
  for (let index = 0; index < count; index++) sum += decoded.stdout.readFloatLE(index * 4) ** 2;
  expect(Math.sqrt(sum / count)).toBeGreaterThan(0.06);
}, 20_000);
