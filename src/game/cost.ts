import { BUILDINGS, RES_META, UNITS } from "./data";
import { RES_KEYS } from "./calc";
import type { BuildingKey, Kingdom, Resources, UnitKey } from "./types";

export const costText = (c: Partial<Resources>) =>
  RES_KEYS.filter((r) => c[r]).map((r) => `${Math.round(c[r] as number)} ${RES_META[r].name}`).join(", ");
export const canAfford = (k: Kingdom, c: Partial<Resources>) => RES_KEYS.every((r) => k.res[r] >= (c[r] ?? 0));
export const pay = (k: Kingdom, c: Partial<Resources>) => RES_KEYS.forEach((r) => (k.res[r] -= c[r] ?? 0));
export const gainRes = (k: Kingdom, c: Partial<Resources>) => RES_KEYS.forEach((r) => (k.res[r] += c[r] ?? 0));

export function buildingCost(k: Kingdom, key: BuildingKey): Partial<Resources> {
  const queued = k.queue.filter((q) => q.key === key).length;
  const f = Math.pow(1.28, k.buildings[key] + queued);
  const out: Partial<Resources> = {};
  for (const r of RES_KEYS) {
    const b = BUILDINGS[key].cost[r];
    if (b) out[r] = Math.round(b * f);
  }
  return out;
}
export const reqMet = (k: Kingdom, req?: { b: BuildingKey; lvl: number }) => !req || k.buildings[req.b] >= req.lvl;

export function unitCost(k: Kingdom, unit: UnitKey, n: number): Partial<Resources> {
  const out: Partial<Resources> = {};
  for (const r of RES_KEYS) {
    const b = UNITS[unit].cost[r];
    if (b) out[r] = Math.ceil(b * n * (r === "emas" && k.policies.wajibMiliter ? 0.75 : 1));
  }
  return out;
}
