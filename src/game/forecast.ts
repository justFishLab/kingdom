import { militaryPower, getPlayer, warsOf } from "./calc";
import { advanceTurn } from "./engine";
import type { ForecastSample } from "./forecast-summary";
import type { GameState } from "./types";

/** Menjalankan salinan dunia ke depan beberapa kali dengan benih acak berbeda (Monte Carlo). Pemain pasif; keputusan memakai opsi bawaan. */
export function forecastBatch(state: GameState, months: number, runs: number, seed: number): ForecastSample[] {
  const out: ForecastSample[] = [];
  for (let i = 0; i < runs; i++) {
    const s = structuredClone(state);
    s.seed = (seed + i * 104729) >>> 0;
    const pid = s.playerId;
    const rulerStart = getPlayer(s).rulerId;
    let perang = false;
    let kelaparan = false;
    let utang = false;
    let komplot = false;
    for (let m = 0; m < months && s.status === "berjalan"; m++) {
      advanceTurn(s);
      const P = getPlayer(s);
      if (warsOf(s, pid).length) perang = true;
      if (P.famineTurns > 0) kelaparan = true;
      if (P.debtTurns > 0) utang = true;
      if (s.npcs.some((n) => n.kingdomId === pid && n.alive && n.plot?.revealed)) komplot = true;
    }
    const P = getPlayer(s);
    const krisis = s.log.some((l) => l.cat === "faksi" && l.kingdomId === pid && l.turn > state.turn);
    out.push({
      emas: P.res.emas, pangan: P.res.pangan, pop: P.pop, stab: P.stability, power: militaryPower(s, P),
      kalah: s.status === "kalah", kudeta: s.status === "kalah" && /kudeta/i.test(s.endReason), wafat: P.rulerId !== rulerStart,
      perang, kelaparan, utang, krisisFaksi: krisis, komplot,
    });
  }
  return out;
}
