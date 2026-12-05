import { ADV_CLASSES, BUILDINGS, FACTIONS, MONSTERS, QUEST_TEMPLATES, RES_META } from "./data";
import {
  DIFF, PRESTIGE_GOAL, RES_KEYS, UNIT_KEYS, BUILDING_KEYS, activeMonsters, advPower, aliveKingdoms, authorityTarget, clamp, economy, fortMax,
  fortMultiplier, getKingdom, getNpc, getPlayer, getRel, guildCap, happinessTarget, legitimacyTarget, mercsOf, militaryPower,
  officeHolder, otherOf, partyPower, popGrowth, questRequired, regularCount, resolveStrengths, seasonOf, stabilityTarget, successProb,
  sum, forceStrength, scaleComp, compOf, commanderOf, moraleOf, warsOf,
} from "./calc";
import {
  adjustFaction, applyLosses, ascend, ensureHeir, gainRes, generateMerc, handleRulerDeath, killMonster, killNpc, makeNpc,
  resolveDecision, spawnMonster,
} from "./ops";
import { aiTick, warTick } from "./ai";
import { demandDecision, eventTick, plotDecision } from "./events";
import { runAutoRules } from "./rules";
import type { Adventurer, AdvClass, FactionKey, GameState, Kingdom, Npc, Quest, QuestKind, Resources } from "./types";
import { addLog, makeRng, nid, type Rng } from "./util";
import { FACTION_KEYS, consortsOf, plotStartChance } from "./calc";
import { adventurerName, epithetFor } from "./names";
import { growChild, isCandidateFor, tieKind } from "./interactions";
import { STAGE_DETECT, plotStage } from "./machines";
import { socialTick, startPlot } from "./social";
import { deptPower } from "./calc";
import { householdTick } from "./household";
import { autoAssignQuest, ensureStarterGuild, guildsOf, leaderBonus, memberCap, memberCount, tickMerchantGuild } from "./guilds";
import { intelTick } from "./intel";

const L = (k: Kingdom) => (k.isPlayer ? k.id : 0);

/* ================= ekonomi ================= */
function econTick(s: GameState, k: Kingdom) {
  const e = economy(s, k);
  k.res.emas += e.goldNet;
  k.res.pangan += e.foodNet;
  k.res.kayu += e.kayu;
  k.res.batu += e.batu;
  k.res.besi += e.besi;
  k.res.mana += e.mana;
  if (k.res.emas < 0) {
    k.res.emas = 0;
    k.debtTurns++;
    for (const u of UNIT_KEYS) k.units[u] = Math.floor(k.units[u] * 0.92);
    adjustFaction(k, "militer", -5);
    if (k.isPlayer) addLog(s, k.id, "ekonomi", "Kas kosong! Gaji tertunggak, 8% pasukan membelot.", 2, `JIKA emas < 0 MAKA pasukan −8%, militer −5, target stabilitas −8. Arus bulan ini ${Math.round(e.goldNet)}.`);
  } else k.debtTurns = 0;
  if (k.res.pangan < 0) {
    k.res.pangan = 0;
    k.famineTurns++;
    const loss = Math.round(k.pop * 0.04);
    k.pop = Math.max(50, k.pop - loss);
    k.happiness = clamp(k.happiness - 8, 0, 100);
    k.legitimacy = clamp(k.legitimacy - 2, 0, 100);
    adjustFaction(k, "rakyat", -5);
    if (k.isPlayer) addLog(s, k.id, "ekonomi", `KELAPARAN! ${loss} jiwa meninggal.`, 2, `JIKA pangan < 0 MAKA populasi −4%, bahagia −8, legitimasi −2, rakyat −5. Arus pangan ${Math.round(e.foodNet)}/bulan.`);
  } else {
    k.famineTurns = 0;
    k.pop = Math.max(50, Math.round(k.pop + popGrowth(k)));
  }
}

function buildTick(s: GameState, k: Kingdom) {
  for (const q of k.queue) q.left -= 1;
  const done = k.queue.filter((q) => q.left <= 0);
  k.queue = k.queue.filter((q) => q.left > 0);
  for (const q of done) {
    k.buildings[q.key]++;
    if (q.key === "tembok") k.fortHp += 80;
    if (k.isPlayer) addLog(s, k.id, "bangun", `${BUILDINGS[q.key].name} selesai dibangun (kini level ${k.buildings[q.key]}).`, 1);
  }
}

/* ================= tentara bayaran ================= */
function mercTick(s: GameState, k: Kingdom, rng: Rng) {
  for (const m of mercsOf(s, k.id)) {
    m.contractLeft -= 1;
    if (k.debtTurns > 0) { m.unpaid++; m.loyalty = clamp(m.loyalty - 12 * m.unpaid, 0, 100); }
    else { m.unpaid = 0; m.loyalty = clamp(m.loyalty + 1.5, 0, 100); }
    if (m.loyalty < 15 && k.debtTurns > 0) {
      k.res.emas = Math.max(0, k.res.emas - 80);
      m.employerId = null; m.contractLeft = 0; m.listedTurn = s.turn;
      if (k.isPlayer) addLog(s, k.id, "militer", `${m.name} memberontak karena gaji tak dibayar, menjarah 80 emas lalu pergi!`, 2, "JIKA loyalitas bayaran < 15 DAN kas kosong MAKA mereka membelot dan menjarah.");
      continue;
    }
    const wars = warsOf(s, k.id);
    if (wars.length && m.contractLeft > 0) {
      const enemies = wars.map((r) => getKingdom(s, otherOf(r, k.id))!).filter((e) => e?.alive).sort((a, b) => b.res.emas - a.res.emas);
      const enemy = enemies[0];
      if (enemy && enemy.res.emas > m.hireCost) {
        const p = (m.greed / 100) * (1 - m.loyalty / 100) * 0.25;
        if (rng.chance(p)) {
          m.employerId = enemy.id; m.contractLeft = 8; m.unpaid = 0;
          if (k.isPlayer || enemy.isPlayer) addLog(s, s.playerId, "militer", `${m.name} membelot ke ${enemy.name} yang menawarkan bayaran lebih tinggi!`, 2, `Peluang membelot = keserakahan(${m.greed})% × (1 − loyalitas ${Math.round(m.loyalty)}%) × 0,25 = ${(p * 100).toFixed(1)}%`);
          continue;
        }
      }
    }
    if (m.contractLeft === 2 && k.isPlayer) addLog(s, k.id, "militer", `Kontrak ${m.name} tinggal 2 bulan. Perpanjang di halaman Tentara Bayaran.`, 1);
    if (m.contractLeft <= 0) {
      m.employerId = null; m.listedTurn = s.turn;
      if (k.isPlayer) addLog(s, k.id, "militer", `Kontrak ${m.name} berakhir. Mereka kembali ke bursa.`, 1);
    }
  }
}

/* ================= faksi ================= */
function factionCrisis(s: GameState, k: Kingdom, key: FactionKey, rng: Rng) {
  const name = FACTIONS[key].name;
  const lg = (t: string) => addLog(s, L(k), "faksi", t, 2);
  switch (key) {
    case "bangsawan": {
      k.stability = clamp(k.stability - 10, 0, 100); k.legitimacy = clamp(k.legitimacy - 5, 0, 100);
      applyLosses(s, k, 1, 0.08);
      const cand = s.npcs.filter((n) => n.kingdomId === k.id && n.alive && n.status === "aktif" && n.faction === "bangsawan" && n.age >= 16 && n.id !== k.rulerId && !n.plot).sort((a, b) => b.ambition - a.ambition)[0];
      if (cand) startPlot(s, k, cand, "kudeta", 40);
      lg(`PEMBERONTAKAN BANGSAWAN di ${k.name}! Pasukan −8%, stabilitas −10.${cand ? ` ${cand.name} memimpin mereka.` : ""}`);
      break;
    }
    case "militer": {
      k.stability = clamp(k.stability - 6, 0, 100);
      const cand = s.npcs.filter((n) => n.kingdomId === k.id && n.alive && n.status === "aktif" && n.age >= 16 && n.id !== k.rulerId && !n.plot).sort((a, b) => (b.martial + (b.office === "panglima" ? 30 : 0)) - (a.martial + (a.office === "panglima" ? 30 : 0)))[0];
      if (cand) startPlot(s, k, cand, "kudeta", 55);
      lg(`Para jenderal ${k.name} mengancam kudeta!${cand ? ` ${cand.name} memimpin gerakan.` : ""}`);
      break;
    }
    case "gereja":
      k.legitimacy = clamp(k.legitimacy - 10, 0, 100); k.happiness = clamp(k.happiness - 8, 0, 100);
      lg(`Gereja mengucilkan penguasa ${k.name}! Legitimasi −10, bahagia −8.`);
      break;
    case "saudagar":
      k.embargoUntil = s.turn + 6; k.res.emas = Math.round(k.res.emas * 0.85);
      lg(`Para saudagar ${k.name} melakukan embargo! Kas −15%, pajak −15% selama 6 bulan.`);
      break;
    case "rakyat":
      k.pop = Math.round(k.pop * 0.94); k.stability = clamp(k.stability - 12, 0, 100); k.happiness = clamp(k.happiness - 5, 0, 100);
      lg(`PEMBERONTAKAN RAKYAT di ${k.name}! Penduduk −6%, stabilitas −12.`);
      break;
    case "penyihir":
      k.res.mana = Math.round(k.res.mana * 0.5); spawnMonster(s, k, rng);
      lg(`Eksperimen terlarang ${name} lepas kendali di ${k.name}: mana −50% dan makhluk liar muncul!`);
      break;
  }
}

function factionTick(s: GameState, k: Kingdom, rng: Rng) {
  const e = economy(s, k);
  const f = (key: FactionKey) => k.factions.find((x) => x.key === key)!;
  const raiders = activeMonsters(s, k.id).filter((m) => m.status === "mengamuk").length;
  const wars = warsOf(s, k.id).length;
  const nobleOffice = s.npcs.filter((n) => n.kingdomId === k.id && n.alive && n.office && n.faction === "bangsawan").length;
  const mil = regularCount(k);
  const tgt: Record<FactionKey, number> = {
    bangsawan: 22,
    militer: 12 + Math.min(25, mil / 10) + (officeHolder(s, k, "panglima") ? 3 : 0),
    gereja: 10 + k.buildings.kuil * 4,
    saudagar: 10 + k.buildings.pasar * 4 + Math.min(10, k.res.emas / 200),
    rakyat: 28,
    penyihir: 6 + k.buildings.menara * 5,
  };
  const tot = sum(Object.values(tgt));
  for (const fa of k.factions) fa.influence += ((tgt[fa.key] / tot) * 100 - fa.influence) * 0.2;
  const armyShare = e.goldExpense > 0 ? (e.upkeepUnits + e.upkeepMercs) / e.goldExpense : 0;
  const rules: Record<FactionKey, [boolean, number, string][]> = {
    bangsawan: [
      [k.authority > 70, -1.5, "JIKA kekuasaan raja > 70 MAKA mereka merasa terancam"],
      [k.taxRate > 0.25, -1.5, "JIKA pajak > 25% MAKA tanah bangsawan tertekan"],
      [k.policies.daruratMiliter, -2, "JIKA darurat militer MAKA hak istimewa dibekukan"],
      [nobleOffice >= 2, 1.2, "JIKA ≥ 2 bangsawan memegang jabatan MAKA mereka puas"],
      [k.authority < 45, 0.8, "JIKA kekuasaan raja < 45 MAKA bangsawan leluasa"],
    ],
    militer: [
      [k.debtTurns > 0, -4, "JIKA gaji tertunggak MAKA prajurit marah"],
      [armyShare > 0.3, 1, "JIKA anggaran pasukan > 30% belanja MAKA mereka senang"],
      [!!officeHolder(s, k, "panglima"), 1, "JIKA panglima ditunjuk MAKA pasukan merasa dipimpin"],
      [!officeHolder(s, k, "panglima"), -1, "JIKA panglima kosong MAKA pasukan gelisah"],
      [k.policies.wajibMiliter, 0.5, "JIKA wajib militer MAKA militer bangga"],
      [wars > 0, 0.4, "JIKA sedang perang MAKA militer mendapat peran"],
    ],
    gereja: [
      [k.buildings.kuil >= k.pop / 700, 1, "JIKA kuil ≥ pop/700 MAKA ibadah terlayani"],
      [k.buildings.kuil < k.pop / 700, -1, "JIKA kuil < pop/700 MAKA umat terlantar"],
      [f("penyihir").influence > 15, -1, "JIKA pengaruh penyihir > 15 MAKA gereja cemas"],
      [!!officeHolder(s, k, "imam"), 0.8, "JIKA Imam Agung ditunjuk MAKA gereja dihormati"],
      [k.policies.daruratMiliter, -1, "JIKA darurat militer MAKA gereja protes"],
    ],
    saudagar: [
      [k.taxRate > 0.2, -2, "JIKA pajak > 20% MAKA keuntungan dagang tergerus"],
      [k.taxRate < 0.12, 1, "JIKA pajak < 12% MAKA usaha berkembang"],
      [e.tradePartners > 0, Math.min(2.4, e.tradePartners * 0.8), "JIKA ada mitra dagang MAKA saudagar untung"],
      [wars > 0, -1.2 * wars, "JIKA perang MAKA jalur dagang terganggu"],
      [k.buildings.pasar >= 2, 0.8, "JIKA pasar ≥ 2 MAKA tempat berniaga memadai"],
      [k.policies.perdaganganBebas, 1.5, "JIKA perdagangan bebas MAKA saudagar senang"],
    ],
    rakyat: [
      [true, (k.happiness - f("rakyat").loyalty) * 0.2, "Rakyat mengikuti tingkat kebahagiaan"],
      [k.famineTurns > 0, -5, "JIKA kelaparan MAKA rakyat murka"],
      [k.policies.wajibMiliter, -1.5, "JIKA wajib militer MAKA anak-anak desa diambil"],
      [k.policies.daruratMiliter, -1.5, "JIKA darurat militer MAKA rakyat tertekan"],
      [raiders > 0, -raiders, "JIKA monster mengamuk MAKA rakyat takut"],
    ],
    penyihir: [
      [k.buildings.menara >= 1, 1, "JIKA menara sihir ada MAKA para penyihir punya rumah"],
      [k.buildings.menara < 1, -1, "JIKA tanpa menara sihir MAKA mereka terabaikan"],
      [k.res.mana > 30, 0.5, "JIKA mana > 30 MAKA riset berjalan"],
      [f("gereja").influence > 20, -0.8, "JIKA pengaruh gereja > 20 MAKA mereka tertekan"],
    ],
  };
  const cons = consortsOf(s, k);
  const selirN = cons.filter((c) => c.consort === "selir").length;
  for (const fk of FACTION_KEYS) {
    let ce = 0;
    for (const c of cons) if (c.faction === fk) ce += c.kasih >= 50 ? 0.4 : c.kasih < 25 ? -0.5 : 0;
    if (ce !== 0) rules[fk].push([true, ce, "Hubungan Anda dengan permaisuri atau selir dari faksi ini"]);
  }
  rules.gereja.push([selirN >= 2, -0.8 * (selirN - 1), "JIKA selir 2 orang atau lebih MAKA gereja menegur kehidupan istana"]);
  rules.gereja.push([k.succession === "sulung", 0.5, "Hukum suksesi sulung sesuai ajaran"]);
  rules.bangsawan.push([k.succession === "pilihan", 0.6, "Hukum suksesi pilihan memberi suara pada bangsawan"]);
  rules.militer.push([k.succession === "terkuat", 0.6, "Hukum suksesi terkuat menghargai prajurit"]);
  for (const fa of k.factions) {
    const applied = rules[fa.key].filter((r) => r[0]);
    const drift = (55 - fa.loyalty) * 0.05;
    const delta = sum(applied.map((r) => r[1])) + drift;
    fa.loyalty = clamp(fa.loyalty + delta, 0, 100);
    fa.reasons = [...applied.map((r) => `${r[1] >= 0 ? "+" : ""}${r[1].toFixed(1)}  ${r[2]}`), `${drift >= 0 ? "+" : ""}${drift.toFixed(1)}  Tarikan alami menuju 55`];
    if (fa.loyalty < 30) fa.unrest = clamp(fa.unrest + (30 - fa.loyalty) * 0.2, 0, 100);
    else fa.unrest = Math.max(0, fa.unrest - 2.5);
    fa.demandCd = Math.max(0, fa.demandCd - 1);
    if (k.isPlayer && fa.loyalty < 40 && fa.demandCd === 0 && !s.decisions.some((d) => d.kingdomId === k.id && d.kind === "tuntutan" && d.title.includes(FACTIONS[fa.key].name.split(" ")[0]))) {
      demandDecision(s, k, fa.key);
      fa.demandCd = 8;
    }
    if (fa.unrest > 60 && rng.chance(0.25)) {
      factionCrisis(s, k, fa.key, rng);
      fa.unrest = 25;
    }
  }
}

/* ================= NPC & komplot ================= */
function resolvePlot(s: GameState, k: Kingdom, n: Npc, rng: Rng) {
  const p = n.plot!;
  const sup = p.supporters.map((id) => getNpc(s, id)).filter((x): x is Npc => !!x && x.alive && x.status === "aktif");
  const members = [n, ...sup];
  const R = getNpc(s, k.rulerId)!;
  const lg = L(k);
  const nameList = members.map((m) => m.name).join(", ");
  if (p.kind === "intrik") {
    k.legitimacy = clamp(k.legitimacy - 8, 0, 100);
    adjustFaction(k, n.faction, -8);
    p.progress = 40;
    if (rng.chance(0.35)) p.kind = n.martial > 45 ? "kudeta" : "racun";
    addLog(s, lg, "kekuasaan", `Intrik ${n.name} menjatuhkan wibawa penguasa (legitimasi −8, faksinya −8).${p.kind !== "intrik" ? " Rencana berubah menjadi serangan terbuka!" : ""}`, 1);
    return;
  }
  if (p.kind === "racun") {
    const intel = officeHolder(s, k, "intel");
    const pr = clamp((n.intrigue * 0.6 + sup.length * 8 + 25 - (intel ? intel.intrigue * 0.2 : 0) - k.buildings.intel * 4) / 100, 0.1, 0.85) * (1 - clamp(0.07 * deptPower(s, k, "pengawal") + 0.08 * deptPower(s, k, "dapur") + (k.guardUntil > s.turn ? 0.3 : 0), 0, 0.7));
    if (rng.chance(pr)) {
      n.plot = null;
      handleRulerDeath(s, k, rng, "tewas diracun");
      addLog(s, lg, "kekuasaan", `Penyelidikan menunjuk ${n.name} sebagai dalang peracunan.`, 2, `Peluang racun berhasil = (0,6×intrigue + 8×pendukung + 25 − 0,2×intrigue intelijen − 4×dinas intelijen)/100 = ${Math.round(pr * 100)}%`);
      if (k.isPlayer) addLog(s, k.id, "kekuasaan", `Anda kini bermain sebagai ${getNpc(s, k.rulerId)?.name}.`, 1);
    } else {
      killNpc(s, n, "dieksekusi setelah percobaan racun gagal");
      for (const m of sup) m.status = "dipenjara";
      k.legitimacy = clamp(k.legitimacy + 2, 0, 100);
      addLog(s, lg, "kekuasaan", `Percobaan racun oleh ${n.name} GAGAL. Dalang dieksekusi, pendukungnya dipenjara.`, 2, `Peluang racun berhasil hanya ${Math.round(pr * 100)}%.`);
    }
    return;
  }
  // kudeta
  const atk = sum(members.map((m) => 10 + m.martial * 0.3 + m.intrigue * 0.2 + m.charisma * 0.2)) + sum(members.map((m) => m.clout)) * 0.2 + ((k.factions.find((f) => f.key === "militer")?.loyalty ?? 50) < 50 ? 40 : 10) + 30;
  const holders = s.npcs.filter((x) => x.kingdomId === k.id && x.alive && x.status === "aktif" && x.office && !members.includes(x));
  const pang = officeHolder(s, k, "panglima");
  const def = 50 + 6 * deptPower(s, k, "pengawal") + k.legitimacy * 0.5 + k.authority * 0.3 + sum(holders.map((h) => h.loyalty * 0.25)) + (pang && !members.includes(pang) ? pang.martial * 0.3 : 0);
  const pr = atk / (atk + def);
  if (rng.chance(pr)) {
    killNpc(s, R, "digulingkan dan dibunuh dalam kudeta");
    ascend(s, k, n);
    k.legitimacy = clamp(30, 0, 100); k.stability = clamp(k.stability - 15, 0, 100);
    addLog(s, lg, "kekuasaan", `KUDETA BERHASIL! ${n.name} merebut takhta ${k.name} bersama ${nameList}.`, 2, `Kekuatan kudeta ${Math.round(atk)} vs pertahanan istana ${Math.round(def)} → peluang ${Math.round(pr * 100)}%.`);
    if (k.isPlayer) { s.status = "kalah"; s.endReason = `${n.name} merebut takhta lewat kudeta. Dinasti Anda tumbang.`; }
  } else {
    killNpc(s, n, "dieksekusi setelah kudeta gagal");
    for (const m of sup) { m.status = "dipenjara"; m.plot = null; }
    k.legitimacy = clamp(k.legitimacy + 2, 0, 100); k.stability = clamp(k.stability - 4, 0, 100);
    addLog(s, lg, "kekuasaan", `Kudeta ${n.name} GAGAL! Dalang dieksekusi, ${sup.length} pendukung dipenjara.`, 2, `Kekuatan kudeta ${Math.round(atk)} vs pertahanan istana ${Math.round(def)} → peluang ${Math.round(pr * 100)}%.`);
  }
}

function advancePlot(s: GameState, k: Kingdom, n: Npc, rng: Rng) {
  const p = n.plot!;
  p.supporters = p.supporters.filter((id) => { const x = getNpc(s, id); return !!x && x.alive && x.status === "aktif"; });
  const needBacking = p.kind === "kudeta" && p.supporters.length === 0;
  if (rng.chance(needBacking ? 0.4 : 0.25)) {
    const cands = s.npcs.filter(
      (x) => x.kingdomId === k.id && x.alive && x.status === "aktif" && x.age >= 16 && x.id !== k.rulerId && x.id !== n.id && !x.plot &&
        !p.supporters.includes(x.id) && x.loyalty < (tieKind(s, n.id, x.id) === "sahabat" ? 66 : 58),
    );
    if (cands.length) {
      const w = cands.map((x) => {
        const tk = tieKind(s, n.id, x.id);
        return Math.max(0.1, 1 + x.clout / 40 + (tk === "sahabat" ? 2 : 0) + (x.faction === n.faction ? 1 : 0) - (tk === "saingan" ? 0.9 : 0));
      });
      let roll = rng.next() * sum(w);
      let pick = cands[0];
      for (let i = 0; i < cands.length; i++) { roll -= w[i]; if (roll <= 0) { pick = cands[i]; break; } }
      p.supporters.push(pick.id);
    }
  }
  p.progress += 2 + n.intrigue / 25 + p.supporters.length * 1.5 + (1 - k.legitimacy / 100) * 3;
  p.stage = plotStage(p);
  if (p.progress >= 100 && p.stage !== "bergerak") p.progress = 99;
  if (!p.revealed) {
    const intel = officeHolder(s, k, "intel");
    const rivals = s.ties.filter((t) => t.kind === "saingan" && (t.a === n.id || t.b === n.id)).length;
    const d = clamp((0.06 + (intel ? intel.intrigue / 400 : 0) + k.buildings.intel * 0.07 + p.supporters.length * 0.01 + 0.02 * deptPower(s, k, "kurir") + 0.015 * deptPower(s, k, "dayang")) * STAGE_DETECT[p.stage] + 0.03 * rivals, 0, 0.9);
    if (rng.chance(d)) {
      p.revealed = true;
      if (k.isPlayer) {
        addLog(s, k.id, "kekuasaan", `Dinas intelijen membongkar komplot ${n.name} (${p.kind}, tahap ${p.stage})!`, 2, `Peluang deteksi = (0,06 + intrigue intelijen/400 + 0,07×dinas + 0,01×pendukung) × pengali tahap ${p.stage} (${STAGE_DETECT[p.stage]}) + 0,03×saingan = ${(d * 100).toFixed(0)}% per bulan`);
        plotDecision(s, k, n);
      } else if (rng.chance(0.6)) {
        for (const id of p.supporters) { const sp = getNpc(s, id); if (sp) sp.loyalty = clamp(sp.loyalty - 10, 0, 100); }
        killNpc(s, n, "dieksekusi karena komplot");
        return;
      }
    }
  }
  if (p.progress >= 100) resolvePlot(s, k, n, rng);
}

function npcTick(s: GameState, k: Kingdom, rng: Rng) {
  const medic = 1 - Math.min(0.6, 0.1 * deptPower(s, k, "tabib") + 0.08 * k.buildings.balaiObat);
  const list = s.npcs.filter((n) => n.kingdomId === k.id && n.alive);
  for (const n of list) {
    if (!n.alive) continue;
    if (s.turn % 12 === 0) {
      n.age++;
      if (n.age <= 16) growChild(n);
      if (n.age === 16) {
        n.epithet = epithetFor(n.traits, rng);
        n.eduFocus = null;
        if (k.isPlayer) addLog(s, k.id, "keluarga", `${n.name} kini dewasa dan dapat memegang jabatan.`, 1);
      }
    }
    if (n.age > 58 && rng.chance((n.age - 58) * 0.0012 * medic)) {
      if (n.id === k.rulerId) handleRulerDeath(s, k, rng, "wafat karena usia lanjut");
      else { killNpc(s, n, "wafat karena usia lanjut"); if (k.isPlayer && n.office) addLog(s, k.id, "npc", `${n.name} wafat. Jabatan kosong.`, 1); }
      continue;
    }
    if (rng.chance(0.0006 * medic)) {
      if (n.id === k.rulerId) handleRulerDeath(s, k, rng, "wafat karena sakit mendadak");
      else killNpc(s, n, "wafat karena sakit");
      continue;
    }
    if (n.status !== "aktif" || n.id === k.rulerId) continue;
    const fa = k.factions.find((x) => x.key === n.faction)!;
    const kinBonus = n.kin === "anak" || n.kin === "pasangan" || n.kin === "selir" ? 5 : 0;
    const target =
      0.45 * fa.loyalty + 0.2 * k.legitimacy + 0.15 * (n.office ? 75 : 50) + 0.2 * n.honor - n.ambition * 0.15 + (n.traits.includes("setia") ? 8 : 0) -
      (n.plot ? 5 : 0) + kinBonus + 12 + 0.12 * (n.kasih - 40) + 0.05 * (n.percaya - 40) + 0.06 * n.gentar;
    n.loyalty = clamp(n.loyalty + (target - n.loyalty) * 0.12 + rng.range(-1.5, 1.5), 0, 100);
    if (n.age < 16) continue;
    if (n.plot) advancePlot(s, k, n, rng);
    else if (rng.chance(plotStartChance(k, n))) startPlot(s, k, n);
  }
  ensureHeir(s, k);
  const ruler = getNpc(s, k.rulerId);
  if (k.isPlayer && ruler && s.turn > 0 && s.turn % 4 === 0 && s.npcs.filter((n) => n.kingdomId === k.id && isCandidateFor(ruler, n)).length < 2) {
    const fk = rng.pick(["bangsawan", "saudagar", "gereja", "penyihir"] as FactionKey[]);
    const nn = makeNpc(s, rng, { kingdomId: k.id, faction: fk, kin: "abdi", gender: ruler.gender === "L" ? "P" : "L", age: rng.int(20, 32) });
    addLog(s, k.id, "npc", `${nn.name} (${FACTIONS[fk].name}) tiba di istana dan mulai dikenal para bangsawan.`, 1);
  }
  if (s.turn % 12 === 0) {
    for (const fa of k.factions) {
      if (!s.npcs.some((n) => n.kingdomId === k.id && n.alive && n.status === "aktif" && n.faction === fa.key && n.age >= 16)) {
        const nn = makeNpc(s, rng, { kingdomId: k.id, faction: fa.key, kin: "abdi", age: rng.int(28, 50) });
        if (k.isPlayer) addLog(s, k.id, "npc", `${nn.name} muncul sebagai tokoh baru faksi ${FACTIONS[fa.key].name}.`, 0);
      }
    }
  }
}

/* ================= monster ================= */
function raid(s: GameState, k: Kingdom, m: ReturnType<typeof activeMonsters>[number], rng: Rng) {
  const def = MONSTERS[m.kind];
  const share = 0.4;
  const comp = scaleComp(compOf(s, k), share);
  const S = forceStrength(comp, {}, { commander: commanderOf(s, k), morale: moraleOf(s, k), fortMult: fortMultiplier(k, {}) }).strength;
  const out = resolveStrengths(rng.next, S, m.power);
  if (out.attWins) {
    applyLosses(s, k, share, out.attLoss * 0.5);
    m.power *= 0.75;
    if (m.power < m.basePower * 0.3) killMonster(s, k, m, 0.5);
    if (k.isPlayer) addLog(s, k.id, "monster", `Pasukan penjaga menahan serbuan ${m.name}${m.status === "tewas" ? " dan membunuhnya!" : " (kekuatannya turun 25%)."}`, 1, `Penjaga (40% pasukan × benteng) ${Math.round(S)} vs monster ${Math.round(m.power)}.`);
    return;
  }
  applyLosses(s, k, share, 0.25);
  const scale = clamp(m.power / def.power, 0.8, 3);
  const r = def.raid;
  const lost: string[] = [];
  for (const key of ["emas", "pangan", "kayu", "batu"] as const) {
    const base = r[key];
    if (base) { const x = Math.max(0, Math.min(Math.floor(k.res[key]), Math.round(base * scale))); k.res[key] -= x; lost.push(`${RES_META[key].name} −${x}`); }
  }
  const popLoss = Math.round(k.pop * r.pop * Math.min(2, scale));
  k.pop = Math.max(50, k.pop - popLoss);
  k.stability = clamp(k.stability - r.stab, 0, 100);
  if (r.fort) k.fortHp = Math.max(1, k.fortHp - r.fort * scale);
  let burned = "";
  if (r.burn && rng.chance(0.3)) {
    const cands = BUILDING_KEYS.filter((b) => k.buildings[b] > 1);
    if (cands.length) { const b = rng.pick(cands); k.buildings[b]--; burned = ` Api naga menghanguskan 1 ${BUILDINGS[b].name}!`; }
  }
  if (k.isPlayer) addLog(s, k.id, "monster", `${m.name} MENJARAH ${k.name}: penduduk −${popLoss}, ${lost.join(" ")}.${burned}`, 2, `Penjaga ${Math.round(S)} < monster ${Math.round(m.power)}. Kerusakan = dasar × (kekuatan/${def.power}) = ×${scale.toFixed(2)}.`);
}

function monsterTick(s: GameState, k: Kingdom, rng: Rng) {
  for (const m of s.monsters.filter((x) => x.kingdomId === k.id && x.status !== "tewas")) {
    m.age++;
    m.power *= 1 + MONSTERS[m.kind].growth;
    if (m.status === "bersarang" && m.age >= 3) {
      m.status = "mengamuk";
      if (k.isPlayer) addLog(s, k.id, "monster", `${m.name} di ${m.location} mulai MENGAMUK!`, 2, "JIKA umur sarang ≥ 3 bulan MAKA monster menyerang tiap bulan (65%).");
    }
    if (m.status === "mengamuk" && m.status !== ("tewas" as string) && rng.chance(0.65)) raid(s, k, m, rng);
  }
}

/* ================= guild petualang ================= */
export function newAdventurer(s: GameState, rng: Rng, kid: number, level: number, guildId: number | null = null): Adventurer {
  const classes = Object.keys(ADV_CLASSES) as AdvClass[];
  const cls = rng.pick(classes);
  const a: Adventurer = {
    id: nid(s), kingdomId: kid, name: adventurerName(rng, getKingdom(s, kid)?.culture ?? "aurelian"),
    cls, level, xp: 0, power: advPower(level, cls), status: "siaga", questId: null, kills: 0, guildId,
  };
  s.adventurers.push(a);
  return a;
}

function makeQuest(s: GameState, k: Kingdom, p: Partial<Quest> & Pick<Quest, "kind" | "title" | "desc" | "difficulty" | "reward">, rng: Rng) {
  const q = {
    id: nid(s), kingdomId: k.id, guildId: null as number | null, location: "-", monsterId: null, duration: rng.int(2, 4),
    status: "terbuka" as Quest["status"], party: [] as number[], left: 0, expires: s.turn + 8, ...p,
  } as Quest;
  q.guildId = q.guildId ?? null;
  q.location = q.location ?? "-";
  s.quests.push(q);
}

function resolveQuest(s: GameState, k: Kingdom, q: Quest, rng: Rng) {
  const party = s.adventurers.filter((a) => q.party.includes(a.id) && a.status !== "tewas");
  const req = questRequired(q, s.monsters);
  const power = partyPower(party);
  const pr = successProb(power, req);
  const win = rng.chance(pr);
  const why = `Kekuatan regu ${Math.round(power)} vs kebutuhan ${Math.round(req)} → peluang ${Math.round(pr * 100)}% (logistik 1/(1+e^(−4(rasio−1))))`;
  const m = q.monsterId ? s.monsters.find((x) => x.id === q.monsterId) : undefined;
  const gl = q.guildId ? s.guilds.find((x) => x.id === q.guildId) : undefined;
  if (win) {
    q.status = "selesai";
    gainRes(k, q.reward as Partial<Resources>);
    k.guildRep += 1;
    if (gl) {
      gl.rep = clamp(gl.rep + 2, 0, 100);
      gl.questsDone++;
      const royalty = Math.round(12 * gl.level * leaderBonus(s, gl));
      k.res.emas += royalty;
    }
    for (const a of party) {
      a.xp += 8 * q.difficulty + 10;
      while (a.xp >= a.level * 40) { a.xp -= a.level * 40; a.level++; }
      a.power = advPower(a.level, a.cls);
      if (m) a.kills++;
    }
    if (m && m.status !== "tewas") killMonster(s, k, m, 0.6);
    if (q.kind === "selidik") {
      for (const n of s.npcs.filter((x) => x.kingdomId === k.id && x.alive && x.plot)) { n.plot!.progress = Math.max(0, n.plot!.progress - 25); n.plot!.revealed = true; }
    }
    if (q.kind === "selamatkan") { adjustFaction(k, "rakyat", 5); k.legitimacy = clamp(k.legitimacy + 1, 0, 100); }
    q.result = "Berhasil!";
    addLog(s, k.id, "guild", `Misi "${q.location}: ${q.title}" BERHASIL${gl ? ` (${gl.name})` : ""} oleh ${party.map((a) => a.name).join(", ")}.`, 1, `${why}${gl ? ` · royalti guild ${Math.round(12 * gl.level * leaderBonus(s, gl))} emas` : ""}`);
  } else {
    q.status = "gagal";
    const dead: string[] = [];
    const healer = party.some((a) => a.cls === "pendeta");
    for (const a of party) {
      const pd = clamp(0.08 + 0.03 * q.difficulty - (healer ? 0.08 : 0), 0.03, 0.5);
      if (rng.chance(pd)) { a.status = "tewas"; dead.push(a.name); }
    }
    if (gl) gl.rep = clamp(gl.rep - 1, 0, 100);
    if (m && m.status !== "tewas") m.power *= 1.1;
    q.result = dead.length ? `Gagal, ${dead.join(", ")} gugur.` : "Gagal, semua selamat.";
    addLog(s, k.id, "guild", `Misi "${q.location}: ${q.title}" GAGAL${gl ? ` (${gl.name})` : ""}.${dead.length ? ` Gugur: ${dead.join(", ")}.` : ""}`, 2, why);
  }
  for (const a of party) if (a.status !== "tewas") { a.status = "siaga"; a.questId = null; }
}

function guildTick(s: GameState, k: Kingdom, rng: Rng) {
  if (!k.isPlayer) return;
  ensureStarterGuild(s, rng, k);
  const myGuilds = guildsOf(s, k.id);
  for (const g of myGuilds) {
    if (g.kind === "pedagang") tickMerchantGuild(s, k, rng, g);
    else autoAssignQuest(s, k, rng, g);
  }
  const cap = guildCap(k);
  const advs = s.adventurers.filter((a) => a.kingdomId === k.id && a.status !== "tewas");
  const pet = myGuilds.filter((g) => g.kind === "petualang");
  if (cap > advs.length && pet.length && rng.chance(0.15 + 0.04 * k.buildings.guildHall)) {
    const g = rng.pick(pet);
    if (memberCount(s, g) < memberCap(g)) {
      const a = newAdventurer(s, rng, k.id, rng.int(1, 3), g.id);
      g.members.push(a.id);
      addLog(s, k.id, "guild", `${a.name} (${ADV_CLASSES[a.cls].name} Lv${a.level}) bergabung dengan ${g.name}.`, 0);
    }
  }
  for (const q of s.quests.filter((x) => x.kingdomId === k.id && x.status === "berjalan")) {
    q.left -= 1;
    if (q.left <= 0) resolveQuest(s, k, q, rng);
  }
  for (const q of s.quests.filter((x) => x.kingdomId === k.id && x.status === "terbuka")) {
    if (s.turn > q.expires) { q.status = "gagal"; q.result = "Kedaluwarsa."; }
  }
  const done = s.quests.filter((q) => q.status === "selesai" || q.status === "gagal");
  if (done.length > 20) { const drop = new Set(done.slice(0, done.length - 20).map((q) => q.id)); s.quests = s.quests.filter((q) => !drop.has(q.id)); }
  const home = pet[0];
  if (home) {
    for (const m of activeMonsters(s, k.id)) {
      if (!s.quests.some((q) => q.monsterId === m.id && (q.status === "terbuka" || q.status === "berjalan"))) {
        makeQuest(s, k, { kind: "buru", title: `Buru ${m.name}`, desc: `Basmi ${m.name} di ${m.location} sebelum menjarah desa.`, difficulty: clamp(Math.round(m.power / 60), 1, 10), reward: { emas: Math.round(60 + m.power * 0.8) }, monsterId: m.id, guildId: home.id, location: m.location, status: "berjalan", left: 3, party: home.members.slice(0, 3) }, rng);
        for (const id of home.members.slice(0, 3)) { const a = s.adventurers.find((x) => x.id === id); if (a && a.status === "siaga") { a.status = "misi"; a.questId = s.quests[s.quests.length - 1].id; } }
      }
    }
  }
}

/* ================= stabilitas ================= */
function statTick(s: GameState, k: Kingdom) {
  k.happiness = clamp(k.happiness + (happinessTarget(s, k).target - k.happiness) * 0.22, 0, 100);
  k.stability = clamp(k.stability + (stabilityTarget(s, k).target - k.stability) * 0.25, 0, 100);
  k.legitimacy = clamp(k.legitimacy + (legitimacyTarget(s, k).target - k.legitimacy) * 0.08, 0, 100);
  k.authority = clamp(k.authority + (authorityTarget(s, k).target - k.authority) * 0.1, 0, 100);
  k.prestige += 0.5 + sum(BUILDING_KEYS.map((b) => k.buildings[b])) * 0.06 + k.buildings.monumen * 4 + k.stability / 80;
  if (k.lastBattleTurn < s.turn) k.fortHp = Math.min(fortMax(k), k.fortHp + fortMax(k) * 0.04);
  k.unrestTurns = k.stability < 15 ? k.unrestTurns + 1 : Math.max(0, k.unrestTurns - 1);
  if (k.isPlayer && k.stability < 15 && k.unrestTurns % 2 === 1) {
    k.pop = Math.round(k.pop * 0.97);
    addLog(s, k.id, "ekonomi", `Kerusuhan merebak di jalan-jalan (stabilitas ${Math.round(k.stability)}). Penduduk −3%. Bila bertahan 6 bulan, Anda digulingkan (${k.unrestTurns}/6).`, 2);
  }
  k.history.push({ turn: s.turn, emas: Math.round(k.res.emas), pop: k.pop, power: Math.round(militaryPower(s, k)), stab: Math.round(k.stability) });
  if (k.history.length > 72) k.history.shift();
}

/* ================= dunia ================= */
function worldTick(s: GameState, rng: Rng) {
  for (const k of aliveKingdoms(s)) {
    if (activeMonsters(s, k.id).length < 3 && rng.chance(0.07 * DIFF[s.difficulty].monster)) spawnMonster(s, k, rng);
  }
  s.monsters = s.monsters.filter((m) => m.status !== "tewas" || s.turn - m.diedTurn < 10);
  s.mercs = s.mercs.filter((m) => m.employerId !== null || s.turn - m.listedTurn < 10 || rng.chance(0.7));
  let market = s.mercs.filter((m) => m.employerId === null).length;
  while (market < 5) { generateMerc(s, rng); market++; }
  if (market < 8 && rng.chance(0.25)) generateMerc(s, rng);
}

function expireDecisions(s: GameState, rng: Rng) {
  for (const d of [...s.decisions]) {
    if (s.turn < d.expires) continue;
    const k = getKingdom(s, d.kingdomId);
    if (!k || !resolveDecision(s, k, rng, d.id, d.defaultIdx, true).ok) {
      s.decisions = s.decisions.filter((x) => x.id !== d.id);
      addLog(s, d.kingdomId, "peristiwa", `${d.title} kedaluwarsa tanpa keputusan.`, 1);
    }
  }
}

function checkEnd(s: GameState) {
  if (s.status !== "berjalan") return;
  const P = getPlayer(s);
  if (!P.alive) { s.status = "kalah"; s.endReason ||= "Kerajaan Anda telah runtuh."; return; }
  if (P.unrestTurns >= 6) { s.status = "kalah"; s.endReason = "Rakyat bangkit dan menggulingkan Anda (stabilitas di bawah 15 selama 6 bulan)."; return; }
  if (P.prestige >= PRESTIGE_GOAL) { s.status = "menang"; s.endReason = `Prestise ${Math.round(P.prestige)} tercapai. ${P.name} menjadi kerajaan abadi yang dikenang sepanjang sejarah!`; return; }
  if (aliveKingdoms(s).length === 1) { s.status = "menang"; s.endReason = "Seluruh kerajaan saingan telah takluk. Anda menyatukan benua!"; }
}

export function advanceTurn(s: GameState) {
  if (s.status !== "berjalan") return;
  const rng = makeRng(s);
  s.turn += 1;
  runAutoRules(s, getPlayer(s), rng);
  for (const k of [...s.kingdoms]) {
    if (!k.alive) continue;
    econTick(s, k);
    buildTick(s, k);
    mercTick(s, k, rng);
    factionTick(s, k, rng);
    npcTick(s, k, rng);
    socialTick(s, k, rng);
    if (k.isPlayer) {
      householdTick(s, k, rng);
      intelTick(s, k, rng);
    }
    monsterTick(s, k, rng);
    guildTick(s, k, rng);
    statTick(s, k);
    if (s.status !== "berjalan") break;
  }
  worldTick(s, rng);
  aiTick(s, rng);
  warTick(s, rng);
  eventTick(s, rng);
  expireDecisions(s, rng);
  for (const k of s.kingdoms) for (const r of RES_KEYS) k.res[r] = Math.max(0, Math.round(k.res[r] * 100) / 100);
  checkEnd(s);
  void getRel;
  void seasonOf;
}
