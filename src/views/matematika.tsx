"use client";

import { useGameState } from "@/lib/game-store";
import { conceptionChance } from "@/game/interactions";
import { Icon } from "@/components/icon";
import { BattleSim } from "@/components/client-extra";
import { PartsList } from "@/components/parts";
import { Card, Note, PageHeader } from "@/components/ui";
import { permaisuriOf, rulerOf, economy, getPlayer, happinessTarget, popCap, popGrowth, successProb, seasonOf } from "@/game/calc";
import { BUILDINGS, SEASONS } from "@/game/data";
import { buildingCost, costText } from "@/game/cost";
import { fmt, fmt1 } from "@/lib/fmt";

function Row({ label, f, v, tone }: { label: string; f?: string; v: string; tone?: "good" | "bad" }) {
  return (
    <li className="flex items-baseline justify-between gap-3 border-b border-amber-900/20 py-1">
      <span className="text-amber-100/80">{label}{f && <span className="ml-2 font-mono text-[11px] text-amber-300/60">{f}</span>}</span>
      <b className={tone === "good" ? "text-emerald-300" : tone === "bad" ? "text-red-300" : "text-amber-100"}>{v}</b>
    </li>
  );
}

export function MatematikaPage() {
  const s = useGameState();
  const P = getPlayer(s);
  const e = economy(s, P);
  const h = happinessTarget(s, P);
  const cap = popCap(P);
  const g = popGrowth(P);
  const R0 = rulerOf(s, P);
  const per0 = permaisuriOf(s, P);
  const conc = per0 ? conceptionChance(R0, per0) : 0;
  const pasarCosts = [0, 1, 2, 3, 4].map((i) => Math.round(120 * Math.pow(1.28, P.buildings.pasar + i)));
  void BUILDINGS; void buildingCost; void costText;
  return (
    <>
      <PageHeader title="Laboratorium Matematika" subtitle="Semua rumus yang menggerakkan kerajaan Anda, dengan angka nyata bulan ini. Gunakan simulator di bawah untuk menguji pertempuran sebelum mengirim pasukan." />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Pangan" >
          <ul className="text-sm">
            <Row label={`Panen (${SEASONS[seasonOf(s.turn)]})`} f="ladang × 30 × musim × (1 − monster)" v={`${P.buildings.ladang} × 30 × ${e.seasonMult} × ${(1 - e.raidPenalty).toFixed(2)} = ${fmt1(e.foodProd)}`} />
            <Row label="Konsumsi rakyat" f="pop × 0,03 (×0,8 jatah)" v={`−${fmt1(e.popCons)}`} />
            <Row label="Konsumsi pasukan" f="prajurit × 0,05" v={`−${fmt1(e.armyCons)}`} />
            <Row label="Pembusukan" f="1% × (stok − 300)" v={`−${fmt1(e.spoil)}`} />
            <Row label="Arus pangan / bulan" v={fmt1(e.foodNet)} tone={e.foodNet >= 0 ? "good" : "bad"} />
          </ul>
        </Card>
        <Card title="Emas">
          <ul className="text-sm">
            <Row label="Dasar pajak" f="pop × tarif × 0,5" v={`${fmt(P.pop)} × ${(P.taxRate * 100).toFixed(0)}% × 0,5 = ${fmt1(e.taxBase)}`} />
            <Row label="Pengali" f="1 + pasar + admin + bebas + wibawa" v={`1 + ${e.marketBonus.toFixed(2)} + ${e.adminBonus.toFixed(2)} + ${e.openTradeBonus.toFixed(2)} + ${e.authBonus.toFixed(2)}`} />
            <Row label="Korupsi bendahara" f="0,03 + (serakah − 0,5×admin)/500" v={`−${(e.corruption * 100).toFixed(1)}%`} />
            <Row label="Pajak bersih" v={fmt1(e.tax)} />
            <Row label="Pendapatan pasar + dagang" v={`${fmt1(e.flat)} + ${fmt1(e.trade)}`} />
            <Row label="Upkeep pasukan / bayaran" v={`−${fmt1(e.upkeepUnits)} / −${fmt1(e.upkeepMercs)}`} />
            <Row label="Perawatan bangunan / istana" f="1,5 × level; 10 + 4×jabatan + 3×petualang" v={`−${fmt1(e.upkeepBuildings)} / −${fmt1(e.upkeepCourt)}`} />
            <Row label="Arus emas / bulan" v={fmt1(e.goldNet)} tone={e.goldNet >= 0 ? "good" : "bad"} />
          </ul>
        </Card>
        <Card title="Pertumbuhan Penduduk">
          <ul className="text-sm">
            <Row label="Kapasitas" f="1500 + 400×rumah + 300×istana" v={fmt(cap)} />
            <Row label="Pertumbuhan / bulan" f="pop × 0,02 × (1 − pop/kap) × (0,4 + bahagia/100) + 2" v={`${g >= 0 ? "+" : ""}${fmt1(g)}`} tone={g >= 0 ? "good" : "bad"} />
            <Row label="Jika pop > kapasitas" f="−3% × kelebihan" v={P.pop > cap ? fmt1(-(P.pop - cap) * 0.03) : "tidak berlaku"} />
          </ul>
          <Note>Kebahagiaan Anda {fmt(P.happiness)} bergerak 22%/bulan menuju target {fmt(h.target)}.</Note>
        </Card>
        <PartsList title="Rincian target kebahagiaan" parts={h.parts} total={h.target} />
        <Card title="Biaya Bangunan">
          <p className="text-sm text-amber-100/80">Biaya = biaya dasar × 1,28<sup>(jumlah + antrean)</sup>. Contoh Pasar (dasar <Icon name="res-emas" />120) untuk 5 pembangunan berikutnya:</p>
          <p className="mt-2 font-mono text-sm text-amber-200">{pasarCosts.map((c) => `${c}`).join(" → ")}</p>
        </Card>
        <Card title="Peluang Misi Guild & Komplot">
          <p className="text-sm text-amber-100/80">Peluang misi = 1 / (1 + e<sup>−4(r − 1)</sup>), r = kekuatan regu ÷ kebutuhan.</p>
          <div className="mt-2 grid grid-cols-6 gap-1 text-center text-xs">
            {[0.5, 0.8, 1, 1.2, 1.5, 2].map((r) => <div key={r} className="rounded bg-black/30 p-1.5"><div className="text-amber-100/60">r={r}</div><b className="text-amber-200">{Math.round(successProb(r, 1) * 100)}%</b></div>)}
          </div>
          <p className="mt-3 text-sm text-amber-100/80">Kudeta berhasil dengan peluang = A / (A + D). A = Σ(10 + 0,3×militer + 0,2×intrik + 0,2×karisma) + bonus militer + 30; D = 50 + 0,5×legitimasi + 0,3×kekuasaan + 0,25×Σloyalitas pejabat + 0,3×militer panglima.</p>
        </Card>
      </div>

      <Card title="Hubungan, Keluarga, dan Komplot" icon="heart" className="mt-5">
        <ul className="text-sm">
          <Row label="Peluang hamil per malam" f="0,32 × kesuburan(ibu) × kesuburan(ayah), maks 0,4" v={per0 ? `${(conc * 100).toFixed(0)}% (dengan ${per0.name})` : "tanpa permaisuri"} />
          <Row label="Kesuburan wanita" f="18-30: 1 · 31-37: 1→0,5 · 38-44: 0,5→0,1 · di atas 44: 0" v="kurva linear" />
          <Row label="Peluang rayuan diterima" f="0,25 + (karisma−50)/200 + (kasih−30)/150 − (kehormatan−50)/300 + (ambisi−50)/400" v="dibatasi 5%-90%" />
          <Row label="Target loyalitas NPC" f="0,45×faksi + 0,2×legitimasi + ... + 0,12×(kasih−40) + 0,05×(percaya−40) + 0,06×gentar" v="bergerak 12% per bulan" />
          <Row label="Pengaruh sosial" f="40×derajat/maks + 60×betweenness/maks + bonus jabatan" v="graf ikatan istana" />
          <Row label="Deteksi komplot" f="(0,06 + intrigue/400 + 0,07×dinas + 0,01×pendukung) × tahap + 0,03×saingan" v="tahap: merekrut 0,7 · merencanakan 1 · siap 1,4 · bergerak 1,8" />
        </ul>
      </Card>

      <Card title="Simulator Pertempuran" className="mt-5">
        <p className="mb-3 text-sm text-amber-100/70">Kekuatan = √(Σ n·atk·(1+counter) × Σ n·def) × moral × (1 + panglima/250) × benteng. Pemenang ditentukan dengan acak ±15%. Kerugian pemenang = 0,28 / rasio (3–30%), kerugian pecundang = 0,3 + 0,25 × (rasio − 1) (30–90%).</p>
        <BattleSim />
      </Card>
    </>
  );
}
