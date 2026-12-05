"use client";

import Link from "@/components/glink";
import { Empty, PageHeader } from "@/components/ui";
import { getPlayer } from "@/game/calc";
import type { LogCat } from "@/game/types";
import { useGameState } from "@/lib/game-store";

const CATS: { key: LogCat | "semua"; label: string }[] = [
  { key: "semua", label: "Semua" }, { key: "kekuasaan", label: "Kekuasaan" }, { key: "keluarga", label: "Keluarga" }, { key: "perang", label: "Perang" },
  { key: "diplomasi", label: "Diplomasi" }, { key: "monster", label: "Monster" }, { key: "militer", label: "Militer" }, { key: "guild", label: "Guild" },
  { key: "faksi", label: "Faksi" }, { key: "ekonomi", label: "Ekonomi" }, { key: "bangun", label: "Bangun" }, { key: "aturan", label: "Aturan" },
  { key: "peristiwa", label: "Peristiwa" }, { key: "npc", label: "NPC" }, { key: "intel", label: "Intelijen" }, { key: "rumah", label: "Rumah Tangga" },
];

export function KronikPage({ cat }: { cat: string }) {
  const s = useGameState();
  const P = getPlayer(s);
  const list = s.log.filter((l) => (l.kingdomId === P.id || l.kingdomId === 0) && (cat === "semua" || l.cat === cat)).slice().reverse().slice(0, 150);
  return (
    <>
      <PageHeader title="Kronik Kerajaan" subtitle="Catatan semua kejadian. Buka 'Mengapa?' pada entri untuk melihat rumus jika-maka yang memicunya." />
      <div className="mb-4 flex flex-wrap gap-1.5">
        {CATS.map((c) => (
          <Link key={c.key} href={c.key === "semua" ? "/kronik" : `/kronik/${c.key}`} className={`chip ${cat === c.key ? "!border-amber-300 !bg-amber-500/30" : "hover:bg-white/5"}`}>{c.label}</Link>
        ))}
      </div>
      {list.length === 0 ? <Empty>Belum ada catatan untuk kategori ini.</Empty> : (
        <ul className="space-y-1.5">
          {list.map((l) => (
            <li key={l.id} className={`rounded-lg border-l-4 bg-[#17130d] px-3 py-2 text-sm ${l.sev === 2 ? "border-red-500" : l.sev === 1 ? "border-amber-500" : "border-zinc-600"}`}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-amber-100/40">Tahun {Math.floor(l.turn / 12) + 1} · B{(l.turn % 12) + 1}</span>
                <span className="chip !py-0">{l.cat}</span>
                {l.kingdomId === 0 && <span className="chip !py-0 !text-sky-300">dunia</span>}
              </div>
              <div className="mt-0.5 text-amber-50/90">{l.text}</div>
              {l.why && <details className="mt-1 text-xs text-amber-100/60"><summary className="cursor-pointer text-amber-300/80">Mengapa?</summary><div className="mt-0.5 font-mono">{l.why}</div></details>}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
