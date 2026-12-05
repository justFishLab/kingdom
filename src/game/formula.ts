import { all, create } from "mathjs/number";
import { METRICS } from "./metrics";
import type { GameState, Kingdom } from "./types";

// Mesin rumus untuk aturan jika-maka. Fungsi yang berbahaya dinonaktifkan agar ekspresi pengguna tetap aman.
const math = create(all, { number: "number" });
const evaluate = math.evaluate.bind(math);
const blocked = () => {
  throw new Error("fungsi ini dinonaktifkan");
};
math.import({ import: blocked, createUnit: blocked, evaluate: blocked, parse: blocked, simplify: blocked, derivative: blocked, resolve: blocked }, { override: true });

export type Scope = Record<string, number>;

export function buildScope(s: GameState, k: Kingdom): Scope {
  const out: Scope = {};
  for (const [key, m] of Object.entries(METRICS)) {
    const v = m.get(s, k);
    out[key] = Number.isFinite(v) ? v : 0;
  }
  return out;
}

export function evaluateFormula(expr: string, scope: Scope): number | boolean {
  if (expr.length > 160) throw new Error("rumus terlalu panjang (maksimal 160 karakter)");
  const r = evaluate(expr, { ...scope });
  if (typeof r === "boolean" || (typeof r === "number" && Number.isFinite(r))) return r;
  throw new Error("hasil rumus harus berupa angka atau benar/salah");
}

export interface FormulaCheck {
  ok: boolean;
  value?: number | boolean;
  error?: string;
}
export function checkFormula(expr: string, scope: Scope): FormulaCheck {
  try {
    return { ok: true, value: evaluateFormula(expr, scope) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "tidak dapat dihitung" };
  }
}
