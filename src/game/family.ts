import { acceptProb, clamp, consortsOf, deptPower, getKingdom, getNpc, getRel, maxSelir, permaisuriOf } from "./calc";
import { ADULT, INTERACTION_CD, childrenOf, conceptionChance, jokeChance, listInteractions, rankName, rayuChance } from "./interactions";
import { adjustFaction, ensureHeir, fail, handleRulerDeath, killNpc, makeNpc, npcAction, ok } from "./ops";
import * as SC from "./scenes";
import type { ActionResult, GameState, Kingdom, Npc, Skill, SuccessionLaw } from "./types";
import { addLog, type Rng } from "./util";

const SKILLS: Skill[] = ["admin", "martial", "intrigue", "charisma"];
const ws = (r: ActionResult, id: number): ActionResult => (id ? { ...r, scene: id } : r);

type Bond = { kasih?: number; percaya?: number; gentar?: number };
export function bump(n: Npc, d: Bond) {
  n.kasih = clamp(n.kasih + (d.kasih ?? 0), 0, 100);
  n.percaya = clamp(n.percaya + (d.percaya ?? 0), 0, 100);
  n.gentar = clamp(n.gentar + (d.gentar ?? 0), 0, 100);
}

function startPregnancy(s: GameState, rng: Rng, R: Npc, partner: Npc): boolean {
  if (R.gender === partner.gender) return false;
  const mother = R.gender === "P" ? R : partner;
  if (mother.hamilSampai != null) return false;
  if (!rng.chance(conceptionChance(R, partner))) return false;
  mother.hamilSampai = s.turn + 9;
  mother.hamilDengan = mother.id === R.id ? partner.id : R.id;
  return true;
}

export function giveBirth(s: GameState, k: Kingdom, rng: Rng, mother: Npc) {
  const R = getNpc(s, k.rulerId);
  if (!R) return;
  const partner = getNpc(s, mother.hamilDengan);
  mother.hamilSampai = null;
  mother.hamilDengan = null;
  const L = k.isPlayer ? k.id : 0;
  const other = mother.id === R.id ? partner : mother;
  if (rng.chance(0.04)) {
    if (k.isPlayer) {
      addLog(s, L, "keluarga", `${mother.name} kehilangan bayinya. Istana berkabung.`, 1);
      SC.sceneLahir(s, rng, k, mother, null, true);
    }
    if (other && mother.id !== R.id) bump(other, { kasih: -4 });
    return;
  }
  const child = makeNpc(s, rng, {
    kingdomId: k.id, faction: other?.faction ?? "bangsawan", kin: "anak", dynasty: k.dynasty, age: 0, parentId: R.id, coParentId: other?.id ?? null,
    born: !other || other.consort === "permaisuri" ? "sah" : "selir",
  });
  child.kasih = 80;
  child.percaya = 70;
  child.loyalty = 90;
  if (k.isPlayer) {
    addLog(s, L, "keluarga", `${child.gender === "L" ? "Seorang putra" : "Seorang putri"} lahir dari ${mother.name}: ${child.name}${child.born === "selir" ? " (anak selir)" : ""}.`, 1, `Bakat bawaan = rata-rata kedua orang tua + acak. Admin ${child.pot.admin}, militer ${child.pot.martial}, intrik ${child.pot.intrigue}, karisma ${child.pot.charisma}.`);
    SC.sceneLahir(s, rng, k, mother, child, false);
  }
  const med = 1 - Math.min(0.7, 0.2 * deptPower(s, k, "tabib") + 0.1 * k.buildings.balaiObat);
  const risk = (mother.age >= 36 ? 0.01 + (mother.age - 36) * 0.004 : 0.008) * med;
  if (rng.chance(risk)) {
    if (mother.id === R.id) handleRulerDeath(s, k, rng, "wafat saat melahirkan");
    else {
      killNpc(s, mother, "wafat saat melahirkan");
      if (k.isPlayer) addLog(s, L, "keluarga", `${mother.name} wafat setelah melahirkan. Istana berkabung.`, 2);
    }
  }
  ensureHeir(s, k);
}

/** Keluarga kerajaan AI: kehamilan acak dan perkawinan ulang. Pemain mengaturnya sendiri lewat interaksi. */
export function aiFamily(s: GameState, k: Kingdom, rng: Rng) {
  const R = getNpc(s, k.rulerId);
  if (!R || R.age < ADULT) return;
  const per = permaisuriOf(s, k);
  if (per && R.hamilSampai == null && per.hamilSampai == null && childrenOf(s, R).length < 4) {
    const p = 0.05 * Math.max(0.2, conceptionChance(R, per) / 0.32);
    if (rng.chance(p)) startPregnancy(s, rng, R, per);
  }
  if (!per && R.age < 62 && rng.chance(0.03)) {
    const c = makeNpc(s, rng, { kingdomId: k.id, faction: "bangsawan", kin: "pasangan", gender: R.gender === "L" ? "P" : "L", age: Math.max(19, R.age - rng.int(0, 8)) });
    c.consort = "permaisuri";
    c.consortSince = s.turn;
    c.loyalty = 80;
    R.spouseId = c.id;
    c.spouseId = R.id;
  }
}

export function setSuccessionLaw(s: GameState, k: Kingdom, law: string): ActionResult {
  if (law !== "sulung" && law !== "pilihan" && law !== "terkuat") return fail("Hukum suksesi tidak dikenal.");
  const l = law as SuccessionLaw;
  if (l === k.succession) return fail("Hukum itu sudah berlaku.");
  const left = k.lawTurn + 24 - s.turn;
  if (left > 0) return fail(`Hukum suksesi baru boleh diubah ${left} bulan lagi.`);
  k.succession = l;
  k.lawTurn = s.turn;
  k.legitimacy = clamp(k.legitimacy - 1, 0, 100);
  if (l === "sulung") { adjustFaction(k, "gereja", 6); adjustFaction(k, "bangsawan", -3); }
  if (l === "pilihan") { adjustFaction(k, "bangsawan", 8); adjustFaction(k, "militer", -3); k.authority = clamp(k.authority - 3, 0, 100); }
  if (l === "terkuat") { adjustFaction(k, "militer", 8); adjustFaction(k, "gereja", -4); }
  addLog(s, k.id, "keluarga", `Hukum suksesi diubah menjadi "${l}". Pewaris yang tidak sesuai hukum akan melemahkan legitimasi saat naik takhta.`, 1);
  return ok(`Hukum suksesi kini: ${l}. Faksi bereaksi sesuai kepentingannya.`);
}

export function proposeForeignConsort(s: GameState, k: Kingdom, rng: Rng, targetId: number): ActionResult {
  const t = getKingdom(s, targetId);
  const R = getNpc(s, k.rulerId);
  if (!t?.alive || t.isPlayer || !R) return fail("Kerajaan tidak valid.");
  const r = getRel(s, k.id, t.id);
  if (r.status === "perang") return fail("Tidak dapat melamar saat perang.");
  if (R.age < ADULT) return fail("Penguasa belum cukup umur.");
  const per = permaisuriOf(s, k);
  const selirN = consortsOf(s, k).filter((c) => c.consort === "selir").length;
  const rank = per ? "selir" : "permaisuri";
  const label = rankName(R.gender, rank).toLowerCase();
  if (rank === "selir" && selirN >= maxSelir(k)) return fail(`Batas selir tercapai (${maxSelir(k)}). Perluas istana.`);
  if (k.res.emas < 180) return fail("Emas kurang (mas kawin 180).");
  const p = acceptProb(s, t, "nikah");
  if (p <= 0) return fail("Hubungan terlalu dingin untuk perjodohan.");
  k.res.emas -= 180;
  if (!rng.chance(p)) {
    r.score -= 3;
    return ok(`${t.name} menolak lamaran (peluang ${Math.round(p * 100)}%).`);
  }
  const c = makeNpc(s, rng, { kingdomId: k.id, culture: t.culture, faction: "bangsawan", kin: rank === "permaisuri" ? "pasangan" : "selir", gender: R.gender === "L" ? "P" : "L", age: rng.int(19, 29), dynasty: t.dynasty });
  c.consort = rank;
  c.consortSince = s.turn;
  c.kasih = 35;
  c.percaya = 45;
  c.loyalty = 65;
  if (rank === "permaisuri") {
    R.spouseId = c.id;
    c.spouseId = R.id;
  }
  r.bonds += 1;
  r.score += 20;
  adjustFaction(k, "bangsawan", 4);
  addLog(s, k.id, "keluarga", `${c.name} dari ${t.name} tiba di istana sebagai ${label}. Ikatan darah dengan ${t.name} terjalin.`, 1);
  return ok(`${c.name} dari ${t.name} menjadi ${label} Anda. Hubungan dengan ${t.name} +20.`);
}

export function performInteraction(s: GameState, k: Kingdom, rng: Rng, id: number, key: string, arg = ""): ActionResult {
  const n = getNpc(s, id);
  const R = getNpc(s, k.rulerId);
  if (!n || !R || n.kingdomId !== k.id || !n.alive) return fail("NPC tidak ditemukan.");
  const opt = listInteractions(s, k, n).find((o) => o.key === key && (o.arg ?? "") === arg);
  if (!opt) return fail("Interaksi ini tidak tersedia untuk tokoh tersebut.");
  if (!opt.enabled) return fail(opt.reason ?? "Interaksi belum bisa dilakukan.");
  if (key === "hadiah") return npcAction(s, k, rng, id, "hadiah");
  if (opt.cost) k.res.emas -= opt.cost;
  if (INTERACTION_CD[key]) n.cd[key] = s.turn + INTERACTION_CD[key];
  const L = k.id;

  switch (key) {
    case "bicara": {
      if (arg === "tegas") {
        bump(n, { percaya: 3, gentar: 4 });
        return ws(ok(`${R.name} menuntut laporan tanpa dihaluskan dari ${n.name}. Percaya +3, gentar +4.`), SC.sceneBicara(s, rng, k, n, "tegas", 0, null, null, null));
      }
      if (arg === "jenaka") {
        const p = jokeChance(R, n);
        const roll = rng.next();
        const win = roll < p;
        bump(n, win ? { kasih: 6, percaya: 2 } : { kasih: -1 });
        return ws(ok(win ? `Lelucon ${R.name} membuat ${n.name} tertawa. Kasih +6, percaya +2.` : `Lelucon ${R.name} garing. Kasih -1.`), SC.sceneBicara(s, rng, k, n, "jenaka", 0, win, p, roll));
      }
      const g = Math.round(2 + R.charisma / 25 + rng.range(0, 2));
      bump(n, { kasih: g, percaya: 2 });
      return ws(ok(`${R.name} berbincang hangat dengan ${n.name}. Kasih +${g}, percaya +2.`), SC.sceneBicara(s, rng, k, n, "hangat", g, null, null, null));
    }
    case "jamuan": {
      const g = Math.round(5 + R.charisma / 30 + rng.range(0, 3));
      bump(n, { kasih: g, percaya: 3 });
      const rival = s.ties.find((t) => t.kind === "saingan" && (t.a === n.id || t.b === n.id));
      const other = rival ? getNpc(s, rival.a === n.id ? rival.b : rival.a) : undefined;
      const hint = other?.alive && rng.chance(0.4) ? `Satu hal yang mungkin berguna: ${other.name} belakangan sering membicarakan penguasa dengan nada yang kurang baik.` : null;
      return ws(ok(`Jamuan pribadi untuk ${n.name} berlangsung hangat. Kasih +${g}, percaya +3.${hint ? " Ia membisikkan kabar tak resmi." : ""}`), SC.sceneJamuan(s, rng, k, n, g, hint));
    }
    case "ancam": {
      bump(n, { gentar: 12, kasih: -6, percaya: -8 });
      if (n.honor > 65) n.loyalty = clamp(n.loyalty - 5, 0, 100);
      if (n.ambition > 65) n.ambition = clamp(n.ambition + 3, 0, 100);
      return ws(ok(`${n.name} gemetar di hadapan Anda. Gentar +12, kasih -6, percaya -8${n.honor > 65 ? ", loyalitas -5 (ia tersinggung)" : ""}.`), SC.sceneAncam(s, rng, k, n));
    }
    case "nasihat": {
      bump(n, { percaya: 3, kasih: 2 });
      const gold = n.admin >= 60 ? 25 : 0;
      k.res.emas += gold;
      return ws(ok(gold ? `${n.name} mengusulkan penghematan rumah tangga istana: +25 emas. Percaya +3.` : `${n.name} memberi pandangan yang tenang. Percaya +3, kasih +2.`), SC.sceneNasihat(s, rng, k, n, gold));
    }
    case "luang": {
      bump(n, { kasih: 6, percaya: 3 });
      n.loyalty = clamp(n.loyalty + 2, 0, 100);
      return ws(ok(`Anda meluangkan waktu bersama ${n.name}. Kasih +6, percaya +3.`), SC.sceneLuang(s, rng, k, n));
    }
    case "disiplin": {
      bump(n, { gentar: 8, kasih: -3 });
      n.honor = clamp(n.honor + 2, 0, 100);
      n.ambition = clamp(n.ambition - 2, 0, 100);
      return ws(ok(`${n.name} dididik dengan tegas. Gentar +8, kasih -3, kehormatan +2.`), SC.sceneDisiplin(s, rng, k, n));
    }
    case "didik": {
      if (arg === "none") {
        const prev = n.eduFocus ?? "admin";
        n.eduFocus = null;
        return ws(ok(`Pendidikan khusus ${n.name} dihentikan.`), SC.sceneDidik(s, rng, k, n, prev, true));
      }
      if (!SKILLS.includes(arg as Skill)) return fail("Bidang tidak dikenal.");
      if (n.eduFocus !== arg) n.eduMonths = 0;
      n.eduFocus = arg as Skill;
      return ws(ok(`${n.name} kini dididik khusus. Biaya guru 6 emas per bulan, kemampuan tumbuh hingga +18.`), SC.sceneDidik(s, rng, k, n, arg as Skill, false));
    }
    case "rayu": {
      const p = rayuChance(R, n);
      const roll = rng.next();
      const win = roll < p;
      if (win) bump(n, { kasih: 12 });
      else bump(n, { kasih: n.honor > 70 ? -8 : -4, percaya: -2 });
      return ws(ok(win ? `Rayuan Anda disambut hangat oleh ${n.name}. Kasih +12. (peluang ${Math.round(p * 100)}%)` : `${n.name} menolak dengan sopan. Kasih turun. (peluang tadi ${Math.round(p * 100)}%)`), SC.sceneRayu(s, rng, k, n, win, p, roll));
    }
    case "pinang": {
      const rank = arg === "permaisuri" ? "permaisuri" : "selir";
      const label = rankName(R.gender, rank).toLowerCase();
      n.consort = rank;
      n.consortSince = s.turn;
      n.kin = rank === "permaisuri" ? "pasangan" : "selir";
      n.loyalty = clamp(n.loyalty + 12, 0, 100);
      bump(n, { percaya: 8 });
      if (rank === "permaisuri") {
        R.spouseId = n.id;
        n.spouseId = R.id;
        k.legitimacy = clamp(k.legitimacy + 2, 0, 100);
      } else adjustFaction(k, "gereja", -3);
      adjustFaction(k, n.faction, rank === "permaisuri" ? 8 : 5);
      addLog(s, L, "keluarga", `${n.name} diangkat sebagai ${label}. Faksi ${n.faction} menyambut ikatan ini.`, 1);
      return ws(ok(`${n.name} kini ${label} Anda. Faksi asalnya naik ${rank === "permaisuri" ? 8 : 5}.`), SC.scenePinang(s, rng, k, n, rank, opt.cost));
    }
    case "promosi": {
      n.consort = "permaisuri";
      n.kin = "pasangan";
      R.spouseId = n.id;
      n.spouseId = R.id;
      adjustFaction(k, n.faction, 4);
      for (const c of consortsOf(s, k)) if (c.id !== n.id) c.jealousy = clamp(c.jealousy + 10, 0, 100);
      addLog(s, L, "keluarga", `${n.name} dinaikkan menjadi permaisuri.`, 1);
      return ws(ok(`${n.name} kini permaisuri. Selir lain menahan iri.`), SC.scenePromosi(s, rng, k, n));
    }
    case "bermalam": {
      const chance = conceptionChance(R, n);
      n.nights++;
      bump(n, { kasih: 5, percaya: 1 });
      for (const c of consortsOf(s, k)) if (c.id !== n.id) c.jealousy = clamp(c.jealousy + 5, 0, 100);
      startPregnancy(s, rng, R, n);
      return ws(ok(`Malam itu ${R.name} bersama ${n.name}. Kasih +5. Tabib baru dapat memastikan kabar baik bulan depan.`), SC.sceneBermalam(s, rng, k, n, chance));
    }
    case "lepas": {
      const wasPer = n.consort === "permaisuri";
      n.consort = null;
      n.kin = "abdi";
      if (wasPer) {
        R.spouseId = null;
        n.spouseId = null;
      }
      k.legitimacy = clamp(k.legitimacy - (wasPer ? 3 : 1), 0, 100);
      adjustFaction(k, n.faction, -6);
      bump(n, { kasih: -15, percaya: -6 });
      addLog(s, L, "keluarga", `${n.name} dilepaskan dari status ${wasPer ? "permaisuri" : "selir"}.`, 1);
      return ws(ok(`${n.name} dilepaskan. Faksi asalnya -6, legitimasi -${wasPer ? 3 : 1}.`), SC.sceneLepas(s, rng, k, n, wasPer));
    }
  }
  return fail("Interaksi tidak dikenal.");
}
