import assert from "node:assert/strict";

const BASE = process.env.WORKER_URL || "https://an-kai-osv-audit.moonlightlabs.workers.dev";

async function run() {
  const health = await fetch(`${BASE}/health`);
  assert.equal(health.status, 200);
  assert.ok(health.headers.get("x-ratelimit-limit"));

  const batch = await fetch(`${BASE}/v1/audit/batch`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      packages: [{ name: "lodash", ecosystem: "npm", version: "4.17.20" }],
    }),
  });
  assert.equal(batch.status, 200);
  const data = await batch.json();
  assert.ok(Array.isArray(data.results));

  const oversized = Array.from({ length: 101 }, () => ({ name: "lodash", ecosystem: "npm" }));
  const tooBig = await fetch(`${BASE}/v1/audit/batch`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ packages: oversized }),
  });
  assert.equal(tooBig.status, 413);
  console.log("All Worker v0.2.0 smoke tests passed.");
}

run();
