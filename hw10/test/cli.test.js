import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { Simulator } from "../index.js";
const cli = fileURLToPath(new URL("../cli.js", import.meta.url));
test("JSON results match the imported simulator", () => {
  const result = spawnSync(
    process.execPath,
    [cli, "--events", "117", "--stations", "8", "--seed", "42"],
    { encoding: "utf8" },
  );
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(
    JSON.parse(result.stdout),
    new Simulator({ stations: 8 }).run(117),
  );
});
test("reject malformed CLI arguments", () => {
  for (const args of [
    ["--events", "-1"],
    ["--events", "2", "--stations", "0"],
    ["--seed", "1"],
  ]) {
    const result = spawnSync(process.execPath, [cli, ...args]);
    assert.equal(result.status, 1);
  }
});
test(
  "the web server exposes only the self-contained page on loopback",
  { timeout: 10000 },
  async (t) => {
    const child = spawn(process.execPath, [cli, "--port", "0"]);
    t.after(() => child.kill());
    const [line] = await once(child.stdout, "data", {
      signal: AbortSignal.timeout(5000),
    });
    const url = line.toString().match(/http:\/\/127\.0\.0\.1:\d+\//)[0];
    const res = await fetch(url);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /CSMA\/CA/);
    assert.match(html, /class Simulator/);
    assert.equal((await fetch(url + "package.json")).status, 404);
  },
);
test("the demo shows an idle slot then the collision from the original seed", () => {
  const sim = new Simulator({ stations: 8 });
  sim.run(117);
  assert.deepEqual(sim.last.ids, [7]);
  assert.equal(sim.step().kind, "idle");
  assert.deepEqual(sim.step().ids, [8]);
  assert.equal(sim.step().slots, 1);
  assert.deepEqual(sim.step(), { kind: "collision", ids: [5, 6], slots: 0 });
});
