import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";

const origin = "https://crypt-review.vercel.app";
const revision = process.argv[2];
assert.match(revision ?? "", /^[0-9a-f]{40}$/, "Expected a full deployment Git SHA");

async function get(path) {
  const response = await fetch(`${origin}${path}`, {
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
  assert.equal(response.status, 200, `${path} returned HTTP ${response.status}`);
  return response;
}

async function verify() {
  const pages = [
    ["/", `https://github.com/Itachi0099/Crypt/tree/${revision}`],
    ["/discover", "Discover underground music"],
    ["/taste-map", "Taste Map"],
    ["/vault", "Discovery vault"],
  ];

  await Promise.all([
    ...pages.map(async ([path, marker]) => {
      const html = await (await get(path)).text();
      assert.ok(html.includes(marker), `${path} did not include ${marker}`);
    }),
    (async () => {
      const collections = await (await get("/api/vault")).json();
      assert.ok(Array.isArray(collections), "/api/vault did not return a collections array");
    })(),
  ]);
}

async function requestHighlight(id, owner) {
  const url = `${origin}/api/investigations/${id}/highlight`;
  const retryable = new Set([429, 502, 503, 504]);
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(url, {
      headers: { cookie: `crypt-browser=${owner}` },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(50_000),
    });
    if (response.ok) return response;
    const body = await response.json().catch(() => undefined);
    const detail = typeof body?.error === "string" ? `: ${body.error}` : "";
    const message = `The production highlight returned HTTP ${response.status}${detail}`;
    if (!retryable.has(response.status) || attempt === 3) throw new Error(message);
    console.warn(`${message}. Retrying the highlight request (${attempt}/3).`);
    await delay(5_000);
  }
}

async function verifyAudio() {
  const fixture = process.env.CRYPT_AUDIO_SMOKE_FIXTURE;
  assert.ok(fixture, "CRYPT_AUDIO_SMOKE_FIXTURE is required for the production audio check");
  const { id, owner } = JSON.parse(fixture);
  const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
  assert.ok(uuid.test(id) && uuid.test(owner), "Invalid production audio fixture identifiers");

  const response = await requestHighlight(id, owner);
  assert.equal(response.status, 200, `The production highlight returned HTTP ${response.status}`);
  assert.equal(response.headers.get("content-type"), "audio/mpeg", "Expected an MP3 highlight");
  const metadataHeader = response.headers.get("x-crypt-highlight");
  assert.ok(metadataHeader, "The highlight response omitted its source metadata");
  const metadata = JSON.parse(decodeURIComponent(metadataHeader));
  assert.equal(metadata.sourceUrl, "https://archive.org/details/futurecalypse");
  assert.equal(metadata.licenseUrl, "https://creativecommons.org/licenses/by/3.0/");
  assert.equal(metadata.track, "9.Tunnel_effect");
  assert.equal(metadata.duration, 15);

  const sampleRate = 11_025;
  const audio = Buffer.from(await response.arrayBuffer());
  assert.ok(audio.length > 0 && audio.length <= 512 * 1024, "Invalid MP3 response size");

  const pcm = spawnSync(
    "ffmpeg",
    [
      "-v",
      "error",
      "-f",
      "mp3",
      "-i",
      "pipe:0",
      "-ac",
      "1",
      "-ar",
      String(sampleRate),
      "-f",
      "f32le",
      "pipe:1",
    ],
    { input: audio, timeout: 10_000, maxBuffer: sampleRate * 18 * 4 }
  );
  assert.equal(pcm.status, 0, pcm.error?.message ?? pcm.stderr?.toString());
  const sampleCount = pcm.stdout.length / 4;
  const seconds = sampleCount / sampleRate;
  assert.ok(
    Math.abs(seconds - 15) < 0.25,
    `Expected 15 seconds of decoded audio, got ${seconds.toFixed(2)} s`
  );

  let energy = 0;
  for (let i = 0; i < sampleCount; i++) energy += pcm.stdout.readFloatLE(i * 4) ** 2;
  const rms = Math.sqrt(energy / sampleCount);
  assert.ok(rms > 0.01, `Decoded highlight was silent or too quiet (RMS ${rms.toFixed(4)})`);
  console.log(
    `Production Archive highlight passed: ${metadata.artist} / ${metadata.track}, ${seconds.toFixed(2)} s decoded, RMS ${rms.toFixed(4)}.`
  );
}

for (let attempt = 1; attempt <= 6; attempt++) {
  try {
    await verify();
    console.log(`Production ${revision} passed the page and vault API smoke checks.`);
    break;
  } catch (error) {
    if (attempt === 6) throw error;
    console.warn(`Smoke check attempt ${attempt} failed: ${error.message}`);
    await delay(10_000);
  }
}

await verifyAudio();
