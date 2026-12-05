"use client";

import { Icon } from "@/components/icon";
import { Portrait } from "@/components/portrait";
import { Badge, Card, Empty, PageHeader } from "@/components/ui";
import type { Scene } from "@/game/types";
import { useGame, useGameState } from "@/lib/game-store";

const TONE: Record<Scene["mood"], "gold" | "red" | "green" | "blue" | "gray" | "purple"> = { hangat: "gold", tegang: "red", gelap: "gray", khidmat: "blue", lembut: "purple" };

export function AdeganPage() {
  const s = useGameState();
  const openScene = useGame((x) => x.openScene);
  const list = s.scenes.filter((sc) => sc.kingdomId === s.playerId).slice().reverse();
  return (
    <>
      <PageHeader title="Arsip Adegan" subtitle="Setiap percakapan, upacara, dan pertemuan rahasia tersimpan di sini. Putar ulang kapan saja: baca dialognya, perhatikan ritmenya, lalu buka proses inti di balik hasilnya." img="/images/throne-room.jpg" alt="Raja di ruang takhta" pos="center 40%" />
      {list.length === 0 ? (
        <Empty>Belum ada adegan. Berbincanglah dengan seseorang di halaman Dinasti atau NPC, atau kirim agen di panel Intelijen.</Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {list.map((sc) => (
            <Card key={sc.id} title={sc.title} icon="theater" right={<Badge tone={TONE[sc.mood]}>{sc.mood}</Badge>}>
              <div className="flex items-center gap-3">
                <div className="flex -space-x-2">
                  {sc.cast.slice(0, 3).map((c, i) => <Portrait key={i} face={c.face} gender={c.gender} age={c.age} culture={c.culture} faction={c.faction ?? "rakyat"} crown={c.crown} size={52} title={c.name} />)}
                </div>
                <div className="min-w-0 text-sm">
                  <div className="text-amber-100/70">{sc.place} · bulan {sc.turn}</div>
                  <div className="truncate text-amber-50/90">{sc.cast.map((c) => c.name.split(" ")[0]).join(" dan ")}</div>
                </div>
              </div>
              <p className="lead mt-2 text-amber-50/85">{sc.outcome}</p>
              <div className="mt-3 flex items-center justify-between">
                <span className="text-xs text-amber-100/50">{sc.beats.length} ketukan{sc.intimate ? " · tertutup tirai" : ""}</span>
                <button type="button" className="btn btn-sm btn-gold" onClick={() => openScene(sc.id)}><Icon name="play" size={13} /> Putar ulang</button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
