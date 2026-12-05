import { AI_KINGDOMS, FACTIONS, PERSONALITY } from "./data";
import { BUILDING_KEYS, FACTION_KEYS, UNIT_KEYS, fortMax } from "./calc";
import { newAdventurer } from "./engine";
import { ensureHeads } from "./household";
import { makeAgent, welcomeReport } from "./intel";
import { CULTURES, houseMasc, pickGiven, randomHouse, fullName } from "./names";
import { ensureHeir, generateMerc, makeNpc } from "./ops";
import { refreshClout, seedTies } from "./social";
import { ensureStarterGuild } from "./guilds";
import { STATE_VERSION } from "./types";
import type { BuildingKey, CultureKey, DeptKey, GameState, Kingdom, Npc, OfficeKey, Personality, TraitKey, UnitKey } from "./types";
import { addLog, makeRng, type Rng } from "./util";

interface Def { id: number; name: string; dynasty: string; culture: CultureKey; color: string; personality: Personality; isPlayer: boolean }

const hh = (on: boolean): Record<DeptKey, number> => ({ kepala: on ? 1 : 0, dayang: on ? 1 : 0, tabib: on ? 1 : 0, guru: 0, pengawal: 0, dapur: 0, kurir: 0 });

function createKingdom(s: GameState, rng: Rng, d: Def, rulerName?: string, rulerGender?: "L" | "P") {
  const aggr = d.isPlayer ? 1 : PERSONALITY[d.personality].aggr;
  const scale = d.isPlayer ? 1 : rng.range(0.9, 1.25);
  const b = Object.fromEntries(BUILDING_KEYS.map((x) => [x, 0])) as Record<BuildingKey, number>;
  Object.assign(b, { ladang: 3, hutan: 1, tambangBatu: 1, pasar: 1, rumah: 1, barak: 1, tembok: 1, kuil: 1, istana: 1 });
  if (d.isPlayer) b.guildHall = 1;
  else {
    b.ladang += 1;
    if (d.personality === "pedagang") { b.pasar += 2; b.rumah += 1; }
    if (d.personality === "agresif") { b.barak += 1; b.tambangBesi += 1; b.istal += 1; }
    if (d.personality === "religius") b.kuil += 2;
    if (d.personality === "licik") { b.intel += 1; b.menara += 1; }
    if (d.personality === "defensif") { b.tembok += 2; b.tambangBatu += 1; }
  }
  const u = Object.fromEntries(UNIT_KEYS.map((x) => [x, 0])) as Record<UnitKey, number>;
  Object.assign(u, { milisi: Math.round(40 * scale * aggr), tombak: Math.round(15 * scale * aggr), pemanah: Math.round(10 * scale * aggr) });
  if (b.istal > 0) u.kavaleri = Math.round(8 * scale);
  const res = d.isPlayer
    ? { emas: 950, pangan: 520, kayu: 260, batu: 160, besi: 60, mana: 20 }
    : { emas: Math.round(800 * scale * (d.personality === "pedagang" ? 1.6 : 1)), pangan: Math.round(500 * scale), kayu: Math.round(250 * scale), batu: Math.round(150 * scale), besi: Math.round(60 * scale), mana: Math.round(20 * scale) };
  const k: Kingdom = {
    id: d.id, name: d.name, dynasty: d.dynasty, culture: d.culture, color: d.color, isPlayer: d.isPlayer, personality: d.personality, alive: true,
    rulerId: 0, heirId: null, succession: "sulung", lawTurn: -99, res, pop: Math.round(1400 * (d.isPlayer ? 1 : rng.range(0.9, 1.3))), taxRate: 0.15,
    happiness: 60, stability: 62, legitimacy: 55, authority: 55, prestige: 0,
    policies: { penjatahan: false, wajibMiliter: false, daruratMiliter: false, perdaganganBebas: false },
    buildings: b, queue: [], units: u, household: hh(d.isPlayer), guardUntil: -1, fortHp: 0,
    factions: FACTION_KEYS.map((key) => ({ key, influence: FACTIONS[key].base, loyalty: rng.int(52, 68), unrest: 0, demandCd: 3, reasons: [] })),
    rules: [], debtTurns: 0, famineTurns: 0, unrestTurns: 0, embargoUntil: 0, lastAttackTurn: -1, lastBattleTurn: -1,
    guildRep: 0, monstersKilled: 0, battlesWon: 0, battlesLost: 0, history: [],
  };
  k.fortHp = fortMax(k);
  s.kingdoms.push(k);

  const traitsRuler = (): TraitKey[] => (rng.chance(0.5) ? ["bijak", "karismatik"] : rng.chance(0.5) ? ["pemberani", "setia"] : ["licik", "bijak"]);
  const ruler = makeNpc(s, rng, { kingdomId: k.id, faction: "bangsawan", kin: "penguasa", dynasty: d.dynasty, gender: rulerGender, age: rng.int(36, 50), traits: traitsRuler() });
  if (rulerName) ruler.name = rulerName;
  ruler.loyalty = 100; ruler.ambition = 60; ruler.kasih = 100;
  k.rulerId = ruler.id;
  const otherHouse = (() => {
    for (let i = 0; i < 10; i++) {
      const h = randomHouse(rng, d.culture);
      if (h !== d.dynasty) return h;
    }
    return randomHouse(rng, d.culture);
  })();
  const spouse = makeNpc(s, rng, { kingdomId: k.id, faction: "bangsawan", kin: "pasangan", dynasty: otherHouse, gender: ruler.gender === "L" ? "P" : "L", age: rng.int(26, 36) });
  spouse.loyalty = 85; spouse.kasih = 62; spouse.percaya = 60;
  spouse.consort = "permaisuri"; spouse.consortSince = 0;
  ruler.spouseId = spouse.id; spouse.spouseId = ruler.id;
  const kid = (age: number) => makeNpc(s, rng, { kingdomId: k.id, faction: "bangsawan", kin: "anak", dynasty: d.dynasty, age, parentId: ruler.id, coParentId: spouse.id });
  const kid1 = kid(rng.int(11, 17));
  const kid2 = kid(rng.int(3, 9));
  kid1.loyalty = 85; kid2.loyalty = 90;
  const sib = makeNpc(s, rng, { kingdomId: k.id, faction: "bangsawan", kin: "saudara", dynasty: d.dynasty, age: ruler.age + rng.int(-6, 4), traits: ["ambisius", rng.chance(0.5) ? "licik" : "pemberani"] });
  sib.loyalty = 58;
  const cousin = makeNpc(s, rng, { kingdomId: k.id, faction: "bangsawan", kin: "sepupu", dynasty: d.dynasty, age: rng.int(24, 40) });
  cousin.loyalty = 62;
  const offices: [OfficeKey, Npc["faction"]][] = [["bendahara", "saudagar"], ["panglima", "militer"], ["intel", "bangsawan"], ["imam", "gereja"], ["duta", "bangsawan"]];
  for (const [o, f] of offices) makeNpc(s, rng, { kingdomId: k.id, faction: f, kin: "abdi", office: o });
  makeNpc(s, rng, { kingdomId: k.id, faction: "penyihir", kin: "abdi" });
  makeNpc(s, rng, { kingdomId: k.id, faction: "rakyat", kin: "abdi" });
  makeNpc(s, rng, { kingdomId: k.id, faction: "saudagar", kin: "abdi", age: rng.int(21, 30), gender: ruler.gender === "L" ? "P" : "L" });
  makeNpc(s, rng, { kingdomId: k.id, faction: "bangsawan", kin: "abdi", age: rng.int(21, 30), gender: ruler.gender === "L" ? "P" : "L" });
  k.heirId = null;
  ensureHeir(s, k);
  return k;
}

export function createWorld(opts: { kingdomName: string; rulerName: string; gender: "L" | "P"; difficulty: "mudah" | "normal" | "sulit"; culture?: CultureKey; seed?: number }): GameState {
  const s: GameState = {
    version: STATE_VERSION, turn: 0, playerId: 1, seed: opts.seed ?? Math.floor(Math.random() * 2147483647), nextId: 100, difficulty: opts.difficulty,
    kingdoms: [], npcs: [], ties: [], servants: [], agents: [], missions: [], reports: [], scenes: [], monsters: [], mercs: [], adventurers: [], quests: [],
    guilds: [], relations: [], decisions: [], log: [], intel: {}, status: "berjalan", endReason: "",
  };
  const rng = makeRng(s);
  const culture: CultureKey = opts.culture && CULTURES[opts.culture] ? opts.culture : "aurelian";
  const tokens = opts.rulerName.trim().split(/\s+/);
  const dynasty = tokens.length > 1 ? tokens[tokens.length - 1] : randomHouse(rng, culture);
  const rulerFull = tokens.length > 1 ? opts.rulerName.trim() : fullName(culture, tokens[0] || pickGiven(rng, culture, opts.gender), dynasty, opts.gender);
  createKingdom(s, rng, { id: 1, name: opts.kingdomName, dynasty, culture, color: "#e8b84a", personality: "pemain", isPlayer: true }, rulerFull, opts.gender);
  AI_KINGDOMS.forEach((a, i) => createKingdom(s, rng, { id: 2 + i, name: a.name, dynasty: houseMasc(a.house), culture: a.culture, color: a.color, personality: a.personality, isPlayer: false }));
  for (const a of s.kingdoms) {
    for (const b of s.kingdoms) {
      if (a.id >= b.id) continue;
      const base = a.isPlayer || b.isPlayer ? rng.int(0, 22) : rng.int(-12, 25);
      s.relations.push({ a: a.id, b: b.id, score: base, status: "damai", truce: 0, bonds: 0, warScore: 0, warSince: 0 });
    }
  }
  for (const k of s.kingdoms) {
    seedTies(s, rng, k);
    refreshClout(s, k);
  }
  for (let i = 0; i < 6; i++) generateMerc(s, rng);
  newAdventurer(s, rng, 1, 2);
  newAdventurer(s, rng, 1, 1);
  const P = s.kingdoms[0];
  ensureHeads(s, rng, P);
  ensureStarterGuild(s, rng, P);
  const agent = makeAgent(s, rng, P);
  welcomeReport(s, rng, P, agent);
  const first = s.npcs.find((n) => n.id === P.rulerId)!;
  addLog(s, 1, "kekuasaan", `${first.name} naik takhta sebagai penguasa ${P.name}. Lima kerajaan lain mengawasi dari kejauhan.`, 1);
  addLog(s, 1, "kekuasaan", `Tujuan: capai prestise 1000 (bangun monumen, menangkan perang, bunuh monster) atau satukan seluruh benua.`, 0);
  return s;
}
