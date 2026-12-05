"use client";

import { useGameState } from "@/lib/game-store";
import { Icon } from "@/components/icon";
import { ActBtn } from "@/components/client";
import { Badge, Card, Empty, Meter, Note, PageHeader } from "@/components/ui";
import { getPlayer, mercEffective, mercsOf, warsOf } from "@/game/calc";
import { UNITS } from "@/game/data";
import { fmt } from "@/lib/fmt";

export function BayaranPage() {
  const s = useGameState();
  const P = getPlayer(s);
  const hired = mercsOf(s, P.id);
  const market = s.mercs.filter((m) => m.employerId === null).sort((a, b) => mercEffective(b) / b.wage - mercEffective(a) / a.wage);
  const atWar = warsOf(s, P.id).length > 0;
  return (
    <>
      <PageHeader title="Tentara Bayaran" subtitle="Kompi sewaan murah di awal, mahal di akhir. Mereka setia pada gaji: telat membayar atau musuh menawarkan lebih banyak, dan mereka pergi." img="/images/mercenaries.jpg" alt="Tentara bayaran menghitung koin emas di meja kedai" pos="center 40%" />

      <Card title={`Disewa Kerajaan (${hired.length})`} icon="sword">
        {hired.length === 0 ? <Empty>Belum menyewa kompi apa pun.</Empty> : (
          <div className="grid gap-3 md:grid-cols-2">
            {hired.map((m) => {
              const defect = (m.greed / 100) * (1 - m.loyalty / 100) * 0.25;
              return (
                <div key={m.id} className="rounded-lg border border-amber-900/50 bg-black/25 p-3">
                  <div className="flex justify-between"><b className="text-amber-100">{m.name}</b><Badge tone="blue"><Icon name={UNITS[m.kind].icon} /> {m.size} {UNITS[m.kind].name}</Badge></div>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <Meter value={m.loyalty} label="Loyalitas" />
                    <Meter value={m.quality} max={10} label="Kualitas" color="#60a5fa" right={`${m.quality}/10`} />
                  </div>
                  <div className="mt-2 text-xs text-amber-100/60">Gaji {m.wage} emas/bln · kontrak {m.contractLeft} bln · tunggakan {m.unpaid}</div>
                  {atWar && <div className="text-xs text-red-300">Risiko membelot/bulan saat perang: {(defect * 100).toFixed(1)}% = serakah {m.greed}% × (1 − loyal {Math.round(m.loyalty)}%) × 0,25</div>}
                  <div className="mt-2 flex gap-2">
                    <ActBtn action={{ type: "renewMerc", id: m.id }} className="btn btn-sm btn-green">Perpanjang 12 bln ({m.wage * 3} emas)</ActBtn>
                    <ActBtn action={{ type: "releaseMerc", id: m.id }} className="btn btn-sm btn-red" confirmText={`Lepas ${m.name}?`}>Lepas</ActBtn>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        <Note>JIKA kas kosong MAKA tunggakan naik dan loyalitas bayaran turun 12 × tunggakan. JIKA loyalitas &lt; 15 MAKA mereka memberontak, menjarah 80 emas, lalu pergi. JIKA sedang perang DAN musuh lebih kaya MAKA mereka dapat membelot ke musuh.</Note>
      </Card>

      <Card title={`Bursa Tentara Bayaran (${market.length})`} icon="beer" className="mt-5">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {market.map((m) => (
            <div key={m.id} className="rounded-lg border border-amber-900/50 bg-black/25 p-3">
              <div className="flex justify-between gap-2"><b className="text-amber-100">{m.name}</b><Badge tone="gold"><Icon name="star" size={12} /> {m.quality}</Badge></div>
              <div className="text-sm text-amber-50/80"><Icon name={UNITS[m.kind].icon} /> {m.size} {UNITS[m.kind].name} <span className="text-xs text-amber-100/50">(efektif {fmt(mercEffective(m))})</span></div>
              <div className="mt-1 text-xs text-amber-100/60">Gaji {m.wage} emas/bln · tanda tangan {m.hireCost} emas · total 12 bln: {fmt(m.hireCost + m.wage * 12)} emas</div>
              <div className="text-xs text-amber-100/50">Loyalitas awal {m.loyalty} · keserakahan {m.greed}</div>
              <div className="mt-2"><ActBtn action={{ type: "hireMerc", id: m.id }} className="btn btn-sm btn-gold" disabled={P.res.emas < m.hireCost}>Sewa ({m.hireCost} emas)</ActBtn></div>
            </div>
          ))}
        </div>
        <Note>Kompi di bursa diperbarui tiap bulan dan bisa direbut kerajaan lain. Jumlah efektif = ukuran × (0,5 + 0,1 × kualitas). Daftar diurutkan menurut kekuatan efektif per gaji.</Note>
      </Card>
    </>
  );
}
