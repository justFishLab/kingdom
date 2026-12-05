"use client";

import { useGameState } from "@/lib/game-store";
import { ActBtn } from "@/components/client";
import { RuleBuilder } from "@/components/client-extra";
import { Badge, Card, Empty, PageHeader } from "@/components/ui";
import { FACTION_KEYS, getPlayer } from "@/game/calc";
import { BUILDINGS, FACTIONS, PERSONALITY, RES_META, UNITS } from "@/game/data";
import { METRICS, describeRule } from "@/game/metrics";
import type { BuildingKey, UnitKey } from "@/game/types";

const LAWS: { title: string; rules: string[] }[] = [
  { title: "Ekonomi & Rakyat", rules: [
    "JIKA pangan < 0 MAKA kelaparan: penduduk −4%, kebahagiaan −8, legitimasi −2, loyalitas rakyat −5.",
    "JIKA emas < 0 MAKA gaji tertunggak: 8% pasukan membelot, militer −5, target stabilitas −8, bayaran kehilangan loyalitas.",
    "JIKA penduduk > kapasitas MAKA penduduk menyusut 3% dari kelebihan. JIKA tidak MAKA tumbuh logistik 2% × (1 − pop/kapasitas).",
    "JIKA musim dingin MAKA hasil ladang ×0,35; musim gugur ×1,5; panas ×1,25; semi ×1.",
    "JIKA pajak > 15% MAKA kebahagiaan turun 1,2 poin per 1%; pajak 30% memicu petani menolak bayar.",
    "JIKA stabilitas < 15 selama 6 bulan berturut-turut MAKA penguasa digulingkan rakyat (game over).",
  ] },
  { title: "Kekuasaan & NPC", rules: [
    "JIKA loyalitas NPC < 48 DAN ambisi > 50 MAKA ia bisa memulai komplot (kudeta / racun / intrik).",
    "JIKA progres komplot ≥ 100 MAKA kudeta (kekuatan komplotan vs pertahanan istana), racun (peluang dari intrik), atau intrik (legitimasi −8).",
    "JIKA dinas intelijen mendeteksi komplot MAKA keputusan komplot muncul (tangkap, eksekusi, asingkan, ampuni, suap).",
    "JIKA penguasa wafat DAN ada pewaris dewasa MAKA ia naik takhta; JIKA belia MAKA perwalian; JIKA tanpa pewaris MAKA perebutan takhta antar kerabat.",
    "JIKA kudeta terhadap Anda berhasil MAKA permainan berakhir; JIKA terhadap AI MAKA penguasanya berganti.",
    "JIKA NPC dieksekusi tanpa bukti komplot MAKA faksinya −8 dan kerabat −15 loyalitas.",
  ] },
  { title: "Faksi", rules: [
    "JIKA loyalitas faksi < 40 MAKA mengajukan tuntutan (jeda 8 bulan).",
    "JIKA loyalitas faksi < 30 MAKA kerusuhan naik 0,2 × (30 − loyalitas) per bulan.",
    "JIKA kerusuhan faksi > 60 MAKA 25%/bulan terjadi krisis faksi, kerusuhan kembali ke 25.",
    "Pengaruh faksi bergerak 20%/bulan menuju target (bangsawan 22, militer 12+pasukan/10, gereja 10+4×kuil, saudagar 10+4×pasar, rakyat 28, penyihir 6+5×menara).",
  ] },
  { title: "Monster & Guild", rules: [
    "JIKA monster berumur ≥ 3 bulan MAKA ia mengamuk dan menjarah tiap bulan (65%).",
    "JIKA penjaga (40% pasukan × benteng) kalah MAKA kerusakan = kerusakan dasar × (kekuatan/dasar). Naga dapat membakar bangunan.",
    "Monster tumbuh 1,5–2,5% per bulan. Sarang baru muncul 7%/bulan bila monster aktif < 3 (× kesulitan).",
    "JIKA regu misi berhasil MAKA hadiah masuk, XP naik, monster buruan mati. JIKA gagal MAKA anggota dapat gugur.",
  ] },
  { title: "Perang & Diplomasi", rules: [
    "JIKA penyerang menang MAKA HP benteng lawan turun (15 + 6×rasio + 0,5×pengepung), jarahan 6% kas, skor perang naik.",
    "JIKA HP benteng ≤ 0 MAKA ibu kota jatuh: kerajaan runtuh. Jika itu Anda, permainan berakhir.",
    "JIKA perang berlangsung > 30 bulan MAKA stabilitas kedua pihak −1 per bulan.",
    "JIKA sekutu diserang MAKA sekutu mengirim 25% pasukannya; sekutu lawan memburuk hubungannya (−20).",
    "JIKA bayaran lebih tinggi ditawarkan musuh DAN loyalitas rendah MAKA kompi bayaran bisa membelot.",
  ] },
];

export function AturanPage() {
  const s = useGameState();
  const P = getPlayer(s);
  const metrics = Object.entries(METRICS).map(([key, m]) => ({ key, label: m.label }));
  const units = (Object.keys(UNITS) as UnitKey[]).map((u) => ({ key: u, label: UNITS[u].name }));
  const buildings = (Object.keys(BUILDINGS) as BuildingKey[]).map((b) => ({ key: b, label: BUILDINGS[b].name }));
  const resources = (Object.keys(RES_META) as (keyof typeof RES_META)[]).filter((r) => r !== "emas").map((r) => ({ key: r, label: RES_META[r].name }));
  const factions = FACTION_KEYS.map((f) => ({ key: f, label: FACTIONS[f].name }));
  const policies = [{ key: "penjatahan", label: "Penjatahan pangan" }, { key: "wajibMiliter", label: "Wajib militer" }, { key: "daruratMiliter", label: "Darurat militer" }, { key: "perdaganganBebas", label: "Perdagangan bebas" }];
  return (
    <>
      <PageHeader title="Aturan Jika–Maka" subtitle="Pasang otomatisasi kerajaan: JIKA kondisi terpenuhi MAKA aksi dijalankan di awal setiap bulan. Aturan menjalankan aksi yang sama dengan tombol manual, sehingga tetap tunduk pada biaya dan batasan." />
      <div className="grid gap-5 lg:grid-cols-[1.1fr_1fr]">
        <Card title="Buat Aturan Baru" icon="puzzle">
          <RuleBuilder metrics={metrics} units={units} buildings={buildings} resources={resources} factions={factions} policies={policies} />
        </Card>
        <Card title={`Aturan Aktif Anda (${P.rules.length}/20)`} icon="brain">
          {P.rules.length === 0 ? <Empty>Belum ada aturan. Coba contoh cepat di panel kiri.</Empty> : (
            <ul className="space-y-2">
              {P.rules.map((r) => (
                <li key={r.id} className={`rounded-lg border p-3 ${r.enabled ? "border-amber-700/50 bg-black/25" : "border-zinc-700 bg-black/30 opacity-60"}`}>
                  <div className="flex items-center justify-between gap-2">
                    <b className="text-amber-100">{r.name}</b>
                    <div className="flex items-center gap-1.5"><Badge tone="gray">dipicu {r.fired}×</Badge><Badge tone="gray">jeda {r.cooldown}</Badge></div>
                  </div>
                  <p className="mt-1 text-xs text-amber-100/70">{describeRule(r)}</p>
                  <div className="mt-2 flex gap-2">
                    <ActBtn action={{ type: "ruleToggle", id: r.id }} className="btn btn-sm">{r.enabled ? "Nonaktifkan" : "Aktifkan"}</ActBtn>
                    <ActBtn action={{ type: "ruleDelete", id: r.id }} className="btn btn-sm btn-red">Hapus</ActBtn>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title="Hukum Dunia (aturan bawaan sistem)" icon="book" className="mt-5">
        <div className="grid gap-4 md:grid-cols-2">
          {LAWS.map((g) => (
            <div key={g.title} className="rounded-lg border border-amber-900/40 bg-black/25 p-3">
              <h3 className="mb-1.5 font-semibold text-amber-200">{g.title}</h3>
              <ul className="list-disc space-y-1 pl-5 text-xs leading-relaxed text-amber-100/70">{g.rules.map((r, i) => <li key={i}>{r}</li>)}</ul>
            </div>
          ))}
        </div>
      </Card>

      <Card title="Doktrin Kerajaan AI" icon="cog" className="mt-5">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {(["agresif", "pedagang", "religius", "licik", "defensif"] as const).map((p) => (
            <div key={p} className="rounded-lg border border-amber-900/40 bg-black/25 p-3">
              <h3 className="mb-1.5 font-semibold text-amber-200">{PERSONALITY[p].name}</h3>
              <ul className="list-disc space-y-1 pl-5 text-xs leading-relaxed text-amber-100/70">{PERSONALITY[p].rules.map((r, i) => <li key={i}>{r}</li>)}</ul>
            </div>
          ))}
        </div>
      </Card>
    </>
  );
}
