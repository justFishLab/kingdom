// Ringkasan simulasi Monte Carlo. Modul murni agar UI dapat memakainya tanpa memuat mesin game.
export interface ForecastSample {
  emas: number;
  pangan: number;
  pop: number;
  stab: number;
  power: number;
  kalah: boolean;
  kudeta: boolean;
  wafat: boolean;
  perang: boolean;
  kelaparan: boolean;
  utang: boolean;
  krisisFaksi: boolean;
  komplot: boolean;
}

export type Pct = [number, number, number];
export interface ForecastSummary {
  runs: number;
  months: number;
  pct: Record<"emas" | "pangan" | "pop" | "stab" | "power", Pct>;
  risk: Record<"kalah" | "kudeta" | "wafat" | "perang" | "kelaparan" | "utang" | "krisisFaksi" | "komplot", number>;
}

const q = (sorted: number[], p: number) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(p * (sorted.length - 1))))];

export function summarize(samples: ForecastSample[], months: number): ForecastSummary | null {
  const n = samples.length;
  if (!n) return null;
  const pct = (key: "emas" | "pangan" | "pop" | "stab" | "power"): Pct => {
    const a = samples.map((x) => x[key]).sort((x, y) => x - y);
    return [q(a, 0.1), q(a, 0.5), q(a, 0.9)];
  };
  const rate = (key: keyof ForecastSample) => samples.filter((x) => x[key]).length / n;
  return {
    runs: n, months,
    pct: { emas: pct("emas"), pangan: pct("pangan"), pop: pct("pop"), stab: pct("stab"), power: pct("power") },
    risk: { kalah: rate("kalah"), kudeta: rate("kudeta"), wafat: rate("wafat"), perang: rate("perang"), kelaparan: rate("kelaparan"), utang: rate("utang"), krisisFaksi: rate("krisisFaksi"), komplot: rate("komplot") },
  };
}
