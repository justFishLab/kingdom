import { ADV_CLASSES, BUILDINGS, COUNTER, MONSTERS, SEASONS, SEASON_FOOD, UNITS } from "./data";
import type {
  AdvClass, Adventurer, BuildingKey, Comp, DeptKey, Monster, Quest, FactionKey, GameState, Kingdom, Merc, Npc, OfficeKey, Relation, ResKey, UnitClass, UnitKey,
} from "./types";

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
export const UNIT_KEYS = Object.keys(UNITS) as UnitKey[];
export const BUILDING_KEYS = Object.keys(BUILDINGS) as BuildingKey[];
export const RES_KEYS: ResKey[] = ["emas", "pangan", "kayu", "batu", "besi", "mana"];
export const FACTION_KEYS: FactionKey[] = ["bangsawan", "militer", "gereja", "saudagar", "rakyat", "penyihir"];
export const OFFICE_KEYS: OfficeKey[] = ["bendahara", "panglima", "intel", "imam", "duta"];
export const PRESTIGE_GOAL = 1000;
export const DIFF = {
  mudah: { monster: 0.7, ai: 0.85, label: "Mudah" },
  normal: { monster: 1, ai: 1, label: "Normal" },
  sulit: { monster: 1.4, ai: 1.2, label: "Sulit" },
} as const;

/* ---------- pencarian & tanggal ---------- */
export const seasonOf = (turn: number) => Math.floor((turn % 12) / 3);
export const yearOf = (turn: number) => Math.floor(turn / 12) + 1;
export const dateLabel = (turn: number) => `Tahun ${yearOf(turn)} · Bulan ${(turn % 12) + 1} · ${SEASONS[seasonOf(turn)]}`;
export const getKingdom = (s: GameState, id: number) => s.kingdoms.find((k) => k.id === id);
export const getPlayer = (s: GameState) => s.kingdoms.find((k) => k.id === s.playerId)!;
export const getNpc = (s: GameState, id: number | null | undefined) => (id == null ? undefined : s.npcs.find((n) => n.id === id));
export const npcsOf = (s: GameState, kid: number) => s.npcs.filter((n) => n.kingdomId === kid && n.alive);
export const rulerOf = (s: GameState, k: Kingdom) => getNpc(s, k.rulerId)!;
export const consortsOf = (s: GameState, k: Kingdom) => s.npcs.filter((n) => n.kingdomId === k.id && n.alive && n.consort && n.status === "aktif");
export const permaisuriOf = (s: GameState, k: Kingdom) => consortsOf(s, k).find((n) => n.consort === "permaisuri");
export const maxSelir = (k: Kingdom) => 1 + k.buildings.istana;
export const headOf = (s: GameState, kid: number, d: DeptKey) => s.servants.find((x) => x.kingdomId === kid && x.dept === d);
export function deptPower(s: GameState, k: Kingdom, d: DeptKey): number {
  const lv = k.household?.[d] ?? 0;
  if (!lv) return 0;
  const h = headOf(s, k.id, d);
  return lv * (0.75 + (h ? h.skill : 50) / 200) * (h && h.loyalty < 25 ? 0.6 : 1);
}
export const householdWage = (k: Kingdom) => Object.values(k.household ?? {}).reduce((a, b) => a + b, 0) * 3;
export function plotStartChance(k: Kingdom, n: Npc): number {
  if (n.age < 16 || n.loyalty >= 48 || n.ambition <= 50) return 0;
  let p = ((55 - n.loyalty) / 100) * (n.ambition / 100) * (1.15 - k.legitimacy / 100) * 0.6;
  p *= clamp(1.25 - n.kasih / 120, 0.5, 1.4);
  if (n.gentar > 70) p *= n.kasih < 25 ? 1.3 : 0.6;
  return Math.max(0, p);
}
export const officeHolder = (s: GameState, k: Kingdom, o: OfficeKey) =>
  s.npcs.find((n) => n.kingdomId === k.id && n.alive && n.status === "aktif" && n.office === o);
export const mercsOf = (s: GameState, kid: number) => s.mercs.filter((m) => m.employerId === kid);
export const otherOf = (r: Relation, kid: number) => (r.a === kid ? r.b : r.a);
export const aliveKingdoms = (s: GameState) => s.kingdoms.filter((k) => k.alive);

export function getRel(s: GameState, x: number, y: number): Relation {
  const a = Math.min(x, y);
  const b = Math.max(x, y);
  let r = s.relations.find((q) => q.a === a && q.b === b);
  if (!r) {
    r = { a, b, score: 0, status: "damai", truce: 0, bonds: 0, warScore: 0, warSince: 0 };
    s.relations.push(r);
  }
  return r;
}
export const warsOf = (s: GameState, kid: number) =>
  s.relations.filter((r) => r.status === "perang" && (r.a === kid || r.b === kid) && getKingdom(s, otherOf(r, kid))?.alive);

/* ---------- kapasitas & turunan ---------- */
export const popCap = (k: Kingdom) => 1500 + k.buildings.rumah * 400 + k.buildings.istana * 300;
export const fortMax = (k: Kingdom) => 200 + k.buildings.tembok * 80;
export const barracksCap = (k: Kingdom) => 100 + k.buildings.barak * 200 + (k.policies.wajibMiliter ? 80 : 0);
export const guildCap = (k: Kingdom) => (k.buildings.guildHall > 0 ? 3 + 3 * k.buildings.guildHall : 0);
export const regularCount = (k: Kingdom) => sum(UNIT_KEYS.map((u) => k.units[u]));
export const headcount = (s: GameState, k: Kingdom) => regularCount(k) + sum(mercsOf(s, k.id).map((m) => m.size));
export const mercEffective = (m: Merc) => m.size * (0.5 + 0.1 * m.quality);

export function compOf(s: GameState, k: Kingdom): Comp {
  const c: Comp = {};
  for (const u of UNIT_KEYS) if (k.units[u] > 0) c[u] = k.units[u];
  for (const m of mercsOf(s, k.id)) c[m.kind] = (c[m.kind] ?? 0) + mercEffective(m);
  return c;
}
export function scaleComp(c: Comp, f: number): Comp {
  const o: Comp = {};
  for (const u of UNIT_KEYS) if (c[u]) o[u] = (c[u] as number) * f;
  return o;
}
export function addComp(a: Comp, b: Comp): Comp {
  const o: Comp = { ...a };
  for (const u of UNIT_KEYS) if (b[u]) o[u] = (o[u] ?? 0) + (b[u] as number);
  return o;
}

export function support(k: Kingdom): number {
  const tot = sum(k.factions.map((f) => f.influence)) || 1;
  return sum(k.factions.map((f) => f.influence * f.loyalty)) / tot;
}

/* ---------- ekonomi ---------- */
export interface Econ {
  seasonMult: number; raidPenalty: number; foodProd: number; popCons: number; armyCons: number; spoil: number; foodNet: number;
  taxBase: number; marketBonus: number; adminBonus: number; openTradeBonus: number; authBonus: number; embargoMult: number;
  corruption: number; tax: number; flat: number; trade: number; tradePartners: number; goldIncome: number;
  upkeepUnits: number; upkeepMercs: number; upkeepBuildings: number; upkeepCourt: number; goldExpense: number; goldNet: number;
  kayu: number; batu: number; besi: number; mana: number;
}

export function economy(s: GameState, k: Kingdom): Econ {
  const seasonMult = SEASON_FOOD[seasonOf(s.turn)];
  const raiders = s.monsters.filter((m) => m.kingdomId === k.id && m.status === "mengamuk").length;
  const raidPenalty = Math.min(0.4, raiders * 0.08);
  const foodProd = k.buildings.ladang * 30 * seasonMult * (1 - raidPenalty);
  const soldiers = headcount(s, k);
  const popCons = k.pop * 0.03 * (k.policies.penjatahan ? 0.8 : 1);
  const armyCons = soldiers * 0.05;
  const spoil = Math.max(0, k.res.pangan - 300) * 0.01;
  const foodNet = foodProd - popCons - armyCons - spoil;

  const bend = officeHolder(s, k, "bendahara");
  const corruption = bend ? clamp(0.03 + (bend.greed - bend.admin * 0.5) / 500, 0.01, 0.3) : 0.2;
  const tradePartners = s.relations.filter(
    (r) => (r.status === "dagang" || r.status === "aliansi") && (r.a === k.id || r.b === k.id) && getKingdom(s, otherOf(r, k.id))?.alive,
  ).length;
  const taxBase = k.pop * k.taxRate * 0.62;
  const marketBonus = Math.min(0.6, k.buildings.pasar * 0.06);
  const adminBonus = (bend ? bend.admin / 400 : 0) + k.buildings.sekolah * 0.015;
  const openTradeBonus = k.policies.perdaganganBebas ? 0.08 : 0;
  const authBonus = (k.authority - 50) / 500;
  const embargoMult = k.embargoUntil > s.turn ? 0.85 : 1;
  const tax = taxBase * (1 + marketBonus + adminBonus + openTradeBonus + authBonus) * (1 - corruption) * embargoMult;
  const saudagar = k.factions.find((f) => f.key === "saudagar");
  const flat = k.buildings.pasar * 14;
  const trade = tradePartners * 20 * (k.policies.perdaganganBebas ? 1.3 : 1) * (1 + ((saudagar?.loyalty ?? 50) - 50) / 200);
  const goldIncome = tax + flat + trade;

  let upkeepUnits = 0;
  for (const u of UNIT_KEYS) upkeepUnits += k.units[u] * UNITS[u].upkeep;
  if (k.policies.wajibMiliter) upkeepUnits *= 0.8;
  const upkeepMercs = sum(mercsOf(s, k.id).map((m) => m.wage));
  const upkeepBuildings = sum(BUILDING_KEYS.map((b) => k.buildings[b])) * 1.15;
  const officeCount = s.npcs.filter((n) => n.kingdomId === k.id && n.alive && n.office).length;
  const advCount = k.isPlayer ? s.adventurers.filter((a) => a.kingdomId === k.id && a.status !== "tewas").length : 0;
  const consortN = s.npcs.filter((n) => n.kingdomId === k.id && n.alive && n.consort).length;
  const eduN = s.npcs.filter((n) => n.kingdomId === k.id && n.alive && n.eduFocus && n.age < 16).length;
  const upkeepCourt = (10 + officeCount * 4 + advCount * 3 + consortN * 12 + eduN * 6) * (1 - Math.min(0.2, 0.04 * deptPower(s, k, "kepala"))) + householdWage(k);
  const goldExpense = upkeepUnits + upkeepMercs + upkeepBuildings + upkeepCourt;

  return {
    seasonMult, raidPenalty, foodProd, popCons, armyCons, spoil, foodNet, taxBase, marketBonus, adminBonus, openTradeBonus,
    authBonus, embargoMult, corruption, tax, flat, trade, tradePartners, goldIncome, upkeepUnits, upkeepMercs, upkeepBuildings,
    upkeepCourt, goldExpense, goldNet: goldIncome - goldExpense,
    kayu: k.buildings.hutan * 22 * (1 - raidPenalty / 2),
    batu: k.buildings.tambangBatu * 18 * (1 - raidPenalty / 2),
    besi: k.buildings.tambangBesi * 10,
    mana: k.buildings.menara * 8 + k.buildings.perpustakaan * 3,
  };
}

export function popGrowth(k: Kingdom): number {
  const cap = popCap(k);
  if (k.pop > cap) return -(k.pop - cap) * 0.03;
  return k.pop * 0.02 * (1 - k.pop / cap) * (0.4 + k.happiness / 100) * (1 + 0.08 * k.buildings.balaiObat) + 2;
}

/* ---------- target stabilitas / kebahagiaan / legitimasi ---------- */
export interface Part { label: string; v: number }
const total = (p: Part[]) => sum(p.map((x) => x.v));

export function happinessTarget(s: GameState, k: Kingdom) {
  const e = economy(s, k);
  const R = getNpc(s, k.rulerId);
  const raiders = s.monsters.filter((m) => m.kingdomId === k.id && m.status === "mengamuk").length;
  const wars = warsOf(s, k.id).length;
  const foodTurns = k.res.pangan / Math.max(1, e.popCons + e.armyCons);
  const parts: Part[] = [
    { label: "Dasar", v: 50 },
    { label: `Pajak ${Math.round(k.taxRate * 100)}% (acuan 15%)`, v: (0.15 - k.taxRate) * 120 },
    { label: `Kuil (${k.buildings.kuil})`, v: Math.min(15, k.buildings.kuil * 3) },
    { label: foodTurns < 2 ? "Lumbung hampir kosong" : foodTurns > 6 ? "Lumbung penuh" : "Lumbung cukup", v: foodTurns < 2 ? -10 : foodTurns > 6 ? 6 : 0 },
    { label: "Karisma penguasa", v: R ? (R.charisma - 50) / 10 : 0 },
    { label: "Penjatahan pangan", v: k.policies.penjatahan ? -6 : 0 },
    { label: "Wajib militer", v: k.policies.wajibMiliter ? -5 : 0 },
    { label: "Darurat militer", v: k.policies.daruratMiliter ? -12 : 0 },
    { label: `Kelelahan perang (${wars})`, v: -Math.min(15, wars * 6) },
    { label: `Monster mengamuk (${raiders})`, v: -raiders * 5 },
    { label: "Perdagangan bebas", v: k.policies.perdaganganBebas ? 2 : 0 },
  ];
  return { target: clamp(total(parts), 0, 100), parts: parts.filter((p) => Math.abs(p.v) > 0.01) };
}

export function stabilityTarget(s: GameState, k: Kingdom) {
  const revealed = s.npcs.filter((n) => n.kingdomId === k.id && n.alive && n.plot?.revealed).length;
  const parts: Part[] = [
    { label: "0,4 × Kebahagiaan", v: 0.4 * k.happiness },
    { label: "0,3 × Dukungan faksi", v: 0.3 * support(k) },
    { label: "0,3 × Legitimasi", v: 0.3 * k.legitimacy },
    { label: "Darurat militer", v: k.policies.daruratMiliter ? 12 : 0 },
    { label: `Komplot terbongkar (${revealed})`, v: -revealed * 2 },
    { label: "Kas kosong / gaji tertunggak", v: k.debtTurns > 0 ? -8 : 0 },
  ];
  return { target: clamp(total(parts), 0, 100), parts: parts.filter((p) => Math.abs(p.v) > 0.01) };
}

export function legitimacyTarget(s: GameState, k: Kingdom) {
  const heir = getNpc(s, k.heirId);
  const hasHeir = !!heir && heir.alive;
  const parts: Part[] = [
    { label: "Dasar", v: 40 },
    { label: "0,25 × Dukungan faksi", v: 0.25 * support(k) },
    { label: hasHeir ? (heir!.born === "sah" ? "Pewaris sah" : "Pewaris dari selir") : "Tanpa pewaris", v: hasHeir ? (heir!.born === "sah" ? 8 : 4) : -6 },
    { label: "Permaisuri mendampingi", v: permaisuriOf(s, k) ? 3 : 0 },
    { label: `Kuil (${k.buildings.kuil})`, v: Math.min(10, k.buildings.kuil * 1.5) },
    { label: `Istana (${k.buildings.istana})`, v: k.buildings.istana * 2 },
    { label: "Prestise ÷ 40", v: Math.min(15, k.prestige / 40) },
    { label: "Kelaparan", v: -k.famineTurns * 3 },
    { label: "Imam Agung", v: officeHolder(s, k, "imam") ? 3 : 0 },
  ];
  return { target: clamp(total(parts), 0, 100), parts: parts.filter((p) => Math.abs(p.v) > 0.01) };
}

export function authorityTarget(s: GameState, k: Kingdom) {
  const pang = officeHolder(s, k, "panglima");
  const parts: Part[] = [
    { label: "0,5 × Legitimasi", v: 0.5 * k.legitimacy },
    { label: "0,2 × Dukungan faksi", v: 0.2 * support(k) },
    { label: "Dasar", v: 15 },
    { label: `Istana (${k.buildings.istana})`, v: k.buildings.istana * 3 },
    { label: "0,1 × Loyalitas panglima", v: pang ? 0.1 * pang.loyalty : 0 },
  ];
  return { target: clamp(total(parts), 0, 100), parts };
}

/* ---------- pertempuran ---------- */
export interface ForceOpt { commander: number; morale: number; fortMult: number }
export const classOf = (u: UnitKey): UnitClass => UNITS[u].cls;

export function classTotals(c: Comp): Record<UnitClass, number> {
  const t: Record<UnitClass, number> = { infanteri: 0, tombak: 0, pemanah: 0, kavaleri: 0, sihir: 0, siege: 0 };
  for (const u of UNIT_KEYS) t[UNITS[u].cls] += c[u] ?? 0;
  return t;
}

export function forceStrength(comp: Comp, enemy: Comp, opt: ForceOpt) {
  const en = classTotals(enemy);
  const enTotal = sum(Object.values(en)) || 1;
  let A = 0;
  let T = 0;
  const counters: Partial<Record<UnitKey, number>> = {};
  for (const u of UNIT_KEYS) {
    const n = comp[u] ?? 0;
    if (!n) continue;
    const d = UNITS[u];
    let cb = 0;
    for (const c of Object.keys(en) as UnitClass[]) cb += (en[c] / enTotal) * (COUNTER[d.cls][c] ?? 0);
    counters[u] = cb;
    A += n * d.atk * (1 + cb);
    T += n * d.def;
  }
  const base = Math.sqrt(A * T);
  const strength = base * opt.morale * (1 + opt.commander / 250) * opt.fortMult;
  return { attack: A, tough: T, base, strength, counters };
}

export function commanderOf(s: GameState, k: Kingdom) {
  return officeHolder(s, k, "panglima")?.martial ?? 30;
}
export function moraleOf(s: GameState, k: Kingdom) {
  const m = clamp(0.7 + k.happiness / 300 + (k.stability - 50) / 500, 0.7, 1.15);
  return k.debtTurns > 0 ? m * 0.8 : m;
}
export function fortMultiplier(k: Kingdom, attacker: Comp) {
  const bonus = k.buildings.tembok * 0.12 * (k.fortHp / fortMax(k));
  const red = (attacker.pengepung ?? 0) * 0.012 + (attacker.penyihir ?? 0) * 0.004;
  return 1 + Math.max(0, bonus - red);
}
export function militaryPower(s: GameState, k: Kingdom) {
  return forceStrength(compOf(s, k), {}, { commander: commanderOf(s, k), morale: moraleOf(s, k), fortMult: 1 }).strength;
}

export interface Outcome { attS: number; defS: number; attRoll: number; defRoll: number; attWins: boolean; ratio: number; attLoss: number; defLoss: number }
export function resolveStrengths(rand: () => number, a: number, d: number): Outcome {
  const attRoll = a * (0.85 + rand() * 0.3);
  const defRoll = d * (0.85 + rand() * 0.3);
  const attWins = attRoll > defRoll;
  const hi = Math.max(attRoll, defRoll);
  const lo = Math.max(1, Math.min(attRoll, defRoll));
  const ratio = hi / lo;
  const loserLoss = clamp(0.3 + 0.25 * (ratio - 1), 0.3, 0.9);
  const winnerLoss = clamp(0.28 / ratio, 0.03, 0.3);
  return { attS: a, defS: d, attRoll, defRoll, attWins, ratio, attLoss: attWins ? winnerLoss : loserLoss, defLoss: attWins ? loserLoss : winnerLoss };
}
export interface Side { comp: Comp; commander: number; morale: number; fortMult: number }
export function resolveBattle(rand: () => number, att: Side, def: Side): Outcome {
  const a = forceStrength(att.comp, def.comp, { commander: att.commander, morale: att.morale, fortMult: att.fortMult }).strength;
  const d = forceStrength(def.comp, att.comp, { commander: def.commander, morale: def.morale, fortMult: def.fortMult }).strength;
  return resolveStrengths(rand, a, d);
}

/* ---------- ancaman & risiko ---------- */
export const activeMonsters = (s: GameState, kid: number) => s.monsters.filter((m) => m.kingdomId === kid && m.status !== "tewas");
export function monsterThreat(s: GameState, k: Kingdom) {
  const p = sum(activeMonsters(s, k.id).map((m) => m.power));
  return p / Math.max(1, militaryPower(s, k) * 0.4);
}
export const activePlots = (s: GameState, kid: number) => s.npcs.filter((n) => n.kingdomId === kid && n.alive && n.plot);
export function plotRisk(s: GameState, kid: number) {
  return sum(activePlots(s, kid).map((n) => (n.plot as NonNullable<Npc["plot"]>).progress));
}

export function scoreOf(s: GameState, k: Kingdom) {
  return Math.round(k.pop / 10 + militaryPower(s, k) * 0.5 + k.res.emas / 20 + k.prestige + sum(BUILDING_KEYS.map((b) => k.buildings[b])) * 5);
}

export function monsterName(kind: keyof typeof MONSTERS) {
  return MONSTERS[kind].name;
}

/* ---------- peluang diplomasi (ditampilkan ke pemain) ---------- */
export function acceptProb(s: GameState, ai: Kingdom, kind: "dagang" | "aliansi" | "damai" | "nikah"): number {
  const p = getKingdom(s, s.playerId)!;
  const r = getRel(s, ai.id, p.id);
  const duta = officeHolder(s, p, "duta");
  const dutaBonus = duta ? duta.charisma / 600 : 0;
  const pers = ai.personality;
  if (kind === "dagang") {
    if (r.score < 5) return 0;
    return clamp(0.25 + r.score / 100 + (pers === "pedagang" ? 0.3 : 0) - (pers === "agresif" ? 0.2 : 0) + dutaBonus, 0, 0.97);
  }
  if (kind === "aliansi") {
    if (r.score < 40) return 0;
    return clamp(0.2 + (r.score - 40) / 100 + (pers === "religius" || pers === "defensif" ? 0.15 : 0) - (pers === "licik" ? 0.15 : 0) + dutaBonus, 0, 0.95);
  }
  if (kind === "nikah") {
    if (r.score < -10) return 0;
    return clamp(0.4 + r.score / 150 + dutaBonus, 0, 0.95);
  }
  const ws = ai.id === r.a ? r.warScore : -r.warScore;
  if (ws < -15) return 0.95;
  const dur = s.turn - r.warSince;
  return clamp(0.35 + -ws / 60 + (dur > 12 ? 0.2 : 0) - (pers === "agresif" ? 0.25 : 0) + dutaBonus, 0.05, 0.95);
}

/* ---------- guild petualang ---------- */
export const advPower = (level: number, cls: AdvClass) => Math.round((12 + level * 9) * ADV_CLASSES[cls].mult);
export function partyPower(party: Pick<Adventurer, "power" | "cls">[]) {
  const classes = new Set(party.map((a) => a.cls)).size;
  return sum(party.map((a) => a.power)) * (1 + 0.08 * Math.max(0, classes - 1));
}
export function questRequired(q: Pick<Quest, "difficulty" | "monsterId">, monsters: Monster[]) {
  const m = q.monsterId ? monsters.find((x) => x.id === q.monsterId) : undefined;
  return m ? m.power * 0.9 : 18 * Math.pow(q.difficulty, 1.3);
}
export const successProb = (power: number, req: number) => 1 / (1 + Math.exp(-(power / Math.max(1, req) - 1) * 4));
