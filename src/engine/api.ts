import { applyAction, type Action } from "@/game/actions";
import { buildScope, checkFormula, type FormulaCheck } from "@/game/formula";
import { forecastBatch } from "@/game/forecast";
import type { ForecastSample } from "@/game/forecast-summary";
import { getPlayer } from "@/game/calc";
import { migrateState } from "@/game/migrate";
import type { ActionResult, GameState } from "@/game/types";
import { actionSchema } from "./schemas";

export interface ActResponse {
  result: ActionResult;
  state: GameState;
}

export interface EngineApi {
  ping(): boolean | Promise<boolean>;
  load(state: GameState): boolean | Promise<boolean>;
  act(action: Record<string, unknown>): ActResponse | Promise<ActResponse>;
  forecast(months: number, runs: number, seed: number): ForecastSample[] | Promise<ForecastSample[]>;
  checkFormula(expr: string): FormulaCheck | Promise<FormulaCheck>;
}

/** Seluruh logika game berada di sini. Dijalankan di Web Worker; bila tidak tersedia, dijalankan di thread utama. */
export function createEngineApi(): EngineApi {
  let state: GameState | null = null;
  const need = () => {
    if (!state) throw new Error("Mesin belum dimuat");
    return state;
  };
  return {
    ping: () => true,
    load: (s) => {
      // Jangan berbagi referensi dengan store UI saat fallback berjalan di main thread.
      state = migrateState(structuredClone(s));
      return true;
    },
    act: (action) => {
      const s = need();
      const parsed = actionSchema.safeParse(action);
      if (!parsed.success) return { result: { ok: false, msg: "Aksi tidak valid." }, state: structuredClone(s) };
      const result = applyAction(s, parsed.data as Action);
      return { result, state: structuredClone(s) };
    },
    forecast: (months, runs, seed) => forecastBatch(need(), months, runs, seed),
    checkFormula: (expr) => {
      const s = need();
      return checkFormula(expr, buildScope(s, getPlayer(s)));
    },
  };
}
