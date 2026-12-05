"use client";

import { useGameState } from "@/lib/game-store";
import { Icon } from "@/components/icon";
import { ActBtn, SelAct } from "@/components/client";
import { Badge, Card, Empty, Meter, Note, PageHeader } from "@/components/ui";
import { acceptProb, aliveKingdoms, fortMax, getPlayer, getRel, militaryPower, warsOf } from "@/game/calc";
import { PERSONALITY } from "@/game/data";
import { AI_KINGDOMS } from "@/game/data";
import type { Kingdom, RelStatus } from "@/game/types";
import { fmt } from "@/lib/fmt";

const STATUS: Record<RelStatus, { label: string; tone: "gray" | "red" | "green" | "blue"; color: string }> = {
  damai: { label: "Damai", tone: "gray", color: "#78716c" },
  perang: { label: "PERANG", tone: "red", color: "#ef4444" },
  aliansi: { label: "Aliansi", tone: "green", color: "#34d399" },
  dagang: { label: "Dagang", tone: "blue", color: "#38bdf8" },
};

export function DiplomasiPage() {
  const s = useGameState();
  const P = getPlayer(s);
  const alive = aliveKingdoms(s);
  const others = alive.filter((k) => !k.isPlayer);
  const fallen = s.kingdoms.filter((k) => !k.alive);
  const pos = (i: number, n: number) => ({ x: 200 + 140 * Math.cos((i / n) * Math.PI * 2 - Math.PI / 2), y: 170 + 120 * Math.sin((i / n) * Math.PI * 2 - Math.PI / 2) });
  const nodes = alive.map((k, i) => ({ k, ...pos(i, alive.length) }));
  const marry = s.npcs.filter((n) => n.kingdomId === P.id && n.alive && n.status === "aktif" && n.age >= 16 && !n.office && n.id !== P.rulerId && n.id !== P.heirId && ["anak", "saudara", "sepupu", "keluarga"].includes(n.kin)).map((n) => ({ value: n.id, label: `${n.name} (${n.age})` }));
  const myPower = militaryPower(s, P);
  const known = (k: Kingdom) => (s.intel[String(k.id)] ?? 0) > s.turn;
  const range = (v: number, k: Kingdom) => (known(k) ? fmt(v) : `${fmt(Math.round((v * 0.7) / 10) * 10)}–${fmt(Math.round((v * 1.3) / 10) * 10)}?`);

  return (
    <>
      <PageHeader title="Diplomasi & Perang" subtitle="Empat sampai lima kerajaan AI dengan kepribadian berbeda. Bangun hubungan, bentuk aliansi, atau serang. Kirim mata-mata untuk melihat angka sebenarnya." img="/images/diplomacy.jpg" alt="Utusan kerajaan mengelilingi meja peta perang" pos="center 45%" />

      <div className="mb-5 grid gap-5 lg:grid-cols-[420px_1fr]">
        <Card title="Peta Hubungan" icon="network">
          <svg viewBox="0 0 400 340" className="w-full">
            {s.relations.map((r) => {
              const a = nodes.find((n) => n.k.id === r.a);
              const b = nodes.find((n) => n.k.id === r.b);
              if (!a || !b) return null;
              const st = STATUS[r.status];
              return <line key={`${r.a}-${r.b}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={st.color} strokeWidth={r.status === "perang" ? 3 : r.status === "damai" ? 1 : 2} strokeDasharray={r.status === "damai" ? "4 4" : undefined} opacity={r.status === "damai" ? 0.4 : 0.9} />;
            })}
            {nodes.map((n) => (
              <g key={n.k.id}>
                <circle cx={n.x} cy={n.y} r={n.k.isPlayer ? 20 : 16} fill={n.k.color} stroke={n.k.isPlayer ? "#fff" : "#000"} strokeWidth={n.k.isPlayer ? 3 : 1} />
                <text x={n.x} y={n.y + 34} textAnchor="middle" fontSize="11" fill="#f1e4c3">{n.k.name}</text>
              </g>
            ))}
          </svg>
          <div className="flex flex-wrap gap-2 text-xs">
            {(Object.keys(STATUS) as RelStatus[]).map((k) => <span key={k} className="chip"><span className="h-2 w-2 rounded-full" style={{ background: STATUS[k].color }} />{STATUS[k].label}</span>)}
          </div>
        </Card>
        <Card title="Ringkasan" icon="scroll">
          <ul className="space-y-1 text-sm text-amber-100/80">
            <li>Kekuatan militer Anda: <b className="text-amber-100">{fmt(myPower)}</b></li>
            <li>Perang aktif: <b>{warsOf(s, P.id).length}</b></li>
            <li>Kerajaan lawan hidup: <b>{others.length}</b> · runtuh: <b>{fallen.length}</b></li>
          </ul>
          <Note>Peluang diterima (dagang/aliansi/damai/pernikahan) bergantung pada skor hubungan, kepribadian lawan, dan karisma Duta Besar Anda. Pernikahan politik menambah ikatan darah (+25 hubungan, perang lebih jarang). Aliansi mengirim 25% pasukan sekutu saat Anda diserang.</Note>
          {fallen.length > 0 && <p className="mt-2 text-sm text-red-300">Telah runtuh: {fallen.map((k) => k.name).join(", ")}</p>}
        </Card>
      </div>

      <div className="space-y-5">
        {others.length === 0 && <Empty>Semua kerajaan lain telah takluk.</Empty>}
        {others.map((k) => {
          const r = getRel(s, P.id, k.id);
          const st = STATUS[r.status];
          const def = AI_KINGDOMS.find((a) => a.name === k.name);
          const pw = militaryPower(s, k);
          const ws = P.id === r.a ? r.warScore : -r.warScore;
          const pTrade = acceptProb(s, k, "dagang");
          const pAll = acceptProb(s, k, "aliansi");
          const pPeace = acceptProb(s, k, "damai");
          const pMarry = acceptProb(s, k, "nikah");
          return (
            <Card key={k.id} title={k.name} icon="flag" right={<div className="flex gap-1.5"><Badge tone="purple">{PERSONALITY[k.personality].name}</Badge><Badge tone={st.tone}>{st.label}{r.truce > 0 ? ` · gencatan ${r.truce}` : ""}</Badge></div>}>
              <div className="flex items-start gap-3">
                <div className="mt-1 h-10 w-10 shrink-0 rounded-full border-2 border-white/30" style={{ background: k.color }} />
                <div className="text-sm text-amber-100/70">{def?.desc}</div>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Meter value={(r.score + 100) / 2} label="Hubungan" right={`${Math.round(r.score)}`} />
                <div className="text-sm">Kekuatan: <b>{range(pw, k)}</b><div className="text-xs text-amber-100/50">{pw > myPower * 1.3 ? "lebih kuat dari Anda" : pw < myPower * 0.7 ? "lebih lemah dari Anda" : "setara"}</div></div>
                <div className="text-sm">Penduduk: <b>{range(k.pop, k)}</b><div className="text-xs text-amber-100/50">Kas: {range(k.res.emas, k)}</div></div>
                <div className="text-sm">Benteng: <b>{known(k) ? `${fmt(k.fortHp)}/${fmt(fortMax(k))}` : "?"}</b><div className="text-xs text-amber-100/50">ikatan darah: {r.bonds}</div></div>
              </div>

              {r.status === "perang" && (
                <div className="mt-3 rounded-lg border border-red-800/60 bg-red-950/30 p-3">
                  <div className="mb-1 text-sm font-semibold text-red-200"><Icon name="swords" /> Perang berlangsung {s.turn - r.warSince} bulan</div>
                  <Meter value={(ws + 100) / 2} label="Skor perang (kanan = Anda unggul)" right={`${Math.round(ws)}`} />
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <SelAct action={{ type: "attackKingdom", target: k.id }} field="pct" options={[{ value: 50, label: "50% pasukan" }, { value: 70, label: "70% pasukan" }, { value: 100, label: "100% pasukan" }]} label="Serang" className="btn btn-sm btn-red" disabled={P.lastAttackTurn === s.turn} />
                    <ActBtn action={{ type: "dipPeace", target: k.id }} className="btn btn-sm btn-green"><Icon name="handshake" /> Ajukan damai ({Math.round(pPeace * 100)}%)</ActBtn>
                    {P.lastAttackTurn === s.turn && <span className="text-xs text-amber-100/50">Pasukan beristirahat bulan ini.</span>}
                  </div>
                  <p className="mt-1 text-xs text-amber-100/50">Setiap kemenangan menurunkan HP benteng lawan. JIKA HP benteng = 0 MAKA ibu kota jatuh: 55% kas & 30% penduduk menjadi milik pemenang.</p>
                </div>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <ActBtn action={{ type: "dipGift", target: k.id }} className="btn btn-sm"><Icon name="gift" /> Hadiah 100 emas</ActBtn>
                {r.status !== "perang" && r.status !== "dagang" && <ActBtn action={{ type: "dipTrade", target: k.id }} className="btn btn-sm"><Icon name="handshake" /> Dagang ({Math.round(pTrade * 100)}%)</ActBtn>}
                {r.status !== "perang" && r.status !== "aliansi" && <ActBtn action={{ type: "dipAlliance", target: k.id }} className="btn btn-sm"><Icon name="shield" /> Aliansi ({Math.round(pAll * 100)}%)</ActBtn>}
                {(r.status === "dagang" || r.status === "aliansi") && <ActBtn action={{ type: "dipBreak", target: k.id }} className="btn btn-sm" confirmText="Batalkan perjanjian?">Batalkan</ActBtn>}
                <ActBtn action={{ type: "dipSpy", target: k.id }} className="btn btn-sm"><Icon name="eye" /> Mata-mata (80 emas)</ActBtn>
                <ActBtn action={{ type: "dipSabotage", target: k.id }} className="btn btn-sm"><Icon name="flame" /> Sabotase (150 emas)</ActBtn>
                {r.status !== "perang" && <ActBtn action={{ type: "dipWar", target: k.id }} className="btn btn-sm btn-red" confirmText={`Nyatakan perang pada ${k.name}?`} disabled={r.truce > 0}><Icon name="swords" /> Nyatakan perang</ActBtn>}
              </div>
              {r.status !== "perang" && pMarry > 0 && marry.length > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-xs text-amber-100/60"><Icon name="gem" /> Pernikahan politik (150 emas, peluang {Math.round(pMarry * 100)}%):</span>
                  <SelAct action={{ type: "dipMarry", target: k.id }} field="npc" options={marry} label="Lamar" />
                </div>
              )}
              {r.status !== "perang" && pMarry > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-xs text-amber-100/60"><Icon name="heart" size={13} /> Lamar bangsawan {k.name} sebagai pendamping Anda (180 emas, peluang {Math.round(pMarry * 100)}%):</span>
                  <ActBtn action={{ type: "dipConsort", target: k.id }} className="btn btn-sm">Kirim lamaran</ActBtn>
                </div>
              )}
              <details className="mt-3 text-xs text-amber-100/60">
                <summary className="cursor-pointer text-amber-200">Doktrin AI ({PERSONALITY[k.personality].name})</summary>
                <ul className="mt-1 list-disc space-y-0.5 pl-5">{PERSONALITY[k.personality].rules.map((x, i) => <li key={i}>{x}</li>)}</ul>
              </details>
            </Card>
          );
        })}
      </div>
    </>
  );
}
