import { clamp } from "./calc";
import type { GameState, IntelReport, ReportLine } from "./types";
import { nid, type Rng } from "./util";

/** Satu temuan: benar dengan peluang = akurasi; bila salah, teks pengganti yang menyesatkan dipakai. */
export function fact(rng: Rng, rel: number, yes: string, no: string): ReportLine {
  const ok = rng.chance(rel / 100);
  return { text: ok ? yes : no, conf: clamp(Math.round(rel + rng.range(-8, 6)), 20, 99), real: ok };
}

export function tier(v: number, cuts: number[], labels: string[]): string {
  let i = 0;
  while (i < cuts.length && v >= cuts[i]) i++;
  return labels[i];
}
export function tierIndex(v: number, cuts: number[]): number {
  let i = 0;
  while (i < cuts.length && v >= cuts[i]) i++;
  return i;
}

export function pushReport(
  s: GameState,
  p: { kind: IntelReport["kind"]; title: string; source: string; agentId: number | null; reliability: number; lines: ReportLine[]; urgent?: boolean },
): IntelReport {
  const r: IntelReport = { id: nid(s), turn: s.turn, kind: p.kind, title: p.title, source: p.source, agentId: p.agentId, reliability: p.reliability, lines: p.lines, read: false, urgent: !!p.urgent, sceneId: null };
  s.reports.push(r);
  if (s.reports.length > 40) {
    const i = s.reports.findIndex((x) => x.read);
    s.reports.splice(i >= 0 ? i : 0, 1);
  }
  return r;
}
