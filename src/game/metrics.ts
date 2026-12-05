import { BUILDINGS, FACTIONS, RES_META, UNITS } from "./data";
import {
  FACTION_KEYS, OFFICE_KEYS, activeMonsters, activePlots, consortsOf, economy, getNpc, headcount, militaryPower, monsterThreat, officeHolder,
  seasonOf, warsOf,
} from "./calc";
import type { AutoRule, BuildingKey, Cond, FactionKey, GameState, Kingdom, ResKey, RuleAction, UnitKey } from "./types";

export interface MetricDef {
  label: string;
  unit: string;
  get: (s: GameState, k: Kingdom) => number;
}
const m = (label: string, unit: string, get: MetricDef["get"]): MetricDef => ({ label, unit, get });

export const METRICS: Record<string, MetricDef> = {
  emas: m("Emas", "", (s, k) => k.res.emas),
  pangan: m("Pangan", "", (s, k) => k.res.pangan),
  kayu: m("Kayu", "", (s, k) => k.res.kayu),
  batu: m("Batu", "", (s, k) => k.res.batu),
  besi: m("Besi", "", (s, k) => k.res.besi),
  mana: m("Mana", "", (s, k) => k.res.mana),
  populasi: m("Populasi", "", (s, k) => k.pop),
  kebahagiaan: m("Kebahagiaan", "", (s, k) => k.happiness),
  stabilitas: m("Stabilitas", "", (s, k) => k.stability),
  legitimasi: m("Legitimasi", "", (s, k) => k.legitimacy),
  kekuasaan: m("Kekuasaan Raja", "", (s, k) => k.authority),
  pajak: m("Pajak", "%", (s, k) => k.taxRate * 100),
  tentara: m("Jumlah Pasukan", "", (s, k) => headcount(s, k)),
  kekuatan: m("Kekuatan Militer", "", (s, k) => militaryPower(s, k)),
  ancaman_monster: m("Ancaman Monster", "%", (s, k) => monsterThreat(s, k) * 100),
  monster_aktif: m("Monster Aktif", "", (s, k) => activeMonsters(s, k.id).length),
  risiko_komplot: m("Komplot Aktif", "", (s, k) => activePlots(s, k.id).length),
  selisih_emas: m("Arus Emas / bulan", "", (s, k) => economy(s, k).goldNet),
  selisih_pangan: m("Arus Pangan / bulan", "", (s, k) => economy(s, k).foodNet),
  sisa_bulan_pangan: m("Sisa Bulan Pangan", "", (s, k) => { const e = economy(s, k); return e.foodNet >= 0 ? 99 : k.res.pangan / -e.foodNet; }),
  sisa_bulan_emas: m("Sisa Bulan Kas", "", (s, k) => { const e = economy(s, k); return e.goldNet >= 0 ? 99 : k.res.emas / -e.goldNet; }),
  musim: m("Musim (0=Semi,1=Panas,2=Gugur,3=Dingin)", "", (s) => seasonOf(s.turn)),
  bulan: m("Bulan Permainan", "", (s) => s.turn),
  perang: m("Jumlah Perang", "", (s, k) => warsOf(s, k.id).length),
  utang: m("Bulan Kas Kosong", "", (s, k) => k.debtTurns),
  petualang_siaga: m("Petualang Siaga", "", (s, k) => s.adventurers.filter((a) => a.kingdomId === k.id && a.status === "siaga").length),
  pewaris: m("Punya Pewaris (1/0)", "", (s, k) => (getNpc(s, k.heirId)?.alive ? 1 : 0)),
  selir: m("Jumlah Selir", "", (s, k) => consortsOf(s, k).filter((c) => c.consort === "selir").length),
  jabatan_kosong: m("Jabatan Kosong", "", (s, k) => OFFICE_KEYS.filter((o) => !officeHolder(s, k, o)).length),
  ...Object.fromEntries(FACTION_KEYS.map((f) => [`loyal_${f}`, m(`Loyalitas ${FACTIONS[f].name}`, "", (s, k) => k.factions.find((x) => x.key === f)?.loyalty ?? 0)])),
};

export const OPS: Cond["op"][] = ["<", "<=", ">", ">=", "=="];

export const condText = (c: Cond) =>
  c.metric === "rumus" ? `Rumus (${c.expr})` : `${METRICS[c.metric]?.label ?? c.metric} ${c.op} ${c.value}${METRICS[c.metric]?.unit ?? ""}`;

export function actionText(a: RuleAction): string {
  switch (a.type) {
    case "pajak": return `atur pajak menjadi ${a.amount}%`;
    case "latih": return `latih ${a.amount} ${UNITS[a.arg as UnitKey]?.name ?? a.arg}`;
    case "bangun": return `bangun ${BUILDINGS[a.arg as BuildingKey]?.name ?? a.arg}`;
    case "beli": return `beli ${a.amount} ${RES_META[a.arg as ResKey]?.name ?? a.arg}`;
    case "jual": return `jual ${a.amount} ${RES_META[a.arg as ResKey]?.name ?? a.arg}`;
    case "hadiah": return `beri hadiah ke faksi ${FACTIONS[a.arg as FactionKey]?.name ?? a.arg}`;
    case "kebijakan": return `${a.amount > 0 ? "aktifkan" : "cabut"} kebijakan ${a.arg}`;
    case "peringatan": return `catat peringatan "${a.arg}"`;
  }
}

export function describeRule(r: AutoRule) {
  return `JIKA ${r.conds.map(condText).join(r.logic === "dan" ? " DAN " : " ATAU ")} MAKA ${actionText(r.action)}`;
}
