import type { GameState, LogCat } from "./types";

export interface Rng {
  next(): number;
  chance(p: number): boolean;
  int(a: number, b: number): number;
  range(a: number, b: number): number;
  pick<T>(arr: T[]): T;
}

// Generator acak deterministik (mulberry32); state disimpan di save game.
export function makeRng(holder: { seed: number }): Rng {
  const next = () => {
    holder.seed = (holder.seed + 0x6d2b79f5) >>> 0;
    let t = holder.seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    chance: (p) => next() < p,
    int: (a, b) => Math.floor(a + next() * (b - a + 1)),
    range: (a, b) => a + next() * (b - a),
    pick: <T,>(arr: T[]) => arr[Math.floor(next() * arr.length)],
  };
}

export function nid(s: GameState): number {
  return s.nextId++;
}

// sev: 0 = info, 1 = peringatan, 2 = penting/bahaya. kingdomId 0 = kabar dunia.
export function addLog(
  s: GameState,
  kingdomId: number,
  cat: LogCat,
  text: string,
  sev: 0 | 1 | 2 = 0,
  why?: string,
) {
  s.log.push({ id: s.nextId++, turn: s.turn, kingdomId, cat, text, sev, why });
  if (s.log.length > 450) s.log.splice(0, s.log.length - 450);
}
