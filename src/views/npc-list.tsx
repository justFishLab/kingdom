"use client";

import Link from "@/components/glink";
import { Icon } from "@/components/icon";
import { NpcFace } from "@/components/portrait";
import { Badge, Card, Empty, Meter, PageHeader } from "@/components/ui";
import { getPlayer } from "@/game/calc";
import { FACTIONS, OFFICES, TRAITS } from "@/game/data";
import type { Kingdom, Npc } from "@/game/types";
import { useGameState } from "@/lib/game-store";
import { npcStatusLabel, npcTitle } from "@/lib/npc";

function NpcCard({ n, P, isHeir }: { n: Npc; P: Kingdom; isHeir: boolean }) {
  const f = FACTIONS[n.faction];
  return (
    <Link href={`/npc/${n.id}`} className={`panel block p-3 transition hover:border-amber-500/60 ${n.alive && n.status === "aktif" ? "" : "opacity-60"}`}>
      <div className="flex items-start gap-3">
        <NpcFace n={n} size={66} heir={isHeir} dim={!n.alive} />
        <div className="min-w-0 flex-1">
          <div className="h-title truncate text-lg text-amber-100">{n.name}</div>
          {n.epithet && <div className="truncate text-xs italic text-amber-100/55">{n.epithet}</div>}
          <div className="text-xs text-amber-100/60">{npcTitle(n, P)} · {n.age} th</div>
          <span className="chip mt-1" style={{ borderColor: f.color, color: f.color }}><Icon name={f.icon} size={12} /> {f.name.split(" ")[0]}</span>
        </div>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-2">
        <Meter value={n.loyalty} label="Setia" />
        <Meter value={n.kasih} label="Kasih" color="#f472b6" />
        <Meter value={n.ambition} label="Ambisi" invert color="#a78bfa" />
      </div>
      <div className="mt-2 flex flex-wrap gap-1">
        {isHeir && <Badge tone="gold"><Icon name="crown" size={11} /> Pewaris</Badge>}
        {n.office && <Badge tone="blue"><Icon name={OFFICES[n.office].icon} size={11} /> {OFFICES[n.office].name}</Badge>}
        {n.plot?.revealed && <Badge tone="red"><Icon name="alert" size={11} /> komplot {n.plot.kind}</Badge>}
        {n.hamilSampai != null && <Badge tone="purple">mengandung</Badge>}
        {n.status !== "aktif" && <Badge tone="gray">{npcStatusLabel(n)}</Badge>}
        {n.traits.map((t) => <Badge key={t} tone="gray">{TRAITS[t].name}</Badge>)}
      </div>
    </Link>
  );
}

export function NpcListPage() {
  const s = useGameState();
  const P = getPlayer(s);
  const all = s.npcs.filter((n) => n.kingdomId === P.id);
  const live = all.filter((n) => n.alive);
  const royal = live.filter((n) => n.status === "aktif" && n.kin !== "abdi");
  const court = live.filter((n) => n.status === "aktif" && n.kin === "abdi");
  const held = live.filter((n) => n.status !== "aktif");
  const dead = all.filter((n) => !n.alive).slice(-8).reverse();
  return (
    <>
      <PageHeader title="Anggota Kerajaan dan Istana" subtitle="Setiap tokoh punya wajah, kemampuan, watak, dan hubungan pribadi dengan penguasa. Buka satu tokoh untuk berbicara dengannya, dan setiap interaksi akan menjadi adegan yang bisa dibaca." img="/images/court.jpg" alt="Anggota istana" pos="center 30%" />
      <div className="space-y-6">
        <Card title={`Keluarga Kerajaan (${royal.length})`} icon="crown">
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">{royal.map((n) => <NpcCard key={n.id} n={n} P={P} isHeir={P.heirId === n.id} />)}</div>
        </Card>
        <Card title={`Pejabat dan Tokoh Faksi (${court.length})`} icon="medal">
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">{court.map((n) => <NpcCard key={n.id} n={n} P={P} isHeir={false} />)}</div>
        </Card>
        {held.length > 0 && (
          <Card title="Dipenjara atau Diasingkan" icon="chain">
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">{held.map((n) => <NpcCard key={n.id} n={n} P={P} isHeir={false} />)}</div>
          </Card>
        )}
        <Card title="Pemakaman Kerajaan" icon="flame">
          {dead.length === 0 ? <Empty>Belum ada yang wafat.</Empty> : (
            <ul className="space-y-1 text-sm">{dead.map((n) => <li key={n.id} className="text-amber-100/70">{n.name} ({n.age} th): {n.deathCause}</li>)}</ul>
          )}
        </Card>
      </div>
    </>
  );
}
