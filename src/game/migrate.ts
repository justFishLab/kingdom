import { STATE_VERSION, type GameState } from "./types";
import { ensureStarterGuild } from "./guilds";
import { makeRng } from "./util";

/** Menyelamatkan simpanan lama: mengisi kolom baru tanpa membuang kemajuan pemain. */
export function migrateState(s: GameState): GameState {
  if (!Array.isArray(s.guilds)) s.guilds = [];
  if (!Array.isArray(s.reports)) s.reports = [];
  if (!Array.isArray(s.scenes)) s.scenes = [];
  if (!Array.isArray(s.agents)) s.agents = [];
  if (!Array.isArray(s.servants)) s.servants = [];
  if (!Array.isArray(s.missions)) s.missions = [];
  if (!Array.isArray(s.ties)) s.ties = [];
  if (s.version < STATE_VERSION) {
    const rng = makeRng(s);
    const P = s.kingdoms.find((q) => q.isPlayer);
    if (P) {
      ensureStarterGuild(s, rng, P);
      const first = s.guilds.find((g) => g.kingdomId === P.id && g.kind === "petualang");
      if (first) for (const a of s.adventurers) if (a.kingdomId === P.id && a.guildId == null) a.guildId = first.id;
    }
    s.version = STATE_VERSION;
  }
  for (const q of s.quests) {
    if (q.guildId === undefined) q.guildId = null;
    if (q.location === undefined) q.location = "-";
  }
  for (const a of s.adventurers) if (a.guildId === undefined) a.guildId = null;
  return s;
}
