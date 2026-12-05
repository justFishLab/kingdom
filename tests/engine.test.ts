import test from "node:test";
import assert from "node:assert/strict";
import { createWorld } from "../src/game/init";
import { createEngineApi } from "../src/engine/api";
import { applyAction } from "../src/game/actions";
import { getPlayer } from "../src/game/calc";
import { buildingCost, unitCost } from "../src/game/cost";
import { forecastBatch } from "../src/game/forecast";
import { checkFormula, buildScope } from "../src/game/formula";

const world = (seed = 123) => createWorld({ kingdomName: "Test", rulerName: "Test", gender: "L", difficulty: "normal", culture: "aurelian", seed });

test("pembangunan, rekrut dan dagang mengubah stok secara konsisten", async () => {
  const s = world(); const p = getPlayer(s); const act = (a: Record<string, unknown>) => applyAction(s, a as { type: string });
  const before = structuredClone(p.res); const cost = buildingCost(p, "ladang");
  assert.equal(act({ type: "build", key: "ladang" }).ok, true);
  assert.equal(p.queue[0].key, "ladang");
  for (const key of Object.keys(before) as (keyof typeof before)[]) assert.equal(p.res[key], before[key] - (cost[key] ?? 0));
  const beforePop = p.pop, beforeUnits = p.units.milisi, recruitCost = unitCost(p, "milisi", 5), beforeGold = p.res.emas;
  assert.equal(act({ type: "recruit", unit: "milisi", n: 5 }).ok, true);
  assert.equal(p.pop, beforePop - 5); assert.equal(p.units.milisi, beforeUnits + 5); assert.equal(p.res.emas, beforeGold - (recruitCost.emas ?? 0));
  assert.equal(act({ type: "disband", unit: "milisi", n: 5 }).ok, true);
  assert.equal(p.pop, beforePop); assert.equal(p.units.milisi, beforeUnits);
  const food = p.res.pangan; const gold = p.res.emas;
  assert.equal(act({ type: "trade", res: "pangan", amount: 10, mode: "beli" }).ok, true);
  assert.equal(p.res.pangan, food + 10); assert.ok(p.res.emas < gold);
  assert.equal(act({ type: "trade", res: "pangan", amount: 10, mode: "jual" }).ok, true);
  assert.equal(p.res.pangan, food); assert.ok(p.res.emas < gold);
});

test("aksi ilegal tidak merusak state", async () => {
  const s = world();
  for (const a of [
    { type: "build", key: "__proto__" }, { type: "build", key: "tidakada" },
    { type: "recruit", unit: "__proto__", n: 1 }, { type: "recruit", unit: "milisi", n: -3 },
    { type: "disband", unit: "xyz", n: 1 }, { type: "disband", unit: "milisi", n: 99999 },
    { type: "trade", res: "xyz", amount: 1, mode: "beli" }, { type: "trade", res: "pangan", amount: 1, mode: "lain" },
    { type: "trade", res: "pangan", amount: "Infinity", mode: "beli" },
    { type: "policy", key: "__proto__" },
    { type: "ruleAdd", conds: [null] },
    { type: "ruleAdd", conds: [{ metric: "toString", op: "<", value: 1 }] },
  ]) {
    const before = structuredClone(s); const result = applyAction(s, a);
    assert.equal(result.ok, false, JSON.stringify(a)); assert.deepEqual(s, before, JSON.stringify(a));
  }
});

test("rumus dan ramalan deterministik tidak mengubah dunia", () => {
  const s = world(); const scope = buildScope(s, getPlayer(s));
  assert.equal(checkFormula("emas > 0 and max(1, tentara) >= 1", scope).value, true);
  assert.equal(checkFormula("import('x')", scope).ok, false);
  const before = structuredClone(s); const first = forecastBatch(s, 4, 3, 456);
  assert.deepEqual(first, forecastBatch(s, 4, 3, 456)); assert.deepEqual(s, before);
});

test("simulasi beberapa dunia tetap deterministik dan angka tetap finite", async () => {
  for (let seed = 1; seed <= 8; seed++) {
    const s = world(seed); const other = world(seed);
    for (let t = 0; t < 24 && s.status === "berjalan"; t++) {
      applyAction(s, { type: "endTurn", n: 1 }); applyAction(other, { type: "endTurn", n: 1 });
      assert.equal(s.turn, t + 1); assert.deepEqual(s, other);
      const check = (v: unknown): void => {
        if (typeof v === "number") assert.ok(Number.isFinite(v), `seed ${seed}, turn ${t}: ${v}`);
        else if (v && typeof v === "object") Object.values(v).forEach(check);
      };
      check(s);
    }
  }
});


test("fallback mesin tidak memutasi snapshot UI atau laporan sebelumnya", async () => {
  const s = world(); const e = createEngineApi(); const original = structuredClone(s); await e.load(s);
  const one = await e.act({ type: "endTurn", n: 1 });
  assert.deepEqual(s, original); assert.equal(one.state.turn, 1);
  const snapshot = structuredClone(one.state);
  const two = await e.act({ type: "endTurn", n: 1 });
  assert.deepEqual(one.state, snapshot); assert.equal(two.state.turn, 2);
});

test("aturan otomatis hanya terpicu sesuai kondisi dan jeda", async () => {
  const { runAutoRules } = await import("../src/game/rules");
  const { makeRng } = await import("../src/game/util");
  const s = world(), p = getPlayer(s);
  const result = applyAction(s, { type: "ruleAdd", name: "uji pajak", conds: [{ metric: "emas", op: ">", value: 0 }], action: { type: "pajak", arg: "", amount: 22 }, cooldown: 3 });
  assert.equal(result.ok, true);
  s.turn = 1; runAutoRules(s, p, makeRng(s)); assert.equal(p.taxRate, 0.22); assert.equal(p.rules[0].fired, 1);
  s.turn = 2; runAutoRules(s, p, makeRng(s)); assert.equal(p.rules[0].fired, 1);
  s.turn = 4; runAutoRules(s, p, makeRng(s)); assert.equal(p.rules[0].fired, 2);
  p.res.emas = 0; s.turn = 7; runAutoRules(s, p, makeRng(s)); assert.equal(p.rules[0].fired, 2);
});

test("pewaris yang ditetapkan naik takhta ketika penguasa wafat", async () => {
  const { handleRulerDeath } = await import("../src/game/ops");
  const { makeRng } = await import("../src/game/util");
  const s = world(), p = getPlayer(s), old = p.rulerId, heir = p.heirId;
  assert.ok(heir); const winner = handleRulerDeath(s, p, makeRng(s), "wafat dalam tes");
  assert.equal(winner.id, heir); assert.equal(p.rulerId, heir);
  assert.equal(s.npcs.find(n => n.id === old)?.alive, false);
  assert.equal(s.npcs.find(n => n.id === heir)?.alive, true);
});

test("deklarasi perang dan serangan tunduk pada batas giliran", () => {
  const s = world(), p = getPlayer(s), enemy = s.kingdoms.find(k => !k.isPlayer)!;
  assert.equal(applyAction(s, { type: "attackKingdom", target: enemy.id, pct: 50 }).ok, false);
  assert.equal(applyAction(s, { type: "dipWar", target: enemy.id }).ok, true);
  assert.equal(applyAction(s, { type: "attackKingdom", target: enemy.id, pct: 50 }).ok, true);
  assert.equal(p.lastAttackTurn, s.turn);
  assert.equal(applyAction(s, { type: "attackKingdom", target: enemy.id, pct: 50 }).ok, false);
});
