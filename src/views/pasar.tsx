"use client";

import { useGameState } from "@/lib/game-store";
import { Icon } from "@/components/icon";
import { NumAct } from "@/components/client";
import { Card, Note, PageHeader } from "@/components/ui";
import { RES_KEYS, economy, getPlayer } from "@/game/calc";
import { RES_META } from "@/game/data";
import type { ResKey } from "@/game/types";
import { fmt, fmt1, sign } from "@/lib/fmt";

export function PasarPage() {
  const s = useGameState();
  const P = getPlayer(s);
  const e = economy(s, P);
  const bonus = Math.min(0.2, P.buildings.pasar * 0.02);
  const flows: Record<ResKey, number> = { emas: e.goldNet, pangan: e.foodNet, kayu: e.kayu, batu: e.batu, besi: e.besi, mana: e.mana };
  return (
    <>
      <PageHeader title="Pasar & Perdagangan" subtitle="Beli dan jual sumber daya dengan saudagar. Harga dasar dikalikan selisih jual-beli yang menyempit seiring jumlah pasar." />
      <Card title="Bursa Kerajaan" icon="res-emas">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead><tr><th className="th">Sumber daya</th><th className="th">Stok</th><th className="th">Arus/bln</th><th className="th">Harga beli</th><th className="th">Harga jual</th><th className="th">Beli</th><th className="th">Jual</th></tr></thead>
            <tbody>
              {RES_KEYS.filter((r) => r !== "emas").map((r) => {
                const price = RES_META[r].price;
                return (
                  <tr key={r} className="border-t border-amber-900/30">
                    <td className="td"><Icon name={RES_META[r].icon} /> {RES_META[r].name}</td>
                    <td className="td">{fmt(P.res[r])}</td>
                    <td className={`td ${flows[r] >= 0 ? "text-emerald-300" : "text-red-300"}`}>{sign(flows[r])}</td>
                    <td className="td">{fmt1(price * (1.25 - bonus))} emas</td>
                    <td className="td">{fmt1(price * (0.75 + bonus))} emas</td>
                    <td className="td"><NumAct action={{ type: "trade", res: r, mode: "beli" }} field="amount" defaultValue={50} label="Beli" /></td>
                    <td className="td"><NumAct action={{ type: "trade", res: r, mode: "jual" }} field="amount" defaultValue={50} label="Jual" className="btn btn-sm btn-green" /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <Note>Rumus: harga beli = harga dasar × (1,25 − 0,02 × jumlah pasar, maks 0,2) · harga jual = harga dasar × (0,75 + 0,02 × jumlah pasar). Anda punya {P.buildings.pasar} pasar → bonus {Math.round(bonus * 100)}%. Aturan JIKA–MAKA (halaman Aturan) dapat membeli pangan otomatis saat stok menipis.</Note>
      </Card>
    </>
  );
}
