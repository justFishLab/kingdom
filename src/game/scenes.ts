import { getNpc } from "./calc";
import { OFFICES } from "./data";
import type { FaceGene } from "./faces";
import { SKILL_LABEL } from "./interactions";
import { givenOf } from "./names";
import type {
  CoreRow, CrownKind, CultureKey, Emotion, FactionKey, GameState, IntelReport, Kingdom, MissionKind, Npc, OfficeKey, Scene, SceneBeat,
  SceneCast, SceneSetting, Skill, Tempo, TraitKey,
} from "./types";
import { nid, type Rng } from "./util";

export interface Person {
  id: number;
  name: string;
  gender: "L" | "P";
  age: number;
  culture: CultureKey;
  face: FaceGene;
  epithet?: string;
  faction?: FactionKey;
}

export function castOf(p: Person, role: string, crown: CrownKind | null = null): SceneCast {
  return { id: p.id, name: p.name, epithet: p.epithet ?? "", gender: p.gender, age: p.age, culture: p.culture, faction: p.faction, role, face: p.face, crown };
}

const PLACE: Record<SceneSetting, string> = {
  tahta: "Ruang Takhta", taman: "Taman Istana", kamar: "Kamar Peristirahatan", koridor: "Koridor Timur", perjamuan: "Ruang Perjamuan",
  sekolah: "Ruang Belajar", penjara: "Ruang Tahanan", aula: "Aula Besar", rahasia: "Ruang Kerja Rahasia", tabib: "Balai Tabib",
};

interface C {
  s: GameState;
  rng: Rng;
  k: Kingdom;
  R: Npc;
  N: Npc;
  reg: "resmi" | "hangat" | "akrab";
  r: string;
  n: string;
  ym: string;
  aku: string;
}

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const pct = (x: number) => `${Math.round(x * 100)}%`;
const row = (label: string, value: string, note?: string, tone?: CoreRow["tone"]): CoreRow => ({ label, value, note, tone });
const nar = (text: string, emo: Emotion = "netral", tempo: Tempo = "tenang", who = 0): SceneBeat => ({ k: "narasi", who, emo, tempo, text });
const say = (who: number, text: string, emo: Emotion = "netral", tempo: Tempo = "tenang"): SceneBeat => ({ k: "ucap", who, emo, tempo, text });
const act = (who: number, text: string, emo: Emotion = "netral", tempo: Tempo = "tenang"): SceneBeat => ({ k: "aksi", who, emo, tempo, text });
const thk = (who: number, text: string, emo: Emotion = "netral", tempo: Tempo = "pelan"): SceneBeat => ({ k: "batin", who, emo, tempo, text });
const pz = (who = 0, tempo: Tempo = "pelan"): SceneBeat => ({ k: "jeda", who, emo: "netral", tempo, text: "" });
const fd = (text: string): SceneBeat => ({ k: "narasi", who: 0, emo: "netral", tempo: "pelan", text, fade: true });

function roleOf(n: Npc): string {
  if (n.kin === "penguasa") return n.gender === "L" ? "Raja" : "Ratu";
  if (n.consort === "permaisuri") return n.gender === "P" ? "Permaisuri" : "Pangeran Konsort";
  if (n.consort === "selir") return n.gender === "P" ? "Selir" : "Pendamping";
  if (n.office) return OFFICES[n.office].name;
  if (n.kin === "anak") return n.age < 16 ? (n.gender === "L" ? "Putra" : "Putri") : "Anak Penguasa";
  if (n.kin === "saudara") return "Saudara Penguasa";
  if (n.kin === "sepupu") return "Sepupu Penguasa";
  if (n.kin === "keluarga") return "Kerabat Kerajaan";
  return "Tokoh Istana";
}
function crownFor(n: Npc, k: Kingdom): CrownKind | null {
  if (n.kin === "penguasa") return n.gender === "L" ? "raja" : "ratu";
  if (n.consort === "permaisuri") return "tiara";
  if (n.consort === "selir") return "kuntum";
  return k.heirId === n.id ? "lingkar" : null;
}

function ctx(s: GameState, rng: Rng, k: Kingdom, N: Npc): C | null {
  const R = getNpc(s, k.rulerId);
  if (!R) return null;
  const reg = N.kasih >= 65 ? "akrab" : N.kasih >= 35 ? "hangat" : "resmi";
  const r = givenOf(R.name);
  const isChild = N.parentId === R.id || N.coParentId === R.id;
  const ym = isChild ? (R.gender === "L" ? "Ayah" : "Ibu") : reg === "akrab" ? r : reg === "hangat" ? "Paduka" : "Yang Mulia";
  const aku = isChild || reg === "akrab" ? "aku" : "hamba";
  return { s, rng, k, R, N, reg, r, n: givenOf(N.name), ym, aku };
}

interface Draft {
  kind: string;
  setting: SceneSetting;
  title: string;
  mood: Scene["mood"];
  beats: SceneBeat[];
  core: CoreRow[];
  outcome: string;
  cast?: SceneCast[];
  intimate?: boolean;
}
function push(c: C, d: Draft): number {
  const id = nid(c.s);
  const cast = d.cast ?? [castOf(c.R, roleOf(c.R), crownFor(c.R, c.k)), castOf(c.N, roleOf(c.N), crownFor(c.N, c.k))];
  c.s.scenes.push({ id, turn: c.s.turn, kingdomId: c.k.id, kind: d.kind, setting: d.setting, title: d.title, place: PLACE[d.setting], mood: d.mood, cast, beats: d.beats, core: d.core, outcome: d.outcome, intimate: d.intimate });
  if (c.s.scenes.length > 40) c.s.scenes.splice(0, c.s.scenes.length - 40);
  return id;
}
const has = (n: Npc, t: TraitKey) => n.traits.includes(t);

const QUIP: Partial<Record<TraitKey, (c: C) => string>> = {
  bijak: (c) => `Menurut ${c.aku}, ketenangan Anda hari ini bukan kebetulan. Itu pilihan.`,
  karismatik: () => `Kalau ini kebetulan, takdir sedang bermurah hati sore ini.`,
  pemalas: (c) => `Sebenarnya ${c.aku} sedang bersembunyi dari pekerjaan. Mohon jangan lapor ke Kepala Rumah Tangga.`,
  saleh: (c) => `${cap(c.aku)} baru selesai berdoa. Pikiran jadi jernih kalau berada di tempat seperti ini.`,
  kejam: (c) => `${cap(c.aku)} sedang menghitung berapa banyak bisikan yang beredar pagi ini. Pekerjaan yang melelahkan.`,
  licik: () => `Kebetulan yang menarik. Di istana ini, jarang ada yang benar-benar kebetulan.`,
  pemberani: (c) => `Berjalan tanpa pengawal? ${cap(c.aku)} suka keberanian itu, tapi tetap akan berjalan setengah langkah di belakang.`,
  setia: (c) => `Selama Anda melangkah, ${c.aku} akan ada di dekat sini, kebetulan atau bukan.`,
  ambisius: (c) => `Waktu luang seorang penguasa itu langka. ${cap(c.aku)} akan menganggapnya kehormatan.`,
  serakah: () => `Waktu Anda lebih mahal daripada seluruh perbendaharaan. Terima kasih telah menghabiskannya di sini.`,
};
function quip(c: C): string | null {
  for (const t of c.N.traits) {
    const q = QUIP[t];
    if (q) return q(c);
  }
  return null;
}

/* ================= percakapan ================= */
export function sceneBicara(s: GameState, rng: Rng, k: Kingdom, N: Npc, tone: string, g: number, win: boolean | null, chance: number | null, roll: number | null): number {
  const c = ctx(s, rng, k, N);
  if (!c) return 0;
  const { r, n, ym, aku } = c;
  const garden = N.kasih >= 45;
  const b: SceneBeat[] = [];
  b.push(
    nar(
      garden
        ? rng.pick([
            `Senja menumpahkan jingga ke permukaan kolam. ${r} menemukan ${n} duduk sendirian di bangku batu, jauh dari bisik-bisik istana.`,
            `Angin dari arah menara membawa wangi mawar yang baru mekar. ${r} berhenti di tepi taman, dan melihat ${n} menatap air tanpa benar-benar memandangnya.`,
          ])
        : rng.pick([
            `Koridor sayap timur selalu sunyi selepas lonceng ketiga. Langkah ${r} bergema di lantai batu, dan di ujungnya ${n} menunggu dengan kedua tangan terlipat rapi.`,
            `Obor-obor di dinding baru saja dinyalakan ketika ${r} berpapasan dengan ${n} di koridor panjang menuju aula.`,
          ]),
      "netral", "pelan",
    ),
  );
  let title = "Percakapan Sore Hari";
  const core: CoreRow[] = [];
  let outcome = "";
  if (tone === "tegas") {
    title = "Meminta Laporan Jujur";
    b.push(say(0, `${n}. Aku butuh laporan tanpa dihaluskan. Apa yang sebenarnya terjadi di wilayah yang kau urus?`, "netral", "dingin"));
    b.push(act(1, `menegakkan punggung, menimbang kata yang akan keluar`, "netral", "pelan"));
    b.push(thk(1, `(Dia sedang menimbang. Bohong kecil pun akan terbaca.)`, "takut", "pelan"));
    b.push(say(1, N.honor > 55 ? `Ada keluhan petani soal pajak. ${cap(aku)} sempat menunda menyampaikannya, dan itu kesalahan ${aku}, ${ym}.` : `Semuanya terkendali, ${ym}. Hanya ada sedikit keluhan, tidak ada yang perlu dikhawatirkan.`, N.honor > 55 ? "malu" : "netral", "tenang"));
    b.push(pz(0, "tegang"));
    b.push(say(0, N.honor > 55 ? `Terima kasih sudah jujur. Lain kali, jangan tunda. Kabar buruk yang datang terlambat lebih mahal daripada yang datang cepat.` : `Begitu. Kuharap "sedikit" memang berarti sedikit. Aku akan memeriksanya sendiri.`, "tenang", "dingin"));
    b.push(nar(`${n} membungkuk dalam. Ketika ia berdiri lagi, sikapnya lebih tegak, dan lebih berhati-hati.`, "tenang", "pelan", 1));
    core.push(row("Percaya", "+3", "pertanyaan tegas membuat jawaban dihitung", "good"), row("Gentar", "+4", "wibawa penguasa terasa", "neutral"), row("Kasih", "±0", "nada tegas tidak menumbuhkan kasih"));
    outcome = `${n} menyampaikan laporan lebih jujur. Percaya +3, gentar +4.`;
  } else if (tone === "jenaka") {
    title = "Mencoba Mencairkan Suasana";
    b.push(say(0, rng.pick([`Kudengar dapur istana kehilangan seekor angsa. Penyelidikan mengarah ke seorang bangsawan berjubah panjang.`, `Para penasihat bilang aku harus tampak berwibawa hari ini. Jadi aku berlatih memasang wajah galak di depan kaca, dan kacanya menyerah lebih dulu.`]), "senang", "cepat"));
    b.push(pz(1, "pelan"));
    if (win) {
      b.push(say(1, rng.pick([`Itu fitnah, ${ym}! Walau... jujur saja, angsanya memang gemuk.`, `Kalau kaca saja menyerah, ${aku} sama sekali tak punya harapan, ${ym}.`]), "senang", "cepat"));
      b.push(act(1, `tertawa lepas, lalu buru-buru menutup mulut seolah baru ingat di mana ia berada`, "tersipu", "cepat"));
      b.push(say(0, `Nah. Itu baru wajah yang kukenal.`, "senang", "hangat"));
      b.push(nar(`Tawa itu pendek, tetapi cukup untuk membuat jarak di antara mereka terasa lebih sempit.`, "senang", "pelan"));
      outcome = `Lelucon ${r} berhasil. Kasih +6, percaya +2.`;
    } else {
      b.push(say(1, `...Ah. Ya. Lucu sekali, ${ym}.`, "netral", "dingin"));
      b.push(act(1, `tersenyum sopan, jenis senyum yang dipasang karena diharuskan`, "netral", "pelan"));
      b.push(thk(0, `(Gagal total. Lain kali aku harus memilih bahan lelucon yang lebih baik.)`, "malu", "pelan"));
      b.push(nar(`Keheningan berikutnya terasa lebih panjang daripada yang seharusnya.`, "netral", "pelan"));
      outcome = `Lelucon ${r} garing. Kasih -1.`;
    }
    core.push(
      row("Peluang berhasil", pct(chance ?? 0), "0,4 + (karisma−50)/180 + (kasih−40)/220 − (kehormatan−50)/500"),
      row("Lemparan acak", (roll ?? 0).toFixed(2), win ? "lebih kecil dari peluang: berhasil" : "lebih besar dari peluang: gagal", win ? "good" : "bad"),
      row("Dampak", win ? "kasih +6, percaya +2" : "kasih −1"),
    );
  } else {
    b.push(say(1, c.reg === "akrab" ? `${r}! Kau mengagetkanku. Kebiasaan lamamu, muncul tanpa suara.` : `${ym}... maaf, ${aku} tidak mendengar langkah Anda.`, "terkejut", "cepat"));
    b.push(say(0, rng.pick([`Tak perlu minta maaf. Aku hanya ingin berjalan sebentar, dan kebetulan melihatmu di sini.`, `Aku sengaja datang. Rasanya sudah lama kita tidak bicara tanpa tumpukan laporan di antara kita.`]), "tenang", "hangat"));
    b.push(pz(1));
    b.push(say(1, quip(c) ?? `${cap(aku)} hanya mencari udara segar, ${ym}. Biasanya Anda baru punya waktu selepas malam.`, "tenang", "hangat"));
    b.push(say(0, `Coba jawab jujur, bukan jawaban resmi. Bagaimana keadaanmu sebenarnya?`, "tenang", "hangat"));
    b.push(thk(1, `(Nadanya berbeda dari biasa. Dia benar-benar ingin tahu.)`, "curiga", "pelan"));
    if (N.kasih < 35) {
      b.push(say(1, `Baik-baik saja, ${ym}. Semuanya berjalan sesuai tugas.`, "netral", "dingin"));
      b.push(nar(`Jawaban yang rapi, nyaris terlalu rapi. Namun bahu ${n} turun sedikit, seperti beban yang baru saja diizinkan bernapas.`, "tenang", "pelan", 1));
    } else {
      b.push(say(1, `Lelah, kalau harus jujur. Tapi lelah yang masih bisa ditanggung.`, "tenang", "pelan"));
      b.push(act(1, `tersenyum tipis, lalu menunduk menyembunyikan wajahnya`, "tersipu", "hangat"));
    }
    b.push(say(0, `Itu sudah cukup bagiku.`, "tenang", "hangat"));
    b.push(nar(`Mereka berjalan beberapa langkah tanpa bicara. Bukan canggung. Lebih seperti sesuatu yang tadinya kaku perlahan mengendur.`, "tenang", "pelan"));
    core.push(row("Kasih", `+${g}`, `2 + karisma ${c.R.charisma}/25 + acak`, "good"), row("Percaya", "+2", undefined, "good"), row("Cara bicara", c.reg, "kasih <35 resmi, 35-64 hangat, ≥65 akrab"));
    outcome = `Obrolan hangat dengan ${n}. Kasih +${g}, percaya +2.`;
  }
  return push(c, { kind: "bicara", setting: garden ? "taman" : "koridor", title, mood: tone === "tegas" ? "tegang" : "hangat", beats: b, core, outcome });
}

export function sceneJamuan(s: GameState, rng: Rng, k: Kingdom, N: Npc, g: number, hint: string | null): number {
  const c = ctx(s, rng, k, N);
  if (!c) return 0;
  const { r, n, ym, aku } = c;
  const topic: Record<FactionKey, string> = {
    bangsawan: "pajak tanah dan siapa yang sebenarnya menguasai lumbung musim ini",
    militer: "kondisi pos perbatasan dan gaji prajurit yang tertunda",
    gereja: "kuil-kuil yang atapnya bocor dan umat yang bertambah",
    saudagar: "jalur kafilah yang makin berbahaya dan bea yang makin mahal",
    rakyat: "panen yang tipis dan harga garam yang tak masuk akal",
    penyihir: "menara yang kekurangan mana dan kitab yang tak sempat disalin",
  };
  const b: SceneBeat[] = [
    nar(`Meja kecil di ruang perjamuan hanya disiapkan untuk dua orang. Roti hangat, daging asap, dan anggur merah dari gudang bawah tanah. Para pelayan sudah diusir keluar.`, "netral", "pelan"),
    say(0, `Makanlah dulu. Aku tidak mau ada yang bicara politik dengan perut kosong.`, "tenang", "hangat"),
    act(1, `mengangkat gelas dengan kedua tangan, sedikit terlalu kaku untuk orang yang sudah makan di meja ini ratusan kali`, "tersipu", "pelan"),
    say(1, `${cap(aku)} tidak menyangka diundang ke meja ini, ${ym}.`, "tersipu", "hangat"),
    say(0, `Aku juga tidak menyangka akan mengundang. Hari ini terlalu banyak orang yang bicara padaku, dan terlalu sedikit yang bicara denganku.`, "tenang", "hangat"),
    pz(1),
    say(1, quip(c) ?? `Kalau begitu ${aku} akan berusaha menjadi lawan bicara, bukan sekadar pembawa laporan.`, "tenang", "hangat"),
    say(0, `Ceritakan padaku soal ${topic[N.faction]}.`, "netral", "tenang"),
    say(1, `Panjang ceritanya... tapi baiklah.`, "tenang", "pelan"),
    nar(`${n} berbicara lama. Tidak lagi dengan kalimat-kalimat yang dipoles, tetapi dengan jeda, keraguan, dan sesekali tawa pendek.`, "tenang", "pelan", 1),
  ];
  if (hint) {
    b.push(pz(1));
    b.push(say(1, hint, "curiga", "pelan"));
    b.push(thk(0, `(Kabar itu tidak ada di laporan mana pun. Ini harga dari makan malam yang tenang.)`, "curiga", "pelan"));
  }
  b.push(say(0, `Terima kasih sudah mau duduk bersamaku, ${n}.`, "tenang", "hangat"));
  b.push(nar(`Lilin sudah memendek ketika mereka berdiri. Di meja tersisa dua gelas kosong dan satu percakapan yang tidak akan masuk catatan resmi.`, "tenang", "pelan"));
  return push(c, {
    kind: "jamuan", setting: "perjamuan", title: "Jamuan Berdua", mood: "hangat", beats: b,
    core: [row("Kasih", `+${g}`, `5 + karisma ${c.R.charisma}/30 + acak`, "good"), row("Percaya", "+3", undefined, "good"), row("Topik", FACTION_TOPIC[N.faction], "ditentukan faksi tokoh")],
    outcome: `Jamuan pribadi dengan ${n}${hint ? " mengungkap kabar tak resmi" : ""}. Kasih +${g}, percaya +3.`,
  });
}
const FACTION_TOPIC: Record<FactionKey, string> = { bangsawan: "pajak dan tanah", militer: "perbatasan dan gaji", gereja: "kuil dan umat", saudagar: "dagang dan bea", rakyat: "panen dan harga", penyihir: "menara dan mana" };

export function sceneAncam(s: GameState, rng: Rng, k: Kingdom, N: Npc): number {
  const c = ctx(s, rng, k, N);
  if (!c) return 0;
  const { n, ym, aku } = c;
  const proud = N.honor > 65;
  const b: SceneBeat[] = [
    nar(`Pintu ruang takhta ditutup dari luar. Hanya suara obor yang berderak, dan langkah ${n} yang berhenti sepuluh langkah dari singgasana.`, "netral", "tegang"),
    say(0, `Berhenti di situ. Aku ingin kau mendengar, bukan menjawab.`, "marah", "dingin"),
    pz(1, "tegang"),
    say(0, `Aku tahu siapa yang berbisik di belakang punggungku. Aku tahu berapa banyak emas yang berpindah tangan. Pertanyaannya hanya satu: apakah kau akan menjadi alasan aku harus bertindak?`, "marah", "dingin"),
  ];
  if (proud) {
    b.push(act(1, `tidak menunduk; rahangnya mengeras, tetapi ujung jarinya sedikit gemetar`, "marah", "tegang"));
    b.push(say(1, `${cap(aku)} setia, ${ym}. Tapi ${aku} bukan orang yang bisa dibuat patuh dengan ancaman. Jika Anda meragukan ${aku}, panggil penjaga dan katakan itu terang-terangan.`, "marah", "tegang"));
    b.push(thk(0, `(Dia tidak gentar. Itu artinya dia jujur... atau jauh lebih berbahaya dari dugaanku.)`, "curiga", "pelan"));
  } else {
    b.push(act(1, `menunduk sedalam-dalamnya; tangannya mencengkeram ujung jubah hingga buku jarinya memutih`, "takut", "tegang"));
    b.push(say(1, `H-hamba tidak pernah berniat... Mohon ampun, ${ym}. Hamba akan membuktikan kesetiaan hamba.`, "takut", "cepat"));
    b.push(thk(1, `(Dia tahu. Bagaimana dia bisa tahu? Siapa lagi yang tahu?)`, "takut", "pelan"));
  }
  b.push(pz(0, "tegang"));
  b.push(say(0, `Pergilah. Dan ingat percakapan ini.`, "tenang", "dingin"));
  b.push(nar(`${n} keluar dengan langkah yang terlalu cepat untuk sebuah pamitan. Di balik pintu, para pengawal berpura-pura tidak mendengar apa-apa.`, "netral", "pelan", 1));
  return push(c, {
    kind: "ancam", setting: "tahta", title: "Peringatan di Ruang Takhta", mood: "gelap", beats: b,
    core: [row("Gentar", "+12", "ancaman langsung", "neutral"), row("Kasih", "−6", undefined, "bad"), row("Percaya", "−8", undefined, "bad"), row("Efek samping", proud ? "loyalitas −5 (tersinggung), ambisi bisa naik" : "ia gemetar, belum berubah sikap", "bergantung pada kehormatan tokoh")],
    outcome: `${n} gemetar menghadapi Anda. Gentar +12, kasih −6, percaya −8.`,
  });
}

export function sceneNasihat(s: GameState, rng: Rng, k: Kingdom, N: Npc, gold: number): number {
  const c = ctx(s, rng, k, N);
  if (!c) return 0;
  const { r, n, ym, aku } = c;
  const b: SceneBeat[] = [
    nar(`Ruang kerja penuh gulungan. ${r} meminta ${n} duduk, bukan berdiri, dan itu saja sudah cukup untuk membuat dahi ${n} berkerut curiga.`, "netral", "pelan"),
    say(0, `Aku tidak memanggilmu sebagai bawahan. Aku memanggilmu karena darah yang sama mengalir di antara kita, dan aku butuh pendapat yang tidak terdengar seperti pujian.`, "tenang", "hangat"),
    say(1, `Pendapat tentang apa, ${ym}?`, "netral", "tenang"),
    say(0, `Tentang apa saja yang kau lihat salah di rumah ini.`, "tenang", "hangat"),
    pz(1),
  ];
  if (gold > 0) {
    b.push(say(1, `Dapur dan gudang terlalu boros. Tiga dayang cukup untuk satu lorong, bukan lima. Kalau ${aku} yang mengurusnya, ${aku} bisa menghemat cukup banyak tiap bulan.`, "tenang", "cepat"));
    b.push(say(0, `Lakukan. Kau punya wewenangku untuk itu.`, "senang", "hangat"));
    b.push(nar(`Beberapa hari kemudian, pembukuan istana terlihat lebih ramping, dan ${gold} keping emas kembali ke kas.`, "tenang", "pelan"));
  } else {
    b.push(say(1, `${cap(aku)} bukan ahli pembukuan, ${ym}. Tapi ${aku} melihat satu hal: orang-orang di sekitar Anda takut bicara jujur. Itu lebih berbahaya daripada kas yang bocor.`, "tenang", "pelan"));
    b.push(thk(0, `(Dan sekarang ada satu orang yang berani mengatakannya.)`, "tenang", "pelan"));
    b.push(say(0, `Terima kasih. Itu yang ingin kudengar.`, "tenang", "hangat"));
  }
  return push(c, {
    kind: "nasihat", setting: "aula", title: "Meminta Nasihat Keluarga", mood: "hangat", beats: b,
    core: [row("Percaya", "+3", undefined, "good"), row("Kasih", "+2", undefined, "good"), row("Administrasi tokoh", String(N.admin), N.admin >= 60 ? "≥60: ada usulan penghematan (+25 emas)" : "<60: hanya nasihat umum", N.admin >= 60 ? "good" : "neutral")],
    outcome: gold > 0 ? `${n} mengusulkan penghematan: +${gold} emas. Percaya +3.` : `${n} memberi pandangan jujur. Percaya +3, kasih +2.`,
  });
}

/* ================= anak ================= */
const band = (age: number) => (age < 7 ? 0 : age < 13 ? 1 : 2);

export function sceneLuang(s: GameState, rng: Rng, k: Kingdom, N: Npc): number {
  const c = ctx(s, rng, k, N);
  if (!c) return 0;
  const { n, ym } = c;
  const bd = band(N.age);
  const b: SceneBeat[] = [];
  if (bd === 0) {
    b.push(nar(`Pagi cerah di halaman belakang istana. ${n} berlari mengejar kupu-kupu, jubah kecilnya kotor oleh tanah.`, "senang", "cepat", 1));
    b.push(say(1, `${ym}! Lihat, aku bisa melompati batu ini!`, "senang", "cepat"));
    b.push(act(1, `melompat, hampir jatuh, lalu mendarat dengan tangan terentang bangga`, "senang", "cepat"));
    b.push(say(0, `Hebat sekali. Sekali lagi, tapi pelan-pelan. Aku tidak mau menjelaskan lutut berdarah kepada kepala dayang.`, "senang", "hangat"));
    b.push(say(1, `${ym} sibuk ya? Kata Bibi dayang, ${ym} tidak pernah sempat main.`, "sedih", "pelan"));
    b.push(pz(0));
    b.push(say(0, `Hari ini sempat.`, "tenang", "pelan"));
    b.push(act(0, `duduk di rumput dan membiarkan anak itu naik ke pangkuan`, "tenang", "hangat"));
  } else if (bd === 1) {
    b.push(nar(`Sore itu ${n} menemukan ${ym} di balkon perpustakaan, dan tanpa permisi duduk di sebelahnya sambil membawa buku tebal yang tampak jelas terlalu berat.`, "netral", "pelan", 1));
    b.push(say(1, `${ym}, kenapa bintang-bintang tidak jatuh? Guru bilang pertanyaanku bodoh.`, "curiga", "tenang"));
    b.push(say(0, `Pertanyaan itu tidak bodoh. Bahkan para penyihir menara pernah berdebat soal itu sampai bertengkar.`, "senang", "hangat"));
    b.push(say(1, `Jadi ${ym} juga tidak tahu?`, "terkejut", "cepat"));
    b.push(say(0, `Tidak. Dan itu bagian terbaiknya. Masih ada yang bisa kau cari tahu sendiri.`, "tenang", "hangat"));
    b.push(act(1, `tersenyum lebar, lalu bersandar ke lengan itu seolah baru diberi hadiah`, "senang", "hangat"));
  } else {
    b.push(nar(`${n} berdiri di tepi taman dengan lengan terlipat. Ia jelas sudah menunggu seseorang mencarinya, dan jelas tidak mau mengaku begitu.`, "curiga", "pelan", 1));
    b.push(say(1, `${ym} jarang mencari ${c.aku} kalau tidak ada maunya.`, "curiga", "dingin"));
    b.push(say(0, `Kali ini ada. Aku mau tahu apa yang sebenarnya kau pikirkan, bukan apa yang diajarkan guru.`, "tenang", "hangat"));
    b.push(pz(1));
    b.push(say(1, `${c.aku} takut. Semua orang menatapku seakan sedang menimbang apakah ${c.aku} pantas.`, "sedih", "pelan"));
    b.push(say(0, `Aku tahu rasanya. Aku juga pernah berdiri di tempatmu, dan tidak ada yang memberitahuku bahwa itu wajar.`, "tenang", "hangat"));
    b.push(act(1, `menarik napas panjang dan akhirnya menurunkan kedua tangannya`, "tenang", "pelan"));
  }
  b.push(nar(`Hari itu tidak ada keputusan besar yang dibuat. Tapi ada seorang anak yang pulang dengan perasaan telah dilihat, dan itu lebih tahan lama daripada hadiah apa pun.`, "tenang", "pelan"));
  return push(c, {
    kind: "luang", setting: "taman", title: "Waktu Bersama Anak", mood: "lembut", beats: b,
    core: [row("Kasih", "+6", undefined, "good"), row("Percaya", "+3", undefined, "good"), row("Loyalitas", "+2", "ikatan keluarga memperkuat kesetiaan", "good"), row("Usia", `${N.age} tahun`, "nada percakapan menyesuaikan usia")],
    outcome: `Waktu bersama ${n}. Kasih +6, percaya +3.`,
  });
}

export function sceneDisiplin(s: GameState, rng: Rng, k: Kingdom, N: Npc): number {
  const c = ctx(s, rng, k, N);
  if (!c) return 0;
  const { n, ym } = c;
  const bd = band(N.age);
  const b: SceneBeat[] = [
    nar(`Aula latihan sepi. ${n} berdiri di tengah ruangan, bahu menciut, ketika ${ym} masuk dengan langkah yang terlalu tenang.`, "takut", "tegang", 1),
    say(0, `Kau tahu kenapa aku memanggilmu.`, "netral", "dingin"),
    say(1, bd === 0 ? `Aku... aku tidak sengaja...` : `Karena kejadian kemarin.`, bd === 0 ? "takut" : "malu", "pelan"),
    say(0, `Seseorang yang akan memegang nama keluarga ini tidak boleh berbuat seenaknya, lalu bersembunyi di belakang usianya.`, "marah", "dingin"),
    pz(1, "tegang"),
    say(1, bd === 2 ? `${c.aku} cuma ingin dipercaya.` : `Maaf. ${c.aku} tidak akan mengulanginya.`, "sedih", "pelan"),
    say(0, `Kepercayaan dibangun dari hal-hal kecil yang kau pilih untuk lakukan ketika tidak ada yang melihat. Ulangi pelajaran itu malam ini.`, "tenang", "dingin"),
    nar(`${n} mengangguk, mata berkaca-kaca tetapi tidak menangis. Hari itu ia belajar bahwa kasih bisa datang bersama batas, meski tidak selalu terasa begitu.`, "sedih", "pelan", 1),
  ];
  return push(c, {
    kind: "disiplin", setting: "aula", title: "Menegakkan Disiplin", mood: "tegang", beats: b,
    core: [row("Gentar", "+8", undefined, "neutral"), row("Kasih", "−3", undefined, "bad"), row("Kehormatan", "+2", "disiplin membentuk watak", "good"), row("Ambisi", "−2", undefined, "neutral")],
    outcome: `${n} dididik dengan tegas. Gentar +8, kasih −3.`,
  });
}

export function sceneDidik(s: GameState, rng: Rng, k: Kingdom, N: Npc, focus: Skill, stopped: boolean): number {
  const c = ctx(s, rng, k, N);
  if (!c) return 0;
  const { n, ym } = c;
  const label = SKILL_LABEL[focus].toLowerCase();
  const b: SceneBeat[] = stopped
    ? [
        nar(`Ruang belajar kembali sepi. ${ym} meminta guru khusus berhenti mengajar ${n}.`, "netral", "pelan"),
        say(1, `${ym} tidak suka caraku belajar?`, "sedih", "pelan"),
        say(0, `Bukan begitu. Kau akan belajar dengan caramu sendiri untuk sementara.`, "tenang", "hangat"),
      ]
    : [
        nar(`Ruang belajar di sayap selatan berbau kertas tua dan tinta. Seorang guru senior berdiri di samping meja, sementara ${n} duduk dengan punggung terlalu tegak.`, "netral", "pelan"),
        say(0, `Mulai hari ini kau akan belajar ${label} secara khusus. Guru ini yang terbaik yang bisa kutemukan.`, "tenang", "hangat"),
        say(1, `Kenapa harus ${label}, ${ym}? Kenapa tidak yang lain?`, "curiga", "tenang"),
        say(0, `Karena bakatmu di sana menunggu untuk dikembangkan. Bakat tanpa latihan hanya cerita yang tidak pernah selesai.`, "tenang", "hangat"),
        pz(1),
        say(1, N.age < 9 ? `Kalau aku bisa, ${ym} bangga?` : `Baiklah. Aku akan berusaha, tapi jangan kecewa kalau aku lambat.`, N.age < 9 ? "malu" : "tenang", "pelan"),
        say(0, `Aku sudah bangga karena kau mau mencoba.`, "tenang", "hangat"),
        nar(`Berbulan-bulan setelahnya, lembar-lembar latihan menumpuk, dan ${n} mulai memahami hal-hal yang dulu hanya terdengar seperti kata-kata asing.`, "tenang", "pelan"),
      ];
  return push(c, {
    kind: "didik", setting: "sekolah", title: stopped ? "Menghentikan Pendidikan Khusus" : `Pendidikan Khusus: ${SKILL_LABEL[focus]}`, mood: "hangat", beats: b,
    core: stopped
      ? [row("Biaya guru", "dihentikan")]
      : [row("Biaya guru", "15 emas awal + 6 per bulan"), row("Bakat bawaan", String(N.pot[focus]), "batas atas pertumbuhan alami"), row("Bonus latihan", "hingga +18", "0,35 × bulan latihan; dipercepat sekolah dan guru istana", "good")],
    outcome: stopped ? `Pendidikan khusus ${n} dihentikan.` : `${n} mulai dididik dalam bidang ${label}.`,
  });
}

/* ================= asmara & pendamping ================= */
export function sceneRayu(s: GameState, rng: Rng, k: Kingdom, N: Npc, win: boolean, chance: number, roll: number): number {
  const c = ctx(s, rng, k, N);
  if (!c) return 0;
  const { r, n, ym, aku } = c;
  const proud = N.honor > 70;
  const b: SceneBeat[] = [
    nar(`Malam turun di balkon timur. Lentera-lentera dinyalakan satu per satu di bawah, dan ${n} berhenti sejenak untuk melihatnya, tidak sadar bahwa ${r} sudah berdiri tak jauh.`, "netral", "pelan"),
    say(0, `Aku sering memikirkan percakapan kita di perpustakaan. Lebih sering daripada urusan negeri yang seharusnya kupikirkan.`, "tenang", "pelan"),
    act(1, `menoleh perlahan, ragu apakah kalimat itu ditujukan kepadanya`, "terkejut", "pelan"),
  ];
  if (win) {
    b.push(say(1, `${ym}... jangan bicara begitu kalau tidak sungguh-sungguh.`, "tersipu", "pelan"));
    b.push(say(0, `Aku jarang mengucapkan sesuatu kalau tidak sungguh-sungguh.`, "tenang", "hangat"));
    b.push(pz(1));
    b.push(thk(1, `(Jantungku terdengar sampai ke telinga. Semoga dia tidak mendengarnya.)`, "tersipu", "pelan"));
    b.push(say(1, `Kalau begitu... ${aku} tidak akan menolak untuk mendengar lebih banyak.`, "tersipu", "pelan"));
    b.push(nar(`Mereka berdiri berdampingan, melihat lentera menyala satu demi satu. Tidak ada janji malam itu. Hanya sebuah pintu yang diam-diam terbuka sedikit.`, "tersipu", "pelan"));
  } else {
    b.push(say(1, proud ? `${cap(aku)} menghormati Anda, ${ym}. Tapi hati ${aku} bukan sesuatu yang bisa diperintahkan.` : `${ym}, itu... ${aku} tidak tahu harus berkata apa. Mungkin belum waktunya.`, proud ? "netral" : "malu", "pelan"));
    b.push(act(0, `mengangguk pelan, menyimpan kecewanya di balik wajah yang sudah terlatih`, "netral", "pelan"));
    b.push(say(0, `Maaf sudah membuatmu canggung. Lupakan yang kukatakan.`, "tenang", "pelan"));
    b.push(nar(`${n} membungkuk, lalu pergi. Di balkon, ${r} berdiri lebih lama dari yang seharusnya, menatap lentera yang sama.`, "sedih", "pelan"));
  }
  return push(c, {
    kind: "rayu", setting: "taman", title: win ? "Rayuan di Balkon Timur" : "Rayuan yang Ditolak", mood: "lembut", beats: b,
    core: [
      row("Peluang diterima", pct(chance), "0,25 + (karisma−50)/200 + (kasih−30)/150 − (kehormatan−50)/300 + (ambisi−50)/400"),
      row("Lemparan acak", roll.toFixed(2), win ? "lebih kecil dari peluang: diterima" : "lebih besar dari peluang: ditolak", win ? "good" : "bad"),
      row("Dampak", win ? "kasih +12" : `kasih ${proud ? "−8" : "−4"}, percaya −2`, undefined, win ? "good" : "bad"),
    ],
    outcome: win ? `${n} menyambut rayuan Anda. Kasih +12.` : `${n} menolak dengan sopan. Kasih turun.`,
  });
}

export function scenePinang(s: GameState, rng: Rng, k: Kingdom, N: Npc, rank: "permaisuri" | "selir", cost: number): number {
  const c = ctx(s, rng, k, N);
  if (!c) return 0;
  const { r, n, ym, aku } = c;
  const lab = c.R.gender === "L" ? rank : rank === "permaisuri" ? "pangeran konsort" : "pendamping";
  const b: SceneBeat[] = [
    nar(rank === "permaisuri" ? `Aula besar dipenuhi bangsawan. Karpet merah digelar dari pintu hingga singgasana, dan semua mata tertuju pada ${n}.` : `Upacara di ruang dalam sederhana. Hanya beberapa saksi, pendeta, dan juru tulis yang bersiap mencatat.`, "netral", "pelan"),
    say(0, rank === "permaisuri" ? `${n}, di hadapan para saksi ini, aku memintamu duduk di sisiku sebagai ${lab} negeri ini.` : `${n}, aku ingin kau tinggal di istana ini sebagai pendampingku. Pilihan itu sepenuhnya milikmu.`, "tenang", "hangat"),
    act(1, `menunduk, tangan yang memegang ujung gaun sedikit bergetar`, "tersipu", "pelan"),
    pz(1),
  ];
  if (rank === "permaisuri") {
    b.push(say(1, `${cap(aku)} tahu betapa beratnya kursi itu. ${cap(aku)} menerimanya, bukan karena kehormatannya, melainkan karena ${aku} ingin berdiri di sebelah Anda ketika beratnya terasa.`, "tersipu", "hangat"));
    b.push(nar(`Bisik-bisik menyapu aula seperti ombak. Beberapa bangsawan tersenyum puas. Beberapa lainnya menghitung kerugian.`, "netral", "pelan"));
    b.push(say(0, `Maka, dengan mas kawin ini dan sumpah di hadapan para dewa, ikatan ini disahkan.`, "tenang", "hangat"));
  } else {
    b.push(say(1, `${cap(aku)} tahu apa artinya status ini, ${ym}. ${cap(aku)} tidak berharap lebih dari apa yang Anda sanggup beri, hanya... jangan jadikan ${aku} bayangan.`, "tenang", "pelan"));
    b.push(say(0, `Kau bukan bayangan siapa pun. Itu janjiku.`, "tenang", "hangat"));
    b.push(nar(`Pendeta mencatat nama ${n} di gulungan istana. Di sudut ruangan, seorang dayang tua menarik napas panjang, seolah tahu ini hanyalah awal dari urusan yang lebih rumit.`, "netral", "pelan"));
  }
  return push(c, {
    kind: "pinang", setting: "aula", title: rank === "permaisuri" ? `Upacara ${lab.charAt(0).toUpperCase()}${lab.slice(1)}` : `Pengangkatan ${lab.charAt(0).toUpperCase()}${lab.slice(1)}`, mood: "khidmat", beats: b,
    core: [row("Mas kawin", `${cost} emas`), row("Faksi asal", `${N.faction}: +${rank === "permaisuri" ? 8 : 5}`, undefined, "good"), rank === "permaisuri" ? row("Legitimasi", "+2", "permaisuri menegaskan garis dinasti", "good") : row("Gereja", "−3", "gereja kurang senang pada selir", "bad"), row("Biaya istana", "+12 emas/bulan")],
    outcome: `${n} diangkat sebagai ${lab}. ${r} menanggung biaya istana tambahan.`,
  });
}

export function scenePromosi(s: GameState, rng: Rng, k: Kingdom, N: Npc): number {
  const c = ctx(s, rng, k, N);
  if (!c) return 0;
  const { n, ym } = c;
  const b: SceneBeat[] = [
    nar(`Kursi permaisuri sudah lama kosong. Di aula, para pelayan menata ulang karpet dan mengganti panji, dan semua orang tahu apa artinya.`, "netral", "pelan"),
    say(0, `${n}, selama ini kau mendampingiku tanpa gelar yang pantas. Hari ini aku memperbaikinya.`, "tenang", "hangat"),
    say(1, `${ym}... apakah ini keputusan yang sudah Anda pikirkan baik-baik?`, "terkejut", "pelan"),
    say(0, `Aku memikirkannya setiap malam selama berbulan-bulan.`, "tenang", "hangat"),
    nar(`Mahkota tipis diletakkan di kepala ${n}. Di bangku para selir lain, seseorang mengalihkan pandang terlalu cepat.`, "tersipu", "pelan"),
  ];
  return push(c, {
    kind: "promosi", setting: "aula", title: "Naik Menjadi Permaisuri", mood: "khidmat", beats: b,
    core: [row("Biaya", "100 emas"), row("Cemburu selir lain", "+10", undefined, "bad"), row("Faksi asal", "+4", undefined, "good")],
    outcome: `${n} kini permaisuri. Selir lain menahan iri.`,
  });
}

export function sceneBermalam(s: GameState, rng: Rng, k: Kingdom, N: Npc, chance: number): number {
  const c = ctx(s, rng, k, N);
  if (!c) return 0;
  const { r, n, ym, aku, reg } = c;
  const b: SceneBeat[] = [
    nar(`Hujan turun pelan di luar jendela. Di kamar, lilin-lilin tinggal separuh, dan seluruh istana akhirnya diam.`, "tenang", "pelan"),
    say(1, reg === "akrab" ? `Kau belum tidur lagi. Para dayang bilang lampu kamar ini tidak pernah padam sebelum lewat tengah malam.` : `${ym}, Anda belum beristirahat. Para dayang bilang lampu kamar ini tak pernah padam sebelum lewat tengah malam.`, "tenang", "hangat"),
    say(0, `Terlalu banyak yang kupikirkan hari ini. Anehnya, semuanya menguap begitu aku masuk ke sini.`, "tenang", "pelan"),
    say(1, reg === "akrab" ? `Kalau begitu duduklah. Biar kuurus bahumu yang kaku itu.` : `Kalau begitu duduklah. Biar ${aku} bantu melepas jubah berat itu.`, "tenang", "hangat"),
    act(1, `menyentuh pundak itu dengan ragu, lalu mantap`, "tersipu", "pelan"),
    say(0, `${n}. Aku ingin kau tinggal malam ini. Tapi hanya kalau kau sendiri mau.`, "tenang", "pelan"),
    pz(1),
    say(1, rng.pick([`Aku mau.`, `Kalau bukan karena mau, aku tidak akan berdiri di sini sejak tadi.`]), "tersipu", "pelan"),
    thk(0, `(Di tengah semua takhta dan sumpah, ini satu-satunya hal yang terasa tidak diperebutkan siapa pun.)`, "tenang", "pelan"),
    fd(`Tirai ditarik. Lilin terakhir dipadamkan, dan malam menutup pintunya pada dunia.`),
    nar(`Fajar masuk lewat sela tirai, tipis dan pucat. Hujan sudah berhenti. Untuk pertama kalinya pekan ini, tidak ada yang mengetuk pintu.`, "tenang", "pelan"),
    say(1, `Kau sudah bangun? Para dayang akan bergosip kalau lampu ini padam terlalu lama.`, "tersipu", "hangat"),
    say(0, `Biar mereka bergosip. Hari ini aku terlambat ke aula sedikit saja.`, "senang", "hangat"),
    act(1, `tertawa kecil, menarik selimut sampai ke dagu`, "senang", "hangat"),
    nar(`Urusan negeri terasa jauh pagi itu. Tapi di balik pintu, lonceng pertama sudah berbunyi, dan dunia menuntut ${r} kembali.`, "tenang", "pelan"),
  ];
  return push(c, {
    kind: "bermalam", setting: "kamar", title: "Malam di Kamar Peristirahatan", mood: "lembut", intimate: true, beats: b,
    core: [row("Kasih", "+5", undefined, "good"), row("Percaya", "+1", undefined, "good"), row("Peluang kehamilan", pct(chance), "0,32 × kesuburan ibu × kesuburan ayah (maks 0,4). Tabib memastikannya bulan depan."), row("Cemburu pendamping lain", "+5", "yang tidak dipilih malam ini", "bad")],
    outcome: `Malam bersama ${n}. Kasih +5. Tabib baru dapat memastikan kabar baik bulan depan.`,
  });
}

export function sceneLepas(s: GameState, rng: Rng, k: Kingdom, N: Npc, wasPer: boolean): number {
  const c = ctx(s, rng, k, N);
  if (!c) return 0;
  const { r, n, ym, aku } = c;
  const proud = N.honor > 60;
  const b: SceneBeat[] = [
    nar(`Tidak ada pendeta, tidak ada saksi. ${r} memanggil ${n} ke ruang kerja yang sepi dan menutup pintu dengan tangannya sendiri.`, "netral", "pelan"),
    say(0, `${n}, ada hal yang sulit kuucapkan. Aku harus melepasmu dari kedudukan ${wasPer ? "permaisuri" : "pendamping"}.`, "sedih", "pelan"),
    pz(1, "tegang"),
    say(1, proud ? `Apakah ${aku} gagal sebagai pendamping, ${ym}?` : `Setelah semua yang ${aku} lakukan untuk Anda?`, proud ? "sedih" : "marah", "pelan"),
    say(0, `Bukan kegagalanmu. Urusan negeri menuntut sesuatu yang tidak bisa kuberikan kepadamu.`, "sedih", "pelan"),
    act(1, proud ? `menunduk, menelan semua yang ingin ia katakan` : `memalingkan wajah, bibirnya mengeras`, proud ? "sedih" : "marah", "pelan"),
    say(1, proud ? `Kalau begitu ${aku} akan pergi dengan kepala tegak. Itu satu-satunya hal yang tersisa.` : `Anda akan menyesal ${ym}, bukan karena ${aku} akan membalas, tetapi karena ${aku} tahu siapa Anda sebenarnya.`, proud ? "tenang" : "marah", "dingin"),
    nar(`${n} keluar tanpa menoleh. Seluruh istana tahu sebelum matahari terbenam, dan pasti ada yang menuliskannya di catatan harian mereka.`, "sedih", "pelan", 1),
  ];
  return push(c, {
    kind: "lepas", setting: "aula", title: "Melepas Pendamping", mood: "gelap", beats: b,
    core: [row("Legitimasi", wasPer ? "−3" : "−1", undefined, "bad"), row("Faksi asal", "−6", undefined, "bad"), row("Kasih", "−15", undefined, "bad"), row("Percaya", "−6", undefined, "bad")],
    outcome: `${n} dilepaskan dari status pendamping. Faksi asalnya tersinggung.`,
  });
}

/* ================= urusan istana ================= */
export function sceneHadiah(s: GameState, rng: Rng, k: Kingdom, N: Npc, g: number): number {
  const c = ctx(s, rng, k, N);
  if (!c) return 0;
  const { n, ym, aku } = c;
  const b: SceneBeat[] = [
    nar(`Aula audiensi sepi menjelang siang. ${n} dipanggil menghadap, dan di meja kecil di sisi singgasana tergeletak kotak berlapis beludru.`, "netral", "pelan", 1),
    say(0, `Terimalah. Anggap saja ucapan terima kasih yang tidak tertulis di laporan mana pun.`, "tenang", "hangat"),
  ];
  if (N.greed > 55) {
    b.push(act(1, `membuka kotak; matanya berbinar sepersekian detik sebelum dikuasainya`, "senang", "cepat"));
    b.push(say(1, `Ini... terlalu murah hati, ${ym}. ${cap(aku)} tidak tahu harus berkata apa.`, "senang", "cepat"));
    b.push(thk(0, `(Matanya berbicara lebih jujur daripada mulutnya. Berguna untuk diingat.)`, "curiga", "pelan"));
  } else if (has(N, "saleh")) {
    b.push(say(1, `${cap(aku)} hanya menjalankan kewajiban. Tapi ${aku} tidak akan menolak niat baik Anda.`, "malu", "pelan"));
  } else {
    b.push(say(1, `${cap(aku)} terima dengan rendah hati, ${ym}. ${cap(aku)} akan membalasnya dengan kerja yang lebih baik.`, "tenang", "tenang"));
  }
  b.push(nar(`${n} keluar membawa kotak itu. Di koridor, dua pelayan saling bertukar pandang. Tak ada yang tidak diperhatikan di istana ini.`, "tenang", "pelan", 1));
  return push(c, {
    kind: "hadiah", setting: "aula", title: "Hadiah dari Takhta", mood: "hangat", beats: b,
    core: [row("Loyalitas", `+${g}`, "8 + keserakahan/100 × 8", "good"), row("Kasih", "+4", undefined, "good"), row("Biaya", "100 emas")],
    outcome: `${n} menerima hadiah. Loyalitas +${g}, kasih +4.`,
  });
}

const TOKEN: Record<OfficeKey, string> = { bendahara: "kunci perbendaharaan", panglima: "pedang komando", intel: "segel hitam", imam: "tongkat suci", duta: "surat kepercayaan" };
export function sceneJabatan(s: GameState, rng: Rng, k: Kingdom, N: Npc, office: OfficeKey, replaced: Npc | null): number {
  const c = ctx(s, rng, k, N);
  if (!c) return 0;
  const { n, ym, aku } = c;
  const b: SceneBeat[] = [
    nar(`Aula besar dipenuhi para pejabat. ${n} berdiri di tengah, dan di atas bantal beludru tergeletak ${TOKEN[office]}.`, "netral", "pelan", 1),
    say(0, `Mulai hari ini, ${TOKEN[office]} berada di tanganmu sebagai ${OFFICES[office].name}. Gunakan dengan bijak, atau jangan gunakan sama sekali.`, "tenang", "hangat"),
    pz(1),
    say(1, `${cap(aku)} bersumpah menjalankan tugas ini tanpa pamrih, ${ym}. Jika ${aku} lalai, silakan ambil kembali dengan tangan Anda sendiri.`, "tenang", "tenang"),
  ];
  if (replaced) b.push(nar(`Di barisan belakang, ${givenOf(replaced.name)} menatap lurus ke depan, rahangnya kaku. Tidak ada yang lupa siapa yang baru saja digantikan.`, "marah", "dingin", 1));
  b.push(nar(`Tepuk tangan sopan mengisi aula, kemudian mereda terlalu cepat. Politik istana selalu menghitung siapa yang bertepuk paling keras.`, "netral", "pelan"));
  return push(c, {
    kind: "jabatan", setting: "aula", title: `Pengangkatan ${OFFICES[office].name}`, mood: "khidmat", beats: b,
    core: [row("Loyalitas", `+10${OFFICES[office].faction === N.faction ? " (+4 sefaksi)" : ""}`, undefined, "good"), row("Kemampuan kunci", `${OFFICES[office].skill} ${N[OFFICES[office].skill]}`, "menentukan seberapa besar manfaat jabatan"), ...(replaced ? [row("Pejabat lama", `${replaced.name}: loyalitas −12`, undefined, "bad" as const)] : [])],
    outcome: `${n} diangkat sebagai ${OFFICES[office].name}.`,
  });
}

export function sceneHukum(s: GameState, rng: Rng, k: Kingdom, N: Npc, kind: "tangkap" | "eksekusi" | "asingkan" | "ampuni", revealed: boolean): number {
  const c = ctx(s, rng, k, N);
  if (!c) return 0;
  const { r, n, ym, aku } = c;
  const proud = N.honor > 60;
  const b: SceneBeat[] = [];
  let title = "";
  let core: CoreRow[] = [];
  let outcome = "";
  let setting: SceneSetting = "aula";
  if (kind === "tangkap") {
    title = "Penangkapan di Aula";
    b.push(nar(`Pintu aula terbuka tanpa diketuk. Dua pengawal masuk, dan seisi ruangan seketika diam.`, "netral", "tegang"));
    b.push(say(0, revealed ? `${n}. Ada hal yang harus kau jelaskan, dan jangan kira aku tidak tahu.` : `Aku punya cukup alasan untuk menahanmu. Belum cukup bukti untuk menghukum.`, "marah", "dingin"));
    b.push(say(1, proud ? `${cap(aku)} tidak akan menyangkal apa yang tak bisa disangkal. Tapi ${aku} tidak menyesali niat ${aku}.` : `Fitnah! Siapa yang mengatakannya, ${ym}?`, proud ? "tenang" : "takut", "tegang"));
    b.push(act(1, `dikawal keluar, jubahnya menyapu lantai dengan bunyi pelan`, "netral", "pelan"));
    b.push(nar(`Pintu aula tertutup. Bisik-bisik para bangsawan menyebar sebelum langkah kaki pengawal menghilang.`, "netral", "pelan"));
    core = [row("Hukuman", "dipenjara"), row(revealed ? "Legitimasi" : "Faksi asal", revealed ? "+1 (komplot dipatahkan)" : "−2 (tanpa bukti)", undefined, revealed ? "good" : "bad"), row("Pendukung komplot", "loyalitas −8", undefined, "neutral")];
    outcome = `${n} ditangkap dan dipenjara.`;
  } else if (kind === "eksekusi") {
    title = "Hukuman di Halaman Istana";
    setting = "tahta";
    b.push(nar(`Lonceng berdentang sekali. Halaman istana penuh, namun tak seorang pun bicara.`, "netral", "tegang"));
    b.push(say(0, `Atas nama takhta dan hukum yang kita sumpahi bersama, hukuman ini dijatuhkan.`, "marah", "dingin"));
    b.push(pz(1, "tegang"));
    b.push(say(1, proud ? `${cap(aku)} mati setia pada negeri ini, ${ym}. Hanya itu yang ${aku} minta untuk diingat.` : `Takhta itu tidak sekuat yang kau kira. Ingat kata-kataku.`, proud ? "tenang" : "marah", "pelan"));
    b.push(thk(0, `(Jika aku berpaling sekarang, semua orang akan melihat. Maka aku tidak berpaling.)`, "netral", "pelan"));
    b.push(nar(`Tak ada sorak, tak ada tangis. Hanya angin yang membawa abu dari obor, dan keheningan yang terasa seperti aturan baru bagi seisi istana.`, "netral", "dingin"));
    core = [row("Faksi asal", revealed ? "−3" : "−8", revealed ? "komplot terbukti: lebih ringan" : "tanpa bukti: marah besar", "bad"), row("Kerabat", "loyalitas −15", undefined, "bad"), row("Legitimasi", revealed ? "+1" : proud ? "−3" : "±0", "eksekusi tokoh terhormat tanpa bukti merusak wibawa", revealed ? "good" : "bad")];
    outcome = `${n} dieksekusi.`;
  } else if (kind === "asingkan") {
    title = "Perintah Pengasingan";
    b.push(nar(`Surat pengasingan sudah ditulis sejak pagi. ${r} membacakannya dengan suara datar, tanpa menatap ${n}.`, "netral", "dingin"));
    b.push(say(1, proud ? `Pengasingan lebih baik daripada belenggu. ${cap(aku)} terima.` : `Anda membuang ${aku} seperti sisa makanan, ${ym}!`, proud ? "tenang" : "marah", "pelan"));
    b.push(say(0, `Pergilah sebelum gerbang kota ditutup. Jangan kembali sebelum aku memanggilmu.`, "netral", "dingin"));
    b.push(nar(`Kereta kecil meninggalkan gerbang timur menjelang senja. Beberapa pelayan berdiri di tangga, diam-diam melambai.`, "sedih", "pelan"));
    core = [row("Faksi asal", "−3", undefined, "bad"), row("Jabatan", "dicopot")];
    outcome = `${n} diasingkan dari kerajaan.`;
  } else {
    title = "Pengampunan";
    setting = "penjara";
    b.push(nar(`Ruang tahanan lembap dan sempit. ${n} berlutut di lantai batu ketika ${r} datang tanpa pengawal.`, "netral", "pelan"));
    b.push(say(0, `Aku bisa mengakhiri semua ini dengan satu kata. Aku memilih kata yang lain.`, "tenang", "dingin"));
    b.push(say(1, proud ? `${cap(aku)} tidak pantas, ${ym}. Tapi ${aku} tidak akan menyia-nyiakan kesempatan ini.` : `Terima kasih... terima kasih, ${ym}. ${cap(aku)} bersumpah tidak akan mengulanginya.`, "sedih", "pelan"));
    b.push(nar(`Rantai dilepas satu per satu. ${n} berdiri dengan kaki yang gemetar, dan untuk pertama kali dalam waktu lama, tidak ada yang menunggu hukuman.`, "tenang", "pelan"));
    core = [row("Loyalitas", "+25", undefined, "good"), row("Ambisi", "−10", undefined, "good"), row("Legitimasi", "−1", "sebagian bangsawan menganggap Anda lunak", "bad")];
    outcome = `${n} diampuni. Loyalitas +25, ambisi −10.`;
  }
  return push(c, { kind, setting, title, mood: "gelap", beats: b, core, outcome });
}

export function sceneSuap(s: GameState, rng: Rng, k: Kingdom, N: Npc, win: boolean, chance: number): number {
  const c = ctx(s, rng, k, N);
  if (!c) return 0;
  const { n, ym, aku } = c;
  const b: SceneBeat[] = [
    nar(`Ruang kerja rahasia hanya diterangi satu lilin. Sebuah kantong berat ditaruh di meja, tepat di antara ${c.r} dan ${n}.`, "netral", "tegang"),
    say(0, `Aku tidak akan bertanya apa yang kau rencanakan. Aku hanya menawarkan sesuatu yang lebih menguntungkan daripada rencana itu.`, "tenang", "dingin"),
    act(1, `menatap kantong itu, lalu menatap ${c.r}, dan tidak menyentuh apa pun`, "curiga", "tegang"),
    pz(1, "tegang"),
  ];
  if (win) {
    b.push(thk(1, `(Jumlahnya cukup untuk membeli dua tahun ketenangan. Dan dia menawarkannya dengan sopan.)`, "curiga", "pelan"));
    b.push(say(1, `${cap(aku)} akan... memikirkan kembali apa yang sudah ${aku} mulai, ${ym}.`, "malu", "pelan"));
    b.push(nar(`Kantong itu berpindah tangan tanpa suara. Beberapa hari kemudian, komplot yang tadinya hangat mendadak membeku.`, "netral", "pelan"));
  } else {
    b.push(say(1, `${cap(aku)} bukan barang dagangan, ${ym}. Bawa kembali emas Anda.`, "marah", "dingin"));
    b.push(thk(0, `(Dia menolak. Dan sekarang dia tahu aku mengetahui sesuatu.)`, "takut", "pelan"));
    b.push(nar(`${n} pergi tanpa mengambil apa pun. Emas itu tetap di meja, tetapi tidak lagi milik siapa-siapa.`, "netral", "dingin"));
  }
  return push(c, {
    kind: "suap", setting: "rahasia", title: win ? "Suap yang Diterima" : "Suap yang Ditolak", mood: "gelap", beats: b,
    core: [row("Peluang berhasil", pct(chance), "0,35 + keserakahan/200 − kehormatan/300"), row("Hasil", win ? "komplot dibatalkan, loyalitas +20" : "ditolak, loyalitas −5", undefined, win ? "good" : "bad"), row("Biaya", "150 emas (hilang)")],
    outcome: win ? `${n} menerima suap dan membatalkan rencananya.` : `${n} menolak suap. Emas hilang.`,
  });
}

export function sceneSelidiki(s: GameState, rng: Rng, k: Kingdom, N: Npc, outcome: "gagal" | "bersih" | "terbukti", chance: number, plotKind?: string): number {
  const c = ctx(s, rng, k, N);
  if (!c) return 0;
  const { r, n, ym, aku } = c;
  const b: SceneBeat[] = [
    nar(`${n} dipanggil dengan dalih membahas urusan pajak. Di balik tirai ruang kerja, seorang pengawas senyap menyalin setiap kata dan setiap kerutan di wajahnya.`, "netral", "pelan"),
    say(0, `Aku ingin dengar pendapatmu soal pembukuan musim lalu. Ada selisih yang belum kumengerti.`, "netral", "tenang"),
  ];
  if (outcome === "terbukti") {
    b.push(say(1, `Selisih... ya. Itu karena biaya ekstra yang... tidak, bukan itu maksud ${aku}.`, "takut", "cepat"));
    b.push(act(1, `mengetukkan jemari ke lengan kursi dua kali, kebiasaan yang hanya muncul ketika ia berbohong`, "takut", "tegang"));
    b.push(thk(0, `(Ketukan itu lagi. Persis seperti yang dilaporkan pengawas.)`, "curiga", "pelan"));
    b.push(nar(`Malam itu, di balik tirai, pengawas menyerahkan gulungan kecil kepada ${r}: bukti ${plotKind ?? "persekongkolan"} yang selama ini hanya menjadi bisik-bisik.`, "netral", "tegang"));
  } else if (outcome === "bersih") {
    b.push(say(1, `Selisih itu karena kesalahan penyalin, ${ym}. ${cap(aku)} sudah memeriksanya dua kali. Ini catatannya.`, "tenang", "tenang"));
    b.push(act(1, `menyodorkan gulungan yang rapi, tanpa ragu sedikit pun`, "tenang", "tenang"));
    b.push(nar(`Pengawas menggeleng pelan dari balik tirai. Tidak ada kebohongan, tidak ada bayangan. ${n} bersih, setidaknya untuk saat ini.`, "tenang", "pelan"));
  } else {
    b.push(say(1, `Hamba perlu mencari catatannya dulu, ${ym}. Boleh hamba kembali besok?`, "netral", "tenang"));
    b.push(nar(`Jawaban yang sopan, tidak menunjukkan apa-apa. Pengawas menulis satu kalimat: "Tak bisa dibaca." Penyelidikan malam itu berakhir tanpa hasil.`, "netral", "dingin"));
  }
  return push(c, {
    kind: "selidiki", setting: "rahasia", title: "Penyelidikan Diam-diam", mood: "gelap", beats: b,
    core: [row("Peluang mendapat bukti", pct(chance), "0,45 + intrigue kepala intelijen/200 + 0,08 × dinas intelijen"), row("Hasil", outcome === "terbukti" ? "komplot terbongkar" : outcome === "bersih" ? "tidak ada bukti" : "tidak ada hasil", undefined, outcome === "terbukti" ? "good" : "neutral"), row("Biaya", "60 emas")],
    outcome: outcome === "terbukti" ? `Komplot ${n} terbongkar.` : outcome === "bersih" ? `Tidak ada bukti komplot pada ${n}.` : `Penyelidikan ${n} tidak membuahkan hasil.`,
  });
}

/* ================= kelahiran ================= */
export function sceneLahir(s: GameState, rng: Rng, k: Kingdom, mother: Npc, child: Npc | null, lost: boolean): number {
  const R = getNpc(s, k.rulerId);
  if (!R) return 0;
  const other = mother.id === R.id ? getNpc(s, mother.hamilDengan) ?? mother : mother;
  const c = ctx(s, rng, k, other);
  if (!c) return 0;
  const { r, n, ym } = c;
  const b: SceneBeat[] = [];
  if (lost) {
    b.push(nar(`Lonceng kuil tidak berbunyi malam itu. Dari balik pintu kamar bersalin hanya terdengar suara-suara rendah, dan tak ada tangis yang menyusul.`, "sedih", "pelan"));
    b.push(say(0, `Katakan padaku.`, "takut", "pelan"));
    b.push(nar(`Seorang bidan menunduk, menghindari mata ${r}.`, "sedih", "pelan", 1));
    b.push(nar(`Kabar itu disampaikan dengan bisik. Di kamar, ${n} menatap langit-langit tanpa air mata, terlalu lelah bahkan untuk menangis.`, "sedih", "pelan", 1));
    b.push(say(0, `Aku di sini. Tidak ada yang perlu kau katakan.`, "sedih", "pelan"));
  } else if (child) {
    b.push(nar(`Lonceng kuil berdentang tiga kali di tengah malam. Di balik pintu kamar bersalin, suara para bidan bersahutan, sebentar tegang, sebentar menenangkan.`, "netral", "pelan"));
    b.push(say(0, `Sudah berapa lama mereka di dalam?`, "takut", "cepat"));
    b.push(nar(`Seorang dayang menunduk tanpa berani menatap. "Menjelang fajar, Yang Mulia. Tabib bilang semuanya berjalan wajar."`, "netral", "pelan"));
    b.push(pz(0));
    b.push(nar(`Lalu, dari balik pintu, terdengar tangis bayi: tipis, nyaring, dan tanpa ragu menuntut dunia.`, "senang", "pelan"));
    b.push(say(1, `${child.gender === "L" ? "Seorang putra" : "Seorang putri"}, ${ym}. Sehat. Dan suaranya... jelas mewarisi keras kepala keluarga ini.`, "tersipu", "pelan"));
    b.push(say(0, `Biarkan aku melihatnya.`, "tersipu", "pelan"));
    b.push(act(0, `menggendong bayi itu dengan kaku, seperti memegang sesuatu yang jauh lebih rapuh dari semua mahkota yang pernah dipikulnya`, "tersipu", "hangat"));
    b.push(say(0, `${givenOf(child.name)}. Namanya ${givenOf(child.name)}.`, "tenang", "hangat"));
    b.push(nar(`Di luar, pagi pertama ${givenOf(child.name)} dimulai dengan lonceng kuil dan suara para pelayan yang pura-pura tidak menangis haru.`, "senang", "pelan"));
  }
  const pot = child?.pot;
  return push(c, {
    kind: "lahir", setting: "kamar", title: lost ? "Kehilangan di Kamar Bersalin" : "Kelahiran Pewaris", mood: lost ? "gelap" : "hangat", beats: b,
    core: lost
      ? [row("Kejadian", "keguguran", "peluang 4% per kelahiran", "bad"), row("Kasih pendamping", "−4", undefined, "bad")]
      : [
          row("Bakat bawaan", pot ? `admin ${pot.admin}, militer ${pot.martial}, intrik ${pot.intrigue}, karisma ${pot.charisma}` : "-", "rata-rata kedua orang tua + acak"),
          row("Status", child?.born === "sah" ? "anak sah" : "anak selir", "memengaruhi peringkat pada hukum suksesi sulung"),
          row("Risiko ibu", `${(mother.age >= 36 ? 1 + (mother.age - 36) * 0.4 : 0.8).toFixed(1)}%`, "naik setelah usia 36; tabib dan balai obat menurunkannya"),
        ],
    outcome: lost ? `Kandungan ${mother.name} tidak selamat.` : `${child?.name ?? "Seorang bayi"} lahir.`,
  });
}

/* ================= intelijen ================= */
const MISSION_BRIEF: Record<MissionKind, (t: string) => string> = {
  selidiki: (t) => `Awasi ${t}. Aku ingin tahu siapa yang ia temui, dan apa yang ia katakan ketika mengira tak ada yang mendengar.`,
  awasi: (t) => `Pergilah ke ${t}. Hitung prajuritnya, intip kasnya, dan dengarkan siapa yang mereka sebut musuh.`,
  rumah: () => `Ada yang menjual rahasia dari dalam istana. Sapu seluruh lorong pelayan, dan jangan tinggalkan satu cangkir pun tanpa dicicipi.`,
  surat: (t) => `Antar surat ini kepada penguasa ${t}. Dari tangan ke tangan. Bila ada yang menahannya, bakar saja.`,
  desas: (t) => `Biarkan bisikan mengalir di pasar-pasar ${t}. Cukup satu kalimat yang cukup masuk akal untuk dipercaya.`,
  curi: (t) => `Perbendaharaan ${t} terlalu gemuk untuk keamanannya. Ambil sebanyak yang bisa dibawa tanpa meninggalkan jejak.`,
  lindungi: () => `Mulai malam ini, ada yang selalu mengawasi punggungku. Kau tahu yang kumaksud.`,
};

export function sceneBriefing(s: GameState, rng: Rng, k: Kingdom, agent: Person & { cover: string }, kind: MissionKind, target: string, due: number): number {
  const R = getNpc(s, k.rulerId);
  if (!R) return 0;
  const c = ctx(s, rng, k, R);
  if (!c) return 0;
  const b: SceneBeat[] = [
    nar(`Lampu minyak di ruang kerja tinggal separuh. ${agent.name} masuk lewat pintu samping, menunduk dalam, jubah basah oleh gerimis malam.`, "netral", "pelan"),
    say(1, `Anda memanggil saya, Yang Mulia.`, "netral", "pelan"),
    say(0, MISSION_BRIEF[kind](target), "tenang", "dingin"),
    say(1, `Samaran saya sebagai ${agent.cover} masih aman. Saya akan kembali membawa kabar sebelum bulan ${due}.`, "tenang", "pelan"),
    say(0, `Jangan ambil risiko yang tidak perlu. Seorang agen yang tertangkap lebih mahal daripada seribu kabar.`, "tenang", "dingin"),
    act(1, `membungkuk sekali, lalu menghilang ke lorong pelayan tanpa suara langkah`, "netral", "cepat"),
    nar(`Pintu samping tertutup. Di ruang kerja, hanya tersisa lilin, peta, dan perasaan tidak enak yang selalu menyertai keputusan seperti ini.`, "netral", "pelan"),
  ];
  return push(c, {
    kind: "briefing", setting: "rahasia", title: "Perintah Rahasia", mood: "gelap", beats: b,
    cast: [castOf(R, roleOf(R), crownFor(R, k)), castOf(agent, "Agen Rahasia")],
    core: [row("Misi", kind), row("Sasaran", target), row("Selesai", `bulan ${due}`)],
    outcome: `${agent.name} berangkat menjalankan misi ${kind}.`,
  });
}

const hedge = (conf: number) => (conf >= 80 ? "" : conf >= 60 ? "Sumber saya cukup yakin: " : "Saya belum bisa memastikan, tapi: ");

export function sceneLaporan(s: GameState, rng: Rng, k: Kingdom, report: IntelReport, person: Person, role: string): number {
  const R = getNpc(s, k.rulerId);
  if (!R) return 0;
  const c = ctx(s, rng, k, R);
  if (!c) return 0;
  const b: SceneBeat[] = [
    nar(`Menjelang tengah malam, ${person.name} dibawa masuk lewat lorong belakang. Ia menunggu sampai pintu benar-benar terkunci sebelum membuka mulut.`, "netral", "pelan"),
    say(1, report.kind === "gosip" ? `Maaf mengganggu istirahat Anda, Yang Mulia. Ada kabar dari ruang dalam yang menurut hamba perlu Anda dengar.` : `Laporan saya sudah siap, Yang Mulia. Akurasi jaringan kali ini sekitar ${report.reliability} persen.`, "tenang", "pelan"),
    say(0, `Katakan. Jangan dihaluskan.`, "netral", "dingin"),
  ];
  report.lines.forEach((l, i) => {
    b.push(say(1, `${hedge(l.conf)}${l.text}`, l.conf >= 60 ? "tenang" : "curiga", "tenang"));
    if (i < report.lines.length - 1 && i % 2 === 1) b.push(pz(0, "tegang"));
  });
  b.push(thk(0, `(Tidak semua yang dilaporkan pasti benar. Tapi diam bukan pilihan.)`, "curiga", "pelan"));
  b.push(say(0, `Terima kasih. Teruskan pengawasan, dan jangan sampai ada yang tahu kau datang ke sini.`, "tenang", "dingin"));
  b.push(say(1, `Seperti perintah Anda.`, "netral", "pelan"));
  b.push(nar(`Pintu terkunci kembali. ${c.r} duduk lama di depan lilin, memikirkan siapa yang harus dipercaya malam ini.`, "netral", "pelan"));
  return push(c, {
    kind: "laporan", setting: "rahasia", title: report.title, mood: "gelap", beats: b,
    cast: [castOf(R, roleOf(R), crownFor(R, k)), castOf(person, role)],
    core: [row("Akurasi", `${report.reliability}%`, "tiap temuan benar dengan peluang sebesar ini"), ...report.lines.map((l, i) => row(`Temuan ${i + 1}`, `keyakinan ${l.conf}%`, undefined, l.conf >= 70 ? "good" : "neutral"))],
    outcome: `Laporan "${report.title}" disampaikan langsung.`,
  });
}
