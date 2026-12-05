"use client";

import { useGameState } from "@/lib/game-store";
import { Icon } from "@/components/icon";
import Link from "@/components/glink";
import { ActBtn } from "@/components/client";
import { Badge, Card, Meter, PageHeader } from "@/components/ui";
import { getPlayer, support } from "@/game/calc";
import { FACTIONS } from "@/game/data";
import { fmt, fmt1 } from "@/lib/fmt";

export function FaksiPage() {
  const s = useGameState();
  const P = getPlayer(s);
  const total = P.factions.reduce((a, f) => a + f.influence, 0) || 1;
  return (
    <>
      <PageHeader title="Faksi Kerajaan" subtitle="Enam kekuatan sosial berebut pengaruh. Loyalitas mereka berubah tiap bulan menurut aturan JIKA–MAKA di bawah. Loyalitas rendah memicu tuntutan, kerusuhan, lalu krisis." img="/images/court.jpg" alt="Perwakilan faksi: bangsawan, militer, gereja, saudagar, penyihir" pos="center 35%">
        <div className="max-w-2xl">
          <div className="mb-1 flex justify-between text-xs text-amber-100/70"><span>Peta pengaruh</span><span>Dukungan tertimbang: {fmt(support(P))}</span></div>
          <div className="flex h-3 overflow-hidden rounded bg-black/60">
            {P.factions.map((f) => <div key={f.key} title={`${FACTIONS[f.key].name} ${fmt1((f.influence / total) * 100)}%`} style={{ width: `${(f.influence / total) * 100}%`, background: FACTIONS[f.key].color }} />)}
          </div>
        </div>
      </PageHeader>

      <div className="grid gap-5 lg:grid-cols-2">
        {P.factions.map((f) => {
          const d = FACTIONS[f.key];
          const members = s.npcs.filter((n) => n.kingdomId === P.id && n.alive && n.status === "aktif" && n.faction === f.key && n.age >= 16);
          const leader = [...members].sort((a, b) => b.charisma + b.ambition + (b.office ? 30 : 0) - (a.charisma + a.ambition + (a.office ? 30 : 0)))[0];
          const cost = Math.round(60 + f.influence * 3);
          return (
            <Card key={f.key} title={d.name} icon={d.icon} right={f.loyalty < 35 ? <Badge tone="red">tidak puas</Badge> : f.loyalty >= 65 ? <Badge tone="green">setia</Badge> : <Badge tone="gold">netral</Badge>}>
              <p className="text-xs text-amber-100/70">{d.desc}</p>
              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                <Meter value={(f.influence / total) * 100} label="Pengaruh" right={`${fmt1((f.influence / total) * 100)}%`} color={d.color} />
                <Meter value={f.loyalty} label="Loyalitas" />
                <Meter value={f.unrest} label="Kerusuhan" invert right={fmt(f.unrest)} />
              </div>
              <div className="mt-2 text-xs text-amber-100/60">Tokoh: {leader ? <Link href={`/npc/${leader.id}`} className="text-amber-200 hover:underline">{leader.name}</Link> : "—"} · {members.length} anggota dewasa</div>
              <div className="mt-2 text-xs text-amber-100/50">Menginginkan: {d.wants.join(" · ")}</div>
              <details className="mt-2 rounded-lg border border-amber-900/40 bg-black/25 p-2 text-xs" open>
                <summary className="cursor-pointer text-amber-200">Aturan yang berlaku bulan ini</summary>
                <ul className="mt-1.5 space-y-0.5">
                  {f.reasons.map((r, i) => <li key={i} className={r.trim().startsWith("-") ? "text-red-300" : "text-emerald-300"}>{r}</li>)}
                  {f.reasons.length === 0 && <li className="text-amber-100/50">Belum dihitung. Akhiri giliran.</li>}
                </ul>
              </details>
              <div className="mt-3 flex flex-wrap gap-2">
                <ActBtn action={{ type: "giftFaction", key: f.key }} className="btn btn-sm"><Icon name="gift" /> Hadiahi ({cost} emas)</ActBtn>
                {f.key !== "militer" && <ActBtn action={{ type: "suppressFaction", key: f.key }} className="btn btn-sm btn-red" confirmText={`Tekan ${d.name} dengan pasukan?`}><Icon name="shield" /> Tekan</ActBtn>}
              </div>
            </Card>
          );
        })}
      </div>
      <p className="mt-4 text-xs text-amber-100/50">Krisis faksi: JIKA kerusuhan &gt; 60 MAKA 25%/bulan terjadi krisis (bangsawan memberontak, jenderal berkomplot kudeta, gereja mengucilkan, saudagar embargo, rakyat memberontak, penyihir melepas monster).</p>
    </>
  );
}
