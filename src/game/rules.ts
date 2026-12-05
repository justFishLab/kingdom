import { buildScope, evaluateFormula, type Scope } from "./formula";
import { METRICS, actionText, condText } from "./metrics";
import { fail, giftFaction, marketTrade, ok, recruitUnits, setTax, startBuild, togglePolicy } from "./ops";
import type { ActionResult, BuildingKey, Cond, FactionKey, GameState, Kingdom, ResKey, RuleAction, UnitKey } from "./types";
import { addLog, type Rng } from "./util";

export function condPass(s: GameState, k: Kingdom, c: Cond, scope: Scope) {
  if (c.metric === "rumus") {
    try {
      const v = evaluateFormula(c.expr ?? "0", scope);
      const pass = typeof v === "boolean" ? v : c.op === "<" ? v < c.value : c.op === "<=" ? v <= c.value : c.op === ">" ? v > c.value : c.op === ">=" ? v >= c.value : Math.abs(v - c.value) < 0.5;
      return { pass, text: `${condText(c)} = ${typeof v === "boolean" ? (v ? "benar" : "salah") : Math.round(v * 100) / 100}` };
    } catch (e) {
      return { pass: false, text: `Rumus galat: ${e instanceof Error ? e.message : "?"}` };
    }
  }
  const def = METRICS[c.metric];
  if (!def) return { pass: false, text: `metrik ${c.metric}?` };
  const v = def.get(s, k);
  const pass = c.op === "<" ? v < c.value : c.op === "<=" ? v <= c.value : c.op === ">" ? v > c.value : c.op === ">=" ? v >= c.value : Math.abs(v - c.value) < 0.5;
  return { pass, text: `${def.label} (${Math.round(v * 10) / 10}) ${c.op} ${c.value}` };
}

export function execRuleAction(s: GameState, k: Kingdom, a: RuleAction): ActionResult {
  switch (a.type) {
    case "pajak": return setTax(k, a.amount);
    case "latih": return recruitUnits(s, k, a.arg as UnitKey, a.amount);
    case "bangun": return startBuild(s, k, a.arg as BuildingKey);
    case "beli": return marketTrade(k, a.arg as ResKey, a.amount, "beli");
    case "jual": return marketTrade(k, a.arg as ResKey, a.amount, "jual");
    case "hadiah": return giftFaction(s, k, a.arg as FactionKey);
    case "kebijakan": return togglePolicy(s, k, a.arg as keyof Kingdom["policies"], a.amount > 0);
    case "peringatan": return ok(a.arg || "Peringatan");
  }
  return fail("Aksi tidak dikenal.");
}

export function runAutoRules(s: GameState, k: Kingdom, rng: Rng) {
  void rng;
  const active = k.rules.filter((r) => r.enabled);
  if (!active.length) return;
  let scope = buildScope(s, k);
  for (const r of active) {
    if (s.turn - r.lastFired < r.cooldown) continue;
    const results = r.conds.map((c) => condPass(s, k, c, scope));
    const pass = r.logic === "dan" ? results.every((x) => x.pass) : results.some((x) => x.pass);
    if (!pass) continue;
    const res = execRuleAction(s, k, r.action);
    r.lastFired = s.turn;
    if (res.ok) r.fired++;
    scope = buildScope(s, k); // keadaan berubah setelah aksi
    addLog(
      s, k.id, "aturan",
      `Aturan "${r.name}" ${res.ok ? "terpicu" : "terpicu tapi gagal"}: ${res.msg}`,
      res.ok ? 0 : 1,
      `JIKA ${results.map((x) => x.text).join(r.logic === "dan" ? " DAN " : " ATAU ")} MAKA ${actionText(r.action)}`,
    );
  }
}
