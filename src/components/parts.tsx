import type { Part } from "@/game/calc";

export function PartsList({ parts, total, title, unit = "" }: { parts: Part[]; total: number; title: string; unit?: string }) {
  return (
    <div className="rounded-lg border border-amber-900/40 bg-black/30 p-3">
      <div className="mb-1.5 text-sm font-semibold text-amber-200">{title}</div>
      <ul className="space-y-0.5 text-xs">
        {parts.map((p) => (
          <li key={p.label} className="flex justify-between gap-2">
            <span className="text-amber-100/70">{p.label}</span>
            <span className={p.v >= 0 ? "text-emerald-300" : "text-red-300"}>{p.v >= 0 ? "+" : ""}{(Math.round(p.v * 10) / 10).toLocaleString("id-ID")}{unit}</span>
          </li>
        ))}
      </ul>
      <div className="mt-1.5 flex justify-between border-t border-amber-900/40 pt-1.5 text-sm font-bold text-amber-100">
        <span>Target</span>
        <span>{(Math.round(total * 10) / 10).toLocaleString("id-ID")}{unit}</span>
      </div>
    </div>
  );
}
