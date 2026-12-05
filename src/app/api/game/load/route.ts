import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { games } from "@/db/schema";
import { UUID, ensureSchema } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!UUID.test(id)) return NextResponse.json({ ok: false }, { status: 404 });
  try {
    await ensureSchema();
    const rows = await db.select({ state: games.state }).from(games).where(eq(games.id, id)).limit(1);
    if (!rows[0]) return NextResponse.json({ ok: false }, { status: 404 });
    return NextResponse.json({ ok: true, state: rows[0].state });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
