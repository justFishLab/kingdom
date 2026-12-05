import { ADV_CLASSES, BUILDINGS, OFFICES, RES_META, UNITS } from "./data";
import {
  acceptProb, clamp, getKingdom, getNpc, getPlayer, getRel, guildCap, headcount, officeHolder, partyPower, questRequired, successProb,
  FACTION_KEYS, UNIT_KEYS, BUILDING_KEYS,
} from "./calc";
import { advanceTurn, newAdventurer } from "./engine";
import { METRICS, OPS } from "./metrics";
import { buildScope, checkFormula } from "./formula";
import { performInteraction, proposeForeignConsort, setSuccessionLaw } from "./family";
import { downgradeDept, fireServant, giftServant, upgradeDept } from "./household";
import { dismissAgent, dispatchAgent, readReport, recruitAgent } from "./intel";
import { FOUNDED_COST, RECRUIT_COST, appointLeader, foundGuild, guildsOf, memberCap, memberCount, recruitIntoGuild, setGuildFocus, sponsorCost, upgradeCost, upgradeGuild } from "./guilds";
import { relEvent } from "./machines";
import {
  adjustFaction, declareWar, disbandUnits, fail, fightMonster, giftFaction, hireMerc, makePeace, marketTrade, npcAction, ok,
  recruitUnits, releaseMerc, renewMerc, resolveDecision, setTax, startBuild, suppressFaction, togglePolicy, warBattle,
} from "./ops";
import type { ActionResult, AutoRule, Cond, DeptKey, GameState, MissionKind, RuleAction } from "./types";
import { addLog, makeRng, nid } from "./util";

export type Action = { type: string } & Record<string, unknown>;
const num = (v: unknown, d = 0) => {
  const parsed = typeof v === "number" ? v : Number(v);
  return Number.isFinite(parsed) ? parsed : d;
};
const str = (v: unknown) => (typeof v === "string" ? v : "");

export function applyAction(s: GameState, a: Action): ActionResult {
  if (s.status !== "berjalan") return fail("Permainan sudah berakhir. Mulai game baru dari halaman utama.");
  const rng = makeRng(s);
  const k = getPlayer(s);
  switch (a.type) {
    case "endTurn": {
      const n = clamp(Math.floor(num(a.n, 1)), 1, 12);
      let done = 0;
      let note = "";
      for (let i = 0; i < n; i++) {
        const before = s.decisions.filter((d) => d.kingdomId === k.id).length;
        advanceTurn(s);
        done++;
        if (s.status !== "berjalan") break;
        if (s.decisions.filter((d) => d.kingdomId === k.id).length > before) { note = " Berhenti: ada keputusan menunggu."; break; }
        if (s.log.some((l) => l.turn === s.turn && l.sev === 2 && l.kingdomId === k.id)) { note = " Berhenti: ada kejadian penting."; break; }
      }
      return ok(`${done} bulan berlalu.${note}`);
    }
    case "setTax": return setTax(k, num(a.pct));
    case "policy": return togglePolicy(s, k, str(a.key) as keyof typeof k.policies);
    case "build": return startBuild(s, k, str(a.key) as (typeof BUILDING_KEYS)[number]);
    case "recruit": return recruitUnits(s, k, str(a.unit) as (typeof UNIT_KEYS)[number], num(a.n));
    case "disband": return disbandUnits(k, str(a.unit) as (typeof UNIT_KEYS)[number], num(a.n));
    case "hireMerc": return hireMerc(s, k, num(a.id));
    case "releaseMerc": return releaseMerc(s, k, num(a.id));
    case "renewMerc": {
      const m = s.mercs.find((x) => x.id === num(a.id) && x.employerId === k.id);
      return m ? renewMerc(k, m) : fail("Kompi tidak ditemukan.");
    }
    case "attackMonster": {
      const m = s.monsters.find((x) => x.id === num(a.id));
      if (!m) return fail("Monster tidak ditemukan.");
      if (headcount(s, k) < 1) return fail("Anda tidak punya pasukan.");
      return fightMonster(s, k, m, clamp(num(a.pct, 50) / 100, 0.1, 1), rng);
    }
    case "attackKingdom": {
      const t = getKingdom(s, num(a.target));
      if (!t?.alive) return fail("Kerajaan tidak ditemukan.");
      if (getRel(s, k.id, t.id).status !== "perang") return fail("Anda tidak sedang berperang dengan kerajaan ini.");
      if (k.lastAttackTurn === s.turn) return fail("Pasukan masih beristirahat; hanya satu serangan per bulan.");
      if (headcount(s, k) < 1) return fail("Anda tidak punya pasukan.");
      k.lastAttackTurn = s.turn;
      return warBattle(s, k, t, rng, clamp(num(a.pct, 70) / 100, 0.1, 1));
    }
    case "decide": return resolveDecision(s, k, rng, num(a.id), num(a.opt));
    case "npc": return npcAction(s, k, rng, num(a.id), str(a.act), str(a.arg));
    case "giftFaction": return giftFaction(s, k, str(a.key) as (typeof FACTION_KEYS)[number]);
    case "suppressFaction": return suppressFaction(s, k, str(a.key) as (typeof FACTION_KEYS)[number]);
    case "centralize": {
      if (k.res.emas < 150) return fail("Emas kurang (150).");
      k.res.emas -= 150;
      k.authority = clamp(k.authority + 8, 0, 100);
      adjustFaction(k, "bangsawan", -8);
      return ok("Hak prerogatif raja diperluas: kekuasaan +8, bangsawan −8.");
    }
    case "decentralize": {
      k.authority = clamp(k.authority - 8, 0, 100);
      adjustFaction(k, "bangsawan", 8);
      k.stability = clamp(k.stability + 2, 0, 100);
      return ok("Kekuasaan dibagi pada para bangsawan: kekuasaan −8, bangsawan +8, stabilitas +2.");
    }
    case "trade": return a.mode === "jual" || a.mode === "beli"
      ? marketTrade(k, str(a.res) as keyof typeof RES_META, num(a.amount), a.mode)
      : fail("Jenis perdagangan tidak valid.");
    case "questAccept": {
      const q = s.quests.find((x) => x.id === num(a.id) && x.kingdomId === k.id);
      if (!q || q.status !== "terbuka") return fail("Misi tidak tersedia.");
      const ids = Array.isArray(a.party) ? (a.party as unknown[]).map((x) => num(x)) : [];
      const party = s.adventurers.filter((x) => ids.includes(x.id) && x.kingdomId === k.id && x.status === "siaga");
      if (party.length < 1 || party.length !== ids.length) return fail("Pilih petualang yang siaga.");
      if (party.length > 5) return fail("Maksimal 5 petualang per misi.");
      q.party = party.map((x) => x.id);
      q.status = "berjalan";
      q.left = q.duration;
      for (const p of party) { p.status = "misi"; p.questId = q.id; }
      const pr = successProb(partyPower(party), questRequired(q, s.monsters));
      return ok(`Misi "${q.title}" dimulai (${q.duration} bulan). Peluang sukses ${Math.round(pr * 100)}%.`);
    }
    case "recruitAdv": {
      const pets = guildsOf(s, k.id).filter((g) => g.kind === "petualang");
      const g = a.guildId ? guildsOf(s, k.id).find((x) => x.id === a.guildId) ?? pets[0] : pets[0];
      if (!g) return fail("Belum ada guild petualang. Dirikan di halaman Guild.");
      const cap = memberCap(g);
      if (memberCount(s, g) >= cap) return fail(`Anggota ${g.name} penuh (${cap}). Naikkan level guild.`);
      if (k.res.emas < 80) return fail("Emas kurang (80).");
      k.res.emas -= 80;
      const adv = newAdventurer(s, rng, k.id, 1, g.id);
      g.members.push(adv.id);
      return ok(`${adv.name} bergabung dengan ${g.name} (${g.members.length}/${cap}).`);
    }
    case "dismissAdv": {
      const x = s.adventurers.find((q) => q.id === num(a.id) && q.kingdomId === k.id);
      if (!x || x.status === "misi") return fail("Tidak dapat dilepas sekarang.");
      s.adventurers = s.adventurers.filter((q) => q.id !== x.id);
      return ok(`${x.name} meninggalkan guild.`);
    }
    case "dipGift": {
      const t = getKingdom(s, num(a.target));
      if (!t?.alive || t.isPlayer) return fail("Kerajaan tidak valid.");
      if (k.res.emas < 100) return fail("Emas kurang (100).");
      k.res.emas -= 100;
      getRel(s, k.id, t.id).score += 8;
      return ok(`Hadiah 100 emas dikirim ke ${t.name}. Hubungan +8.`);
    }
    case "dipTrade":
    case "dipAlliance": {
      const t = getKingdom(s, num(a.target));
      if (!t?.alive || t.isPlayer) return fail("Kerajaan tidak valid.");
      const r = getRel(s, k.id, t.id);
      if (r.status === "perang") return fail("Tidak bisa saat perang.");
      const kind = a.type === "dipTrade" ? "dagang" : "aliansi";
      if (r.status === kind) return fail("Status sudah demikian.");
      const p = acceptProb(s, t, kind);
      if (p <= 0) return fail(kind === "dagang" ? "Hubungan terlalu dingin (butuh ≥ 5)." : "Hubungan belum cukup erat (butuh ≥ 40).");
      if (rng.chance(p)) {
        relEvent(r, kind === "dagang" ? "TRADE" : "ALLY");
        r.score += kind === "dagang" ? 8 : 15;
        if (kind === "dagang") adjustFaction(k, "saudagar", 4); else k.prestige += 5;
        addLog(s, k.id, "diplomasi", `${kind === "dagang" ? "Perjanjian dagang" : "Aliansi"} dengan ${t.name} disepakati.`, 1, `Peluang diterima ${Math.round(p * 100)}%`);
        return ok(`${t.name} menerima! (${Math.round(p * 100)}%)`);
      }
      r.score -= 2;
      return ok(`${t.name} menolak (peluang hanya ${Math.round(p * 100)}%).`);
    }
    case "dipBreak": {
      const t = getKingdom(s, num(a.target));
      if (!t?.alive) return fail("Kerajaan tidak valid.");
      const r = getRel(s, k.id, t.id);
      if (r.status !== "dagang" && r.status !== "aliansi") return fail("Tidak ada perjanjian untuk dibatalkan.");
      relEvent(r, "BREAK");
      r.score -= 10;
      return ok(`Perjanjian dengan ${t.name} dibatalkan (hubungan −10).`);
    }
    case "dipWar": {
      const t = getKingdom(s, num(a.target));
      if (!t?.alive || t.isPlayer) return fail("Kerajaan tidak valid.");
      const r = getRel(s, k.id, t.id);
      if (r.status === "perang") return fail("Sudah berperang.");
      if (r.truce > 0) return fail(`Gencatan senjata masih berlaku ${r.truce} bulan.`);
      const noCause = r.score > 0;
      if (noCause) { k.legitimacy = clamp(k.legitimacy - 3, 0, 100); adjustFaction(k, "saudagar", -3); }
      declareWar(s, k, t, rng, noCause ? "Tanpa casus belli — legitimasi −3." : "Dengan alasan sengketa lama.");
      return ok(`Perang dengan ${t.name} dimulai.${noCause ? " Tanpa alasan sah: legitimasi −3, saudagar −3." : ""}`);
    }
    case "dipPeace": {
      const t = getKingdom(s, num(a.target));
      if (!t?.alive) return fail("Kerajaan tidak valid.");
      const r = getRel(s, k.id, t.id);
      if (r.status !== "perang") return fail("Tidak sedang berperang.");
      const p = acceptProb(s, t, "damai");
      if (rng.chance(p)) {
        const ws = t.id === r.a ? r.warScore : -r.warScore;
        let extra = "";
        if (ws < -25) { const rep = Math.round(t.res.emas * 0.15); t.res.emas -= rep; k.res.emas += rep; extra = ` Ganti rugi perang ${rep} emas.`; }
        makePeace(s, k, t);
        return ok(`${t.name} menerima damai.${extra}`);
      }
      r.score -= 2;
      return ok(`${t.name} menolak damai (peluang ${Math.round(p * 100)}%).`);
    }
    case "dipMarry": {
      const t = getKingdom(s, num(a.target));
      const n = getNpc(s, num(a.npc));
      if (!t?.alive || t.isPlayer || !n || n.kingdomId !== k.id) return fail("Data tidak valid.");
      if (n.status !== "aktif" || n.age < 18 || n.id === k.rulerId || n.id === k.heirId || n.office) return fail("NPC ini tidak dapat dinikahkan (pewaris, pejabat, atau belum dewasa).");
      if (!(["anak", "saudara", "sepupu", "keluarga"] as string[]).includes(n.kin)) return fail("Hanya kerabat kerajaan yang dapat dinikahkan.");
      const r = getRel(s, k.id, t.id);
      if (r.status === "perang") return fail("Tidak saat perang.");
      if (k.res.emas < 150) return fail("Emas kurang (mas kawin 150).");
      const p = acceptProb(s, t, "nikah");
      if (p <= 0) return fail("Hubungan terlalu dingin untuk pernikahan.");
      if (!rng.chance(p)) return ok(`${t.name} menolak lamaran (peluang ${Math.round(p * 100)}%).`);
      k.res.emas -= 150;
      n.status = "diasingkan";
      n.note = `Menikah ke ${t.name}`;
      n.office = null;
      r.bonds += 1;
      r.score += 25;
      addLog(s, k.id, "diplomasi", `${n.name} dinikahkan dengan keluarga kerajaan ${t.name}. Hubungan +25, ikatan darah terjalin.`, 1);
      return ok(`${n.name} menikah ke ${t.name}. Hubungan +25.`);
    }
    case "dipSpy": {
      const t = getKingdom(s, num(a.target));
      if (!t?.alive || t.isPlayer) return fail("Kerajaan tidak valid.");
      if (k.res.emas < 80) return fail("Emas kurang (80).");
      k.res.emas -= 80;
      const intel = officeHolder(s, k, "intel");
      const p = clamp(0.5 + (intel ? intel.intrigue / 200 : 0) + k.buildings.intel * 0.05, 0.1, 0.95);
      if (rng.chance(p)) { s.intel[String(t.id)] = s.turn + 6; return ok(`Mata-mata berhasil menyusup ke ${t.name}: data akurat selama 6 bulan (peluang ${Math.round(p * 100)}%).`); }
      getRel(s, k.id, t.id).score -= 15;
      return ok(`Mata-mata tertangkap di ${t.name}! Hubungan −15 (peluang sukses ${Math.round(p * 100)}%).`);
    }
    case "dipSabotage": {
      const t = getKingdom(s, num(a.target));
      if (!t?.alive || t.isPlayer) return fail("Kerajaan tidak valid.");
      if (k.res.emas < 150) return fail("Emas kurang (150).");
      k.res.emas -= 150;
      const intel = officeHolder(s, k, "intel");
      const p = clamp(0.4 + (intel ? intel.intrigue / 300 : 0) + k.buildings.intel * 0.05, 0.1, 0.9);
      if (rng.chance(p)) {
        t.res.pangan = Math.round(t.res.pangan * 0.85);
        t.fortHp = Math.round(t.fortHp * 0.85);
        t.stability = clamp(t.stability - 3, 0, 100);
        return ok(`Sabotase berhasil di ${t.name}: pangan −15%, benteng −15%, stabilitas −3.`);
      }
      getRel(s, k.id, t.id).score -= 30;
      return ok(`Sabotase terbongkar! ${t.name} murka (hubungan −30). Peluang sukses tadi ${Math.round(p * 100)}%.`);
    }
    case "recruitAgent": return recruitAgent(s, k, rng);
    case "dispatch": return dispatchAgent(s, k, rng, num(a.agent), str(a.kind) as MissionKind, num(a.target));
    case "readReport": return readReport(s, k, rng, num(a.id));
    case "dismissAgent": return dismissAgent(s, k, num(a.id));
    case "deptUp": return upgradeDept(s, k, rng, str(a.dept) as DeptKey);
    case "deptDown": return downgradeDept(s, k, rng, str(a.dept) as DeptKey);
    case "servantGift": return giftServant(s, k, num(a.id));
    case "servantFire": return fireServant(s, k, rng, num(a.id));
    case "guildFound": return foundGuild(s, k, rng, str(a.kind) === "pedagang" ? "pedagang" : "petualang");
    case "guildUpgrade": {
      const g = s.guilds.find((x) => x.id === num(a.id) && x.kingdomId === k.id);
      return g ? upgradeGuild(s, k, g) : fail("Guild tidak ditemukan.");
    }
    case "guildRecruit": {
      const g = s.guilds.find((x) => x.id === num(a.id) && x.kingdomId === k.id);
      return g ? recruitIntoGuild(s, k, rng, g) : fail("Guild tidak ditemukan.");
    }
    case "guildAppoint": {
      const g = s.guilds.find((x) => x.id === num(a.id) && x.kingdomId === k.id);
      return g ? appointLeader(s, k, g, num(a.npc)) : fail("Guild tidak ditemukan.");
    }
    case "guildFocus": {
      const g = s.guilds.find((x) => x.id === num(a.id) && x.kingdomId === k.id);
      return g ? setGuildFocus(s, g, str(a.focus)) : fail("Guild tidak ditemukan.");
    }
    case "guildSponsor": {
      const g = s.guilds.find((x) => x.id === num(a.id) && x.kingdomId === k.id);
      if (!g) return fail("Guild tidak ditemukan.");
      const qs = s.quests.filter((q) => q.guildId === g.id && q.status === "berjalan");
      if (!qs.length) return fail("Tidak ada misi berjalan untuk dipercepat.");
      if (k.res.emas < sponsorCost) return fail(`Emas kurang (${sponsorCost}).`);
      k.res.emas -= sponsorCost;
      for (const q of qs) q.left = Math.max(1, q.left - 1);
      addLog(s, k.id, "guild", `Sponsor ${g.name}: semua misi dipercepat 1 bulan (biaya ${sponsorCost} emas).`, 0);
      return ok(`Misi ${g.name} dipercepat 1 bulan.`);
    }
    case "interact": return performInteraction(s, k, rng, num(a.id), str(a.key), str(a.arg));
    case "setLaw": return setSuccessionLaw(s, k, str(a.law));
    case "dipConsort": return proposeForeignConsort(s, k, rng, num(a.target));
    case "ruleAdd": {
      if (k.rules.length >= 20) return fail("Maksimal 20 aturan.");
      const condsIn = Array.isArray(a.conds) ? a.conds : [];
      if (condsIn.some((c) => !c || typeof c !== "object" || Array.isArray(c))) return fail("Kondisi tidak valid.");
      const conds: Cond[] = condsIn.slice(0, 2).map((c) => ({ metric: str(c.metric), op: str(c.op) as Cond["op"], value: num(c.value), expr: str(c.expr).slice(0, 160) }));
      if (!conds.length || conds.some((c) => (c.metric === "rumus" ? !c.expr : !Object.hasOwn(METRICS, c.metric) || !OPS.includes(c.op)))) return fail("Kondisi tidak valid.");
      for (const c of conds) {
        if (c.metric !== "rumus") { delete c.expr; continue; }
        const chk = checkFormula(c.expr as string, buildScope(s, k));
        if (!chk.ok) return fail(`Rumus tidak valid: ${chk.error}`);
      }
      const act = a.action as RuleAction | undefined;
      if (!act || !["pajak", "latih", "bangun", "beli", "jual", "hadiah", "kebijakan", "peringatan"].includes(act.type)) return fail("Aksi tidak valid.");
      const rule: AutoRule = {
        id: nid(s), name: str(a.name).slice(0, 40) || "Aturan baru", enabled: true, logic: a.logic === "atau" ? "atau" : "dan", conds,
        action: { type: act.type, arg: str(act.arg).slice(0, 60), amount: num(act.amount) }, cooldown: clamp(Math.floor(num(a.cooldown, 3)), 0, 24), lastFired: -999, fired: 0,
      };
      k.rules.push(rule);
      return ok(`Aturan "${rule.name}" dipasang.`);
    }
    case "ruleToggle": {
      const r = k.rules.find((x) => x.id === num(a.id));
      if (!r) return fail("Aturan tidak ditemukan.");
      r.enabled = !r.enabled;
      return ok(`Aturan "${r.name}" ${r.enabled ? "diaktifkan" : "dinonaktifkan"}.`);
    }
    case "ruleDelete": {
      k.rules = k.rules.filter((x) => x.id !== num(a.id));
      return ok("Aturan dihapus.");
    }
  }
  void BUILDINGS; void OFFICES; void UNITS;
  return fail("Aksi tidak dikenal.");
}
