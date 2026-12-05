import { FACTIONS, OFFICES, RES_META } from "./data";
import { OFFICE_KEYS, aliveKingdoms, clamp, getKingdom, getPlayer, getRel, officeHolder, seasonOf, sum } from "./calc";
import { adjustFaction, adjustUnrest } from "./ops";
import type { Decision, DecisionOption, FactionKey, GameState, Kingdom, Npc } from "./types";
import { addLog, nid, type Rng } from "./util";

interface Draft {
  kind: Decision["kind"];
  title: string;
  text: string;
  options: DecisionOption[];
  expires?: number;
  defaultIdx?: number;
}
export function pushDecision(s: GameState, k: Kingdom, d: Draft) {
  s.decisions.push({
    id: nid(s), kingdomId: k.id, turn: s.turn, kind: d.kind, title: d.title, text: d.text, options: d.options,
    expires: s.turn + (d.expires ?? 5), defaultIdx: d.defaultIdx ?? d.options.length - 1,
  });
}

/* ---------- tuntutan faksi ---------- */
export function demandDecision(s: GameState, k: Kingdom, key: FactionKey) {
  const f = k.factions.find((x) => x.key === key)!;
  const name = FACTIONS[key].name;
  const refuse = (d: number): DecisionOption => ({
    label: "Tolak mentah-mentah", hint: `${name} ${d}, kerusuhan +12, legitimasi −1`,
    effects: [{ t: "faction", key, d }, { t: "unrest", key, d: 12 }, { t: "legit", d: -1 }],
  });
  const base = { kind: "tuntutan" as const, expires: 4 };
  switch (key) {
    case "bangsawan":
      pushDecision(s, k, { ...base, title: "Tuntutan Para Bangsawan", text: `Loyalitas bangsawan merosot (${Math.round(f.loyalty)}). Mereka menuntut keringanan pajak dan hak atas tanah baru.`, options: [
        { label: "Turunkan pajak 3% & beri hak tanah", hint: "Pajak −3%, bangsawan +15, kekuasaan raja −4", effects: [{ t: "tax", d: -0.03 }, { t: "faction", key, d: 15 }, { t: "authority", d: -4 }] },
        { label: "Jamuan & hadiah 120 emas", hint: "Emas −120, bangsawan +10", effects: [{ t: "res", key: "emas", d: -120 }, { t: "faction", key, d: 10 }] },
        refuse(-8),
      ] });
      break;
    case "militer":
      pushDecision(s, k, { ...base, title: "Tuntutan Para Jenderal", text: `Prajurit mengeluh soal gaji dan kehormatan (loyalitas ${Math.round(f.loyalty)}). Para jenderal meminta bonus.`, options: [
        { label: "Bayar bonus 150 emas", hint: "Emas −150, militer +14", effects: [{ t: "res", key: "emas", d: -150 }, { t: "faction", key, d: 14 }] },
        { label: "Janjikan jarahan perang & kehormatan", hint: "Militer +7, prestise +3, rakyat −2", effects: [{ t: "faction", key, d: 7 }, { t: "prestige", d: 3 }, { t: "faction", key: "rakyat", d: -2 }] },
        refuse(-10),
      ] });
      break;
    case "gereja":
      pushDecision(s, k, { ...base, title: "Tuntutan Para Pendeta", text: `Gereja menilai kerajaan lalai terhadap ibadah (loyalitas ${Math.round(f.loyalty)}). Mereka meminta persembahan.`, options: [
        { label: "Donasi 100 emas + 40 batu", hint: "Gereja +14, legitimasi +2", effects: [{ t: "res", key: "emas", d: -100 }, { t: "res", key: "batu", d: -40 }, { t: "faction", key, d: 14 }, { t: "legit", d: 2 }] },
        { label: "Dekrit keagamaan (batasi sihir)", hint: "Gereja +9, penyihir −8", effects: [{ t: "faction", key, d: 9 }, { t: "faction", key: "penyihir", d: -8 }] },
        refuse(-8),
      ] });
      break;
    case "saudagar":
      pushDecision(s, k, { ...base, title: "Tuntutan Para Saudagar", text: `Saudagar resah dengan iklim usaha (loyalitas ${Math.round(f.loyalty)}). Mereka menuntut keringanan.`, options: [
        { label: "Turunkan pajak 2%", hint: "Pajak −2%, saudagar +10, rakyat +3", effects: [{ t: "tax", d: -0.02 }, { t: "faction", key, d: 10 }, { t: "faction", key: "rakyat", d: 3 }] },
        { label: "Subsidi jalur dagang 100 emas", hint: "Emas −100, saudagar +10", effects: [{ t: "res", key: "emas", d: -100 }, { t: "faction", key, d: 10 }] },
        refuse(-8),
      ] });
      break;
    case "rakyat":
      pushDecision(s, k, { ...base, title: "Keluhan Rakyat", text: `Rakyat jelata murung (loyalitas ${Math.round(f.loyalty)}). Para kepala desa datang membawa permohonan.`, options: [
        { label: "Bagikan 100 pangan dari lumbung", hint: "Pangan −100, rakyat +10, bahagia +5", effects: [{ t: "res", key: "pangan", d: -100 }, { t: "faction", key, d: 10 }, { t: "happy", d: 5 }] },
        { label: "Kurangi pajak 3%", hint: "Pajak −3%, rakyat +12", effects: [{ t: "tax", d: -0.03 }, { t: "faction", key, d: 12 }] },
        { label: "Tekan dengan pasukan", hint: "Rakyat −8, stabilitas −3, kerusuhan −15", effects: [{ t: "faction", key, d: -8 }, { t: "stab", d: -3 }, { t: "unrest", key, d: -15 }] },
      ], defaultIdx: 2 });
      break;
    case "penyihir":
      pushDecision(s, k, { ...base, title: "Tuntutan Persekutuan Penyihir", text: `Para penyihir merasa diabaikan (loyalitas ${Math.round(f.loyalty)}) dan meminta dana riset.`, options: [
        { label: "Danai riset 200 emas", hint: "Emas −200, penyihir +12, mana +15", effects: [{ t: "res", key: "emas", d: -200 }, { t: "faction", key, d: 12 }, { t: "res", key: "mana", d: 15 }] },
        { label: "Beri kebebasan sihir", hint: "Penyihir +8, gereja −6", effects: [{ t: "faction", key, d: 8 }, { t: "faction", key: "gereja", d: -6 }] },
        refuse(-8),
      ] });
      break;
  }
}

/* ---------- komplot terbongkar ---------- */
export function plotDecision(s: GameState, k: Kingdom, n: Npc) {
  const p = n.plot!;
  const kindName = p.kind === "kudeta" ? "kudeta bersenjata" : p.kind === "racun" ? "pembunuhan dengan racun" : "intrik untuk menjatuhkan wibawa raja";
  pushDecision(s, k, {
    kind: "komplot", title: `Komplot Terbongkar: ${n.name}`, expires: 3,
    text: `Intelijen membongkar rencana ${kindName} oleh ${n.name} (${FACTIONS[n.faction].name}) dengan ${p.supporters.length} pendukung. Progres rencana ${Math.round(p.progress)}%.`,
    options: [
      { label: "Tangkap & penjarakan", hint: "Komplot patah, legitimasi +1", effects: [{ t: "npcAct", id: n.id, act: "tangkap" }] },
      { label: "Eksekusi di depan umum", hint: "Faksinya −3, kerabat −15 loyalitas", effects: [{ t: "npcAct", id: n.id, act: "eksekusi" }] },
      { label: "Asingkan", hint: "Faksinya −3", effects: [{ t: "npcAct", id: n.id, act: "asingkan" }] },
      { label: "Ampuni dengan syarat", hint: "Loyalitas +25, ambisi −10", effects: [{ t: "npcAct", id: n.id, act: "ampuni" }] },
      { label: "Suap 150 emas", hint: "Peluang bergantung keserakahan & kehormatan", effects: [{ t: "npcAct", id: n.id, act: "suap" }] },
      { label: "Awasi saja", hint: "Komplot terus berjalan", effects: [{ t: "msg", text: "Diawasi" }] },
    ], defaultIdx: 5,
  });
}

/* ---------- peristiwa acak ---------- */
interface EventDef { id: string; weight: number; when: (s: GameState, k: Kingdom) => boolean; make: (s: GameState, k: Kingdom, rng: Rng) => void }

const noblesOf = (s: GameState, k: Kingdom) =>
  s.npcs.filter((n) => n.kingdomId === k.id && n.alive && n.status === "aktif" && n.age >= 16 && n.id !== k.rulerId);

const EVENTS: EventDef[] = [
  { id: "wabah", weight: 1.5, when: (s, k) => k.pop > 800, make: (s, k) => pushDecision(s, k, { kind: "peristiwa", title: "Wabah Menyerang", text: "Penyakit menyebar di perkampungan padat. Tabib istana meminta keputusan cepat.", options: [
    { label: "Karantina & obat (120 emas)", hint: "Emas −120, penduduk −1%, stabilitas −1", effects: [{ t: "res", key: "emas", d: -120 }, { t: "pop", pct: -0.01 }, { t: "stab", d: -1 }] },
    { label: "Doa massal di kuil", hint: "Penduduk −3%, gereja +4", effects: [{ t: "pop", pct: -0.03 }, { t: "faction", key: "gereja", d: 4 }] },
    { label: "Biarkan", hint: "Penduduk −5%, bahagia −6", effects: [{ t: "pop", pct: -0.05 }, { t: "happy", d: -6 }] },
  ] }) },
  { id: "panen", weight: 2, when: (s) => seasonOf(s.turn) === 2, make: (s, k) => pushDecision(s, k, { kind: "peristiwa", title: "Panen Raya", text: "Hasil panen melimpah di lumbung-lumbung desa. Bagaimana memanfaatkannya?", options: [
    { label: "Simpan di lumbung", hint: "Pangan +150", effects: [{ t: "res", key: "pangan", d: 150 }] },
    { label: "Pesta rakyat", hint: "Pangan +60, rakyat +6, bahagia +4", effects: [{ t: "res", key: "pangan", d: 60 }, { t: "faction", key: "rakyat", d: 6 }, { t: "happy", d: 4 }] },
    { label: "Jual surplus ke pedagang", hint: "Emas +200, saudagar +3", effects: [{ t: "res", key: "emas", d: 200 }, { t: "faction", key: "saudagar", d: 3 }] },
  ], defaultIdx: 0 }) },
  { id: "pedagang", weight: 2, when: () => true, make: (s, k) => pushDecision(s, k, { kind: "peristiwa", title: "Kafilah Pedagang Asing", text: "Kafilah besar singgah di perbatasan, membawa besi tempa dan barang langka.", options: [
    { label: "Beli 100 besi (140 emas)", hint: "Emas −140, besi +100", effects: [{ t: "res", key: "emas", d: -140 }, { t: "res", key: "besi", d: 100 }] },
    { label: "Pajaki kafilah", hint: "Emas +60, saudagar −4", effects: [{ t: "res", key: "emas", d: 60 }, { t: "faction", key: "saudagar", d: -4 }] },
    { label: "Biarkan lewat", hint: "Tidak ada efek", effects: [{ t: "msg", text: "Kafilah berlalu" }] },
  ] }) },
  { id: "skandal", weight: 1.5, when: (s, k) => noblesOf(s, k).some((n) => n.faction === "bangsawan"), make: (s, k, rng) => {
    const n = rng.pick(noblesOf(s, k).filter((x) => x.faction === "bangsawan"));
    pushDecision(s, k, { kind: "peristiwa", title: `Skandal ${n.name}`, text: `${n.name} kedapatan menggelapkan pajak dan menekan petani. Desas-desus menyebar di istana.`, options: [
      { label: "Denda & tegur keras", hint: "Emas +120, bangsawan −4, legitimasi +2", effects: [{ t: "res", key: "emas", d: 120 }, { t: "faction", key: "bangsawan", d: -4 }, { t: "legit", d: 2 }] },
      { label: "Tutupi skandal", hint: "Legitimasi −2, bangsawan +3", effects: [{ t: "legit", d: -2 }, { t: "faction", key: "bangsawan", d: 3 }] },
      { label: "Eksekusi", hint: "Faksi −8, kerabat marah, legitimasi naik", effects: [{ t: "npcAct", id: n.id, act: "eksekusi" }, { t: "legit", d: 3 }] },
    ], defaultIdx: 1 });
  } },
  { id: "bandit", weight: 2, when: () => true, make: (s, k) => pushDecision(s, k, { kind: "peristiwa", title: "Begal Menyerang Jalur Dagang", text: "Gerombolan begal menjarah kafilah di jalan raya kerajaan.", options: [
    { label: "Kirim pasukan (3% korban)", hint: "Pasukan −3%, prestise +3, saudagar +3", effects: [{ t: "army", pct: 0.03 }, { t: "prestige", d: 3 }, { t: "faction", key: "saudagar", d: 3 }] },
    { label: "Bayar uang jaminan 80 emas", hint: "Emas −80", effects: [{ t: "res", key: "emas", d: -80 }] },
    { label: "Abaikan", hint: "Emas −60, saudagar −4, bahagia −2", effects: [{ t: "res", key: "emas", d: -60 }, { t: "faction", key: "saudagar", d: -4 }, { t: "happy", d: -2 }] },
  ] }) },
  { id: "festival", weight: 1.5, when: (s, k) => k.res.emas >= 200, make: (s, k) => pushDecision(s, k, { kind: "peristiwa", title: "Usulan Festival Kerajaan", text: "Para penasihat mengusulkan festival besar untuk meningkatkan semangat rakyat.", options: [
    { label: "Adakan festival (150 emas)", hint: "Emas −150, bahagia +10, legitimasi +2", effects: [{ t: "res", key: "emas", d: -150 }, { t: "happy", d: 10 }, { t: "legit", d: 2 }] },
    { label: "Tolak", hint: "Tidak ada efek", effects: [{ t: "msg", text: "Festival ditolak" }] },
  ] }) },
  { id: "reruntuhan", weight: 1.2, when: (s, k) => k.res.emas >= 120, make: (s, k) => pushDecision(s, k, { kind: "peristiwa", title: "Reruntuhan Kuno Ditemukan", text: "Petualang menemukan reruntuhan kerajaan lama. Ada harta, tetapi juga bahaya.", options: [
    { label: "Danai ekspedisi (120 emas, peluang 55%)", hint: "Menang: emas +350, mana +20", effects: [{ t: "res", key: "emas", d: -120 }, { t: "gamble", p: 0.55, win: [{ t: "res", key: "emas", d: 350 }, { t: "res", key: "mana", d: 20 }], lose: [{ t: "army", pct: 0.02 }], winMsg: "Harta ditemukan!", loseMsg: "Ekspedisi disergap penjaga reruntuhan." }] },
    { label: "Abaikan", hint: "Tidak ada efek", effects: [{ t: "msg", text: "Reruntuhan ditinggalkan" }] },
  ] }) },
  { id: "kekeringan", weight: 1, when: (s) => seasonOf(s.turn) === 1, make: (s, k) => pushDecision(s, k, { kind: "peristiwa", title: "Kekeringan Panjang", text: "Hujan tak turun berminggu-minggu; sungai menyusut dan ladang retak.", options: [
    { label: "Bangun irigasi darurat (80 kayu, 60 emas)", hint: "Kayu −80, emas −60, pangan −40", effects: [{ t: "res", key: "kayu", d: -80 }, { t: "res", key: "emas", d: -60 }, { t: "res", key: "pangan", d: -40 }] },
    { label: "Biarkan", hint: "Pangan −200, bahagia −3", effects: [{ t: "res", key: "pangan", d: -200 }, { t: "happy", d: -3 }] },
  ], defaultIdx: 1 }) },
  { id: "utusan", weight: 1.5, when: (s) => aliveKingdoms(s).length > 1, make: (s, k, rng) => {
    const o = rng.pick(aliveKingdoms(s).filter((x) => x.id !== k.id));
    pushDecision(s, k, { kind: "diplomasi", title: `Utusan dari ${o.name}`, text: `Utusan ${o.name} tiba di istana membawa salam dan upeti kecil.`, options: [
      { label: "Jamuan megah (100 emas)", hint: `Emas −100, hubungan dengan ${o.name} +12, prestise +3`, effects: [{ t: "res", key: "emas", d: -100 }, { t: "rel", other: o.id, d: 12 }, { t: "prestige", d: 3 }] },
      { label: "Jamuan sederhana", hint: `Hubungan +4`, effects: [{ t: "rel", other: o.id, d: 4 }] },
      { label: "Usir dengan dingin", hint: `Hubungan −10, legitimasi +1`, effects: [{ t: "rel", other: o.id, d: -10 }, { t: "legit", d: 1 }] },
    ], defaultIdx: 1 });
  } },
  { id: "petani", weight: 3, when: (s, k) => k.taxRate >= 0.3, make: (s, k) => pushDecision(s, k, { kind: "peristiwa", title: "Petani Menolak Membayar Pajak", text: `Pajak ${Math.round(k.taxRate * 100)}% terlalu mencekik. Petani mengusir pemungut pajak dengan cangkul.`, options: [
    { label: "Turunkan pajak 5%", hint: "Pajak −5%, rakyat +8", effects: [{ t: "tax", d: -0.05 }, { t: "faction", key: "rakyat", d: 8 }] },
    { label: "Negosiasi (100 emas)", hint: "Emas −100, rakyat +4", effects: [{ t: "res", key: "emas", d: -100 }, { t: "faction", key: "rakyat", d: 4 }] },
    { label: "Tumpas pemberontakan", hint: "Pasukan −2%, stabilitas +4, rakyat −10, legitimasi −2", effects: [{ t: "army", pct: 0.02 }, { t: "stab", d: 4 }, { t: "faction", key: "rakyat", d: -10 }, { t: "legit", d: -2 }] },
  ], defaultIdx: 1 }) },
  { id: "gerejasihir", weight: 1.2, when: (s, k) => (k.factions.find((f) => f.key === "penyihir")?.influence ?? 0) > 7, make: (s, k) => pushDecision(s, k, { kind: "peristiwa", title: "Pendeta Berselisih dengan Penyihir", text: "Seorang pendeta menuduh penyihir istana menistakan ritual. Kedua faksi menuntut keputusan raja.", options: [
    { label: "Dukung gereja", hint: "Gereja +8, penyihir −8", effects: [{ t: "faction", key: "gereja", d: 8 }, { t: "faction", key: "penyihir", d: -8 }] },
    { label: "Dukung penyihir", hint: "Penyihir +8, gereja −8", effects: [{ t: "faction", key: "penyihir", d: 8 }, { t: "faction", key: "gereja", d: -8 }] },
    { label: "Damaikan (100 emas)", hint: "Emas −100, keduanya +3", effects: [{ t: "res", key: "emas", d: -100 }, { t: "faction", key: "gereja", d: 3 }, { t: "faction", key: "penyihir", d: 3 }] },
  ], defaultIdx: 2 }) },
  { id: "jabatan", weight: 1.5, when: (s, k) => OFFICE_KEYS.some((o) => !officeHolder(s, k, o)) && noblesOf(s, k).some((n) => !n.office && n.ambition > 55), make: (s, k, rng) => {
    const n = rng.pick(noblesOf(s, k).filter((x) => !x.office && x.ambition > 55));
    const o = rng.pick(OFFICE_KEYS.filter((x) => !officeHolder(s, k, x)));
    pushDecision(s, k, { kind: "peristiwa", title: `${n.name} Meminta Jabatan`, text: `${n.name} (${FACTIONS[n.faction].name}, ambisi ${n.ambition}) secara terbuka meminta kursi ${OFFICES[o].name}.`, options: [
      { label: `Angkat sebagai ${OFFICES[o].name}`, hint: "Loyalitas +10 (+4 bila sefaksi)", effects: [{ t: "npcAct", id: n.id, act: `jabatan:${o}` }] },
      { label: "Tolak", hint: `Faksinya −3`, effects: [{ t: "faction", key: n.faction, d: -3 }] },
    ] });
  } },
];

export function eventTick(s: GameState, rng: Rng) {
  const k = getPlayer(s);
  if (!k.alive || s.decisions.filter((d) => d.kingdomId === k.id).length >= 4) return;
  if (!rng.chance(0.3)) return;
  const pool = EVENTS.filter((e) => e.when(s, k));
  if (!pool.length) return;
  let roll = rng.next() * sum(pool.map((e) => e.weight));
  for (const e of pool) {
    roll -= e.weight;
    if (roll <= 0) { e.make(s, k, rng); return; }
  }
}

/* ---------- proposal & tekanan AI kepada pemain ---------- */
export function proposalDecision(s: GameState, ai: Kingdom, kind: "dagang" | "aliansi" | "damai" | "upeti") {
  const p = getPlayer(s);
  if (s.decisions.some((d) => d.kingdomId === p.id && d.title.includes(ai.name) && d.kind === "diplomasi" && d.title.includes(kind === "upeti" ? "Ultimatum" : kind === "damai" ? "Damai" : kind === "dagang" ? "Dagang" : "Aliansi"))) return;
  if (kind === "dagang") pushDecision(s, p, { kind: "diplomasi", title: `Tawaran Dagang dari ${ai.name}`, text: `${ai.name} ingin membuka jalur dagang resmi.`, options: [
    { label: "Terima perjanjian dagang", hint: "Pendapatan dagang +14/bulan, saudagar +4", effects: [{ t: "relStatus", other: ai.id, status: "dagang" }, { t: "rel", other: ai.id, d: 8 }, { t: "faction", key: "saudagar", d: 4 }] },
    { label: "Tolak", hint: "Hubungan −3", effects: [{ t: "rel", other: ai.id, d: -3 }] },
  ] });
  if (kind === "aliansi") pushDecision(s, p, { kind: "diplomasi", title: `Tawaran Aliansi dari ${ai.name}`, text: `${ai.name} menawarkan aliansi pertahanan. Sekutu mengirim 25% pasukannya saat Anda diserang.`, options: [
    { label: "Terima aliansi", hint: "Hubungan +15, prestise +5", effects: [{ t: "relStatus", other: ai.id, status: "aliansi" }, { t: "rel", other: ai.id, d: 15 }, { t: "prestige", d: 5 }] },
    { label: "Tolak halus", hint: "Hubungan −3", effects: [{ t: "rel", other: ai.id, d: -3 }] },
  ] });
  if (kind === "damai") pushDecision(s, p, { kind: "diplomasi", title: `Tawaran Damai dari ${ai.name}`, text: `${ai.name} lelah berperang dan menawarkan gencatan senjata 12 bulan.`, options: [
    { label: "Terima damai", hint: "Perang berakhir, kelelahan perang hilang", effects: [{ t: "peace", target: ai.id }] },
    { label: "Tolak, lanjutkan perang", hint: "Perang berlanjut", effects: [{ t: "msg", text: "Perang berlanjut" }] },
  ], defaultIdx: 1 });
  if (kind === "upeti") pushDecision(s, p, { kind: "diplomasi", title: `Ultimatum dari ${ai.name}`, text: `${ai.name} yang jauh lebih kuat menuntut upeti 150 emas. Jika menolak, perang mungkin pecah.`, options: [
    { label: "Bayar upeti 150 emas", hint: "Emas −150, hubungan +10, legitimasi −2", effects: [{ t: "res", key: "emas", d: -150 }, { t: "rel", other: ai.id, d: 10 }, { t: "legit", d: -2 }] },
    { label: "Tolak dengan hormat", hint: "Hubungan −25, legitimasi +1", effects: [{ t: "rel", other: ai.id, d: -25 }, { t: "legit", d: 1 }] },
    { label: "Tolak dan siaga perang", hint: "Hubungan −35, prestise +2", effects: [{ t: "rel", other: ai.id, d: -35 }, { t: "prestige", d: 2 }] },
  ], defaultIdx: 1 });
}

/* ---------- mata-mata AI ---------- */
export function aiSpy(s: GameState, ai: Kingdom, rng: Rng) {
  const p = getPlayer(s);
  const intel = officeHolder(s, p, "intel");
  const caught = rng.chance(clamp(0.25 + (intel ? intel.intrigue / 200 : 0) + p.buildings.intel * 0.1, 0.1, 0.9));
  if (caught) {
    getRel(s, ai.id, p.id).score -= 15;
    addLog(s, p.id, "diplomasi", `Mata-mata ${ai.name} tertangkap! Hubungan memburuk (−15).`, 1, `Peluang tertangkap = 0,25 + intrigue kepala intelijen/200 + 0,1×dinas intelijen.`);
    return;
  }
  const roll = rng.next();
  if (roll < 0.35) {
    const amt = rng.int(80, 150);
    p.res.emas = Math.max(0, p.res.emas - amt);
    addLog(s, p.id, "diplomasi", `Kas kerajaan dicuri ${amt} emas oleh pelaku misterius (dugaan: ${ai.name}).`, 1);
  } else if (roll < 0.7) {
    const fk = rng.pick(p.factions);
    adjustFaction(p, fk.key, -6);
    adjustUnrest(p, fk.key, 10);
    addLog(s, p.id, "diplomasi", `Hasutan misterius mengguncang faksi ${FACTIONS[fk.key].name} (−6 loyalitas, kerusuhan +10).`, 1);
  } else {
    p.res.pangan = Math.max(0, p.res.pangan * 0.92);
    addLog(s, p.id, "diplomasi", `Sabotase misterius membakar sebagian lumbung (pangan −8%).`, 1);
  }
}

export { RES_META, getKingdom };

export function haremDecision(s: GameState, k: Kingdom, fav: Npc, rival: Npc) {
  pushDecision(s, k, {
    kind: "keluarga", title: `Cemburu di Istana: ${rival.name}`, expires: 4,
    text: `${rival.name} terang-terangan iri pada kedekatan Anda dengan ${fav.name}. Para dayang mulai berbisik, dan keluarga asal kedua pihak menunggu sikap Anda.`,
    options: [
      { label: `Berpihak pada ${fav.name}`, hint: `Kasih ${fav.name} +6, ${rival.name} -8, faksi ${rival.faction} -3`, effects: [{ t: "bond", id: fav.id, kasih: 6 }, { t: "bond", id: rival.id, kasih: -8, percaya: -4 }, { t: "faction", key: rival.faction, d: -3 }] },
      { label: `Hibur ${rival.name} dengan kunjungan pribadi`, hint: `Kasih ${rival.name} +10, ${fav.name} -4`, effects: [{ t: "bond", id: rival.id, kasih: 10 }, { t: "bond", id: fav.id, kasih: -4 }] },
      { label: "Hadiah adil untuk keduanya (150 emas)", hint: "Emas -150, kasih keduanya naik", effects: [{ t: "res", key: "emas", d: -150 }, { t: "bond", id: fav.id, kasih: 3 }, { t: "bond", id: rival.id, kasih: 5 }] },
      { label: "Abaikan", hint: "Kecemburuan membusuk, percaya keduanya turun", effects: [{ t: "bond", id: rival.id, percaya: -6 }, { t: "bond", id: fav.id, percaya: -2 }] },
    ],
    defaultIdx: 3,
  });
}
