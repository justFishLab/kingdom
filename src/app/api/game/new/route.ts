import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { games } from "@/db/schema";
import { createWorld } from "@/game/init";
import { CULTURES } from "@/game/names";
import type { CultureKey } from "@/game/types";
import { UUID, ensureSchema } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const clean = (v: unknown, fallback: string, max = 32) => {
    const t = typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "";
    return t || fallback;
  };
  const kingdomName = clean(body.kingdomName, "Valcourt");
  const rulerName = clean(body.rulerName, "Cassian Valerius");
  const gender = body.gender === "P" ? "P" : "L";
  const difficulty = body.difficulty === "mudah" || body.difficulty === "sulit" ? body.difficulty : "normal";
  const culture: CultureKey = typeof body.culture === "string" && Object.hasOwn(CULTURES, body.culture) ? (body.culture as CultureKey) : "aurelian";
  try {
    await ensureSchema();
    const state = createWorld({ kingdomName, rulerName, gender, difficulty, culture });
    const id = randomUUID();
    await db.insert(games).values({ id, name: kingdomName, turn: 0, status: "berjalan", state });
    const old = typeof body.oldId === "string" && UUID.test(body.oldId) ? body.oldId : null;
    if (old) await db.delete(games).where(eq(games.id, old)).catch(() => undefined);
    return NextResponse.json({ ok: true, msg: "Dunia baru dibentuk.", id, name: kingdomName });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ ok: false, msg: "Gagal membuat dunia baru di server." }, { status: 500 });
  }
}
