import { z } from "zod";
import { STATE_VERSION } from "@/game/types";

export const ACTION_TYPES = [
  "endTurn", "setTax", "policy", "build", "recruit", "disband", "hireMerc", "releaseMerc", "renewMerc", "attackMonster", "attackKingdom", "decide",
  "npc", "interact", "setLaw", "giftFaction", "suppressFaction", "centralize", "decentralize", "trade", "questAccept", "recruitAdv", "dismissAdv",
  "dipGift", "dipTrade", "dipAlliance", "dipBreak", "dipWar", "dipPeace", "dipMarry", "dipConsort", "dipSpy", "dipSabotage", "ruleAdd", "ruleToggle", "ruleDelete", "recruitAgent", "guildFound", "guildUpgrade", "guildRecruit", "guildAppoint", "guildFocus", "guildSponsor", "dispatch", "readReport", "dismissAgent", "deptUp", "deptDown", "servantGift", "servantFire",
] as const;

export const actionSchema = z.looseObject({ type: z.enum(ACTION_TYPES) });

export const saveSchema = z.object({
  id: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i),
  state: z.looseObject({
    version: z.literal(STATE_VERSION),
    turn: z.number().int().min(0),
    playerId: z.number().int(),
    status: z.enum(["berjalan", "menang", "kalah"]),
    kingdoms: z.array(z.unknown()).min(1).max(12),
    npcs: z.array(z.unknown()).max(2000),
    ties: z.array(z.unknown()).max(1000),
  }),
});
