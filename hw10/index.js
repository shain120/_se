// @ts-self-types="./index.d.ts"
// Adapted from HW3 WiFi Lab. Single contention domain, saturated traffic.
const WINDOWS = Object.freeze([3, 7, 15, 31, 63, 127, 255, 511, 1023]);
const DEFAULTS = Object.freeze({
  stations: 20,
  cwMin: 15,
  cwMax: 1023,
  mode: "binary",
  retryLimit: 7,
  slotUs: 9,
  successUs: 300,
  collisionUs: 300,
  payload: 1500,
  seed: 42,
});
function config(input = {}) {
  const c = { ...DEFAULTS, ...input };
  for (const [k, min, max] of [
    ["stations", 1, 100],
    ["retryLimit", 0, 15],
    ["slotUs", 1, 1000],
    ["successUs", 1, 100000],
    ["collisionUs", 1, 100000],
    ["payload", 1, 100000],
    ["seed", 0, 4294967295],
  ]) {
    if (!Number.isInteger(c[k]) || c[k] < min || c[k] > max)
      throw Error(`${k}: expected integer ${min}–${max}`);
  }
  if (
    !WINDOWS.includes(c.cwMin) ||
    !WINDOWS.includes(c.cwMax) ||
    c.cwMin > c.cwMax
  )
    throw Error("CWmin / CWmax 不合法");
  if (!["fixed", "binary"].includes(c.mode)) throw Error("Unknown mode");
  return c;
}
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
class Simulator {
  constructor(input) {
    this.c = config(input);
    this.random = rng(this.c.seed);
    this.stations = Array.from({ length: this.c.stations }, (_, i) => ({
      id: i + 1,
      cw: this.c.cwMin,
      backoff: this.draw(this.c.cwMin),
      retries: 0,
      success: 0,
      attempts: 0,
      collisions: 0,
      drops: 0,
    }));
    this.elapsed = 0;
    this.events = 0;
    this.idleSlots = 0;
    this.success = 0;
    this.collision = 0;
    this.attempts = 0;
    this.collidedAttempts = 0;
    this.drops = 0;
    this.last = { kind: "ready", ids: [], slots: 0 };
  }
  draw(cw) {
    return Math.floor(this.random() * (cw + 1));
  }
  step() {
    const c = this.c,
      min = Math.min(...this.stations.map((s) => s.backoff));
    this.events++;
    if (min > 0) {
      for (const s of this.stations) s.backoff -= min;
      this.elapsed += min * c.slotUs;
      this.idleSlots += min;
      return (this.last = { kind: "idle", ids: [], slots: min });
    }
    const tx = this.stations.filter((s) => s.backoff === 0);
    this.attempts += tx.length;
    for (const s of tx) s.attempts++;
    if (tx.length === 1) {
      this.success++;
      this.elapsed += c.successUs;
      const s = tx[0];
      s.success++;
      s.retries = 0;
      s.cw = c.cwMin;
      s.backoff = this.draw(s.cw);
      return (this.last = { kind: "success", ids: [s.id], slots: 0 });
    }
    this.collision++;
    this.collidedAttempts += tx.length;
    this.elapsed += c.collisionUs;
    for (const s of tx) {
      s.collisions++;
      s.retries++;
      if (s.retries > c.retryLimit) {
        s.drops++;
        this.drops++;
        s.retries = 0;
        s.cw = c.cwMin;
      } else if (c.mode === "binary") {
        s.cw = Math.min(c.cwMax, 2 * (s.cw + 1) - 1);
      }
      s.backoff = this.draw(s.cw);
    }
    return (this.last = {
      kind: "collision",
      ids: tx.map((s) => s.id),
      slots: 0,
    });
  }
  run(n) {
    if (!Number.isInteger(n) || n < 0 || n > 1000000)
      throw Error("Invalid event count");
    for (let i = 0; i < n; i++) this.step();
    return this.stats();
  }
  stats() {
    const busy = this.success + this.collision,
      sum = this.success,
      squares = this.stations.reduce((n, s) => n + s.success * s.success, 0);
    return {
      events: this.events,
      elapsedUs: this.elapsed,
      idleSlots: this.idleSlots,
      success: this.success,
      collision: this.collision,
      attempts: this.attempts,
      collidedAttempts: this.collidedAttempts,
      drops: this.drops,
      throughput: this.elapsed
        ? (this.success * this.c.payload * 8) / this.elapsed
        : 0,
      collisionRate: busy ? (100 * this.collision) / busy : 0,
      attemptCollisionRate: this.attempts
        ? (100 * this.collidedAttempts) / this.attempts
        : 0,
      fairness: squares ? (sum * sum) / (this.c.stations * squares) : null,
    };
  }
}
function sweep(input, windows, events, repeats = 3) {
  const c = config(input);
  if (!Number.isInteger(repeats) || repeats < 1 || repeats > 20)
    throw Error("Invalid repeats");
  if (
    !Array.isArray(windows) ||
    !windows.length ||
    windows.some((w) => !WINDOWS.includes(w) || w > c.cwMax)
  )
    throw Error("Invalid windows");
  return windows.map((cw) => {
    const runs = Array.from({ length: repeats }, (_, i) =>
      new Simulator({ ...c, cwMin: cw, seed: (c.seed + i) >>> 0 }).run(events),
    );
    const avg = (k) => runs.reduce((a, b) => a + b[k], 0) / repeats;
    const t = avg("throughput");
    return {
      cwMin: cw,
      repeats,
      events,
      throughput: t,
      sd: Math.sqrt(
        runs.reduce((a, b) => a + (b.throughput - t) ** 2, 0) / repeats,
      ),
      collisionRate: avg("collisionRate"),
      attemptCollisionRate: avg("attemptCollisionRate"),
      drops: avg("drops"),
      fairness: runs.every((r) => r.fairness !== null) ? avg("fairness") : null,
    };
  });
}
function csv(rows) {
  if (!rows.length) return "";
  const keys = Object.keys(rows[0]);
  return [
    keys.join(","),
    ...rows.map((r) =>
      keys
        .map((k) => {
          const v = r[k];
          return v == null
            ? ""
            : typeof v === "number"
              ? String(v)
              : '"' + String(v).replace(/"/g, '""') + '"';
        })
        .join(","),
    ),
  ].join("\n");
}
export { WINDOWS, DEFAULTS, config, rng, Simulator, sweep, csv };
