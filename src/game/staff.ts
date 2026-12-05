import { DEPTS } from "./data";
import { clamp, deptPower, getKingdom, getNpc } from "./calc";
import type { Agent, DeptKey, GameState, Kingdom, MissionKind } from "./types";

// Data statis dan rumus murni untuk intelijen dan rumah tangga istana (aman diimpor oleh UI).
export interface MissionDef {
  name: string;
  icon: string;
  desc: string;
  cost: number;
  dur: number;
  target: "npc" | "kingdom" | "none";
}

export const MISSIONS: Record<MissionKind, MissionDef> = {
  selidiki: { name: "Selidiki Tokoh", icon: "m-selidiki", desc: "Menguntit satu tokoh istana: kesetiaan, ambisi, dan persekongkolannya.", cost: 60, dur: 2, target: "npc" },
  awasi: { name: "Awasi Kerajaan Asing", icon: "m-awasi", desc: "Mengumpulkan kekuatan militer, kas, dan rencana kerajaan lain.", cost: 80, dur: 3, target: "kingdom" },
  rumah: { name: "Sapu Rumah Tangga", icon: "m-rumah", desc: "Mencari pelayan yang menjual rahasia istana.", cost: 50, dur: 2, target: "none" },
  surat: { name: "Surat Rahasia", icon: "m-surat", desc: "Mengantar pesan pribadi kepada penguasa asing. Hubungan membaik bila diterima.", cost: 40, dur: 2, target: "kingdom" },
  desas: { name: "Sebar Desas-desus", icon: "m-desas", desc: "Melemahkan legitimasi dan stabilitas kerajaan lain. Berisiko memicu murka.", cost: 120, dur: 3, target: "kingdom" },
  curi: { name: "Curi Perbendaharaan", icon: "m-curi", desc: "Menggondol emas dari kas kerajaan lain.", cost: 100, dur: 3, target: "kingdom" },
  lindungi: { name: "Pengawalan Bayangan", icon: "m-lindungi", desc: "Menyebar pengawal tersembunyi selama enam bulan. Peluang racun berhasil turun 30%.", cost: 90, dur: 1, target: "none" },
};

export const RECRUIT_COST = 150;
export const agentCap = (k: Kingdom) => 1 + k.buildings.intel * 2 + Math.floor((k.household.kurir ?? 0) / 2);
export const activeAgents = (s: GameState, kid: number) => s.agents.filter((a) => a.kingdomId === kid && a.status !== "gugur");

export function networkReliability(s: GameState, k: Kingdom, agent?: Agent): number {
  return clamp(Math.round(38 + (agent ? agent.skill * 0.45 : 20) + 4 * k.buildings.intel + 3 * deptPower(s, k, "kurir") + 2 * k.buildings.perpustakaan + 2 * deptPower(s, k, "kepala")), 30, 97);
}

export function missionDifficulty(s: GameState, kind: MissionKind, targetId: number): number {
  const def = MISSIONS[kind];
  if (def.target === "npc") {
    const n = getNpc(s, targetId);
    return n ? 0.05 + n.intrigue / 350 + (n.plot ? 0.05 : 0) : 0.12;
  }
  if (def.target === "kingdom") {
    const t = getKingdom(s, targetId);
    return t ? 0.08 + t.buildings.intel * 0.05 + (t.personality === "licik" ? 0.1 : 0) : 0.12;
  }
  return 0.12;
}

export function missionChance(s: GameState, k: Kingdom, agent: Agent, kind: MissionKind, targetId: number): number {
  return clamp(0.55 + agent.skill / 220 + 0.04 * k.buildings.intel - missionDifficulty(s, kind, targetId), 0.12, 0.95);
}

export const DEPT_KEYS = Object.keys(DEPTS) as DeptKey[];
export const deptCost = (level: number) => Math.round(120 * Math.pow(level + 1, 1.35));
