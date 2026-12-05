"use client";

import { useGameState } from "@/lib/game-store";
import { DecisionCard } from "@/components/client";
import { Empty, PageHeader } from "@/components/ui";
import { getPlayer } from "@/game/calc";

export function KeputusanPage() {
  const s = useGameState();
  const P = getPlayer(s);
  const list = s.decisions.filter((d) => d.kingdomId === P.id);
  return (
    <>
      <PageHeader title="Meja Keputusan" subtitle="Tuntutan faksi, komplot, peristiwa, dan tawaran diplomasi. Setiap opsi punya akibat JIKA–MAKA. Jika dibiarkan, keputusan bawaan dipilih otomatis saat kedaluwarsa." img="/images/throne-room.jpg" alt="Raja duduk di singgasana yang diterangi lilin" pos="center 35%" />
      {list.length === 0 ? <Empty>Tidak ada keputusan menunggu. Akhiri giliran untuk melihat apa yang terjadi.</Empty> : (
        <div className="space-y-4">{list.map((d) => <DecisionCard key={d.id} d={d} turn={s.turn} />)}</div>
      )}
    </>
  );
}
