import { test } from "node:test";
import assert from "node:assert/strict";
import * as W from "../index.js";
const { Simulator } = W;
test("defaults and bounds", () => {
  assert.equal(W.config().stations, 20);
  assert.throws(() => W.config({ stations: 0 }));
  assert.throws(() => W.config({ cwMin: 31, cwMax: 15 }));
  assert.throws(() => W.config({ cwMin: 16 }));
  assert.throws(() => W.config({ seed: NaN }));
});
test("reproducible PRNG", () => {
  let a = W.rng(42),
    b = W.rng(42);
  for (let i = 0; i < 100; i++) {
    let x = a();
    assert.equal(x, b());
    assert.ok(x >= 0 && x < 1);
  }
});
test("reproducible full trajectory", () => {
  let a = new Simulator(),
    b = new Simulator();
  assert.deepEqual(a.run(5000), b.run(5000));
  assert.deepEqual(a.stations, b.stations);
});
test("single STA no collisions", () => {
  let s = new Simulator({ stations: 1 });
  let r = s.run(1000);
  assert.equal(r.collision, 0);
  assert.equal(r.fairness, 1);
  assert.ok(r.success > 0);
});
test("idle countdown advances time", () => {
  let s = new Simulator({ stations: 2 });
  s.stations[0].backoff = 3;
  s.stations[1].backoff = 5;
  assert.equal(s.step().kind, "idle");
  assert.equal(s.elapsed, 27);
  assert.deepEqual(
    s.stations.map((x) => x.backoff),
    [0, 2],
  );
});
test("success freezes other STA, resets CW", () => {
  let s = new Simulator({ stations: 2 });
  Object.assign(s.stations[0], { backoff: 0, cw: 63, retries: 2 });
  s.stations[1].backoff = 4;
  assert.equal(s.step().kind, "success");
  assert.equal(s.stations[1].backoff, 4);
  assert.equal(s.stations[0].cw, 15);
  assert.equal(s.stations[0].retries, 0);
  assert.equal(s.elapsed, 300);
});
test("collision doubles contention window and freezes other STA", () => {
  let s = new Simulator({ stations: 3 });
  s.stations[0].backoff = s.stations[1].backoff = 0;
  s.stations[2].backoff = 4;
  assert.equal(s.step().kind, "collision");
  assert.equal(s.stations[0].cw, 31);
  assert.equal(s.stations[1].cw, 31);
  assert.equal(s.stations[2].backoff, 4);
  assert.equal(s.collidedAttempts, 2);
});
test("CW cap", () => {
  let s = new Simulator({ stations: 2, cwMin: 15, cwMax: 31 });
  for (let i = 0; i < 3; i++) {
    s.stations.forEach((x) => (x.backoff = 0));
    s.step();
  }
  assert.ok(s.stations.every((x) => x.cw === 31));
});
test("fixed window stays fixed", () => {
  let s = new Simulator({ stations: 2, mode: "fixed" });
  s.stations.forEach((x) => (x.backoff = 0));
  s.step();
  assert.ok(s.stations.every((x) => x.cw === 15));
});
test("retry limit drops and resets", () => {
  let s = new Simulator({ stations: 2, retryLimit: 0 });
  s.stations.forEach((x) => (x.backoff = 0));
  s.step();
  assert.equal(s.drops, 2);
  assert.ok(s.stations.every((x) => x.retries === 0 && x.cw === 15));
});
test("accounting invariants and throughput", () => {
  let s = new Simulator({ stations: 40 });
  let r = s.run(10000);
  assert.equal(r.attempts, r.success + r.collidedAttempts);
  assert.equal(r.elapsedUs, r.idleSlots * 9 + (r.success + r.collision) * 300);
  assert.equal(r.throughput, (r.success * 1500 * 8) / r.elapsedUs);
  assert.equal(
    r.success,
    s.stations.reduce((n, x) => n + x.success, 0),
  );
  assert.ok(r.fairness >= 1 / 40 && r.fairness <= 1);
  assert.ok(r.collisionRate >= 0 && r.collisionRate <= 100);
});
test("zero samples are well defined", () => {
  let r = new Simulator().stats();
  assert.equal(r.throughput, 0);
  assert.equal(r.fairness, null);
  assert.equal(r.collisionRate, 0);
});
test("run validates event count", () => {
  let s = new Simulator();
  assert.throws(() => s.run(-1));
  assert.throws(() => s.run(1.5));
  assert.equal(s.run(0).events, 0);
});
test("sweep deterministic and independent", () => {
  const c = { stations: 10 };
  const a = W.sweep(c, [15, 31], 1000, 3),
    b = W.sweep(c, [15, 31], 1000, 3);
  assert.deepEqual(a, b);
  assert.equal(a.length, 2);
  assert.equal(a[0].repeats, 3);
  assert.ok(a.every((x) => x.sd >= 0));
  assert.throws(() => W.sweep(c, [16], 1000, 3));
});
test("CSV escaping", () => {
  assert.equal(W.csv([{ name: 'a,"b', n: 3 }]), 'name,n\n"a,""b",3');
  assert.equal(W.csv([]), "");
});
