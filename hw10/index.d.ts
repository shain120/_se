export interface Config {
  stations: number;
  cwMin: number;
  cwMax: number;
  mode: "binary" | "fixed";
  retryLimit: number;
  slotUs: number;
  successUs: number;
  collisionUs: number;
  payload: number;
  seed: number;
}
export interface Station {
  id: number;
  cw: number;
  backoff: number;
  retries: number;
  success: number;
  attempts: number;
  collisions: number;
  drops: number;
}
export interface ChannelEvent {
  kind: "ready" | "idle" | "success" | "collision";
  ids: number[];
  slots: number;
}
export interface Stats {
  events: number;
  elapsedUs: number;
  idleSlots: number;
  success: number;
  collision: number;
  attempts: number;
  collidedAttempts: number;
  drops: number;
  throughput: number;
  collisionRate: number;
  attemptCollisionRate: number;
  fairness: number | null;
}
export interface Comparison {
  cwMin: number;
  repeats: number;
  events: number;
  throughput: number;
  sd: number;
  collisionRate: number;
  attemptCollisionRate: number;
  drops: number;
  fairness: number | null;
}
export const WINDOWS: readonly number[];
export const DEFAULTS: Readonly<Config>;
export function config(input?: Partial<Config>): Config;
export function rng(seed: number): () => number;
export class Simulator {
  constructor(input?: Partial<Config>);
  c: Config;
  stations: Station[];
  last: ChannelEvent;
  events: number;
  elapsed: number;
  idleSlots: number;
  success: number;
  collision: number;
  attempts: number;
  collidedAttempts: number;
  drops: number;
  random: () => number;
  draw(cw: number): number;
  step(): ChannelEvent;
  run(n: number): Stats;
  stats(): Stats;
}
export function sweep(
  input: Partial<Config>,
  windows: readonly number[],
  events: number,
  repeats?: number,
): Comparison[];
export function csv(rows: readonly object[]): string;
