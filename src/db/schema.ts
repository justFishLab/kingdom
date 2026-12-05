import { integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { GameState } from "@/game/types";

// Setiap permainan disimpan sebagai satu "save game" (state dunia lengkap dalam jsonb).
export const games = pgTable("games", {
  id: uuid("id").primaryKey(),
  name: text("name").notNull(),
  turn: integer("turn").notNull().default(0),
  status: text("status").notNull().default("berjalan"),
  state: jsonb("state").$type<GameState>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
