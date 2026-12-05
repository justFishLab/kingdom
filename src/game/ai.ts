import { BUILDINGS, BUILD_PRIORITY, OFFICES, PERSONALITY, UNITS } from "./data";
import {
  DIFF, OFFICE_KEYS, UNIT_KEYS, aliveKingdoms, clamp, commanderOf, compOf, economy, forceStrength, fortMultiplier, getKingdom, getRel,
  mercEffective, mercsOf, militaryPower, monsterThreat, moraleOf, otherOf, popCap, regularCount, scaleComp, warsOf, officeHolder,
} from "./calc";
import {
  declareWar, disbandUnits, fightMonster, hireMerc, makePeace, marketTrade, recruitUnits, reqMet, startBuild, unitCost, warBattle,
} from "./ops";
import { aiSpy, proposalDecision } from "./events";
import { relEvent } from "./machines";
import type { BuildingKey, GameState, Kingdom, Personality, UnitKey } from "./types";
import { addLog, type Rng } from "./util";

const WAR_REASON: Record<Personality, string> = {
  pemain: "",
  agresif: "Haus penaklukan mendorong mereka menyerang.",
  pedagang: "Sengketa dagang tak terselesaikan.",
  religius: "Mereka menyebutnya perang suci.",
  licik: "Mereka melihat kelemahan lawan.",
  defensif: "Mereka bersikeras ini pertahanan diri.",
};

function aiEconomy(s: GameState, k: Kingdom) {
  const e = economy(s, k);
  if (k.res.emas < 120 && k.taxRate < 0.28) k.taxRate = Math.min(0.28, k.taxRate + 0.02);
  else if (k.res.emas > 900 && k.happiness < 55 && k.taxRate > 0.1) k.taxRate = Math.max(0.08, k.taxRate - 0.02);
  if (e.foodNet < 0 && k.res.pangan < 8 * Math.abs(e.foodNet) && k.res.emas > 300) marketTrade(k, "pangan", 120, "beli");
  if (k.res.kayu > 800) marketTrade(k, "kayu", 300, "jual");
  if (k.res.batu > 800) marketTrade(k, "batu", 300, "jual");
}

function aiBuild(s: GameState, k: Kingdom) {
  if (k.queue.length >= 2) return;
  const e = economy(s, k);
  const order: BuildingKey[] = [];
  if (e.foodNet < 3) order.push("ladang");
  if (k.pop > popCap(k) * 0.88) order.push("rumah");
  if (k.personality === "religius" && k.buildings.kuil < k.pop / 700) order.push("kuil");
  if (k.personality === "defensif" && k.fortHp < 200) order.push("tembok");
  if (e.goldNet < 15) order.push("pasar");
  for (const [key, want] of BUILD_PRIORITY[k.personality]) {
    const queued = k.queue.filter((q) => q.key === key).length;
    if (k.buildings[key] + queued < Math.min(BUILDINGS[key].max, want + Math.floor(s.turn / 36))) order.push(key);
  }
  for (const key of order) if (startBuild(s, k, key).ok) break;
}

function aiMilitary(s: GameState, k: Kingdom, rng: Rng) {
  const aggr = PERSONALITY[k.personality].aggr * DIFF[s.difficulty].ai;
  const wars = warsOf(s, k.id).length;
  const desired = k.pop * 0.22 * aggr * (1 + wars * 0.4);
  if (militaryPower(s, k) < desired && k.res.emas > 200) {
    let budget = k.res.emas * 0.35;
    const weights: Record<UnitKey, number> = { milisi: 1, tombak: 2, pemanah: 2, kavaleri: 2, ksatria: 1, penyihir: 0.7, pengepung: k.personality === "agresif" ? 1 : 0.2 };
    const avail = UNIT_KEYS.filter((u) => reqMet(k, UNITS[u].req));
    for (let i = 0; i < 3 && budget > 30; i++) {
      const tot = avail.reduce((a, u) => a + weights[u], 0);
      let roll = rng.next() * tot;
      let u = avail[0];
      for (const x of avail) { roll -= weights[x]; if (roll <= 0) { u = x; break; } }
      const per = unitCost(k, u, 1);
      let n = Math.min(40, Math.floor(budget / (per.emas ?? 20)));
      for (const r of Object.keys(per) as (keyof typeof per)[]) if (per[r]) n = Math.min(n, Math.floor(k.res[r] / (per[r] as number)));
      if (n >= 1 && recruitUnits(s, k, u, n).ok) budget -= (per.emas ?? 20) * n;
    }
  }
  const threatened = wars > 0 || monsterThreat(s, k) > 1;
  if (threatened && k.res.emas > 500 && mercsOf(s, k.id).length < 2) {
    const market = s.mercs.filter((m) => m.employerId === null && m.hireCost <= k.res.emas * 0.4).sort((a, b) => mercEffective(b) / b.wage - mercEffective(a) / a.wage);
    if (market[0]) hireMerc(s, k, market[0].id);
  }
  for (const m of mercsOf(s, k.id)) if (m.contractLeft <= 1 && k.res.emas > 400 && rng.chance(0.7)) m.contractLeft += 12;
  if (economy(s, k).goldNet < -25 && regularCount(k) > 60) for (const u of UNIT_KEYS) disbandUnits(k, u, Math.floor(k.units[u] * 0.1));
}

function aiOffices(s: GameState, k: Kingdom) {
  for (const o of OFFICE_KEYS) {
    if (officeHolder(s, k, o)) continue;
    const cands = s.npcs.filter((n) => n.kingdomId === k.id && n.alive && n.status === "aktif" && n.age >= 16 && n.id !== k.rulerId && !n.office);
    if (!cands.length) continue;
    const sk = OFFICES[o].skill;
    const score = (n: (typeof cands)[number]) => n[sk] + (n.faction === OFFICES[o].faction ? 15 : 0) + n.loyalty * 0.3;
    cands.sort((a, b) => score(b) - score(a));
    cands[0].office = o;
  }
}

function aiMonsters(s: GameState, k: Kingdom, rng: Rng) {
  for (const m of s.monsters.filter((x) => x.kingdomId === k.id && x.status !== "tewas")) {
    if (rng.chance(0.5) && militaryPower(s, k) * 0.6 > m.power * 1.1) fightMonster(s, k, m, 0.6, rng);
  }
}

export function aiDiplomacy(s: GameState, rng: Rng) {
  const alive = aliveKingdoms(s);
  const P = getKingdom(s, s.playerId);
  const pow: Record<number, number> = {};
  for (const k of alive) pow[k.id] = militaryPower(s, k);
  for (const k of alive) {
    if (k.isPlayer) continue;
    const pers = k.personality;
    const wars = warsOf(s, k.id);
    // perang
    if (wars.length < (pers === "agresif" ? 2 : 1)) {
      for (const t of alive) {
        if (t.id === k.id) continue;
        const r = getRel(s, k.id, t.id);
        if (r.status === "perang" || r.status === "aliansi" || r.truce > 0) continue;
        const ratio = pow[k.id] / Math.max(1, pow[t.id]);
        let p = 0;
        if (pers === "agresif" && r.score < 10 && ratio > 1.3) p = 0.04;
        else if (pers === "licik" && r.score < -10 && ratio > 1.5) p = 0.02;
        else if (pers !== "agresif" && pers !== "licik" && r.score < -50 && ratio > 1.6) p = 0.02;
        if (r.bonds > 0) p *= 0.3;
        if (rng.chance(p)) { declareWar(s, k, t, rng, WAR_REASON[pers]); break; }
      }
    }
    // damai
    for (const r of wars) {
      const other = getKingdom(s, otherOf(r, k.id));
      if (!other) continue;
      if (!other.isPlayer && k.id > other.id) continue;
      const dur = s.turn - r.warSince;
      const ws = k.id === r.a ? r.warScore : -r.warScore;
      if (!(dur >= 6 && (ws < -20 || dur > 24 || rng.chance(0.04)))) continue;
      if (other.isPlayer) { if (ws < -10 || dur > 12) proposalDecision(s, k, "damai"); }
      else makePeace(s, k, other);
    }
    // dagang & aliansi
    const others = alive.filter((t) => t.id !== k.id);
    if (others.length) {
      if (rng.chance(pers === "pedagang" ? 0.08 : 0.02)) {
        const t = rng.pick(others);
        const r = getRel(s, k.id, t.id);
        if (r.status === "damai" && r.score >= 10) {
          if (t.isPlayer) proposalDecision(s, k, "dagang");
          else { relEvent(r, "TRADE"); if (rng.chance(0.4)) addLog(s, 0, "diplomasi", `${k.name} dan ${t.name} membuka jalur dagang.`, 0); }
        }
      }
      if ((pers === "religius" || pers === "defensif" || pers === "pedagang") && rng.chance(0.03)) {
        const t = rng.pick(others);
        const r = getRel(s, k.id, t.id);
        if ((r.status === "damai" || r.status === "dagang") && r.score >= 45) {
          if (t.isPlayer) proposalDecision(s, k, "aliansi");
          else { relEvent(r, "ALLY"); addLog(s, 0, "diplomasi", `${k.name} dan ${t.name} membentuk aliansi.`, 1); }
        }
      }
    }
    // ultimatum & mata-mata ke pemain
    if (P?.alive) {
      const r = getRel(s, k.id, P.id);
      const ratio = pow[k.id] / Math.max(1, pow[P.id]);
      if ((pers === "agresif" || pers === "licik") && r.status === "damai" && r.truce <= 0 && ratio > 1.8 && r.score < 20 && rng.chance(0.03)) proposalDecision(s, k, "upeti");
      if (pers === "licik" && r.status !== "aliansi" && rng.chance(0.05 + k.buildings.intel * 0.01)) aiSpy(s, k, rng);
    }
  }
  // pergeseran hubungan
  for (const r of s.relations) {
    const A = getKingdom(s, r.a);
    const B = getKingdom(s, r.b);
    if (!A?.alive || !B?.alive) continue;
    if (r.truce > 0) r.truce--;
    let target = r.bonds * 12 + (r.status === "aliansi" ? 35 : 0) + (r.status === "dagang" ? 15 : 0);
    if (A.personality === "religius" && B.personality === "religius") target += 10;
    if (A.personality === "agresif" && pow[A.id] > 2 * pow[B.id]) target -= 10;
    if (B.personality === "agresif" && pow[B.id] > 2 * pow[A.id]) target -= 10;
    if (A.personality === "licik" || B.personality === "licik") target -= 5;
    if (r.status === "perang") target = -60;
    r.score = clamp(r.score + (target - r.score) * 0.06 + rng.range(-1.2, 1.2), -100, 100);
    if (r.status !== "perang") r.warScore *= 0.9;
    if (r.status === "aliansi" && relEvent(r, "DECAY")) {
      addLog(s, A.isPlayer || B.isPlayer ? s.playerId : 0, "diplomasi", `Aliansi ${A.name} dan ${B.name} bubar karena hubungan memburuk.`, 1);
    }
    if (r.status === "dagang") relEvent(r, "DECAY");
  }
}

export function aiTick(s: GameState, rng: Rng) {
  for (const k of s.kingdoms) {
    if (!k.alive || k.isPlayer) continue;
    aiEconomy(s, k);
    aiBuild(s, k);
    aiMilitary(s, k, rng);
    aiOffices(s, k);
    aiMonsters(s, k, rng);
  }
  aiDiplomacy(s, rng);
}

export function warTick(s: GameState, rng: Rng) {
  for (const r of [...s.relations]) {
    if (r.status !== "perang") continue;
    const A = getKingdom(s, r.a);
    const B = getKingdom(s, r.b);
    if (!A?.alive || !B?.alive) continue;
    if (s.turn - r.warSince > 30) { A.stability = clamp(A.stability - 1, 0, 100); B.stability = clamp(B.stability - 1, 0, 100); }
    for (const [att, def] of [[A, B], [B, A]] as [Kingdom, Kingdom][]) {
      if (att.isPlayer || !att.alive || !def.alive) continue;
      if (!rng.chance(def.isPlayer ? 0.3 : 0.22)) continue;
      const share = 0.7;
      const attComp = scaleComp(compOf(s, att), share);
      const defComp = compOf(s, def);
      const a = forceStrength(attComp, defComp, { commander: commanderOf(s, att), morale: moraleOf(s, att), fortMult: 1 }).strength;
      const d = forceStrength(defComp, attComp, { commander: commanderOf(s, def), morale: moraleOf(s, def), fortMult: fortMultiplier(def, attComp) }).strength;
      if (a / Math.max(1, d) < (def.isPlayer ? 0.95 : 0.75)) continue;
      warBattle(s, att, def, rng, share);
    }
  }
}
