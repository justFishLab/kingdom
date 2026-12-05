import { getNextSnapshot, setup } from "xstate";
import type { Plot, Relation, RelStatus } from "./types";

/* ---------- mesin status hubungan antar kerajaan ---------- */
type RelCtx = { score: number; truce: number };
type RelEv = { type: "WAR" } | { type: "TRADE" } | { type: "ALLY" } | { type: "BREAK" } | { type: "PEACE" } | { type: "DECAY" };
export type RelEventType = RelEv["type"];

const relMachine = setup({
  types: { context: {} as RelCtx, events: {} as RelEv },
  guards: {
    canWar: ({ context }) => context.truce <= 0,
    canTrade: ({ context }) => context.score >= 5,
    canAlly: ({ context }) => context.score >= 40,
    allyDecays: ({ context }) => context.score < 10,
    tradeDecays: ({ context }) => context.score < -20,
  },
}).createMachine({
  id: "relasi",
  initial: "damai",
  context: { score: 0, truce: 0 },
  states: {
    damai: { on: { WAR: { guard: "canWar", target: "perang" }, TRADE: { guard: "canTrade", target: "dagang" }, ALLY: { guard: "canAlly", target: "aliansi" } } },
    dagang: { on: { WAR: { guard: "canWar", target: "perang" }, ALLY: { guard: "canAlly", target: "aliansi" }, BREAK: "damai", DECAY: { guard: "tradeDecays", target: "damai" } } },
    aliansi: { on: { WAR: "perang", BREAK: "damai", DECAY: { guard: "allyDecays", target: "damai" } } },
    perang: { on: { PEACE: "damai" } },
  },
});

/** Mengirim peristiwa ke mesin; mengubah status hanya bila transisi sah. Mengembalikan true bila status berubah. */
export function relEvent(r: Relation, type: RelEventType): boolean {
  const snap = relMachine.resolveState({ value: r.status, context: { score: r.score, truce: r.truce } });
  const next = getNextSnapshot(relMachine, snap, { type } as RelEv);
  const v = next.value as RelStatus;
  if (v === r.status) return false;
  r.status = v;
  return true;
}

export function setRelStatus(r: Relation, st: RelStatus) {
  relEvent(r, st === "dagang" ? "TRADE" : st === "aliansi" ? "ALLY" : st === "perang" ? "WAR" : "BREAK");
}

/* ---------- mesin tahap komplot ---------- */
type PlotCtx = { progress: number; supporters: number; kind: Plot["kind"] };
const backed = (c: PlotCtx) => c.kind !== "kudeta" || c.supporters >= 1;

const plotMachine = setup({
  types: { context: {} as PlotCtx, events: {} as { type: "EVAL" } },
  guards: {
    g20: ({ context }) => context.progress >= 20,
    g55: ({ context }) => context.progress >= 55 && backed(context),
    g90: ({ context }) => context.progress >= 90 && backed(context),
    lostBacking: ({ context }) => !backed(context),
  },
}).createMachine({
  id: "komplot",
  initial: "merekrut",
  context: { progress: 0, supporters: 0, kind: "intrik" },
  states: {
    merekrut: { on: { EVAL: { guard: "g20", target: "merencanakan" } } },
    merencanakan: { on: { EVAL: { guard: "g55", target: "siap" } } },
    siap: { on: { EVAL: [{ guard: "lostBacking", target: "merencanakan" }, { guard: "g90", target: "bergerak" }] } },
    bergerak: { on: { EVAL: { guard: "lostBacking", target: "siap" } } },
  },
});

export function plotStage(p: Pick<Plot, "progress" | "supporters" | "kind" | "stage">): Plot["stage"] {
  let stage = p.stage ?? "merekrut";
  const context = { progress: p.progress, supporters: p.supporters.length, kind: p.kind };
  for (let i = 0; i < 4; i++) {
    const snap = plotMachine.resolveState({ value: stage, context });
    const next = getNextSnapshot(plotMachine, snap, { type: "EVAL" }).value as Plot["stage"];
    if (next === stage) break;
    stage = next;
  }
  return stage;
}

export const STAGE_DETECT: Record<Plot["stage"], number> = { merekrut: 0.7, merencanakan: 1, siap: 1.4, bergerak: 1.8 };
