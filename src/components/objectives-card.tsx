"use client";

import Link from "@/components/glink";
import { Icon } from "@/components/icon";
import { Badge, Card, Meter } from "@/components/ui";
import { getPlayer } from "@/game/calc";
import { nextSteps, objectives } from "@/game/objectives";
import { useGameState } from "@/lib/game-store";

export function ObjectivesCard({ className = "" }: { className?: string }) {
  const s = useGameState();
  const P = getPlayer(s);
  const list = objectives(s, P);
  const done = list.filter((o) => o.done).length;
  const chapters = [...new Set(list.map((o) => o.chapter))];
  const next = nextSteps(list, 3);
  return (
    <Card title="Jalan Menuju Keabadian" icon="compass" className={className} right={<Badge tone="gold">{done} / {list.length}</Badge>}>
      <Meter value={done} max={list.length} color="#e8b84a" label="Kemajuan dinasti" right={`${Math.round((done / list.length) * 100)}%`} />
      <div className="mt-3 grid gap-2 md:grid-cols-3">
        {next.length === 0 && <p className="text-sm text-emerald-300 md:col-span-3">Seluruh tujuan terpenuhi. Kejar prestise sampai takhta Anda dikenang selamanya.</p>}
        {next.map((o, i) => (
          <Link key={o.id} href={o.href} className="group rounded-lg border border-amber-700/40 bg-black/35 p-3 transition hover:border-amber-400/70">
            <div className="label-caps text-[10px] text-amber-300/70">{i === 0 ? "Berikutnya" : "Selanjutnya"} · {o.chapter}</div>
            <div className="mt-0.5 font-bold text-amber-100">{o.title}</div>
            <div className="text-xs text-amber-100/60">{o.desc}</div>
          </Link>
        ))}
      </div>
      <details className="mt-3">
        <summary className="cursor-pointer text-sm text-amber-200">Lihat seluruh bab</summary>
        <div className="mt-2 grid gap-3 md:grid-cols-2">
          {chapters.map((c) => (
            <div key={c} className="rounded-lg border border-amber-900/40 bg-black/25 p-3">
              <div className="h-title mb-1 text-base font-bold text-amber-200">{c}</div>
              <ul className="space-y-1 text-sm">
                {list.filter((o) => o.chapter === c).map((o) => (
                  <li key={o.id} className={`flex items-start gap-1.5 ${o.done ? "text-emerald-300/90" : "text-amber-100/75"}`}>
                    <Icon name={o.done ? "check" : "dot-gold"} size={14} className="mt-1" />
                    <span><Link href={o.href} className="hover:underline">{o.title}</Link></span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </details>
    </Card>
  );
}
