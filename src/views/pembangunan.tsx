"use client";

import { useGameState } from "@/lib/game-store";
import { Emblem, Icon } from "@/components/icon";
import { ActBtn } from "@/components/client";
import { Badge, Card, Empty, Meter, PageHeader } from "@/components/ui";
import { BUILDING_KEYS, economy, getPlayer, popCap } from "@/game/calc";
import { BUILDINGS, RES_META } from "@/game/data";
import { buildingCost, canAfford, costText, reqMet } from "@/game/cost";
import { fmt, fmt1 } from "@/lib/fmt";

export function PembangunanPage() {
  const s = useGameState();
  const P = getPlayer(s);
  const e = economy(s, P);
  const maxQ = 4 + P.buildings.istana;
  return (
    <>
      <PageHeader title="Pembangunan" subtitle="Bangun ladang, tambang, pasar, benteng, kuil, menara sihir, dan monumen. Biaya naik 28% untuk tiap bangunan sejenis. Antrean maksimal bertambah seiring istana." img="/images/construction.jpg" alt="Pembangunan kota dengan tembok batu dan perancah kayu" pos="center 55%" />

      <div className="mb-5 grid gap-5 lg:grid-cols-[1fr_320px]">
        <Card title={`Antrean Pembangunan (${P.queue.length}/${maxQ})`} icon="bricks">
          {P.queue.length === 0 ? <Empty>Tidak ada pembangunan berjalan.</Empty> : (
            <ul className="space-y-2">
              {P.queue.map((q, i) => (
                <li key={i} className="rounded-lg bg-black/25 p-2.5 text-sm">
                  <div className="flex justify-between"><span><Icon name={BUILDINGS[q.key].icon} /> {BUILDINGS[q.key].name}</span><span className="text-amber-100/60">{q.left} bulan lagi</span></div>
                  <Meter value={BUILDINGS[q.key].time - q.left} max={BUILDINGS[q.key].time} color="#e8b84a" />
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Produksi Bulanan" icon="cog">
          <ul className="space-y-1 text-sm">
            <li className="flex justify-between"><span><Icon name="res-pangan" /> Pangan (×{e.seasonMult} musim)</span><b>{fmt1(e.foodProd)}</b></li>
            <li className="flex justify-between"><span><Icon name="res-kayu" /> Kayu</span><b>{fmt1(e.kayu)}</b></li>
            <li className="flex justify-between"><span><Icon name="res-batu" /> Batu</span><b>{fmt1(e.batu)}</b></li>
            <li className="flex justify-between"><span><Icon name="chain" /> Besi</span><b>{fmt1(e.besi)}</b></li>
            <li className="flex justify-between"><span><Icon name="res-mana" /> Mana</span><b>{fmt1(e.mana)}</b></li>
            <li className="flex justify-between"><span><Icon name="pop" /> Kapasitas penduduk</span><b>{fmt(popCap(P))}</b></li>
          </ul>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {BUILDING_KEYS.map((key) => {
          const def = BUILDINGS[key];
          const queued = P.queue.filter((q) => q.key === key).length;
          const count = P.buildings[key];
          const cost = buildingCost(P, key);
          const afford = canAfford(P, cost);
          const req = reqMet(P, def.req);
          const maxed = count + queued >= def.max;
          const full = P.queue.length >= maxQ;
          return (
            <div key={key} className="panel p-4">
              <div className="flex items-start justify-between">
                <h3 className="h-title flex items-center gap-2.5 text-base font-bold text-amber-200"><Emblem name={def.icon} size={42} /> {def.name}</h3>
                <Badge tone={count > 0 ? "green" : "gray"}>Lv {count}{queued ? ` (+${queued})` : ""}/{def.max}</Badge>
              </div>
              <p className="mt-1 text-xs text-amber-100/60">{def.desc}</p>
              <p className="mt-1 text-sm text-emerald-300">{def.effect}</p>
              <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
                {(Object.keys(cost) as (keyof typeof cost)[]).map((r) => (
                  <span key={r} className={`chip ${P.res[r] < (cost[r] as number) ? "!border-red-700 !text-red-300" : ""}`}><Icon name={RES_META[r].icon} /> {cost[r]}</span>
                ))}
                <span className="chip"><Icon name="hourglass" /> {def.time} bln</span>
              </div>
              {def.req && !req && <p className="mt-1 text-xs text-red-300">Butuh {BUILDINGS[def.req.b].name} Lv{def.req.lvl}</p>}
              <div className="mt-3">
                <ActBtn action={{ type: "build", key }} className="btn btn-sm w-full" disabled={maxed || !req || full || !afford} title={costText(cost)}>
                  {maxed ? "Batas tercapai" : !req ? "Syarat belum terpenuhi" : full ? "Antrean penuh" : !afford ? "Sumber daya kurang" : `Bangun ${def.name}`}
                </ActBtn>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
