"use client";

import { del as idbDel, get as idbGet, set as idbSet } from "idb-keyval";
import { create } from "zustand";
import { getEngine, getEngineKind } from "@/engine/client";
import { getPlayer, headcount } from "@/game/calc";
import type { ForecastSample } from "@/game/forecast-summary";
import type { FormulaCheck } from "@/game/formula";
import { STATE_VERSION, type ActionResult, type GameState, type LogEntry } from "@/game/types";

export const STORAGE_KEY = "regnant_game";
const AUTO_KEY = "regnant_autoscene";

export interface ReportDelta { label: string; before: number; after: number }
export interface Report { fromTurn: number; toTurn: number; deltas: ReportDelta[]; entries: LogEntry[]; msg: string; scenes: { id: number; title: string }[] }

interface Store {
  gid: string | null;
  state: GameState | null;
  phase: "idle" | "loading" | "ready" | "error";
  error: string;
  report: Report | null;
  saving: "ok" | "pending" | "error";
  engine: string;
  sceneId: number | null;
  autoScene: boolean;
  init: (gid: string) => Promise<void>;
  dispatch: (action: Record<string, unknown>) => Promise<ActionResult>;
  closeReport: () => void;
  openScene: (id: number) => void;
  closeScene: () => void;
  toggleAutoScene: () => void;
  forecast: (months: number, runs: number, seed: number) => Promise<ForecastSample[]>;
  checkFormula: (expr: string) => Promise<FormulaCheck>;
}

const toast = (d: ActionResult) => window.dispatchEvent(new CustomEvent("toast", { detail: d }));

function buildReport(before: GameState, after: GameState, msg: string): Report {
  const a = getPlayer(before);
  const b = getPlayer(after);
  const entries = after.log
    .filter((l) => l.turn > before.turn && l.turn <= after.turn && (l.kingdomId === after.playerId || l.kingdomId === 0))
    .sort((x, y) => y.sev - x.sev || x.turn - y.turn)
    .slice(0, 40);
  const scenes = after.scenes.filter((sc) => sc.turn > before.turn && sc.turn <= after.turn && sc.kingdomId === after.playerId).map((sc) => ({ id: sc.id, title: sc.title }));
  return {
    fromTurn: before.turn, toTurn: after.turn, msg, entries, scenes,
    deltas: [
      { label: "Emas", before: a.res.emas, after: b.res.emas },
      { label: "Pangan", before: a.res.pangan, after: b.res.pangan },
      { label: "Penduduk", before: a.pop, after: b.pop },
      { label: "Pasukan", before: headcount(before, a), after: headcount(after, b) },
      { label: "Stabilitas", before: a.stability, after: b.stability },
      { label: "Legitimasi", before: a.legitimacy, after: b.legitimacy },
      { label: "Prestise", before: a.prestige, after: b.prestige },
    ],
  };
}

let chain: Promise<unknown> = Promise.resolve();
let saveTimer: ReturnType<typeof setTimeout> | undefined;
let listening = false;

export const useGame = create<Store>()((set, get) => {
  async function flush(beacon = false) {
    const { gid, state } = get();
    if (!gid || !state) return;
    const body = JSON.stringify({ id: gid, state });
    try {
      if (beacon && typeof navigator !== "undefined" && navigator.sendBeacon) {
        navigator.sendBeacon("/api/game/save", new Blob([body], { type: "application/json" }));
        return;
      }
      const r = await fetch("/api/game/save", { method: "POST", headers: { "content-type": "application/json" }, body });
      set({ saving: r.ok ? "ok" : "error" });
    } catch {
      set({ saving: "error" });
    }
  }
  function scheduleSave() {
    set({ saving: "pending" });
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => void flush(), 800);
  }

  return {
    gid: null, state: null, phase: "idle", error: "", report: null, saving: "ok", engine: "", sceneId: null, autoScene: true,

    init: async (gid) => {
      if (get().gid === gid && get().state) return;
      set({ gid, state: null, phase: "loading", error: "", report: null, sceneId: null });
      try {
        const server = await fetch(`/api/game/load?id=${encodeURIComponent(gid)}`)
          .then((r) => (r.ok ? (r.json() as Promise<{ ok: boolean; state?: GameState }>) : null))
          .catch(() => null);
        let local: GameState | undefined;
        try {
          local = await idbGet<GameState>(`regnant:${gid}`);
        } catch {
          local = undefined;
        }
        let state: GameState | null = server?.ok && server.state ? server.state : null;
        const usedLocal = !!local && (!state || local.turn > state.turn);
        if (usedLocal && local) state = local;
        if (!state) {
          set({ phase: "error", error: "Permainan tidak ditemukan. Mungkin sudah dihapus atau tautannya salah." });
          return;
        }
        if (state.version !== STATE_VERSION) {
          set({ phase: "error", error: "Simpanan ini berasal dari versi lama dan tidak kompatibel. Mulailah dunia baru." });
          return;
        }
        let auto = true;
        try {
          auto = window.localStorage.getItem(AUTO_KEY) !== "0";
        } catch {
          auto = true;
        }
        const eng = await getEngine();
        await eng.load(state);
        set({ state, phase: "ready", engine: getEngineKind(), autoScene: auto });
        if (usedLocal) scheduleSave();
        if (!listening && typeof window !== "undefined") {
          listening = true;
          window.addEventListener("pagehide", () => void flush(true));
        }
      } catch (e) {
        set({ phase: "error", error: e instanceof Error ? e.message : "Gagal memuat permainan." });
      }
    },

    dispatch: (action) => {
      const run = async (): Promise<ActionResult> => {
        const st = get();
        if (!st.state || !st.gid) return { ok: false, msg: "Permainan belum siap." };
        try {
          const eng = await getEngine();
          const before = st.state;
          const { result, state } = await eng.act(action);
          set({ state });
          const shown = result.scene != null && get().autoScene;
          if (!shown) toast(result.scene != null ? { ...result, msg: `${result.msg} (adegan tersimpan di Arsip Adegan)` } : result);
          if (shown) set({ sceneId: result.scene as number });
          if (action.type === "endTurn" && result.ok) set({ report: buildReport(before, state, result.msg) });
          idbSet(`regnant:${st.gid}`, state).catch(() => undefined);
          scheduleSave();
          return result;
        } catch (e) {
          const r = { ok: false, msg: e instanceof Error ? `Galat mesin: ${e.message}` : "Galat mesin." };
          toast(r);
          return r;
        }
      };
      const p = chain.then(run, run);
      chain = p.catch(() => undefined);
      return p;
    },

    closeReport: () => set({ report: null }),
    openScene: (id) => set({ sceneId: id }),
    closeScene: () => set({ sceneId: null }),
    toggleAutoScene: () => {
      const next = !get().autoScene;
      set({ autoScene: next });
      try {
        window.localStorage.setItem(AUTO_KEY, next ? "1" : "0");
      } catch {
        /* abaikan */
      }
    },
    forecast: async (months, runs, seed) => (await getEngine()).forecast(months, runs, seed),
    checkFormula: async (expr) => (await getEngine()).checkFormula(expr),
  };
});

export function useGameState(): GameState {
  return useGame((s) => s.state) as GameState;
}

export async function forgetLocal(gid: string) {
  try {
    await idbDel(`regnant:${gid}`);
  } catch {
    /* abaikan */
  }
}
