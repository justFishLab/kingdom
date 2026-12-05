import { DEPTS } from "./data";
import { clamp, deptPower, headOf } from "./calc";
import { plotDecision } from "./events";
import { rollFace } from "./faces";
import { fullName, pickGiven, randomHouse } from "./names";
import { fail, ok } from "./ops";
import { fact, pushReport } from "./reports";
import { DEPT_KEYS, deptCost } from "./staff";
import type { ActionResult, DeptKey, GameState, Kingdom, ReportLine, Servant } from "./types";
import { addLog, nid, type Rng } from "./util";


export function makeServant(s: GameState, rng: Rng, k: Kingdom, dept: DeptKey): Servant {
  const gender: "L" | "P" = dept === "dayang" ? "P" : rng.chance(0.5) ? "L" : "P";
  const sv: Servant = {
    id: nid(s), kingdomId: k.id, name: fullName(k.culture, pickGiven(rng, k.culture, gender), randomHouse(rng, k.culture), gender), culture: k.culture,
    face: rollFace(rng, k.culture, gender), gender, age: rng.int(30, 60), dept, skill: rng.int(30, 80), loyalty: rng.int(50, 80), traitor: rng.chance(0.06),
  };
  s.servants.push(sv);
  return sv;
}

export function ensureHeads(s: GameState, rng: Rng, k: Kingdom) {
  for (const d of DEPT_KEYS) {
    const lv = k.household[d] ?? 0;
    const exists = s.servants.some((x) => x.kingdomId === k.id && x.dept === d);
    if (lv > 0 && !exists) makeServant(s, rng, k, d);
    if (lv === 0 && exists) s.servants = s.servants.filter((x) => !(x.kingdomId === k.id && x.dept === d));
  }
}

export function upgradeDept(s: GameState, k: Kingdom, rng: Rng, dept: DeptKey): ActionResult {
  const def = DEPTS[dept];
  if (!def) return fail("Bagian tidak dikenal.");
  const lv = k.household[dept] ?? 0;
  if (lv >= def.max) return fail(`${def.name} sudah di tingkat maksimum.`);
  const cost = deptCost(lv);
  if (k.res.emas < cost) return fail(`Emas kurang (${cost}).`);
  k.res.emas -= cost;
  k.household[dept] = lv + 1;
  ensureHeads(s, rng, k);
  addLog(s, k.id, "rumah", `${def.name} ditingkatkan ke level ${lv + 1}.`, 0, `Biaya = 120 × (level+1)^1,35 = ${cost} emas. Gaji tambahan 3 emas per bulan.`);
  return ok(`${def.name} naik ke level ${lv + 1} (${cost} emas). Gaji bulanan +3.`);
}

export function downgradeDept(s: GameState, k: Kingdom, rng: Rng, dept: DeptKey): ActionResult {
  const def = DEPTS[dept];
  if (!def) return fail("Bagian tidak dikenal.");
  const lv = k.household[dept] ?? 0;
  if (lv <= 0) return fail("Bagian ini sudah kosong.");
  k.household[dept] = lv - 1;
  ensureHeads(s, rng, k);
  return ok(`${def.name} diturunkan ke level ${lv - 1}. Sebagian pelayan dirumahkan.`);
}

export function giftServant(s: GameState, k: Kingdom, id: number): ActionResult {
  const sv = s.servants.find((x) => x.id === id && x.kingdomId === k.id);
  if (!sv) return fail("Pelayan tidak ditemukan.");
  if (k.res.emas < 50) return fail("Emas kurang (50).");
  k.res.emas -= 50;
  sv.loyalty = clamp(sv.loyalty + 12, 0, 100);
  if (sv.traitor && sv.loyalty > 55 && Math.random() < 0.5) {
    sv.traitor = false;
    return ok(`${sv.name} menerima hadiah dengan mata berkaca-kaca. Kesetiaannya +12, dan ia tampaknya meninggalkan pihak yang menyuapnya.`);
  }
  return ok(`${sv.name} menerima hadiah. Kesetiaan +12.`);
}

export function removeServant(s: GameState, k: Kingdom, rng: Rng, id: number): string | null {
  const sv = s.servants.find((x) => x.id === id && x.kingdomId === k.id);
  if (!sv) return null;
  s.servants = s.servants.filter((x) => x.id !== id);
  ensureHeads(s, rng, k);
  return sv.name;
}

export function fireServant(s: GameState, k: Kingdom, rng: Rng, id: number): ActionResult {
  const name = removeServant(s, k, rng, id);
  return name ? ok(`${name} dipecat. Jabatannya segera diisi orang baru.`) : fail("Pelayan tidak ditemukan.");
}

function makeGossip(s: GameState, k: Kingdom, rng: Rng) {
  const head = headOf(s, k.id, "dayang");
  const power = deptPower(s, k, "dayang");
  const rel = clamp(Math.round(48 + (head?.skill ?? 40) * 0.3 + 6 * power), 40, 90);
  const mine = s.npcs.filter((n) => n.kingdomId === k.id && n.alive && n.status === "aktif" && n.id !== k.rulerId && n.age >= 16);
  if (mine.length < 2) return;
  const pick = rng.next();
  const lines: ReportLine[] = [];
  let title = "Kabar dari Dayang";
  const jealous = mine.filter((n) => n.consort && n.jealousy > 35);
  const plotters = mine.filter((n) => n.plot && !n.plot.revealed && n.plot.progress >= 25);
  const rivals = s.ties.filter((t) => t.kind === "saingan" && mine.some((n) => n.id === t.a) && mine.some((n) => n.id === t.b));
  const fans = mine.filter((n) => n.kasih > 70 && !n.consort);
  let reveal: (typeof plotters)[number] | null = null;
  if (plotters.length && pick < 0.4) {
    const p = rng.pick(plotters);
    const innocent = rng.pick(mine);
    lines.push(fact(rng, rel, `${p.name} berbicara dengan suara rendah bersama beberapa orang di lorong barat selepas tengah malam.`, `${innocent.name} terlihat berbicara dengan suara rendah di lorong barat selepas tengah malam.`));
    title = "Bisik-bisik di Lorong Barat";
    if (lines[0].real && p.plot && p.plot.progress >= 40 && rng.chance(0.3)) reveal = p;
  } else if (jealous.length && pick < 0.65) {
    const j = rng.pick(jealous);
    lines.push(fact(rng, rel, `${j.name} semakin sering menyendiri dan menolak makan bersama dayang lain. Matanya sembap pada pagi hari.`, `${j.name} tampak ceria dan akrab dengan semua orang pekan ini.`));
    title = "Kesunyian di Sayap Selir";
  } else if (rivals.length && pick < 0.85) {
    const t = rng.pick(rivals);
    const a = mine.find((n) => n.id === t.a)!;
    const b = mine.find((n) => n.id === t.b)!;
    lines.push(fact(rng, rel, `${a.name} dan ${b.name} bertengkar di tangga timur dan saling mengancam akan membuka aib.`, `${a.name} dan ${b.name} terlihat bersulang bersama di perjamuan kecil.`));
    title = "Pertengkaran di Tangga Timur";
  } else if (fans.length) {
    const f = rng.pick(fans);
    lines.push(fact(rng, rel, `${f.name} memuji Anda di hadapan para pelayan, dan berkata ia rela berdiri di depan pedang demi Anda.`, `${f.name} mengeluh di hadapan para pelayan soal beban kerja yang tak dihargai.`));
    title = "Pujian dari Balik Tirai";
  } else return;
  if (s.reports.slice(-8).some((x) => x.kind === "gosip" && x.title === title && x.lines[0]?.text === lines[0]?.text)) return;
  pushReport(s, { kind: "gosip", title, source: head ? head.name : "Dayang istana", agentId: null, reliability: rel, lines, urgent: !!reveal });
  if (reveal && reveal.plot) {
    reveal.plot.revealed = true;
    addLog(s, k.id, "intel", `Gosip dayang mengarah pada komplot ${reveal.name}.`, 2);
    plotDecision(s, k, reveal);
  }
}

export function householdTick(s: GameState, k: Kingdom, rng: Rng) {
  ensureHeads(s, rng, k);
  for (const sv of s.servants.filter((x) => x.kingdomId === k.id)) {
    const target = 55 + (k.res.emas > 0 ? 5 : -15) + 3 * deptPower(s, k, "kepala") - (k.debtTurns > 0 ? 25 : 0);
    sv.loyalty = clamp(sv.loyalty + (target - sv.loyalty) * 0.05 + rng.range(-1, 1), 0, 100);
    if (!sv.traitor && sv.loyalty < 25 && rng.chance(0.04)) sv.traitor = true;
    if (sv.traitor && rng.chance(0.1)) {
      k.legitimacy = clamp(k.legitimacy - 1, 0, 100);
      addLog(s, k.id, "rumah", `Sebuah rahasia istana bocor ke luar tembok. Dugaan mengarah pada pelayan bagian ${DEPTS[sv.dept].name}.`, 1, "JIKA ada pelayan berkhianat MAKA 10%/bulan rahasia bocor dan legitimasi −1. Sapu rumah tangga lewat panel Intelijen.");
    }
  }
  const power = deptPower(s, k, "dayang");
  if (power > 0 && rng.chance(0.14 + 0.07 * power)) makeGossip(s, k, rng);
}
