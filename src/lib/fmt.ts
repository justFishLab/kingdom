export const fmt = (n: number) => Math.round(n).toLocaleString("id-ID");
export const fmt1 = (n: number) => (Math.round(n * 10) / 10).toLocaleString("id-ID");
export const pct = (n: number) => `${Math.round(n * 100)}%`;
export const sign = (n: number) => `${n >= 0 ? "+" : ""}${fmt1(n)}`;
