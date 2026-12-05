import { PRESTIGE_GOAL, OFFICE_KEYS, economy, getNpc, headcount, mercsOf, officeHolder, consortsOf, permaisuriOf } from "./calc";
import { childrenOf } from "./interactions";
import type { GameState, Kingdom } from "./types";

export interface Objective {
  id: string;
  chapter: string;
  title: string;
  desc: string;
  href: string;
  done: boolean;
}

// Alur permainan: urutan tujuan yang menuntun pemain dari fondasi kerajaan sampai keabadian.
export function objectives(s: GameState, k: Kingdom): Objective[] {
  const e = economy(s, k);
  const R = getNpc(s, k.rulerId);
  const kids = R ? childrenOf(s, R) : [];
  const heir = getNpc(s, k.heirId);
  const o = (id: string, chapter: string, title: string, desc: string, href: string, done: boolean): Objective => ({ id, chapter, title, desc, href, done });
  const C1 = "I. Fondasi Negeri";
  const C2 = "II. Takhta dan Darah";
  const C3 = "III. Pedang dan Tameng";
  const C4 = "IV. Dunia di Luar Gerbang";
  const C5 = "V. Keabadian";
  return [
    o("pangan", C1, "Amankan pangan", "Buat arus pangan bulanan tidak negatif dengan menambah ladang.", "/pembangunan", e.foodNet >= 0),
    o("kas", C1, "Sehatkan kas", "Pertahankan arus emas positif dengan minimal 300 emas di kas.", "/matematika", e.goldNet >= 0 && k.res.emas >= 300),
    o("jabatan", C1, "Isi semua kursi istana", "Angkat bendahara, panglima, kepala intelijen, imam agung, dan duta besar.", "/kekuasaan", OFFICE_KEYS.every((x) => !!officeHolder(s, k, x))),
    o("sekolah", C1, "Dirikan sekolah istana", "Sekolah menaikkan pajak lewat melek huruf dan mempercepat pendidikan anak.", "/pembangunan", k.buildings.sekolah >= 1),
    o("rumahtangga", C1, "Susun rumah tangga istana", "Naikkan bagian pelayan hingga total 5 tingkat: dayang, tabib, pengawal, dapur, kurir.", "/rumah", Object.values(k.household).reduce((a, b) => a + b, 0) >= 5),
    o("pewaris", C2, "Tetapkan pewaris takhta", "Pilih pewaris yang sesuai hukum suksesi agar peralihan kekuasaan tenang.", "/dinasti", !!heir && heir.alive),
    o("permaisuri", C2, "Miliki pendamping utama", "Rayu dan pinang seorang pendamping lawan jenis, atau lamar bangsawan dari kerajaan lain.", "/dinasti", !!permaisuriOf(s, k)),
    o("keturunan", C2, "Besarkan tiga keturunan", "Luangkan malam bersama pendamping Anda dan jaga garis darah dinasti.", "/dinasti", kids.length >= 3),
    o("didik", C2, "Didik seorang anak", "Pilih bidang pendidikan khusus untuk pewaris muda.", "/dinasti", kids.some((c) => !!c.eduFocus) || kids.some((c) => c.age >= 16)),
    o("faksi", C2, "Tenangkan semua faksi", "Bawa loyalitas setiap faksi di atas 50.", "/faksi", k.factions.every((f) => f.loyalty >= 50)),
    o("agen", C3, "Kirim agen pertama", "Kirim agen rahasia dan baca laporannya di panel Intelijen.", "/intelijen", s.reports.some((r) => r.agentId !== null && r.kind !== "briefing")),
    o("pasukan", C3, "Himpun 100 prajurit", "Latih pasukan reguler atau sewa kompi bayaran.", "/militer", headcount(s, k) >= 100),
    o("guild", C3, "Dirikan Aula Guild", "Bangun Aula Guild agar papan misi terbuka.", "/pembangunan", k.buildings.guildHall >= 1),
    o("monster", C3, "Taklukkan monster pertama", "Serbu sarang monster atau utus petualang.", "/monster", k.monstersKilled >= 1),
    o("bayaran", C3, "Sewa kompi bayaran", "Tentara bayaran menambah kekuatan cepat, tetapi menuntut gaji tepat waktu.", "/bayaran", mercsOf(s, k.id).length >= 1),
    o("dagang", C4, "Jalin perjanjian dagang", "Bangun hubungan baik lalu ajukan perjanjian dagang.", "/diplomasi", s.relations.some((r) => (r.a === k.id || r.b === k.id) && (r.status === "dagang" || r.status === "aliansi"))),
    o("aliansi", C4, "Bentuk aliansi", "Sekutu mengirim seperempat pasukannya saat Anda diserang.", "/diplomasi", s.relations.some((r) => (r.a === k.id || r.b === k.id) && r.status === "aliansi")),
    o("ikatan", C4, "Ikat dengan darah", "Lamar bangsawan kerajaan lain, atau nikahkan kerabat ke sana.", "/diplomasi", s.relations.some((r) => (r.a === k.id || r.b === k.id) && r.bonds > 0) || consortsOf(s, k).some((c) => c.culture !== k.culture)),
    o("menang", C4, "Menangkan satu pertempuran", "Kemenangan di medan perang menambah prestise dan legitimasi.", "/diplomasi", k.battlesWon >= 1),
    o("istana", C5, "Perluas istana ke level 2", "Syarat untuk Monumen Agung.", "/pembangunan", k.buildings.istana >= 2),
    o("monumen", C5, "Bangun Monumen Agung", "Keajaiban dunia yang menambah prestise tiap bulan.", "/pembangunan", k.buildings.monumen >= 1),
    o("prestise", C5, `Capai prestise ${PRESTIGE_GOAL}`, "Kemenangan akhir: dinasti Anda dikenang selamanya.", "/istana", k.prestige >= PRESTIGE_GOAL),
  ];
}

export function nextSteps(list: Objective[], n = 3) {
  return list.filter((x) => !x.done).slice(0, n);
}
