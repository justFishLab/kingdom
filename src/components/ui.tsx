import Image from "next/image";
import type { ReactNode } from "react";
import { Emblem } from "@/components/icon";

export function PageHeader({ title, subtitle, img, pos = "center", aside, children }: { title: string; subtitle?: string; img?: string; alt?: string; pos?: string; aside?: ReactNode; children?: ReactNode }) {
  return (
    <div className="hero-frame relative mb-6 overflow-hidden rounded-2xl border border-amber-600/35 bg-[#17110a]">
      {img === "/images/hero-castle.jpg" ? (
        <Image src="/images/kingdom.jpg" alt="Pemandangan kastil dan kota kerajaan" fill priority sizes="(max-width: 1200px) 100vw, 1152px" className="object-cover" style={{ objectPosition: pos }} />
      ) : (
        <div className="absolute inset-0" style={{ backgroundImage: "linear-gradient(rgba(30,20,10,.55), rgba(10,7,4,.85)), url(/textures/wood.jpg)", backgroundSize: "auto, 340px" }} />
      )}
      <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/60 to-black/20" />
      <div className="absolute inset-x-0 bottom-0 divider-orn" />
      {aside && <div className="absolute bottom-3 right-5 z-[1] hidden md:block">{aside}</div>}
      <div className="relative px-5 py-7 md:px-8 md:py-10">
        <h1 className="h-title gold-text text-2xl font-bold md:text-4xl" style={{ filter: "drop-shadow(0 2px 6px rgba(0,0,0,.7))" }}>{title}</h1>
        {subtitle && <p className={`${/\d/.test(subtitle) ? "lead-ui" : "lead"} mt-2 max-w-3xl text-amber-50/85 md:text-lg`}>{subtitle}</p>}
        {children && <div className="mt-4">{children}</div>}
        {aside && <div className="relative z-[1] mt-4 md:hidden">{aside}</div>}
      </div>
    </div>
  );
}

export function Card({ title, icon, right, children, className = "", variant = "leather" }: { title?: string; icon?: string; right?: ReactNode; children: ReactNode; className?: string; variant?: "leather" | "velvet" | "stone" | "linen" }) {
  return (
    <section className={`panel min-w-0 ${variant === "velvet" ? "panel-velvet" : variant === "stone" ? "panel-stone" : variant === "linen" ? "panel-linen" : ""} p-4 md:p-5 ${className}`}>
      {(title || right) && (
        <div className="card-head mb-4 flex items-center justify-between gap-2">
          {title && (
            <h2 className="h-title flex items-center gap-2.5 text-base font-bold text-amber-200 md:text-lg">
              {icon && <Emblem name={icon} size={30} />}
              <span>{title}</span>
            </h2>
          )}
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, sub, tone, icon }: { label: string; value: ReactNode; sub?: ReactNode; tone?: "good" | "bad" | "warn"; icon?: string }) {
  const c = tone === "good" ? "text-emerald-300" : tone === "bad" ? "text-red-300" : tone === "warn" ? "text-amber-300" : "text-amber-50";
  return (
    <div className="panel panel-stone flex items-center gap-3 px-3.5 py-3">
      {icon && <Emblem name={icon} size={38} />}
      <div className="min-w-0">
        <div className="label-caps text-[10px] uppercase tracking-[0.14em] text-amber-300/65">{label}</div>
        <div className={`text-xl font-extrabold leading-tight ${c}`}>{value}</div>
        {sub && <div className="truncate text-xs text-amber-100/60">{sub}</div>}
      </div>
    </div>
  );
}

export function autoColor(v: number) {
  return v >= 60 ? "#34d399" : v >= 35 ? "#fbbf24" : "#f87171";
}

export function Meter({ value, max = 100, color, label, right, invert }: { value: number; max?: number; color?: string; label?: string; right?: ReactNode; invert?: boolean }) {
  const p = Math.max(0, Math.min(100, (value / max) * 100));
  const col = color ?? autoColor(invert ? 100 - p : p);
  return (
    <div>
      {(label || right) && (
        <div className="mb-1 flex justify-between text-xs text-amber-100/70">
          <span>{label}</span>
          <span className="font-semibold text-amber-100/90">{right ?? Math.round(value)}</span>
        </div>
      )}
      <div className="meter">
        <div className="transition-all" style={{ width: `${p}%`, backgroundColor: col, color: col }} />
      </div>
    </div>
  );
}

export function Badge({ children, tone = "gold" }: { children: ReactNode; tone?: "gold" | "red" | "green" | "blue" | "gray" | "purple" }) {
  const m = {
    gold: "border-amber-600/60 bg-amber-900/30 text-amber-100",
    red: "border-red-600/60 bg-red-900/40 text-red-100",
    green: "border-emerald-600/60 bg-emerald-900/40 text-emerald-100",
    blue: "border-sky-600/60 bg-sky-900/40 text-sky-100",
    gray: "border-zinc-600/60 bg-zinc-800/60 text-zinc-200",
    purple: "border-violet-600/60 bg-violet-900/40 text-violet-100",
  }[tone];
  return <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs ${m}`}>{children}</span>;
}

export function Spark({ data, color = "#e8b84a", w = 220, h = 50 }: { data: number[]; color?: string; w?: number; h?: number }) {
  if (data.length < 2) return <div className="text-xs text-amber-100/40">Belum cukup data</div>;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * w},${h - 4 - ((v - min) / span) * (h - 8)}`);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full" style={{ height: h }} role="img" aria-label="grafik tren">
      <polyline points={`0,${h} ${pts.join(" ")} ${w},${h}`} fill={color} fillOpacity=".12" stroke="none" />
      <polyline points={pts.join(" ")} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty-linen p-6 text-center text-sm text-amber-100/60">{children}</div>;
}

export function Note({ children }: { children: ReactNode }) {
  return <p className="note-parch mt-3 p-3 text-[13px] leading-relaxed">{children}</p>;
}
