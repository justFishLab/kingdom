"use client";

import { useState } from "react";
import { ActBtn } from "@/components/client";
import { Icon } from "@/components/icon";
import { Portrait } from "@/components/portrait";
import { Badge, Card, Empty, Meter, Note, PageHeader, Stat } from "@/components/ui";
import { getKingdom, getNpc, getPlayer } from "@/game/calc";
import { MISSIONS, RECRUIT_COST, activeAgents, agentCap, missionChance, networkReliability } from "@/game/staff";
import type { Agent, IntelReport, MissionKind } from "@/game/types";
import { useGameState } from "@/lib/game-store";

const KINDS = Object.keys(MISSIONS) as MissionKind[];
const STATUS_TONE = { siaga: "green", misi: "blue", tertangkap: "red", gugur: "gray" } as const;

function Dispatch({ agent }: { agent: Agent }) {
  const s = useGameState();
  const P = getPlayer(s);
  const [kind, setKind] = useState<MissionKind>("selidiki");
  const [target, setTarget] = useState(0);
  const def = MISSIONS[kind];
  const npcs = s.npcs.filter((n) => n.kingdomId === P.id && n.alive && n.id !== P.rulerId && n.age >= 16).sort((a, b) => b.ambition - a.ambition);
  const kings = s.kingdoms.filter((k) => k.alive && !k.isPlayer);
  const options = def.target === "npc" ? npcs.map((n) => ({ v: n.id, l: `${n.name} (ambisi ${n.ambition})` })) : def.target === "kingdom" ? kings.map((k) => ({ v: k.id, l: k.name })) : [];
  const tv = options.some((o) => o.v === target) ? target : options[0]?.v ?? 0;
  const chance = missionChance(s, P, agent, kind, tv);
  const need = def.target !== "none" && options.length === 0;
  return (
    <div className="mt-2 rounded-lg border border-amber-800/40 bg-black/30 p-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <select className="input !py-1 text-xs" value={kind} onChange={(e) => setKind(e.target.value as MissionKind)}>
          {KINDS.map((k) => <option key={k} value={k}>{MISSIONS[k].name} ({MISSIONS[k].cost} emas)</option>)}
        </select>
        {options.length > 0 && (
          <select className="input !py-1 text-xs" value={tv} onChange={(e) => setTarget(Number(e.target.value))}>
            {options.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
          </select>
        )}
        <ActBtn action={{ type: "dispatch", agent: agent.id, kind, target: tv }} className="btn btn-gold btn-sm" disabled={need || P.res.emas < def.cost}>
          <Icon name={def.icon} size={13} /> Kirim
        </ActBtn>
      </div>
      <p className="mt-1.5 text-xs text-amber-100/60">{def.desc} Durasi {def.dur} bulan. Peluang berhasil sekitar <b className={chance > 0.6 ? "text-emerald-300" : "text-amber-300"}>{Math.round(chance * 100)}%</b>.</p>
    </div>
  );
}

function AgentCard({ a }: { a: Agent }) {
  const s = useGameState();
  const P = getPlayer(s);
  const m = s.missions.find((x) => x.agentId === a.id);
  const rel = networkReliability(s, P, a);
  return (
    <div className="panel p-3.5">
      <div className="flex gap-3">
        <Portrait face={a.face} gender={a.gender} age={a.age} culture={a.culture} faction="rakyat" emotion={a.status === "tertangkap" ? "takut" : "tenang"} size={74} title={a.name} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="h-title truncate text-lg text-amber-100">{a.name}</div>
            <Badge tone={STATUS_TONE[a.status]}>{a.status}</Badge>
          </div>
          <div className="text-xs text-amber-100/60">Samaran: {a.cover} · {a.age} tahun · {a.missions} misi</div>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            <Meter value={a.skill} label="Kemampuan" color="#60a5fa" />
            <Meter value={a.loyalty} label="Kesetiaan" />
          </div>
          <div className="mt-1 text-xs text-amber-100/55">Akurasi laporan agen ini: <b className="text-amber-200">{rel}%</b></div>
        </div>
      </div>
      {m && <div className="mt-2"><Meter value={m.total - m.left} max={m.total} color="#38bdf8" label={`${MISSIONS[m.kind].name}`} right={`${m.left} bulan lagi`} /></div>}
      {a.status === "tertangkap" && <p className="mt-2 text-xs text-red-300">Ditahan hingga bulan {a.until}. Setelah itu ia dibebaskan diam-diam (55%) atau dieksekusi.</p>}
      {a.status === "siaga" && (
        <>
          <Dispatch agent={a} />
          <div className="mt-2"><ActBtn action={{ type: "dismissAgent", id: a.id }} className="btn btn-sm btn-red" confirmText={`Lepas ${a.name} dari dinas?`}>Lepas dari dinas</ActBtn></div>
        </>
      )}
    </div>
  );
}

function ReportCard({ r }: { r: IntelReport }) {
  const icon = r.kind === "gosip" ? "d-dayang" : r.kind === "gagal" ? "skull" : r.kind === "briefing" ? "scroll" : MISSIONS[r.kind as MissionKind]?.icon ?? "scroll";
  return (
    <div className={`note-parch p-3.5 ${r.read ? "opacity-90" : "ring-2 ring-amber-400/70"}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Icon name={icon} size={22} className="text-[#7a4a14]" />
          <div>
            <div className="h-title text-lg text-[#2c1a08]">{r.title}</div>
            <div className="text-xs text-[#6a5230]">Bulan {r.turn} · dari {r.source}{r.urgent ? " · mendesak" : ""}</div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {!r.read && <span className="rounded-full border border-[#8a4a14] bg-[#e8c27a] px-2 py-0.5 text-xs font-bold text-[#5a2e08]">baru</span>}
          {r.reliability > 0 && <span className="rounded-full border border-[#6a5230] bg-[#d9c595] px-2 py-0.5 text-xs text-[#3a2812]">akurasi {r.reliability}%</span>}
        </div>
      </div>
      <ul className="mt-2 space-y-1.5 text-[15px] text-[#3a2812]">
        {r.lines.map((l, i) => (
          <li key={i} className="flex gap-2">
            <span className="mt-0.5 shrink-0 rounded bg-[#5a3e1a]/80 px-1.5 text-[10px] text-[#f1e4c3]" title="Tingkat keyakinan sumber pada temuan ini">{l.conf}%</span>
            <span>{l.text}</span>
          </li>
        ))}
      </ul>
      <div className="mt-2.5 flex flex-wrap gap-2">
        <ActBtn action={{ type: "readReport", id: r.id }} className="btn btn-sm btn-gold"><Icon name="theater" size={13} /> Dengarkan langsung</ActBtn>
      </div>
    </div>
  );
}

export function IntelijenPage() {
  const s = useGameState();
  const P = getPlayer(s);
  const agents = s.agents.filter((a) => a.kingdomId === P.id && a.status !== "gugur");
  const fallen = s.agents.filter((a) => a.kingdomId === P.id && a.status === "gugur").length;
  const cap = agentCap(P);
  const reports = [...s.reports].sort((a, b) => Number(a.read) - Number(b.read) || b.turn - a.turn || b.id - a.id);
  const unread = s.reports.filter((r) => !r.read).length;
  const missions = s.missions.filter((m) => agents.some((a) => a.id === m.agentId));
  const tgt = (kind: MissionKind, id: number) => (MISSIONS[kind].target === "npc" ? getNpc(s, id)?.name : MISSIONS[kind].target === "kingdom" ? getKingdom(s, id)?.name : "-") ?? "-";
  return (
    <>
      <PageHeader title="Dinas Intelijen" subtitle="Rekrut agen, kirim ke misi, lalu dengarkan laporan mereka langsung. Akurasi bergantung pada kemampuan agen, jaringan kurir, perpustakaan, dan dinas intelijen. Tidak semua laporan benar." img="/images/diplomacy.jpg" alt="Para utusan di meja peta" pos="center 40%" />
      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat icon="eye" label="Agen aktif" value={`${activeAgents(s, P.id).length} / ${cap}`} sub={`${fallen} gugur`} />
        <Stat icon="d-kurir" label="Misi berjalan" value={missions.length} />
        <Stat icon="scroll" label="Laporan baru" value={unread} tone={unread ? "warn" : undefined} />
        <Stat icon="telescope" label="Akurasi jaringan" value={`${networkReliability(s, P)}%`} sub="tanpa agen tertentu" />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
        <div className="space-y-5">
          <Card title="Agen Rahasia" icon="eye" right={<ActBtn action={{ type: "recruitAgent" }} className="btn btn-sm btn-gold" disabled={activeAgents(s, P.id).length >= cap || P.res.emas < RECRUIT_COST}>Rekrut agen ({RECRUIT_COST} emas)</ActBtn>}>
            {agents.length === 0 ? <Empty>Belum ada agen. Rekrut seorang untuk mulai mengumpulkan kabar.</Empty> : <div className="space-y-3">{agents.map((a) => <AgentCard key={a.id} a={a} />)}</div>}
            <Note>Kapasitas agen = 1 + 2 × level Dinas Intelijen + 1 per 2 level bagian Kurir. Akurasi laporan = 38 + 0,45×kemampuan agen + 4×dinas + 3×kurir + 2×perpustakaan + 2×kepala rumah tangga. Gagal berarti agen bisa tertangkap dan hubungan dengan sasaran memburuk.</Note>
          </Card>
          <Card title="Misi Berjalan" icon="compass">
            {missions.length === 0 ? <Empty>Tidak ada misi berjalan.</Empty> : (
              <ul className="space-y-2">
                {missions.map((m) => {
                  const a = s.agents.find((x) => x.id === m.agentId)!;
                  return <li key={m.id} className="rounded-lg bg-black/25 p-2.5 text-sm"><div className="flex justify-between"><span><b>{a.name}</b>: {MISSIONS[m.kind].name} ({tgt(m.kind, m.targetId)})</span><span className="text-amber-100/60">{m.left} bulan lagi</span></div><Meter value={m.total - m.left} max={m.total} color="#38bdf8" /></li>;
                })}
              </ul>
            )}
          </Card>
        </div>
        <Card title={`Kotak Laporan (${reports.length})`} icon="scroll">
          {reports.length === 0 ? <Empty>Belum ada laporan.</Empty> : <div className="space-y-3">{reports.slice(0, 20).map((r) => <ReportCard key={r.id} r={r} />)}</div>}
        </Card>
      </div>
    </>
  );
}
