import { clamp, consortsOf, maxSelir, permaisuriOf } from "./calc";
import type { ConsortRank, GameState, Kin, Kingdom, Npc, Skill, TieKind } from "./types";

// Modul murni (tanpa pustaka berat) agar UI dapat memakainya langsung.
export const ADULT = 18;
export const SKILLS: Skill[] = ["admin", "martial", "intrigue", "charisma"];
export const SKILL_LABEL: Record<Skill, string> = { admin: "Administrasi", martial: "Militer", intrigue: "Intrik", charisma: "Karisma" };

export const KIN_BASE: Record<Kin, number> = { penguasa: 100, pasangan: 55, selir: 50, anak: 65, saudara: 45, sepupu: 40, keluarga: 40, abdi: 30 };
export const INTERACTION_CD: Record<string, number> = { bicara: 1, jamuan: 2, hadiah: 1, ancam: 3, luang: 1, disiplin: 3, nasihat: 3, rayu: 2, bermalam: 2 };

/** Gelar pendamping bergantung pada gender penguasa: raja punya permaisuri dan selir, ratu punya pangeran konsort dan pendamping. */
export function rankName(rulerGender: "L" | "P", rank: ConsortRank): string {
  if (rulerGender === "L") return rank === "permaisuri" ? "Permaisuri" : "Selir";
  return rank === "permaisuri" ? "Pangeran Konsort" : "Pendamping";
}
export function isCandidateFor(R: Npc, n: Npc): boolean {
  return n.alive && n.status === "aktif" && n.kin === "abdi" && !n.consort && n.age >= ADULT && n.gender !== R.gender && !related(R, n);
}

export const isBloodKin = (n: Npc) => n.kin === "anak" || n.kin === "saudara" || n.kin === "sepupu" || n.kin === "keluarga";

/** Hubungan darah atau keturunan langsung dengan penguasa: tidak pernah memenuhi syarat untuk interaksi asmara. */
export function related(R: Npc, n: Npc): boolean {
  if (isBloodKin(n)) return true;
  if (n.id === R.parentId || n.id === R.coParentId) return true;
  if (n.parentId === R.id || n.coParentId === R.id) return true;
  if (R.parentId != null && (n.parentId === R.parentId || n.coParentId === R.parentId)) return true;
  if (R.coParentId != null && (n.parentId === R.coParentId || n.coParentId === R.coParentId)) return true;
  return false;
}

export function fertility(n: Npc): number {
  const a = n.age;
  if (n.gender === "P") {
    if (a < ADULT) return 0;
    if (a <= 30) return 1;
    if (a <= 37) return 1 - (a - 30) * 0.07;
    if (a <= 44) return 0.5 - (a - 37) * 0.057;
    return 0;
  }
  if (a < ADULT) return 0;
  if (a <= 50) return 1;
  if (a <= 70) return 1 - (a - 50) * 0.0325;
  return 0.2;
}
export function conceptionChance(a: Npc, b: Npc): number {
  if (a.gender === b.gender) return 0;
  return clamp(0.32 * fertility(a) * fertility(b), 0, 0.4);
}
export function rayuChance(R: Npc, n: Npc): number {
  return clamp(0.25 + (R.charisma - 50) / 200 + (n.kasih - 30) / 150 - (n.honor - 50) / 300 + (n.ambition - 50) / 400, 0.05, 0.9);
}
export function tieKind(s: GameState, x: number, y: number): TieKind | null {
  const t = s.ties.find((q) => (q.a === x && q.b === y) || (q.a === y && q.b === x));
  return t ? t.kind : null;
}
export const childrenOf = (s: GameState, ruler: Npc) => s.npcs.filter((n) => n.alive && n.parentId === ruler.id);

export function growChild(n: Npc) {
  const f = 0.4 + 0.6 * Math.min(1, n.age / 16);
  for (const sk of SKILLS) {
    const bonus = n.eduFocus === sk ? Math.min(18, n.eduMonths * 0.35) : 0;
    n[sk] = Math.round(clamp(n.pot[sk] * f + bonus, 5, 100));
  }
}

export type InteractionGroup = "umum" | "asmara" | "keluarga" | "anak";
export interface InteractionOption {
  key: string;
  arg?: string;
  label: string;
  desc: string;
  group: InteractionGroup;
  cost: number;
  cdLeft: number;
  enabled: boolean;
  reason?: string;
  odds?: number;
  danger?: boolean;
}

export function listInteractions(s: GameState, k: Kingdom, n: Npc): InteractionOption[] {
  const R = s.npcs.find((x) => x.id === k.rulerId);
  if (!R || n.id === R.id || !n.alive) return [];
  const out: InteractionOption[] = [];
  const active = n.status === "aktif";
  const adult = n.age >= ADULT;
  const child = n.age < 16 && n.kin === "anak";
  const add = (key: string, group: InteractionGroup, label: string, desc: string, o: { cost?: number; arg?: string; odds?: number; danger?: boolean; need?: string | null } = {}) => {
    const cost = o.cost ?? 0;
    const cdLeft = INTERACTION_CD[key] ? Math.max(0, (n.cd[key] ?? 0) - s.turn) : 0;
    let reason: string | undefined;
    if (!active) reason = "Tokoh ini sedang tidak bebas";
    else if (o.need) reason = o.need;
    else if (cdLeft > 0) reason = `Menunggu ${cdLeft} bulan`;
    else if (k.res.emas < cost) reason = `Emas kurang (${cost})`;
    out.push({ key, arg: o.arg, label, desc, group, cost, cdLeft, enabled: !reason, reason, odds: o.odds, danger: o.danger });
  };

  if (child) {
    add("luang", "anak", "Luangkan Waktu", "Bermain dan berbincang. Kasih dan percaya naik.");
    for (const sk of SKILLS) {
      add("didik", "anak", `Didik: ${SKILL_LABEL[sk]}`, `Guru khusus: 15 emas di awal lalu 6 emas per bulan. Bakat bawaan ${n.pot[sk]}.`, {
        cost: n.eduFocus ? 0 : 15, arg: sk, need: n.eduFocus === sk ? "Sudah dididik di bidang ini" : null,
      });
    }
    if (n.eduFocus) add("didik", "anak", "Hentikan Pendidikan Khusus", "Menghentikan biaya guru khusus.", { arg: "none" });
    add("disiplin", "anak", "Tegakkan Disiplin", "Gentar naik, kasih turun sedikit, kehormatan naik, ambisi turun.", { danger: true });
  } else {
    add("bicara", "umum", "Berbincang: hangat", "Obrolan santai dan tulus. Kasih dan percaya naik.", { arg: "hangat" });
    add("bicara", "umum", "Berbincang: tegas", "Menuntut laporan jujur. Percaya dan gentar naik, kasih tidak.", { arg: "tegas" });
    add("bicara", "umum", "Berbincang: jenaka", `Mencairkan suasana dengan humor. Peluang berhasil sekitar ${Math.round(jokeChance(R, n) * 100)}%.`, { arg: "jenaka", odds: jokeChance(R, n) });
    add("jamuan", "umum", "Jamuan Pribadi", "Santap malam berdua. Kasih dan percaya naik lebih besar.", { cost: 40 });
    add("hadiah", "umum", "Beri Hadiah", "Loyalitas dan kasih naik, lebih besar bila ia serakah.", { cost: 100 });
    if (adult) add("ancam", "umum", "Intimidasi", "Gentar naik tajam, tetapi kasih dan percaya turun.", { danger: true });
    if (isBloodKin(n) && adult) add("nasihat", "keluarga", "Minta Nasihat", "Percaya naik. Bila ia cakap mengurus kas, ada usulan penghematan.");
  }

  const romanticOk = R.age >= ADULT && adult && !related(R, n) && n.gender !== R.gender;
  if (romanticOk && n.kin === "abdi" && !n.consort) {
    const per = permaisuriOf(s, k);
    const selirN = consortsOf(s, k).filter((c) => c.consort === "selir").length;
    const p = rayuChance(R, n);
    add("rayu", "asmara", "Merayu", `Peluang diterima sekitar ${Math.round(p * 100)}%. Gagal menurunkan kasih; lawan yang berkehormatan tinggi lebih sulit.`, { odds: p });
    if (!per) add("pinang", "asmara", `Angkat sebagai ${rankName(R.gender, "permaisuri")}`, "Mas kawin 200 emas. Faksi asalnya naik 8, legitimasi +2.", { cost: 200, arg: "permaisuri", need: n.kasih < 35 ? "Perlu kasih minimal 35" : null });
    add("pinang", "asmara", `Jadikan ${rankName(R.gender, "selir")}`, "Mas kawin 120 emas. Faksi asalnya naik 5, gereja turun 3. Biaya istana 12 emas per bulan.", {
      cost: 120, arg: "selir", need: n.kasih < 40 ? "Perlu kasih minimal 40" : selirN >= maxSelir(k) ? `Batas selir ${maxSelir(k)} (perluas istana)` : null,
    });
  }
  if (n.consort && romanticOk) {
    const p = conceptionChance(R, n);
    add("bermalam", "asmara", "Bermalam Bersama", `Kasih naik. Peluang kehamilan sekitar ${Math.round(p * 100)}% (tabib memastikannya bulan depan). Selir lain bisa cemburu.`, { odds: p });
    if (n.consort === "selir" && !permaisuriOf(s, k)) add("promosi", "asmara", `Angkat Menjadi ${rankName(R.gender, "permaisuri")}`, "Mengisi kursi permaisuri yang kosong.", { cost: 100, need: n.kasih < 45 ? "Perlu kasih minimal 45" : null });
    add("lepas", "asmara", "Lepaskan Status Pendamping", "Faksi asalnya tersinggung dan kasih anjlok. Legitimasi turun.", { danger: true });
  }
  return out;
}

const ROYAL_KIN: Kin[] = ["anak", "saudara", "sepupu", "keluarga"];

/** Peringkat klaim menurut hukum suksesi yang berlaku (makin tinggi makin berhak). */
export function lawRank(k: Kingdom, n: Npc): number {
  const f = k.factions.find((x) => x.key === n.faction);
  if (k.succession === "sulung") return (n.kin === "anak" ? 500 : n.kin === "saudara" ? 200 : 0) + (n.born === "sah" ? 300 : 0) + Math.min(n.age, 60);
  const minor = n.age < 16 ? -400 : 0;
  if (k.succession === "pilihan") return (f?.influence ?? 0) * 2 + n.charisma + n.clout + n.loyalty * 0.3 + minor;
  return n.martial * 1.2 + n.charisma * 0.4 + n.intrigue * 0.2 + minor;
}

export function claimants(s: GameState, k: Kingdom): Npc[] {
  return s.npcs.filter(
    (n) => n.kingdomId === k.id && n.alive && n.status === "aktif" && n.id !== k.rulerId && !n.consort && n.consortSince < 0 &&
      (ROYAL_KIN.includes(n.kin) || (k.succession !== "sulung" && n.kin === "abdi" && n.age >= 18)),
  );
}

export function jokeChance(R: Npc, n: Npc): number {
  return clamp(0.4 + (R.charisma - 50) / 180 + (n.kasih - 40) / 220 - (n.honor - 50) / 500, 0.1, 0.9);
}
