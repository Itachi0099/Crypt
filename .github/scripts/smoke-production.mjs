import assert from "node:assert/strict";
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
