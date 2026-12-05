import {
  BUILDINGS, FACTIONS, MERC_PER_HEAD, MONSTERS, OFFICES, RES_META, TRAITS, UNITS,
} from "./data";
import {
  RES_KEYS, UNIT_KEYS, addComp, aliveKingdoms, clamp, classTotals, commanderOf, compOf, fortMax, fortMultiplier, forceStrength, getKingdom,
  getNpc, getRel, mercsOf, moraleOf, npcsOf, officeHolder, otherOf, popCap, regularCount, resolveBattle, resolveStrengths, scaleComp, sum,
  barracksCap, DIFF,
} from "./calc";
import type {
  ActionResult, BuildingKey, CultureKey, Effect, FactionKey, GameState, Kin, Kingdom, Merc, Monster, MonsterKey, Npc, OfficeKey,
  Relation, Resources, ResKey, TraitKey, UnitKey,
} from "./types";
import { addLog, nid, type Rng } from "./util";
import { CULTURES, epithetFor, fullName, mercName, pickGiven, randomHouse } from "./names";
import { relEvent, setRelStatus } from "./machines";
import { KIN_BASE, claimants, lawRank } from "./interactions";
import { buildingCost, canAfford, costText, gainRes, pay, reqMet, unitCost } from "./cost";

import { rollFace } from "./faces";
import { sceneHadiah, sceneHukum, sceneJabatan, sceneSelidiki, sceneSuap } from "./scenes";

export { buildingCost, canAfford, costText, gainRes, pay, reqMet, unitCost };

export const ok = (msg: string): ActionResult => ({ ok: true, msg });
export const fail = (msg: string): ActionResult => ({ ok: false, msg });
const lk = (s: GameState, k: Kingdom) => (k.isPlayer ? k.id : 0);

/* ---------- pembangunan ---------- */
export function startBuild(s: GameState, k: Kingdom, key: BuildingKey): ActionResult {
  const def = Object.hasOwn(BUILDINGS, key) ? BUILDINGS[key] : undefined;
  if (!def) return fail("Bangunan tidak dikenal.");
  const queued = k.queue.filter((q) => q.key === key).length;
  if (k.buildings[key] + queued >= def.max) return fail(`${def.name} sudah mencapai batas (${def.max}).`);
  if (!reqMet(k, def.req)) return fail(`Butuh ${BUILDINGS[def.req!.b].name} level ${def.req!.lvl}.`);
  if (k.queue.length >= 4 + k.buildings.istana) return fail("Antrean pembangunan penuh.");
  const cost = buildingCost(k, key);
  if (!canAfford(k, cost)) return fail(`Sumber daya kurang (butuh ${costText(cost)}).`);
  pay(k, cost);
  k.queue.push({ key, left: def.time });
  if (k.isPlayer) addLog(s, lk(s, k), "bangun", `Pembangunan ${def.name} dimulai (${def.time} bulan).`, 0, `Biaya = dasar × 1,28^(jumlah+antrean) = ${costText(cost)}`);
  return ok(`${def.name} mulai dibangun (${def.time} bulan).`);
}

/* ---------- pasukan ---------- */
export function recruitUnits(s: GameState, k: Kingdom, unit: UnitKey, n: number): ActionResult {
  const def = Object.hasOwn(UNITS, unit) ? UNITS[unit] : undefined;
  n = Math.floor(n);
  if (!def || !Number.isFinite(n) || n < 1) return fail("Jumlah tidak valid.");
  if (!reqMet(k, def.req)) return fail(`Butuh ${BUILDINGS[def.req!.b].name} level ${def.req!.lvl}.`);
  const cap = barracksCap(k);
  if (regularCount(k) + n > cap) return fail(`Kapasitas barak terlampaui (${regularCount(k)}/${cap}). Bangun barak lagi.`);
  if (k.pop - n < 300) return fail("Penduduk terlalu sedikit untuk direkrut.");
  const cost = unitCost(k, unit, n);
  if (!canAfford(k, cost)) return fail(`Sumber daya kurang (butuh ${costText(cost)}).`);
  pay(k, cost);
  k.pop -= n;
  k.units[unit] += n;
  if (k.isPlayer) addLog(s, k.id, "militer", `${n} ${def.name} direkrut.`, 0, `Biaya ${costText(cost)}; ${n} jiwa keluar dari populasi.`);
  return ok(`${n} ${def.name} bergabung.`);
}

export function disbandUnits(k: Kingdom, unit: UnitKey, n: number): ActionResult {
  n = Math.floor(n);
  if (!Object.hasOwn(UNITS, unit) || !Number.isFinite(n) || n < 1 || k.units[unit] < n) return fail("Jumlah tidak valid.");
  k.units[unit] -= n;
  k.pop += n;
  return ok(`${n} ${UNITS[unit].name} dibubarkan dan pulang ke desa.`);
}

export function applyLosses(s: GameState, k: Kingdom, share: number, loss: number) {
  const f = clamp(share * loss, 0, 0.95);
  for (const u of UNIT_KEYS) k.units[u] = Math.max(0, Math.round(k.units[u] * (1 - f)));
  for (const m of mercsOf(s, k.id)) m.size = Math.round(m.size * (1 - f));
  s.mercs = s.mercs.filter((m) => m.employerId !== k.id || m.size >= 6);
}

/* ---------- tentara bayaran ---------- */
export function generateMerc(s: GameState, rng: Rng): Merc {
  const table: [UnitKey, number][] = [["milisi", 3], ["tombak", 3], ["pemanah", 3], ["kavaleri", 2], ["ksatria", 1], ["penyihir", 1], ["pengepung", 0.8]];
  let roll = rng.next() * sum(table.map((t) => t[1]));
  let kind: UnitKey = "milisi";
  for (const [u, w] of table) {
    roll -= w;
    if (roll <= 0) { kind = u; break; }
  }
  const size = kind === "ksatria" || kind === "penyihir" || kind === "pengepung" ? rng.int(10, 40) : kind === "kavaleri" ? rng.int(20, 60) : rng.int(40, 120);
  const quality = rng.int(2, 9);
  const wage = Math.max(5, Math.round(size * MERC_PER_HEAD[kind] * (0.6 + quality * 0.12)));
  let name = mercName(rng);
  for (let i = 0; i < 8 && s.mercs.some((m) => m.name === name); i++) name = mercName(rng);
  const m: Merc = {
    id: nid(s), name, kind, size, quality, wage, hireCost: wage * 5, loyalty: rng.int(30, 60), greed: rng.int(40, 90),
    employerId: null, contractLeft: 0, unpaid: 0, listedTurn: s.turn,
  };
  s.mercs.push(m);
  return m;
}

export function hireMerc(s: GameState, k: Kingdom, id: number): ActionResult {
  const m = s.mercs.find((x) => x.id === id);
  if (!m || m.employerId !== null) return fail("Kompi ini tidak tersedia.");
  if (k.res.emas < m.hireCost) return fail(`Emas kurang (butuh ${m.hireCost}).`);
  k.res.emas -= m.hireCost;
  m.employerId = k.id;
  m.contractLeft = 12;
  m.unpaid = 0;
  if (k.isPlayer) addLog(s, k.id, "militer", `${m.name} (${m.size} ${UNITS[m.kind].name}) disewa, kontrak 12 bulan, gaji ${m.wage}/bulan.`, 0);
  return ok(`${m.name} disewa untuk 12 bulan.`);
}
export function releaseMerc(s: GameState, k: Kingdom, id: number): ActionResult {
  const m = s.mercs.find((x) => x.id === id && x.employerId === k.id);
  if (!m) return fail("Kompi tidak ditemukan.");
  m.employerId = null;
  m.contractLeft = 0;
  m.listedTurn = s.turn;
  return ok(`${m.name} dilepas dan kembali ke bursa.`);
}
export function renewMerc(k: Kingdom, m: Merc): ActionResult {
  const cost = m.wage * 3;
  if (k.res.emas < cost) return fail(`Emas kurang (bonus perpanjangan ${cost}).`);
  k.res.emas -= cost;
  m.contractLeft += 12;
  m.loyalty = clamp(m.loyalty + 8, 0, 100);
  return ok(`Kontrak ${m.name} diperpanjang 12 bulan (bonus ${cost}).`);
}

/* ---------- NPC ---------- */
type StatKey = "admin" | "martial" | "intrigue" | "charisma" | "loyalty" | "ambition" | "greed" | "honor";
export function makeNpc(
  s: GameState,
  rng: Rng,
  p: {
    kingdomId: number; faction: FactionKey; kin: Kin; dynasty?: string; culture?: CultureKey; gender?: "L" | "P"; age?: number;
    office?: OfficeKey | null; parentId?: number | null; coParentId?: number | null; traits?: TraitKey[]; born?: "sah" | "selir"; given?: string;
  },
): Npc {
  const kingdom = s.kingdoms.find((q) => q.id === p.kingdomId);
  const culture = p.culture ?? kingdom?.culture ?? "aurelian";
  const gender = p.gender ?? (rng.chance(0.5) ? "L" : "P");
  const taken = new Set(s.npcs.filter((n) => n.kingdomId === p.kingdomId && n.alive).map((n) => n.name.split(" ")[0]));
  const given = p.given ?? pickGiven(rng, culture, gender, taken);
  let house = p.dynasty ?? randomHouse(rng, culture);
  // tokoh non-kerabat tidak boleh memakai nama dinasti penguasa agar tidak tampak seperti keluarga
  if (!p.dynasty && p.kin === "abdi" && kingdom) for (let i = 0; i < 12 && house === kingdom.dynasty; i++) house = randomHouse(rng, culture);
  const parent = getNpc(s, p.parentId);
  const co = getNpc(s, p.coParentId);
  const age = p.age ?? rng.int(24, 55);
  const keys = Object.keys(TRAITS) as TraitKey[];
  let traits = p.traits;
  if (!traits) {
    const pool = [...(parent?.traits ?? []), ...(co?.traits ?? [])];
    traits = [];
    if (pool.length && rng.chance(0.6)) traits.push(rng.pick(pool));
    const t1 = rng.pick(keys);
    if (!traits.includes(t1)) traits.push(t1);
    if (traits.length < 2 && rng.chance(0.4)) {
      const t2 = rng.pick(keys);
      if (!traits.includes(t2)) traits.push(t2);
    }
  }
  const avg = (key: StatKey) => (co && parent ? (parent[key] + co[key]) / 2 : parent ? parent[key] : 50);
  const inherited = !!parent && age < 16;
  const st: Record<StatKey, number> = inherited
    ? {
        admin: avg("admin") + rng.range(-8, 12), martial: avg("martial") + rng.range(-8, 12), intrigue: avg("intrigue") + rng.range(-8, 12), charisma: avg("charisma") + rng.range(-8, 12),
        loyalty: 70 + rng.range(-10, 15), ambition: avg("ambition") + rng.range(-12, 12), greed: avg("greed") + rng.range(-12, 12), honor: avg("honor") + rng.range(-12, 12),
      }
    : {
        admin: rng.int(25, 65), martial: rng.int(20, 65), intrigue: rng.int(20, 65), charisma: rng.int(25, 70),
        loyalty: rng.int(52, 78), ambition: rng.int(20, 62), greed: rng.int(15, 62), honor: rng.int(35, 75),
      };
  for (const t of traits) for (const [key, v] of Object.entries(TRAITS[t].mods)) st[key as StatKey] += v as number;
  if (p.office) st[OFFICES[p.office].skill] += 14;
  if (p.faction === "militer") st.martial += 12;
  if (p.faction === "saudagar") st.admin += 10;
  if (p.faction === "gereja") st.honor += 8;
  if (p.faction === "penyihir") st.intrigue += 8;
  for (const key of Object.keys(st) as StatKey[]) st[key] = Math.round(clamp(st[key], 5, 100));
  const pot = { admin: st.admin, martial: st.martial, intrigue: st.intrigue, charisma: st.charisma };
  if (age < 16) {
    const f = 0.4 + 0.6 * Math.min(1, age / 16);
    st.admin = Math.round(pot.admin * f);
    st.martial = Math.round(pot.martial * f);
    st.intrigue = Math.round(pot.intrigue * f);
    st.charisma = Math.round(pot.charisma * f);
  }
  const npc: Npc = {
    id: nid(s), kingdomId: p.kingdomId, name: fullName(culture, given, house, gender), epithet: age >= 16 ? epithetFor(traits, rng) : "", culture, gender, age,
    kin: p.kin, faction: p.faction, office: p.office ?? null, traits, ...st, wealth: rng.int(50, 400),
    kasih: clamp((KIN_BASE[p.kin] ?? 30) + rng.int(-10, 12), 0, 100), percaya: clamp(35 + st.loyalty * 0.25 + rng.int(-6, 6), 0, 100), gentar: rng.int(5, 20),
    face: rollFace(rng, culture, gender, [parent?.face, co?.face]), jealousy: 0, clout: 0, cd: {}, consort: null, consortSince: -1, nights: 0, hamilSampai: null, hamilDengan: null, born: p.born ?? "sah", pot,
    eduFocus: null, eduMonths: 0, status: "aktif", alive: true, plot: null, parentId: p.parentId ?? null, coParentId: p.coParentId ?? null, spouseId: null,
  };
  s.npcs.push(npc);
  return npc;
}

export function killNpc(s: GameState, n: Npc, cause: string) {
  n.alive = false;
  n.status = "tewas";
  n.office = null;
  n.plot = null;
  n.deathCause = cause;
  n.consort = null;
  n.hamilSampai = null;
  n.hamilDengan = null;
  for (const o of s.npcs) if (o.spouseId === n.id) o.spouseId = null;
}

export function adjustFaction(k: Kingdom, key: FactionKey, d: number) {
  const f = k.factions.find((x) => x.key === key);
  if (f) f.loyalty = clamp(f.loyalty + d, 0, 100);
}
export function adjustUnrest(k: Kingdom, key: FactionKey, d: number) {
  const f = k.factions.find((x) => x.key === key);
  if (f) f.unrest = clamp(f.unrest + d, 0, 100);
}

function relatives(s: GameState, n: Npc) {
  return s.npcs.filter((o) => o.alive && o.kingdomId === n.kingdomId && o.id !== n.id && (o.id === n.spouseId || o.id === n.parentId || o.parentId === n.id || (n.parentId !== null && o.parentId === n.parentId)));
}

export function npcAction(s: GameState, k: Kingdom, rng: Rng, id: number, act: string, arg?: string): ActionResult {
  const n = getNpc(s, id);
  if (!n || n.kingdomId !== k.id || !n.alive) return fail("NPC tidak ditemukan.");
  const isRuler = k.rulerId === id;
  const sc = (make: () => number): number => (k.isPlayer ? make() : 0);
  const ws = (r: ActionResult, sid: number): ActionResult => (sid ? { ...r, scene: sid } : r);
  switch (act) {
    case "hadiah": {
      if (k.res.emas < 100) return fail("Emas kurang (100).");
      k.res.emas -= 100;
      const g = Math.round(8 + (n.greed / 100) * 8);
      n.loyalty = clamp(n.loyalty + g, 0, 100);
      n.wealth += 100;
      n.kasih = clamp(n.kasih + 4, 0, 100);
      return ws(ok(`${n.name} menerima hadiah. Loyalitas +${g} (lebih besar bagi yang serakah).`), sc(() => sceneHadiah(s, rng, k, n, g)));
    }
    case "jabatan": {
      const o = arg as OfficeKey;
      if (!OFFICES[o]) return fail("Jabatan tidak dikenal.");
      if (isRuler || n.status !== "aktif" || n.age < 16) return fail("NPC ini tidak dapat memegang jabatan.");
      const holder = officeHolder(s, k, o);
      const replaced = holder && holder.id !== n.id ? holder : null;
      if (replaced) {
        replaced.office = null;
        replaced.loyalty = clamp(replaced.loyalty - 12, 0, 100);
      }
      n.office = o;
      n.loyalty = clamp(n.loyalty + 10 + (OFFICES[o].faction === n.faction ? 4 : 0), 0, 100);
      addLog(s, lk(s, k), "kekuasaan", `${n.name} diangkat sebagai ${OFFICES[o].name}.`, 0);
      return ws(ok(`${n.name} kini ${OFFICES[o].name}. ${replaced ? `${replaced.name} tersinggung (-12 loyalitas).` : ""}`), sc(() => sceneJabatan(s, rng, k, n, o, replaced)));
    }
    case "copot": {
      if (!n.office) return fail("NPC tidak memegang jabatan.");
      n.office = null;
      n.loyalty = clamp(n.loyalty - 12, 0, 100);
      return ok(`${n.name} dicopot dari jabatan (-12 loyalitas).`);
    }
    case "tangkap": {
      if (isRuler || n.status !== "aktif") return fail("Tidak dapat ditangkap.");
      const revealed = !!n.plot?.revealed;
      for (const sId of n.plot?.supporters ?? []) {
        const sp = getNpc(s, sId);
        if (sp) sp.loyalty = clamp(sp.loyalty - 8, 0, 100);
      }
      n.status = "dipenjara";
      n.office = null;
      n.plot = null;
      if (revealed) k.legitimacy = clamp(k.legitimacy + 1, 0, 100);
      else adjustFaction(k, n.faction, -2);
      addLog(s, lk(s, k), "kekuasaan", `${n.name} ditangkap dan dipenjara.`, 1);
      return ws(ok(`${n.name} dipenjara${revealed ? " (komplot dipatahkan, legitimasi +1)" : " (tanpa bukti: faksinya -2)"}.`), sc(() => sceneHukum(s, rng, k, n, "tangkap", revealed)));
    }
    case "bebaskan": {
      if (n.status !== "dipenjara" && n.status !== "diasingkan") return fail("NPC tidak sedang ditahan.");
      n.status = "aktif";
      n.loyalty = 35;
      return ok(`${n.name} dibebaskan (loyalitas 35).`);
    }
    case "asingkan": {
      if (isRuler || n.status === "diasingkan") return fail("Tidak dapat diasingkan.");
      n.status = "diasingkan";
      n.office = null;
      n.plot = null;
      adjustFaction(k, n.faction, -3);
      addLog(s, lk(s, k), "kekuasaan", `${n.name} diasingkan dari kerajaan.`, 1);
      return ws(ok(`${n.name} diasingkan (faksinya -3).`), sc(() => sceneHukum(s, rng, k, n, "asingkan", false)));
    }
    case "eksekusi": {
      if (isRuler) return fail("Penguasa tidak dapat dieksekusi.");
      const revealed = !!n.plot?.revealed;
      for (const sId of n.plot?.supporters ?? []) {
        const sp = getNpc(s, sId);
        if (sp) sp.loyalty = clamp(sp.loyalty - 10, 0, 100);
      }
      for (const r of relatives(s, n)) r.loyalty = clamp(r.loyalty - 15, 0, 100);
      adjustFaction(k, n.faction, revealed ? -3 : -8);
      k.legitimacy = clamp(k.legitimacy + (revealed ? 1 : n.honor >= 60 ? -3 : 0), 0, 100);
      if (k.heirId === n.id) k.heirId = null;
      const scene = sc(() => sceneHukum(s, rng, k, n, "eksekusi", revealed));
      killNpc(s, n, "dieksekusi");
      addLog(s, lk(s, k), "kekuasaan", `${n.name} dieksekusi.`, 1, `Faksi ${FACTIONS[n.faction].name} ${revealed ? "-3" : "-8"}, kerabat -15 loyalitas.`);
      return ws(ok(`${n.name} dieksekusi. Kerabatnya marah (-15), faksinya ${revealed ? "-3" : "-8"}.`), scene);
    }
    case "pewaris": {
      if (isRuler || n.status !== "aktif") return fail("NPC ini tidak dapat menjadi pewaris.");
      if (!(["anak", "saudara", "sepupu", "keluarga"] as string[]).includes(n.kin)) return fail("Pewaris harus anggota keluarga kerajaan.");
      const old = getNpc(s, k.heirId);
      if (old && old.id !== n.id) old.loyalty = clamp(old.loyalty - 8, 0, 100);
      k.heirId = n.id;
      n.loyalty = clamp(n.loyalty + 8, 0, 100);
      return ok(`${n.name} ditetapkan sebagai pewaris takhta.`);
    }
    case "selidiki": {
      if (k.res.emas < 60) return fail("Emas kurang (60).");
      k.res.emas -= 60;
      const intel = officeHolder(s, k, "intel");
      const p = clamp(0.45 + (intel ? intel.intrigue / 200 : 0) + k.buildings.intel * 0.08, 0.1, 0.95);
      if (!rng.chance(p)) return ws(ok(`Penyelidikan gagal mendapat bukti (peluang ${Math.round(p * 100)}%).`), sc(() => sceneSelidiki(s, rng, k, n, "gagal", p)));
      if (n.plot) {
        n.plot.revealed = true;
        return ws(ok(`Terbukti! ${n.name} merencanakan ${n.plot.kind} (progres ${Math.round(n.plot.progress)}%).`), sc(() => sceneSelidiki(s, rng, k, n, "terbukti", p, n.plot?.kind)));
      }
      return ws(ok(`Tidak ada bukti komplot. ${n.loyalty < 40 ? "Namun hatinya tampak jauh dari setia." : "Tampak setia."}`), sc(() => sceneSelidiki(s, rng, k, n, "bersih", p)));
    }
    case "ampuni": {
      if (!n.plot) return fail("Tidak ada komplot untuk diampuni.");
      n.plot = null;
      n.loyalty = clamp(n.loyalty + 25, 0, 100);
      n.ambition = clamp(n.ambition - 10, 0, 100);
      k.legitimacy = clamp(k.legitimacy - 1, 0, 100);
      return ws(ok(`${n.name} diampuni: loyalitas +25, ambisi -10.`), sc(() => sceneHukum(s, rng, k, n, "ampuni", true)));
    }
    case "suap": {
      if (k.res.emas < 150) return fail("Emas kurang (150).");
      k.res.emas -= 150;
      const p = clamp(0.35 + n.greed / 200 - n.honor / 300, 0.1, 0.85);
      if (rng.chance(p)) {
        n.plot = null;
        n.loyalty = clamp(n.loyalty + 20, 0, 100);
        n.wealth += 150;
        return ws(ok(`${n.name} menerima suap dan membatalkan rencananya (peluang ${Math.round(p * 100)}%).`), sc(() => sceneSuap(s, rng, k, n, true, p)));
      }
      n.loyalty = clamp(n.loyalty - 5, 0, 100);
      return ws(ok(`${n.name} menolak suap (peluang hanya ${Math.round(p * 100)}%). Emas hilang.`), sc(() => sceneSuap(s, rng, k, n, false, p)));
    }
  }
  return fail("Aksi tidak dikenal.");
}

/* ---------- suksesi ---------- */
export function ensureHeir(s: GameState, k: Kingdom) {
  const h = getNpc(s, k.heirId);
  if (h && h.alive && h.status === "aktif" && h.id !== k.rulerId) return;
  const c = claimants(s, k).sort((a, b) => lawRank(k, b) - lawRank(k, a));
  k.heirId = c[0]?.id ?? null;
}

export function ascend(s: GameState, k: Kingdom, n: Npc) {
  k.rulerId = n.id;
  n.kin = "penguasa";
  n.office = null;
  n.loyalty = 100;
  n.kasih = 100;
  n.plot = null;
  n.status = "aktif";
  n.eduFocus = null;
  for (const o of s.npcs) {
    if (o.kingdomId !== k.id || !o.alive || o.id === n.id) continue;
    if (o.consort && o.id !== n.spouseId) { o.consort = null; o.kin = "keluarga"; }
    else if (o.id === n.spouseId) { o.kin = "pasangan"; o.consort = "permaisuri"; if (o.consortSince < 0) o.consortSince = s.turn; }
    else if (o.parentId === n.id) o.kin = "anak";
    else if (n.parentId != null && o.parentId === n.parentId) o.kin = "saudara";
    else if (o.kin !== "abdi") o.kin = "keluarga";
  }
  k.heirId = null;
  ensureHeir(s, k);
}

export function handleRulerDeath(s: GameState, k: Kingdom, rng: Rng, cause: string): Npc {
  const old = getNpc(s, k.rulerId)!;
  killNpc(s, old, cause);
  const L = lk(s, k);
  addLog(s, L, "kekuasaan", `${old.name} (${k.name}) ${cause}. Takhta kosong!`, 2);
  const heir = getNpc(s, k.heirId);
  const pool = claimants(s, k);
  const lawName = { sulung: "Sulung", pilihan: "Pilihan Bangsawan", terkuat: "Terkuat" }[k.succession];
  let winner: Npc;
  if (heir && heir.alive && heir.status === "aktif" && heir.id !== old.id) {
    winner = heir;
    const top = [...pool].sort((a, b) => lawRank(k, b) - lawRank(k, a))[0];
    if (heir.age >= 16) {
      k.legitimacy -= 3; k.stability -= 3;
      addLog(s, L, "kekuasaan", `Pewaris ${heir.name} naik takhta dengan tenang.`, 1);
    } else {
      k.legitimacy -= 10; k.stability -= 8;
      addLog(s, L, "kekuasaan", `Pewaris belia ${heir.name} (${heir.age} th) naik takhta di bawah perwalian bangsawan. Wibawa goyah.`, 2);
    }
    if (top && top.id !== heir.id) {
      k.legitimacy -= 5; k.stability -= 4;
      addLog(s, L, "kekuasaan", `Penunjukan ${heir.name} menyimpang dari hukum suksesi ${lawName}. Legitimasi -5, stabilitas -4.`, 1, `Menurut hukum ${lawName}, pewaris teratas adalah ${top.name}.`);
    }
  } else {
    const adults = s.npcs.filter((n) => n.kingdomId === k.id && n.alive && n.status === "aktif" && n.age >= 16 && !n.consort && n.id !== old.id);
    const cl = pool.filter((n) => n.age >= 16 || k.succession === "sulung");
    const use = cl.length ? cl : adults;
    if (use.length === 0) {
      winner = makeNpc(s, rng, { kingdomId: k.id, faction: "bangsawan", kin: "keluarga", dynasty: k.dynasty, age: rng.int(24, 40) });
      k.legitimacy -= 15;
      addLog(s, L, "kekuasaan", `Tanpa kerabat dewasa, dewan memanggil ${winner.name}, kerabat jauh, ke takhta.`, 2);
    } else {
      const scored = use
        .map((n) => {
          const f = k.factions.find((x) => x.key === n.faction)!;
          return { n, sc: f.influence * 0.6 + f.loyalty * 0.1 + n.charisma * 0.3 + n.martial * 0.2 + n.ambition * 0.2 + (n.kin === "saudara" ? 10 : 0) + n.clout * 0.2 + lawRank(k, n) / 20 + rng.range(0, 25) };
        })
        .sort((a, b) => b.sc - a.sc);
      winner = scored[0].n;
      if (scored.length > 1) {
        k.legitimacy -= 10; k.stability -= 10;
        for (const x of scored.slice(1)) { x.n.loyalty = Math.min(x.n.loyalty, 30); x.n.ambition = clamp(x.n.ambition + 8, 0, 100); }
        addLog(s, L, "kekuasaan", `Perebutan takhta! ${scored.map((x) => x.n.name).join(", ")} bersaing. ${winner.name} menang berkat dukungan faksi ${FACTIONS[winner.faction].name}.`, 2, `Skor klaim = 0,6×pengaruh faksi + 0,1×loyalitas faksi + 0,3×karisma + 0,2×militer + 0,2×ambisi + 0,2×pengaruh sosial + peringkat hukum ${lawName}/20 + acak(0-25)`);
      } else {
        addLog(s, L, "kekuasaan", `${winner.name} satu-satunya yang berhak, naik takhta.`, 1);
      }
    }
  }
  ascend(s, k, winner);
  k.legitimacy = clamp(k.legitimacy, 0, 100);
  k.stability = clamp(k.stability, 0, 100);
  addLog(s, L, "kekuasaan", `${winner.name} kini memerintah ${k.name}.`, 1);
  return winner;
}

/* ---------- faksi & kebijakan ---------- */
export function giftFaction(s: GameState, k: Kingdom, key: FactionKey): ActionResult {
  const f = k.factions.find((x) => x.key === key);
  if (!f) return fail("Faksi tidak ditemukan.");
  const cost = Math.round(60 + f.influence * 3);
  if (k.res.emas < cost) return fail(`Emas kurang (${cost}).`);
  k.res.emas -= cost;
  adjustFaction(k, key, 8);
  adjustUnrest(k, key, -10);
  return ok(`Hadiah untuk ${FACTIONS[key].name} (${cost} emas): loyalitas +8, kerusuhan −10.`);
}
export function suppressFaction(s: GameState, k: Kingdom, key: FactionKey): ActionResult {
  const f = k.factions.find((x) => x.key === key);
  if (!f) return fail("Faksi tidak ditemukan.");
  if (key === "militer") return fail("Menekan militer dengan militer tidak masuk akal.");
  adjustFaction(k, key, -8);
  adjustUnrest(k, key, -25);
  k.legitimacy = clamp(k.legitimacy - 1.5, 0, 100);
  return ok(`${FACTIONS[key].name} ditekan dengan pasukan: kerusuhan −25, loyalitas −8, legitimasi −1,5.`);
}
export function setTax(k: Kingdom, pct: number): ActionResult {
  const r = clamp(Math.round(pct) / 100, 0.03, 0.45);
  k.taxRate = r;
  return ok(`Pajak ditetapkan ${Math.round(r * 100)}%.`);
}
export function togglePolicy(s: GameState, k: Kingdom, key: keyof Kingdom["policies"], value?: boolean): ActionResult {
  if (!Object.hasOwn(k.policies, key)) return fail("Kebijakan tidak dikenal.");
  k.policies[key] = value ?? !k.policies[key];
  const names = { penjatahan: "Penjatahan pangan", wajibMiliter: "Wajib militer", daruratMiliter: "Darurat militer", perdaganganBebas: "Perdagangan bebas" };
  if (k.policies[key] && key === "daruratMiliter") { adjustFaction(k, "bangsawan", -4); adjustFaction(k, "gereja", -3); k.authority = clamp(k.authority + 4, 0, 100); }
  return ok(`${names[key]} ${k.policies[key] ? "DIBERLAKUKAN" : "DICABUT"}.`);
}
export function marketTrade(k: Kingdom, res: ResKey, amount: number, mode: "beli" | "jual"): ActionResult {
  amount = Math.floor(amount);
  if (!Object.hasOwn(RES_META, res) || res === "emas" || !Number.isFinite(amount) || amount < 1 || (mode !== "beli" && mode !== "jual")) return fail("Jumlah/sumber daya tidak valid.");
  const price = RES_META[res].price;
  const bonus = Math.min(0.2, k.buildings.pasar * 0.02);
  if (mode === "beli") {
    const cost = Math.ceil(amount * price * (1.25 - bonus));
    if (k.res.emas < cost) return fail(`Emas kurang (butuh ${cost}).`);
    k.res.emas -= cost;
    k.res[res] += amount;
    return ok(`Membeli ${amount} ${RES_META[res].name} seharga ${cost} emas.`);
  }
  if (k.res[res] < amount) return fail(`${RES_META[res].name} tidak cukup.`);
  const gain = Math.floor(amount * price * (0.75 + bonus));
  k.res[res] -= amount;
  k.res.emas += gain;
  return ok(`Menjual ${amount} ${RES_META[res].name} seharga ${gain} emas.`);
}

/* ---------- monster ---------- */
export function spawnMonster(s: GameState, k: Kingdom, rng: Rng) {
  const kinds = (Object.keys(MONSTERS) as MonsterKey[]).filter((key) => MONSTERS[key].minTurn <= s.turn);
  let roll = rng.next() * sum(kinds.map((q) => MONSTERS[q].weight));
  let kind = kinds[0];
  for (const q of kinds) {
    roll -= MONSTERS[q].weight;
    if (roll <= 0) { kind = q; break; }
  }
  const def = MONSTERS[kind];
  const diff = DIFF[s.difficulty].monster;
  const power = Math.round(def.power * rng.range(0.85, 1.2) * (1 + s.turn * 0.004) * (0.7 + 0.3 * diff));
  const m: Monster = { id: nid(s), kingdomId: k.id, kind, name: def.name, basePower: power, power, status: "bersarang", location: rng.pick(CULTURES[k.culture].places), age: 0, spawned: s.turn, diedTurn: 0 };
  s.monsters.push(m);
  if (k.isPlayer) addLog(s, k.id, "monster", `${def.name} (kekuatan ${power}) bersarang di ${m.location}.`, 1, "Kekuatan monster = dasar × acak(0,85–1,2) × (1 + 0,004×bulan) × faktor kesulitan");
  return m;
}

export function killMonster(s: GameState, k: Kingdom, m: Monster, lootMult = 1) {
  m.status = "tewas";
  m.diedTurn = s.turn;
  const def = MONSTERS[m.kind];
  for (const r of RES_KEYS) if (def.loot[r]) k.res[r] += Math.round((def.loot[r] as number) * lootMult * (m.power / m.basePower > 1 ? 1.2 : 1));
  k.monstersKilled++;
  k.prestige += m.power / 60;
  for (const q of s.quests.filter((x) => x.monsterId === m.id && (x.status === "terbuka" || x.status === "berjalan"))) {
    q.status = "gagal";
    q.result = "Monster sudah ditaklukkan lebih dulu.";
    for (const a of s.adventurers) if (q.party.includes(a.id)) { a.status = "siaga"; a.questId = null; }
  }
}

export function fightMonster(s: GameState, k: Kingdom, m: Monster, share: number, rng: Rng): ActionResult {
  if (m.status === "tewas" || m.kingdomId !== k.id) return fail("Monster tidak ditemukan.");
  const comp = scaleComp(compOf(s, k), share);
  const S = forceStrength(comp, {}, { commander: commanderOf(s, k), morale: moraleOf(s, k), fortMult: 1 }).strength;
  const out = resolveStrengths(rng.next, S, m.power);
  applyLosses(s, k, share, out.attLoss);
  if (out.attWins) {
    killMonster(s, k, m);
    const def = MONSTERS[m.kind];
    if (k.isPlayer) addLog(s, lk(s, k), "monster", `${m.name} di ${m.location} DIKALAHKAN! Pasukan kehilangan ${Math.round(out.attLoss * share * 100)}%.`, 1, `Kekuatan pasukan ${Math.round(S)} vs monster ${Math.round(m.power)} (dengan acak ±15%).`);
    return ok(`Kemenangan! ${m.name} tewas. Rampasan: ${costText(def.loot)}. Kerugian pasukan ${Math.round(out.attLoss * share * 100)}%.`);
  }
  m.power *= 1.08;
  if (k.isPlayer) addLog(s, lk(s, k), "monster", `Serangan ke ${m.name} GAGAL. Pasukan kehilangan ${Math.round(out.attLoss * share * 100)}%.`, 2, `Kekuatan pasukan ${Math.round(S)} vs monster ${Math.round(m.power)}.`);
  return ok(`Gagal! Monster terlalu kuat (${Math.round(S)} vs ${Math.round(m.power / 1.08)}). Kerugian ${Math.round(out.attLoss * share * 100)}%.`);
}

/* ---------- perang ---------- */
export function alliedAid(s: GameState, k: Kingdom, exclude: number[]) {
  let c = {};
  for (const r of s.relations) {
    if (r.status !== "aliansi" || (r.a !== k.id && r.b !== k.id)) continue;
    const ally = getKingdom(s, otherOf(r, k.id));
    if (!ally || !ally.alive || exclude.includes(ally.id)) continue;
    if (exclude.some((x) => getRel(s, ally.id, x).status === "perang" && x !== k.id)) continue;
    c = addComp(c, scaleComp(compOf(s, ally), 0.25));
  }
  return c;
}

export function declareWar(s: GameState, a: Kingdom, b: Kingdom, rng: Rng, reason: string) {
  const r = getRel(s, a.id, b.id);
  r.truce = 0;
  relEvent(r, "WAR");
  r.score = Math.min(r.score, -40);
  r.warScore = 0;
  r.warSince = s.turn;
  r.truce = 0;
  const L = a.isPlayer || b.isPlayer ? s.playerId : 0;
  addLog(s, L, "perang", `${a.name} menyatakan perang kepada ${b.name}! ${reason}`, 2);
  for (const rel of s.relations) {
    if (rel.status !== "aliansi" || (rel.a !== b.id && rel.b !== b.id)) continue;
    const ally = getKingdom(s, otherOf(rel, b.id));
    if (!ally || !ally.alive || ally.id === a.id) continue;
    const rr = getRel(s, ally.id, a.id);
    rr.score -= 20;
    if (!ally.isPlayer && rr.status !== "perang" && rr.truce <= 0 && rng.chance(0.4)) {
      rr.truce = 0; relEvent(rr, "WAR"); rr.warScore = 0; rr.warSince = s.turn;
      addLog(s, a.isPlayer || ally.isPlayer ? s.playerId : 0, "perang", `${ally.name} membela sekutunya ${b.name} dan ikut berperang melawan ${a.name}.`, 2);
    }
  }
}

export function makePeace(s: GameState, a: Kingdom, b: Kingdom, truce = 12) {
  const r = getRel(s, a.id, b.id);
  relEvent(r, "PEACE");
  r.truce = truce;
  r.warScore = 0;
  r.score = Math.max(r.score, -20);
  addLog(s, a.isPlayer || b.isPlayer ? s.playerId : 0, "perang", `${a.name} dan ${b.name} berdamai (gencatan ${truce} bulan).`, 1);
}

export function conquer(s: GameState, winner: Kingdom, loser: Kingdom) {
  loser.alive = false;
  for (const r of RES_KEYS) winner.res[r] += Math.round(loser.res[r] * 0.55);
  winner.pop += Math.round(loser.pop * 0.3);
  winner.prestige += 80;
  winner.legitimacy = clamp(winner.legitimacy + 5, 0, 100);
  for (const n of npcsOf(s, loser.id)) killNpc(s, n, "gugur ketika ibu kota jatuh");
  s.relations = s.relations.filter((r) => r.a !== loser.id && r.b !== loser.id);
  s.monsters = s.monsters.filter((m) => m.kingdomId !== loser.id);
  for (const m of s.mercs) if (m.employerId === loser.id) { m.employerId = null; m.contractLeft = 0; }
  s.decisions = s.decisions.filter((d) => d.kingdomId !== loser.id);
  addLog(s, winner.isPlayer || loser.isPlayer ? s.playerId : 0, "perang", `IBU KOTA ${loser.name.toUpperCase()} JATUH ke tangan ${winner.name}! Rampasan 55% kas dan 30% penduduk.`, 2);
  if (loser.isPlayer) {
    s.status = "kalah";
    s.endReason = `Ibu kota ${loser.name} jatuh ke tangan ${winner.name}.`;
  }
}

export function warBattle(s: GameState, att: Kingdom, def: Kingdom, rng: Rng, share: number): ActionResult {
  const r = getRel(s, att.id, def.id);
  const attComp = addComp(scaleComp(compOf(s, att), share), alliedAid(s, att, [att.id, def.id]));
  const defComp = addComp(compOf(s, def), alliedAid(s, def, [att.id, def.id]));
  const out = resolveBattle(
    rng.next,
    { comp: attComp, commander: commanderOf(s, att), morale: moraleOf(s, att), fortMult: 1 },
    { comp: defComp, commander: commanderOf(s, def), morale: moraleOf(s, def), fortMult: fortMultiplier(def, attComp) },
  );
  applyLosses(s, att, share, out.attLoss);
  applyLosses(s, def, 1, out.defLoss * 0.8);
  att.lastBattleTurn = s.turn;
  def.lastBattleTurn = s.turn;
  const sign = att.id === r.a ? 1 : -1;
  const L = att.isPlayer || def.isPlayer ? s.playerId : 0;
  const sev = att.isPlayer || def.isPlayer ? 2 : 0;
  const why = `Kekuatan penyerang ${Math.round(out.attS)} (acak → ${Math.round(out.attRoll)}) vs bertahan ${Math.round(out.defS)} (acak → ${Math.round(out.defRoll)}). Kerugian: penyerang ${Math.round(out.attLoss * share * 100)}%, bertahan ${Math.round(out.defLoss * 80)}%.`;
  let text: string;
  if (out.attWins) {
    const dmg = 15 + Math.min(out.ratio, 3) * 6 + (attComp.pengepung ?? 0) * 0.5;
    def.fortHp = Math.max(0, def.fortHp - dmg);
    const plunder = Math.round(def.res.emas * 0.06);
    def.res.emas -= plunder;
    att.res.emas += plunder;
    def.stability = clamp(def.stability - 4, 0, 100);
    def.legitimacy = clamp(def.legitimacy - 3, 0, 100);
    def.happiness = clamp(def.happiness - 4, 0, 100);
    att.prestige += 10;
    att.legitimacy = clamp(att.legitimacy + 1, 0, 100);
    att.battlesWon++;
    def.battlesLost++;
    r.warScore = clamp(r.warScore + sign * (10 + out.ratio * 4), -100, 100);
    text = `${att.name} menang atas ${def.name}! Benteng ${def.name} ${Math.round(def.fortHp)}/${fortMax(def)}, jarahan ${plunder} emas.`;
    addLog(s, L, "perang", text, sev, why);
    if (def.fortHp <= 0) conquer(s, att, def);
  } else {
    att.stability = clamp(att.stability - 1, 0, 100);
    att.legitimacy = clamp(att.legitimacy - 2, 0, 100);
    def.prestige += 6;
    att.battlesLost++;
    def.battlesWon++;
    r.warScore = clamp(r.warScore - sign * (6 + out.ratio * 3), -100, 100);
    text = `${def.name} menahan serbuan ${att.name}. Penyerang mundur dengan kerugian ${Math.round(out.attLoss * share * 100)}%.`;
    addLog(s, L, "perang", text, sev, why);
  }
  return ok(text);
}

/* ---------- efek keputusan ---------- */
export function applyEffect(s: GameState, k: Kingdom, rng: Rng, e: Effect): string {
  const sg = (n: number) => (n >= 0 ? `+${Math.round(n * 10) / 10}` : `${Math.round(n * 10) / 10}`);
  switch (e.t) {
    case "res": k.res[e.key] = Math.max(0, k.res[e.key] + e.d); return `${RES_META[e.key].name} ${sg(e.d)}`;
    case "pop": { const d = Math.round(k.pop * e.pct); k.pop = Math.max(50, k.pop + d); return `Penduduk ${sg(d)}`; }
    case "stab": k.stability = clamp(k.stability + e.d, 0, 100); return `Stabilitas ${sg(e.d)}`;
    case "happy": k.happiness = clamp(k.happiness + e.d, 0, 100); return `Bahagia ${sg(e.d)}`;
    case "legit": k.legitimacy = clamp(k.legitimacy + e.d, 0, 100); return `Legitimasi ${sg(e.d)}`;
    case "prestige": k.prestige += e.d; return `Prestise ${sg(e.d)}`;
    case "authority": k.authority = clamp(k.authority + e.d, 0, 100); return `Kekuasaan ${sg(e.d)}`;
    case "tax": k.taxRate = clamp(k.taxRate + e.d, 0.03, 0.45); return `Pajak ${sg(e.d * 100)}%`;
    case "faction": adjustFaction(k, e.key, e.d); return `${FACTIONS[e.key].name} ${sg(e.d)}`;
    case "unrest": adjustUnrest(k, e.key, e.d); return `Kerusuhan ${FACTIONS[e.key].name} ${sg(e.d)}`;
    case "army": applyLosses(s, k, 1, e.pct); return `Pasukan −${Math.round(e.pct * 100)}%`;
    case "npcAct": { const [act, arg] = e.act.split(":"); return npcAction(s, k, rng, e.id, act, arg).msg; }
    case "bond": {
      const n = getNpc(s, e.id);
      if (!n || !n.alive) return "";
      n.kasih = clamp(n.kasih + (e.kasih ?? 0), 0, 100);
      n.percaya = clamp(n.percaya + (e.percaya ?? 0), 0, 100);
      n.gentar = clamp(n.gentar + (e.gentar ?? 0), 0, 100);
      return `Hubungan dengan ${n.name} berubah`;
    }
    case "rel": { const o = getKingdom(s, e.other); if (!o?.alive) return ""; getRel(s, k.id, e.other).score += e.d; return `Hubungan ${o.name} ${sg(e.d)}`; }
    case "relStatus": { const o = getKingdom(s, e.other); if (!o?.alive) return ""; setRelStatus(getRel(s, k.id, e.other), e.status); return `Status dengan ${o.name}: ${e.status}`; }
    case "peace": { const o = getKingdom(s, e.target); if (!o?.alive) return ""; makePeace(s, k, o); return `Damai dengan ${o.name}`; }
    case "war": { const o = getKingdom(s, e.target); if (!o?.alive) return ""; declareWar(s, k, o, rng, "Karena keputusan penguasa."); return `Perang dengan ${o.name}`; }
    case "gamble": {
      const win = rng.chance(e.p);
      const msgs = (win ? e.win : e.lose).map((x) => applyEffect(s, k, rng, x)).filter(Boolean);
      return `${win ? e.winMsg : e.loseMsg} (${msgs.join(", ")})`;
    }
    case "msg": return e.text;
  }
}

export function resolveDecision(s: GameState, k: Kingdom, rng: Rng, id: number, idx: number, auto = false): ActionResult {
  const d = s.decisions.find((x) => x.id === id && x.kingdomId === k.id);
  if (!d) return fail("Keputusan tidak ditemukan.");
  const o = d.options[idx];
  if (!o) return fail("Opsi tidak valid.");
  const need: Partial<Resources> = {};
  for (const e of o.effects) if (e.t === "res" && e.d < 0) need[e.key] = (need[e.key] ?? 0) - e.d;
  if (!canAfford(k, need)) return fail(`Sumber daya tidak cukup (${costText(need)}).`);
  s.decisions = s.decisions.filter((x) => x.id !== id);
  const msgs = o.effects.map((e) => applyEffect(s, k, rng, e)).filter(Boolean);
  addLog(s, k.id, "peristiwa", `${d.title} → ${auto ? "(dibiarkan) " : ""}${o.label}`, 0, msgs.join(" · "));
  return ok(`${o.label}${msgs.length ? " — " + msgs.join(", ") : ""}`);
}

export { npcsOf, popCap, classTotals, aliveKingdoms };
