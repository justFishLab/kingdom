import { clamp, consortsOf, getKingdom, getNpc, officeHolder, otherOf } from "./calc";
import { CULTURES, randomHouse } from "./names";
import { fail, makeNpc, ok } from "./ops";
import type { ActionResult, Guild, GuildKind, Kingdom, Npc, Quest, QuestKind } from "./types";
import { addLog, nid, type Rng } from "./util";
import type { GameState } from "./types";

export const FOUNDED_COST: Record<GuildKind, number> = { petualang: 260, pedagang: 320 };
export const RECRUIT_COST: Record<GuildKind, number> = { petualang: 80, pedagang: 110 };
export const guildSlots = (k: Kingdom) => Math.min(6, 2 + Math.floor((k.buildings.guildHall + k.buildings.pasar) / 2));
export const memberCap = (g: Guild) => (g.kind === "petualang" ? 3 + g.level * 2 : 0);
export const upgradeCost = (g: Guild) => Math.round(160 * Math.pow(1.55, g.level - 1));
export const sponsorCost = 80;

const PET_NAMES = ["Panah Fajar", "Perisai Perak", "Cakar Rimba", "Bintang Hutan", "Taring Gunung", "Lampu Gua", "Sumpah Debu", "Tombak Badai"];
const TRADER_NAMES = ["Kafilah Mutiara", "Timbangan Emas", "Karavan Rempah", "Cerobong Garam", "Layar Utara", "Roda Pajak", "Butir Berlian", "Ombak Perak"];
export const QUEST_KINDS: QuestKind[] = ["ekspedisi", "kawal", "herbal", "selidik", "selamatkan"];

export const guildsOf = (s: GameState, kid: number) => s.guilds.filter((g) => g.kingdomId === kid);
export const adventurerGuilds = (s: GameState, kid: number) => guildsOf(s, kid).filter((g) => g.kind === "petualang");
export const memberCount = (s: GameState, g: Guild) => g.members.filter((id) => s.adventurers.some((a) => a.id === id && a.status !== "tewas")).length;

/** Penanda lokasi misi di peta wilayah. */
export function findSite(rng: Rng, k: Kingdom): string {
  const cu = CULTURES[k.culture];
  return rng.chance(0.35) ? rng.pick(cu.realms) : rng.pick(cu.places);
}

export function makeGuild(s: GameState, rng: Rng, king: Kingdom, kind: GuildKind): Guild {
  const cu = CULTURES[king.culture];
  const pool = kind === "petualang" ? PET_NAMES : TRADER_NAMES;
  let name = `${rng.pick(pool)} ${rng.pick(cu.houses)}`;
  for (let i = 0; i < 6 && s.guilds.some((g) => g.name === name); i++) name = `${rng.pick(pool)} ${rng.pick(cu.houses)}`;
  const leader = makeNpc(s, rng, {
    kingdomId: king.id, faction: kind === "petualang" ? (rng.chance(0.5) ? "militer" : "rakyat") : "saudagar",
    kin: "abdi", age: rng.int(30, 52), traits: kind === "petualang" ? ["pemberani"] : ["bijak"],
  });
  const g: Guild = {
    id: nid(s), kingdomId: king.id, kind, name, leaderId: leader.id, level: 1, rep: 50, merchants: kind === "pedagang" ? 3 : 0,
    members: [], focus: "apapun", income: 0, founded: s.turn, questsDone: 0,
  };
  s.guilds.push(g);
  return g;
}

/** Aula guild menyediakan satu guild petualang awal bagi pemain (dan menyelamatkan simpanan lama). */
export function ensureStarterGuild(s: GameState, rng: Rng, k: Kingdom) {
  if (!k.isPlayer || k.buildings.guildHall < 1) return;
  if (guildsOf(s, k.id).length > 0) return;
  const g = makeGuild(s, rng, k, "petualang");
  addLog(s, k.id, "guild", `${g.name} berdiri sebagai guild petualang pertama ${k.name}. Pemimpin: ${getNpc(s, g.leaderId)?.name}.`, 1);
}

export function leaderOf(s: GameState, g: Guild): Npc | undefined {
  return getNpc(s, g.leaderId);
}

export function leaderBonus(s: GameState, g: Guild): number {
  const l = leaderOf(s, g);
  if (!l) return 0.8;
  const skill = g.kind === "petualang" ? (l.martial + l.charisma) / 2 : (l.admin + l.charisma) / 2;
  return clamp(0.75 + skill / 400 + g.level * 0.08 + (g.rep - 50) / 500, 0.75, 1.9);
}

/** Pendapatan bulanan guild pedagang (sudah dipotong biaya jalan). */
export function merchantIncome(s: GameState, k: Kingdom, g: Guild): number {
  const partners = 1 + 0.15 * Math.min(4, g.merchants);
  const trade = s.relations.filter((r) => (r.status === "dagang" || r.status === "aliansi") && (r.a === k.id || r.b === k.id) && getKingdom(s, otherOf(r, k.id))?.alive).length;
  const gross = 14 * g.level * (1 + 0.12 * k.buildings.pasar) * (1 + 0.15 * trade) * partners * leaderBonus(s, g);
  return Math.max(0, Math.round(gross - 2 * g.level));
}

export function foundGuild(s: GameState, k: Kingdom, rng: Rng, kind: GuildKind): ActionResult {
  const slots = guildSlots(k);
  if (guildsOf(s, k.id).length >= slots) return fail(`Batas guild tercapai (${slots}). Naikkan Aula Guild atau Pasar.`);
  if (kind === "petualang" && k.buildings.guildHall < 1) return fail("Butuh Aula Guild untuk mendirikan guild petualang.");
  if (kind === "pedagang" && k.buildings.pasar < 1) return fail("Butuh Pasar untuk mendirikan guild pedagang.");
  const cost = FOUNDED_COST[kind];
  if (k.res.emas < cost) return fail(`Emas kurang (${cost}).`);
  k.res.emas -= cost;
  const g = makeGuild(s, rng, k, kind);
  addLog(s, k.id, "guild", `${g.name} (${kind === "petualang" ? "guild petualang" : "guild pedagang"}) didirikan. Pemimpin: ${leaderOf(s, g)?.name}.`, 1);
  return ok(`${g.name} berdiri dengan biaya ${cost} emas. Pemimpin: ${leaderOf(s, g)?.name}.`);
}

export function upgradeGuild(s: GameState, k: Kingdom, g: Guild): ActionResult {
  if (g.level >= 5) return fail("Guild sudah di tingkat maksimum.");
  const cost = upgradeCost(g);
  if (k.res.emas < cost) return fail(`Emas kurang (${cost}).`);
  k.res.emas -= cost;
  g.level++;
  addLog(s, k.id, "guild", `${g.name} naik ke level ${g.level}.`, 1, `Biaya = 160 × 1,55^(level−1) = ${cost} emas.`);
  return ok(`${g.name} kini level ${g.level}.`);
}

export function recruitIntoGuild(s: GameState, k: Kingdom, rng: Rng, g: Guild): ActionResult {
  if (g.kind !== "petualang") {
    const cost = RECRUIT_COST.pedagang;
    if (k.res.emas < cost) return fail(`Emas kurang (${cost}).`);
    k.res.emas -= cost;
    g.merchants += 2;
    return ok(`${g.name} merekrut 2 saudagar baru (biaya ${cost}). Pendapatan naik.`);
  }
  const cap = memberCap(g);
  if (memberCount(s, g) >= cap) return fail(`Anggota penuh (${cap}). Naikkan level guild.`);
  const cost = RECRUIT_COST.petualang;
  if (k.res.emas < cost) return fail(`Emas kurang (${cost}).`);
  k.res.emas -= cost;
  return ok(`Petualang baru direkrut ke ${g.name}.`);
}

export function appointLeader(s: GameState, k: Kingdom, g: Guild, npcId: number): ActionResult {
  const n = getNpc(s, npcId);
  if (!n || n.kingdomId !== k.id || !n.alive || n.status !== "aktif") return fail("Tokoh tidak valid.");
  if (n.id === k.rulerId || n.consort) return fail("Penguasa dan pendamping tidak bisa memimpin guild.");
  if (n.age < 18) return fail("Pemimpin guild harus dewasa.");
  const old = leaderOf(s, g);
  if (old && old.id === n.id) return fail("Tokoh itu sudah memimpin guild.");
  if (old) old.loyalty = clamp(old.loyalty - 4, 0, 100);
  g.leaderId = n.id;
  n.loyalty = clamp(n.loyalty + 8, 0, 100);
  addLog(s, k.id, "guild", `${n.name} diangkat memimpin ${g.name}.`, 1);
  return ok(`${n.name} kini memimpin ${g.name} (loyalitas +8).`);
}

export function setGuildFocus(s: GameState, g: Guild, focus: string): ActionResult {
  if (focus !== "apapun" && !QUEST_KINDS.includes(focus as QuestKind)) return fail("Fokus misi tidak dikenal.");
  g.focus = focus as QuestKind | "apapun";
  return ok(`Fokus ${g.name}: ${focus === "apapun" ? "misi apa saja" : focus}. Pemimpin akan mengutamakan jenis ini.`);
}

/** Pemimpin memilih misi acak (sesuai fokus) lalu mengirim anggota yang menganggur. */
export function autoAssignQuest(s: GameState, k: Kingdom, rng: Rng, g: Guild): Quest | null {
  const active = s.quests.filter((q) => q.guildId === g.id && (q.status === "terbuka" || q.status === "berjalan")).length;
  const slots = 1 + Math.floor(g.level / 2);
  if (active >= slots) return null;
  const idle = g.members
    .map((id) => s.adventurers.find((a) => a.id === id))
    .filter((a): a is NonNullable<typeof a> => !!a && a.status === "siaga" && a.kingdomId === k.id)
    .sort((a, b) => b.power - a.power);
  if (!idle.length) return null;
  const kind: QuestKind = g.focus !== "apapun" ? (g.focus as QuestKind) : rng.pick(QUEST_KINDS);
  const TPL: Partial<Record<QuestKind, { title: string; desc: string }[]>> = {
    ekspedisi: [{ title: "Jelajah Reruntuhan", desc: "Cari harta di reruntuhan kerajaan lama." }, { title: "Ekspedisi Gua Kristal", desc: "Gua penuh kristal mana, dihuni makhluk berbahaya." }],
    kawal: [{ title: "Kawal Kafilah", desc: "Lindungi pedagang dari begal di jalur gunung." }, { title: "Antar Surat Rahasia", desc: "Surat penting harus tiba tanpa dicegat." }],
    herbal: [{ title: "Kumpulkan Herbal Langka", desc: "Tanaman obat di rawa berharga bagi tabib." }, { title: "Berburu Rusa", desc: "Daging segar untuk lumbung kerajaan." }],
    selidik: [{ title: "Selidiki Desas-desus", desc: "Telusuri bisik-bisik tentang persekongkolan." }],
    selamatkan: [{ title: "Selamatkan Desa", desc: "Rakyat menjerit, perampok menguasai dusun." }],
  };
  const tpl = rng.pick(TPL[kind] ?? TPL.ekspedisi!);
  const party = idle.slice(0, Math.min(idle.length, 1 + Math.floor(g.level / 2) + 1));
  const power = party.reduce((a, x) => a + x.power, 0);
  const difficulty = clamp(Math.round(Math.sqrt(power) / 3), 1, 10);
  const mult = 1 + g.level * 0.14 + g.rep / 600;
  const reward: Partial<Record<"emas" | "pangan" | "kayu" | "batu" | "besi" | "mana", number>> = {};
  const main = kind === "herbal" ? "pangan" : kind === "ekspedisi" ? "emas" : rng.chance(0.5) ? "emas" : rng.pick(["batu", "kayu", "besi", "mana"] as const);
  reward[main] = Math.round((35 * difficulty + 40) * mult);
  if (rng.chance(0.4)) reward.emas = (reward.emas ?? 0) + Math.round(30 * difficulty * 0.5 * mult);
  const q: Quest = {
    id: nid(s), kingdomId: k.id, guildId: g.id, kind, title: tpl.title, desc: tpl.desc, difficulty,
    reward, duration: rng.int(2, 4), status: "berjalan", party: party.map((x) => x.id), left: 3,
    monsterId: null, expires: s.turn + 9, location: findSite(rng, k), result: undefined,
  };
  s.quests.push(q);
  for (const a of party) {
    a.status = "misi";
    a.questId = q.id;
  }
  addLog(s, k.id, "guild", `${g.name} mengirim ${party.map((x) => x.name.split(" ")[0]).join(", ")} ke ${q.location}: "${q.title}".`, 0, `Penugasan otomatis oleh pemimpin guild (fokus: ${g.focus}).`);
  return q;
}

/** Guild pedagang menyetor hasil dagang langsung ke kas kerajaan, kadang dirampok. */
export function tickMerchantGuild(s: GameState, k: Kingdom, rng: Rng, g: Guild) {
  let gain = merchantIncome(s, k, g);
  let note = "";
  if (rng.chance(0.12)) {
    const lost = Math.round(gain * rng.range(0.4, 0.8));
    gain -= lost;
    note = `Karavan ${g.name} dirampok di jalur: ${lost} emas hilang.`;
  } else if (rng.chance(0.08)) {
    const extra = Math.round(gain * 0.7);
    gain += extra;
    note = `Harga rempah melonjak: ${extra} emas ekstra dari ${g.name}.`;
  }
  k.res.emas += gain;
  g.income = gain;
  g.rep = clamp(g.rep + rng.range(-1, 1.4), 0, 100);
  if (note) addLog(s, k.id, "guild", `${note} Pendapatan bersih bulan ini: ${gain} emas.`, note.includes("rampok") ? 1 : 0, "Guild pedagang menyetor hasil ke kas kerajaan secara otomatis.");
}
