"use client";
import { NpcFace } from "@/components/portrait";

import Link from "@/components/glink";
import { ActBtn } from "@/components/client";
import { Icon } from "@/components/icon";
import { CourtGraph } from "@/components/court-graph";
import { InteractionPanel, RelMeters } from "@/components/interact";
import { Badge, Card, Empty, Meter, Note, PageHeader } from "@/components/ui";
import { consortsOf, getNpc, getPlayer, maxSelir, permaisuriOf, rulerOf } from "@/game/calc";
import { FACTIONS } from "@/game/data";
import { SKILL_LABEL, SKILLS, childrenOf, isCandidateFor, rankName } from "@/game/interactions";
import type { Npc, SuccessionLaw } from "@/game/types";
import { useGameState } from "@/lib/game-store";
import { npcTitle } from "@/lib/npc";

const LAWS: { key: SuccessionLaw; name: string; desc: string; effect: string }[] = [
  { key: "sulung", name: "Sulung", desc: "Anak sah tertua lebih dulu, lalu anak selir, lalu saudara penguasa.", effect: "Gereja +6, bangsawan -3. Paling tenang dan mudah ditebak." },
  { key: "pilihan", name: "Pilihan Bangsawan", desc: "Bangsawan memilih dari kerabat dan tokoh dewasa. Peringkat dari pengaruh faksi dan jaringan sosial.", effect: "Bangsawan +8, militer -3, kekuasaan raja -3." },
  { key: "terkuat", name: "Terkuat", desc: "Yang paling cakap berperang dan memimpin naik takhta. Anak di bawah umur tidak dihitung.", effect: "Militer +8, gereja -4." },
];

function Faction({ n }: { n: Npc }) {
  const f = FACTIONS[n.faction];
  return <span className="chip" style={{ borderColor: f.color, color: f.color }}><Icon name={f.icon} size={13} /> {f.name.split(" ")[0]}</span>;
}

export function DinastiPage() {
  const s = useGameState();
  const P = getPlayer(s);
  const R = rulerOf(s, P);
  const cons = consortsOf(s, P).sort((a, b) => (a.consort === "permaisuri" ? -1 : 1) - (b.consort === "permaisuri" ? -1 : 1));
  const kids = childrenOf(s, R).sort((a, b) => b.age - a.age);
  const heir = getNpc(s, P.heirId);
  const candidates = s.npcs.filter((n) => n.kingdomId === P.id && isCandidateFor(R, n));
  const leftLaw = Math.max(0, P.lawTurn + 24 - s.turn);
  const ranking = s.npcs.filter((n) => n.kingdomId === P.id && n.alive).sort((a, b) => b.clout - a.clout).slice(0, 6);
  const selirN = cons.filter((c) => c.consort === "selir").length;
  const monthsLeft = (n: Npc) => (n.hamilSampai != null ? Math.max(0, n.hamilSampai - s.turn) : 0);

  return (
    <>
      <PageHeader title="Dinasti dan Hubungan" subtitle="Garis darah, pendamping, dan keturunan menentukan siapa memegang takhta berikutnya. Setiap hubungan dibangun bertahap: berbincang, jamuan, merayu, meminang, lalu keluarga tumbuh." img="/images/court.jpg" alt="Para anggota istana berdiri berhadapan" pos="center 30%">
        <div className="flex flex-wrap gap-2 text-sm">
          <span className="chip">Penguasa: {R.name}</span>
          <span className="chip">Pewaris: {heir ? heir.name : "belum ada"}</span>
          <span className="chip">Pendamping: {cons.length} (selir {selirN}/{maxSelir(P)})</span>
          <span className="chip">Keturunan: {kids.length}</span>
        </div>
      </PageHeader>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title={`Pendamping ${R.gender === "L" ? "Raja" : "Ratu"}`} icon="heart">
          {cons.length === 0 ? (
            <Empty>Belum ada pendamping. Rayu calon di bawah, atau lamar bangsawan kerajaan lain lewat halaman Diplomasi.</Empty>
          ) : (
            <div className="space-y-4">
              {cons.map((c) => (
                <div key={c.id} className="rounded-lg border border-amber-800/40 bg-black/25 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <Link href={`/npc/${c.id}`} className="h-title text-lg font-bold text-amber-100 hover:underline">{c.name}</Link>
                      {c.epithet && <span className="ml-1.5 text-xs italic text-amber-100/55">{c.epithet}</span>}
                      <div className="text-xs text-amber-100/60">{npcTitle(c, P)} · {c.age} tahun · sejak bulan {c.consortSince} · {c.nights} malam</div>
                    </div>
                    <div className="flex flex-wrap gap-1.5"><Faction n={c} />{c.hamilSampai != null && <Badge tone="purple">Mengandung, {monthsLeft(c)} bulan lagi</Badge>}</div>
                  </div>
                  <div className="mt-2 flex items-center gap-3"><NpcFace n={c} size={72} heir={P.heirId === c.id} /><div className="flex-1"><RelMeters n={c} /></div></div>
                  {c.consort === "selir" && c.jealousy > 5 && <div className="mt-2 max-w-xs"><Meter value={c.jealousy} label="Cemburu" invert color="#f59e0b" /></div>}
                  <details className="mt-2">
                    <summary className="cursor-pointer text-sm text-amber-200">Interaksi</summary>
                    <div className="mt-2"><InteractionPanel n={c} /></div>
                  </details>
                </div>
              ))}
            </div>
          )}
          <Note>Setiap pendamping menambah biaya istana 12 emas per bulan. Faksi asal mereka menyukai Anda bila kasih di atas 50 dan membenci bila di bawah 25. Gereja menegur bila selir dua orang atau lebih. Selir yang terus dinomorduakan bisa menyimpan dendam dan berkomplot.</Note>
        </Card>

        <Card title="Keturunan" icon="baby">
          {kids.length === 0 ? <Empty>Belum ada keturunan. Luangkan malam bersama pendamping dewasa untuk melanjutkan dinasti.</Empty> : (
            <div className="space-y-4">
              {kids.map((c) => {
                const other = getNpc(s, c.coParentId);
                return (
                  <div key={c.id} className="rounded-lg border border-amber-800/40 bg-black/25 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <Link href={`/npc/${c.id}`} className="h-title text-lg font-bold text-amber-100 hover:underline">{c.name}</Link>
                        <div className="text-xs text-amber-100/60">{c.age} tahun · {c.gender === "L" ? "putra" : "putri"}{other ? ` · ${other.gender === "P" ? "ibu" : "ayah"}: ${other.name}` : ""}</div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {P.heirId === c.id && <Badge tone="gold"><Icon name="crown" size={12} /> Pewaris</Badge>}
                        {c.born === "selir" && <Badge tone="gray">anak selir</Badge>}
                        {c.age < 16 ? <Badge tone="blue">belum dewasa</Badge> : <Badge tone="green">dewasa</Badge>}
                        {c.eduFocus && <Badge tone="purple">dididik: {SKILL_LABEL[c.eduFocus]}</Badge>}
                      </div>
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      {SKILLS.map((sk) => (
                        <Meter key={sk} value={c[sk]} label={SKILL_LABEL[sk]} right={c.age < 16 ? `${c[sk]} / bakat ${c.pot[sk]}` : c[sk]} color="#60a5fa" />
                      ))}
                    </div>
                    <div className="mt-2 flex items-center gap-3"><NpcFace n={c} size={72} heir={P.heirId === c.id} /><div className="flex-1"><RelMeters n={c} /></div></div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {P.heirId !== c.id && c.age >= 0 && <ActBtn action={{ type: "npc", id: c.id, act: "pewaris" }} className="btn btn-sm btn-gold">Tetapkan pewaris</ActBtn>}
                    </div>
                    <details className="mt-2">
                      <summary className="cursor-pointer text-sm text-amber-200">Pengasuhan dan interaksi</summary>
                      <div className="mt-2"><InteractionPanel n={c} /></div>
                    </details>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card title="Calon Pendamping" icon="gem">
          {candidates.length === 0 ? <Empty>Tidak ada tokoh dewasa lawan jenis yang memenuhi syarat saat ini. Bangsawan muda baru tiba di istana setiap beberapa bulan, atau lamar bangsawan kerajaan lain di halaman Diplomasi.</Empty> : (
            <div className="space-y-3">
              {candidates.map((c) => (
                <div key={c.id} className="rounded-lg border border-amber-800/40 bg-black/25 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <Link href={`/npc/${c.id}`} className="font-bold text-amber-100 hover:underline">{c.name}</Link>
                      <div className="text-xs text-amber-100/60">{c.age} tahun · {c.gender === "L" ? "pria" : "wanita"}{c.office ? " · pejabat" : ""}</div>
                    </div>
                    <Faction n={c} />
                  </div>
                  <div className="mt-2 flex items-center gap-3"><NpcFace n={c} size={64} /><div className="max-w-xs flex-1"><Meter value={c.kasih} label="Kasih kepada Anda" color="#f472b6" /></div></div>
                  <details className="mt-2">
                    <summary className="cursor-pointer text-sm text-amber-200">Rayu atau pinang</summary>
                    <div className="mt-2"><InteractionPanel n={c} keys={["bicara", "jamuan", "rayu", "pinang"]} /></div>
                  </details>
                </div>
              ))}
            </div>
          )}
          <Note>Hubungan asmara hanya terbuka bagi orang dewasa lawan jenis yang bukan keluarga sedarah maupun keturunan langsung penguasa. Gelar yang diberikan: {rankName(R.gender, "permaisuri")} atau {rankName(R.gender, "selir")}. Jalurnya: tingkatkan kasih lewat berbincang dan jamuan, rayu, lalu pinang sebagai permaisuri atau selir.</Note>
        </Card>

        <Card title="Hukum Suksesi" icon="scale" right={leftLaw > 0 ? <Badge tone="gray">dapat diubah {leftLaw} bulan lagi</Badge> : <Badge tone="green">dapat diubah</Badge>}>
          <div className="space-y-2">
            {LAWS.map((l) => (
              <div key={l.key} className={`rounded-lg border p-3 ${P.succession === l.key ? "border-amber-400/70 bg-amber-500/10" : "border-amber-900/40 bg-black/25"}`}>
                <div className="flex items-center justify-between gap-2">
                  <div className="h-title text-lg font-bold text-amber-100">{l.name}</div>
                  {P.succession === l.key ? <Badge tone="gold">berlaku</Badge> : <ActBtn action={{ type: "setLaw", law: l.key }} className="btn btn-sm" disabled={leftLaw > 0} confirmText={`Ubah hukum suksesi menjadi ${l.name}?`}>Terapkan</ActBtn>}
                </div>
                <div className="text-sm text-amber-100/70">{l.desc}</div>
                <div className="text-xs text-amber-100/50">Dampak: {l.effect}</div>
              </div>
            ))}
          </div>
          <Note>Bila pewaris yang Anda tunjuk bukan peringkat teratas menurut hukum yang berlaku, legitimasi turun 5 dan stabilitas turun 4 saat ia naik takhta.</Note>
        </Card>
      </div>

      <Card title="Jaringan Istana" icon="network" className="mt-5">
        <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
          <CourtGraph />
          <div>
            <div className="label-caps mb-2 text-[11px] text-amber-300/80">Tokoh paling berpengaruh</div>
            <ol className="space-y-1.5 text-sm">
              {ranking.map((n, i) => (
                <li key={n.id} className="flex items-center gap-2">
                  <span className="w-4 text-amber-100/40">{i + 1}</span>
                  <Link href={`/npc/${n.id}`} className="flex-1 truncate hover:underline">{n.name}</Link>
                  <div className="w-24"><Meter value={n.clout} color="#e8b84a" right={n.clout} /></div>
                </li>
              ))}
            </ol>
            <Note>Pengaruh sosial = 40 × derajat ikatan + 60 × betweenness (penghubung antar kubu, dihitung dengan graphology) + bonus jabatan. Tokoh berpengaruh lebih mudah merekrut pendukung komplot dan lebih kuat dalam pemilihan takhta.</Note>
          </div>
        </div>
      </Card>
    </>
  );
}
