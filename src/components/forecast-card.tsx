"use client";

import { useState } from "react";
import { Icon } from "@/components/icon";
import { Card, Meter } from "@/components/ui";
import { summarize, type ForecastSample, type Pct } from "@/game/forecast-summary";
import { useGame } from "@/lib/game-store";

const fmtN = (n: number) => Math.round(n).toLocaleString("id-ID");
const RISKS: [keyof NonNullable<ReturnType<typeof summarize>>["risk"], string, boolean][] = [
  ["kalah", "Kerajaan runtuh", true], ["kudeta", "Kudeta terhadap Anda", true], ["wafat", "Penguasa berganti", true], ["perang", "Terseret perang", true],
  ["krisisFaksi", "Krisis faksi", true], ["komplot", "Komplot terbongkar", true], ["kelaparan", "Kelaparan", true], ["utang", "Kas kosong", true],
];

function Row({ label, p }: { label: string; p: Pct }) {
  return (
    <tr className="border-t border-amber-900/30">
      <td className="td">{label}</td>
      <td className="td text-red-200/90">{fmtN(p[0])}</td>
      <td className="td font-bold text-amber-100">{fmtN(p[1])}</td>
      <td className="td text-emerald-200/90">{fmtN(p[2])}</td>
    </tr>
  );
}

export function ForecastCard() {
  const forecast = useGame((s) => s.forecast);
  const engine = useGame((s) => s.engine);
  const [samples, setSamples] = useState<ForecastSample[]>([]);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [ms, setMs] = useState(0);
  const MONTHS = 12;
  const TOTAL = 60;

  async function run() {
    setRunning(true);
    setSamples([]);
    setProgress(0);
    const t0 = performance.now();
    const base = Math.floor(Math.random() * 2147483647);
    const all: ForecastSample[] = [];
    for (let i = 0; i < TOTAL / 10; i++) {
      all.push(...(await forecast(MONTHS, 10, base + i * 7919)));
      setProgress(((i + 1) * 10) / TOTAL);
      setSamples([...all]);
    }
    setMs(performance.now() - t0);
    setRunning(false);
  }

  const sum = summarize(samples, MONTHS);
  return (
    <Card title="Ramalan Penasihat" icon="dice" right={<span className="chip">{engine === "worker" ? "Web Worker" : "Thread utama"}</span>}>
      <p className="text-sm text-amber-100/70">
        Menjalankan {TOTAL} masa depan alternatif selama {MONTHS} bulan dengan benih acak berbeda (simulasi Monte Carlo). Anda dianggap pasif; keputusan memakai opsi bawaan dan aturan jika-maka tetap berjalan.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" className="btn btn-gold" disabled={running} onClick={run}><Icon name="play" size={14} /> {running ? "Menghitung..." : sum ? "Ulangi ramalan" : "Jalankan ramalan"}</button>
        {running && <div className="w-48"><Meter value={progress * 100} color="#e8b84a" label="Simulasi" right={`${Math.round(progress * 100)}%`} /></div>}
        {!running && sum && <span className="text-xs text-amber-100/50">{sum.runs} simulasi selesai dalam {(ms / 1000).toFixed(1)} detik</span>}
      </div>
      {sum && (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr><th className="th">Setelah {MONTHS} bulan</th><th className="th">Buruk (P10)</th><th className="th">Tengah</th><th className="th">Baik (P90)</th></tr></thead>
              <tbody>
                <Row label="Emas" p={sum.pct.emas} />
                <Row label="Pangan" p={sum.pct.pangan} />
                <Row label="Penduduk" p={sum.pct.pop} />
                <Row label="Stabilitas" p={sum.pct.stab} />
                <Row label="Kekuatan militer" p={sum.pct.power} />
              </tbody>
            </table>
          </div>
          <div className="space-y-2">
            {RISKS.map(([k, label, invert]) => (
              <Meter key={k} value={sum.risk[k] * 100} label={label} right={`${Math.round(sum.risk[k] * 100)}%`} invert={invert} />
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
