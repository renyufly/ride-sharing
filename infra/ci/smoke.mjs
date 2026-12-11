import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";

async function waitFor(url, expectedStatus) {
  for (let attempt = 0; attempt < 45; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(2000) });
      if (response.status === expectedStatus) return response;
      await response.body?.cancel();
    } catch {
      // The application may still be starting.
    }
    await delay(1000);
  }
  throw new Error(`Timed out waiting for ${url} (expected ${expectedStatus})`);
}

await waitFor("http://matcher-api:8082/matcher/run", 405);
const home = await waitFor("http://127.0.0.1:3000/", 200);
const html = await home.text();
assert.ok(html.includes("体验实时派单"), "Homepage must expose the live mode");
assert.ok(html.includes("开始匹配实验"), "Homepage must expose the simulation mode");

const simulation = await fetch("http://127.0.0.1:3000/matcher?mode=simulation", {
  signal: AbortSignal.timeout(10000),
});
assert.equal(simulation.status, 200);
assert.match(await simulation.text(), /id="simulation-tab"[^>]*aria-selected="true"/);

// Go through the release Web server's rewrite, rather than calling the API directly.
const run = await fetch("http://127.0.0.1:3000/matcher-api/matcher/run", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  signal: AbortSignal.timeout(15000),
  body: JSON.stringify({
    riderCount: 1,
    orderCount: 2,
    arrivalWindow: "1s",
    arrivalModel: "unbounded",
    seed: 42,
    riderDistribution: "uniform",
    orderDistribution: "uniform",
    algorithm: "kd-tree",
    strategy: "balanced",
    workers: 1,
    batchSize: 1,
    channelCapacity: 2,
    topK: 1,
    maxExtraDistanceMeters: 0,
    maxOrdersPerRider: 1,
    previewSize: 2,
  }),
});
const result = await run.json();
assert.equal(run.status, 200, JSON.stringify(result));
assert.ok(result.runId, "The API must return an experiment run ID");
console.log("PASS: release homepage, simulation route, and Web-to-API matching request");
