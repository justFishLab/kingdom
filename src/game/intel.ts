import { PERSONALITY, TRAITS } from "./data";
import { MISSIONS, RECRUIT_COST, activeAgents, agentCap, missionChance, missionDifficulty, networkReliability } from "./staff";
import { clamp, deptPower, getKingdom, getNpc, getRel, militaryPower, officeHolder, warsOf, otherOf } from "./calc";
import { plotDecision } from "./events";
import { rollFace } from "./faces";
import { removeServant } from "./household";
import { CULTURE_KEYS, fullName, pickGiven, randomHouse } from "./names";
import { fail, ok } from "./ops";
import { fact, pushReport, tier, tierIndex } from "./reports";
import * as SC from "./scenes";
import type { ActionResult, Agent, GameState, IntelReport, Kingdom, Mission, MissionKind, Npc, ReportLine } from "./types";
import { addLog, nid, type Rng } from "./util";

const COVERS = ["pedagang kain keliling", "pustakawan magang", "penyanyi kedai", "pengantar surat", "tukang kebun istana", "penari jalanan", "penjahit biara", "kurir kuda", "tabib desa", "pembuat lilin"];

export function makeAgent(s: GameState, rng: Rng, k: Kingdom): Agent {
  const culture = rng.chance(0.5) ? k.culture : rng.pick(CULTURE_KEYS);
  const gender: "L" | "P" = rng.chance(0.5) ? "L" : "P";
  const a: Agent = {
    id: nid(s), kingdomId: k.id, name: fullName(culture, pickGiven(rng, culture, gender), randomHouse(rng, culture), gender), culture, face: rollFace(rng, culture, gender), gender,
    age: rng.int(19, 46), skill: rng.int(32, 68), loyalty: rng.int(55, 82), cover: rng.pick(COVERS), status: "siaga", missionId: null, missions: 0, until: 0,
  };
  s.agents.push(a);
  return a;
}

export function recruitAgent(s: GameState, k: Kingdom, rng: Rng): ActionResult {
  const cap = agentCap(k);
  if (activeAgents(s, k.id).length >= cap) return fail(`Kapasitas agen penuh (${cap}). Bangun Dinas Intelijen atau naikkan bagian Kurir.`);
  if (k.res.emas < RECRUIT_COST) return fail(`Emas kurang (${RECRUIT_COST}).`);
  k.res.emas -= RECRUIT_COST;
  const a = makeAgent(s, rng, k);
  addLog(s, k.id, "intel", `${a.name} direkrut sebagai agen rahasia (samaran: ${a.cover}).`, 0);
  return ok(`${a.name} direkrut. Samaran: ${a.cover}, kemampuan ${a.skill}.`);
}

export function dismissAgent(s: GameState, k: Kingdom, id: number): ActionResult {
  const a = s.agents.find((x) => x.id === id && x.kingdomId === k.id);
  if (!a) return fail("Agen tidak ditemukan.");
  if (a.status === "misi") return fail("Agen sedang menjalankan misi.");
  s.agents = s.agents.filter((x) => x.id !== id);
  return ok(`${a.name} dilepas dari dinas.`);
}

export function dispatchAgent(s: GameState, k: Kingdom, rng: Rng, agentId: number, kind: MissionKind, targetId: number): ActionResult {
  const a = s.agents.find((x) => x.id === agentId && x.kingdomId === k.id);
  const def = MISSIONS[kind];
  if (!a || !def) return fail("Agen atau misi tidak valid.");
  if (a.status !== "siaga") return fail("Agen tidak siaga.");
  if (k.res.emas < def.cost) return fail(`Emas kurang (${def.cost}).`);
  let targetName = "-";
  if (def.target === "npc") {
    const n = getNpc(s, targetId);
    if (!n || !n.alive || n.kingdomId !== k.id || n.id === k.rulerId) return fail("Pilih tokoh istana yang masih hidup.");
    targetName = n.name;
  } else if (def.target === "kingdom") {
    const t = getKingdom(s, targetId);
    if (!t?.alive || t.isPlayer) return fail("Pilih kerajaan lain yang masih berdiri.");
    if (getRel(s, k.id, t.id).status === "perang" && kind === "surat") return fail("Tidak ada kurir yang berani melintasi garis perang.");
    targetName = t.name;
  }
  k.res.emas -= def.cost;
  const left = Math.max(1, def.dur - (deptPower(s, k, "kurir") >= 2 ? 1 : 0));
  const m: Mission = { id: nid(s), agentId: a.id, kind, targetId: def.target === "none" ? 0 : targetId, left, total: left, started: s.turn };
  s.missions.push(m);
  a.status = "misi";
  a.missionId = m.id;
  const scene = k.isPlayer ? SC.sceneBriefing(s, rng, k, a, kind, targetName, s.turn + left) : 0;
  addLog(s, k.id, "intel", `${a.name} berangkat menjalankan misi "${def.name}"${targetName !== "-" ? ` terhadap ${targetName}` : ""}.`, 0);
  return { ok: true, msg: `${a.name} berangkat: ${def.name}${targetName !== "-" ? ` (${targetName})` : ""}. Laporan dalam ${left} bulan.`, scene: scene || undefined };
}

const tierLoyal = (v: number) => tier(v, [35, 50, 70], ["di hatinya sudah berpaling", "mulai goyah", "cukup setia", "sangat setia"]);
const tierWord = (v: number, cuts: number[], words: string[]) => tier(v, cuts, words);
function shifted(v: number, cuts: number[], words: string[], rng: Rng) {
  const i = tierIndex(v, cuts);
  const j = clamp(i + (rng.chance(0.5) ? 1 : -1), 0, words.length - 1);
  return words[j === i ? (i === 0 ? 1 : i - 1) : j];
}

function reportNpc(s: GameState, k: Kingdom, rng: Rng, rel: number, n: Npc): ReportLine[] {
  const L: ReportLine[] = [];
  const loy = ["di hatinya sudah berpaling", "mulai goyah", "cukup setia", "sangat setia"];
  L.push(fact(rng, rel, `Kesetiaannya pada Anda ${tierLoyal(n.loyalty)}.`, `Kesetiaannya pada Anda ${shifted(n.loyalty, [35, 50, 70], loy, rng)}.`));
  const kw = ["rendah", "sedang", "tinggi"];
  L.push(fact(rng, rel, `Rasa kasihnya kepada Anda tergolong ${tierWord(n.kasih, [30, 60], kw)}.`, `Rasa kasihnya kepada Anda tergolong ${shifted(n.kasih, [30, 60], kw, rng)}.`));
  const amb = tierWord(n.ambition, [35, 60], ["kecil", "sedang", "besar"]);
  L.push(fact(rng, rel, `Ambisinya ${amb}, dan ia ${n.greed > 55 ? "mudah" : "sulit"} disuap.`, `Ambisinya ${amb}, dan ia ${n.greed > 55 ? "sulit" : "mudah"} disuap.`));
  if (n.plot) {
    const f = fact(rng, rel, `Ia sedang menyusun ${n.plot.kind} (tahap ${n.plot.stage}) dengan ${n.plot.supporters.length} pendukung.`, `Ia tampak bertemu orang-orang mencurigakan, tetapi buktinya tipis.`);
    L.push(f);
    if (f.real && !n.plot.revealed) {
      n.plot.revealed = true;
      addLog(s, k.id, "intel", `Laporan intelijen membongkar komplot ${n.name}.`, 2);
      plotDecision(s, k, n);
    }
  } else {
    L.push(fact(rng, rel, `Tidak ada tanda persekongkolan pada dirinya.`, `Ia terlihat bertemu orang-orang mencurigakan di luar jam kerja.`));
  }
  const tie = s.ties.find((t) => t.a === n.id || t.b === n.id);
  if (tie) {
    const o = getNpc(s, tie.a === n.id ? tie.b : tie.a);
    if (o?.alive) L.push(fact(rng, rel, `Ia ${tie.kind === "saingan" ? "bersaing" : tie.kind === "sahabat" ? "bersahabat" : "dilindungi"} dengan ${o.name}.`, `Ia ${tie.kind === "saingan" ? "bersahabat" : "bersaing"} dengan ${o.name}.`));
  }
  if (n.consort === "selir") L.push(fact(rng, rel, `Kecemburuannya ${tierWord(n.jealousy, [30, 60], ["rendah", "sedang", "tinggi"])}.`, `Ia tampak puas dan tenang, tanpa iri sedikit pun.`));
  return L;
}

function reportKingdom(s: GameState, rng: Rng, rel: number, t: Kingdom): ReportLine[] {
  const L: ReportLine[] = [];
  const pw = militaryPower(s, t);
  L.push(fact(rng, rel, `Kekuatan militer mereka sekitar ${Math.round(pw / 10) * 10}.`, `Kekuatan militer mereka sekitar ${Math.round((pw * rng.pick([0.6, 1.5])) / 10) * 10}.`));
  L.push(fact(rng, rel, `Kas kira-kira ${Math.round(t.res.emas / 50) * 50} emas, penduduk ${Math.round(t.pop / 50) * 50} jiwa.`, `Kas kira-kira ${Math.round((t.res.emas * rng.pick([0.5, 1.8])) / 50) * 50} emas, penduduk ${Math.round(t.pop / 50) * 50} jiwa.`));
  const wars = warsOf(s, t.id).map((r) => getKingdom(s, otherOf(r, t.id))?.name).filter(Boolean);
  L.push(fact(rng, rel, wars.length ? `Mereka sedang berperang dengan ${wars.join(", ")}.` : `Mereka sedang tidak berperang dengan siapa pun.`, wars.length ? `Mereka sedang damai dan menimbun pasukan.` : `Mereka tampak bersiap untuk perang besar.`));
  const ruler = getNpc(s, t.rulerId);
  if (ruler) L.push(fact(rng, rel, `Penguasanya ${ruler.name}, ${ruler.traits.map((x) => TRAITS[x].name.toLowerCase()).join(" dan ")}.`, `Penguasanya ${ruler.name}, dikenal lemah dan mudah dipengaruhi.`));
  const P = PERSONALITY[t.personality];
  L.push(fact(rng, rel, `Doktrin mereka tergolong ${P.name.toLowerCase()}: ${P.rules[0]}`, `Doktrin mereka tergolong damai dan tidak berbahaya.`));
  const r = getRel(s, s.playerId, t.id);
  L.push(fact(rng, rel, `Hubungan mereka dengan kita ${Math.round(r.score)} (${r.status}).`, `Hubungan mereka dengan kita lebih hangat daripada yang terlihat.`));
  return L;
}

function resolveMission(s: GameState, k: Kingdom, rng: Rng, m: Mission) {
  const a = s.agents.find((x) => x.id === m.agentId);
  if (!a) return;
  const def = MISSIONS[m.kind];
  const rel = networkReliability(s, k, a);
  const tn = def.target === "npc" ? getNpc(s, m.targetId) : undefined;
  const tk = def.target === "kingdom" ? getKingdom(s, m.targetId) : undefined;
  const diff = missionDifficulty(s, m.kind, m.targetId);
  const p = missionChance(s, k, a, m.kind, m.targetId);
  const roll = rng.next();
  const success = roll < p;
  s.missions = s.missions.filter((x) => x.id !== m.id);
  a.missionId = null;
  const L = (text: string): ReportLine => ({ text, conf: rel, real: true });
  if (!success) {
    const caught = rng.chance(clamp(0.35 + diff, 0.25, 0.85));
    if (caught) {
      a.status = "tertangkap";
      a.until = s.turn + 6;
      if (tk) getRel(s, k.id, tk.id).score -= 12;
      if (tn) {
        tn.percaya = clamp(tn.percaya - 8, 0, 100);
        tn.kasih = clamp(tn.kasih - 3, 0, 100);
      }
      pushReport(s, { kind: "gagal", title: `Agen tertangkap: ${def.name}`, source: a.name, agentId: a.id, reliability: 0, lines: [L(`${a.name} tertangkap saat menjalankan misi dan ditahan.`), L(tk ? `Hubungan dengan ${tk.name} memburuk (−12).` : `Sasaran kini curiga dan percayanya turun.`)], urgent: true });
      addLog(s, k.id, "intel", `${a.name} tertangkap saat menjalankan misi "${def.name}".`, 2, `Peluang berhasil = 0,55 + skill/220 + 0,04×dinas − kesulitan = ${Math.round(p * 100)}%. Lemparan ${roll.toFixed(2)} lebih besar; peluang tertangkap saat gagal ${Math.round(clamp(0.35 + diff, 0.25, 0.85) * 100)}%.`);
    } else {
      a.status = "siaga";
      pushReport(s, { kind: "gagal", title: `Misi gagal tanpa jejak: ${def.name}`, source: a.name, agentId: a.id, reliability: 0, lines: [L(`${a.name} kembali dengan tangan kosong. Tidak ada yang mencurigai samaran ${a.cover}.`)] });
      addLog(s, k.id, "intel", `Misi "${def.name}" gagal tanpa jejak.`, 1);
    }
    return;
  }
  a.status = "siaga";
  a.missions++;
  a.skill = Math.min(95, a.skill + 1.5);
  let lines: ReportLine[] = [];
  let title = def.name;
  switch (m.kind) {
    case "selidiki":
      if (tn) {
        title = `Penyelidikan: ${tn.name}`;
        lines = reportNpc(s, k, rng, rel, tn);
      }
      break;
    case "awasi":
      if (tk) {
        title = `Pengamatan: ${tk.name}`;
        lines = reportKingdom(s, rng, rel, tk);
        s.intel[String(tk.id)] = s.turn + 6;
      }
      break;
    case "rumah": {
      title = "Sapu Rumah Tangga";
      const traitors = s.servants.filter((x) => x.kingdomId === k.id && x.traitor);
      if (traitors.length) {
        for (const t of traitors.slice(0, 2)) {
          const f = fact(rng, rel, `${t.name} (bagian ${t.dept}) menjual rahasia istana. Ia sudah diamankan.`, `Seorang pelayan bagian ${t.dept} bersikap janggal, tetapi buktinya lemah.`);
          lines.push(f);
          if (f.real) removeServant(s, k, rng, t.id);
        }
      } else {
        const sv = s.servants.filter((x) => x.kingdomId === k.id);
        const any = sv.length ? rng.pick(sv).name : "seorang pelayan";
        lines.push(fact(rng, rel, `Tidak ditemukan penyusup. Para pelayan setia.`, `${any} dicurigai membocorkan rahasia, tetapi tanpa bukti kuat.`));
      }
      break;
    }
    case "surat":
      if (tk) {
        title = `Surat untuk ${tk.name}`;
        const r = getRel(s, k.id, tk.id);
        const gain = 4 + rng.int(0, 5);
        r.score = clamp(r.score + gain, -100, 100);
        lines = [L(`Surat tiba di tangan penguasa ${tk.name} tanpa dicegat. Hubungan membaik (+${gain}).`), fact(rng, rel, `Balasan mereka sopan dan terbuka untuk bicara lebih lanjut.`, `Balasan mereka dingin, walau tidak bermusuhan.`)];
      }
      break;
    case "desas":
      if (tk) {
        title = `Desas-desus di ${tk.name}`;
        tk.legitimacy = clamp(tk.legitimacy - 3, 0, 100);
        tk.stability = clamp(tk.stability - 2, 0, 100);
        const traced = rng.chance(0.15);
        if (traced) getRel(s, k.id, tk.id).score -= 12;
        lines = [L(`Desas-desus menyebar di pasar dan kedai ${tk.name}. Legitimasi mereka −3, stabilitas −2.`), L(traced ? `Sayang, jejaknya terendus: hubungan memburuk (−12).` : `Tidak ada yang melacak asal bisikan itu.`)];
      }
      break;
    case "curi":
      if (tk) {
        title = `Pencurian di ${tk.name}`;
        const amt = Math.min(Math.round(tk.res.emas * 0.08), rng.int(60, 140));
        tk.res.emas -= amt;
        k.res.emas += amt;
        const traced = rng.chance(0.2);
        if (traced) getRel(s, k.id, tk.id).score -= 15;
        lines = [L(`${amt} emas berhasil dibawa pulang dari perbendaharaan ${tk.name}.`), L(traced ? `Kehilangan itu dicurigai berasal dari kita: hubungan −15.` : `Tak ada jejak yang mengarah kepada kita.`)];
      }
      break;
    case "lindungi":
      title = "Pengawalan Bayangan";
      k.guardUntil = s.turn + 6;
      lines = [L(`Pengawal tersembunyi disebar di sekitar Anda hingga bulan ${s.turn + 6}. Peluang racun berhasil −30%.`)];
      break;
  }
  if (!lines.length) lines = [L(`Sasaran misi sudah tidak ada. Agen kembali tanpa temuan.`)];
  pushReport(s, { kind: m.kind, title, source: a.name, agentId: a.id, reliability: rel, lines, urgent: lines.some((x) => /komplot|menyusun|tertangkap/.test(x.text)) });
  addLog(s, k.id, "intel", `${a.name} kembali dengan laporan "${title}" (akurasi ${rel}%).`, 1, `Peluang berhasil = 0,55 + skill/220 + 0,04×dinas − kesulitan = ${Math.round(p * 100)}%; lemparan ${roll.toFixed(2)} lebih kecil. Akurasi laporan = 38 + 0,45×skill + 4×dinas + 3×kurir + 2×perpustakaan + 2×kepala rumah tangga.`);
}

export function intelTick(s: GameState, k: Kingdom, rng: Rng) {
  for (const m of [...s.missions]) {
    const a = s.agents.find((x) => x.id === m.agentId);
    if (!a || a.kingdomId !== k.id) continue;
    m.left--;
    if (m.left <= 0) resolveMission(s, k, rng, m);
  }
  for (const a of s.agents.filter((x) => x.kingdomId === k.id && x.status === "tertangkap")) {
    if (s.turn < a.until) continue;
    if (rng.chance(0.55)) {
      a.status = "siaga";
      a.loyalty = clamp(a.loyalty - 10, 0, 100);
      addLog(s, k.id, "intel", `${a.name} dibebaskan secara diam-diam dan kembali bertugas, meski trauma.`, 1);
    } else {
      a.status = "gugur";
      addLog(s, k.id, "intel", `${a.name} dieksekusi oleh penahannya. Dinas Anda kehilangan satu agen.`, 2);
    }
  }
}

export function readReport(s: GameState, k: Kingdom, rng: Rng, id: number): ActionResult {
  const r = s.reports.find((x) => x.id === id);
  if (!r) return fail("Laporan tidak ditemukan.");
  r.read = true;
  if (!r.sceneId) {
    const agent = r.agentId ? s.agents.find((x) => x.id === r.agentId) : undefined;
    const head = s.servants.find((x) => x.kingdomId === k.id && x.dept === "dayang");
    const person: SC.Person = agent ?? head ?? { id: -1, name: r.source, gender: "P", age: 40, culture: k.culture, face: rollFace(rng, k.culture, "P") };
    r.sceneId = SC.sceneLaporan(s, rng, k, r, person, agent ? "Agen Rahasia" : "Kepala Dayang") || null;
  }
  return { ok: true, msg: `Laporan "${r.title}" dibaca.`, scene: r.sceneId ?? undefined };
}

export function welcomeReport(s: GameState, rng: Rng, k: Kingdom, agent: Agent): IntelReport {
  const people = s.npcs.filter((n) => n.kingdomId === k.id && n.alive && n.id !== k.rulerId && n.age >= 16 && !n.consort);
  const amb = [...people].sort((a, b) => b.ambition - a.ambition)[0];
  const low = [...people].sort((a, b) => a.loyalty - b.loyalty)[0];
  const lines: ReportLine[] = [
    { text: `Tokoh dengan ambisi terbesar di istana adalah ${amb?.name ?? "belum diketahui"}${amb ? ` (ambisi ${amb.ambition})` : ""}.`, conf: 88, real: true },
    { text: `Tokoh dengan kesetiaan terendah saat ini adalah ${low?.name ?? "belum diketahui"}${low ? ` (loyalitas ${Math.round(low.loyalty)})` : ""}.`, conf: 88, real: true },
    { text: `Ada lima kerajaan lain di benua ini. Kirim agen untuk mengawasi mereka, terutama yang berwatak agresif dan licik.`, conf: 95, real: true },
  ];
  void rng;
  return pushReport(s, { kind: "briefing", title: "Laporan Pertama Dinas Rahasia", source: agent.name, agentId: agent.id, reliability: 88, lines });
}

export { officeHolder };
