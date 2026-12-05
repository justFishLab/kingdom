import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { games } from "@/db/schema";
import { saveSchema } from "@/engine/schemas";
import type { GameState } from "@/game/types";
import { ensureSchema } from "@/lib/store";

export const dynamic = "force-dynamic";
const MAX_BYTES = 6_000_000;

export async function POST(req: Request) {
  try {
    const raw = await req.text();
    if (Buffer.byteLength(raw, "utf8") > MAX_BYTES) return NextResponse.json({ ok: false, msg: "Simpanan terlalu besar." }, { status: 413 });
    let json: unknown;
    try {
      json = JSON.parse(raw);
    } catch {
      return NextResponse.json({ ok: false, msg: "Format simpanan tidak valid." }, { status: 400 });
    }
    const parsed = saveSchema.safeParse(json);
    if (!parsed.success) return NextResponse.json({ ok: false, msg: "Data simpanan tidak valid." }, { status: 400 });
    await ensureSchema();
    const { id, state } = parsed.data;
    const res = await db
      .update(games)
      .set({ state: state as unknown as GameState, turn: state.turn, status: state.status, updatedAt: new Date() })
      .where(eq(games.id, id))
      .returning({ id: games.id });
    if (!res.length) return NextResponse.json({ ok: false, msg: "Permainan tidak ditemukan." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ ok: false, msg: "Gagal menyimpan." }, { status: 500 });
  }
}
