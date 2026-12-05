import Graph from "graphology";
import betweennessCentrality from "graphology-metrics/centrality/betweenness";
import { clamp, consortsOf, deptPower, getNpc, permaisuriOf } from "./calc";
import { haremDecision } from "./events";
import { aiFamily, giveBirth } from "./family";
import { KIN_BASE } from "./interactions";
import { plotStage } from "./machines";
import type { GameState, Kingdom, Npc, Plot, TieKind } from "./types";
import { addLog, type Rng } from "./util";

/* ---------- komplot ---------- */
export function startPlot(s: GameState, k: Kingdom, n: Npc, kind?: Plot["kind"], progress = 0) {
  const kd: Plot["kind"] =
    kind ?? (n.martial > 60 && n.faction === "militer" ? "kudeta"
      : n.ambition > 75 && n.martial > 45 && (n.kin === "anak" || n.kin === "saudara") ? "kudeta"
      : n.intrigue > 55 ? "racun" : "intrik");
  n.plot = { kind: kd, progress, supporters: [], revealed: false, since: s.turn, stage: "merekrut" };
  n.plot.stage = plotStage(n.plot);
  void k;
}

/* ---------- jaringan sosial istana (graphology) ---------- */
export function buildGraph(s: GameState, kid: number) {
  const g = new Graph({ type: "undirected" });
  const mine = s.npcs.filter((n) => n.kingdomId === kid && n.alive);
  for (const n of mine) g.addNode(String(n.id));
  const link = (a: number | null, b: number | null) => {
    if (a == null || b == null) return;
    const x = String(a);
    const y = String(b);
    if (x !== y && g.hasNode(x) && g.hasNode(y)) g.mergeEdge(x, y);
  };
  for (const n of mine) {
    link(n.id, n.parentId);
    link(n.id, n.coParentId);
    link(n.id, n.spouseId);
  }
  for (const t of s.ties) link(t.a, t.b);
  return g;
}

/** Pengaruh sosial = campuran derajat (jumlah ikatan) dan betweenness (penghubung antar kubu). */
export function refreshClout(s: GameState, k: Kingdom) {
  const g = buildGraph(s, k.id);
  const bet = betweennessCentrality(g, { normalized: true }) as Record<string, number>;
  let maxD = 1;
  let maxB = 1e-9;
  g.forEachNode((nd) => {
    maxD = Math.max(maxD, g.degree(nd));
    maxB = Math.max(maxB, bet[nd] ?? 0);
  });
  for (const n of s.npcs) {
    if (n.kingdomId !== k.id || !n.alive) continue;
    const id = String(n.id);
    const d = g.hasNode(id) ? g.degree(id) : 0;
    const raw = (40 * d) / maxD + (60 * (bet[id] ?? 0)) / maxB + (n.office ? 8 : 0) + (n.id === k.rulerId ? 15 : 0);
    n.clout = Math.round(clamp(raw, 0, 100));
  }
}

function setTie(s: GameState, a: number, b: number, kind: TieKind, v: number) {
  const t = s.ties.find((q) => (q.a === a && q.b === b) || (q.a === b && q.b === a));
  if (t) {
    t.kind = kind;
    t.v = clamp(t.v + v, -100, 100);
  } else s.ties.push({ a, b, kind, v });
}

export function seedTies(s: GameState, rng: Rng, k: Kingdom) {
  const adults = s.npcs.filter((n) => n.kingdomId === k.id && n.alive && n.age >= 16 && n.id !== k.rulerId);
  let count = 0;
  for (let i = 0; i < adults.length && count < 30; i++) {
    for (let j = i + 1; j < adults.length && count < 30; j++) {
      const a = adults[i];
      const b = adults[j];
      if (a.faction === b.faction && rng.chance(0.22)) { setTie(s, a.id, b.id, "sahabat", rng.int(25, 45)); count++; }
      else if (a.faction !== b.faction && a.ambition > 48 && b.ambition > 48 && rng.chance(0.2)) { setTie(s, a.id, b.id, "saingan", -rng.int(25, 45)); count++; }
      else if (a.office && !b.office && b.loyalty > 60 && rng.chance(0.08)) { setTie(s, a.id, b.id, "pelindung", rng.int(20, 40)); count++; }
    }
  }
}

function tieTick(s: GameState, k: Kingdom, rng: Rng) {
  const mine = new Set(s.npcs.filter((n) => n.kingdomId === k.id && n.alive).map((n) => n.id));
  for (const t of s.ties) if (mine.has(t.a) && mine.has(t.b)) t.v *= 0.975;
  s.ties = s.ties.filter((t) => {
    const inK = mine.has(t.a) || mine.has(t.b);
    if (!inK) return true;
    if (!mine.has(t.a) || !mine.has(t.b)) return false; // salah satu sudah wafat
    return Math.abs(t.v) >= 8;
  });
  if (!rng.chance(0.3)) return;
  const pool = s.npcs.filter((n) => n.kingdomId === k.id && n.alive && n.status === "aktif" && n.age >= 16 && n.id !== k.rulerId);
  if (pool.length < 2) return;
  const a = rng.pick(pool);
  const b = rng.pick(pool.filter((x) => x.id !== a.id));
  if (a.faction === b.faction) setTie(s, a.id, b.id, "sahabat", rng.int(10, 20));
  else if (a.ambition > 50 && b.ambition > 50) setTie(s, a.id, b.id, "saingan", -rng.int(10, 20));
  else if (a.office && !b.office) setTie(s, a.id, b.id, "pelindung", rng.int(8, 16));
  const mineTies = s.ties.filter((t) => mine.has(t.a) && mine.has(t.b));
  if (mineTies.length > 60) {
    const weakest = mineTies.sort((x, y) => Math.abs(x.v) - Math.abs(y.v))[0];
    s.ties = s.ties.filter((t) => t !== weakest);
  }
}

/* ---------- tik sosial bulanan ---------- */
export function socialTick(s: GameState, k: Kingdom, rng: Rng) {
  const npcs = s.npcs.filter((n) => n.kingdomId === k.id && n.alive);
  // 1. kasih, percaya, dan gentar bergeser menuju titik netral
  for (const n of npcs) {
    if (n.id === k.rulerId) continue;
    const base = KIN_BASE[n.kin] ?? 30;
    n.kasih = clamp(n.kasih + (base - n.kasih) * (n.consort ? 0.015 : 0.03), 0, 100);
    n.gentar = clamp(n.gentar * 0.96, 0, 100);
    n.percaya = clamp(n.percaya + (clamp(n.loyalty * 0.8 + 10, 0, 100) - n.percaya) * 0.04, 0, 100);
    if (n.eduFocus && n.age < 16) n.eduMonths += 1 + 0.2 * k.buildings.sekolah + 0.2 * deptPower(s, k, "guru");
  }
  // 2. kecemburuan antar pendamping
  const cons = consortsOf(s, k);
  if (cons.length >= 2) {
    const fav = [...cons].sort((a, b) => b.kasih - a.kasih)[0];
    for (const c of cons) {
      if (c.id === fav.id) { c.jealousy = clamp(c.jealousy - 2, 0, 100); continue; }
      c.jealousy = clamp(c.jealousy + Math.max(0, fav.kasih - c.kasih - 15) * 0.06 * (1 - Math.min(0.5, 0.1 * deptPower(s, k, "dayang"))) - 1.2, 0, 100);
      if (c.jealousy > 70 && !c.plot && c.ambition > 40 && rng.chance(0.05)) {
        startPlot(s, k, c, c.intrigue > 50 ? "racun" : "intrik");
        if (k.isPlayer) addLog(s, k.id, "keluarga", `Dayang melaporkan ${c.name} memendam dendam. Pengawasan istana diperketat.`, 1);
      }
    }
    if (k.isPlayer && rng.chance(0.08) && !s.decisions.some((d) => d.kingdomId === k.id && d.kind === "keluarga")) {
      const rival = cons.filter((c) => c.id !== fav.id && fav.kasih - c.kasih > 25).sort((a, b) => b.jealousy - a.jealousy)[0];
      if (rival) haremDecision(s, k, fav, rival);
    }
  }
  // 3. kehamilan dan kelahiran
  for (const m of npcs) {
    if (m.hamilSampai == null) continue;
    if (k.isPlayer && s.turn === m.hamilSampai - 8) addLog(s, k.id, "keluarga", `Tabib istana memastikan ${m.name} mengandung. Kelahiran diperkirakan 8 bulan lagi.`, 1);
    if (s.turn >= m.hamilSampai) giveBirth(s, k, rng, m);
  }
  // 4. jaringan sosial
  if (s.turn % (k.isPlayer ? 1 : 3) === 0) {
    tieTick(s, k, rng);
    refreshClout(s, k);
  }
  // 5. keluarga AI
  if (!k.isPlayer) aiFamily(s, k, rng);
  void getNpc;
  void permaisuriOf;
}
