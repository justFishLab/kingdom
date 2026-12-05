"use client";

import { ActBtn } from "@/components/client";
import { Icon } from "@/components/icon";
import { Meter } from "@/components/ui";
import { getPlayer } from "@/game/calc";
import { listInteractions, type InteractionGroup, type InteractionOption } from "@/game/interactions";
import type { Npc } from "@/game/types";
import { useGameState } from "@/lib/game-store";

const GROUP_LABEL: Record<InteractionGroup, string> = { umum: "Pergaulan", asmara: "Asmara dan pendamping", keluarga: "Keluarga", anak: "Pengasuhan" };
const GROUP_ICON: Record<InteractionGroup, string> = { umum: "users", asmara: "heart", keluarga: "crown", anak: "baby" };
const ORDER: InteractionGroup[] = ["asmara", "anak", "keluarga", "umum"];

export function RelMeters({ n }: { n: Npc }) {
  return (
    <div className="grid gap-2 sm:grid-cols-3">
      <Meter value={n.kasih} label="Kasih" color="#f472b6" />
      <Meter value={n.percaya} label="Percaya" color="#38bdf8" />
      <Meter value={n.gentar} label="Gentar" color="#a78bfa" />
    </div>
  );
}

function OptionRow({ o, id }: { o: InteractionOption; id: number }) {
  const confirm = o.key === "lepas" ? "Lepaskan status pendamping? Faksi asalnya akan tersinggung." : o.key === "pinang" ? `${o.label}? Biaya ${o.cost} emas.` : undefined;
  return (
    <div className={`rounded-lg border p-2.5 ${o.enabled ? "border-amber-800/50 bg-black/30" : "border-zinc-800 bg-black/20 opacity-70"}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-sm font-semibold text-amber-100">{o.label}</div>
          <div className="text-xs text-amber-100/60">{o.desc}</div>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {o.cost > 0 && <span className="chip"><Icon name="res-emas" size={13} /> {o.cost}</span>}
            {o.cdLeft > 0 && <span className="chip"><Icon name="hourglass" size={12} /> {o.cdLeft} bln</span>}
            {o.reason && !o.enabled && o.cdLeft === 0 && <span className="chip !border-red-800/60 !text-red-200">{o.reason}</span>}
          </div>
        </div>
        <ActBtn action={{ type: "interact", id, key: o.key, arg: o.arg ?? "" }} className={`btn btn-sm ${o.danger ? "btn-red" : o.group === "asmara" ? "btn-gold" : ""}`} disabled={!o.enabled} confirmText={confirm}>
          Lakukan
        </ActBtn>
      </div>
    </div>
  );
}

export function InteractionPanel({ n, keys }: { n: Npc; keys?: string[] }) {
  const s = useGameState();
  const P = getPlayer(s);
  let opts = listInteractions(s, P, n);
  if (keys) opts = opts.filter((o) => keys.includes(o.key));
  if (!opts.length) return <p className="text-sm text-amber-100/55">Tidak ada interaksi yang tersedia untuk tokoh ini.</p>;
  return (
    <div className="space-y-4">
      {ORDER.map((g) => {
        const list = opts.filter((o) => o.group === g);
        if (!list.length) return null;
        return (
          <div key={g}>
            <div className="label-caps mb-1.5 flex items-center gap-1.5 text-[11px] text-amber-300/80"><Icon name={GROUP_ICON[g]} size={14} /> {GROUP_LABEL[g]}</div>
            <div className="space-y-2">{list.map((o) => <OptionRow key={o.key + (o.arg ?? "")} o={o} id={n.id} />)}</div>
          </div>
        );
      })}
    </div>
  );
}
