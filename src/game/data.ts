import type {
  AdvClass, CultureKey, BuildingKey, FactionKey, MonsterKey, OfficeKey, Personality, ResKey, Resources, TraitKey,
  UnitClass, UnitKey, DeptKey,
} from "./types";

export const SEASONS = ["Musim Semi", "Musim Panas", "Musim Gugur", "Musim Dingin"];
export const SEASON_FOOD = [1.0, 1.25, 1.5, 0.35];

export const RES_META: Record<ResKey, { name: string; icon: string; price: number }> = {
  emas: { name: "Emas", icon: "res-emas", price: 1 },
  pangan: { name: "Pangan", icon: "res-pangan", price: 2 },
  kayu: { name: "Kayu", icon: "res-kayu", price: 2.5 },
  batu: { name: "Batu", icon: "res-batu", price: 3 },
  besi: { name: "Besi", icon: "res-besi", price: 6 },
  mana: { name: "Mana", icon: "res-mana", price: 10 },
};

export interface BuildingDef {
  name: string;
  icon: string;
  desc: string;
  effect: string;
  cost: Partial<Resources>;
  time: number;
  max: number;
  req?: { b: BuildingKey; lvl: number };
}

export const BUILDINGS: Record<BuildingKey, BuildingDef> = {
  ladang: { name: "Ladang", icon: "res-pangan", desc: "Sawah dan kebun yang memberi makan rakyat.", effect: "+30 pangan × faktor musim / bulan", cost: { emas: 60, kayu: 40 }, time: 1, max: 20 },
  hutan: { name: "Penebang Kayu", icon: "res-kayu", desc: "Pondok penebang di hutan kerajaan.", effect: "+22 kayu / bulan", cost: { emas: 50 }, time: 1, max: 12 },
  tambangBatu: { name: "Tambang Batu", icon: "res-batu", desc: "Batu untuk tembok dan bangunan megah.", effect: "+18 batu / bulan", cost: { emas: 70, kayu: 30 }, time: 2, max: 10 },
  tambangBesi: { name: "Tambang Besi", icon: "res-besi", desc: "Besi untuk senjata dan zirah.", effect: "+10 besi / bulan", cost: { emas: 100, kayu: 40, batu: 30 }, time: 2, max: 8 },
  pasar: { name: "Pasar", icon: "b-pasar", desc: "Pusat dagang yang menarik pajak dan saudagar.", effect: "+6% pajak, +10 emas / bulan, harga dagang lebih baik", cost: { emas: 120, kayu: 60, batu: 20 }, time: 2, max: 10 },
  rumah: { name: "Perumahan", icon: "b-rumah", desc: "Kampung baru agar penduduk bisa bertambah.", effect: "+400 kapasitas penduduk", cost: { emas: 80, kayu: 60, batu: 20 }, time: 1, max: 15 },
  barak: { name: "Barak", icon: "b-barak", desc: "Tempat pelatihan prajurit reguler.", effect: "Buka milisi/tombak/pemanah, +200 kapasitas pasukan", cost: { emas: 150, kayu: 80, batu: 50 }, time: 2, max: 8 },
  istal: { name: "Istal Kuda Perang", icon: "u-kavaleri", desc: "Kandang kuda perang untuk kavaleri.", effect: "Lv1 buka kavaleri, Lv2 buka ksatria", cost: { emas: 200, kayu: 100, batu: 40 }, time: 3, max: 4, req: { b: "barak", lvl: 1 } },
  bengkel: { name: "Bengkel Pengepungan", icon: "u-pengepung", desc: "Membuat ketapel dan menara pengepung.", effect: "Buka unit pengepung (meruntuhkan benteng)", cost: { emas: 250, kayu: 120, batu: 80, besi: 40 }, time: 3, max: 3, req: { b: "barak", lvl: 2 } },
  tembok: { name: "Tembok & Benteng", icon: "b-tembok", desc: "Pertahanan ibu kota terhadap serbuan.", effect: "+80 HP benteng, +12% pertahanan per level", cost: { emas: 180, batu: 150, kayu: 40 }, time: 3, max: 6 },
  kuil: { name: "Kuil", icon: "b-kuil", desc: "Tempat ibadah penenang hati rakyat.", effect: "+3 kebahagiaan, +pengaruh gereja, +legitimasi", cost: { emas: 150, batu: 80 }, time: 2, max: 8 },
  menara: { name: "Menara Sihir", icon: "f-penyihir", desc: "Akademi sihir kerajaan.", effect: "+8 mana / bulan, buka penyihir tempur", cost: { emas: 280, batu: 120, kayu: 40 }, time: 4, max: 5 },
  guildHall: { name: "Aula Guild Petualang", icon: "b-guild", desc: "Markas para petualang dan papan misi.", effect: "+3 slot petualang, papan misi lebih besar", cost: { emas: 180, kayu: 100, batu: 40 }, time: 3, max: 5 },
  intel: { name: "Dinas Intelijen", icon: "b-intel", desc: "Jaringan mata-mata dan pengintai istana.", effect: "+7% deteksi komplot, operasi mata-mata lebih berhasil", cost: { emas: 200, kayu: 40, batu: 40 }, time: 3, max: 4 },
  istana: { name: "Perluasan Istana", icon: "f-bangsawan", desc: "Istana yang lebih megah dan berwibawa.", effect: "+300 kapasitas penduduk, +2 legitimasi, +3 target kekuasaan", cost: { emas: 400, batu: 250, kayu: 100 }, time: 5, max: 4 },
  monumen: { name: "Monumen Agung", icon: "b-monumen", desc: "Keajaiban dunia yang mengabadikan dinasti.", effect: "+3 prestise / bulan", cost: { emas: 900, batu: 600, kayu: 200, besi: 80 }, time: 8, max: 3, req: { b: "istana", lvl: 2 } },
  sekolah: { name: "Sekolah Istana", icon: "b-sekolah", desc: "Akademi bagi anak bangsawan dan rakyat berbakat.", effect: "+1,5% pajak (melek huruf), pendidikan anak +20% lebih cepat", cost: { emas: 200, kayu: 80, batu: 60 }, time: 3, max: 5 },
  balaiObat: { name: "Balai Pengobatan", icon: "b-obat", desc: "Tabib, apotek, dan bangsal perawatan.", effect: "+8% pertumbuhan penduduk, risiko sakit dan usia lebih rendah, persalinan lebih aman", cost: { emas: 180, kayu: 60, batu: 40 }, time: 2, max: 4 },
  perpustakaan: { name: "Perpustakaan Kerajaan", icon: "b-perpus", desc: "Naskah, peta, dan arsip rahasia.", effect: "+3 mana/bulan, laporan intelijen +2% akurat", cost: { emas: 240, kayu: 100, batu: 80 }, time: 3, max: 4, req: { b: "sekolah", lvl: 1 } },
};

export interface UnitDef {
  name: string;
  icon: string;
  cls: UnitClass;
  atk: number;
  def: number;
  cost: Partial<Resources>;
  upkeep: number;
  desc: string;
  req?: { b: BuildingKey; lvl: number };
}

export const UNITS: Record<UnitKey, UnitDef> = {
  milisi: { name: "Milisi", icon: "u-milisi", cls: "infanteri", atk: 4, def: 3, cost: { emas: 20, pangan: 5, kayu: 5 }, upkeep: 0.5, desc: "Petani bersenjata. Murah, lemah." },
  tombak: { name: "Pasukan Tombak", icon: "u-tombak", cls: "tombak", atk: 5, def: 7, cost: { emas: 40, besi: 5, kayu: 10 }, upkeep: 0.8, desc: "Tembok hidup, ampuh melawan kavaleri.", req: { b: "barak", lvl: 1 } },
  pemanah: { name: "Pemanah", icon: "u-pemanah", cls: "pemanah", atk: 8, def: 2, cost: { emas: 35, kayu: 15 }, upkeep: 0.8, desc: "Menghujani tombak & infanteri dari jauh.", req: { b: "barak", lvl: 1 } },
  kavaleri: { name: "Kavaleri", icon: "u-kavaleri", cls: "kavaleri", atk: 13, def: 7, cost: { emas: 90, besi: 15, pangan: 10 }, upkeep: 1.8, desc: "Menyapu pemanah & penyihir.", req: { b: "istal", lvl: 1 } },
  ksatria: { name: "Ksatria Lapis Baja", icon: "u-ksatria", cls: "kavaleri", atk: 22, def: 18, cost: { emas: 180, besi: 40, pangan: 10 }, upkeep: 3.2, desc: "Pasukan elit berat. Mahal tapi tangguh.", req: { b: "istal", lvl: 2 } },
  penyihir: { name: "Penyihir Tempur", icon: "u-penyihir", cls: "sihir", atk: 34, def: 3, cost: { emas: 150, mana: 25 }, upkeep: 3, desc: "Sihir menembus zirah & benteng.", req: { b: "menara", lvl: 1 } },
  pengepung: { name: "Mesin Pengepung", icon: "u-pengepung", cls: "siege", atk: 25, def: 2, cost: { emas: 200, kayu: 60, besi: 30 }, upkeep: 3, desc: "Meruntuhkan tembok musuh.", req: { b: "bengkel", lvl: 1 } },
};

export const CLASS_NAME: Record<UnitClass, string> = {
  infanteri: "Infanteri", tombak: "Tombak", pemanah: "Pemanah", kavaleri: "Kavaleri", sihir: "Sihir", siege: "Pengepung",
};

// Bonus/penalti pengali serangan: COUNTER[penyerang][sasaran]
export const COUNTER: Record<UnitClass, Partial<Record<UnitClass, number>>> = {
  infanteri: { pemanah: 0.25, sihir: 0.25, kavaleri: -0.2, tombak: -0.1 },
  tombak: { kavaleri: 0.6, infanteri: 0.1, siege: 0.1 },
  pemanah: { tombak: 0.3, infanteri: 0.2, kavaleri: -0.1, siege: 0.2 },
  kavaleri: { pemanah: 0.45, sihir: 0.35, siege: 0.4, tombak: -0.35, infanteri: 0.1 },
  sihir: { infanteri: 0.15, tombak: 0.15, pemanah: 0.15, kavaleri: 0.25, sihir: 0.1, siege: 0.15 },
  siege: { infanteri: -0.25, tombak: -0.25, pemanah: -0.25, kavaleri: -0.25, sihir: -0.25, siege: -0.1 },
};

export interface FactionDef {
  name: string;
  icon: string;
  color: string;
  base: number;
  desc: string;
  wants: string[];
}

export const FACTIONS: Record<FactionKey, FactionDef> = {
  bangsawan: { name: "Bangsawan", icon: "f-bangsawan", color: "#a78bfa", base: 22, desc: "Tuan tanah dan keluarga kuno. Menginginkan hak istimewa dan raja yang tidak terlalu kuat.", wants: ["Pajak rendah", "Kekuasaan raja tidak terlalu terpusat (<70)", "Jabatan istana", "Tidak ada darurat militer"] },
  militer: { name: "Militer", icon: "f-militer", color: "#f87171", base: 12, desc: "Jenderal dan prajurit. Setia pada raja yang membayar gaji dan memberi kemenangan.", wants: ["Gaji dibayar penuh", "Panglima ditunjuk", "Anggaran pasukan besar", "Wajib militer"] },
  gereja: { name: "Gereja & Pendeta", icon: "f-gereja", color: "#fbbf24", base: 10, desc: "Penjaga moral dan legitimasi ilahi. Tidak suka sihir yang terlalu dominan.", wants: ["Kuil cukup (1 per 700 jiwa)", "Imam Agung ditunjuk", "Sihir tidak dominan", "Tidak ada darurat militer"] },
  saudagar: { name: "Saudagar", icon: "f-saudagar", color: "#34d399", base: 10, desc: "Pedagang dan pemilik modal. Menginginkan pajak ringan, jalur dagang, dan perdamaian.", wants: ["Pajak ≤ 20%", "Mitra dagang", "Pasar", "Perdamaian"] },
  rakyat: { name: "Rakyat Jelata", icon: "f-rakyat", color: "#60a5fa", base: 28, desc: "Petani dan pengrajin. Loyalitas mengikuti kebahagiaan dan perut kenyang.", wants: ["Pangan cukup", "Pajak ringan", "Tanpa wajib militer", "Aman dari monster"] },
  penyihir: { name: "Persekutuan Penyihir", icon: "f-penyihir", color: "#22d3ee", base: 6, desc: "Pemegang rahasia mana. Sedikit tapi berbahaya jika dimusuhi.", wants: ["Menara sihir", "Mana melimpah", "Gereja tidak dominan"] },
};

export const OFFICES: Record<OfficeKey, { name: string; icon: string; skill: "admin" | "martial" | "intrigue" | "charisma"; faction: FactionKey; desc: string }> = {
  bendahara: { name: "Bendahara Kerajaan", icon: "o-bendahara", skill: "admin", faction: "saudagar", desc: "Mengurus kas. Skill administrasi menaikkan pajak dan menekan korupsi." },
  panglima: { name: "Panglima Perang", icon: "o-panglima", skill: "martial", faction: "militer", desc: "Memimpin pasukan. Skill militer menaikkan kekuatan tempur & setia-nya militer." },
  intel: { name: "Kepala Intelijen", icon: "o-intel", skill: "intrigue", faction: "bangsawan", desc: "Membongkar komplot dan mengatur mata-mata." },
  imam: { name: "Imam Agung", icon: "o-imam", skill: "charisma", faction: "gereja", desc: "Penasihat spiritual. Menaikkan legitimasi dan meredam kerusuhan." },
  duta: { name: "Duta Besar", icon: "o-duta", skill: "charisma", faction: "bangsawan", desc: "Juru runding. Menambah peluang diplomasi diterima." },
};

export const TRAITS: Record<TraitKey, { name: string; desc: string; mods: Partial<Record<"admin" | "martial" | "intrigue" | "charisma" | "loyalty" | "ambition" | "greed" | "honor", number>> }> = {
  setia: { name: "Setia", desc: "Sulit berkhianat.", mods: { loyalty: 20, honor: 15, ambition: -10 } },
  ambisius: { name: "Ambisius", desc: "Haus kekuasaan.", mods: { ambition: 30, loyalty: -8 } },
  serakah: { name: "Serakah", desc: "Mudah disuap, suka korupsi.", mods: { greed: 30, honor: -10 } },
  bijak: { name: "Bijak", desc: "Pandai mengelola.", mods: { admin: 18, intrigue: 5 } },
  kejam: { name: "Kejam", desc: "Tanpa belas kasih.", mods: { honor: -18, martial: 6, ambition: 6 } },
  pemberani: { name: "Pemberani", desc: "Hebat di medan perang.", mods: { martial: 18 } },
  licik: { name: "Licik", desc: "Ahli intrik dan tipu daya.", mods: { intrigue: 22, honor: -10 } },
  saleh: { name: "Saleh", desc: "Taat dan jujur.", mods: { honor: 22, greed: -18 } },
  pemalas: { name: "Pemalas", desc: "Kurang cakap bekerja.", mods: { admin: -15, ambition: -10 } },
  karismatik: { name: "Karismatik", desc: "Dicintai banyak orang.", mods: { charisma: 22 } },
};

export const KIN_LABEL: Record<string, string> = {
  penguasa: "Penguasa", pasangan: "Permaisuri", selir: "Selir", anak: "Anak Penguasa", saudara: "Saudara Penguasa",
  sepupu: "Sepupu Penguasa", keluarga: "Kerabat Kerajaan", abdi: "Pejabat / Abdi",
};

export interface MonsterDef {
  name: string;
  icon: string;
  power: number;
  growth: number;
  weight: number;
  minTurn: number;
  desc: string;
  loot: Partial<Resources>;
  raid: { emas?: number; pangan?: number; kayu?: number; batu?: number; pop: number; stab: number; fort?: number; burn?: boolean };
}

export const MONSTERS: Record<MonsterKey, MonsterDef> = {
  goblin: { name: "Gerombolan Goblin", icon: "m-goblin", power: 40, growth: 0.02, weight: 5, minTurn: 0, desc: "Perampok kecil yang cepat beranak.", loot: { emas: 60, besi: 5 }, raid: { emas: 40, pangan: 30, pop: 0.002, stab: 0.5 } },
  serigala: { name: "Kawanan Serigala Iblis", icon: "m-serigala", power: 70, growth: 0.025, weight: 4, minTurn: 0, desc: "Memangsa ternak dan petani.", loot: { pangan: 60, emas: 40 }, raid: { pangan: 60, pop: 0.005, stab: 1 } },
  troll: { name: "Troll Jembatan", icon: "m-troll", power: 130, growth: 0.02, weight: 2, minTurn: 10, desc: "Menghancurkan jalur batu dan kayu.", loot: { batu: 80, emas: 100 }, raid: { batu: 60, kayu: 60, pop: 0.003, stab: 2 } },
  kerangka: { name: "Legiun Kerangka", icon: "m-kerangka", power: 180, growth: 0.02, weight: 2, minTurn: 16, desc: "Mayat bangkit dari reruntuhan kuno.", loot: { mana: 40, emas: 120 }, raid: { pop: 0.005, stab: 4, emas: 40 } },
  orc: { name: "Pasukan Perang Orc", icon: "m-orc", power: 230, growth: 0.025, weight: 2, minTurn: 22, desc: "Pasukan besar penghancur dinding.", loot: { emas: 220, besi: 30 }, raid: { emas: 80, pangan: 60, pop: 0.012, stab: 3, fort: 15 } },
  golem: { name: "Golem Reruntuhan", icon: "m-golem", power: 320, growth: 0.015, weight: 1, minTurn: 30, desc: "Penjaga batu raksasa yang terbangun.", loot: { batu: 200, besi: 60, mana: 40 }, raid: { batu: 80, pop: 0.004, stab: 2, fort: 20 } },
  naga: { name: "Naga Muda", icon: "m-naga", power: 700, growth: 0.015, weight: 0.6, minTurn: 48, desc: "Penguasa langit penyembur api. Ancaman terbesar.", loot: { emas: 900, mana: 120, besi: 80 }, raid: { emas: 200, pangan: 120, pop: 0.025, stab: 6, fort: 30, burn: true } },
};



export interface AiKingdomDef {
  name: string;
  house: string;
  culture: CultureKey;
  color: string;
  personality: Personality;
  desc: string;
}

export const AI_KINGDOMS: AiKingdomDef[] = [
  { name: "Perlamoor", house: "Pearlmoor", culture: "tidehaven", color: "#14b8a6", personality: "pedagang", desc: "Kota pelabuhan berkanal mutiara. Kaya dari bea cukai dan hutang orang lain; lebih suka menyewa pedang daripada mengangkatnya sendiri." },
  { name: "Zahrakand", house: "Sunscar", culture: "emberfall", color: "#ef4444", personality: "agresif", desc: "Sultanat gurun berapi. Ksatria matahari mereka memandang setiap tetangga yang lemah sebagai lumbung berikutnya." },
  { name: "Solenne", house: "Lumenclere", culture: "dawnbringer", color: "#e5e7eb", personality: "religius", desc: "Teokrasi katedral putih. Mudah bersekutu dengan yang seiman, dan curiga pada setiap penyihir." },
  { name: "Thornveil", house: "Nightshade", culture: "thornwood", color: "#8b5cf6", personality: "licik", desc: "Negeri menara duri tempat kutukan halus lebih sering dipakai daripada pedang. Mata-mata mereka hadir di setiap jamuan." },
  { name: "Falkenrath", house: "Falkenrath", culture: "ravenholt", color: "#f59e0b", personality: "defensif", desc: "Kadipaten benteng besi di utara. Jarang menyerang, tetapi gerbang bajanya belum pernah jatuh." },
];

export const PERSONALITY: Record<Personality, { name: string; rules: string[]; aggr: number }> = {
  pemain: { name: "Pemain", rules: [], aggr: 1 },
  agresif: { name: "Agresif", aggr: 1.6, rules: [
    "JIKA kekuatan sendiri > 1,3× tetangga DAN hubungan < 10 DAN tidak sedang perang MAKA nyatakan perang (4%/bulan).",
    "JIKA kekuatan sendiri > 1,8× pemain DAN hubungan < 20 MAKA kirim ultimatum upeti.",
    "JIKA emas > 400 DAN kekuatan < target MAKA rekrut pasukan (35% kas).",
  ] },
  pedagang: { name: "Pedagang", aggr: 0.8, rules: [
    "JIKA hubungan ≥ 10 DAN status damai MAKA tawarkan perjanjian dagang (8%/bulan).",
    "JIKA sedang terancam DAN emas > 500 MAKA sewa tentara bayaran terbaik.",
    "JIKA hubungan ≥ 45 MAKA tawarkan aliansi dagang.",
  ] },
  religius: { name: "Religius", aggr: 1.0, rules: [
    "JIKA hubungan ≥ 45 MAKA tawarkan aliansi suci (3%/bulan).",
    "JIKA kuil < pop/700 MAKA bangun kuil lebih dulu.",
    "JIKA hubungan < -50 DAN kekuatan > 1,6× MAKA nyatakan perang suci (2%).",
  ] },
  licik: { name: "Licik", aggr: 1.1, rules: [
    "JIKA lawan lebih lemah dari 1,5× DAN hubungan < -10 MAKA nyatakan perang (2%).",
    "JIKA acak < 5%/bulan MAKA kirim mata-mata ke pemain (sabotase / curi emas).",
    "JIKA dinas intelijen > 0 MAKA peluang mata-mata naik.",
  ] },
  defensif: { name: "Defensif", aggr: 1.3, rules: [
    "JIKA benteng < target MAKA bangun tembok lebih dulu.",
    "JIKA hubungan ≥ 45 MAKA tawarkan aliansi pertahanan.",
    "JIKA hubungan < -50 DAN kekuatan > 1,6× MAKA nyatakan perang (2%).",
  ] },
};

export const BUILD_PRIORITY: Record<Personality, [BuildingKey, number][]> = {
  pemain: [],
  agresif: [["ladang", 4], ["barak", 3], ["rumah", 2], ["tambangBesi", 2], ["istal", 2], ["tembok", 2], ["bengkel", 1], ["pasar", 1], ["kuil", 1], ["intel", 1], ["guildHall", 1]],
  pedagang: [["ladang", 3], ["pasar", 4], ["rumah", 3], ["barak", 1], ["kuil", 1], ["tembok", 1], ["guildHall", 2], ["intel", 1], ["istana", 2], ["monumen", 1]],
  religius: [["ladang", 3], ["kuil", 4], ["rumah", 2], ["barak", 2], ["pasar", 1], ["tembok", 1], ["istana", 2], ["monumen", 1]],
  licik: [["ladang", 3], ["intel", 3], ["menara", 2], ["pasar", 2], ["barak", 2], ["rumah", 2], ["guildHall", 1], ["tembok", 1]],
  defensif: [["ladang", 3], ["tembok", 4], ["barak", 3], ["rumah", 2], ["tambangBatu", 2], ["kuil", 1], ["pasar", 1], ["istal", 1]],
};


// gaji per prajurit per bulan (dikali faktor kualitas)
export const MERC_PER_HEAD: Record<UnitKey, number> = {
  milisi: 0.35, tombak: 0.5, pemanah: 0.5, kavaleri: 1.2, ksatria: 2, penyihir: 2.5, pengepung: 2.2,
};

export const ADV_CLASSES: Record<AdvClass, { name: string; icon: string; mult: number }> = {
  pendekar: { name: "Pendekar", icon: "adv-pendekar", mult: 1.1 },
  pemanah: { name: "Pemanah", icon: "u-pemanah", mult: 1.0 },
  penyihir: { name: "Penyihir", icon: "u-penyihir", mult: 1.15 },
  pendeta: { name: "Pendeta", icon: "adv-pendeta", mult: 0.8 },
  pencuri: { name: "Pengintai", icon: "adv-pencuri", mult: 0.9 },
};
export const RANKS = ["F", "E", "D", "C", "B", "A", "S"];
export const rankOf = (level: number) => RANKS[Math.min(RANKS.length - 1, Math.floor((level - 1) / 2))];

export const QUEST_TEMPLATES = {
  ekspedisi: [
    { title: "Jelajah Reruntuhan Kuno", desc: "Cari harta dan artefak di reruntuhan kerajaan lama." },
    { title: "Ekspedisi Gua Kristal", desc: "Gua penuh kristal mana, dihuni makhluk berbahaya." },
    { title: "Rampas Makam Raja Tua", desc: "Harta makam menanti, begitu pula kutukannya." },
  ],
  kawal: [
    { title: "Kawal Kafilah Dagang", desc: "Lindungi pedagang dari begal di jalur gunung." },
    { title: "Antar Surat Rahasia", desc: "Surat penting harus tiba tanpa dicegat mata-mata." },
  ],
  herbal: [
    { title: "Kumpulkan Herbal Langka", desc: "Tanaman obat di rawa sangat berharga bagi tabib istana." },
    { title: "Berburu Rusa Hutan", desc: "Daging segar untuk lumbung kerajaan." },
  ],
  selidik: [
    { title: "Selidiki Desas-desus Istana", desc: "Telusuri bisik-bisik tentang persekongkolan di balik tirai." },
  ],
  selamatkan: [
    { title: "Selamatkan Desa dari Perampok", desc: "Rakyat menjerit, para perampok menguasai dusun perbatasan." },
  ],
} as const;

export interface DeptDef { name: string; icon: string; head: string; desc: string; per: string; max: number }
export const DEPTS: Record<DeptKey, DeptDef> = {
  kepala: { name: "Kepala Rumah Tangga", icon: "d-kepala", head: "Kepala Rumah Tangga", desc: "Pucuk struktur pelayan. Mengatur jadwal, dapur, dan gudang istana.", per: "Biaya istana -4% per tingkat, kesetiaan pelayan naik, laporan lebih akurat.", max: 4 },
  dayang: { name: "Dayang dan Pengasuh", icon: "d-dayang", head: "Kepala Dayang", desc: "Dekat dengan para selir, anak-anak, dan gosip ruang dalam.", per: "Kabar gosip tiap bulan, kecemburuan selir tumbuh 10% lebih lambat, deteksi komplot +1,5%.", max: 4 },
  tabib: { name: "Tabib Istana", icon: "d-tabib", head: "Tabib Kepala", desc: "Ramuan, bidan, dan perawatan keluarga kerajaan.", per: "Risiko sakit dan usia -10%, persalinan lebih aman.", max: 4 },
  guru: { name: "Guru dan Pustakawan", icon: "d-guru", head: "Guru Besar", desc: "Pendidik bagi anak-anak istana.", per: "Pendidikan anak +20% lebih cepat.", max: 4 },
  pengawal: { name: "Pengawal Pribadi", icon: "d-pengawal", head: "Kapten Pengawal", desc: "Ksatria yang menjaga kamar dan koridor.", per: "Peluang racun -7%, pertahanan istana saat kudeta +6.", max: 4 },
  dapur: { name: "Dapur dan Pencicip", icon: "d-dapur", head: "Kepala Juru Masak", desc: "Juru masak, pencicip, dan penjaga gudang makanan.", per: "Peluang racun berhasil -8% per tingkat.", max: 4 },
  kurir: { name: "Kurir dan Pembawa Pesan", icon: "d-kurir", head: "Kepala Kurir", desc: "Jaringan penunggang cepat dan merpati pembawa surat.", per: "Laporan agen +3% akurat, deteksi komplot +2%, kapasitas agen +1 per 2 tingkat, misi lebih cepat di tingkat 2+.", max: 4 },
};
