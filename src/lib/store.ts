import { sql } from "drizzle-orm";
import { db } from "@/db";

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

let ready: Promise<unknown> | null = null;
// Memastikan tabel ada (aman dijalankan berulang) agar aplikasi tetap hidup di lingkungan baru.
export function ensureSchema() {
  ready ??= db
    .execute(sql`CREATE TABLE IF NOT EXISTS games (
      id uuid PRIMARY KEY,
      name text NOT NULL,
      turn integer NOT NULL DEFAULT 0,
      status text NOT NULL DEFAULT 'berjalan',
      state jsonb NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    )`)
    .catch((e) => {
      ready = null;
      throw e;
    });
  return ready;
}
