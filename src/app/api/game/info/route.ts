import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { games } from "@/db/schema";
import { UUID, ensureSchema } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!UUID.test(id)) return NextResponse.json({ ok: false }, { status: 404 });
  try {
    await ensureSchema();
    const rows = await db
      .select({ name: games.name, turn: games.turn, status: games.status, version: sql<string>`${games.state}->>'version'` })
      .from(games)
      .where(eq(games.id, id))
      .limit(1);
    if (!rows[0]) return NextResponse.json({ ok: false }, { status: 404 });
    return NextResponse.json({ ok: true, name: rows[0].name, turn: rows[0].turn, status: rows[0].status, version: Number(rows[0].version) });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
