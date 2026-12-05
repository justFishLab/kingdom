"use client";

import { useMemo } from "react";
import Link from "@/components/glink";
import { getPlayer } from "@/game/calc";
import { FACTIONS } from "@/game/data";
import { givenOf } from "@/game/names";
import { useGameState } from "@/lib/game-store";

const TIE_COLOR = { sahabat: "#34d399", saingan: "#f87171", pelindung: "#60a5fa" } as const;

// Jaringan istana: simpul = tokoh (ukuran menurut pengaruh sosial), garis = ikatan dan hubungan keluarga.
export function CourtGraph() {
  const s = useGameState();
  const P = getPlayer(s);
  const { nodes, edges } = useMemo(() => {
    const list = s.npcs.filter((n) => n.kingdomId === P.id && n.alive && n.age >= 16).sort((a, b) => b.clout - a.clout).slice(0, 22);
    const R = 150;
    const nodes = list.map((n, i) => ({ n, x: 190 + R * Math.cos((i / list.length) * Math.PI * 2 - Math.PI / 2), y: 175 + R * 0.88 * Math.sin((i / list.length) * Math.PI * 2 - Math.PI / 2) }));
    const pos = new Map(nodes.map((q) => [q.n.id, q]));
    const edges: { x1: number; y1: number; x2: number; y2: number; color: string; dash?: string; w: number }[] = [];
    for (const t of s.ties) {
      const a = pos.get(t.a);
      const b = pos.get(t.b);
      if (a && b) edges.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, color: TIE_COLOR[t.kind], w: 1 + Math.abs(t.v) / 40 });
    }
    for (const { n } of nodes) {
      for (const other of [n.spouseId, n.parentId, n.coParentId]) {
        const a = pos.get(n.id);
        const b = other != null ? pos.get(other) : undefined;
        if (a && b) edges.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, color: "#a8a29e", dash: "3 3", w: 1 });
      }
    }
    return { nodes, edges };
  }, [s, P.id]);

  return (
    <div>
      <svg viewBox="0 0 380 350" className="w-full" role="img" aria-label="Jaringan sosial istana">
        {edges.map((e, i) => <line key={i} x1={e.x1} y1={e.y1} x2={e.x2} y2={e.y2} stroke={e.color} strokeWidth={e.w} strokeDasharray={e.dash} opacity={0.75} />)}
        {nodes.map(({ n, x, y }) => (
          <Link key={n.id} href={`/npc/${n.id}`}>
            <circle cx={x} cy={y} r={5 + n.clout / 11} fill={FACTIONS[n.faction].color} stroke={n.id === P.rulerId ? "#fff" : "#0a0806"} strokeWidth={n.id === P.rulerId ? 2.5 : 1.2} />
            <text x={x} y={y + 5 + n.clout / 11 + 10} textAnchor="middle" fontSize="8.5" fill="#f1e4c3">{givenOf(n.name)}</text>
            <title>{n.name} (pengaruh {n.clout})</title>
          </Link>
        ))}
      </svg>
      <div className="mt-1 flex flex-wrap gap-3 text-xs text-amber-100/70">
        <span className="flex items-center gap-1"><span className="h-0.5 w-5" style={{ background: TIE_COLOR.sahabat }} /> sahabat</span>
        <span className="flex items-center gap-1"><span className="h-0.5 w-5" style={{ background: TIE_COLOR.saingan }} /> saingan</span>
        <span className="flex items-center gap-1"><span className="h-0.5 w-5" style={{ background: TIE_COLOR.pelindung }} /> pelindung</span>
        <span className="flex items-center gap-1"><span className="h-0.5 w-5 border-t border-dashed border-stone-400" /> keluarga</span>
      </div>
    </div>
  );
}
